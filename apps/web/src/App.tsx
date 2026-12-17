import { APP_NAME, APP_VERSION } from "@curriculum-craft/shared";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Briefcase,
  Cpu,
  Database,
  FileCode2,
  FileText,
  Kanban,
  RefreshCw,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { API_BASE_URL, fetchApiHealth } from "./lib/api";

const navItems = [
  { label: "Visão Geral", icon: Activity, active: true, milestone: "M1" },
  { label: "Currículos & LaTeX", icon: FileText, active: false, milestone: "M2" },
  { label: "Auditoria ATS", icon: ShieldCheck, active: false, milestone: "M3" },
  { label: "Vagas Tech", icon: Briefcase, active: false, milestone: "M4" },
  { label: "Candidaturas", icon: Kanban, active: false, milestone: "M4" },
  { label: "IA & FinOps", icon: Cpu, active: false, milestone: "M5" },
  { label: "Configurações", icon: Settings, active: false, milestone: "M5" },
];

export function App() {
  const healthQuery = useQuery({
    queryKey: ["api-health"],
    queryFn: fetchApiHealth,
    retry: 1,
    refetchInterval: 15_000,
  });

  const health = healthQuery.data;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5 pb-6 border-b border-slate-800">
            <div className="h-9 w-9 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
              <FileCode2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-semibold tracking-tight text-slate-100">{APP_NAME}</h1>
              <p className="text-xs text-slate-400">Local-First · v{APP_VERSION}</p>
            </div>
          </div>

          <nav className="mt-5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  disabled={!item.active}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition ${
                    item.active
                      ? "bg-indigo-500/15 text-indigo-200 border border-indigo-500/30 font-medium"
                      : "text-slate-500 cursor-not-allowed hover:bg-slate-800/30"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                    {item.milestone}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-400">
          <p className="font-medium text-slate-300">100% Local & Privado</p>
          <p className="mt-1 leading-relaxed">
            Sem cadastro. Seus currículos e histórico ficam somente nesta máquina.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-8 max-w-5xl">
        <header className="flex items-start justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
              Milestone M1 · Infraestrutura Local
            </span>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">
              Painel de Status do Ambiente
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Conectado à API local em <code className="text-slate-300">{API_BASE_URL}</code>
            </p>
          </div>

          <button
            type="button"
            onClick={() => void healthQuery.refetch()}
            disabled={healthQuery.isFetching}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 transition disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${healthQuery.isFetching ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </header>

        {healthQuery.isError && (
          <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
            <p className="font-medium">API local indisponível no momento</p>
            <p className="mt-1 text-amber-200/80">
              Inicie o backend com <code>pnpm dev:api</code> (ou <code>docker compose up</code>)
              para ver o status do PostgreSQL, motor LaTeX e provedor de IA.
            </p>
          </div>
        )}

        <section className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatusCard
            icon={<Activity className="h-4 w-4" />}
            label="Backend API"
            value={
              healthQuery.isLoading
                ? "Verificando..."
                : health
                  ? health.status === "ok"
                    ? "Online"
                    : "Degradado"
                  : "Offline"
            }
            tone={health?.status === "ok" ? "emerald" : healthQuery.isError ? "amber" : "slate"}
          />
          <StatusCard
            icon={<Database className="h-4 w-4" />}
            label="PostgreSQL 16"
            value={
              health
                ? health.database === "up"
                  ? "Conectado"
                  : health.database === "down"
                    ? "Indisponível"
                    : "Não configurado"
                : "—"
            }
            tone={
              health?.database === "up" ? "emerald" : health?.database === "down" ? "rose" : "slate"
            }
          />
          <StatusCard
            icon={<FileCode2 className="h-4 w-4" />}
            label="Motor LaTeX"
            value={health ? `${health.latexEngine} (sob demanda)` : "—"}
            tone="indigo"
          />
          <StatusCard
            icon={<Cpu className="h-4 w-4" />}
            label="Provedor de IA"
            value={
              health ? (health.aiProvider === "none" ? "Modo 0 tokens" : health.aiProvider) : "—"
            }
            tone="slate"
          />
        </section>

        <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/50 p-6">
          <h3 className="text-base font-semibold">Próximas entregas do MVP</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-300">
            <li>
              <strong className="text-indigo-300">M2:</strong> Gestão de múltiplos currículos,
              templates ATS em LaTeX, compilação sob demanda e Visão do Robô ATS.
            </li>
            <li>
              <strong className="text-indigo-300">M3:</strong> Auditoria ATS determinística (custo
              zero de tokens) e cobertura de palavras-chave com sinônimos tech.
            </li>
            <li>
              <strong className="text-indigo-300">M4:</strong> Busca de vagas tech (Remotive,
              Arbeitnow, Adzuna + importação manual) e funil de candidaturas com snapshots
              imutáveis.
            </li>
            <li>
              <strong className="text-indigo-300">M5:</strong> AI Gateway econômico (cache por hash,
              Budget Guard, Usage Ledger) e otimização ATS com diff revisável.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}

function StatusCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "emerald" | "amber" | "rose" | "indigo" | "slate";
}) {
  const toneStyles: Record<typeof tone, string> = {
    emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    rose: "border-rose-500/30 bg-rose-500/10 text-rose-300",
    indigo: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
    slate: "border-slate-800 bg-slate-900/60 text-slate-300",
  };

  return (
    <div className={`rounded-xl border p-4 ${toneStyles[tone]}`}>
      <div className="flex items-center gap-2 text-xs opacity-80">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-2 text-lg font-semibold tracking-tight">{value}</p>
    </div>
  );
}
