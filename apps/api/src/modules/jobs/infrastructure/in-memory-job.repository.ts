import crypto from "node:crypto";
import type { JobEntity, JobListFilters, UpsertJobPersistenceInput } from "../domain/job.entity.js";
import type { JobRepository } from "../ports/job.repository.js";

function matchesFilters(job: JobEntity, filters?: JobListFilters): boolean {
  if (!filters) return true;
  if (filters.source && job.source !== filters.source) return false;
  if (filters.workMode && job.workMode !== filters.workMode) return false;
  if (filters.seniority && job.seniority !== filters.seniority) return false;
  if (filters.location && !job.location.toLowerCase().includes(filters.location.toLowerCase())) {
    return false;
  }
  if (filters.query) {
    const q = filters.query.toLowerCase();
    const hay = `${job.title} ${job.company} ${job.rawDescription}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (filters.technology) {
    const tech = filters.technology.toLowerCase();
    const skills = job.structuredRequirements?.mustHaveSkills ?? [];
    const inSkills = skills.some((s) => s.toLowerCase().includes(tech));
    const inDesc = job.rawDescription.toLowerCase().includes(tech);
    if (!inSkills && !inDesc) return false;
  }
  return true;
}

export class InMemoryJobRepository implements JobRepository {
  private readonly store = new Map<string, JobEntity>();
  private readonly hashIndex = new Map<string, string>();

  async findAll(filters?: JobListFilters): Promise<JobEntity[]> {
    return Array.from(this.store.values())
      .filter((job) => matchesFilters(job, filters))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((item) => structuredClone(item));
  }

  async findById(id: string): Promise<JobEntity | null> {
    const found = this.store.get(id);
    return found ? structuredClone(found) : null;
  }

  async findByDedupHash(dedupHash: string): Promise<JobEntity | null> {
    const id = this.hashIndex.get(dedupHash);
    if (!id) return null;
    return this.findById(id);
  }

  async upsertByDedupHash(
    input: UpsertJobPersistenceInput,
  ): Promise<{ entity: JobEntity; deduplicated: boolean }> {
    const existingId = this.hashIndex.get(input.dedupHash);
    if (existingId) {
      const existing = this.store.get(existingId);
      if (existing) {
        return { entity: structuredClone(existing), deduplicated: true };
      }
    }

    const entity: JobEntity = {
      id: crypto.randomUUID(),
      source: input.source,
      externalId: input.externalId,
      dedupHash: input.dedupHash,
      title: input.title,
      company: input.company,
      location: input.location,
      workMode: input.workMode,
      seniority: input.seniority,
      url: input.url,
      rawDescription: input.rawDescription,
      structuredRequirements: input.structuredRequirements
        ? structuredClone(input.structuredRequirements)
        : null,
      postedAt: input.postedAt,
      createdAt: new Date(),
    };

    this.store.set(entity.id, entity);
    this.hashIndex.set(entity.dedupHash, entity.id);
    return { entity: structuredClone(entity), deduplicated: false };
  }

  async delete(id: string): Promise<boolean> {
    const existing = this.store.get(id);
    if (!existing) return false;
    this.store.delete(id);
    this.hashIndex.delete(existing.dedupHash);
    return true;
  }
}
