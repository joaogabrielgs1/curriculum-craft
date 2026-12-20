import type { ApplicationStatus, ResumeSnapshotRecord } from "@curriculum-craft/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Eye, History, Kanban, Lock, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import {
  deleteApplication,
  fetchResumeSnapshot,
  listApplications,
  listResumes,
  updateApplication,
} from "../../lib/api";

const STATUS_META: Record<ApplicationStatus, { label: string; badge: string }> = {
  saved: { label: "Salva", badge: "bg-slate-800 text-slate-300 border-slate-700" },
  preparing: { label: "Em Preparação", badge: "bg-sky-500/15 text-sky-200 border-sky-500/30" },
  applied: { label: "Aplicada", badge: "bg-indigo-500/15 text-indigo-200 border-indigo-500/30" },
  interview: { label: "Entrevista", badge: "bg-amber-500/15 text-amber-200 border-amber-500/30" },
  offer: { label: "Oferta", badge: "bg-emerald-500/15 text-emerald-200 border-emerald-500/30" },
  rejected: { label: "Rejeitada", badge: "bg-rose-500/15 text-rose-200 border-rose-500/30" },
  archived: { label: "Arquivada", badge: "bg-slate-900 text-slate-500 border-slate-800" },
};

const ALL_STATUSES: ApplicationStatus[] = [
  "saved",
  "preparing",
  "applied",
  "interview",
  "offer",
  "rejected",
  "archived",
];

