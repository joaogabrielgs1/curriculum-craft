import { resumeContentSchema, resumeLanguageSchema } from "@curriculum-craft/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { NotFoundError } from "../../../shared/errors.js";
import type { DocumentCompileService } from "../../documents/application/document-compile.service.js";
import type { ResumeService } from "../../resumes/application/resume.service.js";
import { auditResumeDeterministically } from "../domain/ats-auditor.js";
import { matchResumeKeywords, rankResumesForJob } from "../domain/tech-keywords.js";

const resumeIdParamsSchema = z.object({
  resumeId: z.uuid(),
});

const auditPreviewBodySchema = z.object({
  language: resumeLanguageSchema.default("pt-BR"),
  content: resumeContentSchema,
  pageCount: z.number().int().min(1).nullable().optional(),
});

const jobMatchBodySchema = z.object({
  jobDescription: z.string().trim().min(10),
  customKeywords: z.array(z.string().trim().min(1)).max(50).default([]),
});

export function registerAtsRoutes(
  app: FastifyInstance,
  resumeService: ResumeService,
  compileService: DocumentCompileService,
): void {
  async function getOptionalPageCount(resumeId: string, lastCompiledAt: string | null) {
    if (!lastCompiledAt) return null;
    try {
      const preview = await compileService.getAtsPreview(resumeId);
      return preview.pageCount;
    } catch (err) {
      if (err instanceof NotFoundError) return null;
      throw err;
    }
  }

  app.post("/api/v1/ats/audit/:resumeId", async (request) => {
    const { resumeId } = resumeIdParamsSchema.parse(request.params);
    const resume = await resumeService.getById(resumeId);
    const pageCount = await getOptionalPageCount(resumeId, resume.lastCompiledAt);

    const report = auditResumeDeterministically({
      language: resume.language,
      content: resume.content,
      pageCount,
    });

    return {
      resumeId: resume.id,
      mode: "deterministic" as const,
      tokenCost: 0,
      report,
    };
  });

  app.post("/api/v1/ats/audit-preview", async (request) => {
    const body = auditPreviewBodySchema.parse(request.body);
    const report = auditResumeDeterministically({
      language: body.language,
      content: body.content,
      pageCount: body.pageCount ?? null,
    });

    return {
      mode: "deterministic" as const,
      tokenCost: 0,
      report,
    };
  });

  app.post("/api/v1/ats/match/:resumeId", async (request) => {
    const { resumeId } = resumeIdParamsSchema.parse(request.params);
    const body = jobMatchBodySchema.parse(request.body);
    const resume = await resumeService.getById(resumeId);
    const pageCount = await getOptionalPageCount(resumeId, resume.lastCompiledAt);

    const baseAudit = auditResumeDeterministically({
      language: resume.language,
      content: resume.content,
      pageCount,
    });
    const coverage = matchResumeKeywords(resume.content, body.jobDescription, body.customKeywords);

    return {
      resumeId: resume.id,
      mode: "deterministic" as const,
      tokenCost: 0,
      report: {
        ...baseAudit,
        matchedKeywords: coverage.matchedKeywords,
        missingKeywords: coverage.missingKeywords,
        keywordCoveragePercent: coverage.keywordCoveragePercent,
      },
      aliasMatches: coverage.aliasMatches,
      detectedJobKeywords: coverage.detectedJobKeywords,
    };
  });

  app.post("/api/v1/ats/rank-resumes", async (request) => {
    const body = jobMatchBodySchema.parse(request.body);
    const resumes = await resumeService.list();
    const ranking = rankResumesForJob(resumes, body.jobDescription, body.customKeywords);

    return {
      mode: "deterministic" as const,
      tokenCost: 0,
      ...ranking,
    };
  });
}
