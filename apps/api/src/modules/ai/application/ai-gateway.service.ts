import {
  aiJobMatchReportSchema,
  aiResumeImportDraftSchema,
  aiTailorReportSchema,
  jobStructuredRequirementsSchema,
  type AiCostEstimate,
  type AiCostEstimateInput,
  type AiExecutionMeta,
  type AiExtractJobInput,
  type AiImportResumeInput,
  type AiJobMatchReport,
  type AiMatchJobInput,
  type AiModelTier,
  type AiOperation,
  type AiResumeImportDraft,
  type AiTailorReport,
  type AiTailorResumeInput,
  type AiUsageLedger,
  type ApplyTailorDiffsInput,
  type JobStructuredRequirements,
  type ResumeRecord,
} from "@curriculum-craft/shared";
import type { z } from "zod";
import { AppError, NotFoundError } from "../../../shared/errors.js";
import { auditResumeDeterministically } from "../../ats/domain/ats-auditor.js";
import type { PdfInspectorPort } from "../../documents/ports/pdf-inspector.port.js";
import type { JobRepository } from "../../jobs/ports/job.repository.js";
import type { ResumeService } from "../../resumes/application/resume.service.js";
import type { SettingsService } from "../../settings/application/settings.service.js";
import {
  applyApprovedDiffsToResume,
  validateMatchReportGrounding,
  validateTailorReportGrounding,
} from "../domain/anti-hallucination.js";
import {
  computeAiCacheKey,
  estimateCostUsd,
  estimateTokenCount,
  normalizeGeminiModelName,
} from "../domain/pricing-and-tokens.js";
import type { AiFinopsRepository } from "../ports/ai-finops.repository.js";
import type {
  ConcreteAiProvider,
  LLMConnectionTestResult,
  LLMProviderPort,
} from "../ports/llm-provider.port.js";
import { buildExtractJobPrompt } from "../prompts/extract-job.v1.js";
import { buildImportResumePrompt } from "../prompts/import-resume.v1.js";
import { buildMatchJobPrompt } from "../prompts/match-job.v1.js";
import { PROMPT_REGISTRY } from "../prompts/registry.js";
import { buildTailorResumePrompt } from "../prompts/tailor-resume.v1.js";

