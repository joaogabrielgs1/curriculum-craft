import type { ApplicationStatus } from "@curriculum-craft/shared";
import type {
  ApplicationEntity,
  CreateApplicationPersistenceInput,
  CreateResumeSnapshotInput,
  ResumeSnapshotEntity,
  UpdateApplicationPersistenceInput,
} from "../domain/application.entity.js";

export interface ApplicationRepository {
  createSnapshot(input: CreateResumeSnapshotInput): Promise<ResumeSnapshotEntity>;
  findSnapshotById(id: string): Promise<ResumeSnapshotEntity | null>;

  findAllApplications(status?: ApplicationStatus): Promise<ApplicationEntity[]>;
  findApplicationById(id: string): Promise<ApplicationEntity | null>;
  createApplication(input: CreateApplicationPersistenceInput): Promise<ApplicationEntity>;
  updateApplication(
    id: string,
    input: UpdateApplicationPersistenceInput,
  ): Promise<ApplicationEntity | null>;
  deleteApplication(id: string): Promise<boolean>;
}
