import { createAppInfo } from "@curriculum-craft/shared";
import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import { parseEnv, type ApiEnv } from "./config/env.js";
import { registerErrorHandler } from "./shared/errors.js";

export interface BuildAppOptions {
  env?: ApiEnv;
  logger?: boolean;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const env = options.env ?? parseEnv();
  const isTest = env.NODE_ENV === "test";

  const app = Fastify({
    logger: options.logger ?? (isTest ? false : { level: env.LOG_LEVEL }),
  });

  await app.register(cors, {
    origin: env.WEB_URL,
    credentials: false,
  });

  registerErrorHandler(app);

  app.get("/health", async () => {
    return {
      status: "ok" as const,
      service: "api" as const,
      app: createAppInfo(),
      aiProvider: env.AI_DEFAULT_PROVIDER,
      latexEngine: env.LATEX_ENGINE,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  });

  app.get("/api/v1/info", async () => {
    return {
      app: createAppInfo(),
      features: {
        localFirst: true,
        authEnabled: false,
        latexOnDemand: true,
        costAwareAi: true,
      },
    };
  });

  return app;
}
