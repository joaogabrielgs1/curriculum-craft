import type { ApplicationStatus, ApplicationStatusHistoryEntryDto } from "@curriculum-craft/shared";
import { desc, eq } from "drizzle-orm";
import type { Database } from "../../../db/client.js";
import { applications, resumeSnapshots } from "../../../db/schema.js";
import type {
  ApplicationEntity,
  CreateApplicationPersistenceInput,
  CreateResumeSnapshotInput,
  ResumeSnapshotEntity,
  UpdateApplicationPersistenceInput,
} from "../domain/application.entity.js";
import type { ApplicationRepository } from "../ports/application.repository.js";

type SnapshotRow = typeof resumeSnapshots.$inferSelect;
type ApplicationRow = typeof applications.$inferSelect;

function mapSnapshotRow(row: SnapshotRow): ResumeSnapshotEntity {
  return {
    id: row.id,
    resumeId: row.resumeId,
    content: row.contentJson,
    latexSource: row.latexSource,
    pdfStoragePath: row.pdfStoragePath,
    atsPlainText: row.atsPlainText,
    pageCount: row.pageCount,
    createdAt: row.createdAt,
  };
}

function mapApplicationRow(row: ApplicationRow): ApplicationEntity {
  return {
    id: row.id,
    jobId: row.jobId,
    resumeSnapshotId: row.resumeSnapshotId,
    status: row.status as ApplicationStatus,
    appliedAt: row.appliedAt,
    notes: row.notes,
    statusHistory: row.statusHistory as ApplicationStatusHistoryEntryDto[],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleApplicationRepository implements ApplicationRepository {
  constructor(private readonly db: Database) {}

  async createSnapshot(input: CreateResumeSnapshotInput): Promise<ResumeSnapshotEntity> {
    const [row] = await this.db
      .insert(resumeSnapshots)
      .values({
        resumeId: input.resumeId,
        contentJson: input.content,
        latexSource: input.latexSource,
        pdfStoragePath: input.pdfStoragePath,
        atsPlainText: input.atsPlainText,
        pageCount: input.pageCount,
      })
      .returning();

    if (!row) {
      throw new Error("Failed to create resume snapshot");
    }

    return mapSnapshotRow(row);
  }

  async findSnapshotById(id: string): Promise<ResumeSnapshotEntity | null> {
    const [row] = await this.db
      .select()
      .from(resumeSnapshots)
      .where(eq(resumeSnapshots.id, id))
      .limit(1);
    return row ? mapSnapshotRow(row) : null;
  }

  async findAllApplications(status?: ApplicationStatus): Promise<ApplicationEntity[]> {
    const rows = status
      ? await this.db
          .select()
          .from(applications)
          .where(eq(applications.status, status))
          .orderBy(desc(applications.updatedAt))
      : await this.db.select().from(applications).orderBy(desc(applications.updatedAt));

    return rows.map(mapApplicationRow);
  }

  async findApplicationById(id: string): Promise<ApplicationEntity | null> {
    const [row] = await this.db.select().from(applications).where(eq(applications.id, id)).limit(1);
    return row ? mapApplicationRow(row) : null;
  }

  async createApplication(input: CreateApplicationPersistenceInput): Promise<ApplicationEntity> {
    const [row] = await this.db
      .insert(applications)
      .values({
        jobId: input.jobId,
        resumeSnapshotId: input.resumeSnapshotId,
        status: input.status,
        appliedAt: input.appliedAt,
        notes: input.notes,
        statusHistory: input.statusHistory,
      })
      .returning();

    if (!row) {
      throw new Error("Failed to create application");
    }

    return mapApplicationRow(row);
  }

  async updateApplication(
    id: string,
    input: UpdateApplicationPersistenceInput,
  ): Promise<ApplicationEntity | null> {
    const [row] = await this.db
      .update(applications)
      .set({
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.resumeSnapshotId !== undefined
          ? { resumeSnapshotId: input.resumeSnapshotId }
          : {}),
        ...(input.appliedAt !== undefined ? { appliedAt: input.appliedAt } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.statusHistory !== undefined ? { statusHistory: input.statusHistory } : {}),
        updatedAt: new Date(),
      })
      .where(eq(applications.id, id))
      .returning();

    return row ? mapApplicationRow(row) : null;
  }

  async deleteApplication(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(applications)
      .where(eq(applications.id, id))
      .returning({ id: applications.id });
    return rows.length > 0;
  }
}
