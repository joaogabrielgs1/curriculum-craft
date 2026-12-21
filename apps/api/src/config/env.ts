import { aiProviderSchema } from "@curriculum-craft/shared";
import { z } from "zod";

const booleanFromEnv = z.union([z.boolean(), z.string()]).transform((value) => {
  if (typeof value === "boolean") return value;
  const normalized = value.trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
});

const optionalNonEmptyString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined));

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_HOST: z.string().trim().min(1).default("0.0.0.0"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  WEB_URL: z.url().default("http://localhost:5173"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  PDF_STORAGE_DIR: z.string().trim().min(1).default("./data/pdfs"),
  DATABASE_URL: optionalNonEmptyString,
  LATEX_ENGINE: z.enum(["pdflatex", "tectonic"]).default("pdflatex"),
  LATEX_COMPILE_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(15000),
  AI_DEFAULT_PROVIDER: aiProviderSchema.default("none"),
  GEMINI_API_KEY: optionalNonEmptyString,
  AI_GEMINI_ECO_MODEL: z.string().trim().min(1).default("gemini-3.5-flash-lite"),
  AI_GEMINI_STRONG_MODEL: z.string().trim().min(1).default("gemini-4-hydrogen"),
  OPENAI_API_KEY: optionalNonEmptyString,
  AI_OPENAI_ECO_MODEL: z.string().trim().min(1).default("gpt-4o-mini"),
  AI_OPENAI_STRONG_MODEL: z.string().trim().min(1).default("gpt-4o"),
  OLLAMA_BASE_URL: z.url().default("http://localhost:11434"),
  AI_OLLAMA_ECO_MODEL: z.string().trim().min(1).default("llama3.2"),
  AI_OLLAMA_STRONG_MODEL: z.string().trim().min(1).default("qwen2.5:14b"),
  AI_DAILY_TOKEN_LIMIT: z.coerce.number().int().min(0).default(50_000),
  AI_MONTHLY_BUDGET_USD: z.coerce.number().min(0).default(2),
  AI_CACHE_ENABLED: booleanFromEnv.default(true),
  ADZUNA_APP_ID: optionalNonEmptyString,
  ADZUNA_APP_KEY: optionalNonEmptyString,
  ADZUNA_DEFAULT_COUNTRY: z.string().trim().min(2).max(5).default("br"),
});

export type ApiEnv = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined> = process.env): ApiEnv {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  return result.data;
}
