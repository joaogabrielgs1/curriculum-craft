import type { JobSearchQuery, NormalizedJob } from "@curriculum-craft/shared";

export type ExternalJobSourceName = "remotive" | "arbeitnow" | "adzuna";

export interface JobSourceProvider {
  readonly name: ExternalJobSourceName;
  readonly description: string;
  isConfigured(): boolean;
  search(query: JobSearchQuery): Promise<NormalizedJob[]>;
}
