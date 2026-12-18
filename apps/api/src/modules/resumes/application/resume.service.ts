import type {
  CloneResumeInput,
  CreateResumeInput,
  ImportResumesBackupInput,
  ResumeRecord,
  ResumesBackup,
  UpdateResumeInput,
} from "@curriculum-craft/shared";
import { NotFoundError } from "../../../shared/errors.js";
import { toResumeRecord, type CreateResumePersistenceInput } from "../domain/resume.entity.js";
import type { ResumeRepository } from "../ports/resume.repository.js";

export class ResumeService {
  constructor(private readonly repository: ResumeRepository) {}

  async list(): Promise<ResumeRecord[]> {
    const entities = await this.repository.findAll();
    return entities.map(toResumeRecord);
  }

  async getById(id: string): Promise<ResumeRecord> {
    const entity = await this.repository.findById(id);
    if (!entity) {
      throw new NotFoundError(`Resume ${id} not found`);
    }
    return toResumeRecord(entity);
  }

  async create(input: CreateResumeInput): Promise<ResumeRecord> {
    if (input.parentResumeId) {
      const parent = await this.repository.findById(input.parentResumeId);
      if (!parent) {
        throw new NotFoundError(`Parent resume ${input.parentResumeId} not found`);
      }
    }

    const created = await this.repository.create({
      parentResumeId: input.parentResumeId ?? null,
      title: input.title,
      language: input.language,
      targetRole: input.targetRole ?? null,
      templateId: input.templateId,
      content: input.content,
      customLatex: input.customLatex ?? null,
    });

    return toResumeRecord(created);
  }

  async update(id: string, input: UpdateResumeInput): Promise<ResumeRecord> {
    const updated = await this.repository.update(id, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.language !== undefined ? { language: input.language } : {}),
      ...(input.targetRole !== undefined ? { targetRole: input.targetRole } : {}),
      ...(input.templateId !== undefined ? { templateId: input.templateId } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
      ...(input.customLatex !== undefined ? { customLatex: input.customLatex } : {}),
    });

    if (!updated) {
      throw new NotFoundError(`Resume ${id} not found`);
    }

    return toResumeRecord(updated);
  }

  async remove(id: string): Promise<void> {
    const deleted = await this.repository.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Resume ${id} not found`);
    }
  }

  async clone(sourceId: string, input: CloneResumeInput): Promise<ResumeRecord> {
    const source = await this.repository.findById(sourceId);
    if (!source) {
      throw new NotFoundError(`Source resume ${sourceId} not found`);
    }

    const cloned = await this.repository.create({
      parentResumeId: source.id,
      title: input.title,
      language: input.language ?? source.language,
      targetRole: input.targetRole ?? source.targetRole,
      templateId: input.templateId ?? source.templateId,
      content: structuredClone(source.content),
      customLatex: source.customLatex,
    });

    return toResumeRecord(cloned);
  }

  async exportBackup(): Promise<ResumesBackup> {
    const entities = await this.repository.findAll();

    return {
      schemaVersion: "1.0",
      exportedAt: new Date().toISOString(),
      resumes: entities.map((item) => ({
        title: item.title,
        language: item.language,
        targetRole: item.targetRole,
        templateId: item.templateId,
        content: item.content,
        customLatex: item.customLatex,
      })),
    };
  }

  async importBackup(input: ImportResumesBackupInput): Promise<{
    mode: "append" | "replace";
    importedCount: number;
    resumes: ResumeRecord[];
  }> {
    const persistenceInputs: CreateResumePersistenceInput[] = input.backup.resumes.map((item) => ({
      parentResumeId: null,
      title: item.title,
      language: item.language,
      targetRole: item.targetRole ?? null,
      templateId: item.templateId,
      content: item.content,
      customLatex: item.customLatex ?? null,
    }));

    const inserted =
      input.mode === "replace"
        ? await this.repository.replaceAll(persistenceInputs)
        : await this.repository.createMany(persistenceInputs);

    return {
      mode: input.mode,
      importedCount: inserted.length,
      resumes: inserted.map(toResumeRecord),
    };
  }
}
