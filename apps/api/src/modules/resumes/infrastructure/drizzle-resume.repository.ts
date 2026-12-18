import type { ResumeLanguage, ResumeTemplateId } from "@curriculum-craft/shared";
import { desc, eq } from "drizzle-orm";
import type { Database } from "../../../db/client.js";
import { resumes } from "../../../db/schema.js";
import type {
  CreateResumePersistenceInput,
  ResumeEntity,
  UpdateResumePersistenceInput,
} from "../domain/resume.entity.js";
import type { ResumeRepository } from "../ports/resume.repository.js";

type ResumeRow = typeof resumes.$inferSelect;

function mapRowToEntity(row: ResumeRow): ResumeEntity {
  return {
    id: row.id,
    parentResumeId: row.parentResumeId,
    title: row.title,
    language: row.language as ResumeLanguage,
    targetRole: row.targetRole,
    templateId: row.templateId as ResumeTemplateId,
    content: row.contentJson,
    customLatex: row.customLatex,
    lastCompiledAt: row.lastCompiledAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleResumeRepository implements ResumeRepository {
  constructor(private readonly db: Database) {}

  async findAll(): Promise<ResumeEntity[]> {
    const rows = await this.db.select().from(resumes).orderBy(desc(resumes.updatedAt));
    return rows.map(mapRowToEntity);
  }

  async findById(id: string): Promise<ResumeEntity | null> {
    const [row] = await this.db.select().from(resumes).where(eq(resumes.id, id)).limit(1);
    return row ? mapRowToEntity(row) : null;
  }

  async create(input: CreateResumePersistenceInput): Promise<ResumeEntity> {
    const [row] = await this.db
      .insert(resumes)
      .values({
        parentResumeId: input.parentResumeId,
        title: input.title,
        language: input.language,
        targetRole: input.targetRole,
        templateId: input.templateId,
        contentJson: input.content,
        customLatex: input.customLatex,
      })
      .returning();

    if (!row) {
      throw new Error("Failed to insert resume record");
    }

    return mapRowToEntity(row);
  }

  async createMany(inputs: CreateResumePersistenceInput[]): Promise<ResumeEntity[]> {
    if (inputs.length === 0) return [];

    const rows = await this.db
      .insert(resumes)
      .values(
        inputs.map((input) => ({
          parentResumeId: input.parentResumeId,
          title: input.title,
          language: input.language,
          targetRole: input.targetRole,
          templateId: input.templateId,
          contentJson: input.content,
          customLatex: input.customLatex,
        })),
      )
      .returning();

    return rows.map(mapRowToEntity);
  }

  async replaceAll(inputs: CreateResumePersistenceInput[]): Promise<ResumeEntity[]> {
    return this.db.transaction(async (tx) => {
      await tx.delete(resumes);

      if (inputs.length === 0) return [];

      const rows = await tx
        .insert(resumes)
        .values(
          inputs.map((input) => ({
            parentResumeId: input.parentResumeId,
            title: input.title,
            language: input.language,
            targetRole: input.targetRole,
            templateId: input.templateId,
            contentJson: input.content,
            customLatex: input.customLatex,
          })),
        )
        .returning();

      return rows.map(mapRowToEntity);
    });
  }

  async update(id: string, input: UpdateResumePersistenceInput): Promise<ResumeEntity | null> {
    const [row] = await this.db
      .update(resumes)
      .set({
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.language !== undefined ? { language: input.language } : {}),
        ...(input.targetRole !== undefined ? { targetRole: input.targetRole } : {}),
        ...(input.templateId !== undefined ? { templateId: input.templateId } : {}),
        ...(input.content !== undefined ? { contentJson: input.content } : {}),
        ...(input.customLatex !== undefined ? { customLatex: input.customLatex } : {}),
        ...(input.lastCompiledAt !== undefined ? { lastCompiledAt: input.lastCompiledAt } : {}),
        updatedAt: new Date(),
      })
      .where(eq(resumes.id, id))
      .returning();

    return row ? mapRowToEntity(row) : null;
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(resumes)
      .where(eq(resumes.id, id))
      .returning({ id: resumes.id });
    return rows.length > 0;
  }
}
