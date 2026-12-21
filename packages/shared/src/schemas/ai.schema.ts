import { z } from "zod";
import {
  aiTailorReportSchema,
  requirementEvidenceItemSchema,
  resumeDiffItemSchema,
} from "./ats.schema.js";
import { jobStructuredRequirementsSchema } from "./job.schema.js";
import { resumeContentSchema, resumeLanguageSchema } from "./resume.schema.js";
import { aiModelTierSchema, aiProviderSchema } from "./settings.schema.js";

export const aiOperationSchema = z.enum([
  "connection_test",
  "extract_job",
  "import_resume",
  "match_job",
  "tailor_resume",
]);
export type AiOperation = z.infer<typeof aiOperationSchema>;

export const aiUsageStatusSchema = z.enum(["ok", "cache_hit", "budget_blocked", "error"]);
export type AiUsageStatus = z.infer<typeof aiUsageStatusSchema>;

export const aiExecutionMetaSchema = z.object({
  operation: aiOperationSchema,
  provider: aiProviderSchema,
  model: z.string().min(1),
  tier: aiModelTierSchema,
  promptVersion: z.string().min(1),
  cacheHit: z.boolean(),
  cacheKey: z.string().min(1),
  inputTokens: z.number().int().min(0),
  outputTokens: z.number().int().min(0),
  estimatedCostUsd: z.number().min(0),
  latencyMs: z.number().int().min(0),
  dailyTokensUsed: z.number().int().min(0),
  dailyTokenLimit: z.number().int().min(0),
  monthlyCostUsd: z.number().min(0),
  monthlyBudgetUsd: z.number().min(0),
});
export type AiExecutionMeta = z.infer<typeof aiExecutionMetaSchema>;

export const aiCostEstimateInputSchema = z.object({
  operation: z.enum(["extract_job", "import_resume", "match_job", "tailor_resume"]),
  tier: aiModelTierSchema.optional(),
  inputText: z.string().trim().max(60_000).optional(),
  resumeId: z.uuid().optional(),
  jobId: z.uuid().optional(),
  jobDescription: z.string().trim().max(30_000).optional(),
});
export type AiCostEstimateInput = z.infer<typeof aiCostEstimateInputSchema>;

export const aiCostEstimateSchema = z.object({
  operation: aiOperationSchema,
  provider: aiProviderSchema,
  providerConfigured: z.boolean(),
  model: z.string().min(1),
  tier: aiModelTierSchema,
  promptVersion: z.string().min(1),
  estimatedInputTokens: z.number().int().min(0),
  estimatedOutputTokens: z.number().int().min(0),
  estimatedCostUsd: z.number().min(0),
  cacheLikelyHit: z.boolean(),
  budgetExceeded: z.boolean(),
  budgetWarning: z.string().nullable(),
});
export type AiCostEstimate = z.infer<typeof aiCostEstimateSchema>;

