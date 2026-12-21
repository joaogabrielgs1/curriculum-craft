# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto adota [Versionamento Semântico (SemVer)](https://semver.org/lang/pt-BR/).

---

## [Unreleased]

### Backlog Pós-MVP (`v1.1` / `v2.0`)
- Geração de cartas de apresentação (*Cover Letters*) contextualizadas
- Busca semântica local com embeddings utilizando `pgvector`
- Conectores públicos adicionais (Greenhouse, Lever, Ashby)

---

## [1.0.0] - 2026-12-20

### Lançamento Oficial do MVP (Milestone M6 — E2E, Docs & Release)
- **Suíte E2E completa (`apps/api/src/e2e-journey.test.ts`)** validando no CI a jornada ponta a ponta em dois modos: **Modo 0 Tokens** (`AI_DEFAULT_PROVIDER=none`, degradação graciosa total) e **Modo Completo com IA & FinOps** (cache hit SHA-256 a custo zero, diffs aprovados gerando versão derivada e snapshot imutável)
- **Validador E2E ao vivo em Docker (`scripts/e2e-docker.mjs` / `pnpm test:e2e:docker`)** testando stack Docker limpa (`PostgreSQL 16` + `TinyTeX pdflatex` + `unpdf` + `Nginx` Web UI)
- **Documentação técnica modular (`docs/features/`)** detalhando arquitetura, decisões, contratos HTTP e guardrails de cada módulo (`resumes-and-latex.md`, `deterministic-ats.md`, `jobs-and-applications.md`, `ai-gateway-and-finops.md`)
- Revisão final do `README.md` com capturas de tela reais da aplicação e guia completo de instalação local (Docker, BYOK Gemini/OpenAI e Ollama)
- Versão consolidada para **`1.0.0`** em todo o monorepo (`@curriculum-craft/shared`, `@curriculum-craft/api`, `@curriculum-craft/web`)

---

## [0.6.0] - 2026-12-20

### Adicionado (Milestone M5 — Cost-Aware AI Gateway & Tailoring)
- Módulo `settings` (`GET/PATCH /api/v1/settings`) para persistência local de provedor de IA, Model Tiering (`eco`/`strong`), tetos de orçamento e preferências de busca sem expor chaves de API
- Módulo `ai` (`LLMProviderPort`) com adaptadores para **Google Gemini** (via `@google/genai` Interactions API com Structured Outputs), **OpenAI** e **Ollama local** (USD 0,00) + degradação graciosa em modo `none` (`503 AI_DISABLED`)
- Camada **AI FinOps**: cache persistente por hash SHA-256 (`ai_cache`, hit a 0 tokens), `BudgetGuard` com bloqueio automático HTTP `429 AI_BUDGET_EXCEEDED`, prévia de estimativa (`POST /api/v1/ai/estimate`), limpeza de cache e **AI Usage Ledger** (`GET /api/v1/ai/ledger` / `ai_usage_logs`)
- Prompt Registry versionado (`v1`) para extração estruturada de vagas (`extract_job@v1`), importação assistida de currículos em texto/Markdown/PDF via `unpdf` (`import_resume@v1`), matriz de compatibilidade em 3 estados (`match_job@v1` persistido em `ats_analyses`) e tailoring ATS com diffs revisáveis e `requiresUserMetric` (`tailor_resume@v1` + `POST /api/v1/ai/tailor-resume/apply`)
- Guardrails determinísticos anti-alucinação (bloqueio de evidências inventadas, métricas fabricadas e *keyword stuffing*) validados por testes de contrato com `MockLLMProvider` e suíte de *Evals* (0 tokens pagos no CI)
- Telas Web **IA & FinOps** (`AiFinopsHub`: Match 3 Estados, revisão de diff lado a lado, extração de vagas, importação com revisão humana e AI Usage Ledger) e **Configurações** (`SettingsView`) habilitadas no menu principal

---

## [0.5.0] - 2026-12-20

### Adicionado (Milestone M4 — Tech Jobs & Application Tracker)
- Módulo `jobs` (Ports & Adapters): interface `JobSourceProvider`, importação manual de qualquer vaga com **guarda SSRF** (bloqueio de loopback, RFC1918, metadados cloud e protocolos não-HTTP), extração automática de stack (0 tokens) e deduplicação via `dedup_hash`
- Conectores oficiais e legítimos para vagas tech: **Remotive** (remoto global), **Arbeitnow** (tech/internacional) e **Adzuna** (opcional via chave gratuita — cobertura Brasil `br` e exterior) com tolerância a falhas parciais
- Módulo `applications` com funil completo de status (`saved` → `archived`), histórico de movimentações (`status_history`) e congelamento automático de **`resume_snapshots` imutáveis** (preservados mesmo após editar ou excluir o currículo original)
- Telas Web **Vagas Tech** (`JobsExplorer`) e **Candidaturas** (`ApplicationsTracker`) com modal nativo `<dialog>` para inspecionar o snapshot exato enviado

