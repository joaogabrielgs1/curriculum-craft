import type { PdfInspectionResult, PdfOnePageCheck } from "../ports/pdf-inspector.port.js";

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function normalizePageText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function buildPdfInspectionResult(rawPages: string[]): PdfInspectionResult {
  const normalizedPages = rawPages.map(normalizePageText);
  const pageCount = Math.max(normalizedPages.length, 0);

  const plainText =
    pageCount <= 1
      ? (normalizedPages[0] ?? "")
      : normalizedPages.map((text, index) => `--- Página ${index + 1} ---\n${text}`).join("\n\n");

  const wordCount = normalizedPages.reduce((sum, page) => sum + countWords(page), 0);

  let onePageCheck: PdfOnePageCheck;
  if (pageCount <= 1) {
    onePageCheck = {
      isOnePage: true,
      status: "ok",
      message: "Currículo dentro do ideal de 1 página.",
    };
  } else {
    const lastPageWords = countWords(normalizedPages[pageCount - 1] ?? "");
    const message =
      pageCount === 2 && lastPageWords > 0 && lastPageWords <= 65
        ? `O PDF gerou 2 páginas com apenas ${lastPageWords} palavras na página 2. Enxugue 1 ou 2 bullets antes de reduzir margens.`
        : `O PDF gerou ${pageCount} páginas. Para a maioria das vagas de tecnologia, considere condensar o conteúdo para 1 página.`;

    onePageCheck = {
      isOnePage: false,
      status: "warning",
      message,
    };
  }

  const readabilityWarnings: string[] = [];

  if (wordCount < 30) {
    readabilityWarnings.push(
      "Pouco texto extraível detectado no PDF. Verifique se o conteúdo não está vazio ou renderizado como imagem.",
    );
  }

  if (/\uFFFD/.test(plainText)) {
    readabilityWarnings.push(
      "Caracteres não mapeados () foram encontrados na extração de texto. Garanta \\input{glyphtounicode} e \\pdfgentounicode=1 no LaTeX.",
    );
  }

  if (/[\uE000-\uF8FF]/.test(plainText)) {
    readabilityWarnings.push(
      "Símbolos de fonte privada detectados (ex.: ícones). Parsers ATS podem ignorar esses caracteres.",
    );
  }

  return {
    pageCount,
    wordCount,
    plainText,
    onePageCheck,
    readabilityWarnings,
  };
}
