import type {
  AiProvider,
  AiProviderRuntimeStatus,
  UpdateAppSettingsInput,
} from "@curriculum-craft/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Cpu, KeyRound, PlugZap, Save, ShieldAlert, Sliders } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiRequestError, fetchSettings, testAiConnection, updateSettings } from "../../lib/api";

const PROVIDER_LABELS: Record<AiProvider, { title: string; subtitle: string }> = {
  none: {
    title: "Modo 0 Tokens (Desativado)",
    subtitle: "Usa apenas motor ATS determinístico, LaTeX e APIs de vagas — custo zero garantido.",
  },
  gemini: {
    title: "Google Gemini (BYOK)",
    subtitle:
      "SDK oficial @google/genai com modelos econômicos (gemini-3.5-flash-lite / gemini-4-hydrogen).",
  },
  openai: {
    title: "OpenAI (BYOK)",
    subtitle: "Compatível com gpt-4o-mini (eco) e gpt-4o / gpt-4.1 (strong).",
  },
  ollama: {
    title: "Ollama Local (Gratuito)",
    subtitle: "Roda 100% na sua máquina (llama3.2 / qwen2.5:14b) a custo USD 0,00.",
  },
};

export function SettingsView() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: fetchSettings,
  });

  const [provider, setProvider] = useState<AiProvider>("none");
  const [ecoModel, setEcoModel] = useState("gemini-3.5-flash-lite");
  const [strongModel, setStrongModel] = useState("gemini-4-hydrogen");
  const [dailyTokenLimit, setDailyTokenLimit] = useState(50_000);
  const [monthlyBudgetUsd, setMonthlyBudgetUsd] = useState(2);
  const [cacheEnabled, setCacheEnabled] = useState(true);
  const [targetRolesText, setTargetRolesText] = useState("");
  const [technologiesText, setTechnologiesText] = useState("");
  const [locationsText, setLocationsText] = useState("Brasil, Remote");

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const s = settingsQuery.data?.settings;
    if (!s) return;
    setProvider(s.defaultAiProvider);
    setEcoModel(s.ecoModel);
    setStrongModel(s.strongModel);
    setDailyTokenLimit(s.dailyTokenLimit);
    setMonthlyBudgetUsd(s.monthlyBudgetUsd);
    setCacheEnabled(s.cacheEnabled);
    setTargetRolesText(s.jobSearchPreferences.targetRoles.join(", "));
    setTechnologiesText(s.jobSearchPreferences.technologies.join(", "));
    setLocationsText(s.jobSearchPreferences.locations.join(", "));
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (payload: UpdateAppSettingsInput) => updateSettings(payload),
    onSuccess: () => {
      setErrorMessage(null);
      setStatusMessage("Configurações salvas localmente no banco de dados.");
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
      void queryClient.invalidateQueries({ queryKey: ["api-health"] });
      void queryClient.invalidateQueries({ queryKey: ["ai-ledger"] });
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(err instanceof Error ? err.message : "Erro ao salvar configurações.");
    },
  });

  const testMutation = useMutation({
    mutationFn: testAiConnection,
    onSuccess: (res) => {
      setErrorMessage(null);
      setStatusMessage(res.result.message);
      void queryClient.invalidateQueries({ queryKey: ["ai-ledger"] });
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(
        err instanceof ApiRequestError
          ? `${err.code}: ${err.message}`
          : err instanceof Error
            ? err.message
            : "Falha ao testar conexão com o provedor.",
      );
    },
  });

  const providers: AiProviderRuntimeStatus[] = settingsQuery.data?.providers ?? [];

  function applyProviderPreset(nextProvider: AiProvider) {
    setProvider(nextProvider);
    const runtime = providers.find((p) => p.provider === nextProvider);
    if (runtime) {
      setEcoModel(runtime.recommendedEcoModel);
      setStrongModel(runtime.recommendedStrongModel);
    }
  }

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const splitCsv = (val: string) =>
      val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    saveMutation.mutate({
      defaultAiProvider: provider,
      ecoModel: ecoModel.trim(),
      strongModel: strongModel.trim(),
      dailyTokenLimit: Math.max(0, Number(dailyTokenLimit) || 0),
      monthlyBudgetUsd: Math.max(0, Number(monthlyBudgetUsd) || 0),
      cacheEnabled,
      jobSearchPreferences: {
        targetRoles: splitCsv(targetRolesText),
        technologies: splitCsv(technologiesText),
        workModes: settingsQuery.data?.settings.jobSearchPreferences.workModes ?? ["remote"],
        seniorities: settingsQuery.data?.settings.jobSearchPreferences.seniorities ?? [],
        locations: splitCsv(locationsText),
      },
    });
  }

  return (
    <div className="max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
            Milestone M5 · Governança & BYOK
          </span>
          <h2 className="mt-2.5 text-2xl font-semibold tracking-tight">
            Configurações de IA & FinOps
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Escolha seu provedor (BYOK via <code>.env</code> ou Ollama local), ajuste model tiering
            e defina tetos de gasto para proteção automática (HTTP 429).
          </p>
        </div>

        <button
          type="button"
          onClick={() => testMutation.mutate()}
          disabled={testMutation.isPending}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 transition disabled:opacity-50"
        >
          <PlugZap className="h-4 w-4 text-emerald-400" />
          {testMutation.isPending ? "Testando..." : "Testar conexão ativa"}
        </button>
      </header>

      <div aria-live="polite" className="space-y-2">
        {statusMessage && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Provider Selector */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-indigo-400" />
            <h3 className="font-medium text-slate-100">Provedor de IA</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(["none", "gemini", "openai", "ollama"] as AiProvider[]).map((id) => {
              const runtime = providers.find((p) => p.provider === id);
              const selected = provider === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyProviderPreset(id)}
                  className={`text-left rounded-xl border p-4 transition ${
                    selected
                      ? "border-indigo-400/60 bg-indigo-500/15"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm text-slate-100">
                      {PROVIDER_LABELS[id].title}
                    </span>
                    {id === "none" ? (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                        Sempre ativo
                      </span>
                    ) : runtime?.configured ? (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Configurado
                      </span>
                    ) : (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        Sem chave no .env
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                    {PROVIDER_LABELS[id].subtitle}
                  </p>
                  {runtime && (
                    <p className="mt-2 text-[11px] text-slate-500 flex items-center gap-1.5">
                      <KeyRound className="h-3 w-3 shrink-0" />
                      {runtime.endpointOrHint}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Model Tiering & Budget Guardrails */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-indigo-400" />
            <h3 className="font-medium text-slate-100">Model Tiering & Budget Guardrails</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="eco-model"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Modelo Econômico (<code>eco</code> — padrão para extração, importação e match)
              </label>
              <input
                id="eco-model"
                type="text"
                value={ecoModel}
                onChange={(e) => setEcoModel(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="strong-model"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Modelo Avançado (<code>strong</code> — sob demanda para tailoring ATS)
              </label>
              <input
                id="strong-model"
                type="text"
                value={strongModel}
                onChange={(e) => setStrongModel(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="daily-token-limit"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Limite Diário de Tokens (0 = sem bloqueio por token)
              </label>
              <input
                id="daily-token-limit"
                type="number"
                min={0}
                step={1000}
                value={dailyTokenLimit}
                onChange={(e) => setDailyTokenLimit(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="monthly-budget-usd"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Teto Mensal Estimado em USD (bloqueia com HTTP 429 ao atingir 100%)
              </label>
              <input
                id="monthly-budget-usd"
                type="number"
                min={0}
                step={0.5}
                value={monthlyBudgetUsd}
                onChange={(e) => setMonthlyBudgetUsd(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-300 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={cacheEnabled}
              onChange={(e) => setCacheEnabled(e.target.checked)}
              className="rounded border-slate-600 bg-slate-950 text-indigo-500"
            />
            <span>
              Ativar <strong>Cache Persistente por Hash SHA-256</strong> (reutiliza respostas
              idênticas a custo USD 0,00)
            </span>
          </label>
        </section>

        {/* Job Preferences */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
          <h3 className="font-medium text-slate-100">
            Preferências de Busca de Vagas (separadas por vírgula)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="pref-roles"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Cargos alvo
              </label>
              <input
                id="pref-roles"
                type="text"
                placeholder="Backend Engineer, AI Engineer"
                value={targetRolesText}
                onChange={(e) => setTargetRolesText(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="pref-tech"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Tecnologias
              </label>
              <input
                id="pref-tech"
                type="text"
                placeholder="Node.js, TypeScript, PostgreSQL, Docker"
                value={technologiesText}
                onChange={(e) => setTechnologiesText(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pref-loc" className="block text-xs font-medium text-slate-300 mb-1.5">
                Localizações
              </label>
              <input
                id="pref-loc"
                type="text"
                placeholder="Brasil, Remote, LATAM"
                value={locationsText}
                onChange={(e) => setLocationsText(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? "Salvando..." : "Salvar Configurações"}
          </button>
        </div>
      </form>
    </div>
  );
}
