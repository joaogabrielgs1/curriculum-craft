import type { AiUsageLogRecord } from "@curriculum-craft/shared";
import crypto from "node:crypto";
import type {
  AiCacheEntry,
  AiFinopsRepository,
  AtsAnalysisEntity,
  NewAiUsageLogInput,
  NewAtsAnalysisInput,
  UsageAggregateMetrics,
} from "../ports/ai-finops.repository.js";

export class InMemoryAiFinopsRepository implements AiFinopsRepository {
  private readonly cache = new Map<string, AiCacheEntry>();
  private readonly logs: Array<AiUsageLogRecord & { createdAtDate: Date }> = [];
  private readonly analyses: AtsAnalysisEntity[] = [];

  async findCache(cacheKey: string): Promise<AiCacheEntry | null> {
    const hit = this.cache.get(cacheKey);
    return hit ? structuredClone(hit) : null;
  }

  async saveCache(entry: {
    cacheKey: string;
    operation: AiCacheEntry["operation"];
    model: string;
    promptVersion: string;
    responseJson: Record<string, unknown>;
  }): Promise<void> {
    this.cache.set(entry.cacheKey, {
      ...entry,
      responseJson: structuredClone(entry.responseJson),
      hitsCount: 0,
      createdAt: new Date(),
      lastHitAt: null,
    });
  }

  async recordCacheHit(cacheKey: string): Promise<void> {
    const existing = this.cache.get(cacheKey);
    if (!existing) return;
    existing.hitsCount += 1;
    existing.lastHitAt = new Date();
  }

  async clearCache(): Promise<number> {
    const size = this.cache.size;
    this.cache.clear();
    return size;
  }

  async appendUsageLog(input: NewAiUsageLogInput): Promise<AiUsageLogRecord> {
    const now = new Date();
    const record: AiUsageLogRecord = {
      id: crypto.randomUUID(),
      operation: input.operation,
      provider: input.provider,
      model: input.model,
      promptVersion: input.promptVersion,
      inputTokens: input.inputTokens,
      outputTokens: input.outputTokens,
      estimatedCostUsd: Number(input.estimatedCostUsd.toFixed(6)),
      latencyMs: input.latencyMs,
      cacheHit: input.cacheHit,
      status: input.status,
      errorMessage: input.errorMessage ?? null,
      createdAt: now.toISOString(),
    };
    this.logs.unshift({ ...record, createdAtDate: now });
    return structuredClone(record);
  }

  async getUsageAggregate(
    dayStart: Date,
    monthStart: Date,
    recentLimit = 25,
  ): Promise<UsageAggregateMetrics> {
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

    for (const log of this.logs) {
      if (log.createdAtDate >= dayStart) {
        todayCallsCount++;
        if (log.cacheHit) todayCacheHitsCount++;
        if (log.status === "ok") {
          todayTokensUsed += log.inputTokens + log.outputTokens;
        }
      }

      if (log.createdAtDate >= monthStart) {
        monthTotalCalls++;
        if (log.cacheHit) monthCacheHitsCount++;
        if (log.status === "budget_blocked") monthBudgetBlockedCount++;
        if (log.status === "ok") {
          monthCostUsd += log.estimatedCostUsd;
        }

        const bucket = byOpMap.get(log.operation) ?? {
          operation: log.operation,
          calls: 0,
          cacheHits: 0,
          totalTokens: 0,
          totalCostUsd: 0,
        };
        bucket.calls += 1;
        if (log.cacheHit) bucket.cacheHits += 1;
        bucket.totalTokens += log.inputTokens + log.outputTokens;
        bucket.totalCostUsd = Number((bucket.totalCostUsd + log.estimatedCostUsd).toFixed(6));
        byOpMap.set(log.operation, bucket);
      }
    }

    return {
      todayTokensUsed,
      todayCallsCount,
      todayCacheHitsCount,
      monthCostUsd: Number(monthCostUsd.toFixed(6)),
      monthTotalCalls,
      monthCacheHitsCount,
      monthBudgetBlockedCount,
      byOperation: Array.from(byOpMap.values()),
      recentLogs: this.logs.slice(0, recentLimit).map(({ createdAtDate: _d, ...rest }) => rest),
    };
  }

  async saveAtsAnalysis(input: NewAtsAnalysisInput): Promise<AtsAnalysisEntity> {
    const entity: AtsAnalysisEntity = {
      id: crypto.randomUUID(),
      resumeId: input.resumeId,
      jobId: input.jobId ?? null,
      deterministicScore: input.deterministicScore,
      aiMatchScore: input.aiMatchScore ?? null,
      reportJson: structuredClone(input.reportJson),
      inputHash: input.inputHash,
      createdAt: new Date(),
    };
    this.analyses.unshift(entity);
    return structuredClone(entity);
  }

  async listAtsAnalyses(resumeId?: string): Promise<AtsAnalysisEntity[]> {
    const filtered = resumeId
      ? this.analyses.filter((a) => a.resumeId === resumeId)
      : this.analyses;
    return filtered.map((a) => structuredClone(a));
  }
}
