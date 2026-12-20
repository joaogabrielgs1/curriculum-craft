import type {
  AtsCheckIssue,
  DeterministicAtsReport,
  ResumeContent,
  ResumeLanguage,
} from "@curriculum-craft/shared";
import {
  hasFirstPersonPronoun,
  hasPassiveOrWeakPhrase,
  hasQuantifiedMetric,
  startsWithStrongActionVerb,
} from "./action-verbs.js";

export interface AuditResumeInput {
  language: ResumeLanguage;
  content: ResumeContent;
  pageCount?: number | null;
}

type DatePatternKind = "month_year" | "numeric_month_year" | "year_only" | "other";

function classifyDateFormat(raw: string): DatePatternKind {
  const value = raw.trim();
  if (/^\d{4}$/.test(value)) return "year_only";
  if (/^\d{1,2}[/-]\d{4}$/.test(value) || /^\d{4}[/-]\d{1,2}$/.test(value)) {
    return "numeric_month_year";
  }
  if (/^[A-Za-zÀ-ÿ]{3,12}\.?\s+\d{4}$/.test(value)) return "month_year";
  return "other";
}

function collectAllWords(content: ResumeContent): number {
  const chunks: string[] = [
    content.contact.fullName,
    content.contact.email,
    content.contact.location ?? "",
    content.contact.phone ?? "",
    content.summary ?? "",
  ];

  for (const exp of content.experiences) {
    chunks.push(exp.company, exp.role, exp.location ?? "", exp.startDate, exp.endDate ?? "");
    chunks.push(...exp.bullets);
  }
  for (const proj of content.projects) {
    chunks.push(proj.name, proj.description ?? "", ...proj.technologies, ...proj.bullets);
  }
  for (const lead of content.leadership) {
    chunks.push(lead.organization, lead.role, lead.startDate, lead.endDate ?? "", ...lead.bullets);
  }
  for (const edu of content.education) {
    chunks.push(edu.institution, edu.degree, edu.startDate, edu.endDate ?? "", ...edu.highlights);
  }
  for (const cert of content.certifications) {
    chunks.push(cert.name, cert.issuer, cert.issueDate ?? "");
  }
  for (const skill of content.skills) {
    chunks.push(skill.category, ...skill.items);
  }
  for (const lang of content.languages) {
    chunks.push(lang.name, lang.proficiency);
  }

  return chunks.join(" ").trim().split(/\s+/).filter(Boolean).length;
}

function collectAllBullets(content: ResumeContent): Array<{ section: string; text: string }> {
  const bullets: Array<{ section: string; text: string }> = [];

  for (const exp of content.experiences) {
    for (const text of exp.bullets) {
      bullets.push({ section: "experiences", text });
    }
  }
  for (const proj of content.projects) {
    for (const text of proj.bullets) {
      bullets.push({ section: "projects", text });
    }
  }
  for (const lead of content.leadership) {
    for (const text of lead.bullets) {
      bullets.push({ section: "leadership", text });
    }
  }

  return bullets;
}

const SEVERITY_PENALTY: Record<AtsCheckIssue["severity"], number> = {
  error: 18,
  warning: 8,
  info: 2,
};

