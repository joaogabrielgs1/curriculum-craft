import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { parseEnv } from "../../config/env.js";
import { extractLatexWarnings, parseLatexErrorLog } from "./domain/latex-error-parser.js";
import { buildPdfInspectionResult } from "./domain/pdf-ats-evaluator.js";
import type { LatexCompilerPort } from "./ports/latex-compiler.port.js";
import type { PdfInspectorPort } from "./ports/pdf-inspector.port.js";

describe("LaTeX error log parser", () => {
  it("extracts error summary, line number and friendly hint for unescaped &", () => {
    const log = [
      "This is pdfTeX, Version 3.141592653",
      "! Misplaced alignment tab character &.",
      "l.42 Worked on R&D backend systems",
    ].join("\n");

    const parsed = parseLatexErrorLog(log);
    expect(parsed.summary).toBe("Misplaced alignment tab character &.");
    expect(parsed.line).toBe(42);
    expect(parsed.hint).toContain("\\&");
  });

  it("extracts hint for missing closing brace and extracts LaTeX warnings", () => {
    const log = [
      "LaTeX Warning: Overfull \\hbox (4.2pt too wide)",
      "Package hyperref Warning: Token not allowed in a PDF string",
      "! Runaway argument?",
      "{\\textbf{Company}",
      "l.18 \\end{document}",
    ].join("\n");

    const parsed = parseLatexErrorLog(log);
    expect(parsed.line).toBe(18);
    expect(parsed.hint).toContain("chave '}'");

    const warnings = extractLatexWarnings(log);
    expect(warnings).toHaveLength(2);
  });
});

describe("PDF ATS evaluator (Robot View & one-page check)", () => {
  it("passes cleanly for a healthy 1-page resume text", () => {
    const page1 =
      "João Gabriel Backend Engineer Node.js TypeScript PostgreSQL Docker " +
      "Desenvolveu APIs REST de alta confiabilidade com cobertura de testes automatizados " +
      "e arquitetura modular em produção reduzindo latência em 40% na plataforma principal de pagamentos.";

    const result = buildPdfInspectionResult([page1]);
    expect(result.pageCount).toBe(1);
    expect(result.wordCount).toBeGreaterThanOrEqual(30);
    expect(result.onePageCheck.isOnePage).toBe(true);
    expect(result.onePageCheck.status).toBe("ok");
    expect(result.readabilityWarnings).toEqual([]);
  });

  it("gives targeted bullet-trimming warning when spilling slightly onto page 2", () => {
    const page1 = "Experiência profissional ".repeat(25);
    const page2 = "Certificação extra AWS Cloud Practitioner 2026.";

    const result = buildPdfInspectionResult([page1, page2]);
    expect(result.pageCount).toBe(2);
    expect(result.onePageCheck.isOnePage).toBe(false);
    expect(result.onePageCheck.status).toBe("warning");
    expect(result.onePageCheck.message).toContain("Enxugue 1 ou 2 bullets");
    expect(result.plainText).toContain("--- Página 1 ---");
    expect(result.plainText).toContain("--- Página 2 ---");
  });

  it("flags short text, unmapped Unicode glyphs and private-use icon fonts", () => {
    const result = buildPdfInspectionResult(["Curto \uFFFD \uE001"]);
    expect(result.readabilityWarnings.length).toBe(3);
  });
});

