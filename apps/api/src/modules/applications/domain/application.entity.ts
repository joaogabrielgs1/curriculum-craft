import type {
  ApplicationRecord,
  ApplicationStatus,
  ApplicationStatusHistoryEntryDto,
  JobRecord,
  ResumeContent,
  ResumeSnapshotRecord,
} from "@curriculum-craft/shared";

export interface ResumeSnapshotEntity {
  id: string;
  resumeId: string | null;
  content: ResumeContent;
  latexSource: string;
  pdfStoragePath: string | null;
  atsPlainText: string | null;
  pageCount: number | null;
  createdAt: Date;
}

export interface CreateResumeSnapshotInput {
  resumeId: string;
  content: ResumeContent;
  latexSource: string;
  pdfStoragePath: string | null;
  atsPlainText: string | null;
  pageCount: number | null;
}

export interface ApplicationEntity {
  id: string;
  jobId: string;
  resumeSnapshotId: string | null;
  status: ApplicationStatus;
  appliedAt: Date | null;
  notes: string | null;
  statusHistory: ApplicationStatusHistoryEntryDto[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateApplicationPersistenceInput {
  jobId: string;
  resumeSnapshotId: string | null;
  status: ApplicationStatus;
  appliedAt: Date | null;
  notes: string | null;
  statusHistory: ApplicationStatusHistoryEntryDto[];
}

export interface UpdateApplicationPersistenceInput {
  status?: ApplicationStatus;
  resumeSnapshotId?: string | null;
  appliedAt?: Date | null;
  notes?: string | null;
  statusHistory?: ApplicationStatusHistoryEntryDto[];
}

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

export function toResumeSnapshotRecord(entity: ResumeSnapshotEntity): ResumeSnapshotRecord {
  return {
    id: entity.id,
    resumeId: entity.resumeId,
    content: entity.content,
    latexSource: entity.latexSource,
    pdfStoragePath: entity.pdfStoragePath,
    atsPlainText: entity.atsPlainText,
    pageCount: entity.pageCount,
    createdAt: entity.createdAt.toISOString(),
  };
}

export function toApplicationRecord(entity: ApplicationEntity): ApplicationRecord {
  return {
    id: entity.id,
    jobId: entity.jobId,
    resumeSnapshotId: entity.resumeSnapshotId,
    status: entity.status,
    appliedAt: entity.appliedAt ? entity.appliedAt.toISOString() : null,
    notes: entity.notes,
    statusHistory: entity.statusHistory,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
