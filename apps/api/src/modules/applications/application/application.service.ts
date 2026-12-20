import type {
  ApplicationStatus,
  CreateApplicationInput,
  ResumeSnapshotRecord,
  UpdateApplicationStatusInput,
} from "@curriculum-craft/shared";
import path from "node:path";
import { NotFoundError } from "../../../shared/errors.js";
import type { DocumentCompileService } from "../../documents/application/document-compile.service.js";
import { generateResumeLatex } from "../../documents/domain/latex-generator.js";
import type { JobRepository } from "../../jobs/ports/job.repository.js";
import type { ResumeRepository } from "../../resumes/ports/resume.repository.js";
import {
  toApplicationRecord,
  toResumeSnapshotRecord,
  type ApplicationEntity,
  type ApplicationWithDetails,
} from "../domain/application.entity.js";
import type { ApplicationRepository } from "../ports/application.repository.js";

export class ApplicationService {
  constructor(
    private readonly applicationRepository: ApplicationRepository,
    private readonly jobRepository: JobRepository,
    private readonly resumeRepository: ResumeRepository,
    private readonly compileService: DocumentCompileService,
    private readonly pdfStorageDir: string,
  ) {}

  private async freezeResumeSnapshot(resumeId: string): Promise<string> {
    const resume = await this.resumeRepository.findById(resumeId);
    if (!resume) {
      throw new NotFoundError(`Resume ${resumeId} not found`);
    }

    const latexSource = generateResumeLatex({
      language: resume.language,
      templateId: resume.templateId,
      content: resume.content,
      customLatex: resume.customLatex,
    });

    let atsPlainText: string | null = null;
    let pageCount: number | null = null;
    let pdfStoragePath: string | null = null;

    if (resume.lastCompiledAt) {
      try {
        const preview = await this.compileService.getAtsPreview(resume.id);
        atsPlainText = preview.plainText;
        pageCount = preview.pageCount;
        pdfStoragePath = path.join(this.pdfStorageDir, `${resume.id}.pdf`);
      } catch (err) {
        if (!(err instanceof NotFoundError)) {
          throw err;
        }
      }
    }

    const snapshot = await this.applicationRepository.createSnapshot({
      resumeId: resume.id,
      content: structuredClone(resume.content),
      latexSource,
      pdfStoragePath,
      atsPlainText,
      pageCount,
    });

    return snapshot.id;
  }

  private async enrichApplication(entity: ApplicationEntity): Promise<ApplicationWithDetails> {
    const record = toApplicationRecord(entity);
    const job = await this.jobRepository.findById(entity.jobId);
    const snapshot = entity.resumeSnapshotId
      ? await this.applicationRepository.findSnapshotById(entity.resumeSnapshotId)
      : null;

    return {
      ...record,
      job: job
        ? {
            id: job.id,
            title: job.title,
            company: job.company,
            location: job.location,
            workMode: job.workMode,
            url: job.url,
            source: job.source,
          }
        : null,
      snapshotSummary: snapshot
        ? {
            id: snapshot.id,
            fullName: snapshot.content.contact.fullName,
            pageCount: snapshot.pageCount,
            createdAt: snapshot.createdAt.toISOString(),
          }
        : null,
    };
  }

  async list(status?: ApplicationStatus): Promise<ApplicationWithDetails[]> {
    const items = await this.applicationRepository.findAllApplications(status);
    return Promise.all(items.map((item) => this.enrichApplication(item)));
  }

  async getById(id: string): Promise<ApplicationWithDetails> {
    const item = await this.applicationRepository.findApplicationById(id);
    if (!item) {
      throw new NotFoundError(`Application ${id} not found`);
    }
    return this.enrichApplication(item);
  }

  async create(input: CreateApplicationInput): Promise<ApplicationWithDetails> {
    const job = await this.jobRepository.findById(input.jobId);
    if (!job) {
      throw new NotFoundError(`Job ${input.jobId} not found`);
    }

    const snapshotId = input.resumeId ? await this.freezeResumeSnapshot(input.resumeId) : null;
    const now = new Date();

    const created = await this.applicationRepository.createApplication({
      jobId: job.id,
      resumeSnapshotId: snapshotId,
      status: input.status,
      appliedAt: input.status === "applied" ? now : null,
      notes: input.notes ?? null,
      statusHistory: [
        {
          status: input.status,
          changedAt: now.toISOString(),
          ...(input.notes ? { note: input.notes } : {}),
        },
      ],
    });

    return this.enrichApplication(created);
  }

  async update(id: string, input: UpdateApplicationStatusInput): Promise<ApplicationWithDetails> {
    const existing = await this.applicationRepository.findApplicationById(id);
    if (!existing) {
      throw new NotFoundError(`Application ${id} not found`);
    }

    let nextSnapshotId = existing.resumeSnapshotId;
    if (input.resumeId) {
      // Sempre gera um novo snapshot imutável (nunca altera snapshots anteriores)
      nextSnapshotId = await this.freezeResumeSnapshot(input.resumeId);
    }

    const now = new Date();
    const nextHistory = [...existing.statusHistory];
    if (input.status !== existing.status) {
      nextHistory.push({
        status: input.status,
        changedAt: now.toISOString(),
        ...(input.notes ? { note: input.notes } : {}),
      });
    }

    const appliedAt = existing.appliedAt ?? (input.status === "applied" ? now : null);

    const updated = await this.applicationRepository.updateApplication(id, {
      status: input.status,
      resumeSnapshotId: nextSnapshotId,
      appliedAt,
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      statusHistory: nextHistory,
    });

    if (!updated) {
      throw new NotFoundError(`Application ${id} not found`);
    }

    return this.enrichApplication(updated);
  }

  async remove(id: string): Promise<void> {
    const deleted = await this.applicationRepository.deleteApplication(id);
    if (!deleted) {
      throw new NotFoundError(`Application ${id} not found`);
    }
  }

  async getSnapshot(snapshotId: string): Promise<ResumeSnapshotRecord> {
    const snapshot = await this.applicationRepository.findSnapshotById(snapshotId);
    if (!snapshot) {
      throw new NotFoundError(`Resume snapshot ${snapshotId} not found`);
    }
    return toResumeSnapshotRecord(snapshot);
  }
}
