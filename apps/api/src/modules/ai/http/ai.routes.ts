import {
  aiCostEstimateInputSchema,
  aiExtractJobInputSchema,
  aiImportResumeInputSchema,
  aiMatchJobInputSchema,
  aiTailorResumeInputSchema,
  applyTailorDiffsInputSchema,
} from "@curriculum-craft/shared";
import type { FastifyInstance } from "fastify";
import type { AiGatewayService } from "../application/ai-gateway.service.js";

export function registerAiRoutes(app: FastifyInstance, aiService: AiGatewayService): void {
  app.get("/api/v1/ai/ledger", async () => {
    return { ledger: await aiService.getUsageLedger() };
  });

  app.delete("/api/v1/ai/cache", async () => {
    return aiService.clearCache();
  });

  app.post("/api/v1/ai/test-connection", async () => {
    return { result: await aiService.testConnection() };
  });

  app.post("/api/v1/ai/estimate", async (request) => {
    const input = aiCostEstimateInputSchema.parse(request.body ?? {});
    return { estimate: await aiService.estimateCost(input) };
  });

  app.post("/api/v1/ai/extract-job", async (request) => {
    const input = aiExtractJobInputSchema.parse(request.body ?? {});
    return aiService.extractJobRequirements(input);
  });

  app.post("/api/v1/ai/import-resume", async (request) => {
    const input = aiImportResumeInputSchema.parse(request.body ?? {});
    return aiService.importResumeDraft(input);
  });

  app.post("/api/v1/ai/match-job", async (request) => {
    const input = aiMatchJobInputSchema.parse(request.body ?? {});
    return aiService.analyzeJobMatch(input);
  });

  app.post("/api/v1/ai/tailor-resume", async (request) => {
    const input = aiTailorResumeInputSchema.parse(request.body ?? {});
    return aiService.tailorResumeForJob(input);
  });

  app.post("/api/v1/ai/tailor-resume/apply", async (request, reply) => {
    const input = applyTailorDiffsInputSchema.parse(request.body ?? {});
    const outcome = await aiService.applyTailoredDiffs(input);
    return reply.status(201).send(outcome);
  });
}