export function ApplicationsTracker() {
  const queryClient = useQueryClient();
  const [filterStatus, setFilterStatus] = useState<ApplicationStatus | "all">("all");
  const [activeSnapshot, setActiveSnapshot] = useState<ResumeSnapshotRecord | null>(null);
  const snapshotDialogRef = useRef<HTMLDialogElement>(null);

  const applicationsQuery = useQuery({
    queryKey: ["applications"],
    queryFn: () => listApplications(),
  });
  const resumesQuery = useQuery({
    queryKey: ["resumes"],
    queryFn: listResumes,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      status,
      resumeId,
      notes,
    }: {
      id: string;
      status: ApplicationStatus;
      resumeId?: string;
      notes?: string;
    }) => updateApplication(id, { status, resumeId, notes }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteApplication,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
    },
  });

  async function openSnapshotModal(snapshotId: string) {
    const { snapshot } = await fetchResumeSnapshot(snapshotId);
    setActiveSnapshot(snapshot);
    snapshotDialogRef.current?.showModal();
  }

  const allApps = applicationsQuery.data?.applications ?? [];
  const filteredApps =
    filterStatus === "all" ? allApps : allApps.filter((a) => a.status === filterStatus);
  const resumes = resumesQuery.data?.resumes ?? [];

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-slate-800">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
          Milestone M4 · Funil & Snapshots Imutáveis
        </span>
        <h2 className="mt-2.5 text-2xl font-semibold tracking-tight">Rastreador de Candidaturas</h2>
        <p className="mt-1 text-sm text-slate-400">
          Acompanhe cada processo seletivo preservando o snapshot imutável da versão exata do
          currículo enviada naquela data.
        </p>
      </header>

      {/* Filtros / Contadores do Funil */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilterStatus("all")}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            filterStatus === "all"
              ? "border-indigo-400 bg-indigo-500/20 text-indigo-100"
              : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200"
          }`}
        >
          Todas ({allApps.length})
        </button>
        {ALL_STATUSES.map((status) => {
          const count = allApps.filter((a) => a.status === status).length;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                filterStatus === status
                  ? "border-indigo-400 bg-indigo-500/20 text-indigo-100"
                  : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200"
              }`}
            >
              {STATUS_META[status].label} ({count})
            </button>
          );
        })}
      </div>

      {filteredApps.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-12 text-center text-sm text-slate-400">
          <Kanban className="h-8 w-8 mx-auto mb-2 text-slate-600" />
          Nenhuma candidatura encontrada neste filtro. Salve uma vaga na aba{" "}
          <strong>Vagas Tech</strong> e clique em <strong>Iniciar Candidatura</strong>.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredApps.map((app) => (
            <article
              key={app.id}
              className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-100">
                      {app.job?.title ?? "Vaga removida"}
                    </h3>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${STATUS_META[app.status].badge}`}
                    >
                      {STATUS_META[app.status].label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {app.job?.company} · {app.job?.location}
                    {app.appliedAt
                      ? ` · Aplicada em ${new Date(app.appliedAt).toLocaleDateString("pt-BR")}`
                      : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {app.job?.url && (
                    <a
                      href={app.job.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-indigo-300 hover:bg-slate-800"
                    >
                      Vaga <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <label htmlFor={`status-${app.id}`} className="sr-only">
                    Status da candidatura
                  </label>
                  <select
                    id={`status-${app.id}`}
                    value={app.status}
                    onChange={(e) =>
                      updateMutation.mutate({
                        id: app.id,
                        status: e.target.value as ApplicationStatus,
                      })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label="Excluir candidatura"
                    onClick={() => deleteMutation.mutate(app.id)}
                    className="rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Snapshot Imutável Vinculado */}
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                {app.snapshotSummary ? (
                  <div className="flex items-center gap-2 text-emerald-200">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Snapshot imutável congelado em{" "}
                      {new Date(app.snapshotSummary.createdAt).toLocaleString("pt-BR")} (
                      {app.snapshotSummary.fullName}
                      {app.snapshotSummary.pageCount
                        ? ` · ${app.snapshotSummary.pageCount} pág.`
                        : ""}
                      )
                    </span>
                  </div>
                ) : (
                  <span className="text-slate-400">
                    Nenhum snapshot de currículo vinculado ainda.
                  </span>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {app.snapshotSummary && (
                    <button
                      type="button"
                      onClick={() => void openSnapshotModal(app.snapshotSummary!.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-200 hover:bg-indigo-500/20"
                    >
                      <Eye className="h-3.5 w-3.5" /> Inspecionar Snapshot
                    </button>
                  )}

                  {resumes.length > 0 && (
                    <select
                      aria-label="Congelar versão de currículo"
                      defaultValue=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        updateMutation.mutate({
                          id: app.id,
                          status: app.status,
                          resumeId: e.target.value,
                        });
                        e.target.value = "";
                      }}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                    >
                      <option value="">+ Congelar currículo...</option>
                      {resumes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Histórico de Status */}
              {app.statusHistory.length > 0 && (
                <details className="text-xs text-slate-400">
                  <summary className="cursor-pointer inline-flex items-center gap-1.5 hover:text-slate-200">
                    <History className="h-3.5 w-3.5" /> Histórico ({app.statusHistory.length}{" "}
                    registro(s))
                  </summary>
                  <ul className="mt-2 space-y-1 pl-5 list-disc">
                    {app.statusHistory.map((h, i) => (
                      <li key={`${h.changedAt}-${i}`}>
                        <strong className="text-slate-200">{STATUS_META[h.status].label}</strong> —{" "}
                        {new Date(h.changedAt).toLocaleString("pt-BR")}
                        {h.note ? ` · "${h.note}"` : ""}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Modal Nativo: Visualizador de Snapshot Imutável */}
      <dialog
        ref={snapshotDialogRef}
        aria-labelledby="snapshot-modal-title"
        className="m-auto w-full max-w-3xl rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-800">
          <div>
            <h1 id="snapshot-modal-title" className="text-lg font-semibold flex items-center gap-2">
              <Lock className="h-4 w-4 text-emerald-300" />
              Snapshot Imutável do Currículo Enviado
            </h1>
            {activeSnapshot && (
              <p className="mt-1 text-xs text-slate-400">
                Congelado em {new Date(activeSnapshot.createdAt).toLocaleString("pt-BR")} ·{" "}
                {activeSnapshot.content.contact.fullName}
              </p>
            )}
          </div>
          <button
            type="button"
            autoFocus
            onClick={() => snapshotDialogRef.current?.close()}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            Fechar
          </button>
        </div>

        {activeSnapshot && (
          <div className="mt-4 space-y-4 max-h-[70vh] overflow-auto">
            {activeSnapshot.content.summary && (
              <div>
                <p className="text-xs font-semibold text-indigo-300 mb-1">Resumo congelado</p>
                <p className="text-xs text-slate-200 bg-slate-950 rounded-lg p-3 border border-slate-800">
                  {activeSnapshot.content.summary}
                </p>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-indigo-300 mb-1">
                Código LaTeX (.tex) exato da versão enviada
              </p>
              <pre className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-[11px] font-mono text-slate-300 whitespace-pre-wrap max-h-80 overflow-auto">
                {activeSnapshot.latexSource}
              </pre>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
