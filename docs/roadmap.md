# Roadmap de Desenvolvimento — CurriculumCraft

O desenvolvimento do **CurriculumCraft** é organizado em **7 Milestones incrementais (`M0` a `M6`)**. Cada milestone gera uma entrega funcional, testada e versionada no GitHub até a release `v1.0.0`.

---

## Milestone M0 — Fundação, Documentação & GitHub Setup (`v0.1.0`)
**Objetivo:** Estabelecer toda a engenharia documental, decisões arquiteturais e padrões do repositório antes do primeiro código.

- [x] Inicializar repositório Git (`main`), `.gitignore`, `.env.example`, `LICENSE` (Apache-2.0) e `NOTICE`
- [x] Documentar requisitos (`docs/requirements.md`), arquitetura (`docs/architecture.md`) e roadmap (`docs/roadmap.md`)
- [x] Registrar ADRs iniciais (`0001` a `0006`) em `docs/adr/`
- [x] Criar templates de Issue e Pull Request (`.github/`) e guia `CONTRIBUTING.md`
- [x] Publicar repositório no GitHub e criar Milestones/Issues iniciais

---

## Milestone M1 — Monorepo, Docker Compose & Banco Local (`v0.2.0`)
**Objetivo:** Garantir que a aplicação completa suba localmente com `docker compose up` + CI verde no GitHub Actions.

- [x] **Issue #1:** Configurar monorepo `pnpm` (`apps/api`, `apps/web`, `packages/shared`), TypeScript, ESLint, Prettier e Vitest
- [x] **Issue #3:** Definir schemas Zod compartilhados base em `packages/shared` (Currículo, Vaga, ATS, Configurações)
- [x] **Issue #5:** Criar skeleton do backend Fastify (`apps/api`) com validação de `.env`, logger estruturado e `/health`
- [x] **Issue #7:** Configurar PostgreSQL 16 (`pgvector`) + Drizzle ORM + schema e migrations iniciais das 8 tabelas
- [x] **Issue #9:** Criar shell inicial do frontend (`apps/web`) em React + Vite + Tailwind + TanStack Query
- [x] **Issue #11:** Configurar `Dockerfile`s, `docker-compose.yml` completo (`db`, `api`, `web`, profile `local-ai` Ollama) e workflow `.github/workflows/ci.yml`

---

## Milestone M2 — Múltiplos Currículos & Motor LaTeX/PDF ATS (`v0.3.0`)
**Objetivo:** Permitir criar, editar, clonar currículos, compilar `.tex → .pdf` sob demanda e validar a leitura ATS do PDF.

- [x] **Issue #15:** Implementar módulo `resumes` (CRUD completo de múltiplos currículos independentes + clonagem + backup JSON)
- [x] **Issue #16:** Criar gerador determinístico `JSON → .tex` e `.md` com sanitizador LaTeX e templates `classic-harvard-ats` (PT/EN) e `ultra-ats-linear`
- [x] **Issue #17:** Configurar `TinyTeX (pdflatex)` no Dockerfile da API e implementar `LatexCompilerPort` (compilação sob demanda, `-no-shell-escape`, timeout e parser de erros)
- [x] **Issue #18:** Implementar extração pós-compilação do PDF (**Visão do Robô ATS** + `pageCount` com alerta de 1 página)
- [x] **Issue #19:** Construir telas Web de gestão de currículos (formulário estruturado, editor `.tex` opcional, botão **Compilar PDF**, preview do PDF e aba Visão do Robô ATS)

---

## Milestone M3 — Motor ATS Determinístico (Custo Zero) (`v0.4.0`)
**Objetivo:** Entregar inteligência ATS real sem gastar um único token de IA.

- [x] **Issue #20:** Implementar Auditoria ATS estrutural determinística (seções, datas, contatos, 1ª pessoa/voz passiva, verbos de ação PT/EN, métricas e páginas)
- [x] **Issue #21:** Implementar motor de cobertura de palavras-chave ATS com dicionário de sinônimos tech e ranking de melhor currículo para uma vaga
- [x] **Issue #22:** Criar suíte abrangente de testes unitários no domínio ATS e interface Web para visualização do relatório determinístico

---

## Milestone M4 — Vagas Tech (APIs Oficiais) & Funil de Candidaturas (`v0.5.0`)
**Objetivo:** Descobrir/importar vagas de tecnologia (Remoto / Brasil / Exterior) e gerenciar candidaturas com snapshots imutáveis.

- [x] **Issue #23:** Definir `JobSourceProvider` (Adapter Pattern) e implementar importação manual (texto/URL com proteção SSRF) + deduplicação (`dedup_hash`)
- [x] **Issue #24:** Implementar conectores oficiais/abertos: Remotive, Arbeitnow e Adzuna (opcional via chave gratuita) com filtros tech
- [x] **Issue #25:** Implementar módulo `applications` (funil de status, notas, histórico) + criação automática de `resume_snapshots` imutáveis ao aplicar
- [x] **Issue #26:** Construir interface Web de busca/importação de vagas e quadro/lista de candidaturas

---

## Milestone M5 — AI Gateway Econômico & Tailoring ATS (`v0.6.0`)
**Objetivo:** Construir a camada de Engenharia de IA com controle total de custos, observabilidade e zero alucinação.

- [x] **Issue #29:** Implementar `AI Gateway` (`LLMProviderPort` para Gemini `@google/genai`, OpenAI e Ollama local + API/tela de configurações e teste de conexão)
- [x] **Issue #30:** Implementar FinOps de IA: Cache persistente por hash (`ai_cache`), `BudgetGuard` (teto diário/mensal HTTP `429`), prévia de estimativa de tokens, Model Tiering e **AI Usage Ledger**
- [x] **Issue #31:** Implementar Prompt Registry versionado (`v1`) + extração estruturada de vaga colada e importação de currículo (PDF/texto → JSON revisável)
- [x] **Issue #32:** Implementar Relatório de Compatibilidade IA em 3 estados (`✅ Atendido` / `⚠️ Relacionado` / `❌ Gap`) + *talking points* para entrevistas
- [x] **Issue #33:** Implementar Otimização ATS com visualização de **Diff (Antes → Depois + Justificativa)** e aprovação item a item (*Human-in-the-Loop*)
- [x] **Issue #34:** Criar testes de contrato com mocks determinísticos, suíte de *Evals* anti-alucinação e interface Web **IA & FinOps** / **Configurações**

---

## Milestone M6 — Polimento, Testes E2E & Release `v1.0.0`
**Objetivo:** Validar toda a jornada ponta a ponta em container limpo e entregar o projeto publicado com documentação completa.

- [ ] **Issue #36:** Testes E2E da jornada completa em Docker limpo (com e sem IA configurada)
- [ ] **Issue #38:** Documentação técnica final de cada módulo (`docs/features/`), capturas de tela/GIFs no `README.md`, `CHANGELOG.md` e tag `v1.0.0`

---

## Backlog Pós-MVP (`v1.1` / `v2.0`)

- Geração de Cartas de Apresentação (*Cover Letters*) contextualizadas por vaga e currículo.
- Busca semântica com embeddings locais utilizando `pgvector` (já provisionado no Postgres).
- Rotina agendada local para descoberta recorrente de novas vagas compatíveis.
- Conectores adicionais para quadros públicos de ATS (Greenhouse, Lever, Ashby).
- Plano de desenvolvimento de carreira consolidando *skill gaps* recorrentes das vagas salvas.
- Extensão de navegador para enviar vagas do LinkedIn/Indeed para o `localhost` com 1 clique.
- Versão em inglês do `README.md` (`README.en.md`) para portfólio internacional.
