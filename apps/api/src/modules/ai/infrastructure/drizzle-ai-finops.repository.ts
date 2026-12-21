import type {
  AiOperation,
  AiProvider,
  AiUsageLogRecord,
  AiUsageStatus,
} from "@curriculum-craft/shared";
import { desc, eq, gte, sql } from "drizzle-orm";
import type { Database } from "../../../db/client.js";
import { aiCache, aiUsageLogs, atsAnalyses } from "../../../db/schema.js";
import type {
  AiCacheEntry,
  AiFinopsRepository,
  AtsAnalysisEntity,
  NewAiUsageLogInput,
  NewAtsAnalysisInput,
  UsageAggregateMetrics,
} from "../ports/ai-finops.repository.js";

function mapUsageRow(row: typeof aiUsageLogs.$inferSelect): AiUsageLogRecord {
  return {
    id: row.id,
    operation: row.operation as AiOperation,
    provider: row.provider as AiProvider,
    model: row.model,
    promptVersion: row.promptVersion,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    estimatedCostUsd: Number(row.estimatedCostUsd),
    latencyMs: row.latencyMs,
    cacheHit: row.cacheHit,
    status: row.status as AiUsageStatus,
    errorMessage: row.errorMessage ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export class DrizzleAiFinopsRepository implements AiFinopsRepository {
  constructor(private readonly db: Database) {}

  async findCache(cacheKey: string): Promise<AiCacheEntry | null> {
    const rows = await this.db
      .select()
      .from(aiCache)
      .where(eq(aiCache.cacheKey, cacheKey))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      cacheKey: row.cacheKey,
      operation: row.operation as AiOperation,
      model: row.model,
      promptVersion: row.promptVersion,
      responseJson: row.responseJson,
      hitsCount: row.hitsCount,
      createdAt: row.createdAt,
      lastHitAt: row.lastHitAt,
    };
  }

  async saveCache(entry: {
    cacheKey: string;
    operation: AiOperation;
    model: string;
    promptVersion: string;
    responseJson: Record<string, unknown>;
  }): Promise<void> {
    await this.db
      .insert(aiCache)
      .values({
        cacheKey: entry.cacheKey,
        operation: entry.operation,
        model: entry.model,
        promptVersion: entry.promptVersion,
        responseJson: entry.responseJson,
        hitsCount: 0,
      })
      .onConflictDoUpdate({
        target: aiCache.cacheKey,
        set: {
          responseJson: entry.responseJson,
          model: entry.model,
          promptVersion: entry.promptVersion,
          lastHitAt: new Date(),
        },
      });
  }

  async recordCacheHit(cacheKey: string): Promise<void> {
    await this.db
      .update(aiCache)
      .set({
        hitsCount: sql`${aiCache.hitsCount} + 1`,
        lastHitAt: new Date(),
      })
      .where(eq(aiCache.cacheKey, cacheKey));
  }

  async clearCache(): Promise<number> {
    const deleted = await this.db.delete(aiCache).returning({ key: aiCache.cacheKey });
    return deleted.length;
  }

  async appendUsageLog(input: NewAiUsageLogInput): Promise<AiUsageLogRecord> {
    const [inserted] = await this.db
      .insert(aiUsageLogs)
      .values({
        operation: input.operation,
        provider: input.provider,
        model: input.model,
        promptVersion: input.promptVersion,
        inputTokens: input.inputTokens,
        outputTokens: input.outputTokens,
        estimatedCostUsd: input.estimatedCostUsd.toFixed(6),
        latencyMs: input.latencyMs,
        cacheHit: input.cacheHit,
        status: input.status,
        errorMessage: input.errorMessage ?? null,
      })
      .returning();

    return mapUsageRow(inserted!);
  }

  async getUsageAggregate(
    dayStart: Date,
    monthStart: Date,
    recentLimit = 25,
  ): Promise<UsageAggregateMetrics> {
    const monthRows = await this.db
      .select()
      .from(aiUsageLogs)
      .where(gte(aiUsageLogs.createdAt, monthStart))
      .orderBy(desc(aiUsageLogs.createdAt));

    let todayTokensUsed = 0;
    let todayCallsCount = 0;
    let todayCacheHitsCount = 0;
    let monthCostUsd = 0;
    let monthTotalCalls = 0;
    let monthCacheHitsCount = 0;
    let monthBudgetBlockedCount = 0;

    const byOpMap = new Map<
      string,
      {
        operation: string;
        calls: number;
        cacheHits: number;
        totalTokens: number;
        totalCostUsd: number;
      }
    >();

    for (const row of monthRows) {
      const cost = Number(row.estimatedCostUsd);
      if (row.createdAt >= dayStart) {
        todayCallsCount++;
        if (row.cacheHit) todayCacheHitsCount++;
        if (row.status === "ok") {
          todayTokensUsed += row.inputTokens + row.outputTokens;
        }
      }

      monthTotalCalls++;
      if (row.cacheHit) monthCacheHitsCount++;
      if (row.status === "budget_blocked") monthBudgetBlockedCount++;
      if (row.status === "ok") {
        monthCostUsd += cost;
      }

      const bucket = byOpMap.get(row.operation) ?? {
        operation: row.operation,
        calls: 0,
        cacheHits: 0,
        totalTokens: 0,
        totalCostUsd: 0,
      };
      bucket.calls += 1;
      if (row.cacheHit) bucket.cacheHits += 1;
      bucket.totalTokens += row.inputTokens + row.outputTokens;
      bucket.totalCostUsd = Number((bucket.totalCostUsd + cost).toFixed(6));
      byOpMap.set(row.operation, bucket);
    }

    const recentRows = await this.db
      .select()
      .from(aiUsageLogs)
      .orderBy(desc(aiUsageLogs.createdAt))
      .limit(recentLimit);

    return {
      todayTokensUsed,
      todayCallsCount,
      todayCacheHitsCount,
      monthCostUsd: Number(monthCostUsd.toFixed(6)),
      monthTotalCalls,
      monthCacheHitsCount,
      monthBudgetBlockedCount,
      byOperation: Array.from(byOpMap.values()),
      recentLogs: recentRows.map(mapUsageRow),
    };
  }

  async saveAtsAnalysis(input: NewAtsAnalysisInput): Promise<AtsAnalysisEntity> {
    const [inserted] = await this.db
      .insert(atsAnalyses)
      .values({
        resumeId: input.resumeId,
        jobId: input.jobId ?? null,
        deterministicScore: input.deterministicScore,
        aiMatchScore: input.aiMatchScore ?? null,
        reportJson: input.reportJson,
        inputHash: input.inputHash,
      })
      .returning();

    return {
      id: inserted!.id,
      resumeId: inserted!.resumeId,
      jobId: inserted!.jobId,
      deterministicScore: inserted!.deterministicScore,
      aiMatchScore: inserted!.aiMatchScore,
      reportJson: inserted!.reportJson,
      inputHash: inserted!.inputHash,
      createdAt: inserted!.createdAt,
    };
  }

  async listAtsAnalyses(resumeId?: string): Promise<AtsAnalysisEntity[]> {
    const rows = resumeId
      ? await this.db
          .select()
          .from(atsAnalyses)
          .where(eq(atsAnalyses.resumeId, resumeId))
          .orderBy(desc(atsAnalyses.createdAt))
      : await this.db.select().from(atsAnalyses).orderBy(desc(atsAnalyses.createdAt)).limit(50);

    return rows.map((row) => ({
      id: row.id,
      resumeId: row.resumeId,
      jobId: row.jobId,
      deterministicScore: row.deterministicScore,
      aiMatchScore: row.aiMatchScore,
      reportJson: row.reportJson,
      inputHash: row.inputHash,
      createdAt: row.createdAt,
    }));
  }
}
