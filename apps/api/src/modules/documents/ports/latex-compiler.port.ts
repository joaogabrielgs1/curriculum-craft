export type LatexEngine = "pdflatex" | "tectonic";

export interface LatexCompileSuccess {
  ok: true;
  engine: LatexEngine;
  pdfBuffer: Buffer;
  durationMs: number;
  warnings: string[];
}

export interface LatexCompileFailure {
  ok: false;
  engine: LatexEngine;
  durationMs: number;
  summary: string;
  line: number | null;
  hint: string | null;
  rawLog: string;
}

export type LatexCompileResult = LatexCompileSuccess | LatexCompileFailure;

export interface LatexCompilerPort {
  compile(latexSource: string): Promise<LatexCompileResult>;
}
