import type {
  ResumeContent,
  ResumeLanguage,
  ResumeRecord,
  ResumeTemplateId,
} from "@curriculum-craft/shared";

export interface ResumeEntity {
  id: string;
  parentResumeId: string | null;
  title: string;
  language: ResumeLanguage;
  targetRole: string | null;
  templateId: ResumeTemplateId;
  content: ResumeContent;
  customLatex: string | null;
  lastCompiledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateResumePersistenceInput {
  parentResumeId: string | null;
  title: string;
  language: ResumeLanguage;
  targetRole: string | null;
  templateId: ResumeTemplateId;
  content: ResumeContent;
  customLatex: string | null;
}

export interface UpdateResumePersistenceInput {
  title?: string;
  language?: ResumeLanguage;
  targetRole?: string | null;
  templateId?: ResumeTemplateId;
  content?: ResumeContent;
  customLatex?: string | null;
  lastCompiledAt?: Date | null;
}

export function toResumeRecord(entity: ResumeEntity): ResumeRecord {
  return {
    id: entity.id,
    parentResumeId: entity.parentResumeId,
    title: entity.title,
    language: entity.language,
    targetRole: entity.targetRole,
    templateId: entity.templateId,
    content: entity.content,
    customLatex: entity.customLatex,
    lastCompiledAt: entity.lastCompiledAt ? entity.lastCompiledAt.toISOString() : null,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
