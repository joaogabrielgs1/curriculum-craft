# Architecture Decision Records (ADRs)

Este diretório registra as decisões arquiteturais relevantes do **CurriculumCraft**, explicando o contexto, as alternativas consideradas e os trade-offs aceitos em cada escolha.

## Índice de ADRs

| ID | Decisão | Status | Data |
| :---: | :--- | :---: | :---: |
| [0001](0001-local-first-without-auth.md) | Aplicação Local-First de Uso Pessoal (sem Autenticação no MVP) | Aceita | 2026-12-15 |
| [0002](0002-monorepo-modular-monolith-fastify.md) | Monorepo TypeScript (`pnpm`) com Monólito Modular em Fastify e SPA React/Vite | Aceita | 2026-12-15 |
| [0003](0003-postgresql-drizzle-local-docker.md) | PostgreSQL 16 em Docker (`pgvector`) + Drizzle ORM como Persistência Local | Aceita | 2026-12-15 |
| [0004](0004-latex-on-demand-tinytex-ats.md) | Compilação LaTeX Sob Demanda via TinyTeX (`pdflatex`) no Docker + Validação ATS | Aceita | 2026-12-15 |
| [0005](0005-cost-aware-ai-gateway.md) | Arquitetura de IA *Cost-Aware* (Deterministic-First, Cache, Budget Guard e BYOK/Ollama) | Aceita | 2026-12-15 |
| [0006](0006-ethical-job-source-adapters.md) | Descoberta de Vagas via Conectores de APIs Oficiais + Entrada Manual (sem Scraping) | Aceita | 2026-12-15 |

---

## Template para Novas ADRs

```markdown
# ADR-XXXX: Título Curto da Decisão

- **Status:** Proposta | Aceita | Substituída por ADR-YYYY
- **Data:** AAAA-MM-DD

## Contexto
Qual problema ou restrição motivou esta decisão?

## Decisão
O que decidimos fazer de forma objetiva?

## Alternativas Consideradas
- **Alternativa A:** prós e contras
- **Alternativa B:** prós e contras

## Consequências
### Positivas
- ...
### Negativas / Trade-offs
- ...
```
