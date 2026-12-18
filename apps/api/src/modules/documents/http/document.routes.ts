import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { ResumeService } from "../../resumes/application/resume.service.js";
import type { DocumentCompileService } from "../application/document-compile.service.js";
import { generateResumeLatex, toSafeFileSlug } from "../domain/latex-generator.js";
import { generateResumeMarkdown } from "../domain/markdown-generator.js";

const idParamsSchema = z.object({
  id: z.uuid(),
});

const latexExportQuerySchema = z.object({
  mode: z.enum(["effective", "generated"]).default("effective"),
});

const compileBodySchema = z
  .object({
    mode: z.enum(["effective", "generated"]).default("effective"),
    latexOverride: z.string().min(1).optional(),
  })
  .optional();

const pdfExportQuerySchema = z.object({
  download: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export function registerDocumentRoutes(
  app: FastifyInstance,
  resumeService: ResumeService,
  compileService: DocumentCompileService,
): void {
  app.get("/api/v1/resumes/:id/export/latex", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const { mode } = latexExportQuerySchema.parse(request.query);

    const resume = await resumeService.getById(id);
    const latex = generateResumeLatex(
      {
        language: resume.language,
        templateId: resume.templateId,
        content: resume.content,
        customLatex: resume.customLatex,
      },
      { preferCustomLatex: mode === "effective" },
    );

    const filename = `${toSafeFileSlug(resume.title)}.tex`;
    return reply
      .header("Content-Type", "text/x-tex; charset=utf-8")
      .header("Content-Disposition", `attachment; filename="${filename}"`)
      .send(latex);
  });

  app.get("/api/v1/resumes/:id/export/markdown", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const resume = await resumeService.getById(id);

    const markdown = generateResumeMarkdown({
      language: resume.language,
      content: resume.content,
    });

    const filename = `${toSafeFileSlug(resume.title)}.md`;
    return reply
      .header("Content-Type", "text/markdown; charset=utf-8")
      .header("Content-Disposition", `attachment; filename="${filename}"`)
      .send(markdown);
  });

  app.post("/api/v1/resumes/:id/compile", async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    const body = compileBodySchema.parse(request.body);
    const compilation = await compileService.compile(id, {
      mode: body?.mode,
      latexOverride: body?.latexOverride,
    });

    return { compilation };
  });

  app.get("/api/v1/resumes/:id/export/pdf", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const { download } = pdfExportQuerySchema.parse(request.query);
    const { buffer, filename } = await compileService.getCompiledPdf(id);

    const disposition = download ? "attachment" : "inline";
    return reply
      .header("Content-Type", "application/pdf")
      .header("Content-Disposition", `${disposition}; filename="${filename}"`)
      .send(buffer);
  });

  app.get("/api/v1/resumes/:id/ats-preview", async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    const atsPreview = await compileService.getAtsPreview(id);
    return { resumeId: id, atsPreview };
  });
}
