# CurriculumCraft

> Plataforma pessoal, **local-first** e open source para gerenciar múltiplos currículos em LaTeX/Markdown/PDF, maximizar compatibilidade com sistemas **ATS** com apoio de **IA econômica e honesta**, descobrir vagas de tecnologia via APIs legítimas e rastrear candidaturas — rodando 100% na sua própria máquina via Docker.

![Status](https://img.shields.io/badge/status-M5%20Cost--Aware%20AI%20Gateway%20Ready-brightgreen)
![CI](https://github.com/joaogabrielgs1/curriculum-craft/actions/workflows/ci.yml/badge.svg)
![License](https://img.shields.io/badge/license-Apache%202.0-green)
![Node](https://img.shields.io/badge/Node.js-22%20LTS-339933)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED)

---

## Por que o CurriculumCraft existe?

Quem busca vagas na área de tecnologia normalmente repete um fluxo fragmentado e propenso a erros: edita currículos soltos em ferramentas diferentes, tenta adivinhar o que sistemas **ATS (Applicant Tracking Systems)** rejeitam, copia descrições de vagas em chats de IA que frequentemente inventam experiências e perde o controle de qual versão do currículo enviou para cada empresa.

O **CurriculumCraft** resolve isso seguindo **4 princípios de engenharia**:

1. **Local-First e Privacidade Total:** Sem cadastro, sem login e sem servidores de terceiros guardando seus dados pessoais. Cada pessoa roda na própria máquina via Docker.
2. **ATS-First com LaTeX Real:** Múltiplos currículos independentes, compilação `.tex → .pdf` sob demanda em Docker (`TinyTeX`), verificação automática de 1 página e **"Visão do Robô ATS"** (extração real do texto linear do PDF compilado).
3. **Determinístico Primeiro, IA Sob Demanda (FinOps de IA):** Tudo que código resolve (auditoria estrutural ATS, contagem de páginas, verbos de ação, filtros de vagas e match básico) custa **zero tokens**. Quando a IA é acionada pelo usuário, há cache persistente por hash, estimativa de tokens, limites de orçamento (*Budget Guard*) e suporte a **BYOK (Gemini/OpenAI)** ou **Ollama 100% local**.
4. **Anti-Alucinação (*Human-in-the-Loop*):** A IA nunca inventa experiências, cargos ou métricas — e nunca altera seu currículo sem mostrar um *diff* (antes vs. depois) com justificativa para sua aprovação.

---

## Principais Funcionalidades (MVP v1.0)

- **Gestão de Múltiplos Currículos:** Crie, edite, clone e organize quantos currículos independentes precisar (áreas, idiomas e focos diferentes), com backup completo em JSON.
- **Compilação LaTeX Sob Demanda + Exportação:** Templates otimizados para ATS (`classic-harvard-ats` e `ultra-ats-linear`), compilação `.tex → .pdf` via Docker apenas quando você clicar em **Compilar**, exportação em `.pdf`, `.tex` e `.md`, alerta de página única e **Visão do Robô ATS**.
- **Motor ATS Determinístico (0 tokens):** Checagem de estrutura, datas, contatos, pronomes em 1ª pessoa, verbos de ação (PT-BR/EN) e cobertura de palavras-chave com dicionário de sinônimos tech.
- **Busca Legítima de Vagas Tech (Remoto / Brasil / Exterior):** Conectores plugáveis para APIs abertas/oficiais (Remotive, Arbeitnow e Adzuna opcional) + importação manual de qualquer vaga (LinkedIn, Indeed, Glassdoor, Gupy) sem scraping não autorizado.
- **Copiloto de IA Econômico:** Relatório de aderência em 3 estados (`✅ Atendido` / `⚠️ Relacionado` / `❌ Gap`), *talking points* para entrevistas, adaptação ATS com *diff* revisável e painel local de consumo de tokens (*AI Usage Ledger*).
- **Funil de Candidaturas com Snapshots Imutáveis:** Acompanhe cada vaga (`Salva → Aplicada → Entrevista → Oferta`) mantendo congelada a versão exata do currículo enviada naquela data.

---

## Stack Tecnológica

| Camada | Tecnologia |
| :--- | :--- |
| **Monorepo** | `pnpm` workspaces (`apps/api`, `apps/web`, `packages/shared`) |
| **Backend** | Node.js 22 LTS + TypeScript + **Fastify** + Zod (Monólito Modular / Ports & Adapters) |
| **Banco de Dados** | **PostgreSQL 16** (`pgvector` ready, em Docker) + **Drizzle ORM** |
| **Frontend** | React + Vite + TypeScript + Tailwind CSS + TanStack Query |
| **LaTeX / PDF / ATS** | **TinyTeX (`pdflatex`)** sob demanda no Docker + extrator de texto PDF (`unpdf`) |
| **Camada de IA** | AI Gateway próprio (Budget Guard, Hash Cache, Usage Ledger, Evals) com adaptadores `@google/genai` (Gemini), OpenAI e Ollama local |
| **Testes & CI** | Vitest + GitHub Actions |

---

## Documentação de Engenharia

Este repositório documenta toda a trajetória técnica do produto desde o dia 1:

- [Requisitos Funcionais, Regras de Negócio e RNFs](docs/requirements.md)
- [Arquitetura do Sistema, Fluxos e Modelagem de Dados](docs/architecture.md)
- [Roadmap e Milestones (M0 → M6)](docs/roadmap.md)
- [Registros de Decisão Arquitetural (ADRs)](docs/adr/README.md)
- [Guia de Contribuição, Branches e Commits](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

---

## Início Rápido

> **Status Atual:** **Milestone M5 (`v0.6.0`) concluída** — AI Gateway multi-provedor (Gemini `@google/genai`, OpenAI, Ollama local), FinOps (`ai_cache`, `BudgetGuard` HTTP `429`, **AI Usage Ledger**), Prompts versionados `v1`, Matriz 3 Estados, Tailoring ATS com diff lado a lado e suíte de *Evals* anti-alucinação integrados!

```bash
git clone https://github.com/joaogabrielgs1/curriculum-craft.git
cd curriculum-craft
cp .env.example .env
docker compose up --build
```

Após subir os containers:
- **Interface Web:** `http://localhost:5173`
- **API Healthcheck:** `http://localhost:3000/health`

*(Para habilitar IA 100% local com Ollama: `docker compose --profile local-ai up --build`.)*

---

## Créditos e Licença

Distribuído sob a licença **Apache 2.0**. Veja [LICENSE](LICENSE) e [NOTICE](NOTICE) para mais detalhes.

Templates LaTeX e referências de escrita ATS incluem adaptações inspiradas em [devcelio/resume-template](https://github.com/devcelio/resume-template) (Apache 2.0).