---

## [0.4.0] - 2026-12-19

### Adicionado (Milestone M3 — Deterministic ATS Engine)
- Auditoria ATS determinística (0 tokens) cobrindo contatos/links, resumo, seções obrigatórias, consistência de datas, 1ª pessoa, voz passiva, verbos de ação (PT-BR/EN), métricas quantificáveis e contagem de páginas (`POST /api/v1/ats/audit/:resumeId` e `/audit-preview`)
- Motor determinístico de palavras-chave ATS com dicionário de sinônimos tech (`PostgreSQL`/`Postgres`, `Kubernetes`/`K8s`, `Node.js`/`NodeJS`, `C#`, `.NET`, `CI/CD`, `LLMs`, `RAG`), alertas de termo literal e ranking automático do melhor currículo cadastrado para uma vaga (`POST /api/v1/ats/match/:resumeId` e `/rank-resumes`)
- Dashboard Web **Auditoria ATS** (`AtsDashboard`) exibindo score `0–100`, alertas priorizados, ranking comparativo de currículos e badges de palavras-chave encontradas, sinônimos e gaps

---

## [0.3.0] - 2026-12-19

### Adicionado (Milestone M2 — Resumes & LaTeX ATS Engine)
- Módulo `resumes` (Ports & Adapters) com CRUD de múltiplos currículos independentes, clonagem isolada (`parent_resume_id`) e exportação/importação de backup JSON (`append` e `replace` transacional)
- Geradores determinísticos `JSON → .tex` e `.md` (0 tokens) com sanitizador rigoroso de caracteres especiais LaTeX e dois templates otimizados para ATS: `classic-harvard-ats` (PT-BR/EN, inspirado no `devcelio/resume-template` + `\pdfgentounicode=1`) e `ultra-ats-linear` (zero tabelas)
- Camada **TinyTeX (`pdfTeX`)** no `apps/api/Dockerfile` + `LatexCompilerPort` seguro (`execFile`, `-no-shell-escape`, pasta temporária isolada, timeout 15s) e parser amigável de erros LaTeX (`422` com linha e dica)
- Extração determinística do texto linear do PDF via `unpdf` (**Visão do Robô ATS**) + contagem de páginas (`pageCount`) e alerta inteligente de 1 página (`POST /compile` e `GET /ats-preview`)
- Interface Web completa (`ResumeStudio`) com gerenciamento de múltiplos currículos, formulário estruturado, editor `.tex` opcional, botão explícito **Compilar PDF**, preview do PDF, aba **Visão do Robô ATS**, downloads (`.pdf`/`.tex`/`.md`) e backup JSON

---

## [0.2.0] - 2026-12-17

### Adicionado (Milestone M1 — Monorepo, Docker & Local DB)
- Monorepo `pnpm` (`packages/shared`, `apps/api`, `apps/web`) com TypeScript strict, ESLint, Prettier, `.gitattributes` (`eol=lf`) e Vitest
- Contratos compartilhados em Zod (`packages/shared`) para currículos, vagas, candidaturas, relatórios ATS/IA e configurações de FinOps
- Backend Fastify (`apps/api`) com validação *fail-fast* de `.env` (Zod), error handler global, *graceful shutdown* e endpoints `GET /health` e `GET /api/v1/info`
- Persistência local em **PostgreSQL 16 (`pgvector`)** via Docker Compose + **Drizzle ORM** com schema e migration SQL inicial das 8 tabelas
- Interface Web inicial (`apps/web`) em React + Vite + Tailwind CSS + TanStack Query exibindo o status ao vivo da API, PostgreSQL, motor LaTeX e provedor de IA
- `Dockerfile`s multi-stage (`apps/api` com migration automática no startup e `apps/web` servido via Nginx) + `docker-compose.yml` completo (incluindo profile opcional `local-ai` com Ollama)
- Pipeline de integração contínua no GitHub Actions (`.github/workflows/ci.yml`) rodando `build`, `typecheck`, `lint`, `format:check` e `test`

---

## [0.1.0] - 2026-12-15

### Adicionado (Milestone M0 — Fundação & Documentação)
- Estrutura inicial do repositório `CurriculumCraft` com licença Apache 2.0 e arquivo `NOTICE`
- Especificação completa de requisitos funcionais, regras de negócio e requisitos não funcionais (`docs/requirements.md`)
- Documentação de arquitetura modular, diagramas de fluxo (IA econômica + compilação LaTeX sob demanda) e modelagem relacional (`docs/architecture.md`)
- Roadmap incremental dividido em Milestones `M0` a `M6` (`docs/roadmap.md`)
- Registros iniciais de Decisão Arquitetural (`docs/adr/0001` a `0006`)
- Templates de Issues e Pull Request em `.github/`
- Guia de contribuição, convenções de commit e `.env.example` documentado
