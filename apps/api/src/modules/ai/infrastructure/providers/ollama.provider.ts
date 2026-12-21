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

interface OllamaChatResponse {
  message?: { content?: string };
  prompt_eval_count?: number;
  eval_count?: number;
  error?: string;
}

export class OllamaLLMProvider implements LLMProviderPort {
  readonly name = "ollama" as const;

  constructor(
    private readonly baseUrl = "http://localhost:11434",
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.baseUrl.trim().length > 0);
  }

  async generateStructured<TSchema extends z.ZodType>(
    request: LLMGenerateStructuredRequest<TSchema>,
  ): Promise<LLMGenerateStructuredResult<z.infer<TSchema>>> {
    const jsonSchema = cleanJsonSchemaForLlm(
      z.toJSONSchema(request.schema) as Record<string, unknown>,
    );

    const startedAt = Date.now();
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl.replace(/\/+$/, "")}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: request.model,
          stream: false,
          format: jsonSchema,
          options: {
            num_predict: request.maxOutputTokens,
            temperature: request.temperature ?? 0.2,
          },
          messages: [
            { role: "system", content: request.systemInstruction },
            { role: "user", content: request.prompt },
          ],
        }),
      });
    } catch (err) {
      throw new AppError(
        "AI_PROVIDER_UNREACHABLE",
        `Não foi possível conectar ao Ollama em ${this.baseUrl}: ${err instanceof Error ? err.message : "erro de rede"}`,
        503,
      );
    }

    const latencyMs = Math.max(1, Date.now() - startedAt);
    const payload = (await response.json().catch(() => null)) as OllamaChatResponse | null;

    if (!response.ok) {
      throw new AppError(
        "AI_PROVIDER_ERROR",
        `Ollama retornou HTTP ${response.status}: ${payload?.error ?? "verifique se o modelo foi baixado com ollama pull"}`,
        502,
      );
    }

    const rawText = payload?.message?.content ?? "";
    if (!rawText.trim()) {
      throw new AppError("AI_EMPTY_RESPONSE", "Ollama retornou resposta vazia.", 502);
    }

    let parsedJson: unknown;
    try {
      parsedJson = extractJsonFromModelText(rawText);
    } catch (err) {
      throw new AppError(
        "AI_INVALID_JSON",
        `Ollama retornou JSON inválido: ${err instanceof Error ? err.message : "erro de parse"}`,
        502,
      );
    }

    const validated = request.schema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AppError(
        "AI_SCHEMA_VALIDATION_FAILED",
        "A saída do Ollama não respeitou o contrato estruturado esperado.",
        502,
        { issues: validated.error.issues },
      );
    }

    return {
      data: validated.data,
      rawText,
      inputTokens:
        payload?.prompt_eval_count ??
        estimateTokenCount(`${request.systemInstruction}\n${request.prompt}`),
      outputTokens: payload?.eval_count ?? estimateTokenCount(rawText),
      latencyMs,
      provider: this.name,
      model: request.model,
    };
  }

  async testConnection(model: string): Promise<LLMConnectionTestResult> {
    const startedAt = Date.now();
    try {
      const res = await this.fetchImpl(`${this.baseUrl.replace(/\/+$/, "")}/api/tags`);
      const latencyMs = Math.max(1, Date.now() - startedAt);
      if (!res.ok) {
        throw new AppError("AI_PROVIDER_ERROR", `Ollama retornou HTTP ${res.status}.`, 502);
      }
      const data = (await res.json().catch(() => ({}))) as {
        models?: Array<{ name?: string }>;
      };
      const installed = (data.models ?? []).map((m) => m.name ?? "");
      const hasModel = installed.some((name) => name === model || name.startsWith(`${model}:`));
      return {
        ok: true,
        provider: this.name,
        model,
        latencyMs,
        message: hasModel
          ? `Ollama online em ${this.baseUrl} com modelo '${model}' disponível.`
          : `Ollama online em ${this.baseUrl}, mas o modelo '${model}' não apareceu em /api/tags (rode: ollama pull ${model}).`,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        "AI_PROVIDER_UNREACHABLE",
        `Ollama offline em ${this.baseUrl}. Inicie o Ollama ou o profile Docker local-ai.`,
        503,
      );
    }
  }
}
