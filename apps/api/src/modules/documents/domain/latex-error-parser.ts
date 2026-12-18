export interface ParsedLatexError {
  summary: string;
  line: number | null;
  hint: string | null;
}

const HINT_RULES: Array<{ pattern: RegExp; hint: string }> = [
  {
    pattern: /Misplaced alignment tab character &/i,
    hint: "O caractere '&' precisa ser escapado como '\\&' fora de ambientes de tabela.",
  },
  {
    pattern: /Missing \$ inserted|Extra \}, or forgotten \$/i,
    hint: "Verifique caracteres especiais como '_', '^' ou '$' não escapados no texto (use '\\_', '\\$', '\\textasciicircum{}').",
  },
  {
    pattern: /Undefined control sequence/i,
    hint: "Comando LaTeX desconhecido ou barra invertida '\\' sem escape. Verifique a ortografia do comando ou pacote necessário.",
  },
  {
    pattern: /Runaway argument|File ended while scanning/i,
    hint: "Provável chave '}' faltando em um bloco ou chamada de macro (como \\cventry).",
  },
  {
    pattern: /Package babel Error|Unknown option.*babel/i,
    hint: "Pacote de idioma do Babel ausente na instalação LaTeX (ex.: babel-portuges / babel-english).",
  },
  {
    pattern: /File `([^']+\.sty)' not found/i,
    hint: "Pacote LaTeX (.sty) ausente na imagem do compilador.",
  },
];

export function parseLatexErrorLog(rawLog: string): ParsedLatexError {
  const lines = rawLog.split(/\r?\n/);

  let summary = "Falha ao compilar código LaTeX.";
  let line: number | null = null;

  for (let i = 0; i < lines.length; i++) {
    const current = lines[i]?.trim() ?? "";
    if (current.startsWith("!")) {
      summary = current.replace(/^!\s*/, "").trim() || summary;

      // Procura o número da linha nas próximas linhas (`l.42 ...`)
      for (let j = i + 1; j < Math.min(lines.length, i + 8); j++) {
        const lineMatch = lines[j]?.match(/^l\.(\d+)\b/);
        if (lineMatch?.[1]) {
          line = Number.parseInt(lineMatch[1], 10);
          break;
        }
      }
      break;
    }
  }

  if (line === null) {
    const fallbackLine = rawLog.match(/:(\d+):/);
    if (fallbackLine?.[1]) {
      line = Number.parseInt(fallbackLine[1], 10);
    }
  }

  let hint: string | null = null;
  for (const rule of HINT_RULES) {
    if (rule.pattern.test(rawLog)) {
      hint = rule.hint;
      break;
    }
  }

  return { summary, line, hint };
}

export function extractLatexWarnings(rawLog: string): string[] {
  const warnings: string[] = [];
  const lines = rawLog.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (
      trimmed.startsWith("LaTeX Warning:") ||
      (trimmed.startsWith("Package ") && trimmed.includes("Warning:"))
    ) {
      warnings.push(trimmed);
    }
  }

  return warnings.slice(0, 20);
}
