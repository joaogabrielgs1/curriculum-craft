import { z } from "zod";
import { senioritySchema, workModeSchema } from "./job.schema.js";

export const aiProviderSchema = z.enum(["none", "gemini", "openai", "ollama"]);
export type AiProvider = z.infer<typeof aiProviderSchema>;

export const aiModelTierSchema = z.enum(["eco", "strong"]);
export type AiModelTier = z.infer<typeof aiModelTierSchema>;

export const jobSearchPreferencesSchema = z.object({
  targetRoles: z.array(z.string().trim().min(1)).default([]),
  technologies: z.array(z.string().trim().min(1)).default([]),
  workModes: z.array(workModeSchema).default(["remote"]),
  seniorities: z.array(senioritySchema).default([]),
  locations: z.array(z.string().trim().min(1)).default(["Brasil", "Remote"]),
});
export type JobSearchPreferences = z.infer<typeof jobSearchPreferencesSchema>;

export const appSettingsSchema = z.object({
  defaultAiProvider: aiProviderSchema.default("none"),
  ecoModel: z.string().trim().min(1).default("gemini-3.5-flash-lite"),
  strongModel: z.string().trim().min(1).default("gemini-4-hydrogen"),
  dailyTokenLimit: z.number().int().min(0).default(50_000),
  monthlyBudgetUsd: z.number().min(0).default(2),
  cacheEnabled: z.boolean().default(true),
  jobSearchPreferences: jobSearchPreferencesSchema.default({
    targetRoles: [],
    technologies: [],
    workModes: ["remote"],
    seniorities: [],
    locations: ["Brasil", "Remote"],
  }),
});
export type AppSettings = z.infer<typeof appSettingsSchema>;

export const updateAppSettingsInputSchema = appSettingsSchema.partial();
export type UpdateAppSettingsInput = z.infer<typeof updateAppSettingsInputSchema>;

export const aiProviderRuntimeStatusSchema = z.object({
  provider: z.enum(["gemini", "openai", "ollama"]),
  configured: z.boolean(),
  recommendedEcoModel: z.string().min(1),
  recommendedStrongModel: z.string().min(1),
  endpointOrHint: z.string().min(1),
  isLocalFree: z.boolean(),
});
export type AiProviderRuntimeStatus = z.infer<typeof aiProviderRuntimeStatusSchema>;

export const appSettingsRecordSchema = appSettingsSchema.extend({
  id: z.uuid(),
  updatedAt: z.iso.datetime(),
});
export type AppSettingsRecord = z.infer<typeof appSettingsRecordSchema>;
