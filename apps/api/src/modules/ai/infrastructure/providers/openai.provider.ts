import { z } from "zod";
import { AppError } from "../../../../shared/errors.js";
import {
  cleanJsonSchemaForLlm,
  estimateTokenCount,
  extractJsonFromModelText,
} from "../../domain/pricing-and-tokens.js";
import type {
  LLMConnectionTestResult,
  LLMGenerateStructuredRequest,
  LLMGenerateStructuredResult,
  LLMProviderPort,
} from "../../ports/llm-provider.port.js";

interface OpenAiChatResponse {
  choices?: Array<{
    message?: { content?: string | null };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
  error?: { message?: string };
}

export class OpenAiLLMProvider implements LLMProviderPort {
  readonly name = "openai" as const;

  constructor(
    private readonly apiKey?: string,
    private readonly baseUrl = "https://api.openai.com/v1",
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  async generateStructured<TSchema extends z.ZodType>(
    request: LLMGenerateStructuredRequest<TSchema>,
  ): Promise<LLMGenerateStructuredResult<z.infer<TSchema>>> {
    if (!this.apiKey) {
      throw new AppError(
        "AI_PROVIDER_NOT_CONFIGURED",
        "OPENAI_API_KEY não configurada no ambiente (.env).",
        503,
      );
    }

    const jsonSchema = cleanJsonSchemaForLlm(
      z.toJSONSchema(request.schema) as Record<string, unknown>,
    );
    const schemaInstruction = `${request.systemInstruction}\n\nRetorne APENAS um objeto JSON válido seguindo exatamente este JSON Schema:\n${JSON.stringify(jsonSchema)}`;

    const startedAt = Date.now();
    const response = await this.fetchImpl(`${this.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: request.model,
        temperature: request.temperature ?? 0.2,
        max_tokens: request.maxOutputTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: schemaInstruction },
          { role: "user", content: request.prompt },
        ],
      }),
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const payload = (await response.json().catch(() => null)) as OpenAiChatResponse | null;

    if (!response.ok) {
      throw new AppError(
        "AI_PROVIDER_ERROR",
        `OpenAI retornou HTTP ${response.status}: ${payload?.error?.message ?? "falha na chamada"}`,
        502,
      );
    }

    const rawText = payload?.choices?.[0]?.message?.content ?? "";
    if (!rawText.trim()) {
      throw new AppError("AI_EMPTY_RESPONSE", "OpenAI retornou resposta vazia.", 502);
    }

    let parsedJson: unknown;
    try {
      parsedJson = extractJsonFromModelText(rawText);
    } catch (err) {
      throw new AppError(
        "AI_INVALID_JSON",
        `OpenAI retornou JSON inválido: ${err instanceof Error ? err.message : "erro de parse"}`,
        502,
      );
    }

    const validated = request.schema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AppError(
        "AI_SCHEMA_VALIDATION_FAILED",
        "A saída da OpenAI não respeitou o contrato estruturado esperado.",
        502,
        { issues: validated.error.issues },
      );
    }

    return {
      data: validated.data,
      rawText,
      inputTokens:
        payload?.usage?.prompt_tokens ??
        estimateTokenCount(`${schemaInstruction}\n${request.prompt}`),
      outputTokens: payload?.usage?.completion_tokens ?? estimateTokenCount(rawText),
      latencyMs,
      provider: this.name,
      model: request.model,
    };
  }

  async testConnection(model: string): Promise<LLMConnectionTestResult> {
    const pingSchema = z.object({ ok: z.boolean() });
    const res = await this.generateStructured({
      model,
      systemInstruction: 'Return JSON {"ok": true}.',
      prompt: "Ping",
      schema: pingSchema,
      schemaName: "connection_ping",
      maxOutputTokens: 24,
      temperature: 0,
    });
    return {
      ok: Boolean(res.data.ok),
      provider: this.name,
      model: res.model,
      latencyMs: res.latencyMs,
      message: `Conectado à OpenAI (${res.model}) em ${res.latencyMs}ms.`,
    };
  }
}
