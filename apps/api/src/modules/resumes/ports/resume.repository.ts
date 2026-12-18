import type {
  CreateResumePersistenceInput,
  ResumeEntity,
  UpdateResumePersistenceInput,
} from "../domain/resume.entity.js";

export interface ResumeRepository {
  findAll(): Promise<ResumeEntity[]>;
  findById(id: string): Promise<ResumeEntity | null>;
  create(input: CreateResumePersistenceInput): Promise<ResumeEntity>;
  createMany(inputs: CreateResumePersistenceInput[]): Promise<ResumeEntity[]>;
  replaceAll(inputs: CreateResumePersistenceInput[]): Promise<ResumeEntity[]>;
  update(id: string, input: UpdateResumePersistenceInput): Promise<ResumeEntity | null>;
  delete(id: string): Promise<boolean>;
}
