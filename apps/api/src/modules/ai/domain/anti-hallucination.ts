import type {
  AiJobMatchReport,
  AiTailorReport,
  ResumeContent,
  ResumeDiffItem,
} from "@curriculum-craft/shared";
import { AppError } from "../../../shared/errors.js";

function normalizeForMatch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9.+#/%\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSignificantWords(text: string): string[] {
  return normalizeForMatch(text)
    .split(" ")
    .filter((w) => w.length >= 3);
}

/**
 * Flattens all truthful user facts from a ResumeContent into a searchable corpus.
 */
export function serializeResumeEvidenceCorpus(content: ResumeContent): string {
  const parts: string[] = [
    content.contact.fullName,
    content.contact.location ?? "",
    content.summary ?? "",
  ];

  for (const exp of content.experiences) {
    parts.push(exp.company, exp.role, exp.location ?? "", exp.startDate, exp.endDate ?? "");
    parts.push(...exp.bullets);
  }
  for (const proj of content.projects) {
    parts.push(proj.name, proj.description ?? "", ...proj.technologies, ...proj.bullets);
  }
  for (const lead of content.leadership) {
    parts.push(lead.organization, lead.role, ...lead.bullets);
  }
  for (const edu of content.education) {
    parts.push(edu.institution, edu.degree, edu.startDate, edu.endDate ?? "", ...edu.highlights);
  }
  for (const cert of content.certifications) {
    parts.push(cert.name, cert.issuer, cert.issueDate ?? "");
  }
  for (const skillGroup of content.skills) {
    parts.push(skillGroup.category, ...skillGroup.items);
  }
  for (const lang of content.languages) {
    parts.push(lang.name, lang.proficiency);
  }

  return parts.filter(Boolean).join("\n");
}

function extractNumericTokens(text: string): string[] {
  // Ignore explicit placeholder markers like [INSERIR MÉTRICA] or [ADD METRIC]
  const withoutPlaceholders = text.replace(/\[[^\]]+\]/g, " ");
  const matches = withoutPlaceholders.match(/\b\d+(?:[.,]\d+)?\s*(?:%|x|ms|s|k|m|b|\+)?\b/gi) ?? [];
  return matches.map((m) => m.replace(/\s+/g, "").toLowerCase());
}

/**
 * Verifies that every 'matched' requirement cites real evidence grounded in the
 * candidate's resume, and sanitizes 'gap' rows so they never carry fake evidence.
 */
export function validateMatchReportGrounding<T extends AiJobMatchReport>(
  report: T,
  resumeContent: ResumeContent,
): T {
  const normalizedCorpus = normalizeForMatch(serializeResumeEvidenceCorpus(resumeContent));
  const corpusWords = new Set(extractSignificantWords(normalizedCorpus));

  const sanitizedMatrix = report.requirementsMatrix.map((item) => {
    if (item.status === "gap") {
      return { ...item, evidenceInResume: null };
    }

    if (item.status === "matched") {
      if (!item.evidenceInResume || item.evidenceInResume.trim().length < 3) {
        throw new AppError(
          "AI_HALLUCINATION_DETECTED",
          `Requisito '${item.requirement}' marcado como 'matched' sem evidência literal do currículo.`,
          422,
        );
      }

      const evidenceWords = extractSignificantWords(item.evidenceInResume);
      const overlapCount = evidenceWords.filter(
        (w) => corpusWords.has(w) || normalizedCorpus.includes(w),
      ).length;
      const overlapRatio = evidenceWords.length > 0 ? overlapCount / evidenceWords.length : 0;

      if (overlapCount === 0 || (evidenceWords.length >= 4 && overlapRatio < 0.35)) {
        throw new AppError(
          "AI_HALLUCINATION_DETECTED",
          `Evidência citada pela IA para '${item.requirement}' não foi encontrada no currículo real.`,
          422,
          { requirement: item.requirement, evidenceInResume: item.evidenceInResume },
        );
      }
    }

    return item;
  });

  return {
    ...report,
    requirementsMatrix: sanitizedMatrix,
  };
}

/**
 * Enforces strict anti-hallucination rules on AI tailoring diffs:
 * 1. Every diff must declare groundedInFact=true.
 * 2. Every non-empty `before` text must exist in the original resume.
 * 3. No invented numbers/metrics in `after` that did not exist in the original resume.
 * 4. Blocks obvious keyword stuffing.
 */
