import type { UpdateAppSettingsInput } from "@curriculum-craft/shared";
import type { SettingsEntity } from "../domain/settings.entity.js";

export interface SettingsRepository {
  getOrCreateDefault(defaults: Omit<SettingsEntity, "id" | "updatedAt">): Promise<SettingsEntity>;
  update(
    defaults: Omit<SettingsEntity, "id" | "updatedAt">,
    patch: UpdateAppSettingsInput,
  ): Promise<SettingsEntity>;
}
