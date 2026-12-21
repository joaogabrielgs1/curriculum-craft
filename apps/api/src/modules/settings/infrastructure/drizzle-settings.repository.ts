import type { AiProvider, UpdateAppSettingsInput } from "@curriculum-craft/shared";
import { eq } from "drizzle-orm";
import type { Database } from "../../../db/client.js";
import { appSettings } from "../../../db/schema.js";
import type { SettingsEntity } from "../domain/settings.entity.js";
import type { SettingsRepository } from "../ports/settings.repository.js";

function mapRow(row: typeof appSettings.$inferSelect): SettingsEntity {
  return {
    id: row.id,
    defaultAiProvider: row.defaultAiProvider as AiProvider,
    ecoModel: row.ecoModel,
    strongModel: row.strongModel,
    dailyTokenLimit: row.dailyTokenLimit,
    monthlyBudgetUsd: Number(row.monthlyBudgetUsd),
    cacheEnabled: row.cacheEnabled,
    jobSearchPreferences: row.jobSearchPreferences,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleSettingsRepository implements SettingsRepository {
  constructor(private readonly db: Database) {}

  async getOrCreateDefault(
    defaults: Omit<SettingsEntity, "id" | "updatedAt">,
  ): Promise<SettingsEntity> {
    const existing = await this.db.select().from(appSettings).limit(1);
    if (existing[0]) {
      return mapRow(existing[0]);
    }

    const [inserted] = await this.db
      .insert(appSettings)
      .values({
        defaultAiProvider: defaults.defaultAiProvider,
        ecoModel: defaults.ecoModel,
        strongModel: defaults.strongModel,
        dailyTokenLimit: defaults.dailyTokenLimit,
        monthlyBudgetUsd: defaults.monthlyBudgetUsd.toFixed(4),
        cacheEnabled: defaults.cacheEnabled,
        jobSearchPreferences: defaults.jobSearchPreferences,
      })
      .returning();

    return mapRow(inserted!);
  }

  async update(
    defaults: Omit<SettingsEntity, "id" | "updatedAt">,
    patch: UpdateAppSettingsInput,
  ): Promise<SettingsEntity> {
    const existing = await this.getOrCreateDefault(defaults);
    const [updated] = await this.db
      .update(appSettings)
      .set({
        ...(patch.defaultAiProvider !== undefined
          ? { defaultAiProvider: patch.defaultAiProvider }
          : {}),
        ...(patch.ecoModel !== undefined ? { ecoModel: patch.ecoModel } : {}),
        ...(patch.strongModel !== undefined ? { strongModel: patch.strongModel } : {}),
        ...(patch.dailyTokenLimit !== undefined ? { dailyTokenLimit: patch.dailyTokenLimit } : {}),
        ...(patch.monthlyBudgetUsd !== undefined
          ? { monthlyBudgetUsd: patch.monthlyBudgetUsd.toFixed(4) }
          : {}),
        ...(patch.cacheEnabled !== undefined ? { cacheEnabled: patch.cacheEnabled } : {}),
        ...(patch.jobSearchPreferences !== undefined
          ? { jobSearchPreferences: patch.jobSearchPreferences }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(appSettings.id, existing.id))
      .returning();

    return mapRow(updated!);
  }
}
