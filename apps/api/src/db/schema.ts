import type {
  JobSearchPreferences,
  JobStructuredRequirements,
  ResumeContent,
} from "@curriculum-craft/shared";
import {
  boolean,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export interface ApplicationStatusHistoryEntry {
  status: string;
  changedAt: string;
  note?: string;
}

export const appSettings = pgTable("app_settings", {
  id: uuid("id").defaultRandom().primaryKey(),
  defaultAiProvider: text("default_ai_provider").notNull().default("none"),
  ecoModel: text("eco_model").notNull().default("gemini-3.5-flash-lite"),
  strongModel: text("strong_model").notNull().default("gemini-4-hydrogen"),
  dailyTokenLimit: integer("daily_token_limit").notNull().default(50_000),
  monthlyBudgetUsd: numeric("monthly_budget_usd", { precision: 10, scale: 4 })
    .notNull()
    .default("2.0000"),
  cacheEnabled: boolean("cache_enabled").notNull().default(true),
  jobSearchPreferences: jsonb("job_search_preferences")
    .$type<JobSearchPreferences>()
    .notNull()
    .default({
      targetRoles: [],
      technologies: [],
      workModes: ["remote"],
      seniorities: [],
      locations: ["Brasil", "Remote"],
    }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const resumes = pgTable(
  "resumes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    parentResumeId: uuid("parent_resume_id"),
    title: text("title").notNull(),
    language: text("language").notNull().default("pt-BR"),
    targetRole: text("target_role"),
    templateId: text("template_id").notNull().default("classic-harvard-ats"),
    contentJson: jsonb("content_json").$type<ResumeContent>().notNull(),
    customLatex: text("custom_latex"),
    lastCompiledAt: timestamp("last_compiled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.parentResumeId],
      foreignColumns: [table.id],
      name: "resumes_parent_resume_id_fk",
    }).onDelete("set null"),
  ],
);

export const resumeSnapshots = pgTable("resume_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  resumeId: uuid("resume_id").references(() => resumes.id, { onDelete: "set null" }),
  contentJson: jsonb("content_json").$type<ResumeContent>().notNull(),
  latexSource: text("latex_source").notNull(),
  pdfStoragePath: text("pdf_storage_path"),
  atsPlainText: text("ats_plain_text"),
  pageCount: integer("page_count"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    source: text("source").notNull(),
    externalId: text("external_id"),
    dedupHash: text("dedup_hash").notNull().unique(),
    title: text("title").notNull(),
    company: text("company").notNull(),
    location: text("location").notNull().default("Não informada"),
    workMode: text("work_mode").notNull().default("unknown"),
    seniority: text("seniority").notNull().default("unknown"),
    url: text("url"),
    rawDescription: text("raw_description").notNull(),
    structuredRequirements: jsonb("structured_requirements").$type<JobStructuredRequirements>(),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_jobs_source").on(table.source),
    index("idx_jobs_work_mode").on(table.workMode),
  ],
);

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    resumeSnapshotId: uuid("resume_snapshot_id").references(() => resumeSnapshots.id, {
      onDelete: "set null",
    }),
    status: text("status").notNull().default("saved"),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    notes: text("notes"),
    statusHistory: jsonb("status_history")
      .$type<ApplicationStatusHistoryEntry[]>()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_applications_status").on(table.status)],
);

export const atsAnalyses = pgTable(
  "ats_analyses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    resumeId: uuid("resume_id")
      .notNull()
      .references(() => resumes.id, { onDelete: "cascade" }),
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
    deterministicScore: integer("deterministic_score").notNull(),
    aiMatchScore: integer("ai_match_score"),
    reportJson: jsonb("report_json").$type<Record<string, unknown>>().notNull(),
    inputHash: text("input_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_ats_analyses_resume_job").on(table.resumeId, table.jobId)],
);

export const aiCache = pgTable("ai_cache", {
  cacheKey: text("cache_key").primaryKey(),
  operation: text("operation").notNull(),
  model: text("model").notNull(),
  promptVersion: text("prompt_version").notNull(),
  responseJson: jsonb("response_json").$type<Record<string, unknown>>().notNull(),
  hitsCount: integer("hits_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastHitAt: timestamp("last_hit_at", { withTimezone: true }),
});

export const aiUsageLogs = pgTable(
  "ai_usage_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    operation: text("operation").notNull(),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    promptVersion: text("prompt_version").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    estimatedCostUsd: numeric("estimated_cost_usd", { precision: 10, scale: 6 })
      .notNull()
      .default("0.000000"),
    latencyMs: integer("latency_ms").notNull().default(0),
    cacheHit: boolean("cache_hit").notNull().default(false),
    status: text("status").notNull(),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_ai_usage_logs_created_at").on(table.createdAt)],
);