describe("On-demand LaTeX compile, PDF export & ATS preview endpoints", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  async function setupApp(latexCompiler: LatexCompilerPort, pdfInspector?: PdfInspectorPort) {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cc-pdf-test-"));
    cleanups.push(() => fs.rm(tempDir, { recursive: true, force: true }));

    const env = parseEnv({
      NODE_ENV: "test",
      PDF_STORAGE_DIR: tempDir,
    });
    const defaultInspector: PdfInspectorPort = {
      async inspect() {
        return buildPdfInspectionResult([
          "João Gabriel Backend Engineer Node.js TypeScript PostgreSQL Docker " +
            "Experiência em sistemas distribuídos, testes automatizados e otimização ATS em produção " +
            "com métricas verificadas e entrega contínua.",
        ]);
      },
    };
    const app = await buildApp({
      env,
      logger: false,
      latexCompiler,
      pdfInspector: pdfInspector ?? defaultInspector,
    });
    cleanups.push(() => app.close());

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: {
        title: "Backend Engineer PT",
        language: "pt-BR",
        templateId: "classic-harvard-ats",
        content: {
          contact: {
            fullName: "João Gabriel",
            email: "joao@example.com",
          },
          experiences: [],
          projects: [],
          leadership: [],
          education: [],
          certifications: [],
          skills: [],
          languages: [],
        },
      },
    });

    return { app, resumeId: created.json().resume.id as string };
  }

  it("compiles on demand, stores PDF, returns atsPreview and serves PDF/ats-preview", async () => {
    let receivedLatex = "";
    const fakePdf = Buffer.from("%PDF-1.4\n%fake-pdf-content\n%%EOF", "utf8");

    const mockCompiler: LatexCompilerPort = {
      async compile(latexSource) {
        receivedLatex = latexSource;
        return {
          ok: true,
          engine: "pdflatex",
          pdfBuffer: fakePdf,
          durationMs: 120,
          warnings: [],
        };
      },
    };

    const { app, resumeId } = await setupApp(mockCompiler);

    // Antes de compilar: 404 amigável em /export/pdf e /ats-preview
    const beforeCompile = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${resumeId}/export/pdf`,
    });
    expect(beforeCompile.statusCode).toBe(404);

    const beforePreview = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${resumeId}/ats-preview`,
    });
    expect(beforePreview.statusCode).toBe(404);

    // Compila sob demanda
    const compileRes = await app.inject({
      method: "POST",
      url: `/api/v1/resumes/${resumeId}/compile`,
      payload: {},
    });
    expect(compileRes.statusCode).toBe(200);
    const { compilation } = compileRes.json();
    expect(compilation.engine).toBe("pdflatex");
    expect(compilation.pdfSizeBytes).toBe(fakePdf.byteLength);
    expect(compilation.pdfUrl).toBe(`/api/v1/resumes/${resumeId}/export/pdf`);
    expect(compilation.atsPreview.pageCount).toBe(1);
    expect(compilation.atsPreview.onePageCheck.isOnePage).toBe(true);
    expect(compilation.atsPreview.plainText).toContain("João Gabriel");
    expect(receivedLatex).toContain("\\documentclass[a4paper,10pt]{article}");

    // GET /ats-preview após compilar
    const previewRes = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${resumeId}/ats-preview`,
    });
    expect(previewRes.statusCode).toBe(200);
    expect(previewRes.json().atsPreview.pageCount).toBe(1);

    // Verifica atualização de lastCompiledAt no currículo
    const resumeRes = await app.inject({ method: "GET", url: `/api/v1/resumes/${resumeId}` });
    expect(resumeRes.json().resume.lastCompiledAt).toBeTruthy();

    // Serve PDF inline e como download
    const inlinePdf = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${resumeId}/export/pdf`,
    });
    expect(inlinePdf.statusCode).toBe(200);
    expect(inlinePdf.headers["content-type"]).toBe("application/pdf");
    expect(inlinePdf.headers["content-disposition"]).toContain("inline;");
    expect(inlinePdf.rawPayload.equals(fakePdf)).toBe(true);

    const downloadPdf = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${resumeId}/export/pdf?download=true`,
    });
    expect(downloadPdf.statusCode).toBe(200);
    expect(downloadPdf.headers["content-disposition"]).toContain("attachment;");
  });

  it("supports latexOverride and returns 422 LATEX_COMPILE_ERROR with line and hint on failure", async () => {
    let seenSource = "";
    const failingCompiler: LatexCompilerPort = {
      async compile(latexSource) {
        seenSource = latexSource;
        return {
          ok: false,
          engine: "pdflatex",
          durationMs: 45,
          summary: "Misplaced alignment tab character &.",
          line: 12,
          hint: "Escape '&' as '\\&'.",
          rawLog: "! Misplaced alignment tab character &.\nl.12 R&D",
        };
      },
    };

    const { app, resumeId } = await setupApp(failingCompiler);

    const res = await app.inject({
      method: "POST",
      url: `/api/v1/resumes/${resumeId}/compile`,
      payload: {
        latexOverride: "\\documentclass{article}\\begin{document}R&D\\end{document}",
      },
    });

    expect(seenSource).toContain("R&D");
    expect(res.statusCode).toBe(422);
    const body = res.json();
    expect(body.error.code).toBe("LATEX_COMPILE_ERROR");
    expect(body.error.details.line).toBe(12);
    expect(body.error.details.hint).toContain("\\&");
  });
});
