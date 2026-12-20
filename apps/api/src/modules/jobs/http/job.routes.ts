import {
  createManualJobInputSchema,
  jobSearchQuerySchema,
  jobSourceSchema,
  normalizedJobSchema,
  senioritySchema,
  workModeSchema,
} from "@curriculum-craft/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { JobService } from "../application/job.service.js";

const idParamsSchema = z.object({
  id: z.uuid(),
});

const listJobsQuerySchema = z.object({
  query: z.string().trim().optional(),
  source: jobSourceSchema.optional(),
  workMode: workModeSchema.optional(),
  seniority: senioritySchema.optional(),
  location: z.string().trim().optional(),
  technology: z.string().trim().optional(),
});

export function registerJobRoutes(app: FastifyInstance, service: JobService): void {
  app.get("/api/v1/jobs/providers", async () => {
    return { providers: service.listProviders() };
  });

  app.get("/api/v1/jobs", async (request) => {
    const filters = listJobsQuerySchema.parse(request.query);
    const jobs = await service.listSaved(filters);
    return { jobs, total: jobs.length };
  });

  app.post("/api/v1/jobs/manual", async (request, reply) => {
    const input = createManualJobInputSchema.parse(request.body);
    const result = await service.createManual(input);
    return reply.status(result.deduplicated ? 200 : 201).send(result);
  });

  app.post("/api/v1/jobs/search", async (request) => {
    const query = jobSearchQuerySchema.parse(request.body ?? {});
    return service.searchExternal(query);
  });

  app.post("/api/v1/jobs/save", async (request, reply) => {
    const normalized = normalizedJobSchema.parse(request.body);
    const result = await service.saveNormalizedJob(normalized);
    return reply.status(result.deduplicated ? 200 : 201).send(result);
  });

  app.get("/api/v1/jobs/:id", async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    const job = await service.getById(id);
    return { job };
  });

  app.delete("/api/v1/jobs/:id", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    await service.remove(id);
    return reply.status(204).send();
  });
}
