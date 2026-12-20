import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Code2,
  Download,
  FileText,
  Play,
  RotateCcw,
} from "lucide-react";
import { useState } from "react";
import {
  type ApiRequestError,
  type CompileResumeResult,
  type PdfInspectionResult,
  getLatexExportUrl,
  getMarkdownExportUrl,
  getPdfExportUrl,
} from "../../lib/api";

interface ResumePreviewPaneProps {
  resumeId: string;
  hasUnsavedChanges: boolean;
  lastCompiledAt: string | null;
  compilation: CompileResumeResult | null;
  atsPreview: PdfInspectionResult | null;
  compileError: ApiRequestError | null;
  isCompiling: boolean;
  latexText: string;
  isCustomLatexActive: boolean;
  onLatexChange: (nextLatex: string) => void;
  onLoadGeneratedLatex: () => void;
  onClearCustomLatex: () => void;
  onCompileClick: (useEditorLatex: boolean) => void;
}

type PreviewTab = "pdf" | "ats" | "latex";

export function ResumePreviewPane({
  resumeId,
  hasUnsavedChanges,
  lastCompiledAt,
  compilation,
  atsPreview,
  compileError,
  isCompiling,
  latexText,
  isCustomLatexActive,
  onLatexChange,
  onLoadGeneratedLatex,
  onClearCustomLatex,
  onCompileClick,
}: ResumePreviewPaneProps) {
  const [activeTab, setActiveTab] = useState<PreviewTab>("pdf");

  const effectiveAts = compilation?.atsPreview ?? atsPreview;
  const compiledTimestamp = compilation?.compiledAt ?? lastCompiledAt;
  const pdfSrc = compiledTimestamp
    ? getPdfExportUrl(resumeId, { cacheKey: compiledTimestamp })
    : null;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 flex flex-col overflow-hidden">
      {/* Barra de Compilação Sob Demanda */}
      <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Visualização">
          <TabButton
            active={activeTab === "pdf"}
            onClick={() => setActiveTab("pdf")}
            icon={<FileText className="h-3.5 w-3.5" />}
            label="PDF"
          />
          <TabButton
            active={activeTab === "ats"}
            onClick={() => setActiveTab("ats")}
            icon={<Bot className="h-3.5 w-3.5" />}
            label="Visão do Robô ATS"
          />
          <TabButton
            active={activeTab === "latex"}
            onClick={() => setActiveTab("latex")}
            icon={<Code2 className="h-3.5 w-3.5" />}
            label={isCustomLatexActive ? "LaTeX (.tex · custom)" : "LaTeX (.tex)"}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isCompiling}
            onClick={() => onCompileClick(activeTab === "latex" && latexText.trim().length > 0)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white transition disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {isCompiling ? "Compilando TinyTeX..." : "Compilar PDF"}
          </button>
        </div>
      </div>

      {/* Aviso de alterações não salvas */}
      {hasUnsavedChanges && (
        <div
          role="status"
          aria-live="polite"
          className="px-4 py-2 text-xs bg-indigo-500/10 border-b border-indigo-500/20 text-indigo-200"
        >
          Você tem alterações não salvas no formulário — salve antes de compilar para refletir no
          PDF.
        </div>
      )}

      {/* Alerta de 1 Página / Resumo da Compilação */}
      {effectiveAts && (
        <div
          role="status"
          aria-live="polite"
          className={`px-4 py-2.5 border-b text-xs flex flex-wrap items-center justify-between gap-2 ${
            effectiveAts.onePageCheck.isOnePage
              ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
              : "bg-amber-500/10 border-amber-500/30 text-amber-200"
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            {effectiveAts.onePageCheck.isOnePage ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            {effectiveAts.onePageCheck.message}
          </span>
          <span className="text-[11px] opacity-80">
            {effectiveAts.pageCount} pág. · {effectiveAts.wordCount} palavras
            {compilation ? ` · ${compilation.durationMs}ms` : ""}
          </span>
        </div>
      )}

      {/* Erro amigável de compilação LaTeX (HTTP 422) */}
      {compileError && (
        <div
          role="alert"
          className="m-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200 space-y-2"
        >
          <p className="font-semibold text-rose-100">
            Erro de compilação LaTeX
            {compileError.details?.line ? ` (Linha ${compileError.details.line})` : ""}:{" "}
            {compileError.message}
          </p>
          {compileError.details?.hint && (
            <p className="text-rose-200/90">
              <strong>Dica:</strong> {compileError.details.hint}
            </p>
          )}
          {compileError.details?.rawLog && (
            <details className="pt-1">
              <summary className="cursor-pointer text-rose-300 hover:underline">
                Ver log completo do compilador
              </summary>
              <pre className="mt-2 max-h-48 overflow-auto rounded bg-slate-950 p-2.5 text-[11px] text-slate-300 whitespace-pre-wrap">
                {compileError.details.rawLog}
              </pre>
            </details>
          )}
        </div>
      )}

      {/* Conteúdo das Abas */}
      <div className="flex-1 min-h-[540px] flex flex-col">
        {activeTab === "pdf" && (
          <div className="flex-1 flex flex-col">
            {pdfSrc ? (
              <iframe
                key={compiledTimestamp}
                src={pdfSrc}
                title="Preview do PDF compilado"
                className="w-full flex-1 min-h-[540px] bg-slate-950"
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                <FileText className="h-10 w-10 text-slate-600 mb-3" />
                <p className="text-sm font-medium text-slate-200">PDF ainda não compilado</p>
                <p className="mt-1 text-xs max-w-sm leading-relaxed">
                  A compilação é 100% sob demanda (zero desperdício de CPU). Clique em{" "}
                  <strong className="text-indigo-300">Compilar PDF</strong> acima para gerar o
                  arquivo com TinyTeX.
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === "ats" && (
          <div className="p-4 space-y-4 flex-1 overflow-auto">
            {effectiveAts ? (
              <>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Texto linear extraído diretamente do PDF compilado (custo zero de tokens) —
                  exatamente como robôs <strong>ATS</strong> leem o seu arquivo.
                </p>

                {effectiveAts.readabilityWarnings.length > 0 && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 space-y-1">
                    <p className="text-xs font-semibold text-amber-200">Alertas de leitura ATS:</p>
                    <ul className="list-disc pl-4 text-xs text-amber-200/90 space-y-0.5">
                      {effectiveAts.readabilityWarnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <pre className="rounded-lg border border-slate-800 bg-slate-950 p-4 text-xs font-mono text-slate-200 whitespace-pre-wrap leading-relaxed max-h-[460px] overflow-auto">
                  {effectiveAts.plainText}
                </pre>
              </>
            ) : (
              <div className="py-16 text-center text-slate-400 text-xs">
                Compile o PDF primeiro para inspecionar a Visão do Robô ATS.
              </div>
            )}
          </div>
        )}

        {activeTab === "latex" && (
          <div className="p-4 space-y-3 flex-1 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">
                Edite o código <code>.tex</code> manualmente se desejar, ou regenere a partir do
                formulário.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onLoadGeneratedLatex}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <RotateCcw className="h-3 w-3" /> Regenerar do formulário
                </button>
                {isCustomLatexActive && (
                  <button
                    type="button"
                    onClick={onClearCustomLatex}
                    className="rounded-md border border-amber-500/40 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-500/10"
                  >
                    Voltar ao modo automático
                  </button>
                )}
              </div>
            </div>

            <label htmlFor="latex-source-editor" className="sr-only">
              Código-fonte LaTeX
            </label>
            <textarea
              id="latex-source-editor"
              spellCheck={false}
              value={latexText}
              onChange={(e) => onLatexChange(e.target.value)}
              className="flex-1 min-h-[440px] w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 leading-relaxed"
              placeholder="Clique em 'Regenerar do formulário' para carregar o código .tex..."
            />
          </div>
        )}
      </div>

      {/* Rodapé de Downloads */}
      <div className="px-4 py-3 border-t border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-400">Exportar currículo</span>
        <div className="flex items-center gap-2">
          {pdfSrc && (
            <a
              href={getPdfExportUrl(resumeId, {
                download: true,
                cacheKey: compiledTimestamp ?? "",
              })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-100"
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </a>
          )}
          <a
            href={getLatexExportUrl(resumeId)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> .tex
          </a>
          <a
            href={getMarkdownExportUrl(resumeId)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> .md
          </a>
        </div>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
        active
          ? "bg-indigo-500/20 text-indigo-200 border border-indigo-500/30"
          : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
