# CurriculumCraft

> Plataforma pessoal, **local-first** e open source para gerenciar múltiplos currículos em LaTeX/Markdown/PDF, maximizar compatibilidade com sistemas **ATS** com apoio de **IA econômica e honesta**, descobrir vagas de tecnologia via APIs legítimas e rastrear candidaturas — rodando 100% na sua própria máquina via Docker.

![Release](https://img.shields.io/badge/release-v1.0.0%20MVP-brightgreen)
![CI](https://github.com/joaogabrielgs1/curriculum-craft/actions/workflows/ci.yml/badge.svg)
![License](https://img.shields.io/badge/license-Apache%202.0-green)
![Node](https://img.shields.io/badge/Node.js-22%20LTS-339933)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED)

---

## Por que o CurriculumCraft existe?

Quem busca vagas na área de tecnologia normalmente repete um fluxo fragmentado e propenso a erros: edita currículos soltos em ferramentas diferentes, tenta adivinhar o que sistemas **ATS (Applicant Tracking Systems)** rejeitam, copia descrições de vagas em chats de IA que frequentemente inventam experiências e perde o controle de qual versão do currículo enviou para cada empresa.

O **CurriculumCraft** resolve isso seguindo **4 princípios de engenharia**:

1. **Local-First e Privacidade Total:** Sem cadastro, sem login e sem servidores de terceiros guardando seus dados pessoais. Cada pessoa roda na própria máquina via Docker (`localhost`).
2. **ATS-First com LaTeX Real:** Múltiplos currículos independentes, compilação `.tex → .pdf` sob demanda em Docker (`TinyTeX`), verificação automática de 1 página e **"Visão do Robô ATS"** (extração real do texto linear do PDF compilado via `unpdf`).
3. **Determinístico Primeiro, IA Sob Demanda (FinOps de IA):** Tudo que código resolve (auditoria estrutural ATS, contagem de páginas, verbos de ação, sinônimos tech, filtros de vagas e ranking de currículos) custa **zero tokens**. Quando a IA é acionada pelo usuário, há prévia de custo, cache persistente SHA-256 (`ai_cache`), limites de orçamento (`BudgetGuard` HTTP `429`), **AI Usage Ledger** e suporte a **BYOK (Gemini / OpenAI)** ou **Ollama 100% local**.
4. **Anti-Alucinação (*Human-in-the-Loop*):** A IA nunca inventa experiências, cargos ou métricas — um guardrail determinístico rejeita métricas fabricadas ou evidências inexistentes, e nenhuma alteração é aplicada sem revisão de **diff lado a lado** pelo usuário criando uma nova versão derivada.

---

## Arquitetura & Fluxo do MVP (`v1.0.0`)

```mermaid
flowchart LR
  Web["Web UI (React + Vite + Tailwind)\nlocalhost:5173"] --> API["Fastify Modular Monolith\nlocalhost:3000"]
  API --> DB[("PostgreSQL 16\n(pgvector + Drizzle)")]
  API --> LaTeX["TinyTeX pdflatex\n(Sob Demanda + unpdf)"]
  API --> ATS["Motor ATS Determinístico\n(0 tokens)"]
  API --> Jobs["Conectores Éticos\n(Remotive · Arbeitnow · Adzuna)"]
  API --> AI["AI Gateway & FinOps\n(Cache SHA-256 · BudgetGuard 429 · Evals)"]
  AI -.->|"BYOK / Opcional"| Cloud["Gemini (@google/genai) / OpenAI"]
  AI -.->|"100% Local / USD 0"| Ollama["Ollama (profile local-ai)"]
```

---

## Principais Funcionalidades (`v1.0.0`)

| Área | Recursos Entregues | Doc Técnica |
| :--- | :--- | :--- |
| **Currículos & LaTeX** | Múltiplos currículos independentes, clonagem, backup JSON (`append`/`replace`), templates `classic-harvard-ats` (PT/EN) e `ultra-ats-linear`, compilação `.tex → .pdf` sob demanda, alerta de 1 página e **Visão do Robô ATS** | [resumes-and-latex.md](docs/features/resumes-and-latex.md) |
| **Motor ATS (0 tokens)** | Auditoria estrutural e linguística (datas, contatos, 1ª pessoa, voz passiva, verbos de ação PT/EN, métricas), cobertura de palavras-chave com dicionário de sinônimos tech e ranking do melhor currículo para cada vaga | [deterministic-ats.md](docs/features/deterministic-ats.md) |
| **Vagas & Candidaturas** | Conectores oficiais (**Remotive**, **Arbeitnow**, **Adzuna** opcional), importação manual com **guarda SSRF** e deduplicação (`dedup_hash`), funil de candidaturas e **`resume_snapshots` imutáveis** | [jobs-and-applications.md](docs/features/jobs-and-applications.md) |
| **AI Gateway & FinOps** | Multi-provedor (**Gemini** `@google/genai`, **OpenAI**, **Ollama local**), modo **0 tokens** com degradação graciosa, cache SHA-256, `BudgetGuard` (`429`), **AI Usage Ledger**, prompts `v1`, importação PDF/texto revisável, matriz 3 estados (`✅`/`⚠️`/`❌`), tailoring com diff lado a lado e *Evals* anti-alucinação | [ai-gateway-and-finops.md](docs/features/ai-gateway-and-finops.md) |

---

## Stack Tecnológica

| Camada | Tecnologia |
| :--- | :--- |
| **Monorepo** | `pnpm` workspaces (`apps/api`, `apps/web`, `packages/shared`) |
| **Backend** | Node.js 22 LTS + TypeScript + **Fastify** + Zod (Monólito Modular / Ports & Adapters) |
| **Banco de Dados** | **PostgreSQL 16** (`pgvector` ready, em Docker) + **Drizzle ORM** |
| **Frontend** | React 19 + Vite 8 + TypeScript + Tailwind CSS v4 + TanStack Query |
| **LaTeX / PDF / ATS** | **TinyTeX (`pdflatex`)** sob demanda no Docker + extrator de texto PDF (`unpdf`) |
| **Camada de IA** | AI Gateway próprio (`BudgetGuard`, Hash Cache, Usage Ledger, Evals) com adaptadores `@google/genai` (Gemini), OpenAI e Ollama local |
| **Testes & CI** | Vitest (61 testes automatizados: unitários, contrato, *Evals* e E2E a 0 tokens) + GitHub Actions |

---

## Guia de Instalação & Execução Local

### Opção 1: Docker Compose — Modo 0 Tokens (Recomendado para começar)

Funciona 100% offline/local **sem nenhuma chave de API**, incluindo PostgreSQL 16, compilação real de PDF com TinyTeX, auditoria ATS determinística, vagas e candidaturas:

```bash
git clone https://github.com/joaogabrielgs1/curriculum-craft.git
cd curriculum-craft
cp .env.example .env
docker compose up -d --build
```

Acesse:
- **Interface Web:** `http://localhost:5173`
- **API Healthcheck:** `http://localhost:3000/health`

Para rodar a validação E2E ao vivo contra a stack Docker (testando Postgres, TinyTeX, `unpdf`, ATS, SSRF guard e snapshots):

```bash
pnpm test:e2e:docker
```

### Opção 2: Habilitar IA via BYOK (Google Gemini ou OpenAI)

Edite seu `.env` local (nunca commitado no Git) adicionando apenas a chave do provedor escolhido e reinicie o container `api`:

```dotenv
# Exemplo com Google Gemini (https://aistudio.google.com/)
AI_DEFAULT_PROVIDER=gemini
GEMINI_API_KEY=sua_chave_aqui
AI_GEMINI_ECO_MODEL=gemini-3.5-flash-lite
AI_GEMINI_STRONG_MODEL=gemini-4-hydrogen
AI_DAILY_TOKEN_LIMIT=50000
AI_MONTHLY_BUDGET_USD=2.00
```

Você também pode ajustar o provedor ativo, modelos e tetos de gasto diretamente na aba **Configurações** da interface Web.

### Opção 3: IA 100% Local e Gratuita com Ollama (USD 0,00)

```bash
docker compose --profile local-ai up -d --build
docker exec -it curriculumcraft-ollama ollama pull llama3.2
```

Em seguida, selecione **Ollama Local** na aba **Configurações** da interface Web e clique em **Testar conexão ativa**.

### Desenvolvimento Local (sem Docker)

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

---

## Documentação de Engenharia

Este repositório documenta toda a trajetória técnica do produto desde o dia 1:

- [Documentação Técnica por Módulo (`docs/features/`)](docs/features/README.md)
- [Requisitos Funcionais, Regras de Negócio e RNFs](docs/requirements.md)
- [Arquitetura do Sistema, Fluxos e Modelagem de Dados](docs/architecture.md)
- [Roadmap e Milestones (`M0` → `M6`)](docs/roadmap.md)
- [Registros de Decisão Arquitetural (`ADRs 0001–0006`)](docs/adr/README.md)
- [Guia de Contribuição, Branches e Commits](CONTRIBUTING.md)
- [Changelog (`v0.1.0` → `v1.0.0`)](CHANGELOG.md)

---

## Créditos e Licença

Distribuído sob a licença **Apache 2.0**. Veja [LICENSE](LICENSE) e [NOTICE](NOTICE) para mais detalhes.

Templates LaTeX e referências de escrita ATS incluem adaptações inspiradas em [devcelio/resume-template](https://github.com/devcelio/resume-template) (Apache 2.0).
