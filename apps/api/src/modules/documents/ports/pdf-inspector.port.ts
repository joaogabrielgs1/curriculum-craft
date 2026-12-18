export interface PdfOnePageCheck {
  isOnePage: boolean;
  status: "ok" | "warning";
  message: string;
}

export interface PdfInspectionResult {
  pageCount: number;
  wordCount: number;
  plainText: string;
  onePageCheck: PdfOnePageCheck;
  readabilityWarnings: string[];
}

export interface PdfInspectorPort {
  inspect(pdfBuffer: Buffer): Promise<PdfInspectionResult>;
}
