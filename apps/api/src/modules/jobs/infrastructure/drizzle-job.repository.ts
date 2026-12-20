import type { JobSource, Seniority, WorkMode } from "@curriculum-craft/shared";
import { desc, eq } from "drizzle-orm";
import type { Database } from "../../../db/client.js";
import { jobs } from "../../../db/schema.js";
import type { JobEntity, JobListFilters, UpsertJobPersistenceInput } from "../domain/job.entity.js";
import type { JobRepository } from "../ports/job.repository.js";

type JobRow = typeof jobs.$inferSelect;

function mapRowToEntity(row: JobRow): JobEntity {
  return {
    id: row.id,
    source: row.source as JobSource,
    externalId: row.externalId,
    dedupHash: row.dedupHash,
    title: row.title,
    company: row.company,
    location: row.location,
    workMode: row.workMode as WorkMode,
    seniority: row.seniority as Seniority,
    url: row.url,
    rawDescription: row.rawDescription,
    structuredRequirements: row.structuredRequirements ?? null,
    postedAt: row.postedAt,
    createdAt: row.createdAt,
  };
}

export class DrizzleJobRepository implements JobRepository {
  constructor(private readonly db: Database) {}

  async findAll(filters?: JobListFilters): Promise<JobEntity[]> {
    const rows = await this.db.select().from(jobs).orderBy(desc(jobs.createdAt));
    const entities = rows.map(mapRowToEntity);
    if (!filters) return entities;

    return entities.filter((job) => {
      if (filters.source && job.source !== filters.source) return false;
      if (filters.workMode && job.workMode !== filters.workMode) return false;
      if (filters.seniority && job.seniority !== filters.seniority) return false;
      if (
        filters.location &&
        !job.location.toLowerCase().includes(filters.location.toLowerCase())
      ) {
        return false;
      }
      if (filters.query) {
        const q = filters.query.toLowerCase();
        if (!`${job.title} ${job.company} ${job.rawDescription}`.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (filters.technology) {
        const t = filters.technology.toLowerCase();
        const skills = job.structuredRequirements?.mustHaveSkills ?? [];
        if (
          !skills.some((s) => s.toLowerCase().includes(t)) &&
          !job.rawDescription.toLowerCase().includes(t)
        ) {
          return false;
        }
      }
      return true;
    });
  }

  async findById(id: string): Promise<JobEntity | null> {
    const [row] = await this.db.select().from(jobs).where(eq(jobs.id, id)).limit(1);
    return row ? mapRowToEntity(row) : null;
  }

  async findByDedupHash(dedupHash: string): Promise<JobEntity | null> {
    const [row] = await this.db.select().from(jobs).where(eq(jobs.dedupHash, dedupHash)).limit(1);
    return row ? mapRowToEntity(row) : null;
  }

  async upsertByDedupHash(
    input: UpsertJobPersistenceInput,
  ): Promise<{ entity: JobEntity; deduplicated: boolean }> {
    const existing = await this.findByDedupHash(input.dedupHash);
    if (existing) {
      return { entity: existing, deduplicated: true };
    }

    const [row] = await this.db
      .insert(jobs)
      .values({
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
        structuredRequirements: input.structuredRequirements,
        postedAt: input.postedAt,
      })
      .returning();

    if (!row) {
      throw new Error("Failed to insert job record");
    }

    return { entity: mapRowToEntity(row), deduplicated: false };
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db.delete(jobs).where(eq(jobs.id, id)).returning({ id: jobs.id });
    return rows.length > 0;
  }
}
