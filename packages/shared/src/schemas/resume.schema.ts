import { z } from "zod";

export const resumeLanguageSchema = z.enum(["pt-BR", "en"]);
export type ResumeLanguage = z.infer<typeof resumeLanguageSchema>;

export const resumeTemplateIdSchema = z.enum(["classic-harvard-ats", "ultra-ats-linear"]);
export type ResumeTemplateId = z.infer<typeof resumeTemplateIdSchema>;

const nonEmptyTrimmedString = z.string().trim().min(1);
const optionalTrimmedString = z.string().trim().min(1).optional();
const optionalUrlString = z.url().optional();

export const resumeContactSchema = z.object({
  fullName: nonEmptyTrimmedString.max(120),
  email: z.email(),
  phone: optionalTrimmedString,
  location: optionalTrimmedString,
  linkedin: optionalUrlString,
  github: optionalUrlString,
  portfolio: optionalUrlString,
});
export type ResumeContact = z.infer<typeof resumeContactSchema>;

export const resumeExperienceItemSchema = z.object({
  id: nonEmptyTrimmedString,
  company: nonEmptyTrimmedString.max(120),
  role: nonEmptyTrimmedString.max(120),
  location: optionalTrimmedString,
  startDate: nonEmptyTrimmedString.max(40),
  endDate: optionalTrimmedString,
  current: z.boolean().default(false),
  bullets: z.array(nonEmptyTrimmedString.max(400)).default([]),
});
export type ResumeExperienceItem = z.infer<typeof resumeExperienceItemSchema>;

export const resumeProjectItemSchema = z.object({
  id: nonEmptyTrimmedString,
  name: nonEmptyTrimmedString.max(120),
  description: z.string().trim().max(300).optional(),
  url: optionalUrlString,
  technologies: z.array(nonEmptyTrimmedString.max(60)).default([]),
  bullets: z.array(nonEmptyTrimmedString.max(400)).default([]),
});
export type ResumeProjectItem = z.infer<typeof resumeProjectItemSchema>;

export const resumeLeadershipItemSchema = z.object({
  id: nonEmptyTrimmedString,
  organization: nonEmptyTrimmedString.max(120),
  role: nonEmptyTrimmedString.max(120),
  location: optionalTrimmedString,
  startDate: nonEmptyTrimmedString.max(40),
  endDate: optionalTrimmedString,
  bullets: z.array(nonEmptyTrimmedString.max(400)).default([]),
});
export type ResumeLeadershipItem = z.infer<typeof resumeLeadershipItemSchema>;

export const resumeEducationItemSchema = z.object({
  id: nonEmptyTrimmedString,
  institution: nonEmptyTrimmedString.max(140),
  degree: nonEmptyTrimmedString.max(140),
  location: optionalTrimmedString,
  startDate: nonEmptyTrimmedString.max(40),
  endDate: optionalTrimmedString,
  highlights: z.array(nonEmptyTrimmedString.max(300)).default([]),
});
export type ResumeEducationItem = z.infer<typeof resumeEducationItemSchema>;

export const resumeCertificationItemSchema = z.object({
  id: nonEmptyTrimmedString,
  name: nonEmptyTrimmedString.max(140),
  issuer: nonEmptyTrimmedString.max(120),
  issueDate: optionalTrimmedString,
  credentialUrl: optionalUrlString,
});
export type ResumeCertificationItem = z.infer<typeof resumeCertificationItemSchema>;

export const resumeSkillCategorySchema = z.object({
  category: nonEmptyTrimmedString.max(80),
  items: z.array(nonEmptyTrimmedString.max(80)).min(1),
});
export type ResumeSkillCategory = z.infer<typeof resumeSkillCategorySchema>;

export const resumeLanguageSkillSchema = z.object({
  name: nonEmptyTrimmedString.max(60),
  proficiency: nonEmptyTrimmedString.max(60),
});
export type ResumeLanguageSkill = z.infer<typeof resumeLanguageSkillSchema>;

export const resumeContentSchema = z.object({
  contact: resumeContactSchema,
  summary: z.string().trim().max(1200).optional(),
  experiences: z.array(resumeExperienceItemSchema).default([]),
  projects: z.array(resumeProjectItemSchema).default([]),
  leadership: z.array(resumeLeadershipItemSchema).default([]),
  education: z.array(resumeEducationItemSchema).default([]),
  certifications: z.array(resumeCertificationItemSchema).default([]),
  skills: z.array(resumeSkillCategorySchema).default([]),
  languages: z.array(resumeLanguageSkillSchema).default([]),
});
export type ResumeContent = z.infer<typeof resumeContentSchema>;

export const createResumeInputSchema = z.object({
  title: nonEmptyTrimmedString.max(120),
  language: resumeLanguageSchema.default("pt-BR"),
  targetRole: optionalTrimmedString,
  templateId: resumeTemplateIdSchema.default("classic-harvard-ats"),
  parentResumeId: z.uuid().nullable().optional(),
  content: resumeContentSchema,
  customLatex: z.string().nullable().optional(),
});
export type CreateResumeInput = z.infer<typeof createResumeInputSchema>;

export const updateResumeInputSchema = createResumeInputSchema
  .omit({ parentResumeId: true })
  .partial();
export type UpdateResumeInput = z.infer<typeof updateResumeInputSchema>;

export const cloneResumeInputSchema = z.object({
  title: nonEmptyTrimmedString.max(120),
  targetRole: optionalTrimmedString,
  language: resumeLanguageSchema.optional(),
  templateId: resumeTemplateIdSchema.optional(),
});
export type CloneResumeInput = z.infer<typeof cloneResumeInputSchema>;

export const resumeRecordSchema = z.object({
  id: z.uuid(),
  parentResumeId: z.uuid().nullable(),
  title: nonEmptyTrimmedString.max(120),
  language: resumeLanguageSchema,
  targetRole: z.string().nullable(),
  templateId: resumeTemplateIdSchema,
  content: resumeContentSchema,
  customLatex: z.string().nullable(),
  lastCompiledAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type ResumeRecord = z.infer<typeof resumeRecordSchema>;

export const resumesBackupSchema = z.object({
  schemaVersion: z.literal("1.0"),
  exportedAt: z.iso.datetime(),
  resumes: z.array(
    z.object({
      title: nonEmptyTrimmedString.max(120),
      language: resumeLanguageSchema.default("pt-BR"),
      targetRole: z.string().nullable().optional(),
      templateId: resumeTemplateIdSchema.default("classic-harvard-ats"),
      content: resumeContentSchema,
      customLatex: z.string().nullable().optional(),
    }),
  ),
});
export type ResumesBackup = z.infer<typeof resumesBackupSchema>;

export const importResumesBackupInputSchema = z.object({
  mode: z.enum(["append", "replace"]).default("append"),
  backup: resumesBackupSchema,
});
export type ImportResumesBackupInput = z.infer<typeof importResumesBackupInputSchema>;
