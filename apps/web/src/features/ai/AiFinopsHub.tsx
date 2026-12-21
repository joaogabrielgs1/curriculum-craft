import type {
  AiCostEstimate,
  AiExecutionMeta,
  AiJobMatchReport,
  AiModelTier,
  AiResumeImportDraft,
  AiTailorReport,
  JobStructuredRequirements,
  ResumeDiffItem,
} from "@curriculum-craft/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Coins,
  Cpu,
  FileUp,
  GitCompareArrows,
  SearchCheck,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import {
  analyzeJobMatchWithAi,
  ApiRequestError,
  applyTailorDiffs,
  clearAiCache,
  createResume,
  estimateAiCost,
  extractJobWithAi,
  fetchAiLedger,
  fetchSettings,
  importResumeWithAi,
  listResumes,
  listSavedJobs,
  tailorResumeWithAi,
} from "../../lib/api";

type HubTab = "tailor" | "extract" | "import" | "ledger";

function MetaBadge({ meta }: { meta: AiExecutionMeta }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2">
      <span
        className={`px-2 py-0.5 rounded-full font-medium ${
          meta.cacheHit
            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
            : "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
        }`}
      >
        {meta.cacheHit ? "Cache Hit · USD 0.00" : `${meta.provider} · ${meta.model} (${meta.tier})`}
      </span>
      <span className="text-slate-400">
        Tokens: <strong className="text-slate-200">{meta.inputTokens}</strong> in /{" "}
        <strong className="text-slate-200">{meta.outputTokens}</strong> out
      </span>
      <span className="text-slate-400">
        Custo est.: <strong className="text-slate-200">${meta.estimatedCostUsd.toFixed(5)}</strong>
      </span>
      <span className="text-slate-500">{meta.promptVersion}</span>
      <span className="text-slate-500">{meta.latencyMs}ms</span>
    </div>
  );
}

