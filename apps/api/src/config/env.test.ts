import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.js";

describe("API environment configuration", () => {
  it("applies safe local-first defaults when env is empty", () => {
    const env = parseEnv({});

    expect(env.NODE_ENV).toBe("development");
    expect(env.API_HOST).toBe("0.0.0.0");
    expect(env.API_PORT).toBe(3000);
    expect(env.AI_DEFAULT_PROVIDER).toBe("none");
    expect(env.LATEX_ENGINE).toBe("pdflatex");
    expect(env.AI_CACHE_ENABLED).toBe(true);
  });

  it("coerces string values from process.env properly", () => {
    const env = parseEnv({
      NODE_ENV: "test",
      API_PORT: "4100",
      AI_DEFAULT_PROVIDER: "ollama",
      AI_CACHE_ENABLED: "false",
      AI_MONTHLY_BUDGET_USD: "5.5",
    });

    expect(env.API_PORT).toBe(4100);
    expect(env.AI_DEFAULT_PROVIDER).toBe("ollama");
    expect(env.AI_CACHE_ENABLED).toBe(false);
    expect(env.AI_MONTHLY_BUDGET_USD).toBe(5.5);
  });

  it("throws a clear error when port or budget is invalid", () => {
    expect(() => parseEnv({ API_PORT: "99999" })).toThrow(/Invalid environment configuration/);
    expect(() => parseEnv({ AI_MONTHLY_BUDGET_USD: "-5" })).toThrow(
      /Invalid environment configuration/,
    );
  });
});
