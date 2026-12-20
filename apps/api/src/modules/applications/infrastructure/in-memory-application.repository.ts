import type { ApplicationStatus } from "@curriculum-craft/shared";
import crypto from "node:crypto";
import type {
  ApplicationEntity,
  CreateApplicationPersistenceInput,
  CreateResumeSnapshotInput,
  ResumeSnapshotEntity,
  UpdateApplicationPersistenceInput,
} from "../domain/application.entity.js";
import type { ApplicationRepository } from "../ports/application.repository.js";

export class InMemoryApplicationRepository implements ApplicationRepository {
  private readonly snapshots = new Map<string, ResumeSnapshotEntity>();
  private readonly applications = new Map<string, ApplicationEntity>();

  async createSnapshot(input: CreateResumeSnapshotInput): Promise<ResumeSnapshotEntity> {
    const entity: ResumeSnapshotEntity = {
      id: crypto.randomUUID(),
      resumeId: input.resumeId,
      content: structuredClone(input.content),
      latexSource: input.latexSource,
      pdfStoragePath: input.pdfStoragePath,
      atsPlainText: input.atsPlainText,
      pageCount: input.pageCount,
      createdAt: new Date(),
    };
    this.snapshots.set(entity.id, entity);
    return structuredClone(entity);
  }

  async findSnapshotById(id: string): Promise<ResumeSnapshotEntity | null> {
    const found = this.snapshots.get(id);
    return found ? structuredClone(found) : null;
  }

  async findAllApplications(status?: ApplicationStatus): Promise<ApplicationEntity[]> {
    return Array.from(this.applications.values())
      .filter((item) => (!status ? true : item.status === status))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((item) => structuredClone(item));
  }

  async findApplicationById(id: string): Promise<ApplicationEntity | null> {
    const found = this.applications.get(id);
    return found ? structuredClone(found) : null;
  }

  async createApplication(input: CreateApplicationPersistenceInput): Promise<ApplicationEntity> {
    const now = new Date();
    const entity: ApplicationEntity = {
      id: crypto.randomUUID(),
      jobId: input.jobId,
      resumeSnapshotId: input.resumeSnapshotId,
      status: input.status,
      appliedAt: input.appliedAt,
      notes: input.notes,
      statusHistory: structuredClone(input.statusHistory),
      createdAt: now,
      updatedAt: now,
    };
    this.applications.set(entity.id, entity);
    return structuredClone(entity);
  }

  async updateApplication(
    id: string,
    input: UpdateApplicationPersistenceInput,
  ): Promise<ApplicationEntity | null> {
    const existing = this.applications.get(id);
    if (!existing) return null;

    const updated: ApplicationEntity = {
      ...existing,
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.resumeSnapshotId !== undefined ? { resumeSnapshotId: input.resumeSnapshotId } : {}),
      ...(input.appliedAt !== undefined ? { appliedAt: input.appliedAt } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.statusHistory !== undefined
        ? { statusHistory: structuredClone(input.statusHistory) }
        : {}),
      updatedAt: new Date(),
    };
    this.applications.set(id, updated);
    return structuredClone(updated);
  }

  async deleteApplication(id: string): Promise<boolean> {
    return this.applications.delete(id);
  }
}