export function AiFinopsHub({
  onGoToSettings,
  onGoToResumes,
}: {
  onGoToSettings: () => void;
  onGoToResumes: () => void;
}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<HubTab>("tailor");

  const settingsQuery = useQuery({ queryKey: ["settings"], queryFn: fetchSettings });
  const resumesQuery = useQuery({ queryKey: ["resumes"], queryFn: listResumes });
  const jobsQuery = useQuery({ queryKey: ["saved-jobs"], queryFn: listSavedJobs });
  const ledgerQuery = useQuery({ queryKey: ["ai-ledger"], queryFn: fetchAiLedger });

  // --- Tab 1: Match & Tailoring State ---
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [customJobDesc, setCustomJobDesc] = useState("");
  const [focusInstructions, setFocusInstructions] = useState("");
  const [tier, setTier] = useState<AiModelTier>("eco");
  const [estimate, setEstimate] = useState<AiCostEstimate | null>(null);
  const [matchResult, setMatchResult] = useState<{
    report: AiJobMatchReport;
    deterministicScore: number;
    meta: AiExecutionMeta;
  } | null>(null);
  const [tailorResult, setTailorResult] = useState<{
    report: AiTailorReport;
    deterministicScore: number;
    meta: AiExecutionMeta;
  } | null>(null);
  const [approvedIds, setApprovedIds] = useState<Record<string, boolean>>({});
  const [editedAfterById, setEditedAfterById] = useState<Record<string, string>>({});
  const [derivedTitle, setDerivedTitle] = useState("");

  // --- Tab 2: Extract Job State ---
  const [extractRawText, setExtractRawText] = useState("");
  const [extractResult, setExtractResult] = useState<{
    requirements: JobStructuredRequirements;
    meta: AiExecutionMeta;
  } | null>(null);

  // --- Tab 3: Import Resume State ---
  const [importRawText, setImportRawText] = useState("");
  const [importPdfBase64, setImportPdfBase64] = useState<string | null>(null);
  const [importPdfName, setImportPdfName] = useState<string | null>(null);
  const [importDraft, setImportDraft] = useState<{
    draft: AiResumeImportDraft;
    meta: AiExecutionMeta;
  } | null>(null);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewFullName, setReviewFullName] = useState("");
  const [reviewEmail, setReviewEmail] = useState("");
  const [reviewSummary, setReviewSummary] = useState("");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const settings = settingsQuery.data?.settings;
  const activeProviderStatus = settingsQuery.data?.providers.find(
    (p) => p.provider === settings?.defaultAiProvider,
  );
  const aiUnavailable =
    !settings || settings.defaultAiProvider === "none" || !activeProviderStatus?.configured;

  const resumes = resumesQuery.data?.resumes ?? [];
  const savedJobs = jobsQuery.data?.jobs ?? [];
  const effectiveResumeId = selectedResumeId || resumes[0]?.id || "";

  function handleError(err: unknown) {
    setSuccessMsg(null);
    if (err instanceof ApiRequestError) {
      setErrorMsg(`${err.code} (HTTP ${err.status}): ${err.message}`);
    } else if (err instanceof Error) {
      setErrorMsg(err.message);
    } else {
      setErrorMsg("Erro inesperado na chamada de IA.");
    }
  }

  const estimateMutation = useMutation({
    mutationFn: estimateAiCost,
    onSuccess: (res) => {
      setErrorMsg(null);
      setEstimate(res.estimate);
    },
    onError: handleError,
  });

  const matchMutation = useMutation({
    mutationFn: analyzeJobMatchWithAi,
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(null);
      setMatchResult(res);
      setTailorResult(null);
      void queryClient.invalidateQueries({ queryKey: ["ai-ledger"] });
    },
    onError: handleError,
  });

  const tailorMutation = useMutation({
    mutationFn: tailorResumeWithAi,
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(null);
      setTailorResult(res);
      setMatchResult(null);
      const nextApproved: Record<string, boolean> = {};
      const nextEdited: Record<string, string> = {};
      for (const d of res.report.suggestedDiffs) {
        nextApproved[d.id] = true;
        nextEdited[d.id] = d.after;
      }
      setApprovedIds(nextApproved);
      setEditedAfterById(nextEdited);
      const sourceResume = resumes.find((r) => r.id === effectiveResumeId);
      setDerivedTitle(`${sourceResume?.title ?? "Currículo"} (Tailored ATS)`);
      void queryClient.invalidateQueries({ queryKey: ["ai-ledger"] });
    },
    onError: handleError,
  });

  const applyDiffsMutation = useMutation({
    mutationFn: applyTailorDiffs,
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(
        `Nova versão derivada '${res.resume.title}' criada com ${res.appliedCount} ajuste(s) aprovado(s). O currículo original permanece intacto!`,
      );
      void queryClient.invalidateQueries({ queryKey: ["resumes"] });
    },
    onError: handleError,
  });

  const extractMutation = useMutation({
    mutationFn: extractJobWithAi,
    onSuccess: (res) => {
      setErrorMsg(null);
      setExtractResult(res);
      void queryClient.invalidateQueries({ queryKey: ["ai-ledger"] });
    },
    onError: handleError,
  });

  const importMutation = useMutation({
    mutationFn: importResumeWithAi,
    onSuccess: (res) => {
      setErrorMsg(null);
      setImportDraft({ draft: res.draft, meta: res.meta });
      setReviewTitle(res.draft.titleSuggestion);
      setReviewFullName(res.draft.content.contact.fullName);
      setReviewEmail(res.draft.content.contact.email);
      setReviewSummary(res.draft.content.summary ?? "");
      void queryClient.invalidateQueries({ queryKey: ["ai-ledger"] });
    },
    onError: handleError,
  });

  const confirmImportMutation = useMutation({
    mutationFn: createResume,
    onSuccess: (created) => {
      setErrorMsg(null);
      setSuccessMsg(`Currículo '${created.title}' salvo após revisão humana!`);
      setImportDraft(null);
      void queryClient.invalidateQueries({ queryKey: ["resumes"] });
    },
    onError: handleError,
  });

  const clearCacheMutation = useMutation({
    mutationFn: clearAiCache,
    onSuccess: (res) => {
      setSuccessMsg(`Cache de IA limpo (${res.clearedEntries} entrada(s) removida(s)).`);
      void queryClient.invalidateQueries({ queryKey: ["ai-ledger"] });
    },
    onError: handleError,
  });

  function handlePdfFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportPdfName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      setImportPdfBase64(result);
    };
    reader.readAsDataURL(file);
  }

  function handleApplyApprovedDiffs() {
    if (!tailorResult || !effectiveResumeId) return;
    const approvedDiffs: ResumeDiffItem[] = tailorResult.report.suggestedDiffs
      .filter((d) => approvedIds[d.id])
      .map((d) => ({
        ...d,
        after: (editedAfterById[d.id] ?? d.after).trim(),
      }));

    if (approvedDiffs.length === 0) {
      setErrorMsg("Selecione pelo menos um diff aprovado antes de criar a versão derivada.");
      return;
    }

    applyDiffsMutation.mutate({
      resumeId: effectiveResumeId,
      newTitle: derivedTitle.trim() || "Currículo Adaptado ATS",
      approvedDiffs,
    });
  }

  const activeReport = tailorResult?.report ?? matchResult?.report ?? null;
  const activeMeta = tailorResult?.meta ?? matchResult?.meta ?? null;
  const ledger = ledgerQuery.data?.ledger;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
            Milestone M5 · Cost-Aware AI Gateway & Anti-Alucinação
          </span>
          <h2 className="mt-2.5 text-2xl font-semibold tracking-tight">IA & FinOps</h2>
          <p className="mt-1 text-sm text-slate-400">
            Execução 100% sob demanda com prévia de custo, cache SHA-256, matriz 3 estados, diffs
            auditáveis e Usage Ledger.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToSettings}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
        >
          <Cpu className="h-4 w-4 text-indigo-300" />
          Configurar Provedor / Budget
        </button>
      </header>

      {aiUnavailable && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-amber-300" />
            <div>
              <p className="font-medium">IA em modo econômico 0 tokens (degradação graciosa)</p>
              <p className="text-xs text-amber-200/80 mt-0.5">
                {settings?.defaultAiProvider === "none"
                  ? "Nenhum provedor de IA está ativado. Todas as ferramentas determinísticas (Currículos, LaTeX, Auditoria ATS e Vagas) funcionam normalmente."
                  : `O provedor '${settings?.defaultAiProvider}' não tem chave detectada no .env. Configure sua chave ou mude para Ollama local.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToSettings}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40"
          >
            Abrir Configurações
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3" role="tablist">
        {(
          [
            { id: "tailor", label: "Match 3 Estados & Tailoring", icon: GitCompareArrows },
            { id: "extract", label: "Extrair Requisitos de Vaga", icon: SearchCheck },
            { id: "import", label: "Importar Currículo (PDF/Texto)", icon: FileUp },
            { id: "ledger", label: "AI Usage Ledger & Cache", icon: BarChart3 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id);
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm transition ${
                active
                  ? "bg-indigo-500/20 text-indigo-200 border border-indigo-500/40 font-medium"
                  : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div aria-live="polite" className="space-y-2">
        {errorMsg && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center justify-between gap-3">
            <span>{successMsg}</span>
            <button
              type="button"
              onClick={onGoToResumes}
              className="text-xs underline text-emerald-100 shrink-0"
            >
              Ver em Currículos
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: MATCH & TAILORING */}
      {tab === "tailor" && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="ai-resume"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Currículo base
                </label>
                <select
                  id="ai-resume"
                  value={effectiveResumeId}
                  onChange={(e) => setSelectedResumeId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                >
                  {resumes.length === 0 && <option value="">Nenhum currículo salvo</option>}
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.language})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ai-job" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Vaga salva (opcional)
                </label>
                <select
                  id="ai-job"
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                >
                  <option value="">Usar texto colado abaixo</option>
                  {savedJobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} — {j.company}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ai-tier"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Model Tiering
                </label>
                <select
                  id="ai-tier"
                  value={tier}
                  onChange={(e) => setTier(e.target.value as AiModelTier)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                >
                  <option value="eco">Eco ({settings?.ecoModel ?? "eco"}) — Menor custo</option>
                  <option value="strong">
                    Strong ({settings?.strongModel ?? "strong"}) — Maior qualidade
                  </option>
                </select>
              </div>
            </div>

            {!selectedJobId && (
              <div>
                <label htmlFor="ai-jd" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Descrição da vaga alvo
                </label>
                <textarea
                  id="ai-jd"
                  rows={5}
                  value={customJobDesc}
                  onChange={(e) => setCustomJobDesc(e.target.value)}
                  placeholder="Cole aqui a descrição completa da vaga (requisitos, stack, responsabilidades)..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="ai-focus" className="block text-xs font-medium text-slate-300 mb-1.5">
                Foco opcional para Tailoring (ex.: destacar APIs Node.js e PostgreSQL)
              </label>
              <input
                id="ai-focus"
                type="text"
                value={focusInstructions}
                onChange={(e) => setFocusInstructions(e.target.value)}
                placeholder="Opcional: instruções curtas mantendo 100% veracidade"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={
                  !effectiveResumeId || (!selectedJobId && customJobDesc.trim().length < 20)
                }
                onClick={() =>
                  estimateMutation.mutate({
                    operation: "tailor_resume",
                    tier,
                    resumeId: effectiveResumeId,
                    ...(selectedJobId
                      ? { jobId: selectedJobId }
                      : { jobDescription: customJobDesc }),
                  })
                }
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-50"
              >
                <Coins className="h-4 w-4 text-amber-300" />
                Estimar Custo (0 tokens)
              </button>

              <button
                type="button"
                disabled={
                  matchMutation.isPending ||
                  !effectiveResumeId ||
                  (!selectedJobId && customJobDesc.trim().length < 20)
                }
                onClick={() =>
                  matchMutation.mutate({
                    resumeId: effectiveResumeId,
                    tier,
                    ...(selectedJobId
                      ? { jobId: selectedJobId }
                      : { jobDescription: customJobDesc }),
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 border border-indigo-500/40 text-indigo-200 disabled:opacity-50"
              >
                <SearchCheck className="h-4 w-4" />
                {matchMutation.isPending ? "Analisando..." : "Analisar Match (3 Estados)"}
              </button>

              <button
                type="button"
                disabled={
                  tailorMutation.isPending ||
                  !effectiveResumeId ||
                  (!selectedJobId && customJobDesc.trim().length < 20)
                }
                onClick={() =>
                  tailorMutation.mutate({
                    resumeId: effectiveResumeId,
                    tier,
                    focusInstructions: focusInstructions.trim() || undefined,
                    ...(selectedJobId
                      ? { jobId: selectedJobId }
                      : { jobDescription: customJobDesc }),
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {tailorMutation.isPending ? "Gerando Diffs..." : "Gerar Tailoring ATS (Diffs)"}
              </button>
            </div>

            {estimate && (
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300 flex flex-wrap items-center gap-4">
                <span>
                  Prévia ({estimate.model} · {estimate.tier}):{" "}
                  <strong>~{estimate.estimatedInputTokens} in</strong> /{" "}
                  <strong>~{estimate.estimatedOutputTokens} out</strong> tokens
                </span>
                <span>
                  Custo estimado: <strong>USD {estimate.estimatedCostUsd.toFixed(5)}</strong>
                </span>
                {estimate.budgetWarning && (
                  <span className="text-amber-300">{estimate.budgetWarning}</span>
                )}
              </div>
            )}
          </section>

          {/* Match Matrix + Talking Points + Diff Review */}
          {activeReport && activeMeta && (
            <div className="space-y-5">
              <MetaBadge meta={activeMeta} />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4">
                  <p className="text-xs text-indigo-200/80">Compatibilidade IA</p>
                  <p className="mt-1 text-3xl font-bold text-indigo-100">
                    {activeReport.overallMatchScore}/100
                  </p>
                </div>
                <div className="md:col-span-2 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                  <p className="text-xs text-slate-400">Síntese Honesta</p>
                  <p className="mt-1 text-sm text-slate-200 leading-relaxed">
                    {activeReport.summary}
                  </p>
                </div>
              </div>

              {/* 3-State Matrix */}
              <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-3">
                <h3 className="font-medium text-slate-100">
                  Matriz de Requisitos em 3 Estados (Evidências Literais)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-xs text-slate-400">
                        <th className="py-2 pr-3">Requisito</th>
                        <th className="py-2 pr-3">Estado</th>
                        <th className="py-2">Evidência real no currículo / Nota</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {activeReport.requirementsMatrix.map((row, idx) => (
                        <tr key={`${row.requirement}-${idx}`}>
                          <td className="py-2.5 pr-3 font-medium text-slate-200">
                            {row.requirement}
                            <span className="ml-2 text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                              {row.priority === "must_have" ? "Obrigatório" : "Diferencial"}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            {row.status === "matched" ? (
                              <span className="inline-flex items-center gap-1 text-xs text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Atendido
                              </span>
                            ) : row.status === "related" ? (
                              <span className="inline-flex items-center gap-1 text-xs text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full">
                                <AlertTriangle className="h-3.5 w-3.5" /> Relacionado
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-rose-300 bg-rose-500/15 px-2 py-0.5 rounded-full">
                                <XCircle className="h-3.5 w-3.5" /> Gap
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 text-xs text-slate-300 space-y-1">
                            {row.evidenceInResume ? (
                              <p className="italic text-slate-200">“{row.evidenceInResume}”</p>
                            ) : (
                              <p className="text-slate-500">Sem evidência no currículo atual.</p>
                            )}
                            {row.note && <p className="text-slate-400">{row.note}</p>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Skill Gaps & Talking Points */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
                  <h4 className="text-sm font-medium text-slate-100">Skill Gaps Reais (Estudo)</h4>
                  {activeReport.skillGaps.length === 0 ? (
                    <p className="text-xs text-slate-400">Nenhum gap crítico detectado.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {activeReport.skillGaps.map((gap) => (
                        <span
                          key={gap}
                          className="text-xs px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-200"
                        >
                          {gap}
                        </span>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
                  <h4 className="text-sm font-medium text-slate-100">
                    Talking Points para Entrevista
                  </h4>
                  <ul className="list-disc pl-4 text-xs text-slate-300 space-y-1.5">
                    {activeReport.interviewTalkingPoints.map((tp, i) => (
                      <li key={i}>{tp}</li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* Side-by-Side Grounded Diffs */}
              {tailorResult && tailorResult.report.suggestedDiffs.length > 0 && (
                <section className="rounded-xl border border-indigo-500/30 bg-slate-900/70 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-medium text-slate-100">
                        Revisão de Diffs Lado a Lado (Human-in-the-Loop)
                      </h3>
                      <p className="text-xs text-slate-400">
                        Aprove item por item e preencha marcadores <code>[INSERIR MÉTRICA]</code>{" "}
                        com números reais antes de gerar a nova versão derivada.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {tailorResult.report.suggestedDiffs.map((diff) => {
                      const checked = Boolean(approvedIds[diff.id]);
                      return (
                        <div
                          key={diff.id}
                          className={`rounded-xl border p-4 space-y-3 ${
                            checked
                              ? "border-emerald-500/40 bg-slate-950/80"
                              : "border-slate-800 bg-slate-950/40 opacity-70"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-100 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setApprovedIds((prev) => ({
                                    ...prev,
                                    [diff.id]: e.target.checked,
                                  }))
                                }
                              />
                              <span>
                                Seção: <code>{diff.section}</code>
                                {diff.targetItemId ? ` (${diff.targetItemId})` : ""}
                              </span>
                            </label>
                            {diff.requiresUserMetric && (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                Informe sua métrica real
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="rounded-lg border border-rose-500/20 bg-rose-950/20 p-3">
                              <p className="text-[11px] uppercase tracking-wider text-rose-300 mb-1">
                                Antes (Original)
                              </p>
                              <p className="text-xs text-slate-300 whitespace-pre-wrap">
                                {diff.before || "(Novo item)"}
                              </p>
                            </div>
                            <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-3">
                              <p className="text-[11px] uppercase tracking-wider text-emerald-300 mb-1">
                                Depois (Editável antes de aplicar)
                              </p>
                              <textarea
                                rows={3}
                                value={editedAfterById[diff.id] ?? diff.after}
                                onChange={(e) =>
                                  setEditedAfterById((prev) => ({
                                    ...prev,
                                    [diff.id]: e.target.value,
                                  }))
                                }
                                className="w-full rounded border border-slate-700 bg-slate-950/80 p-2 text-xs text-slate-100 focus:border-emerald-400 focus:outline-none"
                              />
                            </div>
                          </div>

                          <p className="text-xs text-slate-400">
                            <strong className="text-slate-300">Justificativa:</strong>{" "}
                            {diff.rationale}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-slate-800">
                    <div className="flex-1 min-w-[240px]">
                      <label
                        htmlFor="derived-title"
                        className="block text-xs font-medium text-slate-300 mb-1"
                      >
                        Título da nova versão derivada
                      </label>
                      <input
                        id="derived-title"
                        type="text"
                        value={derivedTitle}
                        onChange={(e) => setDerivedTitle(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={applyDiffsMutation.isPending}
                      onClick={handleApplyApprovedDiffs}
                      className="px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50"
                    >
                      {applyDiffsMutation.isPending
                        ? "Criando versão..."
                        : "Criar Nova Versão com Diffs Aprovados"}
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EXTRACT JOB */}
      {tab === "extract" && (
        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
          <div>
            <label
              htmlFor="extract-raw"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Texto bruto ou HTML da vaga para estruturar requisitos (usa modelo <code>eco</code>)
            </label>
            <textarea
              id="extract-raw"
              rows={6}
              value={extractRawText}
              onChange={(e) => setExtractRawText(e.target.value)}
              placeholder="Cole o anúncio da vaga aqui..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
            />
          </div>
          <button
            type="button"
            disabled={extractMutation.isPending || extractRawText.trim().length < 20}
            onClick={() => extractMutation.mutate({ rawText: extractRawText, tier: "eco" })}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {extractMutation.isPending ? "Extraindo..." : "Extrair Requisitos Estruturados"}
          </button>

          {extractResult && (
            <div className="space-y-4 pt-3 border-t border-slate-800">
              <MetaBadge meta={extractResult.meta} />
              {extractResult.requirements.summary && (
                <p className="text-sm text-slate-200">{extractResult.requirements.summary}</p>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2">
                  <p className="text-xs font-medium text-emerald-300">Requisitos Obrigatórios</p>
                  <div className="flex flex-wrap gap-1.5">
                    {extractResult.requirements.mustHaveSkills.map((s) => (
                      <span
                        key={s}
                        className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-200"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2">
                  <p className="text-xs font-medium text-indigo-300">Diferenciais</p>
                  <div className="flex flex-wrap gap-1.5">
                    {extractResult.requirements.niceToHaveSkills.map((s) => (
                      <span
                        key={s}
                        className="text-xs px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-200"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              {extractResult.requirements.responsibilities.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-slate-300 mb-1">Responsabilidades</p>
                  <ul className="list-disc pl-4 text-xs text-slate-300 space-y-1">
                    {extractResult.requirements.responsibilities.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: IMPORT RESUME (PDF/TEXT -> HUMAN REVIEW) */}
      {tab === "import" && (
        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="import-pdf"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Upload de PDF existente (texto extraído localmente via <code>unpdf</code> antes da
                IA)
              </label>
              <input
                id="import-pdf"
                type="file"
                accept="application/pdf"
                onChange={handlePdfFileChange}
                className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
              />
              {importPdfName && (
                <p className="mt-1 text-xs text-emerald-300">PDF carregado: {importPdfName}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="import-text"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Ou cole o texto / Markdown do currículo
            </label>
            <textarea
              id="import-text"
              rows={6}
              value={importRawText}
              onChange={(e) => setImportRawText(e.target.value)}
              placeholder="Cole seu currículo em texto simples ou Markdown..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
            />
          </div>

          <button
            type="button"
            disabled={
              importMutation.isPending || (!importPdfBase64 && importRawText.trim().length < 30)
            }
            onClick={() =>
              importMutation.mutate(
                importRawText.trim().length >= 30
                  ? { rawText: importRawText, tier: "eco" }
                  : { pdfBase64: importPdfBase64 ?? undefined, tier: "eco" },
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
          >
            <FileUp className="h-4 w-4" />
            {importMutation.isPending ? "Estruturando rascunho..." : "Gerar Rascunho para Revisão"}
          </button>

          {importDraft && (
            <div className="space-y-4 pt-4 border-t border-slate-800">
              <MetaBadge meta={importDraft.meta} />
              <div className="rounded-xl border border-emerald-500/30 bg-slate-950/70 p-4 space-y-3">
                <h4 className="font-medium text-slate-100">
                  Revisão Humana Obrigatória antes de Salvar
                </h4>
                {importDraft.draft.warnings.length > 0 && (
                  <ul className="list-disc pl-4 text-xs text-amber-300 space-y-1">
                    {importDraft.draft.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="rev-title" className="block text-xs text-slate-400 mb-1">
                      Título do currículo
                    </label>
                    <input
                      id="rev-title"
                      type="text"
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="rev-name" className="block text-xs text-slate-400 mb-1">
                      Nome completo
                    </label>
                    <input
                      id="rev-name"
                      type="text"
                      value={reviewFullName}
                      onChange={(e) => setReviewFullName(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="rev-email" className="block text-xs text-slate-400 mb-1">
                      E-mail
                    </label>
                    <input
                      id="rev-email"
                      type="email"
                      value={reviewEmail}
                      onChange={(e) => setReviewEmail(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="rev-summary" className="block text-xs text-slate-400 mb-1">
                    Resumo profissional
                  </label>
                  <textarea
                    id="rev-summary"
                    rows={3}
                    value={reviewSummary}
                    onChange={(e) => setReviewSummary(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100"
                  />
                </div>

                <p className="text-xs text-slate-400">
                  Extraídos: {importDraft.draft.content.experiences.length} experiência(s),{" "}
                  {importDraft.draft.content.projects.length} projeto(s),{" "}
                  {importDraft.draft.content.education.length} formação(ões) e{" "}
                  {importDraft.draft.content.skills.length} grupo(s) de skills.
                </p>

                <button
                  type="button"
                  disabled={confirmImportMutation.isPending}
                  onClick={() =>
                    confirmImportMutation.mutate({
                      title: reviewTitle.trim() || importDraft.draft.titleSuggestion,
                      language: importDraft.draft.language,
                      targetRole: importDraft.draft.targetRoleSuggestion,
                      templateId: "classic-harvard-ats",
                      content: {
                        ...importDraft.draft.content,
                        contact: {
                          ...importDraft.draft.content.contact,
                          fullName: reviewFullName.trim(),
                          email: reviewEmail.trim(),
                        },
                        summary: reviewSummary.trim() || undefined,
                      },
                    })
                  }
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  {confirmImportMutation.isPending
                    ? "Salvando..."
                    : "Confirmar Revisão e Salvar Currículo"}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: USAGE LEDGER & CACHE */}
      {tab === "ledger" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
              <p className="text-xs text-slate-400">Tokens Hoje</p>
              <p className="text-2xl font-bold text-slate-100">
                {ledger?.today.tokensUsed.toLocaleString("pt-BR") ?? 0}{" "}
                <span className="text-xs font-normal text-slate-400">
                  / {ledger?.today.tokenLimit.toLocaleString("pt-BR") ?? 0}
                </span>
              </p>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${
                    (ledger?.today.percentUsed ?? 0) >= 90 ? "bg-rose-500" : "bg-indigo-500"
                  }`}
                  style={{ width: `${Math.min(100, ledger?.today.percentUsed ?? 0)}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
              <p className="text-xs text-slate-400">Custo Estimado no Mês (USD)</p>
              <p className="text-2xl font-bold text-slate-100">
                ${(ledger?.month.costUsd ?? 0).toFixed(4)}{" "}
                <span className="text-xs font-normal text-slate-400">
                  / ${(ledger?.month.budgetUsd ?? 0).toFixed(2)}
                </span>
              </p>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${
                    (ledger?.month.percentUsed ?? 0) >= 90 ? "bg-rose-500" : "bg-emerald-500"
                  }`}
                  style={{ width: `${Math.min(100, ledger?.month.percentUsed ?? 0)}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">Eficiência de Cache SHA-256</p>
                <button
                  type="button"
                  onClick={() => clearCacheMutation.mutate()}
                  disabled={clearCacheMutation.isPending}
                  className="inline-flex items-center gap-1 text-xs text-rose-300 hover:text-rose-200"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Limpar Cache
                </button>
              </div>
              <p className="text-2xl font-bold text-emerald-300">
                {ledger?.month.cacheHitRatePercent ?? 0}%
              </p>
              <p className="text-xs text-slate-400">
                {ledger?.month.cacheHitsCount ?? 0} cache hit(s) ·{" "}
                {ledger?.month.budgetBlockedCount ?? 0} bloqueio(s) 429 no mês
              </p>
            </div>
          </div>

          <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-3">
            <h3 className="font-medium text-slate-100">Histórico Recente (AI Usage Ledger)</h3>
            {!ledger || ledger.recentLogs.length === 0 ? (
              <p className="text-sm text-slate-400">
                Nenhuma chamada de IA registrada ainda — custo total acumulado: USD 0,0000.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">Operação</th>
                      <th className="py-2 pr-3">Modelo</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Tokens</th>
                      <th className="py-2 pr-3">Custo USD</th>
                      <th className="py-2">Latência</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {ledger.recentLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 pr-3 font-medium text-slate-200">{log.operation}</td>
                        <td className="py-2 pr-3 text-slate-400">
                          {log.provider}/{log.model}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={`px-2 py-0.5 rounded-full ${
                              log.status === "cache_hit"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : log.status === "ok"
                                  ? "bg-indigo-500/15 text-indigo-300"
                                  : log.status === "budget_blocked"
                                    ? "bg-amber-500/15 text-amber-300"
                                    : "bg-rose-500/15 text-rose-300"
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-slate-300">
                          {log.inputTokens + log.outputTokens}
                        </td>
                        <td className="py-2 pr-3 text-slate-300">
                          ${log.estimatedCostUsd.toFixed(5)}
                        </td>
                        <td className="py-2 text-slate-400">{log.latencyMs}ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
