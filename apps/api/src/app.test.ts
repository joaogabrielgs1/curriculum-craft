import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { buildApp } from "./app.js";
import { parseEnv } from "./config/env.js";
import type { DatabaseConnection } from "./db/client.js";
import { BudgetExceededError } from "./shared/errors.js";

describe("Fastify API app", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  async function createTestApp() {
    const env = parseEnv({ NODE_ENV: "test" });
    const app = await buildApp({ env, logger: false });
    cleanups.push(() => app.close());
    return app;
  }

  it("GET /health returns service health and local-first metadata", async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("api");
    expect(body.database).toBe("not_configured");
    expect(body.app.name).toBe("CurriculumCraft");
    expect(body.aiProvider).toBe("none");
    expect(body.latexEngine).toBe("pdflatex");
    expect(typeof body.timestamp).toBe("string");
  });

  it("GET /health reports database up or degraded based on db connection health", async () => {
    const env = parseEnv({ NODE_ENV: "test" });

    const healthyDb = {
      checkHealth: async () => true,
      close: async () => undefined,
    } as unknown as DatabaseConnection;

    const appUp = await buildApp({ env, logger: false, db: healthyDb });
    cleanups.push(() => appUp.close());
    const resUp = await appUp.inject({ method: "GET", url: "/health" });
    expect(resUp.statusCode).toBe(200);
    expect(resUp.json().status).toBe("ok");
    expect(resUp.json().database).toBe("up");

    const brokenDb = {
      checkHealth: async () => false,
      close: async () => undefined,
    } as unknown as DatabaseConnection;

    const appDown = await buildApp({ env, logger: false, db: brokenDb });
    cleanups.push(() => appDown.close());
    const resDown = await appDown.inject({ method: "GET", url: "/health" });
    expect(resDown.statusCode).toBe(200);
    expect(resDown.json().status).toBe("degraded");
    expect(resDown.json().database).toBe("down");
  });

  it("GET /api/v1/info exposes core local-first capabilities", async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/info",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      app: {
        name: "CurriculumCraft",
        version: "1.0.0",
        mode: "local-first",
      },
      features: {
        localFirst: true,
        authEnabled: false,
        latexOnDemand: true,
        costAwareAi: true,
      },
    });
  });

  it("maps ZodError, AppError and unexpected Error consistently without leaking internals", async () => {
    const app = await createTestApp();

    app.get("/_test/zod", async () => {
      z.object({ email: z.email() }).parse({ email: "invalid" });
    });

    app.get("/_test/budget", async () => {
      throw new BudgetExceededError("Monthly limit reached", { limitUsd: 2 });
    });

    app.get("/_test/crash", async () => {
      throw new Error("Sensitive internal database password leak");
    });

    const zodRes = await app.inject({ method: "GET", url: "/_test/zod" });
    expect(zodRes.statusCode).toBe(400);
    expect(zodRes.json().error.code).toBe("VALIDATION_ERROR");

    const budgetRes = await app.inject({ method: "GET", url: "/_test/budget" });
    expect(budgetRes.statusCode).toBe(429);
    expect(budgetRes.json().error.code).toBe("AI_BUDGET_EXCEEDED");
    expect(budgetRes.json().error.details).toEqual({ limitUsd: 2 });

    const crashRes = await app.inject({ method: "GET", url: "/_test/crash" });
    expect(crashRes.statusCode).toBe(500);
    expect(crashRes.json().error.code).toBe("INTERNAL_SERVER_ERROR");
    expect(crashRes.body).not.toContain("Sensitive internal database password leak");
  });
});
