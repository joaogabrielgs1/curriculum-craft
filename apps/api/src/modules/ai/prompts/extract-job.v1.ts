import { sanitizeTextForLlm } from "../domain/pricing-and-tokens.js";
import { PROMPT_REGISTRY } from "./registry.js";

export const EXTRACT_JOB_PROMPT_VERSION = PROMPT_REGISTRY.extract_job.version;

export function buildExtractJobPrompt(input: {
  rawText: string;
  title?: string;
  company?: string;
}): { systemInstruction: string; prompt: string } {
  const sanitized = sanitizeTextForLlm(input.rawText, PROMPT_REGISTRY.extract_job.maxInputChars);

  const systemInstruction = [
    "Você é um extrator técnico de vagas de tecnologia para triagem ATS.",
    "Regras estritas:",
    "1. Extraia APENAS informações explicitamente presentes no texto da vaga. Nunca invente requisitos.",
    "2. Separe tecnologias/requisitos obrigatórios (mustHaveSkills) de diferenciais (niceToHaveSkills).",
    "3. Resuma responsabilidades em bullets curtos e objetivos.",
    "4. Responda apenas JSON válido seguindo o schema fornecido.",
  ].join("\n");

  const header = [
    input.title ? `Cargo: ${input.title}` : null,
    input.company ? `Empresa: ${input.company}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const prompt = `${header ? `${header}\n\n` : ""}Descrição da vaga:\n${sanitized}`;

  return { systemInstruction, prompt };
}
