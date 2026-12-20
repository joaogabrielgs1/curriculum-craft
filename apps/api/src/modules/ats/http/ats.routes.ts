import { resumeContentSchema, resumeLanguageSchema } from "@curriculum-craft/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { NotFoundError } from "../../../shared/errors.js";
import type { DocumentCompileService } from "../../documents/application/document-compile.service.js";
import type { ResumeService } from "../../resumes/application/resume.service.js";
import { auditResumeDeterministically } from "../domain/ats-auditor.js";

const resumeIdParamsSchema = z.object({
  resumeId: z.uuid(),
});

const auditPreviewBodySchema = z.object({
  language: resumeLanguageSchema.default("pt-BR"),
  content: resumeContentSchema,
  pageCount: z.number().int().min(1).nullable().optional(),
});

export function registerAtsRoutes(
  app: FastifyInstance,
  resumeService: ResumeService,
  compileService: DocumentCompileService,
): void {
  app.post("/api/v1/ats/audit/:resumeId", async (request) => {
    const { resumeId } = resumeIdParamsSchema.parse(request.params);
    const resume = await resumeService.getById(resumeId);

    let pageCount: number | null = null;
    if (resume.lastCompiledAt) {
      try {
        const preview = await compileService.getAtsPreview(resumeId);
        pageCount = preview.pageCount;
      } catch (err) {
        if (!(err instanceof NotFoundError)) {
          throw err;
        }
      }
    }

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
}
