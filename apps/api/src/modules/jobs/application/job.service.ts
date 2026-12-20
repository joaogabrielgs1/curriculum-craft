import type {
  CreateManualJobInput,
  JobRecord,
  JobSearchQuery,
  NormalizedJob,
} from "@curriculum-craft/shared";
import { NotFoundError } from "../../../shared/errors.js";
import { extractTechKeywordsFromText } from "../../ats/domain/tech-keywords.js";
import { toJobRecord, type JobListFilters } from "../domain/job.entity.js";
import {
  assertSafeExternalUrl,
  computeJobDedupHash,
  inferSeniority,
  inferWorkMode,
} from "../domain/url-guard.js";
import type { JobRepository } from "../ports/job.repository.js";
import type { ExternalJobSourceName, JobSourceProvider } from "../ports/job-source.port.js";

export interface ProviderStatusInfo {
  name: ExternalJobSourceName;
  description: string;
  configured: boolean;
}

export interface SearchExternalJobsResult {
  jobs: NormalizedJob[];
  total: number;
  providerResults: Array<{
    source: ExternalJobSourceName;
    status: "ok" | "skipped_unconfigured" | "error";
    count: number;
    error?: string;
  }>;
}

function matchesSearchQuery(job: NormalizedJob, query: JobSearchQuery): boolean {
  if (query.workMode && query.workMode !== "unknown" && job.workMode !== query.workMode) {
    return false;
  }
  if (query.seniority && query.seniority !== "unknown" && job.seniority !== query.seniority) {
    return false;
  }
  if (query.location) {
    const loc = query.location.toLowerCase();
    const hay = `${job.location} ${job.workMode}`.toLowerCase();
    if (!hay.includes(loc) && !(loc === "remoto" && job.workMode === "remote")) {
      return false;
    }
  }
  if (query.query) {
    const q = query.query.toLowerCase();
    const hay = `${job.title} ${job.company} ${job.rawDescription}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (query.technology) {
    const tech = query.technology.toLowerCase();
    const skills = job.structuredRequirements?.mustHaveSkills ?? [];
    const inSkills = skills.some((s) => s.toLowerCase().includes(tech));
    const inText = `${job.title} ${job.rawDescription}`.toLowerCase().includes(tech);
    if (!inSkills && !inText) return false;
  }
  return true;
}

export class JobService {
  constructor(
    private readonly repository: JobRepository,
    private readonly providers: JobSourceProvider[],
  ) {}

  listProviders(): ProviderStatusInfo[] {
    return this.providers.map((p) => ({
      name: p.name,
      description: p.description,
      configured: p.isConfigured(),
    }));
  }

  async listSaved(filters?: JobListFilters): Promise<JobRecord[]> {
    const entities = await this.repository.findAll(filters);
    return entities.map(toJobRecord);
  }

  async getById(id: string): Promise<JobRecord> {
    const entity = await this.repository.findById(id);
    if (!entity) {
      throw new NotFoundError(`Job ${id} not found`);
    }
    return toJobRecord(entity);
  }

  async createManual(
    input: CreateManualJobInput,
  ): Promise<{ job: JobRecord; deduplicated: boolean }> {
    const safeUrl = input.url ? assertSafeExternalUrl(input.url) : null;
    const workMode =
      input.workMode === "unknown"
        ? inferWorkMode(`${input.title} ${input.location ?? ""} ${input.rawDescription}`)
        : input.workMode;
    const seniority =
      input.seniority === "unknown"
        ? inferSeniority(input.title, input.rawDescription)
        : input.seniority;

    const detectedSkills = extractTechKeywordsFromText(
      `${input.title} ${input.rawDescription}`,
    ).map((k) => k.canonical);

    const dedupHash = computeJobDedupHash({
      source: "manual",
      url: safeUrl,
      title: input.title,
      company: input.company,
    });

    const { entity, deduplicated } = await this.repository.upsertByDedupHash({
      source: "manual",
      externalId: null,
      dedupHash,
      title: input.title,
      company: input.company,
      location: input.location?.trim() || (workMode === "remote" ? "Remoto" : "Não informada"),
      workMode,
      seniority,
      url: safeUrl,
      rawDescription: input.rawDescription,
      structuredRequirements: {
        mustHaveSkills: detectedSkills,
        niceToHaveSkills: [],
        responsibilities: [],
        languages: [],
      },
      postedAt: null,
    });

    return { job: toJobRecord(entity), deduplicated };
  }

  async saveNormalizedJob(
    input: NormalizedJob,
  ): Promise<{ job: JobRecord; deduplicated: boolean }> {
    const safeUrl = input.url ? assertSafeExternalUrl(input.url) : null;
    const dedupHash = computeJobDedupHash({
      source: input.source,
      externalId: input.externalId,
      url: safeUrl,
      title: input.title,
      company: input.company,
    });

    const detectedSkills =
      input.structuredRequirements?.mustHaveSkills &&
      input.structuredRequirements.mustHaveSkills.length > 0
        ? input.structuredRequirements.mustHaveSkills
        : extractTechKeywordsFromText(`${input.title} ${input.rawDescription}`).map(
            (k) => k.canonical,
          );

    const { entity, deduplicated } = await this.repository.upsertByDedupHash({
      source: input.source,
      externalId: input.externalId ?? null,
      dedupHash,
      title: input.title,
      company: input.company,
      location: input.location || "Não informada",
      workMode: input.workMode,
      seniority: input.seniority,
      url: safeUrl,
      rawDescription: input.rawDescription,
      structuredRequirements: {
        mustHaveSkills: detectedSkills,
        niceToHaveSkills: input.structuredRequirements?.niceToHaveSkills ?? [],
        responsibilities: input.structuredRequirements?.responsibilities ?? [],
        languages: input.structuredRequirements?.languages ?? [],
        summary: input.structuredRequirements?.summary,
      },
      postedAt: input.postedAt ? new Date(input.postedAt) : null,
    });

    return { job: toJobRecord(entity), deduplicated };
  }

  async searchExternal(query: JobSearchQuery): Promise<SearchExternalJobsResult> {
    const selectedProviders =
      query.sources && query.sources.length > 0
        ? this.providers.filter((p) => query.sources!.includes(p.name))
        : this.providers;

    const providerResults: SearchExternalJobsResult["providerResults"] = [];
    const seenHashes = new Set<string>();
    const aggregated: NormalizedJob[] = [];

    const settled = await Promise.all(
      selectedProviders.map(async (provider) => {
        if (!provider.isConfigured()) {
          return {
            source: provider.name,
            status: "skipped_unconfigured" as const,
            items: [] as NormalizedJob[],
          };
        }

        try {
          const items = await provider.search(query);
          return {
            source: provider.name,
            status: "ok" as const,
            items,
          };
        } catch (err) {
          return {
            source: provider.name,
            status: "error" as const,
            items: [] as NormalizedJob[],
            error: err instanceof Error ? err.message : "Unknown provider error",
          };
        }
      }),
    );

    for (const outcome of settled) {
      if (outcome.status !== "ok") {
        providerResults.push({
          source: outcome.source,
          status: outcome.status,
          count: 0,
          ...(outcome.error ? { error: outcome.error } : {}),
        });
        continue;
      }

      const filtered = outcome.items.filter((item) => matchesSearchQuery(item, query));
      let addedCount = 0;

      for (const item of filtered) {
        const hash = computeJobDedupHash({
          source: item.source,
          externalId: item.externalId,
          url: item.url,
          title: item.title,
          company: item.company,
        });
        if (seenHashes.has(hash)) continue;
        seenHashes.add(hash);
        aggregated.push(item);
        addedCount++;
      }

      providerResults.push({
        source: outcome.source,
        status: "ok",
        count: addedCount,
      });
    }

    const limited = aggregated.slice(0, query.limit);
    return {
      jobs: limited,
      total: limited.length,
      providerResults,
    };
  }

  async remove(id: string): Promise<void> {
    const deleted = await this.repository.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Job ${id} not found`);
    }
  }
}
