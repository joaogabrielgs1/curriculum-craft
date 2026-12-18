import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { extractLatexWarnings, parseLatexErrorLog } from "../domain/latex-error-parser.js";
import type {
  LatexCompilerPort,
  LatexCompileResult,
  LatexEngine,
} from "../ports/latex-compiler.port.js";

const execFileAsync = promisify(execFile);

export interface CliLatexCompilerOptions {
  engine: LatexEngine;
  timeoutMs: number;
}

export class CliLatexCompiler implements LatexCompilerPort {
  constructor(private readonly options: CliLatexCompilerOptions) {}

  async compile(latexSource: string): Promise<LatexCompileResult> {
    const startedAt = Date.now();
    const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "cc-latex-"));
    const texFilePath = path.join(workDir, "resume.tex");
    const pdfFilePath = path.join(workDir, "resume.pdf");
    const logFilePath = path.join(workDir, "resume.log");

    try {
      await fs.writeFile(texFilePath, latexSource, "utf8");

      const { command, args } = this.buildCommand(texFilePath, workDir);

      try {
        const { stdout, stderr } = await execFileAsync(command, args, {
          cwd: workDir,
          timeout: this.options.timeoutMs,
          maxBuffer: 4 * 1024 * 1024,
        });

        const pdfBuffer = await fs.readFile(pdfFilePath);
        const rawLog = await this.readLogSafely(logFilePath, `${stdout}\n${stderr}`);

        return {
          ok: true,
          engine: this.options.engine,
          pdfBuffer,
          durationMs: Date.now() - startedAt,
          warnings: extractLatexWarnings(rawLog),
        };
      } catch (err) {
        const execError = err as NodeJS.ErrnoException & {
          stdout?: string;
          stderr?: string;
          killed?: boolean;
          signal?: string;
        };

        const durationMs = Date.now() - startedAt;

        if (execError.code === "ENOENT") {
          return {
            ok: false,
            engine: this.options.engine,
            durationMs,
            summary: `Compilador LaTeX '${this.options.engine}' não encontrado no ambiente.`,
            line: null,
            hint: "Execute via Docker Compose (com TinyTeX embutido) ou instale pdflatex/tectonic no PATH local.",
            rawLog: execError.message,
          };
        }

        if (execError.killed || execError.signal === "SIGTERM") {
          return {
            ok: false,
            engine: this.options.engine,
            durationMs,
            summary: `Compilação LaTeX excedeu o limite de ${this.options.timeoutMs}ms.`,
            line: null,
            hint: "Verifique se não há loop infinito em macros customizadas ou pacote aguardando download.",
            rawLog: `${execError.stdout ?? ""}\n${execError.stderr ?? ""}`.trim(),
          };
        }

        const combined = `${execError.stdout ?? ""}\n${execError.stderr ?? ""}`.trim();
        const rawLog = await this.readLogSafely(logFilePath, combined);
        const parsed = parseLatexErrorLog(rawLog);

        return {
          ok: false,
          engine: this.options.engine,
          durationMs,
          summary: parsed.summary,
          line: parsed.line,
          hint: parsed.hint,
          rawLog: rawLog.slice(0, 8000),
        };
      }
    } finally {
      await fs.rm(workDir, { recursive: true, force: true });
    }
  }

  private buildCommand(texFilePath: string, workDir: string): { command: string; args: string[] } {
    if (this.options.engine === "tectonic") {
      return {
        command: "tectonic",
        args: ["-X", "compile", texFilePath, "--outdir", workDir],
      };
    }

    return {
      command: "pdflatex",
      args: [
        "-no-shell-escape",
        "-interaction=nonstopmode",
        "-halt-on-error",
        "-output-directory",
        workDir,
        texFilePath,
      ],
    };
  }

  private async readLogSafely(logFilePath: string, fallback: string): Promise<string> {
    try {
      const content = await fs.readFile(logFilePath, "utf8");
      return content.trim().length > 0 ? content : fallback;
    } catch {
      return fallback;
    }
  }
}
