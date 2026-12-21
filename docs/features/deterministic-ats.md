# Módulo: Motor ATS Determinístico (Custo Zero)

**Localização:** `apps/api/src/modules/ats/`, `apps/web/src/features/ats/`  
**ADRs relacionadas:** `ADR-0004`, `ADR-0005`

---

## 1. Filosofia *Deterministic-First*

Antes de gastar um único centavo em chamadas de LLM, o **CurriculumCraft** resolve toda a auditoria estrutural, linguística e de cobertura léxica em código TypeScript puro (`tokenCost: 0`, resposta em milissegundos, 100% offline).

---

## 2. Regras da Auditoria ATS Estrutural e Linguística (`ats-auditor.ts`)

Produz um relatório validado por `deterministicAtsReportSchema` com pontuação `0–100` e alertas categorizados (`error`, `warning`, `info`):

- **Contatos & Links:** verifica presença de e-mail, localização, GitHub/LinkedIn e URLs válidas.
- **Estrutura de Seções:** detecta ausência de resumo, experiências/projetos ou skills; avalia volume total de palavras (`wordCount`).
- **Consistência de Datas:** compara o padrão temporal (`MM/AAAA`, `AAAA-MM`, `Mês AAAA`, `AAAA`) entre experiências e formação, sinalizando formatos misturados.
- **Linguagem ATS (PT-BR e EN):**
  - Penaliza pronomes em 1ª pessoa (`Eu`, `meu`, `minha`, `I`, `my`, `me`) e expressões passivas/fracas (`responsável por`, `responsible for`, `helped with`).
  - Valida início de *bullets* com verbos de ação fortes (`action-verbs.ts`) adequados ao idioma do currículo.
  - Verifica presença de métricas quantificáveis (`%`, latência, volume, usuários, economia).
- **Contagem de Páginas:** quando o currículo já foi compilado em PDF, incorpora o `pageCount` real no diagnóstico.

---

## 3. Cobertura de Palavras-Chave Tech & Ranking de Currículos (`tech-keywords.ts`)

- **Dicionário canônico com sinônimos reais:** reconhece equivalências comuns em engenharia de software e IA (ex.: `Node.js` / `NodeJS`, `PostgreSQL` / `Postgres`, `Kubernetes` / `K8s`, `TypeScript` / `TS`, `CI/CD`, `C#`, `.NET`, `LLMs`, `RAG`, `Docker`, `Fastify`, `React`), com fronteiras regex seguras para não gerar falsos positivos (ex.: `"js"` não casa com `".js"` dentro de `"Node.js"`).
- **Alertas de Termo Literal (`aliasMatches`):** se a vaga pede `"Kubernetes"` e o currículo escreve apenas `"K8s"`, o motor sinaliza a equivalência e recomenda incluir o termo literal para filtros ATS rígidos.
- **Ranking Automático de Currículos (`POST /api/v1/ats/rank-resumes`):** compara todos os currículos cadastrados contra uma descrição de vaga e aponta qual versão possui maior aderência combinada (`combinedScore` = cobertura de keywords + qualidade ATS).

---

## 4. Endpoints HTTP

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `POST` | `/api/v1/ats/audit/:resumeId` | Executa auditoria ATS determinística em um currículo salvo |
| `POST` | `/api/v1/ats/audit-preview` | Audita um rascunho de currículo em memória sem salvar |
| `POST` | `/api/v1/ats/match/:resumeId` | Calcula cobertura de keywords, sinônimos e gaps frente a uma vaga |
| `POST` | `/api/v1/ats/rank-resumes` | Ranqueia todos os currículos salvos para encontrar o melhor encaixe |
