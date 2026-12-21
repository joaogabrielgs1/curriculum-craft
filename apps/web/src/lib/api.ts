import type {
  AiCostEstimate,
  AiCostEstimateInput,
  AiExecutionMeta,
  AiExtractJobInput,
  AiImportResumeInput,
  AiJobMatchReport,
  AiMatchJobInput,
  AiProvider,
  AiProviderRuntimeStatus,
  AiResumeImportDraft,
  AiTailorReport,
  AiTailorResumeInput,
  AiUsageLedger,
  AppInfo,
  ApplicationRecord,
  ApplicationStatus,
  ApplyTailorDiffsInput,
  AppSettingsRecord,
  CloneResumeInput,
  CreateApplicationInput,
  CreateManualJobInput,
  CreateResumeInput,
  DeterministicAtsReport,
  ImportResumesBackupInput,
  JobRecord,
  JobSearchQuery,
  JobStructuredRequirements,
  NormalizedJob,
  ResumeLanguage,
  ResumeRecord,
  ResumesBackup,
  ResumeSnapshotRecord,
  ResumeTemplateId,
  UpdateApplicationStatusInput,
  UpdateAppSettingsInput,
  UpdateResumeInput,
} from "@curriculum-craft/shared";

export const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export interface HealthResponse {
  status: "ok" | "degraded";
  service: "api";
  database: "up" | "down" | "not_configured";
  app: AppInfo;
  aiProvider: AiProvider;
  latexEngine: "pdflatex" | "tectonic";
  uptimeSeconds: number;
  timestamp: string;
}

export interface PdfOnePageCheck {
  isOnePage: boolean;
  status: "ok" | "warning";
  message: string;
}

export interface PdfInspectionResult {
  pageCount: number;
  wordCount: number;
  plainText: string;
  onePageCheck: PdfOnePageCheck;
  readabilityWarnings: string[];
}

export interface CompileResumeResult {
  resumeId: string;
  engine: "pdflatex" | "tectonic";
  durationMs: number;
  pdfSizeBytes: number;
  pdfUrl: string;
  compiledAt: string;
  warnings: string[];
  latexSource: string;
  atsPreview: PdfInspectionResult;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: {
    line?: number | null;
    hint?: string | null;
    rawLog?: string;
    engine?: string;
    durationMs?: number;
  };
}

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ApiErrorPayload["details"];

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = (await response.json().catch(() => null)) as
    ({ error?: ApiErrorPayload } & Record<string, unknown>) | null;

  if (!response.ok) {
    throw new ApiRequestError(
      response.status,
      data?.error ?? {
        code: "HTTP_ERROR",
        message: `Request failed with status ${response.status}`,
      },
    );
  }

  return data as T;
}

export async function fetchApiHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/health");
}

export async function listResumes(): Promise<{ resumes: ResumeRecord[]; total: number }> {
  return requestJson<{ resumes: ResumeRecord[]; total: number }>("/api/v1/resumes");
}