export const aiUsageLogRecordSchema = z.object({
  id: z.uuid(),
  operation: aiOperationSchema,
  provider: aiProviderSchema,
  model: z.string().min(1),
  promptVersion: z.string().min(1),
  inputTokens: z.number().int().min(0),
  outputTokens: z.number().int().min(0),
  estimatedCostUsd: z.number().min(0),
  latencyMs: z.number().int().min(0),
  cacheHit: z.boolean(),
  status: aiUsageStatusSchema,
  errorMessage: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type AiUsageLogRecord = z.infer<typeof aiUsageLogRecordSchema>;

export const aiUsageLedgerSchema = z.object({
  provider: aiProviderSchema,
  cacheEnabled: z.boolean(),
  today: z.object({
    tokensUsed: z.number().int().min(0),
    tokenLimit: z.number().int().min(0),
    percentUsed: z.number().min(0),
    callsCount: z.number().int().min(0),
    cacheHitsCount: z.number().int().min(0),
  }),
  month: z.object({
    costUsd: z.number().min(0),
    budgetUsd: z.number().min(0),
    percentUsed: z.number().min(0),
    totalCalls: z.number().int().min(0),
    cacheHitsCount: z.number().int().min(0),
    cacheHitRatePercent: z.number().min(0).max(100),
    budgetBlockedCount: z.number().int().min(0),
  }),
  byOperation: z.array(
    z.object({
      operation: z.string(),
      calls: z.number().int().min(0),
      cacheHits: z.number().int().min(0),
      totalTokens: z.number().int().min(0),
      totalCostUsd: z.number().min(0),
    }),
  ),
  recentLogs: z.array(aiUsageLogRecordSchema),
});
export type AiUsageLedger = z.infer<typeof aiUsageLedgerSchema>;

export const aiExtractJobInputSchema = z
  .object({
    jobId: z.uuid().optional(),
    rawText: z.string().trim().min(20).max(30_000).optional(),
    title: z.string().trim().max(160).optional(),
    company: z.string().trim().max(140).optional(),
    tier: aiModelTierSchema.optional(),
    bypassCache: z.boolean().default(false),
  })
  .refine((v) => Boolean(v.jobId || v.rawText), {
    message: "Informe jobId ou rawText com a descrição da vaga.",
  });
export type AiExtractJobInput = z.infer<typeof aiExtractJobInputSchema>;

export const aiImportResumeInputSchema = z
  .object({
    rawText: z.string().trim().min(30).max(40_000).optional(),
    pdfBase64: z.string().trim().min(30).max(10_000_000).optional(),
    language: resumeLanguageSchema.optional(),
    tier: aiModelTierSchema.optional(),
    bypassCache: z.boolean().default(false),
  })
  .refine((v) => Boolean(v.rawText || v.pdfBase64), {
    message: "Envie rawText (texto/Markdown) ou pdfBase64 do currículo.",
  });
export type AiImportResumeInput = z.infer<typeof aiImportResumeInputSchema>;

export const aiResumeImportDraftSchema = z.object({
  titleSuggestion: z.string().trim().min(1).max(120),
  language: resumeLanguageSchema,
  targetRoleSuggestion: z.string().trim().max(120).optional(),
  content: resumeContentSchema,
  warnings: z.array(z.string().trim().min(1)).default([]),
});
export type AiResumeImportDraft = z.infer<typeof aiResumeImportDraftSchema>;

export const aiJobMatchReportSchema = z.object({
  overallMatchScore: z.number().int().min(0).max(100),
  summary: z.string().trim().min(1),
  requirementsMatrix: z.array(requirementEvidenceItemSchema),
  skillGaps: z.array(z.string().trim().min(1)).default([]),
  interviewTalkingPoints: z.array(z.string().trim().min(1)).max(5).default([]),
});
export type AiJobMatchReport = z.infer<typeof aiJobMatchReportSchema>;

export const aiMatchJobInputSchema = z
  .object({
    resumeId: z.uuid(),
    jobId: z.uuid().optional(),
    jobDescription: z.string().trim().min(20).max(30_000).optional(),
    tier: aiModelTierSchema.optional(),
    bypassCache: z.boolean().default(false),
  })
  .refine((v) => Boolean(v.jobId || v.jobDescription), {
    message: "Informe jobId ou jobDescription da vaga.",
  });
export type AiMatchJobInput = z.infer<typeof aiMatchJobInputSchema>;

export const aiTailorResumeInputSchema = z
  .object({
    resumeId: z.uuid(),
    jobId: z.uuid().optional(),
    jobDescription: z.string().trim().min(20).max(30_000).optional(),
    focusInstructions: z.string().trim().max(500).optional(),
    tier: aiModelTierSchema.optional(),
    bypassCache: z.boolean().default(false),
  })
  .refine((v) => Boolean(v.jobId || v.jobDescription), {
    message: "Informe jobId ou jobDescription da vaga.",
  });
export type AiTailorResumeInput = z.infer<typeof aiTailorResumeInputSchema>;

export const applyTailorDiffsInputSchema = z.object({
  resumeId: z.uuid(),
  newTitle: z.string().trim().min(1).max(120),
  targetRole: z.string().trim().min(1).max(120).optional(),
  approvedDiffs: z.array(resumeDiffItemSchema).min(1),
});
export type ApplyTailorDiffsInput = z.infer<typeof applyTailorDiffsInputSchema>;

export const aiExtractJobResponseSchema = z.object({
  requirements: jobStructuredRequirementsSchema,
  meta: aiExecutionMetaSchema,
});

export const aiTailorResponseSchema = z.object({
  report: aiTailorReportSchema,
  meta: aiExecutionMetaSchema,
});
