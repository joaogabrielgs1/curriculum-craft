import { updateAppSettingsInputSchema } from "@curriculum-craft/shared";
import type { FastifyInstance } from "fastify";
import type { SettingsService } from "../application/settings.service.js";

export function registerSettingsRoutes(
  app: FastifyInstance,
  settingsService: SettingsService,
): void {
  app.get("/api/v1/settings", async () => {
    return settingsService.get();
  });

  app.patch("/api/v1/settings", async (request) => {
    const patch = updateAppSettingsInputSchema.parse(request.body ?? {});
    return settingsService.update(patch);
  });
}
