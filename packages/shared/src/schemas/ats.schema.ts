import { z } from "zod";

export const atsIssueSeveritySchema = z.enum(["info", "warning", "error"]);
export type AtsIssueSeverity = z.infer<typeof atsIssueSeveritySchema>;

export const atsCheckIssueSchema = z.object({
  code: z.string().trim().min(1),
  severity: atsIssueSeveritySchema,
  section: z.string().trim().min(1),
  message: z.string().trim().min(1),
  suggestion: z.string().trim().min(1).optional(),
});
export type AtsCheckIssue = z.infer<typeof atsCheckIssueSchema>;

export const deterministicAtsReportSchema = z.object({
  score: z.number().int().min(0).max(100),
  pageCount: z.number().int().min(1).nullable().optional(),
  wordCount: z.number().int().min(0),
  issues: z.array(atsCheckIssueSchema).default([]),
  matchedKeywords: z.array(z.string().trim().min(1)).default([]),
  missingKeywords: z.array(z.string().trim().min(1)).default([]),
  keywordCoveragePercent: z.number().min(0).max(100).optional(),
});
export type DeterministicAtsReport = z.infer<typeof deterministicAtsReportSchema>;

export const requirementMatchStatusSchema = z.enum(["matched", "related", "gap"]);
export type RequirementMatchStatus = z.infer<typeof requirementMatchStatusSchema>;

export const requirementEvidenceItemSchema = z.object({
  requirement: z.string().trim().min(1),
  priority: z.enum(["must_have", "nice_to_have"]),
  status: requirementMatchStatusSchema,
  evidenceInResume: z.string().trim().nullable(),
  note: z.string().trim().optional(),
});
export type RequirementEvidenceItem = z.infer<typeof requirementEvidenceItemSchema>;

export const resumeDiffItemSchema = z.object({
  id: z.string().trim().min(1),
  section: z.string().trim().min(1),
  targetItemId: z.string().trim().optional(),
  before: z.string(),
  after: z.string().trim().min(1),
  rationale: z.string().trim().min(1),
  groundedInFact: z.boolean(),
  requiresUserMetric: z.boolean().default(false),
});
export type ResumeDiffItem = z.infer<typeof resumeDiffItemSchema>;

export const aiTailorReportSchema = z.object({
  overallMatchScore: z.number().int().min(0).max(100),
  summary: z.string().trim().min(1),
  requirementsMatrix: z.array(requirementEvidenceItemSchema),
  skillGaps: z.array(z.string().trim().min(1)).default([]),
  interviewTalkingPoints: z.array(z.string().trim().min(1)).max(5).default([]),
  suggestedDiffs: z.array(resumeDiffItemSchema).default([]),
});
export type AiTailorReport = z.infer<typeof aiTailorReportSchema>;
