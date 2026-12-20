import type { ResumeLanguage, ResumeRecord, ResumeTemplateId } from "@curriculum-craft/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, FilePlus2, Save, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  ApiRequestError,
  type CompileResumeResult,
  cloneResume,
  compileResume,
  createResume,
  deleteResume,
  exportResumesBackup,
  fetchAtsPreview,
  fetchResumeLatex,
  importResumesBackup,
  listResumes,
  updateResume,
} from "../../lib/api";
import { createStarterResumeInput } from "./default-resume";
import { type ResumeDraft, ResumeFormEditor } from "./ResumeFormEditor";
import { ResumePreviewPane } from "./ResumePreviewPane";

function recordToDraft(record: ResumeRecord): ResumeDraft {
  return {
    title: record.title,
    targetRole: record.targetRole ?? "",
    language: record.language,
    templateId: record.templateId,
    content: structuredClone(record.content),
    customLatex: record.customLatex,
  };
}

export function ResumeStudio() {
  const queryClient = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ResumeDraft | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [latexText, setLatexText] = useState("");
  const [compilation, setCompilation] = useState<CompileResumeResult | null>(null);
  const [compileError, setCompileError] = useState<ApiRequestError | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Dialog refs (native <dialog> modal)
  const createDialogRef = useRef<HTMLDialogElement>(null);
  const cloneDialogRef = useRef<HTMLDialogElement>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const importFileInputRef = useRef<HTMLInputElement>(null);

  // Modal form states
  const [newTitle, setNewTitle] = useState("Backend Engineer (PT-BR)");
  const [newLanguage, setNewLanguage] = useState<ResumeLanguage>("pt-BR");
  const [newTemplate, setNewTemplate] = useState<ResumeTemplateId>("classic-harvard-ats");
  const [cloneTitle, setCloneTitle] = useState("");

  const resumesQuery = useQuery({
    queryKey: ["resumes"],
    queryFn: listResumes,
  });

  const resumes = resumesQuery.data?.resumes ?? [];
  const activeResume = resumes.find((r) => r.id === selectedId) ?? resumes[0] ?? null;

  // Sincroniza seleção inicial ou quando a lista muda
  useEffect(() => {
    if (!activeResume) {
      setSelectedId(null);
      setDraft(null);
      setIsDirty(false);
      setCompilation(null);
      setCompileError(null);
      setLatexText("");
      return;
    }

    if (selectedId !== activeResume.id) {
      setSelectedId(activeResume.id);
      setDraft(recordToDraft(activeResume));
      setIsDirty(false);
      setCompilation(null);
      setCompileError(null);
      setLatexText(activeResume.customLatex ?? "");
    } else if (!draft) {
      setDraft(recordToDraft(activeResume));
      setLatexText(activeResume.customLatex ?? "");
    }
  }, [activeResume, selectedId, draft]);

  const atsPreviewQuery = useQuery({
    queryKey: ["ats-preview", activeResume?.id, activeResume?.lastCompiledAt],
    queryFn: () => (activeResume ? fetchAtsPreview(activeResume.id) : Promise.resolve(null)),
    enabled: Boolean(activeResume?.id && activeResume.lastCompiledAt),
  });

  const createMutation = useMutation({
    mutationFn: createResume,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["resumes"] });
      setSelectedId(created.id);
      setDraft(recordToDraft(created));
      setIsDirty(false);
      setCompilation(null);
      setCompileError(null);
      setLatexText("");
      setStatusMessage(`Currículo "${created.title}" criado.`);
      createDialogRef.current?.close();
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (params: { id: string; nextDraft: ResumeDraft }) =>
      updateResume(params.id, {
        title: params.nextDraft.title,
        targetRole: params.nextDraft.targetRole || undefined,
        language: params.nextDraft.language,
        templateId: params.nextDraft.templateId,
        content: params.nextDraft.content,
        customLatex: params.nextDraft.customLatex,
      }),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ["resumes"] });
      setDraft(recordToDraft(saved));
      setIsDirty(false);
      setStatusMessage(`Alterações salvas em "${saved.title}".`);
    },
  });

  const cloneMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => cloneResume(id, { title }),
    onSuccess: (cloned) => {
      void queryClient.invalidateQueries({ queryKey: ["resumes"] });
      setSelectedId(cloned.id);
      setDraft(recordToDraft(cloned));
      setIsDirty(false);
      setCompilation(null);
      setCompileError(null);
      setLatexText(cloned.customLatex ?? "");
      setStatusMessage(`Versão clonada criada: "${cloned.title}".`);
      cloneDialogRef.current?.close();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteResume,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["resumes"] });
      setSelectedId(null);
      setDraft(null);
      setCompilation(null);
      setStatusMessage("Currículo excluído.");
      deleteDialogRef.current?.close();
    },
  });

  const compileMutation = useMutation({
    mutationFn: async (params: { id: string; latexOverride?: string }) =>
      compileResume(params.id, {
        mode: "effective",
        ...(params.latexOverride ? { latexOverride: params.latexOverride } : {}),
      }),
    onSuccess: (result) => {
      setCompilation(result);
      setCompileError(null);
      setLatexText(result.latexSource);
      void queryClient.invalidateQueries({ queryKey: ["resumes"] });
      void queryClient.invalidateQueries({ queryKey: ["ats-preview", result.resumeId] });
      setStatusMessage(
        `PDF compilado em ${result.durationMs}ms (${result.atsPreview.pageCount} pág.).`,
      );
    },
    onError: (error) => {
      if (error instanceof ApiRequestError) {
        setCompileError(error);
      } else {
        setCompileError(
          new ApiRequestError(500, {
            code: "COMPILE_ERROR",
            message: error instanceof Error ? error.message : "Erro inesperado ao compilar.",
          }),
        );
      }
    },
  });

  async function handleLoadGeneratedLatex() {
    if (!activeResume) return;
    const generated = await fetchResumeLatex(activeResume.id, "generated");
    setLatexText(generated);
    setStatusMessage("Código .tex regenerado a partir do formulário salvo.");
  }

  async function handleExportBackup() {
    const backup = await exportResumesBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `curriculumcraft-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMessage(`Backup JSON exportado (${backup.resumes.length} currículos).`);
  }

  async function handleImportBackupFile(file: File) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = await importResumesBackup({ mode: "append", backup: parsed });
      void queryClient.invalidateQueries({ queryKey: ["resumes"] });
      setStatusMessage(`Backup importado: ${result.importedCount} currículo(s) adicionado(s).`);
    } catch (err) {
      setStatusMessage(
        `Erro ao importar backup JSON: ${err instanceof Error ? err.message : "arquivo inválido"}`,
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho & Ações de Múltiplos Currículos */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
            Milestone M2 · Estúdio ATS & LaTeX
          </span>
          <h2 className="mt-2.5 text-2xl font-semibold tracking-tight">
            Múltiplos Currículos & Compilação Sob Demanda
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => createDialogRef.current?.showModal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white transition"
          >
            <FilePlus2 className="h-4 w-4" /> Novo Currículo
          </button>
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            disabled={resumes.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Backup JSON
          </button>
          <button
            type="button"
            onClick={() => importFileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200"
          >
            <Upload className="h-3.5 w-3.5" /> Importar JSON
          </button>
          <input
            ref={importFileInputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="Importar arquivo de backup JSON"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportBackupFile(file);
              e.target.value = "";
            }}
          />
        </div>
      </header>

      {/* Feedback dinâmico acessível */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-xs text-slate-200 flex items-center justify-between"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-200 ml-4"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Barra de Seleção de Currículos */}
      {resumes.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            {resumes.map((item) => {
              const isSelected = item.id === activeResume?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setDraft(recordToDraft(item));
                    setIsDirty(false);
                    setCompilation(null);
                    setCompileError(null);
                    setLatexText(item.customLatex ?? "");
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition border ${
                    isSelected
                      ? "bg-indigo-500/20 border-indigo-400/50 text-indigo-100"
                      : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <span>{item.title}</span>
                  <span className="ml-2 text-[10px] uppercase opacity-75">{item.language}</span>
                </button>
              );
            })}
          </div>

          {activeResume && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCloneTitle(`${activeResume.title} (Cópia)`);
                  cloneDialogRef.current?.showModal();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" /> Clonar
              </button>
              <button
                type="button"
                onClick={() => deleteDialogRef.current?.showModal()}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" /> Excluir
              </button>
            </div>
          )}
        </div>
      )}

      {/* Estado Vazio */}
      {!resumesQuery.isLoading && resumes.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-12 text-center">
          <h3 className="text-base font-semibold text-slate-100">
            Nenhum currículo cadastrado ainda
          </h3>
          <p className="mt-1.5 text-sm text-slate-400 max-w-md mx-auto">
            Crie seu primeiro currículo em PT-BR ou Inglês, escolha entre os templates ATS e compile
            o PDF localmente com TinyTeX.
          </p>
          <button
            type="button"
            onClick={() => createDialogRef.current?.showModal()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <FilePlus2 className="h-4 w-4" /> Criar primeiro currículo
          </button>
        </div>
      )}

      {/* Workspace Split: Formulário Estruturado <-> Preview PDF / ATS / .tex */}
      {activeResume && draft && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            aria-label="Editor estruturado de currículo"
            className="xl:col-span-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate({ id: activeResume.id, nextDraft: draft });
            }}
          >
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3 sticky top-4 z-10 backdrop-blur">
              <div className="text-xs text-slate-400">
                {isDirty ? (
                  <span className="text-amber-300 font-medium">● Alterações não salvas</span>
                ) : (
                  <span className="text-emerald-300">✓ Salvo no PostgreSQL local</span>
                )}
              </div>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saveMutation.isPending ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>

            {saveMutation.isError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
              >
                Erro ao salvar: {saveMutation.error.message}
              </div>
            )}

            <ResumeFormEditor
              draft={draft}
              onChange={(next) => {
                setDraft(next);
                setIsDirty(true);
              }}
            />
          </form>

          <div className="xl:col-span-6 xl:sticky xl:top-4">
            <ResumePreviewPane
              resumeId={activeResume.id}
              hasUnsavedChanges={isDirty}
              lastCompiledAt={activeResume.lastCompiledAt}
              compilation={compilation}
              atsPreview={atsPreviewQuery.data ?? null}
              compileError={compileError}
              isCompiling={compileMutation.isPending}
              latexText={latexText}
              isCustomLatexActive={Boolean(draft.customLatex)}
              onLatexChange={(nextLatex) => {
                setLatexText(nextLatex);
                setDraft((prev) => (prev ? { ...prev, customLatex: nextLatex } : prev));
                setIsDirty(true);
              }}
              onLoadGeneratedLatex={() => void handleLoadGeneratedLatex()}
              onClearCustomLatex={() => {
                setDraft((prev) => (prev ? { ...prev, customLatex: null } : prev));
                setLatexText("");
                setIsDirty(true);
                setStatusMessage("Modo automático restaurado — salve para aplicar.");
              }}
              onCompileClick={(useEditorLatex) => {
                compileMutation.mutate({
                  id: activeResume.id,
                  ...(useEditorLatex ? { latexOverride: latexText } : {}),
                });
              }}
            />
          </div>
        </div>
      )}

      {/* Modal Nativo: Novo Currículo */}
      <dialog
        ref={createDialogRef}
        aria-labelledby="create-resume-title"
        className="m-auto w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl"
      >
        <h1 id="create-resume-title" className="text-lg font-semibold">
          Novo Currículo
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Você pode manter quantos currículos independentes quiser (áreas, idiomas e templates).
        </p>

        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate(
              createStarterResumeInput({
                title: newTitle.trim(),
                language: newLanguage,
                templateId: newTemplate,
              }),
            );
          }}
        >
          <div>
            <label
              htmlFor="new-resume-title"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Título *
            </label>
            <input
              id="new-resume-title"
              type="text"
              required
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-resume-lang"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Idioma
              </label>
              <select
                id="new-resume-lang"
                value={newLanguage}
                onChange={(e) => setNewLanguage(e.target.value as ResumeLanguage)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              >
                <option value="pt-BR">Português (BR)</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="new-resume-tpl"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Template ATS
              </label>
              <select
                id="new-resume-tpl"
                value={newTemplate}
                onChange={(e) => setNewTemplate(e.target.value as ResumeTemplateId)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              >
                <option value="classic-harvard-ats">Classic Harvard</option>
                <option value="ultra-ats-linear">Ultra ATS Linear</option>
              </select>
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => createDialogRef.current?.close()}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {createMutation.isPending ? "Criando..." : "Criar currículo"}
            </button>
          </div>
        </form>
      </dialog>

      {/* Modal Nativo: Clonar Currículo */}
      <dialog
        ref={cloneDialogRef}
        aria-labelledby="clone-resume-title"
        className="m-auto w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl"
      >
        <h1 id="clone-resume-title" className="text-lg font-semibold">
          Clonar Currículo
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Cria uma cópia independente preservando o currículo original intacto.
        </p>

        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (activeResume && cloneTitle.trim()) {
              cloneMutation.mutate({ id: activeResume.id, title: cloneTitle.trim() });
            }
          }}
        >
          <div>
            <label htmlFor="clone-title" className="block text-xs font-medium text-slate-300 mb-1">
              Nome da nova versão *
            </label>
            <input
              id="clone-title"
              type="text"
              required
              autoFocus
              value={cloneTitle}
              onChange={(e) => setCloneTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
            />
          </div>
          <div className="pt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => cloneDialogRef.current?.close()}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={cloneMutation.isPending}
              className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {cloneMutation.isPending ? "Clonando..." : "Criar clone"}
            </button>
          </div>
        </form>
      </dialog>

      {/* Modal Nativo: Confirmar Exclusão (autofocus na ação segura Cancelar) */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-resume-title"
        className="m-auto w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl"
      >
        <h1 id="delete-resume-title" className="text-lg font-semibold text-rose-200">
          Excluir currículo?
        </h1>
        <p className="mt-2 text-xs text-slate-300 leading-relaxed">
          O currículo <strong>{activeResume?.title}</strong> será removido da base local. Snapshots
          de candidaturas já enviadas permanecem preservados.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => deleteDialogRef.current?.close()}
            className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleteMutation.isPending}
            onClick={() => activeResume && deleteMutation.mutate(activeResume.id)}
            className="rounded-lg bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
