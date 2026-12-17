export const APP_NAME = "CurriculumCraft" as const;
export const APP_VERSION = "0.1.0" as const;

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
