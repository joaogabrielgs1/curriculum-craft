import crypto from "node:crypto";
import type {
  CreateResumePersistenceInput,
  ResumeEntity,
  UpdateResumePersistenceInput,
} from "../domain/resume.entity.js";
import type { ResumeRepository } from "../ports/resume.repository.js";

export class InMemoryResumeRepository implements ResumeRepository {
  private readonly store = new Map<string, ResumeEntity>();

  async findAll(): Promise<ResumeEntity[]> {
    return Array.from(this.store.values())
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((item) => structuredClone(item));
  }

  async findById(id: string): Promise<ResumeEntity | null> {
    const found = this.store.get(id);
    return found ? structuredClone(found) : null;
  }

  async create(input: CreateResumePersistenceInput): Promise<ResumeEntity> {
    const now = new Date();
    const entity: ResumeEntity = {
      id: crypto.randomUUID(),
      parentResumeId: input.parentResumeId,
      title: input.title,
      language: input.language,
      targetRole: input.targetRole,
      templateId: input.templateId,
      content: structuredClone(input.content),
      customLatex: input.customLatex,
      lastCompiledAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.store.set(entity.id, entity);
    return structuredClone(entity);
  }

  async createMany(inputs: CreateResumePersistenceInput[]): Promise<ResumeEntity[]> {
    const created: ResumeEntity[] = [];
    for (const input of inputs) {
      created.push(await this.create(input));
    }
    return created;
  }

  async replaceAll(inputs: CreateResumePersistenceInput[]): Promise<ResumeEntity[]> {
    this.store.clear();
    return this.createMany(inputs);
  }

  async update(id: string, input: UpdateResumePersistenceInput): Promise<ResumeEntity | null> {
    const existing = this.store.get(id);
    if (!existing) return null;

    const updated: ResumeEntity = {
      ...existing,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.language !== undefined ? { language: input.language } : {}),
      ...(input.targetRole !== undefined ? { targetRole: input.targetRole } : {}),
      ...(input.templateId !== undefined ? { templateId: input.templateId } : {}),
      ...(input.content !== undefined ? { content: structuredClone(input.content) } : {}),
      ...(input.customLatex !== undefined ? { customLatex: input.customLatex } : {}),
      ...(input.lastCompiledAt !== undefined ? { lastCompiledAt: input.lastCompiledAt } : {}),
      updatedAt: new Date(),
    };

    this.store.set(id, updated);
    return structuredClone(updated);
  }

  async delete(id: string): Promise<boolean> {
    const existed = this.store.delete(id);
    if (existed) {
      // Simula ON DELETE SET NULL da FK parent_resume_id
      for (const [key, item] of this.store.entries()) {
        if (item.parentResumeId === id) {
          this.store.set(key, { ...item, parentResumeId: null });
        }
      }
    }
    return existed;
  }
}
