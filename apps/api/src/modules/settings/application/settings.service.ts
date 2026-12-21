import type {
  AiProviderRuntimeStatus,
  AppSettingsRecord,
  UpdateAppSettingsInput,
} from "@curriculum-craft/shared";
import type { ApiEnv } from "../../../config/env.js";
import { toAppSettingsRecord, type SettingsEntity } from "../domain/settings.entity.js";
import type { SettingsRepository } from "../ports/settings.repository.js";

export interface SettingsWithRuntimeStatus {
  settings: AppSettingsRecord;
  providers: AiProviderRuntimeStatus[];
}

export class SettingsService {
  constructor(
    private readonly repository: SettingsRepository,
    private readonly env: ApiEnv,
  ) {}

  private buildEnvDefaults(): Omit<SettingsEntity, "id" | "updatedAt"> {
    const provider = this.env.AI_DEFAULT_PROVIDER;
    const ecoModel =
      provider === "openai"
        ? this.env.AI_OPENAI_ECO_MODEL
        : provider === "ollama"
          ? this.env.AI_OLLAMA_ECO_MODEL
          : this.env.AI_GEMINI_ECO_MODEL;
    const strongModel =
      provider === "openai"
        ? this.env.AI_OPENAI_STRONG_MODEL
        : provider === "ollama"
          ? this.env.AI_OLLAMA_STRONG_MODEL
          : this.env.AI_GEMINI_STRONG_MODEL;

    return {
      defaultAiProvider: provider,
      ecoModel,
      strongModel,
      dailyTokenLimit: this.env.AI_DAILY_TOKEN_LIMIT,
      monthlyBudgetUsd: this.env.AI_MONTHLY_BUDGET_USD,
      cacheEnabled: this.env.AI_CACHE_ENABLED,
      jobSearchPreferences: {
        targetRoles: [],
        technologies: [],
        workModes: ["remote"],
        seniorities: [],
        locations: ["Brasil", "Remote"],
      },
    };
  }

  getProviderStatuses(): AiProviderRuntimeStatus[] {
    return [
      {
        provider: "gemini",
        configured: Boolean(this.env.GEMINI_API_KEY),
        recommendedEcoModel: this.env.AI_GEMINI_ECO_MODEL,
        recommendedStrongModel: this.env.AI_GEMINI_STRONG_MODEL,
        endpointOrHint: this.env.GEMINI_API_KEY
          ? "GEMINI_API_KEY detectada no ambiente"
          : "Defina GEMINI_API_KEY no arquivo .env (Google AI Studio)",
        isLocalFree: false,
      },
      {
        provider: "openai",
        configured: Boolean(this.env.OPENAI_API_KEY),
        recommendedEcoModel: this.env.AI_OPENAI_ECO_MODEL,
        recommendedStrongModel: this.env.AI_OPENAI_STRONG_MODEL,
        endpointOrHint: this.env.OPENAI_API_KEY
          ? "OPENAI_API_KEY detectada no ambiente"
          : "Defina OPENAI_API_KEY no arquivo .env",
        isLocalFree: false,
      },
      {
        provider: "ollama",
        configured: Boolean(this.env.OLLAMA_BASE_URL),
        recommendedEcoModel: this.env.AI_OLLAMA_ECO_MODEL,
        recommendedStrongModel: this.env.AI_OLLAMA_STRONG_MODEL,
        endpointOrHint: `Servidor local em ${this.env.OLLAMA_BASE_URL} (custo USD 0)`,
        isLocalFree: true,
      },
    ];
  }

  async get(): Promise<SettingsWithRuntimeStatus> {
    const entity = await this.repository.getOrCreateDefault(this.buildEnvDefaults());
    return {
      settings: toAppSettingsRecord(entity),
      providers: this.getProviderStatuses(),
    };
  }

  async update(patch: UpdateAppSettingsInput): Promise<SettingsWithRuntimeStatus> {
    const entity = await this.repository.update(this.buildEnvDefaults(), patch);
    return {
      settings: toAppSettingsRecord(entity),
      providers: this.getProviderStatuses(),
    };
  }
}