function startOfUtcDay(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function startOfUtcMonth(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export class AiGatewayService {
  private readonly providerMap: Map<ConcreteAiProvider, LLMProviderPort>;

  constructor(
    private readonly settingsService: SettingsService,
    private readonly finopsRepository: AiFinopsRepository,
    providers: LLMProviderPort[],
    private readonly resumeService: ResumeService,
    private readonly jobRepository: JobRepository,
    private readonly pdfInspector: PdfInspectorPort,
  ) {
    this.providerMap = new Map(providers.map((p) => [p.name, p]));
  }

  private resolveModel(
    provider: ConcreteAiProvider,
    settings: { ecoModel: string; strongModel: string },
    tier: AiModelTier,
  ): string {
    const raw = tier === "strong" ? settings.strongModel : settings.ecoModel;
    return provider === "gemini" ? normalizeGeminiModelName(raw) : raw;
  }

  private async resolveActiveProviderAndSettings(tier: AiModelTier): Promise<{
    settings: Awaited<ReturnType<SettingsService["get"]>>["settings"];
    provider: LLMProviderPort;
    model: string;
  }> {
    const { settings } = await this.settingsService.get();

    if (settings.defaultAiProvider === "none") {
      throw new AppError(
        "AI_DISABLED",
        "IA está desativada (Modo 0 tokens). Configure Gemini, OpenAI ou Ollama local em Configurações para usar recursos generativos — as ferramentas determinísticas de ATS e vagas continuam 100% disponíveis.",
        503,
      );
    }

    const provider = this.providerMap.get(settings.defaultAiProvider);
    if (!provider || !provider.isConfigured()) {
      throw new AppError(
        "AI_PROVIDER_NOT_CONFIGURED",
        `O provedor '${settings.defaultAiProvider}' não está configurado no ambiente (.env). Adicione a chave correspondente ou selecione Ollama local.`,
        503,
      );
    }

    const model = this.resolveModel(provider.name, settings, tier);
    return { settings, provider, model };
  }

  private async executeGoverned<TSchema extends z.ZodType>(params: {
    operation: Exclude<AiOperation, "connection_test">;
    tier?: AiModelTier;
    bypassCache?: boolean;
    systemInstruction: string;
    prompt: string;
    cachePayload: unknown;
    schema: TSchema;
    postValidate?: (data: z.infer<TSchema>) => z.infer<TSchema>;
  }): Promise<{ data: z.infer<TSchema>; meta: AiExecutionMeta }> {
    const spec = PROMPT_REGISTRY[params.operation];
    const tier = params.tier ?? spec.defaultTier;
    const { settings, provider, model } = await this.resolveActiveProviderAndSettings(tier);

    const cacheKey = computeAiCacheKey({
      operation: params.operation,
      provider: provider.name,
      model,
      promptVersion: spec.version,
      payload: params.cachePayload,
    });

    const dayStart = startOfUtcDay();
    const monthStart = startOfUtcMonth();

    // 1. Cache lookup (zero token cost!)
    if (settings.cacheEnabled && !params.bypassCache) {
      const cached = await this.finopsRepository.findCache(cacheKey);
      if (cached) {
        const parsedCached = params.schema.safeParse(cached.responseJson);
        if (parsedCached.success) {
          await this.finopsRepository.recordCacheHit(cacheKey);
          await this.finopsRepository.appendUsageLog({
            operation: params.operation,
            provider: provider.name,
            model,
            promptVersion: spec.version,
            inputTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
            latencyMs: 1,
            cacheHit: true,
            status: "cache_hit",
          });
          const agg = await this.finopsRepository.getUsageAggregate(dayStart, monthStart, 5);
          return {
            data: parsedCached.data,
            meta: {
              operation: params.operation,
              provider: provider.name,
              model,
              tier,
              promptVersion: spec.version,
              cacheHit: true,
              cacheKey,
              inputTokens: 0,
              outputTokens: 0,
              estimatedCostUsd: 0,
              latencyMs: 1,
              dailyTokensUsed: agg.todayTokensUsed,
              dailyTokenLimit: settings.dailyTokenLimit,
              monthlyCostUsd: agg.monthCostUsd,
              monthlyBudgetUsd: settings.monthlyBudgetUsd,
            },
          };
        }
      }
    }

    // 2. BudgetGuard (hard cap at 100% of daily tokens or monthly USD)
    const beforeUsage = await this.finopsRepository.getUsageAggregate(dayStart, monthStart, 5);
    const dailyExceeded =
      settings.dailyTokenLimit > 0 && beforeUsage.todayTokensUsed >= settings.dailyTokenLimit;
    const monthlyExceeded =
      provider.name !== "ollama" &&
      settings.monthlyBudgetUsd > 0 &&
      beforeUsage.monthCostUsd >= settings.monthlyBudgetUsd;

    if (dailyExceeded || monthlyExceeded) {
      const reason = dailyExceeded
        ? `Limite diário de tokens atingido (${beforeUsage.todayTokensUsed}/${settings.dailyTokenLimit}).`
        : `Orçamento mensal de IA atingido (USD ${beforeUsage.monthCostUsd.toFixed(4)} / USD ${settings.monthlyBudgetUsd.toFixed(2)}).`;

      await this.finopsRepository.appendUsageLog({
        operation: params.operation,
        provider: provider.name,
        model,
        promptVersion: spec.version,
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        latencyMs: 0,
        cacheHit: false,
        status: "budget_blocked",
        errorMessage: reason,
      });

      throw new AppError(
        "AI_BUDGET_EXCEEDED",
        `${reason} Ajuste os limites em Configurações ou use Ollama local / ferramentas determinísticas (0 tokens).`,
        429,
        {
          dailyTokensUsed: beforeUsage.todayTokensUsed,
          dailyTokenLimit: settings.dailyTokenLimit,
          monthlyCostUsd: beforeUsage.monthCostUsd,
          monthlyBudgetUsd: settings.monthlyBudgetUsd,
        },
      );
    }

    // 3. Call provider + validate output + anti-hallucination guardrail
    let result: Awaited<ReturnType<LLMProviderPort["generateStructured"]>>;
    let validatedData: z.infer<TSchema>;
    try {
      result = await provider.generateStructured({
        model,
        systemInstruction: params.systemInstruction,
        prompt: params.prompt,
        schema: params.schema,
        schemaName: params.operation,
        maxOutputTokens: spec.maxOutputTokens,
        temperature: 0.2,
      });
      validatedData = params.postValidate
        ? params.postValidate(result.data as z.infer<TSchema>)
        : (result.data as z.infer<TSchema>);
    } catch (err) {
      await this.finopsRepository.appendUsageLog({
        operation: params.operation,
        provider: provider.name,
        model,
        promptVersion: spec.version,
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        latencyMs: 0,
        cacheHit: false,
        status: "error",
        errorMessage: err instanceof Error ? err.message : "Erro ao executar IA",
      });
      throw err;
    }

    const costUsd = estimateCostUsd(
      provider.name,
      result.model,
      result.inputTokens,
      result.outputTokens,
    );

    // 4. Persist cache + usage ledger
    if (settings.cacheEnabled) {
      await this.finopsRepository.saveCache({
        cacheKey,
        operation: params.operation,
        model: result.model,
        promptVersion: spec.version,
        responseJson: validatedData as Record<string, unknown>,
      });
    }

    await this.finopsRepository.appendUsageLog({
      operation: params.operation,
      provider: provider.name,
      model: result.model,
      promptVersion: spec.version,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      estimatedCostUsd: costUsd,
      latencyMs: result.latencyMs,
      cacheHit: false,
      status: "ok",
    });

    const afterUsage = await this.finopsRepository.getUsageAggregate(dayStart, monthStart, 5);

    return {
      data: validatedData,
      meta: {
        operation: params.operation,
        provider: provider.name,
        model: result.model,
        tier,
        promptVersion: spec.version,
        cacheHit: false,
        cacheKey,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        estimatedCostUsd: costUsd,
        latencyMs: result.latencyMs,
        dailyTokensUsed: afterUsage.todayTokensUsed,
        dailyTokenLimit: settings.dailyTokenLimit,
        monthlyCostUsd: afterUsage.monthCostUsd,
        monthlyBudgetUsd: settings.monthlyBudgetUsd,
      },
    };
  }

  async testConnection(): Promise<LLMConnectionTestResult> {
    const { provider, model } = await this.resolveActiveProviderAndSettings("eco");
    const result = await provider.testConnection(model);
    await this.finopsRepository.appendUsageLog({
      operation: "connection_test",
      provider: provider.name,
      model: result.model,
      promptVersion: "ping@v1",
      inputTokens: 12,
      outputTokens: 8,
      estimatedCostUsd: estimateCostUsd(provider.name, result.model, 12, 8),
      latencyMs: result.latencyMs,
      cacheHit: false,
      status: result.ok ? "ok" : "error",
    });
    return result;
  }

  async getUsageLedger(): Promise<AiUsageLedger> {
    const { settings } = await this.settingsService.get();
    const agg = await this.finopsRepository.getUsageAggregate(
      startOfUtcDay(),
      startOfUtcMonth(),
      25,
    );

    const todayPercent =
      settings.dailyTokenLimit > 0
        ? Number(((agg.todayTokensUsed / settings.dailyTokenLimit) * 100).toFixed(1))
        : 0;
    const monthPercent =
      settings.monthlyBudgetUsd > 0
        ? Number(((agg.monthCostUsd / settings.monthlyBudgetUsd) * 100).toFixed(1))
        : 0;
    const cacheHitRate =
      agg.monthTotalCalls > 0
        ? Number(((agg.monthCacheHitsCount / agg.monthTotalCalls) * 100).toFixed(1))
        : 0;

    return {
      provider: settings.defaultAiProvider,
      cacheEnabled: settings.cacheEnabled,
      today: {
        tokensUsed: agg.todayTokensUsed,
        tokenLimit: settings.dailyTokenLimit,
        percentUsed: todayPercent,
        callsCount: agg.todayCallsCount,
        cacheHitsCount: agg.todayCacheHitsCount,
      },
      month: {
        costUsd: agg.monthCostUsd,
        budgetUsd: settings.monthlyBudgetUsd,
        percentUsed: monthPercent,
        totalCalls: agg.monthTotalCalls,
        cacheHitsCount: agg.monthCacheHitsCount,
        cacheHitRatePercent: cacheHitRate,
        budgetBlockedCount: agg.monthBudgetBlockedCount,
      },
      byOperation: agg.byOperation,
      recentLogs: agg.recentLogs,
    };
  }

  async clearCache(): Promise<{ clearedEntries: number }> {
    const clearedEntries = await this.finopsRepository.clearCache();
    return { clearedEntries };
  }

  async estimateCost(input: AiCostEstimateInput): Promise<AiCostEstimate> {
    const { settings } = await this.settingsService.get();
    const spec = PROMPT_REGISTRY[input.operation];
    const tier = input.tier ?? spec.defaultTier;

    const providerName = settings.defaultAiProvider;
    const provider = providerName === "none" ? undefined : this.providerMap.get(providerName);
    const providerConfigured = Boolean(provider && provider.isConfigured());
    const model =
      providerName === "none" ? settings.ecoModel : this.resolveModel(providerName, settings, tier);

    let estimatedInputText = input.inputText ?? input.jobDescription ?? "";
    if (input.resumeId) {
      const resume = await this.resumeService.getById(input.resumeId);
      estimatedInputText += `\n${JSON.stringify(resume.content)}`;
    }
    if (input.jobId) {
      const job = await this.jobRepository.findById(input.jobId);
      if (job) {
        estimatedInputText += `\n${job.title}\n${job.rawDescription}`;
      }
    }

    const estimatedInputTokens = estimateTokenCount(estimatedInputText) + 180;
    const estimatedOutputTokens = Math.round(spec.maxOutputTokens * 0.6);
    const estimatedCostUsdValue = estimateCostUsd(
      providerName,
      model,
      estimatedInputTokens,
      estimatedOutputTokens,
    );

    const agg = await this.finopsRepository.getUsageAggregate(
      startOfUtcDay(),
      startOfUtcMonth(),
      1,
    );
    const dailyExceeded =
      settings.dailyTokenLimit > 0 && agg.todayTokensUsed >= settings.dailyTokenLimit;
    const monthlyExceeded =
      providerName !== "ollama" &&
      providerName !== "none" &&
      settings.monthlyBudgetUsd > 0 &&
      agg.monthCostUsd >= settings.monthlyBudgetUsd;

    let budgetWarning: string | null = null;
    if (providerName === "none") {
      budgetWarning = "IA desativada (Modo 0 tokens). Configure um provedor para executar.";
    } else if (!providerConfigured) {
      budgetWarning = `Provedor '${providerName}' sem credenciais configuradas no .env.`;
    } else if (dailyExceeded) {
      budgetWarning = `Limite diário atingido (${agg.todayTokensUsed}/${settings.dailyTokenLimit} tokens).`;
    } else if (monthlyExceeded) {
      budgetWarning = `Orçamento mensal atingido (USD ${agg.monthCostUsd.toFixed(4)} / USD ${settings.monthlyBudgetUsd.toFixed(2)}).`;
    } else if (
      settings.dailyTokenLimit > 0 &&
      agg.todayTokensUsed + estimatedInputTokens + estimatedOutputTokens >=
        settings.dailyTokenLimit * 0.8
    ) {
      budgetWarning = "Atenção: consumo diário acima de 80% do limite configurado.";
    }

    return {
      operation: input.operation,
      provider: providerName,
      providerConfigured,
      model,
      tier,
      promptVersion: spec.version,
      estimatedInputTokens,
      estimatedOutputTokens,
      estimatedCostUsd: estimatedCostUsdValue,
      cacheLikelyHit: false,
      budgetExceeded: dailyExceeded || monthlyExceeded,
      budgetWarning,
    };
  }

  async extractJobRequirements(
    input: AiExtractJobInput,
  ): Promise<{ requirements: JobStructuredRequirements; meta: AiExecutionMeta }> {
    let rawText = input.rawText ?? "";
    let title = input.title;
    let company = input.company;

    if (input.jobId) {
      const job = await this.jobRepository.findById(input.jobId);
      if (!job) {
        throw new NotFoundError(`Job ${input.jobId} not found`);
      }
      rawText = rawText || job.rawDescription;
      title = title ?? job.title;
      company = company ?? job.company;
    }

    const { systemInstruction, prompt } = buildExtractJobPrompt({ rawText, title, company });
    const { data, meta } = await this.executeGoverned({
      operation: "extract_job",
      tier: input.tier,
      bypassCache: input.bypassCache,
      systemInstruction,
      prompt,
      cachePayload: { title: title ?? "", company: company ?? "", prompt },
      schema: jobStructuredRequirementsSchema,
    });

    return { requirements: data, meta };
  }

  async importResumeDraft(
    input: AiImportResumeInput,
  ): Promise<{ draft: AiResumeImportDraft; extractedChars: number; meta: AiExecutionMeta }> {
    let sourceText = input.rawText ?? "";

    if (!sourceText && input.pdfBase64) {
      const cleanedB64 = input.pdfBase64.replace(/^data:application\/pdf;base64,/i, "").trim();
      const buffer = Buffer.from(cleanedB64, "base64");
      if (buffer.length < 16) {
        throw new AppError("INVALID_PDF", "Arquivo PDF inválido ou vazio.", 400);
      }
      const inspection = await this.pdfInspector.inspect(buffer);
      sourceText = inspection.plainText;
      if (sourceText.trim().length < 30) {
        throw new AppError(
          "UNREADABLE_PDF",
          "Não foi possível extrair texto legível deste PDF (pode ser um PDF escaneado como imagem).",
          422,
        );
      }
    }

    const { systemInstruction, prompt } = buildImportResumePrompt({
      rawText: sourceText,
      preferredLanguage: input.language,
    });

    const { data, meta } = await this.executeGoverned({
      operation: "import_resume",
      tier: input.tier,
      bypassCache: input.bypassCache,
      systemInstruction,
      prompt,
      cachePayload: { language: input.language ?? "auto", prompt },
      schema: aiResumeImportDraftSchema,
    });

    return {
      draft: data,
      extractedChars: sourceText.length,
      meta,
    };
  }

  private async resolveJobText(
    jobId?: string,
    jobDescription?: string,
  ): Promise<{ jobId: string | null; text: string }> {
    if (jobId) {
      const job = await this.jobRepository.findById(jobId);
      if (!job) {
        throw new NotFoundError(`Job ${jobId} not found`);
      }
      return {
        jobId: job.id,
        text: `${job.title} @ ${job.company}\n${job.rawDescription}`,
      };
    }
    return { jobId: null, text: jobDescription ?? "" };
  }

  async analyzeJobMatch(
    input: AiMatchJobInput,
  ): Promise<{ report: AiJobMatchReport; deterministicScore: number; meta: AiExecutionMeta }> {
    const resume = await this.resumeService.getById(input.resumeId);
    const jobInfo = await this.resolveJobText(input.jobId, input.jobDescription);
    const deterministic = auditResumeDeterministically({
      language: resume.language,
      content: resume.content,
    });

    const { systemInstruction, prompt } = buildMatchJobPrompt({
      resumeContent: resume.content,
      language: resume.language,
      jobDescription: jobInfo.text,
    });

    const { data, meta } = await this.executeGoverned({
      operation: "match_job",
      tier: input.tier,
      bypassCache: input.bypassCache,
      systemInstruction,
      prompt,
      cachePayload: {
        resumeId: resume.id,
        resumeUpdatedAt: resume.updatedAt,
        jobText: jobInfo.text,
        language: resume.language,
      },
      schema: aiJobMatchReportSchema,
      postValidate: (report) => validateMatchReportGrounding(report, resume.content),
    });

    await this.finopsRepository.saveAtsAnalysis({
      resumeId: resume.id,
      jobId: jobInfo.jobId,
      deterministicScore: deterministic.score,
      aiMatchScore: data.overallMatchScore,
      reportJson: data as unknown as Record<string, unknown>,
      inputHash: meta.cacheKey,
    });

    return {
      report: data,
      deterministicScore: deterministic.score,
      meta,
    };
  }

  async tailorResumeForJob(
    input: AiTailorResumeInput,
  ): Promise<{ report: AiTailorReport; deterministicScore: number; meta: AiExecutionMeta }> {
    const resume = await this.resumeService.getById(input.resumeId);
    const jobInfo = await this.resolveJobText(input.jobId, input.jobDescription);
    const deterministic = auditResumeDeterministically({
      language: resume.language,
      content: resume.content,
    });

    const { systemInstruction, prompt } = buildTailorResumePrompt({
      resumeContent: resume.content,
      language: resume.language,
      jobDescription: jobInfo.text,
      focusInstructions: input.focusInstructions,
    });

    const { data, meta } = await this.executeGoverned({
      operation: "tailor_resume",
      tier: input.tier,
      bypassCache: input.bypassCache,
      systemInstruction,
      prompt,
      cachePayload: {
        resumeId: resume.id,
        resumeUpdatedAt: resume.updatedAt,
        jobText: jobInfo.text,
        focus: input.focusInstructions ?? "",
        language: resume.language,
      },
      schema: aiTailorReportSchema,
      postValidate: (report) => validateTailorReportGrounding(report, resume.content),
    });

    await this.finopsRepository.saveAtsAnalysis({
      resumeId: resume.id,
      jobId: jobInfo.jobId,
      deterministicScore: deterministic.score,
      aiMatchScore: data.overallMatchScore,
      reportJson: data as unknown as Record<string, unknown>,
      inputHash: meta.cacheKey,
    });

    return {
      report: data,
      deterministicScore: deterministic.score,
      meta,
    };
  }

  async applyTailoredDiffs(input: ApplyTailorDiffsInput): Promise<{
    resume: ResumeRecord;
    appliedCount: number;
    skippedDiffIds: string[];
  }> {
    const source = await this.resumeService.getById(input.resumeId);
    const outcome = applyApprovedDiffsToResume(source.content, input.approvedDiffs);

    const created = await this.resumeService.create({
      title: input.newTitle,
      language: source.language,
      targetRole: input.targetRole ?? source.targetRole ?? undefined,
      templateId: source.templateId,
      parentResumeId: source.id,
      content: outcome.content,
      customLatex: null,
    });

    return {
      resume: created,
      appliedCount: outcome.appliedCount,
      skippedDiffIds: outcome.skippedDiffIds,
    };
  }
}
