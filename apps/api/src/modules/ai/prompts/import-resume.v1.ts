import type { ResumeLanguage } from "@curriculum-craft/shared";
import { sanitizeTextForLlm } from "../domain/pricing-and-tokens.js";
import { PROMPT_REGISTRY } from "./registry.js";

export const IMPORT_RESUME_PROMPT_VERSION = PROMPT_REGISTRY.import_resume.version;

export function buildImportResumePrompt(input: {
  rawText: string;
  preferredLanguage?: ResumeLanguage;
}): { systemInstruction: string; prompt: string } {
  const sanitized = sanitizeTextForLlm(input.rawText, PROMPT_REGISTRY.import_resume.maxInputChars);

  const systemInstruction = [
    "Você é um parser estruturado de currículos para o schema ResumeContent.",
    "Regras estritas anti-alucinação:",
    "1. Transcreva APENAS fatos, empresas, cargos, projetos, formação, datas e skills presentes no texto original.",
    "2. NUNCA invente e-mail, telefone, links, datas, métricas ou experiências ausentes.",
    "3. Se faltar e-mail no texto, use 'revisar@exemplo.com' e adicione um alerta explícito em warnings.",
    "4. Gere IDs curtos determinísticos (ex.: 'exp-1', 'proj-1', 'edu-1', 'cert-1', 'lead-1').",
    "5. Mantenha URLs apenas se forem válidas com http:// ou https://; caso contrário omita o campo e avise em warnings.",
    "6. Responda apenas JSON válido conforme o schema.",
  ].join("\n");

  const langHint = input.preferredLanguage
    ? `Idioma preferencial detectado/solicitado: ${input.preferredLanguage}.\n`
    : "";

  const prompt = `${langHint}Texto extraído do currículo para estruturar em rascunho revisável:\n\n${sanitized}`;

  return { systemInstruction, prompt };
}