export function validateTailorReportGrounding(
  report: AiTailorReport,
  resumeContent: ResumeContent,
): AiTailorReport {
  const checkedMatch = validateMatchReportGrounding(report, resumeContent);
  const rawCorpus = serializeResumeEvidenceCorpus(resumeContent);
  const normalizedCorpus = normalizeForMatch(rawCorpus);
  const allowedNumbers = new Set(extractNumericTokens(rawCorpus));

  for (const diff of checkedMatch.suggestedDiffs) {
    if (!diff.groundedInFact) {
      throw new AppError(
        "AI_HALLUCINATION_DETECTED",
        `Sugestão '${diff.id}' marcada como não fundamentada em fatos reais (groundedInFact=false).`,
        422,
        { diffId: diff.id },
      );
    }

    const beforeTrimmed = diff.before.trim();
    if (beforeTrimmed.length > 0) {
      const normalizedBefore = normalizeForMatch(beforeTrimmed);
      if (!normalizedCorpus.includes(normalizedBefore)) {
        throw new AppError(
          "AI_HALLUCINATION_DETECTED",
          `O texto original ('before') do diff '${diff.id}' não existe no currículo salvo.`,
          422,
          { diffId: diff.id, before: diff.before },
        );
      }
    }

    const afterNumbers = extractNumericTokens(diff.after);
    const beforeNumbers = new Set(extractNumericTokens(diff.before));
    for (const numToken of afterNumbers) {
      if (!beforeNumbers.has(numToken) && !allowedNumbers.has(numToken)) {
        throw new AppError(
          "AI_HALLUCINATION_DETECTED",
          `A IA tentou inserir uma métrica numérica ('${numToken}') ausente do currículo original no diff '${diff.id}'. Use requiresUserMetric com marcador [INSERIR MÉTRICA].`,
          422,
          { diffId: diff.id, inventedMetric: numToken },
        );
      }
    }

    // Basic keyword stuffing guard: a single rewritten bullet dumping 8+ comma-separated items
    const commaSegments = diff.after.split(",").length;
    if (
      diff.section !== "skills" &&
      beforeTrimmed.length > 0 &&
      commaSegments >= 8 &&
      diff.after.length > beforeTrimmed.length * 2.5
    ) {
      throw new AppError(
        "AI_KEYWORD_STUFFING_DETECTED",
        `Sugestão '${diff.id}' rejeitada por indício de keyword stuffing excessivo.`,
        422,
        { diffId: diff.id },
      );
    }
  }

  return checkedMatch;
}

export interface ApplyDiffsOutcome {
  content: ResumeContent;
  appliedCount: number;
  skippedDiffIds: string[];
}

/**
 * Applies ONLY user-approved diffs onto a deep clone of ResumeContent so the
 * original resume remains untouched and a derived version can be created.
 */
export function applyApprovedDiffsToResume(
  original: ResumeContent,
  approvedDiffs: ResumeDiffItem[],
): ApplyDiffsOutcome {
  const next = structuredClone(original);
  let appliedCount = 0;
  const skippedDiffIds: string[] = [];

  for (const diff of approvedDiffs) {
    const section = diff.section.trim().toLowerCase();
    const beforeNorm = normalizeForMatch(diff.before);
    let applied = false;

    if (section === "summary" || section === "resumo") {
      next.summary = diff.after.trim();
      applied = true;
    } else if (section === "experiences" || section === "experience") {
      const candidates = diff.targetItemId
        ? next.experiences.filter((e) => e.id === diff.targetItemId)
        : next.experiences;
      const pool = candidates.length > 0 ? candidates : next.experiences;

      for (const exp of pool) {
        const idx = exp.bullets.findIndex(
          (b) => normalizeForMatch(b) === beforeNorm || b.trim() === diff.before.trim(),
        );
        if (idx >= 0) {
          exp.bullets[idx] = diff.after.trim();
          applied = true;
          break;
        }
      }
      if (!applied && beforeNorm === "" && pool[0]) {
        pool[0].bullets.push(diff.after.trim());
        applied = true;
      }
    } else if (section === "projects" || section === "project") {
      const candidates = diff.targetItemId
        ? next.projects.filter((p) => p.id === diff.targetItemId)
        : next.projects;
      const pool = candidates.length > 0 ? candidates : next.projects;

      for (const proj of pool) {
        if (proj.description && normalizeForMatch(proj.description) === beforeNorm) {
          proj.description = diff.after.trim();
          applied = true;
          break;
        }
        const idx = proj.bullets.findIndex(
          (b) => normalizeForMatch(b) === beforeNorm || b.trim() === diff.before.trim(),
        );
        if (idx >= 0) {
          proj.bullets[idx] = diff.after.trim();
          applied = true;
          break;
        }
      }
      if (!applied && beforeNorm === "" && pool[0]) {
        pool[0].bullets.push(diff.after.trim());
        applied = true;
      }
    } else if (section === "leadership") {
      const candidates = diff.targetItemId
        ? next.leadership.filter((l) => l.id === diff.targetItemId)
        : next.leadership;
      const pool = candidates.length > 0 ? candidates : next.leadership;

      for (const item of pool) {
        const idx = item.bullets.findIndex(
          (b) => normalizeForMatch(b) === beforeNorm || b.trim() === diff.before.trim(),
        );
        if (idx >= 0) {
          item.bullets[idx] = diff.after.trim();
          applied = true;
          break;
        }
      }
    } else if (section === "skills") {
      const group = diff.targetItemId
        ? next.skills.find(
            (s) => normalizeForMatch(s.category) === normalizeForMatch(diff.targetItemId!),
          )
        : next.skills[0];
      if (group) {
        const parsedItems = diff.after
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (parsedItems.length > 0) {
          group.items = parsedItems;
          applied = true;
        }
      }
    }

    if (applied) {
      appliedCount++;
    } else {
      skippedDiffIds.push(diff.id);
    }
  }

  return { content: next, appliedCount, skippedDiffIds };
}
