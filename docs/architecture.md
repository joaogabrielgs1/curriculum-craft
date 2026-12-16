# Arquitetura do Sistema — CurriculumCraft

Este documento descreve a arquitetura de software, os fluxos críticos e a modelagem de dados do **CurriculumCraft** para o MVP `v1.0.0`. As justificativas detalhadas das principais decisões técnicas estão registradas em [`docs/adr/`](adr/README.md).

---

## 1. Visão Geral da Stack

- **Monorepo:** `pnpm` workspaces (`apps/api`, `apps/web`, `packages/shared`)
- **Backend (`apps/api`):** Node.js 22 LTS + TypeScript + **Fastify** + Zod (Monólito Modular com *Ports & Adapters*)
- **Persistência Local:** **PostgreSQL 16** (imagem `pgvector/pgvector:pg16` em Docker) + **Drizzle ORM** + volume local `./data/pdfs`
- **Frontend (`apps/web`):** React + Vite + TypeScript + Tailwind CSS + TanStack Query
- **Compilação LaTeX / ATS:** **TinyTeX (`pdflatex` + `\pdfgentounicode=1`)** no Docker com compilação sob demanda + extrator de texto PDF (`pdf-parse` / `pdfjs-dist`)
- **Camada de IA:** AI Gateway próprio (Budget Guard, Hash Cache, Prompt Registry, Usage Ledger) + Vercel AI SDK (Gemini, OpenAI, Ollama)
- **Vagas:** `JobSourceProvider` (Importação Manual + Remotive + Arbeitnow + Adzuna opcional)
- **Testes & CI:** Vitest + GitHub Actions

---

## 2. Arquitetura de Containers e Módulos

```mermaid
flowchart LR
    User["Usuário (Navegador)"] --> Web["Container: apps/web\nReact + Vite + Tailwind\n(localhost:5173)"]
    Web -->|"REST API (JSON)"| Api["Container: apps/api\nNode 22 + Fastify + TS\n(localhost:3000)"]

    subgraph ApiBox["Backend Modular (apps/api)"]
        direction TB
        ModResumes["Módulo Resumes\n(CRUD + Clones + Snapshots)"]
        ModDocs["Módulo Documents\n(Gerador .tex/.md + TinyTeX CLI + PDF Text Check)"]
        ModAts["Módulo ATS Engine\n(Regras Determinísticas + Keyword Match)"]
        ModJobs["Módulo Jobs & Applications\n(Adapters de APIs + Funil)"]
        ModAi["Módulo AI Gateway\n(Budget Guard + Cache + Prompts + Ledger)"]
    end

    Api --- ApiBox
    Api -->|"Drizzle ORM (SQL/JSONB)"| Db[("Container: postgres\nPostgreSQL 16 + pgvector\nVolume Local Persistente")]

    ModAi -.->|"Sob demanda (BYOK)"| CloudAI["APIs de IA\n(Gemini / OpenAI)"]
    ModAi -.->|"Opcional 100% Local"| Ollama["Container opcional: Ollama\n(profile: local-ai)"]
    ModJobs -.->|"Sob demanda (APIs oficiais)"| JobAPIs["Remotive / Arbeitnow / Adzuna"]
```

---

## 3. Arquitetura Interna do Backend (Ports & Adapters)

Cada módulo em `apps/api/src/modules/<modulo>/` segue fronteiras explícitas para manter o domínio puro, desacoplado e facilmente testável:

```text
apps/api/src/modules/<modulo>/
├── domain/          # Entidades e lógica determinística pura (sem framework/IO)
├── application/     # Casos de uso (orquestração de domínio e portas)
├── ports/           # Interfaces (Repository, LLMProviderPort, LatexCompilerPort, JobSourceProvider)
├── infrastructure/  # Adaptadores reais (Drizzle, TinyTeX CLI, Vercel AI SDK, HTTP APIs)
└── http/            # Rotas Fastify + validação Zod (schemas vindos de packages/shared)
```

---

## 4. Fluxos Críticos

### 4.1 Otimização ATS Econômica (*Deterministic-First + Cost-Aware AI*)

```mermaid
sequenceDiagram
    actor U as Usuário
    participant W as Web App
    participant API as Backend API
    participant ATS as Motor ATS Determinístico
    participant AI as AI Gateway (Cache + Budget)
    participant DB as PostgreSQL
    participant LLM as Provedor IA (Gemini/OpenAI/Ollama)

    U->>W: Seleciona Currículo + Vaga e clica em "Analisar"
    W->>API: POST /api/ats/analyze (mode: deterministic)
    API->>ATS: Roda auditoria estrutural, verbos/pronomes e match exato (0 tokens)
    ATS-->>API: Score estrutural + Keywords encontradas/faltantes
    API-->>W: Exibe diagnóstico imediato (custo zero)

    U->>W: Clica em "Otimizar com IA" (exibe estimativa de tokens)
    W->>API: POST /api/ai/tailor-resume
    API->>AI: Calcula inputHash (currículo + vaga + prompt_v1 + modelo)
    AI->>DB: Busca em ai_cache por inputHash

    alt Cache Hit (análise já realizada)
        DB-->>AI: Retorna resultado cacheado
        AI->>DB: Registra cache_hit=true em ai_usage_logs (custo 0)
        AI-->>W: Retorna matriz de match (✅/⚠️/❌) + diff de sugestões
    else Cache Miss
        AI->>DB: Verifica consumo atual vs. Budget Cap (diário/mensal)
        alt Limite excedido
            AI-->>W: 429 Budget Exceeded (sugere ajustar teto ou usar Ollama)
        else Dentro do limite
            AI->>LLM: Envia JSON compacto + Prompt v1 + Zod Schema + max_tokens
            LLM-->>AI: Resposta estruturada + tokens reais consumidos
            AI->>DB: Salva em ai_cache e registra custo em ai_usage_logs
            AI-->>W: Exibe Matriz 3 Estados + Talking Points + Diff (Antes vs. Depois)
        end
    end

    U->>W: Revisa e aprova/rejeita cada sugestão individualmente
    W->>API: POST /api/resumes (salva nova versão ou atualiza)
    API->>DB: Persiste apenas mudanças aprovadas pelo usuário
```

