import type { ResumeContent, ResumeLanguage, ResumeTemplateId } from "@curriculum-craft/shared";
import { renderClassicHarvardAtsLatex } from "./templates/classic-harvard-ats.js";
import { renderUltraAtsLinearLatex } from "./templates/ultra-ats-linear.js";

export interface GenerateLatexInput {
  language: ResumeLanguage;
  templateId: ResumeTemplateId;
  content: ResumeContent;
  customLatex?: string | null;
}

export interface GenerateLatexOptions {
  /**
   * When true (default), returns `customLatex` verbatim if present.
   * Set to false to force deterministic regeneration from structured JSON.
   */
  preferCustomLatex?: boolean;
}

export function generateResumeLatex(
  input: GenerateLatexInput,
  options: GenerateLatexOptions = {},
): string {
  const preferCustomLatex = options.preferCustomLatex ?? true;
  if (preferCustomLatex && input.customLatex && input.customLatex.trim().length > 0) {
    return input.customLatex;
  }

  switch (input.templateId) {
    case "ultra-ats-linear":
      return renderUltraAtsLinearLatex({
        language: input.language,
        content: input.content,
      });
    case "classic-harvard-ats":
    default:
      return renderClassicHarvardAtsLatex({
        language: input.language,
        content: input.content,
      });
  }
}

export function toSafeFileSlug(title: string): string {
  const normalized = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized.length > 0 ? normalized.slice(0, 60) : "resume";
}
