import type { AiProvider, AppSettingsRecord, JobSearchPreferences } from "@curriculum-craft/shared";

export interface SettingsEntity {
  id: string;
  defaultAiProvider: AiProvider;
  ecoModel: string;
  strongModel: string;
  dailyTokenLimit: number;
  monthlyBudgetUsd: number;
  cacheEnabled: boolean;
  jobSearchPreferences: JobSearchPreferences;
  updatedAt: Date;
}

export function toAppSettingsRecord(entity: SettingsEntity): AppSettingsRecord {
  return {
    id: entity.id,
    defaultAiProvider: entity.defaultAiProvider,
    ecoModel: entity.ecoModel,
    strongModel: entity.strongModel,
    dailyTokenLimit: entity.dailyTokenLimit,
    monthlyBudgetUsd: entity.monthlyBudgetUsd,
    cacheEnabled: entity.cacheEnabled,
    jobSearchPreferences: entity.jobSearchPreferences,
    updatedAt: entity.updatedAt.toISOString(),
  };
}
