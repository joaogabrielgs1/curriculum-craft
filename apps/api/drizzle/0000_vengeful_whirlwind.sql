CREATE TABLE "ai_cache" (
	"cache_key" text PRIMARY KEY NOT NULL,
	"operation" text NOT NULL,
	"model" text NOT NULL,
	"prompt_version" text NOT NULL,
	"response_json" jsonb NOT NULL,
	"hits_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_hit_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ai_usage_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"operation" text NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"prompt_version" text NOT NULL,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"estimated_cost_usd" numeric(10, 6) DEFAULT '0.000000' NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"cache_hit" boolean DEFAULT false NOT NULL,
	"status" text NOT NULL,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"default_ai_provider" text DEFAULT 'none' NOT NULL,
	"eco_model" text DEFAULT 'gemini-2.5-flash' NOT NULL,
	"strong_model" text DEFAULT 'gemini-2.5-pro' NOT NULL,
	"daily_token_limit" integer DEFAULT 50000 NOT NULL,
	"monthly_budget_usd" numeric(10, 4) DEFAULT '2.0000' NOT NULL,
	"cache_enabled" boolean DEFAULT true NOT NULL,
	"job_search_preferences" jsonb DEFAULT '{"targetRoles":[],"technologies":[],"workModes":["remote"],"seniorities":[],"locations":["Brasil","Remote"]}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"resume_snapshot_id" uuid,
	"status" text DEFAULT 'saved' NOT NULL,
	"applied_at" timestamp with time zone,
	"notes" text,
	"status_history" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ats_analyses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resume_id" uuid NOT NULL,
	"job_id" uuid,
	"deterministic_score" integer NOT NULL,
	"ai_match_score" integer,
	"report_json" jsonb NOT NULL,
	"input_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" text NOT NULL,
	"external_id" text,
	"dedup_hash" text NOT NULL,
	"title" text NOT NULL,
	"company" text NOT NULL,
	"location" text DEFAULT 'Não informada' NOT NULL,
	"work_mode" text DEFAULT 'unknown' NOT NULL,
	"seniority" text DEFAULT 'unknown' NOT NULL,
	"url" text,
	"raw_description" text NOT NULL,
	"structured_requirements" jsonb,
	"posted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jobs_dedup_hash_unique" UNIQUE("dedup_hash")
);
--> statement-breakpoint
CREATE TABLE "resume_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resume_id" uuid,
	"content_json" jsonb NOT NULL,
	"latex_source" text NOT NULL,
	"pdf_storage_path" text,
	"ats_plain_text" text,
	"page_count" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resumes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parent_resume_id" uuid,
	"title" text NOT NULL,
	"language" text DEFAULT 'pt-BR' NOT NULL,
	"target_role" text,
	"template_id" text DEFAULT 'classic-harvard-ats' NOT NULL,
	"content_json" jsonb NOT NULL,
	"custom_latex" text,
	"last_compiled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_resume_snapshot_id_resume_snapshots_id_fk" FOREIGN KEY ("resume_snapshot_id") REFERENCES "public"."resume_snapshots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ats_analyses" ADD CONSTRAINT "ats_analyses_resume_id_resumes_id_fk" FOREIGN KEY ("resume_id") REFERENCES "public"."resumes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ats_analyses" ADD CONSTRAINT "ats_analyses_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_snapshots" ADD CONSTRAINT "resume_snapshots_resume_id_resumes_id_fk" FOREIGN KEY ("resume_id") REFERENCES "public"."resumes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resumes" ADD CONSTRAINT "resumes_parent_resume_id_fk" FOREIGN KEY ("parent_resume_id") REFERENCES "public"."resumes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_ai_usage_logs_created_at" ON "ai_usage_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_applications_status" ON "applications" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_ats_analyses_resume_job" ON "ats_analyses" USING btree ("resume_id","job_id");--> statement-breakpoint
CREATE INDEX "idx_jobs_source" ON "jobs" USING btree ("source");--> statement-breakpoint
CREATE INDEX "idx_jobs_work_mode" ON "jobs" USING btree ("work_mode");