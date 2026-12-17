# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto adota [Versionamento Semântico (SemVer)](https://semver.org/lang/pt-BR/).

---

## [Unreleased]

### Planejado (Milestone M2)
- CRUD completo de múltiplos currículos independentes, clonagem e backup JSON
- Gerador determinístico `JSON → .tex` / `.md` (`classic-harvard-ats` e `ultra-ats-linear`)
- Compilação LaTeX sob demanda com TinyTeX no Docker + Visão do Robô ATS (`pageCount`)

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
