import type { AtsCheckIssue } from "@curriculum-craft/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  Award,
  CheckCircle2,
  Info,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  type AtsAuditResponse,
  type RankResumesResponse,
  auditResume,
  listResumes,
  rankResumesForJob,
} from "../../lib/api";

const SEVERITY_ORDER: Record<AtsCheckIssue["severity"], number> = {
  error: 0,
  warning: 1,
  info: 2,
};

function scoreColorClass(score: number): string {
  if (score >= 80) return "text-emerald-300 border-emerald-500/40 bg-emerald-500/10";
  if (score >= 60) return "text-amber-300 border-amber-500/40 bg-amber-500/10";
  return "text-rose-300 border-rose-500/40 bg-rose-500/10";
}

export function AtsDashboard() {
  const resumesQuery = useQuery({
    queryKey: ["resumes"],
    queryFn: listResumes,
  });

  const resumes = resumesQuery.data?.resumes ?? [];
  const [selectedResumeId, setSelectedResumeId] = useState<string>("");
  const [auditResult, setAuditResult] = useState<AtsAuditResponse | null>(null);

  const [jobDescription, setJobDescription] = useState("");
  const [customKeywordsInput, setCustomKeywordsInput] = useState("");
  const [rankResult, setRankResult] = useState<RankResumesResponse | null>(null);
  const [inspectedRankId, setInspectedRankId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedResumeId && resumes[0]) {
      setSelectedResumeId(resumes[0].id);
    }
  }, [resumes, selectedResumeId]);

  const auditMutation = useMutation({
    mutationFn: auditResume,
    onSuccess: (data) => setAuditResult(data),
  });

  const rankMutation = useMutation({
    mutationFn: ({ description, custom }: { description: string; custom: string[] }) =>
      rankResumesForJob(description, custom),
    onSuccess: (data) => {
      setRankResult(data);
      setInspectedRankId(data.bestResumeId);
    },
  });

  const sortedIssues = auditResult
    ? [...auditResult.report.issues].sort(
        (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
      )
    : [];

  const inspectedRank =
    rankResult?.rankings.find((r) => r.resumeId === inspectedRankId) ??
    rankResult?.rankings[0] ??
    null;

  return (
    <div className="space-y-8">
      <header className="pb-5 border-b border-slate-800 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
              Milestone M3 · Motor ATS Determinístico
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-full">
              <Sparkles className="h-3 w-3" /> 0 tokens de IA
            </span>
          </div>
          <h2 className="mt-2.5 text-2xl font-semibold tracking-tight">
            Auditoria ATS & Cobertura de Palavras-Chave
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Verifique estrutura, linguagem, métricas e aderência de stack contra qualquer vaga sem
            gastar créditos de LLM.
          </p>
        </div>
      </header>

      {resumes.length === 0 && !resumesQuery.isLoading ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
          Crie pelo menos um currículo na aba <strong>Currículos & LaTeX</strong> para rodar a
          Auditoria ATS e o ranking contra vagas.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Bloco 1: Auditoria Estrutural & Linguística */}
          <section className="xl:col-span-6 rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-5">
            <div>
              <h3 className="text-base font-semibold flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-300" />
                1. Auditoria Estrutural & Linguística
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Checa links tech, consistência de datas, 1ª pessoa, voz passiva, verbos de ação
                (PT-BR/EN), métricas e páginas.
              </p>
            </div>

            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (selectedResumeId) auditMutation.mutate(selectedResumeId);
              }}
            >
              <div className="flex-1 min-w-[200px]">
                <label
                  htmlFor="ats-resume-select"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Currículo para auditar
                </label>
                <select
                  id="ats-resume-select"
                  value={selectedResumeId}
                  onChange={(e) => setSelectedResumeId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                >
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.language})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={!selectedResumeId || auditMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                {auditMutation.isPending ? "Auditando..." : "Executar Auditoria (0 tokens)"}
              </button>
            </form>

            {auditResult && (
              <div className="space-y-4" role="region" aria-live="polite">
                <div className="grid grid-cols-3 gap-3">
                  <div
                    className={`rounded-xl border p-3.5 text-center ${scoreColorClass(auditResult.report.score)}`}
                  >
                    <p className="text-[11px] uppercase tracking-wider opacity-80">Score ATS</p>
                    <p className="mt-1 text-2xl font-bold">{auditResult.report.score}/100</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-center">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">Palavras</p>
                    <p className="mt-1 text-2xl font-bold text-slate-100">
                      {auditResult.report.wordCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-center">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">Páginas</p>
                    <p className="mt-1 text-2xl font-bold text-slate-100">
                      {auditResult.report.pageCount ?? "—"}
                    </p>
                  </div>
                </div>

                {sortedIssues.length === 0 ? (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Nenhum problema estrutural ou linguístico encontrado! Excelente base ATS.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[460px] overflow-auto pr-1">
                    {sortedIssues.map((issue) => (
                      <IssueCard key={`${issue.code}-${issue.section}`} issue={issue} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Bloco 2: Cobertura de Palavras-Chave & Melhor Currículo para a Vaga */}
          <section className="xl:col-span-6 rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-5">
            <div>
              <h3 className="text-base font-semibold flex items-center gap-2">
                <Search className="h-4 w-4 text-indigo-300" />
                2. Match de Palavras-Chave & Melhor Currículo
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Cole a descrição de qualquer vaga (LinkedIn, Indeed, Gupy). O motor detecta
                tecnologias com sinônimos (ex.: Postgres/PostgreSQL, K8s/Kubernetes) e aponta qual
                currículo seu tem maior aderência inicial.
              </p>
            </div>

            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (jobDescription.trim().length < 10) return;
                const custom = customKeywordsInput
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean);
                rankMutation.mutate({ description: jobDescription.trim(), custom });
              }}
            >
              <div>
                <label
                  htmlFor="ats-job-description"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Descrição da vaga *
                </label>
                <textarea
                  id="ats-job-description"
                  rows={5}
                  required
                  minLength={10}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs text-slate-100 placeholder:text-slate-500"
                  placeholder="Cole aqui os requisitos e descrição da vaga (ex.: Buscamos Backend Engineer com Node.js, TypeScript, PostgreSQL, Docker, Redis...)"
                />
              </div>

              <div>
                <label
                  htmlFor="ats-custom-keywords"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Palavras-chave extras opcionais (separadas por vírgula)
                </label>
                <input
                  id="ats-custom-keywords"
                  type="text"
                  value={customKeywordsInput}
                  onChange={(e) => setCustomKeywordsInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                  placeholder="Ex.: Event-Driven, PIX, Apache Airflow"
                />
              </div>

              <button
                type="submit"
                disabled={jobDescription.trim().length < 10 || rankMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition disabled:opacity-50"
              >
                <Search className="h-3.5 w-3.5" />
                {rankMutation.isPending
                  ? "Analisando currículos..."
                  : "Comparar Todos os Currículos (0 tokens)"}
              </button>
            </form>

            {rankResult && (
              <div className="space-y-4" role="region" aria-live="polite">
                <div>
                  <p className="text-xs font-semibold text-slate-300 mb-2">
                    Ranking dos seus currículos ({rankResult.detectedJobKeywords.length}{" "}
                    palavras-chave detectadas na vaga)
                  </p>
                  <div className="space-y-2">
                    {rankResult.rankings.map((item, idx) => {
                      const isBest = item.resumeId === rankResult.bestResumeId;
                      const isInspected = item.resumeId === inspectedRank?.resumeId;
                      return (
                        <button
                          key={item.resumeId}
                          type="button"
                          onClick={() => setInspectedRankId(item.resumeId)}
                          className={`w-full text-left rounded-xl border p-3 transition flex items-center justify-between gap-3 ${
                            isInspected
                              ? "border-indigo-400/60 bg-indigo-500/15"
                              : "border-slate-800 bg-slate-950/60 hover:bg-slate-800/50"
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-slate-100">
                                #{idx + 1} {item.title}
                              </span>
                              {isBest && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-500/30">
                                  <Award className="h-3 w-3" /> Melhor base
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              Keywords: {item.keywordCoveragePercent}% (
                              {item.matchedKeywords.length}/
                              {item.matchedKeywords.length + item.missingKeywords.length}) · ATS:{" "}
                              {item.atsScore}/100
                            </p>
                          </div>
                          <span
                            className={`rounded-lg border px-2.5 py-1 text-sm font-bold ${scoreColorClass(item.combinedScore)}`}
                          >
                            {item.combinedScore}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {inspectedRank && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
                    <p className="text-xs font-semibold text-slate-200">
                      Detalhes de palavras-chave — {inspectedRank.title}
                    </p>

                    <div>
                      <p className="text-[11px] font-medium text-emerald-300 mb-1.5">
                        Encontradas ({inspectedRank.matchedKeywords.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {inspectedRank.matchedKeywords.length > 0 ? (
                          inspectedRank.matchedKeywords.map((kw) => (
                            <span
                              key={kw}
                              className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-200"
                            >
                              {kw}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-500">Nenhuma</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium text-rose-300 mb-1.5">
                        Ausentes / Gaps ({inspectedRank.missingKeywords.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {inspectedRank.missingKeywords.length > 0 ? (
                          inspectedRank.missingKeywords.map((kw) => (
                            <span
                              key={kw}
                              className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-200"
                            >
                              {kw}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-emerald-300">
                            Cobertura completa das palavras-chave detectadas!
                          </span>
                        )}
                      </div>
                    </div>

                    {inspectedRank.aliasMatches.length > 0 && (
                      <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 space-y-1">
                        <p className="text-[11px] font-semibold text-sky-200">
                          Dica ATS (Match por sinônimo):
                        </p>
                        <ul className="list-disc pl-4 text-[11px] text-sky-200/90 space-y-0.5">
                          {inspectedRank.aliasMatches.map((alias) => (
                            <li key={alias.canonical}>
                              A vaga usou <strong>{alias.jobTerm}</strong> e seu currículo tem{" "}
                              <strong>{alias.resumeTerm}</strong> — considere usar o termo literal
                              da vaga para ATS mais rígidos.
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function IssueCard({ issue }: { issue: AtsCheckIssue }) {
  const styles = {
    error: {
      box: "border-rose-500/35 bg-rose-500/10 text-rose-200",
      icon: <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />,
      badge: "Erro",
    },
    warning: {
      box: "border-amber-500/35 bg-amber-500/10 text-amber-200",
      icon: <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />,
      badge: "Aviso",
    },
    info: {
      box: "border-sky-500/30 bg-sky-500/10 text-sky-200",
      icon: <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />,
      badge: "Dica",
    },
  }[issue.severity];

  return (
    <div className={`rounded-lg border p-3 text-xs flex gap-2.5 ${styles.box}`}>
      {styles.icon}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{styles.badge}</span>
          <span className="text-[10px] uppercase tracking-wider opacity-75 px-1.5 py-0.5 rounded bg-slate-950/50">
            {issue.section}
          </span>
        </div>
        <p className="font-medium">{issue.message}</p>
        {issue.suggestion && <p className="opacity-85 leading-relaxed">{issue.suggestion}</p>}
      </div>
    </div>
  );
}
