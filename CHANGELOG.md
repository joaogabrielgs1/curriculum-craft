# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto adota [Versionamento Semântico (SemVer)](https://semver.org/lang/pt-BR/).

---

## [Unreleased]

### Planejado (Milestone M4)
- `JobSourceProvider` (Adapter Pattern), importação manual com guarda SSRF e deduplicação (`dedup_hash`)
- Conectores legítimos de vagas tech: Remotive, Arbeitnow e Adzuna (opcional)
- Funil de candidaturas com criação automática de `resume_snapshots` imutáveis + interface Web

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
