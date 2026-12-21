export const APP_NAME = "CurriculumCraft" as const;
export const APP_VERSION = "1.0.0" as const;

export interface AppInfo {
  name: typeof APP_NAME;
  version: typeof APP_VERSION;
  mode: "local-first";
}

export function createAppInfo(): AppInfo {
  return {
    name: APP_NAME,
    version: APP_VERSION,
    mode: "local-first",
  };
}

export * from "./schemas/resume.schema.js";
export * from "./schemas/job.schema.js";
export * from "./schemas/ats.schema.js";
export * from "./schemas/settings.schema.js";
export * from "./schemas/ai.schema.js";
