# Módulo: AI Gateway Econômico, FinOps & Guardrails Anti-Alucinação

**Localização:** `apps/api/src/modules/settings/`, `apps/api/src/modules/ai/`, `apps/web/src/features/{ai,settings}/`  
**ADRs relacionadas:** `ADR-0005`

---

## 1. Arquitetura Multi-Provedor (`LLMProviderPort`)

Todas as chamadas de IA passam por um **AI Gateway próprio** desacoplado do fornecedor via `LLMProviderPort`:

| Provedor | Adaptador | Transporte & Modelos Recomendados | Custo |
| :--- | :--- | :--- | :--- |
| **Modo 0 Tokens (`none`)** | Degradação graciosa | Retorna `503 AI_DISABLED`; todas as demais features seguem ativas | USD 0,00 |
| **Google Gemini (BYOK)** | `GeminiLLMProvider` | SDK oficial `@google/genai` (Interactions API, `store: false`, `response_format` JSON Schema). Eco: `gemini-3.5-flash-lite` · Strong: `gemini-4-hydrogen` | Pago por token |
| **OpenAI (BYOK)** | `OpenAiLLMProvider` | `/v1/chat/completions` com `json_object` + validação Zod. Eco: `gpt-4o-mini` · Strong: `gpt-4o` | Pago por token |
| **Ollama Local** | `OllamaLLMProvider` | `/api/chat` com Structured JSON Schema local (`llama3.2`, `qwen2.5:14b`) | **USD 0,00 (local)** |
| **Mock Determinístico** | `MockLLMProvider` | Usado exclusivamente na suíte Vitest / CI | **USD 0,00** |

> **Segurança de Credenciais:** chaves de API (`GEMINI_API_KEY`, `OPENAI_API_KEY`) vivem apenas no `.env` local. `GET /api/v1/settings` retorna somente indicadores booleanos (`configured: true/false`), nunca expondo segredos ao frontend.

---

## 2. Controles de FinOps (Economia de Tokens)

1. **Prévia de Custo (`POST /api/v1/ai/estimate`):** estima tokens de entrada/saída, custo em USD e alertas de orçamento **antes** de chamar o LLM.
2. **Model Tiering (`eco` vs. `strong`):** tarefas estruturais (`extract_job`, `import_resume`, `match_job`) usam `ecoModel` por padrão; `tailor_resume` permite escolher entre `eco` e `strong`.
3. **Cache Persistente por Hash SHA-256 (`ai_cache`):** chave calculada sobre `(operação + provedor + modelo + versão do prompt + payload normalizado)`. Chamadas repetidas retornam instantaneamente com `cacheHit: true`, `0` tokens e `USD 0.00`.
4. **`BudgetGuard` (HTTP `429 AI_BUDGET_EXCEEDED`):** bloqueia novas chamadas pagas ao atingir 100% do limite diário de tokens ou do teto mensal em USD, gravando o bloqueio em `ai_usage_logs`.
5. **AI Usage Ledger (`GET /api/v1/ai/ledger`):** consolida consumo diário, gasto mensal estimado, taxa de *cache hit*, breakdown por operação e histórico recente.

---

## 3. Prompt Registry Versionado (`v1`) & Guardrails Anti-Alucinação

Prompts ficam versionados em código (`apps/api/src/modules/ai/prompts/*.v1.ts`) com sanitização de HTML e teto explícito de caracteres de entrada e `maxOutputTokens`:

- `extract_job@v1`: extrai `JobStructuredRequirements` limpos.
- `import_resume@v1`: para arquivos PDF, o texto é extraído localmente via `unpdf` antes de chamar o modelo `eco`, devolvendo um rascunho revisável (nunca salva automaticamente).
- `match_job@v1`: produz matriz de requisitos em 3 estados (`matched` / `related` / `gap`) com evidências literais e *talking points*, persistindo em `ats_analyses`.
- `tailor_resume@v1`: propõe diffs revisáveis (`before` → `after` + `rationale` + `requiresUserMetric`).

### Validação Determinística Pós-LLM (`anti-hallucination.ts`)
Mesmo após a validação do schema Zod, um segundo guardrail determinístico bloqueia com **HTTP `422`** qualquer saída em que o modelo:
- Marque um requisito como `matched` citando evidência inexistente no currículo real.
- Proponha um diff cujo texto `before` não exista no currículo salvo.
- **Invente números ou métricas** (ex.: `"47%"`, `"200k usuários"`) ausentes do currículo original — aceitando apenas números reais já presentes ou marcadores explícitos `[INSERIR MÉTRICA]` (`requiresUserMetric: true`).
- Pratique *keyword stuffing* excessivo em bullets.

Ao aprovar diffs selecionados (`POST /api/v1/ai/tailor-resume/apply`), o sistema cria uma **nova versão derivada** (`parentResumeId`), mantendo o currículo original intacto.

---

## 4. Endpoints HTTP

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `GET` / `PATCH` | `/api/v1/settings` | Lê e atualiza provedor, modelos, limites de budget e preferências |
| `GET` | `/api/v1/ai/ledger` | Resumo completo do **AI Usage Ledger** |
| `DELETE` | `/api/v1/ai/cache` | Limpa o cache SHA-256 em `ai_cache` |
| `POST` | `/api/v1/ai/test-connection` | Testa conectividade com o provedor ativo |
| `POST` | `/api/v1/ai/estimate` | Estimativa prévia de tokens e custo USD (0 tokens) |
| `POST` | `/api/v1/ai/extract-job` | Extração estruturada de requisitos de vaga |
| `POST` | `/api/v1/ai/import-resume` | Importação de currículo (texto/MD/PDF) → rascunho revisável |
| `POST` | `/api/v1/ai/match-job` | Relatório 3 estados (`matched`/`related`/`gap`) + *talking points* |
| `POST` | `/api/v1/ai/tailor-resume` | Tailoring ATS gerando diffs auditáveis lado a lado |
| `POST` | `/api/v1/ai/tailor-resume/apply` | Aplica diffs aprovados criando nova versão derivada do currículo |