### 4.2 Compilação LaTeX Sob Demanda + "Visão do Robô ATS"

```mermaid
sequenceDiagram
    actor U as Usuário
    participant W as Web App
    participant API as Backend API
    participant GEN as Gerador LaTeX
    participant TEX as TinyTeX (pdflatex)
    participant PDF as Extrator Texto PDF

    U->>W: Edita currículo (formulário ou .tex) e clica em "Compilar PDF"
    W->>API: POST /api/resumes/:id/compile

    alt Modo Estruturado (custom_latex nulo)
        API->>GEN: Converte content_json + template em .tex sanitizado (+ pdfgentounicode)
        GEN-->>API: Código .tex pronto
    end

    API->>TEX: Executa pdflatex -no-shell-escape em pasta temporária (timeout 15s)

    alt Erro de compilação LaTeX
        TEX-->>API: Exit code != 0 + log de erro
        API-->>W: Retorna erro legível (linha, causa e dicas de escape)
    else Compilação bem-sucedida
        TEX-->>API: Arquivo PDF gerado
        API->>PDF: Extrai texto linear puro e conta páginas (pageCount)
        PDF-->>API: ats_plain_text + pageCount + alerta de 1 página
        API-->>W: Exibe PDF + aba "Visão do Robô ATS" + downloads (.pdf/.tex/.md)
    end
```

---

## 5. Modelagem de Dados (PostgreSQL + Drizzle ORM)

```mermaid
erDiagram
    APP_SETTINGS {
        uuid id PK
        text default_ai_provider
        text eco_model
        text strong_model
        int daily_token_limit
        numeric monthly_budget_usd
        jsonb job_search_preferences
        timestamp updated_at
    }

    RESUMES {
        uuid id PK
        uuid parent_resume_id FK "nullable (clones)"
        text title
        text language
        text target_role
        text template_id
        jsonb content_json
        text custom_latex "nullable (edicao manual .tex)"
        timestamp last_compiled_at
        timestamp created_at
        timestamp updated_at
    }

    RESUME_SNAPSHOTS {
        uuid id PK
        uuid resume_id FK
        jsonb content_json "imutavel"
        text latex_source "imutavel"
        text pdf_storage_path
        text ats_plain_text
        int page_count
        timestamp created_at
    }

    JOBS {
        uuid id PK
        text source "manual | remotive | arbeitnow | adzuna"
        text external_id
        text dedup_hash "unique"
        text title
        text company
        text location
        text work_mode "remote | hybrid | onsite"
        text seniority
        text url
        text raw_description
        jsonb structured_requirements
        timestamp posted_at
        timestamp created_at
    }

    APPLICATIONS {
        uuid id PK
        uuid job_id FK
        uuid resume_snapshot_id FK "nullable ate aplicar"
        text status "saved | preparing | applied | interview | offer | rejected | archived"
        timestamp applied_at
        text notes
        jsonb status_history
        timestamp created_at
        timestamp updated_at
    }

    ATS_ANALYSES {
        uuid id PK
        uuid resume_id FK
        uuid job_id FK "nullable (auditoria isolada)"
        int deterministic_score
        int ai_match_score "nullable"
        jsonb report_json
        text input_hash
        timestamp created_at
    }

    AI_CACHE {
        text cache_key PK "SHA-256"
        text operation
        text model
        text prompt_version
        jsonb response_json
        int hits_count
        timestamp created_at
        timestamp last_hit_at
    }

    AI_USAGE_LOGS {
        uuid id PK
        text operation
        text provider
        text model
        text prompt_version
        int input_tokens
        int output_tokens
        numeric estimated_cost_usd
        int latency_ms
        boolean cache_hit
        text status "success | error | blocked_budget"
        text error_message
        timestamp created_at
    }

    RESUMES ||--o{ RESUMES : "clona / deriva"
    RESUMES ||--o{ RESUME_SNAPSHOTS : "congela em"
    RESUMES ||--o{ ATS_ANALYSES : "avaliado em"
    JOBS ||--o{ ATS_ANALYSES : "comparado em"
    JOBS ||--o{ APPLICATIONS : "origina"
    RESUME_SNAPSHOTS ||--o{ APPLICATIONS : "enviado em"
```

---

## 6. Segurança e Boas Práticas Locais

1. **Proteção na compilação LaTeX:** Sempre executar `pdflatex` com `-no-shell-escape` e `-interaction=nonstopmode`, em diretório temporário dedicado por compilação, com timeout rígido (15s) e remoção automática de arquivos auxiliares (`.aux`, `.log`, `.out`).
2. **Escape determinístico:** Todo texto vindo do JSON estruturado passa por sanitizador LaTeX antes de entrar no template (`&`, `%`, `$`, `#`, `_`, `{`, `}`, `~`, `^`, `\`).
3. **Proteção de segredos:** Chaves de API ficam somente no `.env` (ignorado pelo Git) e nunca são exibidas em logs HTTP ou mensagens de erro.
4. **Higiene em URLs externas:** Qualquer URL fornecida pelo usuário para importar vagas passa por validação de protocolo (`http`/`https`) e bloqueio de endereços internos/loopback (prevenção de SSRF).
