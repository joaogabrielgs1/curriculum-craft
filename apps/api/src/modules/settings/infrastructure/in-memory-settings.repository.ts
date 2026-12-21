import type { UpdateAppSettingsInput } from "@curriculum-craft/shared";
import crypto from "node:crypto";
import type { SettingsEntity } from "../domain/settings.entity.js";
import type { SettingsRepository } from "../ports/settings.repository.js";

export class InMemorySettingsRepository implements SettingsRepository {
  private current: SettingsEntity | null = null;

  async getOrCreateDefault(
    defaults: Omit<SettingsEntity, "id" | "updatedAt">,
  ): Promise<SettingsEntity> {
    if (!this.current) {
      this.current = {
        ...defaults,
        jobSearchPreferences: structuredClone(defaults.jobSearchPreferences),
        id: crypto.randomUUID(),
        updatedAt: new Date(),
      };
    }
    return structuredClone(this.current);
  }

  async update(
    defaults: Omit<SettingsEntity, "id" | "updatedAt">,
    patch: UpdateAppSettingsInput,
  ): Promise<SettingsEntity> {
    const existing = await this.getOrCreateDefault(defaults);
    const updated: SettingsEntity = {
      ...existing,
      ...(patch.defaultAiProvider !== undefined
        ? { defaultAiProvider: patch.defaultAiProvider }
        : {}),
      ...(patch.ecoModel !== undefined ? { ecoModel: patch.ecoModel } : {}),
      ...(patch.strongModel !== undefined ? { strongModel: patch.strongModel } : {}),
      ...(patch.dailyTokenLimit !== undefined ? { dailyTokenLimit: patch.dailyTokenLimit } : {}),
      ...(patch.monthlyBudgetUsd !== undefined ? { monthlyBudgetUsd: patch.monthlyBudgetUsd } : {}),
      ...(patch.cacheEnabled !== undefined ? { cacheEnabled: patch.cacheEnabled } : {}),
      ...(patch.jobSearchPreferences !== undefined
        ? { jobSearchPreferences: structuredClone(patch.jobSearchPreferences) }
        : {}),
      updatedAt: new Date(),
    };
    this.current = updated;
    return structuredClone(updated);
  }
}
