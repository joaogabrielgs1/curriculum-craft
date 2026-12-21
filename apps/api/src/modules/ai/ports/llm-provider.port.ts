import type { AiProvider } from "@curriculum-craft/shared";
import type { z } from "zod";

export type ConcreteAiProvider = Exclude<AiProvider, "none">;

export interface LLMGenerateStructuredRequest<TSchema extends z.ZodType> {
  model: string;
  systemInstruction: string;
  prompt: string;
  schema: TSchema;
  schemaName: string;
  maxOutputTokens: number;
  temperature?: number;
}

export interface LLMGenerateStructuredResult<T> {
  data: T;
  rawText: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  provider: ConcreteAiProvider;
  model: string;
}

export interface LLMConnectionTestResult {
  ok: boolean;
  provider: ConcreteAiProvider;
  model: string;
  latencyMs: number;
  message: string;
}

export interface LLMProviderPort {
  readonly name: ConcreteAiProvider;
  isConfigured(): boolean;
  generateStructured<TSchema extends z.ZodType>(
    request: LLMGenerateStructuredRequest<TSchema>,
  ): Promise<LLMGenerateStructuredResult<z.infer<TSchema>>>;
  testConnection(model: string): Promise<LLMConnectionTestResult>;
}
