import type { z } from "zod";
import { AppError } from "../../../../shared/errors.js";
import type {
  ConcreteAiProvider,
  LLMConnectionTestResult,
  LLMGenerateStructuredRequest,
  LLMGenerateStructuredResult,
  LLMProviderPort,
} from "../../ports/llm-provider.port.js";

export type MockResponder = (request: {
  schemaName: string;
  model: string;
  prompt: string;
  systemInstruction: string;
}) => unknown;

/**
 * Deterministic zero-cost LLM provider used in automated unit/contract tests
 * and anti-hallucination evals so CI never spends real tokens.
 */
export class MockLLMProvider implements LLMProviderPort {
  public callCount = 0;
  public lastRequest: {
    schemaName: string;
    model: string;
    prompt: string;
    systemInstruction: string;
  } | null = null;

  constructor(
    public readonly name: ConcreteAiProvider,
    private responder: MockResponder,
    private readonly options: {
      configured?: boolean;
      inputTokens?: number;
      outputTokens?: number;
      latencyMs?: number;
    } = {},
  ) {}

  setResponder(responder: MockResponder): void {
    this.responder = responder;
  }

  isConfigured(): boolean {
    return this.options.configured ?? true;
  }

  async generateStructured<TSchema extends z.ZodType>(
    request: LLMGenerateStructuredRequest<TSchema>,
  ): Promise<LLMGenerateStructuredResult<z.infer<TSchema>>> {
    this.callCount++;
    this.lastRequest = {
      schemaName: request.schemaName,
      model: request.model,
      prompt: request.prompt,
      systemInstruction: request.systemInstruction,
    };

    const rawOutput = this.responder(this.lastRequest);
    const validated = request.schema.safeParse(rawOutput);
    if (!validated.success) {
      throw new AppError(
        "AI_SCHEMA_VALIDATION_FAILED",
        "MockLLMProvider gerou saída incompatível com o schema Zod esperado.",
        502,
        { issues: validated.error.issues },
      );
    }

    const rawText = JSON.stringify(validated.data);
    return {
      data: validated.data,
      rawText,
      inputTokens: this.options.inputTokens ?? 420,
      outputTokens: this.options.outputTokens ?? 280,
      latencyMs: this.options.latencyMs ?? 12,
      provider: this.name,
      model: request.model,
    };
  }

  async testConnection(model: string): Promise<LLMConnectionTestResult> {
    return {
      ok: true,
      provider: this.name,
      model,
      latencyMs: this.options.latencyMs ?? 5,
      message: `Mock provider '${this.name}' pronto (${model}).`,
    };
  }
}
