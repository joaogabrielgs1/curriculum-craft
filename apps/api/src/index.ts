import { createAppInfo, type AppInfo } from "@curriculum-craft/shared";

export interface ApiBootstrapSummary {
  service: "api";
  app: AppInfo;
}

export function getApiBootstrapSummary(): ApiBootstrapSummary {
  return {
    service: "api",
    app: createAppInfo(),
  };
}
