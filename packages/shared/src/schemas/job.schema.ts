import { z } from "zod";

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
