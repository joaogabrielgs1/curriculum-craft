import type { AiOperation, AiProvider } from "@curriculum-craft/shared";
import crypto from "node:crypto";
import { stripHtmlToText } from "../../jobs/domain/url-guard.js";

export interface ModelPricingPerMillionUsd {
  input: number;
  output: number;
}

const MODEL_PRICING_USD_PER_1M: Record<string, ModelPricingPerMillionUsd> = {
  // Google Gemini current models
  "gemini-3.5-flash-lite": { input: 0.1, output: 0.4 },
  "gemini-3.1-flash-lite": { input: 0.075, output: 0.3 },
  "gemini-4-hydrogen": { input: 0.3, output: 1.5 },
  "gemini-4-neon": { input: 1.25, output: 5.0 },
  "gemini-4-carbon": { input: 2.5, output: 10.0 },
  // OpenAI models
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
  "gpt-4.1-nano": { input: 0.1, output: 0.4 },
  "gpt-4o": { input: 2.5, output: 10.0 },
  "gpt-4.1": { input: 2.0, output: 8.0 },
};

const FALLBACK_COMMERCIAL_PRICING: ModelPricingPerMillionUsd = {
  input: 0.5,
  output: 2.0,
};

/**
 * Deterministic fast token estimator (~4 chars per token for Latin/tech prose
 * with a small structural safety margin). Used for zero-cost pre-call estimates.
 */
export function estimateTokenCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.max(1, Math.ceil(trimmed.length / 3.8));
}

export function resolveModelPricing(
  provider: AiProvider,
  model: string,
): ModelPricingPerMillionUsd {
  if (provider === "ollama" || provider === "none") {
    return { input: 0, output: 0 };
  }
  const normalized = model.trim().toLowerCase();
  return MODEL_PRICING_USD_PER_1M[normalized] ?? FALLBACK_COMMERCIAL_PRICING;
}

export function estimateCostUsd(
  provider: AiProvider,
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const pricing = resolveModelPricing(provider, model);
  const cost =
    (Math.max(0, inputTokens) / 1_000_000) * pricing.input +
    (Math.max(0, outputTokens) / 1_000_000) * pricing.output;
  return Number(cost.toFixed(6));
}

export function computeAiCacheKey(input: {
  operation: AiOperation;
  provider: AiProvider;
  model: string;
  promptVersion: string;
  payload: unknown;
}): string {
  const canonical = JSON.stringify({
    op: input.operation,
    provider: input.provider,
    model: input.model.trim().toLowerCase(),
    promptVersion: input.promptVersion,
    payload: input.payload,
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

/**
 * Strips HTML tags, collapses repeated whitespace and truncates oversized
 * job descriptions / resumes to protect token budgets before invoking an LLM.
 */
export function sanitizeTextForLlm(rawText: string, maxChars: number): string {
  const cleaned = stripHtmlToText(rawText)
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (cleaned.length <= maxChars) {
    return cleaned;
  }
  return `${cleaned.slice(0, maxChars)}\n...[truncado para economia de tokens]`;
}

/**
 * Prevents sending deprecated Gemini 1.5/2.0/2.5 model identifiers from older
 * configs to the Gemini API, upgrading automatically to current models.
 */
export function normalizeGeminiModelName(model: string): string {
  const trimmed = model.trim();
  const lower = trimmed.toLowerCase();
  if (/^gemini-(1\.5|2\.0|2\.5)-/.test(lower) || lower === "gemini-4-argon") {
    return lower.includes("lite") || lower.includes("flash")
      ? "gemini-3.5-flash-lite"
      : "gemini-4-hydrogen";
  }
  return trimmed;
}

export function extractJsonFromModelText(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    // Try extracting the outermost JSON object if the model added prose around it
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("Model did not return valid JSON");
  }
}

export function cleanJsonSchemaForLlm(schemaObj: Record<string, unknown>): Record<string, unknown> {
  const cleanNode = (node: unknown): unknown => {
    if (Array.isArray(node)) {
      return node.map(cleanNode);
    }
    if (!node || typeof node !== "object") {
      return node;
    }
    const source = node as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(source)) {
      if (
        key === "$schema" ||
        key === "propertyNames" ||
        key === "exclusiveMinimum" ||
        key === "exclusiveMaximum" ||
        key === "default"
      ) {
        continue;
      }
      out[key] = cleanNode(value);
    }
    return out;
  };

  return cleanNode(schemaObj) as Record<string, unknown>;
}
