import type { ResumeContent, ResumeLanguage } from "@curriculum-craft/shared";
import { sanitizeTextForLlm } from "../domain/pricing-and-tokens.js";
import { PROMPT_REGISTRY } from "./registry.js";

export const MATCH_JOB_PROMPT_VERSION = PROMPT_REGISTRY.match_job.version;

export function buildCompactResumeContext(content: ResumeContent): string {
  const compact = {
    summary: content.summary ?? "",
    skills: content.skills,
    experiences: content.experiences.map((e) => ({
      id: e.id,
      company: e.company,
      role: e.role,
      period: `${e.startDate} - ${e.current ? "Present" : (e.endDate ?? "")}`,
      bullets: e.bullets,
    })),
    projects: content.projects.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description ?? "",
      technologies: p.technologies,
      bullets: p.bullets,
    })),
    leadership: content.leadership.map((l) => ({
      id: l.id,
      organization: l.organization,
      role: l.role,
      bullets: l.bullets,
    })),
    education: content.education.map((ed) => ({
      institution: ed.institution,
      degree: ed.degree,
    })),
    certifications: content.certifications.map((c) => c.name),
    languages: content.languages,
  };
  return JSON.stringify(compact);
}

export function buildMatchJobPrompt(input: {
  resumeContent: ResumeContent;
  language: ResumeLanguage;
  jobDescription: string;
}): { systemInstruction: string; prompt: string } {
  const cleanJob = sanitizeTextForLlm(
    input.jobDescription,
    Math.floor(PROMPT_REGISTRY.match_job.maxInputChars * 0.55),
  );
  const compactResume = buildCompactResumeContext(input.resumeContent).slice(
    0,
    Math.floor(PROMPT_REGISTRY.match_job.maxInputChars * 0.45),
  );

  const systemInstruction = [
    "Você é um avaliador técnico honesto de compatibilidade entre currículo e vaga de tecnologia.",
    "Regras obrigatórias (Anti-Alucinação):",
    "1. Classifique cada requisito relevante da vaga em 3 estados exatos:",
    "   - 'matched': comprovado explicitamente no currículo. OBRIGATÓRIO copiar evidência literal do currículo em evidenceInResume.",
    "   - 'related': o candidato possui tecnologia/experiência adjacente (ex.: Docker quando pedem Kubernetes). Cite a evidência real e explique a lacuna em note.",
    "   - 'gap': ausente no currículo. evidenceInResume DEVE ser null.",
    "2. NUNCA invente tecnologias, cargos ou projetos que não estejam no JSON do currículo.",
    "3. Liste skillGaps reais (priorize lacunas relevantes para estudo) e 2 a 3 interviewTalkingPoints práticos.",
    `4. Escreva o resumo, notes e talking points no idioma: ${input.language === "en" ? "English" : "Português do Brasil (pt-BR)"}.`,
    "5. Responda apenas JSON válido conforme o schema.",
  ].join("\n");

  const prompt = `CURRÍCULO REAL (JSON):\n${compactResume}\n\nVAGA ALVO:\n${cleanJob}`;

  return { systemInstruction, prompt };
}
