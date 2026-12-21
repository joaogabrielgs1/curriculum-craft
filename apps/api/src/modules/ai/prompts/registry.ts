import type { AiModelTier, AiOperation } from "@curriculum-craft/shared";

export interface PromptSpec {
  operation: Exclude<AiOperation, "connection_test">;
  version: string;
  defaultTier: AiModelTier;
  maxOutputTokens: number;
  maxInputChars: number;
  description: string;
}

export const PROMPT_REGISTRY: Record<Exclude<AiOperation, "connection_test">, PromptSpec> = {
  extract_job: {
    operation: "extract_job",
    version: "extract_job@v1",
    defaultTier: "eco",
    maxOutputTokens: 900,
    maxInputChars: 12_000,
    description:
      "Extrai requisitos técnicos, diferenciais, responsabilidades e idiomas de uma vaga.",
  },
  import_resume: {
    operation: "import_resume",
    version: "import_resume@v1",
    defaultTier: "eco",
    maxOutputTokens: 2200,
    maxInputChars: 16_000,
    description:
      "Converte currículo em texto/Markdown ou PDF extraído em rascunho ResumeContent para revisão humana.",
  },
  match_job: {
    operation: "match_job",
    version: "match_job@v1",
    defaultTier: "eco",
    maxOutputTokens: 1400,
    maxInputChars: 14_000,
    description:
      "Gera matriz 3 estados (matched/related/gap) com evidências literais do currículo e talking points.",
  },
  tailor_resume: {
    operation: "tailor_resume",
    version: "tailor_resume@v1",
    defaultTier: "strong",
    maxOutputTokens: 2000,
    maxInputChars: 16_000,
    description:
      "Propõe diffs ATS fundamentados em fatos reais (Antes -> Depois + Justificativa) sem alucinação.",
  },
};
