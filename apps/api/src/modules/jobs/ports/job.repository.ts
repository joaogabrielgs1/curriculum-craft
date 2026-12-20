import type { JobEntity, JobListFilters, UpsertJobPersistenceInput } from "../domain/job.entity.js";

export interface JobRepository {
  findAll(filters?: JobListFilters): Promise<JobEntity[]>;
  findById(id: string): Promise<JobEntity | null>;
  findByDedupHash(dedupHash: string): Promise<JobEntity | null>;
  upsertByDedupHash(
    input: UpsertJobPersistenceInput,
  ): Promise<{ entity: JobEntity; deduplicated: boolean }>;
  delete(id: string): Promise<boolean>;
}
