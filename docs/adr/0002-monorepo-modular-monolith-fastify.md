# ADR-0002: Monorepo TypeScript (`pnpm`) com Monólito Modular em Fastify e SPA React/Vite

- **Status:** Aceita
- **Data:** 2026-12-15

## Contexto
O projeto tem dois objetivos simultâneos: entregar um produto real robusto e servir de plataforma prática de aprendizado em **Backend Engineering** e **AI Engineering** com foco em ecossistema Node.js/TypeScript e Docker. Precisamos de uma arquitetura limpa, tipada de ponta a ponta e sem complexidade prematura de microserviços.

## Decisão
Adotar um **monorepo com `pnpm` workspaces** contendo:
- `apps/api`: Backend em **Node.js 22 LTS + TypeScript + Fastify + Zod**, organizado como **Monólito Modular** com padrão **Ports & Adapters** (`domain`, `application`, `ports`, `infrastructure`, `http`).
- `apps/web`: Frontend SPA em **React + Vite + TypeScript + Tailwind CSS + TanStack Query**.
- `packages/shared`: Contratos e schemas **Zod** compartilhados entre API e Web.

## Alternativas Consideradas
- **NestJS no Backend:** Muito popular em empresas, porém mais verboso e opinativo; Fastify permite construir explicitamente as fronteiras de arquitetura limpa e injeção de dependências com menos abstrações ocultas.
- **Next.js Full-Stack:** Excelente para aplicações públicas com SEO/SSR, mas desnecessário para uma ferramenta 100% `localhost`, além de misturar responsabilidades entre front e back.
- **Microserviços (Node + Python/FastAPI) desde o MVP:** Aumentaria o custo operacional no Docker Compose e a complexidade de deploy/testes sem necessidade imediata; TypeScript atende plenamente a orquestração de LLMs, schemas estruturados e testes.

## Consequências
### Positivas
- Fonte única de verdade para contratos HTTP e validações (`packages/shared`).
- Domínio desacoplado de frameworks, permitindo testes rápidos e determinísticos com Vitest.
- Fronteiras claras por módulo facilitam extrair um serviço especializado (inclusive em Python para ML/NLP) no futuro, se necessário.

### Negativas / Trade-offs
- Exige disciplina na organização dos módulos no Fastify, já que o framework não impõe estrutura rígida como o NestJS.
