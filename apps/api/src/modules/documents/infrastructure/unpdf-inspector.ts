import { extractText } from "unpdf";
import { buildPdfInspectionResult } from "../domain/pdf-ats-evaluator.js";
import type { PdfInspectionResult, PdfInspectorPort } from "../ports/pdf-inspector.port.js";

export class UnpdfInspector implements PdfInspectorPort {
  async inspect(pdfBuffer: Buffer): Promise<PdfInspectionResult> {
    const { totalPages, text } = await extractText(new Uint8Array(pdfBuffer), {
      mergePages: false,
    });

    const pages = Array.isArray(text) ? text : [String(text ?? "")];
    // Garante que totalPages do PDF prevalece caso alguma página esteja em branco
    while (pages.length < totalPages) {
      pages.push("");
    }

    return buildPdfInspectionResult(pages);
  }
}
