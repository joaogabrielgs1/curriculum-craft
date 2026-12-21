import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { AppError } from "../../../../shared/errors.js";
import {
  cleanJsonSchemaForLlm,
  estimateTokenCount,
  extractJsonFromModelText,
  normalizeGeminiModelName,
} from "../../domain/pricing-and-tokens.js";
import type {
  LLMConnectionTestResult,
  LLMGenerateStructuredRequest,
  LLMGenerateStructuredResult,
  LLMProviderPort,
} from "../../ports/llm-provider.port.js";

export interface GeminiClientLike {
  interactions: {
    create(params: Record<string, unknown>): Promise<{
      output_text?: string | null;
      usage?: {
        total_input_tokens?: number;
        total_output_tokens?: number;
      };
    }>;
  };
}

export class GeminiLLMProvider implements LLMProviderPort {
  readonly name = "gemini" as const;

  constructor(
    private readonly apiKey?: string,
    private readonly clientFactory?: (apiKey: string) => GeminiClientLike,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  private getClient(): GeminiClientLike {
    if (!this.apiKey) {
      throw new AppError(
        "AI_PROVIDER_NOT_CONFIGURED",
        "GEMINI_API_KEY não configurada no ambiente (.env).",
        503,
      );
    }
    if (this.clientFactory) {
      return this.clientFactory(this.apiKey);
    }
    return new GoogleGenAI({ apiKey: this.apiKey }) as unknown as GeminiClientLike;
  }

  async generateStructured<TSchema extends z.ZodType>(
    request: LLMGenerateStructuredRequest<TSchema>,
  ): Promise<LLMGenerateStructuredResult<z.infer<TSchema>>> {
    const client = this.getClient();
    const model = normalizeGeminiModelName(request.model);
    const jsonSchema = cleanJsonSchemaForLlm(
      z.toJSONSchema(request.schema) as Record<string, unknown>,
    );

    const startedAt = Date.now();
    const interaction = await client.interactions.create({
      model,
      system_instruction: request.systemInstruction,
      input: request.prompt,
      store: false,
      generation_config: {
        max_output_tokens: request.maxOutputTokens,
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: jsonSchema,
      },
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const rawText = interaction.output_text ?? "";

    if (!rawText.trim()) {
      throw new AppError("AI_EMPTY_RESPONSE", "Gemini retornou resposta vazia.", 502);
    }

    let parsedJson: unknown;
    try {
      parsedJson = extractJsonFromModelText(rawText);
    } catch (err) {
      throw new AppError(
        "AI_INVALID_JSON",
        `Gemini retornou JSON inválido: ${err instanceof Error ? err.message : "erro de parse"}`,
        502,
      );
    }

    const validated = request.schema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AppError(
        "AI_SCHEMA_VALIDATION_FAILED",
        "A saída do Gemini não respeitou o contrato estruturado esperado.",
        502,
        { issues: validated.error.issues },
      );
    }

    const inputTokens =
      interaction.usage?.total_input_tokens ??
      estimateTokenCount(`${request.systemInstruction}\n${request.prompt}`);
    const outputTokens = interaction.usage?.total_output_tokens ?? estimateTokenCount(rawText);

    return {
      data: validated.data,
      rawText,
      inputTokens,
      outputTokens,
      latencyMs,
      provider: this.name,
      model,
    };
  }

  async testConnection(model: string): Promise<LLMConnectionTestResult> {
    const pingSchema = z.object({ ok: z.boolean(), note: z.string().optional() });
    const normalizedModel = normalizeGeminiModelName(model);
    const res = await this.generateStructured({
      model: normalizedModel,
      systemInstruction: 'Respond strictly with JSON {"ok": true, "note": "ready"}.',
      prompt: "Ping",
      schema: pingSchema,
      schemaName: "connection_ping",
      maxOutputTokens: 32,
    });
    return {
      ok: Boolean(res.data.ok),
      provider: this.name,
      model: res.model,
      latencyMs: res.latencyMs,
      message: `Conectado ao Gemini (${res.model}) em ${res.latencyMs}ms.`,
    };
  }
}
