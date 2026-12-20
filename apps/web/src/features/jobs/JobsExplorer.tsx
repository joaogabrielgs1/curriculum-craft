import type { NormalizedJob, Seniority, WorkMode } from "@curriculum-craft/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  Briefcase,
  ExternalLink,
  Globe,
  PlusCircle,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import {
  createApplication,
  createManualJob,
  deleteJob,
  listJobProviders,
  listResumes,
  listSavedJobs,
  saveExternalJob,
  searchExternalJobs,
  type SearchExternalJobsResponse,
} from "../../lib/api";

type JobsTab = "search" | "manual" | "saved";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500";
const labelClass = "block text-xs font-medium text-slate-300 mb-1";

export function JobsExplorer({ onGoToApplications }: { onGoToApplications: () => void }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<JobsTab>("search");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filtros de busca externa
  const [query, setQuery] = useState("backend");
  const [technology, setTechnology] = useState("Node.js");
  const [workMode, setWorkMode] = useState<WorkMode | "">("remote");
  const [seniority, setSeniority] = useState<Seniority | "">("");
  const [location, setLocation] = useState("");
  const [searchResults, setSearchResults] = useState<SearchExternalJobsResponse | null>(null);

  // Formulário manual
  const [manualTitle, setManualTitle] = useState("");
  const [manualCompany, setManualCompany] = useState("");
  const [manualLocation, setManualLocation] = useState("Brasil (Remoto)");
  const [manualWorkMode, setManualWorkMode] = useState<WorkMode>("remote");
  const [manualSeniority, setManualSeniority] = useState<Seniority>("unknown");
  const [manualUrl, setManualUrl] = useState("");
  const [manualDescription, setManualDescription] = useState("");

  // Currículo selecionado para iniciar candidatura rápida
  const [quickResumeId, setQuickResumeId] = useState<string>("");

  const providersQuery = useQuery({ queryKey: ["job-providers"], queryFn: listJobProviders });
  const savedJobsQuery = useQuery({ queryKey: ["saved-jobs"], queryFn: listSavedJobs });
  const resumesQuery = useQuery({ queryKey: ["resumes"], queryFn: listResumes });

  const searchMutation = useMutation({
    mutationFn: searchExternalJobs,
    onSuccess: (data) => {
      setSearchResults(data);
      setFeedback(`Busca concluída: ${data.total} vaga(s) encontrada(s) em APIs oficiais.`);
    },
    onError: (err) => setFeedback(`Erro na busca: ${err.message}`),
  });

  const saveExternalMutation = useMutation({
    mutationFn: (job: NormalizedJob) => saveExternalJob(job),
    onSuccess: ({ job, deduplicated }) => {
      void queryClient.invalidateQueries({ queryKey: ["saved-jobs"] });
      setFeedback(
        deduplicated
          ? `A vaga "${job.title}" já estava salva (deduplicada).`
          : `Vaga "${job.title}" salva na base local!`,
      );
    },
  });

  const manualMutation = useMutation({
    mutationFn: createManualJob,
    onSuccess: ({ job, deduplicated }) => {
      void queryClient.invalidateQueries({ queryKey: ["saved-jobs"] });
      setFeedback(
        deduplicated
          ? `Vaga "${job.title}" já existia na base local.`
          : `Vaga manual "${job.title}" importada com ${job.structuredRequirements?.mustHaveSkills.length ?? 0} skills detectadas!`,
      );
      setManualTitle("");
      setManualCompany("");
      setManualUrl("");
      setManualDescription("");
      setTab("saved");
    },
    onError: (err) => setFeedback(`Erro ao importar vaga: ${err.message}`),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteJob,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["saved-jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      setFeedback("Vaga removida.");
    },
  });

  const createAppMutation = useMutation({
    mutationFn: createApplication,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      setFeedback("Candidatura criada! Abra a aba Candidaturas para acompanhar.");
    },
  });

  const savedJobs = savedJobsQuery.data?.jobs ?? [];
  const resumes = resumesQuery.data?.resumes ?? [];

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-slate-800 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
            Milestone M4 · Vagas Tech (APIs Oficiais & Entrada Manual)
          </span>
          <h2 className="mt-2.5 text-2xl font-semibold tracking-tight">
            Descoberta & Gestão de Vagas de Tecnologia
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Busque em conectores legítimos (Remotive, Arbeitnow e Adzuna) ou importe manualmente
            qualquer vaga do LinkedIn, Indeed ou Gupy.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-1">
          <TabPill
            active={tab === "search"}
            onClick={() => setTab("search")}
            icon={<Globe className="h-3.5 w-3.5" />}
            label="Buscar em APIs"
          />
          <TabPill
            active={tab === "manual"}
            onClick={() => setTab("manual")}
            icon={<PlusCircle className="h-3.5 w-3.5" />}
            label="Importar Manual"
          />
          <TabPill
            active={tab === "saved"}
            onClick={() => setTab("saved")}
            icon={<Bookmark className="h-3.5 w-3.5" />}
            label={`Salvas (${savedJobs.length})`}
          />
        </div>
      </header>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-xs text-slate-200 flex items-center justify-between gap-3"
        >
          <span>{feedback}</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onGoToApplications}
              className="text-indigo-300 hover:underline font-medium"
            >
              Ver Candidaturas →
            </button>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-slate-400 hover:text-slate-200"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* ABA 1: BUSCA EM APIS OFICIAIS */}
      {tab === "search" && (
        <div className="space-y-5">
          {/* Status dos conectores */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(providersQuery.data?.providers ?? []).map((p) => (
              <div
                key={p.name}
                className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold uppercase tracking-wide text-slate-100">
                    {p.name}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      p.configured
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {p.configured ? "Ativo" : "Chave opcional no .env"}
                  </span>
                </div>
                <p className="mt-1.5 text-slate-400 leading-relaxed">{p.description}</p>
              </div>
            ))}
          </div>

          {/* Filtros */}
          <form
            className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              searchMutation.mutate({
                ...(query.trim() ? { query: query.trim() } : {}),
                ...(technology.trim() ? { technology: technology.trim() } : {}),
                ...(workMode ? { workMode } : {}),
                ...(seniority ? { seniority } : {}),
                ...(location.trim() ? { location: location.trim() } : {}),
                limit: 25,
              });
            }}
          >
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <div>
                <label htmlFor="job-q" className={labelClass}>
                  Cargo / Palavra-chave
                </label>
                <input
                  id="job-q"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={inputClass}
                  placeholder="backend, ai engineer"
                />
              </div>
              <div>
                <label htmlFor="job-tech" className={labelClass}>
                  Tecnologia
                </label>
                <input
                  id="job-tech"
                  type="text"
                  value={technology}
                  onChange={(e) => setTechnology(e.target.value)}
                  className={inputClass}
                  placeholder="Node.js, Python, Docker"
                />
              </div>
              <div>
                <label htmlFor="job-mode" className={labelClass}>
                  Modalidade
                </label>
                <select
                  id="job-mode"
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value as WorkMode | "")}
                  className={inputClass}
                >
                  <option value="">Todas</option>
                  <option value="remote">Remoto</option>
                  <option value="hybrid">Híbrido</option>
                  <option value="onsite">Presencial</option>
                </select>
              </div>
              <div>
                <label htmlFor="job-sen" className={labelClass}>
                  Senioridade
                </label>
                <select
                  id="job-sen"
                  value={seniority}
                  onChange={(e) => setSeniority(e.target.value as Seniority | "")}
                  className={inputClass}
                >
                  <option value="">Todas</option>
                  <option value="intern">Estágio</option>
                  <option value="junior">Júnior</option>
                  <option value="mid">Pleno</option>
                  <option value="senior">Sênior</option>
                  <option value="staff">Staff</option>
                  <option value="lead">Lead</option>
                </select>
              </div>
              <div>
                <label htmlFor="job-loc" className={labelClass}>
                  Localização
                </label>
                <input
                  id="job-loc"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={inputClass}
                  placeholder="Brasil, Worldwide, LATAM"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={searchMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              {searchMutation.isPending ? "Consultando APIs oficiais..." : "Buscar Vagas Tech"}
            </button>
          </form>

          {/* Resultados */}
          {searchResults && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
                {searchResults.providerResults.map((pr) => (
                  <span
                    key={pr.source}
                    className="rounded-md border border-slate-800 bg-slate-900 px-2 py-1"
                  >
                    <strong className="uppercase">{pr.source}:</strong>{" "}
                    {pr.status === "ok"
                      ? `${pr.count} vaga(s)`
                      : pr.status === "skipped_unconfigured"
                        ? "não configurado"
                        : `erro (${pr.error})`}
                  </span>
                ))}
              </div>

              {searchResults.jobs.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  Nenhuma vaga encontrada com esses filtros. Tente termos mais amplos.
                </p>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {searchResults.jobs.map((job, idx) => (
                    <article
                      key={`${job.source}-${job.externalId ?? idx}`}
                      className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-slate-100">{job.title}</h3>
                            <p className="text-xs text-slate-400">
                              {job.company} · {job.location}
                            </p>
                          </div>
                          <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-200 border border-indigo-500/30">
                            {job.source}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
                          {job.rawDescription}
                        </p>

                        {(job.structuredRequirements?.mustHaveSkills.length ?? 0) > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {job.structuredRequirements!.mustHaveSkills.slice(0, 8).map((skill) => (
                              <span
                                key={skill}
                                className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                        {job.url ? (
                          <a
                            href={job.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-indigo-300 hover:underline"
                          >
                            Ver vaga <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span />
                        )}

                        <button
                          type="button"
                          onClick={() => saveExternalMutation.mutate(job)}
                          disabled={saveExternalMutation.isPending}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-100"
                        >
                          <Bookmark className="h-3.5 w-3.5" /> Salvar vaga
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ABA 2: IMPORTAÇÃO MANUAL */}
      {tab === "manual" && (
        <form
          className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4 max-w-3xl"
          onSubmit={(e) => {
            e.preventDefault();
            manualMutation.mutate({
              title: manualTitle.trim(),
              company: manualCompany.trim(),
              location: manualLocation.trim() || undefined,
              workMode: manualWorkMode,
              seniority: manualSeniority,
              url: manualUrl.trim() || undefined,
              rawDescription: manualDescription.trim(),
            });
          }}
        >
          <div>
            <h3 className="text-base font-semibold">Importar Vaga de Qualquer Plataforma</h3>
            <p className="mt-1 text-xs text-slate-400">
              Ideal para vagas do LinkedIn, Indeed, Glassdoor ou Gupy — sem scraping não autorizado.
              As tecnologias são extraídas automaticamente a 0 tokens.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label htmlFor="m-title" className={labelClass}>
                Título da vaga *
              </label>
              <input
                id="m-title"
                type="text"
                required
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                className={inputClass}
                placeholder="Ex.: Backend Engineer (Node.js / TypeScript)"
              />
            </div>
            <div>
              <label htmlFor="m-company" className={labelClass}>
                Empresa *
              </label>
              <input
                id="m-company"
                type="text"
                required
                value={manualCompany}
                onChange={(e) => setManualCompany(e.target.value)}
                className={inputClass}
                placeholder="Ex.: Nubank, iFood, Stripe"
              />
            </div>
            <div>
              <label htmlFor="m-loc" className={labelClass}>
                Localização
              </label>
              <input
                id="m-loc"
                type="text"
                value={manualLocation}
                onChange={(e) => setManualLocation(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="m-mode" className={labelClass}>
                  Modalidade
                </label>
                <select
                  id="m-mode"
                  value={manualWorkMode}
                  onChange={(e) => setManualWorkMode(e.target.value as WorkMode)}
                  className={inputClass}
                >
                  <option value="remote">Remoto</option>
                  <option value="hybrid">Híbrido</option>
                  <option value="onsite">Presencial</option>
                  <option value="unknown">Auto-detectar</option>
                </select>
              </div>
              <div>
                <label htmlFor="m-sen" className={labelClass}>
                  Senioridade
                </label>
                <select
                  id="m-sen"
                  value={manualSeniority}
                  onChange={(e) => setManualSeniority(e.target.value as Seniority)}
                  className={inputClass}
                >
                  <option value="unknown">Auto-detectar</option>
                  <option value="intern">Estágio</option>
                  <option value="junior">Júnior</option>
                  <option value="mid">Pleno</option>
                  <option value="senior">Sênior</option>
                  <option value="staff">Staff</option>
                  <option value="lead">Lead</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="m-url" className={labelClass}>
              URL oficial da vaga (opcional — validada contra SSRF)
            </label>
            <input
              id="m-url"
              type="url"
              spellCheck={false}
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              className={inputClass}
              placeholder="https://www.linkedin.com/jobs/view/..."
            />
          </div>

          <div>
            <label htmlFor="m-desc" className={labelClass}>
              Descrição completa da vaga * (mínimo 20 caracteres)
            </label>
            <textarea
              id="m-desc"
              rows={7}
              required
              minLength={20}
              value={manualDescription}
              onChange={(e) => setManualDescription(e.target.value)}
              className={inputClass}
              placeholder="Cole os requisitos, responsabilidades e tecnologias da vaga..."
            />
          </div>

          <button
            type="submit"
            disabled={manualMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            <PlusCircle className="h-4 w-4" />
            {manualMutation.isPending ? "Salvando..." : "Salvar vaga na base local"}
          </button>
        </form>
      )}

      {/* ABA 3: VAGAS SALVAS */}
      {tab === "saved" && (
        <div className="space-y-4">
          {resumes.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="quick-resume-select" className="text-xs text-slate-300">
                Currículo padrão ao clicar em <strong>Iniciar Candidatura</strong> (congela snapshot
                imutável):
              </label>
              <select
                id="quick-resume-select"
                value={quickResumeId}
                onChange={(e) => setQuickResumeId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
              >
                <option value="">Sem currículo vinculado ainda</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} ({r.language})
                  </option>
                ))}
              </select>
            </div>
          )}

          {savedJobs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
              <Briefcase className="h-8 w-8 mx-auto mb-2 text-slate-600" />
              Nenhuma vaga salva ainda. Busque nas APIs oficiais ou importe manualmente.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {savedJobs.map((job) => (
                <article
                  key={job.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-100">{job.title}</h3>
                        <p className="text-xs text-slate-400">
                          {job.company} · {job.location} · {job.workMode}
                        </p>
                      </div>
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {job.source}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
                      {job.rawDescription}
                    </p>

                    {(job.structuredRequirements?.mustHaveSkills.length ?? 0) > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {job.structuredRequirements!.mustHaveSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 text-[10px] text-indigo-200"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800 gap-2">
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(job.id)}
                      className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remover
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        createAppMutation.mutate({
                          jobId: job.id,
                          status: quickResumeId ? "applied" : "saved",
                          ...(quickResumeId ? { resumeId: quickResumeId } : {}),
                        })
                      }
                      disabled={createAppMutation.isPending}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {quickResumeId ? "Aplicar com Snapshot" : "Iniciar Candidatura"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TabPill({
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
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
        active ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-slate-200"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
