const LATEX_SPECIAL_CHAR_MAP: Record<string, string> = {
  "\\": "\\textbackslash{}",
  "{": "\\{",
  "}": "\\}",
  $: "\\$",
  "&": "\\&",
  "%": "\\%",
  "#": "\\#",
  _: "\\_",
  "^": "\\textasciicircum{}",
  "~": "\\textasciitilde{}",
};

/**
 * Escapes arbitrary plain text so it compiles safely in LaTeX (pdflatex)
 * without breaking commands or introducing formatting errors.
 */
export function escapeLatex(input: string): string {
  return input
    .replace(/\r\n?/g, "\n")
    .replace(/[\\{}$&%#_^~]/g, (char) => LATEX_SPECIAL_CHAR_MAP[char] ?? char)
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/—/g, "---")
    .replace(/–/g, "--")
    .replace(/\u00a0/g, " ");
}

/**
 * Escapes URLs for safe inclusion inside \href{<url>}{<label>}.
 */
export function escapeLatexUrl(url: string): string {
  return url.trim().replace(/([%#\\{}])/g, "\\$1");
}

/**
 * Formats a clean human-readable display label for a URL (removes scheme/trailing slash).
 */
export function formatUrlDisplayLabel(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "");
}
