import type {
  AiOperation,
  AiProvider,
  AiUsageLogRecord,
  AiUsageStatus,
} from "@curriculum-craft/shared";

export interface AiCacheEntry {
  cacheKey: string;
  operation: AiOperation;
  model: string;
  promptVersion: string;
  responseJson: Record<string, unknown>;
  hitsCount: number;
  createdAt: Date;
  lastHitAt: Date | null;
}

export interface NewAiUsageLogInput {
  operation: AiOperation;
  provider: AiProvider;
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  cacheHit: boolean;
  status: AiUsageStatus;
  errorMessage?: string | null;
}

export interface NewAtsAnalysisInput {
  resumeId: string;
  jobId?: string | null;
  deterministicScore: number;
  aiMatchScore?: number | null;
  reportJson: Record<string, unknown>;
  inputHash: string;
}

export interface AtsAnalysisEntity extends NewAtsAnalysisInput {
  id: string;
  createdAt: Date;
}

export interface UsageAggregateMetrics {
  todayTokensUsed: number;
  todayCallsCount: number;
  todayCacheHitsCount: number;
  monthCostUsd: number;
  monthTotalCalls: number;
  monthCacheHitsCount: number;
  monthBudgetBlockedCount: number;
  byOperation: Array<{
    operation: string;
    calls: number;
    cacheHits: number;
    totalTokens: number;
    totalCostUsd: number;
  }>;
  recentLogs: AiUsageLogRecord[];
}

export interface AiFinopsRepository {
  findCache(cacheKey: string): Promise<AiCacheEntry | null>;
  saveCache(entry: {
    cacheKey: string;
    operation: AiOperation;
    model: string;
    promptVersion: string;
    responseJson: Record<string, unknown>;
  }): Promise<void>;
  recordCacheHit(cacheKey: string): Promise<void>;
  clearCache(): Promise<number>;
  appendUsageLog(input: NewAiUsageLogInput): Promise<AiUsageLogRecord>;
  getUsageAggregate(
    dayStart: Date,
    monthStart: Date,
    recentLimit?: number,
  ): Promise<UsageAggregateMetrics>;
  saveAtsAnalysis(input: NewAtsAnalysisInput): Promise<AtsAnalysisEntity>;
  listAtsAnalyses(resumeId?: string): Promise<AtsAnalysisEntity[]>;
}
