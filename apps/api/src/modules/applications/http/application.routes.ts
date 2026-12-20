import {
  applicationStatusSchema,
  createApplicationInputSchema,
  updateApplicationStatusInputSchema,
} from "@curriculum-craft/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { ApplicationService } from "../application/application.service.js";

const idParamsSchema = z.object({
  id: z.uuid(),
});

const listQuerySchema = z.object({
  status: applicationStatusSchema.optional(),
});

export function registerApplicationRoutes(app: FastifyInstance, service: ApplicationService): void {
  app.get("/api/v1/applications", async (request) => {
    const { status } = listQuerySchema.parse(request.query);
    const applications = await service.list(status);
    return { applications, total: applications.length };
  });

  app.post("/api/v1/applications", async (request, reply) => {
    const input = createApplicationInputSchema.parse(request.body);
    const application = await service.create(input);
    return reply.status(201).send({ application });
  });

  app.get("/api/v1/applications/:id", async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    const application = await service.getById(id);
    return { application };
  });

  app.patch("/api/v1/applications/:id", async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateApplicationStatusInputSchema.parse(request.body);
    const application = await service.update(id, input);
    return { application };
  });

  app.delete("/api/v1/applications/:id", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    await service.remove(id);
    return reply.status(204).send();
  });

  app.get("/api/v1/snapshots/:id", async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    const snapshot = await service.getSnapshot(id);
    return { snapshot };
  });
}