export function auditResumeDeterministically(input: AuditResumeInput): DeterministicAtsReport {
  const { language, content, pageCount } = input;
  const issues: AtsCheckIssue[] = [];
  const wordCount = collectAllWords(content);

  // 1. Contato & Links
  if (!content.contact.linkedin && !content.contact.github) {
    issues.push({
      code: "CONTACT_MISSING_TECH_LINKS",
      severity: "warning",
      section: "contact",
      message: "Nenhum link de GitHub ou LinkedIn foi informado no cabeçalho.",
      suggestion:
        "Para vagas de tecnologia, inclua ao menos seu LinkedIn e GitHub (com URLs completas).",
    });
  }

  if (!content.contact.location) {
    issues.push({
      code: "CONTACT_MISSING_LOCATION",
      severity: "info",
      section: "contact",
      message: "Localização não informada no cabeçalho.",
      suggestion: "Informe cidade/país ou 'Brasil (Remoto)' para filtros geográficos de ATS.",
    });
  }

  // 2. Resumo Profissional
  if (content.summary && content.summary.trim().length > 450) {
    issues.push({
      code: "SUMMARY_TOO_LONG",
      severity: "warning",
      section: "summary",
      message: `Resumo profissional extenso (${content.summary.trim().length} caracteres).`,
      suggestion: "Condense o resumo para 2–3 linhas objetivas (até ~380 caracteres).",
    });
  }

  if (content.summary && hasFirstPersonPronoun(content.summary, language)) {
    issues.push({
      code: "SUMMARY_FIRST_PERSON",
      severity: "warning",
      section: "summary",
      message: "Uso de 1ª pessoa detectado no Resumo Profissional.",
      suggestion:
        language === "pt-BR"
          ? "Prefira linguagem impessoal/objetiva (ex.: 'Engenheiro Backend focado em...')."
          : "Avoid personal pronouns ('I', 'my') in the summary.",
    });
  }

  // 3. Estrutura essencial
  if (content.experiences.length === 0 && content.projects.length === 0) {
    issues.push({
      code: "NO_EXPERIENCE_OR_PROJECTS",
      severity: "error",
      section: "experiences",
      message: "O currículo não possui nenhuma experiência profissional nem projetos técnicos.",
      suggestion:
        "Adicione experiências relevantes ou projetos reais (com stack e resultados) para comprovar prática.",
    });
  }

  if (content.skills.length === 0) {
    issues.push({
      code: "SKILLS_EMPTY",
      severity: "error",
      section: "skills",
      message: "Seção de Habilidades Técnicas está vazia.",
      suggestion:
        "Sistemas ATS dependem fortemente da seção de habilidades para indexar stack e palavras-chave.",
    });
  }

  if (content.education.length === 0) {
    issues.push({
      code: "EDUCATION_EMPTY",
      severity: "info",
      section: "education",
      message: "Seção de Formação Acadêmica não preenchida.",
      suggestion: "Inclua sua graduação, curso técnico ou formação em andamento, se aplicável.",
    });
  }

  const experiencesWithoutBullets = content.experiences.filter((e) => e.bullets.length === 0);
  if (experiencesWithoutBullets.length > 0) {
    issues.push({
      code: "EXPERIENCE_WITHOUT_BULLETS",
      severity: "warning",
      section: "experiences",
      message: `${experiencesWithoutBullets.length} experiência(s) cadastrada(s) sem bullets de realizações.`,
      suggestion: "Adicione de 2 a 4 bullets por experiência destacando entregas e tecnologias.",
    });
  }

  // 4. Consistência de datas (Experiência + Liderança)
  const experienceDates: string[] = [];
  for (const exp of content.experiences) {
    experienceDates.push(exp.startDate);
    if (exp.endDate) experienceDates.push(exp.endDate);
  }
  for (const lead of content.leadership) {
    experienceDates.push(lead.startDate);
    if (lead.endDate) experienceDates.push(lead.endDate);
  }

  const dateFormats = new Set(
    experienceDates.map(classifyDateFormat).filter((kind) => kind !== "other"),
  );
  if (dateFormats.size > 1) {
    issues.push({
      code: "DATE_FORMAT_INCONSISTENT",
      severity: "warning",
      section: "experiences",
      message: "Formatos de datas inconsistentes detectados nas experiências.",
      suggestion:
        "Padronize todas as datas no mesmo formato (recomendado: 'Jan 2024 - Atual' ou 'Jan 2024 - Present').",
    });
  }

  // 5. Qualidade linguística dos bullets (1ª pessoa, voz passiva, verbos de ação, métricas, tamanho)
  const bullets = collectAllBullets(content);
  if (bullets.length > 0) {
    const firstPersonCount = bullets.filter((b) => hasFirstPersonPronoun(b.text, language)).length;
    if (firstPersonCount > 0) {
      issues.push({
        code: "FIRST_PERSON_PRONOUN",
        severity: "warning",
        section: "experiences",
        message: `${firstPersonCount} bullet(s) contêm linguagem em 1ª pessoa.`,
        suggestion:
          language === "pt-BR"
            ? "Em PT-BR, escreva na 3ª pessoa ou com substantivos (ex.: 'Desenvolveu...', 'Redução de...')."
            : "Remove 'I', 'my', or 'we' and start bullets directly with a past-tense action verb.",
      });
    }

    const passiveCount = bullets.filter((b) => hasPassiveOrWeakPhrase(b.text, language)).length;
    if (passiveCount > 0) {
      issues.push({
        code: "PASSIVE_OR_WEAK_PHRASE",
        severity: "warning",
        section: "experiences",
        message: `${passiveCount} bullet(s) usam expressões passivas ou genéricas (ex.: 'Responsável por' / 'Worked on').`,
        suggestion: "Substitua por verbos de ação diretos mostrando o que você construiu ou mudou.",
      });
    }

    const strongVerbCount = bullets.filter((b) =>
      startsWithStrongActionVerb(b.text, language),
    ).length;
    const strongVerbRatio = strongVerbCount / bullets.length;
    if (strongVerbRatio < 0.6) {
      issues.push({
        code: "WEAK_ACTION_VERBS",
        severity: "warning",
        section: "experiences",
        message: `Apenas ${strongVerbCount}/${bullets.length} bullets começam com verbos de ação fortes.`,
        suggestion:
          language === "pt-BR"
            ? "Inicie bullets com verbos fortes como 'Desenvolveu', 'Arquitetou', 'Otimizou', 'Reduziu', 'Automatizou'."
            : "Start bullets with strong action verbs such as 'Engineered', 'Architected', 'Reduced', 'Automated', 'Delivered'.",
      });
    }

    const metricCount = bullets.filter((b) => hasQuantifiedMetric(b.text)).length;
    const metricRatio = metricCount / bullets.length;
    if (metricRatio < 0.3) {
      issues.push({
        code: "LOW_QUANTIFIED_IMPACT",
        severity: "warning",
        section: "experiences",
        message: `Apenas ${metricCount}/${bullets.length} bullets apresentam métricas ou resultados quantificáveis.`,
        suggestion:
          "Quando tiver números reais (latência, cobertura de testes, usuários, tempo economizado), inclua-os nos bullets.",
      });
    }

    const longBulletsCount = bullets.filter((b) => b.text.length > 220).length;
    if (longBulletsCount > 0) {
      issues.push({
        code: "BULLET_TOO_LONG",
        severity: "info",
        section: "experiences",
        message: `${longBulletsCount} bullet(s) ultrapassam 220 caracteres.`,
        suggestion:
          "Mantenha cada bullet em 1–2 linhas para facilitar a leitura rápida de 10 segundos por recrutadores.",
      });
    }
  }

  // 6. Tamanho e Contagem de Páginas
  if (wordCount < 150) {
    issues.push({
      code: "WORD_COUNT_LOW",
      severity: "warning",
      section: "overall",
      message: `Currículo muito curto (${wordCount} palavras).`,
      suggestion:
        "Detalhe melhor suas entregas técnicas, arquitetura utilizada e stack em experiências ou projetos.",
    });
  } else if (wordCount > 750) {
    issues.push({
      code: "WORD_COUNT_HIGH",
      severity: "warning",
      section: "overall",
      message: `Currículo muito denso (${wordCount} palavras) — alto risco de passar de 1 página.`,
      suggestion:
        "Priorize experiências e projetos mais alinhados à vaga-alvo e remova repetições.",
    });
  }

  if (typeof pageCount === "number" && pageCount > 1) {
    issues.push({
      code: "PAGE_COUNT_EXCEEDED",
      severity: "warning",
      section: "layout",
      message: `O PDF compilado possui ${pageCount} páginas.`,
      suggestion:
        "Enxugue bullets fracos ou linhas que quebram por 1–2 palavras para caber em 1 página.",
    });
  }

  // Cálculo de score transparente (0..100)
  const totalPenalty = issues.reduce((acc, issue) => acc + SEVERITY_PENALTY[issue.severity], 0);
  const score = Math.max(0, Math.min(100, 100 - totalPenalty));

  return {
    score,
    pageCount: pageCount ?? null,
    wordCount,
    issues,
    matchedKeywords: [],
    missingKeywords: [],
  };
}