export async function createResume(input: CreateResumeInput): Promise<ResumeRecord> {
  const data = await requestJson<{ resume: ResumeRecord }>("/api/v1/resumes", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.resume;
}

export async function updateResume(id: string, input: UpdateResumeInput): Promise<ResumeRecord> {
  const data = await requestJson<{ resume: ResumeRecord }>(`/api/v1/resumes/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return data.resume;
}

export async function deleteResume(id: string): Promise<void> {
  await requestJson<void>(`/api/v1/resumes/${id}`, {
    method: "DELETE",
  });
}

export async function cloneResume(id: string, input: CloneResumeInput): Promise<ResumeRecord> {
  const data = await requestJson<{ resume: ResumeRecord }>(`/api/v1/resumes/${id}/clone`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.resume;
}

export async function compileResume(
  id: string,
  options: { mode?: "effective" | "generated"; latexOverride?: string } = {},
): Promise<CompileResumeResult> {
  const data = await requestJson<{ compilation: CompileResumeResult }>(
    `/api/v1/resumes/${id}/compile`,
    {
      method: "POST",
      body: JSON.stringify(options),
    },
  );
  return data.compilation;
}

export async function fetchResumeLatex(
  id: string,
  mode: "effective" | "generated" = "effective",
): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/api/v1/resumes/${id}/export/latex?mode=${mode}`);
  if (!response.ok) {
    throw new Error(`Falha ao carregar código LaTeX (${response.status})`);
  }
  return response.text();
}

export async function fetchAtsPreview(id: string): Promise<PdfInspectionResult | null> {
  const response = await fetch(`${API_BASE_URL}/api/v1/resumes/${id}/ats-preview`, {
    headers: { Accept: "application/json" },
  });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Falha ao carregar Visão do Robô ATS (${response.status})`);
  }
  const data = (await response.json()) as { atsPreview: PdfInspectionResult };
  return data.atsPreview;
}

export async function exportResumesBackup(): Promise<ResumesBackup> {
  return requestJson<ResumesBackup>("/api/v1/resumes/backup");
}

export async function importResumesBackup(input: ImportResumesBackupInput): Promise<{
  mode: "append" | "replace";
  importedCount: number;
  resumes: ResumeRecord[];
}> {
  return requestJson("/api/v1/resumes/backup/import", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getPdfExportUrl(
  id: string,
  options: { download?: boolean; cacheKey?: string } = {},
) {
  const params = new URLSearchParams();
  if (options.download) params.set("download", "true");
  if (options.cacheKey) params.set("v", options.cacheKey);
  const qs = params.toString();
  return `${API_BASE_URL}/api/v1/resumes/${id}/export/pdf${qs ? `?${qs}` : ""}`;
}

export function getLatexExportUrl(id: string) {
  return `${API_BASE_URL}/api/v1/resumes/${id}/export/latex`;
}

export function getMarkdownExportUrl(id: string) {
  return `${API_BASE_URL}/api/v1/resumes/${id}/export/markdown`;
}

export interface AtsAuditResponse {
  resumeId: string;
  mode: "deterministic";
  tokenCost: number;
  report: DeterministicAtsReport;
}

export interface AliasMatchHint {
  canonical: string;
  jobTerm: string;
  resumeTerm: string;
}

export interface AtsJobMatchResponse {
  resumeId: string;
  mode: "deterministic";
  tokenCost: number;
  report: DeterministicAtsReport;
  aliasMatches: AliasMatchHint[];
  detectedJobKeywords: string[];
}

export interface RankedResumeMatch {
  resumeId: string;
  title: string;
  language: ResumeLanguage;
  templateId: ResumeTemplateId;
  combinedScore: number;
  atsScore: number;
  keywordCoveragePercent: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  aliasMatches: AliasMatchHint[];
}

export interface RankResumesResponse {
  mode: "deterministic";
  tokenCost: number;
  bestResumeId: string | null;
  detectedJobKeywords: string[];
  rankings: RankedResumeMatch[];
}

export async function auditResume(resumeId: string): Promise<AtsAuditResponse> {
  return requestJson<AtsAuditResponse>(`/api/v1/ats/audit/${resumeId}`, {
    method: "POST",
  });
}

export async function matchResumeAgainstJob(
  resumeId: string,
  jobDescription: string,
  customKeywords: string[] = [],
): Promise<AtsJobMatchResponse> {
  return requestJson<AtsJobMatchResponse>(`/api/v1/ats/match/${resumeId}`, {
    method: "POST",
    body: JSON.stringify({ jobDescription, customKeywords }),
  });
}

export async function rankResumesForJob(
  jobDescription: string,
  customKeywords: string[] = [],
): Promise<RankResumesResponse> {
  return requestJson<RankResumesResponse>("/api/v1/ats/rank-resumes", {
    method: "POST",
    body: JSON.stringify({ jobDescription, customKeywords }),
  });
}

// --- Jobs (M4) ---

export interface JobProviderInfo {
  name: "remotive" | "arbeitnow" | "adzuna";
  description: string;
  configured: boolean;
}

export interface SearchExternalJobsResponse {
  jobs: NormalizedJob[];
  total: number;
  providerResults: Array<{
    source: "remotive" | "arbeitnow" | "adzuna";
    status: "ok" | "skipped_unconfigured" | "error";
    count: number;
    error?: string;
  }>;
}

export async function listJobProviders(): Promise<{ providers: JobProviderInfo[] }> {
  return requestJson("/api/v1/jobs/providers");
}

export async function listSavedJobs(): Promise<{ jobs: JobRecord[]; total: number }> {
  return requestJson("/api/v1/jobs");
}

export async function createManualJob(
  input: CreateManualJobInput,
): Promise<{ job: JobRecord; deduplicated: boolean }> {
  return requestJson("/api/v1/jobs/manual", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function searchExternalJobs(
  query: Partial<JobSearchQuery>,
): Promise<SearchExternalJobsResponse> {
  return requestJson("/api/v1/jobs/search", {
    method: "POST",
    body: JSON.stringify(query),
  });
}

export async function saveExternalJob(
  job: NormalizedJob,
): Promise<{ job: JobRecord; deduplicated: boolean }> {
  return requestJson("/api/v1/jobs/save", {
    method: "POST",
    body: JSON.stringify(job),
  });
}

export async function deleteJob(id: string): Promise<void> {
  await requestJson<void>(`/api/v1/jobs/${id}`, { method: "DELETE" });
}

// --- Applications & Immutable Snapshots (M4) ---

export interface ApplicationWithDetails extends ApplicationRecord {
  job: Pick<
    JobRecord,
    "id" | "title" | "company" | "location" | "workMode" | "url" | "source"
  > | null;
  snapshotSummary: {
    id: string;
    fullName: string;
    pageCount: number | null;
    createdAt: string;
  } | null;
}

export async function listApplications(
  status?: ApplicationStatus,
): Promise<{ applications: ApplicationWithDetails[]; total: number }> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return requestJson(`/api/v1/applications${qs}`);
}

export async function createApplication(
  input: CreateApplicationInput,
): Promise<{ application: ApplicationWithDetails }> {
  return requestJson("/api/v1/applications", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateApplication(
  id: string,
  input: UpdateApplicationStatusInput,
): Promise<{ application: ApplicationWithDetails }> {
  return requestJson(`/api/v1/applications/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function deleteApplication(id: string): Promise<void> {
  await requestJson<void>(`/api/v1/applications/${id}`, { method: "DELETE" });
}

export async function fetchResumeSnapshot(
  snapshotId: string,
): Promise<{ snapshot: ResumeSnapshotRecord }> {
  return requestJson(`/api/v1/snapshots/${snapshotId}`);
}

// --- Settings & Cost-Aware AI Gateway (M5) ---

export interface SettingsResponse {
  settings: AppSettingsRecord;
  providers: AiProviderRuntimeStatus[];
}

export async function fetchSettings(): Promise<SettingsResponse> {
  return requestJson("/api/v1/settings");
}

export async function updateSettings(input: UpdateAppSettingsInput): Promise<SettingsResponse> {
  return requestJson("/api/v1/settings", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function fetchAiLedger(): Promise<{ ledger: AiUsageLedger }> {
  return requestJson("/api/v1/ai/ledger");
}

export async function clearAiCache(): Promise<{ clearedEntries: number }> {
  return requestJson("/api/v1/ai/cache", { method: "DELETE" });
}

export async function testAiConnection(): Promise<{
  result: { ok: boolean; provider: string; model: string; latencyMs: number; message: string };
}> {
  return requestJson("/api/v1/ai/test-connection", { method: "POST" });
}

export async function estimateAiCost(
  input: AiCostEstimateInput,
): Promise<{ estimate: AiCostEstimate }> {
  return requestJson("/api/v1/ai/estimate", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function extractJobWithAi(
  input: Partial<AiExtractJobInput>,
): Promise<{ requirements: JobStructuredRequirements; meta: AiExecutionMeta }> {
  return requestJson("/api/v1/ai/extract-job", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function importResumeWithAi(
  input: Partial<AiImportResumeInput>,
): Promise<{ draft: AiResumeImportDraft; extractedChars: number; meta: AiExecutionMeta }> {
  return requestJson("/api/v1/ai/import-resume", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function analyzeJobMatchWithAi(
  input: Partial<AiMatchJobInput>,
): Promise<{ report: AiJobMatchReport; deterministicScore: number; meta: AiExecutionMeta }> {
  return requestJson("/api/v1/ai/match-job", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function tailorResumeWithAi(
  input: Partial<AiTailorResumeInput>,
): Promise<{ report: AiTailorReport; deterministicScore: number; meta: AiExecutionMeta }> {
  return requestJson("/api/v1/ai/tailor-resume", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function applyTailorDiffs(input: ApplyTailorDiffsInput): Promise<{
  resume: ResumeRecord;
  appliedCount: number;
  skippedDiffIds: string[];
}> {
  return requestJson("/api/v1/ai/tailor-resume/apply", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
