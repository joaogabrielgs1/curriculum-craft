import type { ResumeContent, ResumeLanguage } from "@curriculum-craft/shared";
import { sanitizeTextForLlm } from "../domain/pricing-and-tokens.js";
import { buildCompactResumeContext } from "./match-job.v1.js";
import { PROMPT_REGISTRY } from "./registry.js";

export const TAILOR_RESUME_PROMPT_VERSION = PROMPT_REGISTRY.tailor_resume.version;

export function buildTailorResumePrompt(input: {
  resumeContent: ResumeContent;
  language: ResumeLanguage;
  jobDescription: string;
  focusInstructions?: string;
}): { systemInstruction: string; prompt: string } {
  const cleanJob = sanitizeTextForLlm(
    input.jobDescription,
    Math.floor(PROMPT_REGISTRY.tailor_resume.maxInputChars * 0.5),
  );
  const compactResume = buildCompactResumeContext(input.resumeContent).slice(
    0,
    Math.floor(PROMPT_REGISTRY.tailor_resume.maxInputChars * 0.5),
  );

  const languageRules =
    input.language === "en"
      ? "Write every suggested 'after' bullet in English starting with a strong past/present action verb (e.g., Built, Engineered, Reduced, Designed), avoiding first-person pronouns (I/my/me)."
      : "Escreva cada 'after' em Português do Brasil em estilo impessoal/direto de currículo ATS (ex.: 'Desenvolveu...', 'Estruturou...', 'Otimizou...'), sem pronomes em 1ª pessoa ('Eu', 'meu', 'minha').";

  const systemInstruction = [
    "Você é um engenheiro especialista em otimização ATS de currículos de tecnologia com política TOLERÂNCIA ZERO a alucinação.",
    "Regras estritas:",
    "1. Produza o relatório de match 3 estados (matched/related/gap) + skillGaps + 2 a 3 interviewTalkingPoints + suggestedDiffs.",
    "2. Em suggestedDiffs, cada item deve conter:",
    "   - section: 'summary' | 'experiences' | 'projects' | 'leadership' | 'skills'",
    "   - targetItemId: id exato do item no JSON do currículo (quando aplicável)",
    "   - before: cópia EXATA do texto original do currículo",
    "   - after: versão reescrita otimizada para ATS com palavras-chave legítimas da vaga",
    "   - rationale: justificativa objetiva",
    "   - groundedInFact: true (NUNCA sugira nada falso)",
    "   - requiresUserMetric: true se a frase ficar mais forte com uma métrica real do candidato; nesse caso use o marcador literal '[INSERIR MÉTRICA]' (ou '[ADD METRIC]' em inglês) e NUNCA invente números, percentuais ou valores.",
    "3. NUNCA adicione habilidades que o candidato não possui nem faça keyword stuffing.",
    `4. ${languageRules}`,
    "5. Responda apenas JSON válido seguindo o schema.",
  ].join("\n");

  const focusBlock = input.focusInstructions
    ? `\nINSTRUÇÕES ADICIONAIS DO USUÁRIO:\n${input.focusInstructions.trim()}\n`
    : "";

  const prompt = `CURRÍCULO REAL (JSON):\n${compactResume}\n\nVAGA ALVO:\n${cleanJob}${focusBlock}`;

  return { systemInstruction, prompt };
}
