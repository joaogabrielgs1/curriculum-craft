import { z } from "zod";
import { resumeContentSchema } from "./resume.schema.js";

export const jobSourceSchema = z.enum(["manual", "remotive", "arbeitnow", "adzuna"]);
export type JobSource = z.infer<typeof jobSourceSchema>;

export const workModeSchema = z.enum(["remote", "hybrid", "onsite", "unknown"]);
export type WorkMode = z.infer<typeof workModeSchema>;

export const senioritySchema = z.enum([
  "intern",
  "junior",
  "mid",
  "senior",
  "staff",
  "lead",
  "unknown",
]);
export type Seniority = z.infer<typeof senioritySchema>;

const nonEmptyTrimmedString = z.string().trim().min(1);

export const jobStructuredRequirementsSchema = z.object({
  mustHaveSkills: z.array(nonEmptyTrimmedString.max(80)).default([]),
  niceToHaveSkills: z.array(nonEmptyTrimmedString.max(80)).default([]),
  responsibilities: z.array(nonEmptyTrimmedString.max(300)).default([]),
  languages: z.array(nonEmptyTrimmedString.max(60)).default([]),
  summary: z.string().trim().max(1000).optional(),
});
export type JobStructuredRequirements = z.infer<typeof jobStructuredRequirementsSchema>;

export const normalizedJobSchema = z.object({
  source: jobSourceSchema,
  externalId: z.string().trim().min(1).nullable().optional(),
  title: nonEmptyTrimmedString.max(160),
  company: nonEmptyTrimmedString.max(140),
  location: z.string().trim().max(140).default("Não informada"),
  workMode: workModeSchema.default("unknown"),
  seniority: senioritySchema.default("unknown"),
  url: z.url().nullable().optional(),
  rawDescription: z.string().trim().min(20),
  structuredRequirements: jobStructuredRequirementsSchema.optional(),
  postedAt: z.iso.datetime().nullable().optional(),
});
export type NormalizedJob = z.infer<typeof normalizedJobSchema>;

export const createManualJobInputSchema = z.object({
  title: nonEmptyTrimmedString.max(160),
  company: nonEmptyTrimmedString.max(140),
  location: z.string().trim().max(140).optional(),
  workMode: workModeSchema.default("unknown"),
  seniority: senioritySchema.default("unknown"),
  url: z.url().optional(),
  rawDescription: z.string().trim().min(20),
});
export type CreateManualJobInput = z.infer<typeof createManualJobInputSchema>;

export const applicationStatusSchema = z.enum([
  "saved",
  "preparing",
  "applied",
  "interview",
  "offer",
  "rejected",
  "archived",
]);
export type ApplicationStatus = z.infer<typeof applicationStatusSchema>;

export const createApplicationInputSchema = z.object({
  jobId: z.uuid(),
  resumeId: z.uuid().optional(),
  status: applicationStatusSchema.default("saved"),
  notes: z.string().trim().max(4000).optional(),
});
export type CreateApplicationInput = z.infer<typeof createApplicationInputSchema>;

export const updateApplicationStatusInputSchema = z.object({
  status: applicationStatusSchema,
  resumeId: z.uuid().optional(),
  notes: z.string().trim().max(4000).optional(),
});
export type UpdateApplicationStatusInput = z.infer<typeof updateApplicationStatusInputSchema>;

export const jobRecordSchema = z.object({
  id: z.uuid(),
  source: jobSourceSchema,
  externalId: z.string().nullable(),
  dedupHash: z.string(),
  title: nonEmptyTrimmedString.max(160),
  company: nonEmptyTrimmedString.max(140),
  location: z.string(),
  workMode: workModeSchema,
  seniority: senioritySchema,
  url: z.string().nullable(),
  rawDescription: z.string(),
  structuredRequirements: jobStructuredRequirementsSchema.nullable(),
  postedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type JobRecord = z.infer<typeof jobRecordSchema>;

export const jobSearchQuerySchema = z.object({
  query: z.string().trim().max(120).optional(),
  sources: z.array(z.enum(["remotive", "arbeitnow", "adzuna"])).optional(),
  workMode: workModeSchema.optional(),
  seniority: senioritySchema.optional(),
  location: z.string().trim().max(100).optional(),
  technology: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type JobSearchQuery = z.infer<typeof jobSearchQuerySchema>;

export const resumeSnapshotRecordSchema = z.object({
  id: z.uuid(),
  resumeId: z.uuid().nullable(),
  content: resumeContentSchema,
  latexSource: z.string(),
  pdfStoragePath: z.string().nullable(),
  atsPlainText: z.string().nullable(),
  pageCount: z.number().int().min(1).nullable(),
  createdAt: z.iso.datetime(),
});
export type ResumeSnapshotRecord = z.infer<typeof resumeSnapshotRecordSchema>;

export const applicationStatusHistoryEntrySchema = z.object({
  status: applicationStatusSchema,
  changedAt: z.iso.datetime(),
  note: z.string().optional(),
});
export type ApplicationStatusHistoryEntryDto = z.infer<typeof applicationStatusHistoryEntrySchema>;

export const applicationRecordSchema = z.object({
  id: z.uuid(),
  jobId: z.uuid(),
  resumeSnapshotId: z.uuid().nullable(),
  status: applicationStatusSchema,
  appliedAt: z.iso.datetime().nullable(),
  notes: z.string().nullable(),
  statusHistory: z.array(applicationStatusHistoryEntrySchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type ApplicationRecord = z.infer<typeof applicationRecordSchema>;
