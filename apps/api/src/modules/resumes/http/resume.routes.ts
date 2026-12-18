import {
  cloneResumeInputSchema,
  createResumeInputSchema,
  importResumesBackupInputSchema,
  updateResumeInputSchema,
} from "@curriculum-craft/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { ResumeService } from "../application/resume.service.js";

const idParamsSchema = z.object({
  id: z.uuid(),
});

export function registerResumeRoutes(app: FastifyInstance, service: ResumeService): void {
  app.get("/api/v1/resumes", async () => {
    const resumes = await service.list();
    return { resumes, total: resumes.length };
  });

  app.post("/api/v1/resumes", async (request, reply) => {
    const input = createResumeInputSchema.parse(request.body);
    const resume = await service.create(input);
    return reply.status(201).send({ resume });
  });

  app.get("/api/v1/resumes/backup", async () => {
    return service.exportBackup();
  });

  app.post("/api/v1/resumes/backup/import", async (request, reply) => {
    const input = importResumesBackupInputSchema.parse(request.body);
    const result = await service.importBackup(input);
    return reply.status(201).send(result);
  });

  app.get("/api/v1/resumes/:id", async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    const resume = await service.getById(id);
    return { resume };
  });

  app.patch("/api/v1/resumes/:id", async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateResumeInputSchema.parse(request.body);
    const resume = await service.update(id, input);
    return { resume };
  });

  app.delete("/api/v1/resumes/:id", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    await service.remove(id);
    return reply.status(204).send();
  });

  app.post("/api/v1/resumes/:id/clone", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const input = cloneResumeInputSchema.parse(request.body);
    const resume = await service.clone(id, input);
    return reply.status(201).send({ resume });
  });
}
