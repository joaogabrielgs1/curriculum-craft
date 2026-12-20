import type {
  JobRecord,
  JobSource,
  JobStructuredRequirements,
  Seniority,
  WorkMode,
} from "@curriculum-craft/shared";

export interface JobEntity {
  id: string;
  source: JobSource;
  externalId: string | null;
  dedupHash: string;
  title: string;
  company: string;
  location: string;
  workMode: WorkMode;
  seniority: Seniority;
  url: string | null;
  rawDescription: string;
  structuredRequirements: JobStructuredRequirements | null;
  postedAt: Date | null;
  createdAt: Date;
}

export interface UpsertJobPersistenceInput {
  source: JobSource;
  externalId: string | null;
  dedupHash: string;
  title: string;
  company: string;
  location: string;
  workMode: WorkMode;
  seniority: Seniority;
  url: string | null;
  rawDescription: string;
  structuredRequirements: JobStructuredRequirements | null;
  postedAt: Date | null;
}

export interface JobListFilters {
  query?: string;
  source?: JobSource;
  workMode?: WorkMode;
  seniority?: Seniority;
  location?: string;
  technology?: string;
}

export function toJobRecord(entity: JobEntity): JobRecord {
  return {
    id: entity.id,
    source: entity.source,
    externalId: entity.externalId,
    dedupHash: entity.dedupHash,
    title: entity.title,
    company: entity.company,
    location: entity.location,
    workMode: entity.workMode,
    seniority: entity.seniority,
    url: entity.url,
    rawDescription: entity.rawDescription,
    structuredRequirements: entity.structuredRequirements,
    postedAt: entity.postedAt ? entity.postedAt.toISOString() : null,
    createdAt: entity.createdAt.toISOString(),
  };
}
