# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto adota [Versionamento Semântico (SemVer)](https://semver.org/lang/pt-BR/).

---

## [Unreleased]

### Planejado (Milestone M1)
- Setup do monorepo `pnpm` (`apps/api`, `apps/web`, `packages/shared`)
- Docker Compose com PostgreSQL 16 (`pgvector`), API Fastify e Frontend React/Vite
- Migrations iniciais com Drizzle ORM e pipeline de CI no GitHub Actions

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
