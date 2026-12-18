import fs from "node:fs/promises";
import path from "node:path";
import { AppError, NotFoundError } from "../../../shared/errors.js";
import type { ResumeRepository } from "../../resumes/ports/resume.repository.js";
import { generateResumeLatex, toSafeFileSlug } from "../domain/latex-generator.js";
import type { LatexCompilerPort, LatexEngine } from "../ports/latex-compiler.port.js";
import type { PdfInspectionResult, PdfInspectorPort } from "../ports/pdf-inspector.port.js";

export interface CompileResumeOptions {
  latexOverride?: string;
  mode?: "effective" | "generated";
}

export interface CompileResumeOutput {
  resumeId: string;
  engine: LatexEngine;
  durationMs: number;
  pdfSizeBytes: number;
  pdfUrl: string;
  compiledAt: string;
  warnings: string[];
  latexSource: string;
  atsPreview: PdfInspectionResult;
}

export class DocumentCompileService {
  constructor(
    private readonly resumeRepository: ResumeRepository,
    private readonly compiler: LatexCompilerPort,
    private readonly pdfInspector: PdfInspectorPort,
    private readonly pdfStorageDir: string,
  ) {}

  async compile(
    resumeId: string,
    options: CompileResumeOptions = {},
  ): Promise<CompileResumeOutput> {
    const resume = await this.resumeRepository.findById(resumeId);
    if (!resume) {
      throw new NotFoundError(`Resume ${resumeId} not found`);
    }

    const latexSource =
      options.latexOverride && options.latexOverride.trim().length > 0
        ? options.latexOverride
        : generateResumeLatex(
            {
              language: resume.language,
              templateId: resume.templateId,
              content: resume.content,
              customLatex: resume.customLatex,
            },
            { preferCustomLatex: (options.mode ?? "effective") === "effective" },
          );

    const result = await this.compiler.compile(latexSource);

    if (!result.ok) {
      throw new AppError("LATEX_COMPILE_ERROR", result.summary, 422, {
        engine: result.engine,
        line: result.line,
        hint: result.hint,
        durationMs: result.durationMs,
        rawLog: result.rawLog,
      });
    }

    await fs.mkdir(this.pdfStorageDir, { recursive: true });
    const pdfPath = this.getPdfPath(resume.id);
    await fs.writeFile(pdfPath, result.pdfBuffer);

    const atsPreview = await this.pdfInspector.inspect(result.pdfBuffer);

    const compiledAt = new Date();
    await this.resumeRepository.update(resume.id, { lastCompiledAt: compiledAt });

    return {
      resumeId: resume.id,
      engine: result.engine,
      durationMs: result.durationMs,
      pdfSizeBytes: result.pdfBuffer.byteLength,
      pdfUrl: `/api/v1/resumes/${resume.id}/export/pdf`,
      compiledAt: compiledAt.toISOString(),
      warnings: result.warnings,
      latexSource,
      atsPreview,
    };
  }

  async getCompiledPdf(resumeId: string): Promise<{ buffer: Buffer; filename: string }> {
    const resume = await this.resumeRepository.findById(resumeId);
    if (!resume) {
      throw new NotFoundError(`Resume ${resumeId} not found`);
    }

    const pdfPath = this.getPdfPath(resume.id);
    try {
      const buffer = await fs.readFile(pdfPath);
      return {
        buffer,
        filename: `${toSafeFileSlug(resume.title)}.pdf`,
      };
    } catch (err) {
      const nodeErr = err as NodeJS.ErrnoException;
      if (nodeErr.code === "ENOENT") {
        throw new NotFoundError(
          `Compiled PDF for resume ${resumeId} not found. Run POST /api/v1/resumes/${resumeId}/compile first.`,
        );
      }
      throw err;
    }
  }

  async getAtsPreview(resumeId: string): Promise<PdfInspectionResult> {
    const { buffer } = await this.getCompiledPdf(resumeId);
    return this.pdfInspector.inspect(buffer);
  }

  private getPdfPath(resumeId: string): string {
    return path.join(this.pdfStorageDir, `${resumeId}.pdf`);
  }
}
