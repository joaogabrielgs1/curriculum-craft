# ADR-0005: Arquitetura de IA *Cost-Aware* (Deterministic-First, Cache, Budget Guard e BYOK/Ollama)

- **Status:** Aceita
- **Data:** 2026-12-15

## Contexto
Como cada usuário fornece sua própria chave de API de LLM (cobrada por token) ou utiliza hardware local, chamadas descuidadas de IA podem gerar custos inesperados, latência alta ou alucinações perigosas em currículos (invenção de experiências ou métricas).

## Decisão
Projetar o módulo `ai` como um **AI Gateway próprio** atrás de `LLMProviderPort`, utilizando o **Vercel AI SDK (`ai`)** apenas como camada leve de transporte multi-provedor (**Google Gemini**, **OpenAI** e **Ollama local**), regido por cinco guardrails:

1. **Deterministic-First (Custo Zero):** Auditoria ATS estrutural, verificação de verbos de ação e pronomes em 1ª pessoa, contagem de páginas, deduplicação de vagas e pré-match de palavras-chave rodam em código puro — sem chamar LLM.
2. **Execução Sob Demanda com Prévia:** Nenhuma chamada paga dispara em lote automático; o usuário aciona explicitamente e vê a estimativa de tokens antes de operações mais pesadas.
3. **Cache Persistente por Hash (`ai_cache`):** Chave SHA-256 combinando `(entrada normalizada + operação + modelo + versão do prompt)` retorna resultados repetidos a custo zero.
4. **Budget Guard + Model Tiering + Usage Ledger:** Limites diários (tokens) e mensais (USD) configuráveis com bloqueio automático ao atingir 100%, separação entre `eco_model` (padrão) e `strong_model` (sob demanda) e log completo de consumo em `ai_usage_logs`.
5. **Anti-Alucinação + Human-in-the-Loop:** Saídas validadas por schemas **Zod** rígidos, prompts versionados em código (`Prompt Registry`) proibindo fatos inventados e exibição obrigatória de **diff (Antes → Depois + Justificativa)** para aprovação manual.

## Alternativas Consideradas
- **LangChain.js:** Abstrações pesadas que dificultam o controle fino de tokens, payloads enxutos e depuração de prompts.
- **SDK de provedor único (ex.: somente OpenAI):** Prende o usuário a um único fornecedor e impede o uso gratuito/offline via Ollama ou modelos mais baratos.

## Consequências
### Positivas
- Previsibilidade total de custos e proteção contra estouro de orçamento.
- Sistema 100% funcional mesmo sem chave de IA configurada (degradação graciosa).
- Excelente campo de aprendizado em AI Engineering: Structured Outputs, Prompt Versioning, FinOps, Observabilidade e Evals determinísticos.

### Negativas / Trade-offs
- Exige manter uma tabela interna de preços estimados por modelo (atualizável via configuração) e versionamento disciplinado de prompts para invalidar cache corretamente quando um prompt mudar.
