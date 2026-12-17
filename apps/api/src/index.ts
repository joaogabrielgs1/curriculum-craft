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

export { buildApp, type BuildAppOptions } from "./app.js";
export { envSchema, parseEnv, type ApiEnv } from "./config/env.js";
export { createDatabaseConnection, type Database, type DatabaseConnection } from "./db/client.js";
export * as dbSchema from "./db/schema.js";
export {
  AppError,
  BudgetExceededError,
  ConflictError,
  NotFoundError,
  registerErrorHandler,
} from "./shared/errors.js";
