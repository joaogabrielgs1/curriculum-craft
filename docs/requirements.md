# Especificação de Requisitos — CurriculumCraft (MVP v1.0)

## 1. Visão de Produto

> Para profissionais e estudantes de tecnologia que desejam organizar sua busca por vagas com rigor e privacidade, o **CurriculumCraft** é uma aplicação pessoal, **local-first** e open source que gerencia múltiplos currículos em LaTeX/Markdown/PDF, maximiza a aprovação em sistemas **ATS**, descobre oportunidades tech via APIs legítimas e usa **IA econômica e honesta** como copiloto — rodando 100% na máquina do próprio usuário via Docker, sem cadastro ou servidores de terceiros.

### Público-Alvo e Recorte Inicial
- **Uso:** Pessoal e local (`localhost`), sem cadastro, sem autenticação e sem multi-tenancy no MVP.
- **Mercado de vagas inicial:** Área de tecnologia (**Remoto / Brasil / Exterior**).
- **Foco de IA:** Otimização ATS rigorosa, anti-alucinação e governança rigorosa de custos de tokens (*Deterministic-First, AI-on-Demand*).

---

## 2. Requisitos Funcionais (RF)

### Módulo 1 — Configuração Local e Governança de IA
- **RF-01:** Configurar provedor de IA (Google Gemini, OpenAI, Ollama local ou modo `none` sem IA), modelos e preferências locais via `.env` e/ou tela de configurações.
- **RF-02:** Testar conectividade com o provedor de IA configurado, exibindo status claro de sucesso ou falha.
- **RF-03:** Configurar preferências padrão de busca de vagas (cargos-alvo, stack, senioridade, modalidade e regiões de interesse).
- **RF-23 (Budget Guardrails):** Configurar limites de consumo de IA (limite diário de tokens e/ou teto mensal estimado em USD), com alerta preventivo (80%) e bloqueio automático ao atingir 100% (com opção explícita de desbloqueio).
- **RF-24 (Execução Explícita com Prévia):** Nenhuma chamada paga de IA dispara automaticamente em lote; toda execução é acionada sob demanda pelo usuário e exibe estimativa aproximada de tokens/custo antes de operações pesadas.
- **RF-25 (Model Tiering):** Permitir configurar modelos separados para tarefas rotineiras (**Eco Model**) e otimizações críticas opcionais (**Strong Model**), além de suporte a **Ollama** local (custo zero).
- **RF-26 (AI Usage Ledger):** Exibir painel local de consumo com total de chamadas, taxa de *cache hit*, tokens de entrada/saída e custo estimado por funcionalidade, dia e mês.

### Módulo 2 — Gestão de Múltiplos Currículos, LaTeX e Exportação ATS
- **RF-04:** Criar, listar, editar, duplicar e excluir **múltiplos currículos independentes**, cada um com metadados próprios (título, idioma `pt-BR`/`en`, cargo-alvo, template) e conteúdo estruturado completo (contato/links, resumo profissional, experiências, projetos, liderança, formação, certificações, habilidades categorizadas e idiomas).
- **RF-05:** Importar um currículo existente (PDF, Markdown ou texto colado) como um novo currículo estruturado, passando por revisão manual obrigatória antes de salvar.
- **RF-06:** Criar versões derivadas (clones vinculados via `parent_resume_id`) a partir de qualquer currículo existente para adaptá-lo a uma vaga específica, preservando o currículo original intacto.
- **RF-07:** Escolher entre pelo menos **2 templates LaTeX otimizados para ATS**:
  - `classic-harvard-ats` (inspirado no `devcelio/resume-template` sob Apache 2.0, expandido para Resumo, Projetos e Certificações);
  - `ultra-ats-linear` (layout sem tabelas focado em máxima compatibilidade de leitura linear por parsers ATS).
- **RF-08:** Compilar o currículo em **PDF sob demanda** (somente quando o usuário clicar em **"Compilar PDF"**), a partir do JSON estruturado ou de código `.tex` editado manualmente, além de permitir download em **PDF**, **LaTeX (`.tex`)** e **Markdown (`.md`)**.
- **RF-09 ("Visão do Robô ATS" & Alerta de 1 Página):** Após compilar o PDF, extrair o texto linear puro exatamente como um parser ATS lê o arquivo e informar automaticamente a contagem de páginas (`pageCount`), alertando caso ultrapasse 1 página.
- **RF-10:** Exportar e reimportar backup completo dos dados locais em JSON.

### Módulo 3 — Descoberta e Gestão de Vagas Tech
- **RF-11:** Buscar vagas de tecnologia em fontes oficiais/abertas plugáveis (Remotive, Arbeitnow e Adzuna opcional), filtrando por cargo/palavra-chave, modalidade (`remoto`, `híbrido`, `presencial`), localização (`Brasil`, `Exterior`, `Remoto Global`), senioridade e tecnologias.
- **RF-12:** Adicionar qualquer vaga manualmente colando a descrição completa e/ou URL (cobrindo LinkedIn, Indeed, Glassdoor, Gupy e páginas de carreira sem scraping).
- **RF-13:** Extrair e estruturar requisitos da vaga (título, empresa, senioridade, modalidade, requisitos obrigatórios, diferenciais e stack) para comparação com currículos.
- **RF-14:** Deduplicar vagas salvas localmente por origem/ID externo ou assinatura de conteúdo (`dedup_hash`).

### Módulo 4 — Motor ATS & Copiloto de IA
- **RF-15 (Auditoria ATS do Currículo):**
  - **Camada Determinística (0 tokens):** checagem de seções padrão, consistência de datas, contatos parseáveis, contagem de páginas, detecção de pronomes em 1ª pessoa / voz passiva e verificação de verbos de ação (PT-BR e EN).
  - **Camada de IA (sob demanda):** avaliação qualitativa de clareza, especificidade técnica e sugestões de impacto.
- **RF-16 (Match & Matriz de Evidências ATS):** Comparar qualquer currículo contra uma vaga gerando relatório explicável com:
  - Score determinístico + Score de cobertura de palavras-chave ATS (considerando sinônimos tech);
  - Matriz de requisitos em 3 estados: **✅ Atendido** (com evidência literal), **⚠️ Relacionado, mas não nomeado** e **❌ Gap real**;
  - Lista de *skill gaps* reais e **2–3 *talking points* para entrevistas**.
- **RF-17 (Otimização ATS com Diff Revisável):** Sugerir adaptações no currículo selecionado para a vaga (ordenação por relevância, encaixe natural de palavras-chave verdadeiras, reescrita de bullets com verbos de ação seguindo convenções de PT-BR/EN), apresentando **Antes → Depois + Justificativa** por item.
- **RF-18 (Melhor Currículo para a Vaga):** Comparar uma vaga contra todos os currículos cadastrados (primeiramente de forma determinística a custo zero) e indicar qual currículo atual tem maior aderência inicial.
- **RF-19:** Ranquear/ordenar vagas salvas ou buscadas por aderência ao currículo selecionado.

### Módulo 5 — Rastreamento de Candidaturas
- **RF-20:** Salvar vagas e acompanhar o funil de status (`saved`, `preparing`, `applied`, `interview`, `offer`, `rejected`, `archived`).
- **RF-21:** Vincular candidaturas aplicadas a um **snapshot imutável** (`resume_snapshots`) contendo o JSON, o `.tex`, o PDF compilado e o texto ATS da versão exata enviada.
- **RF-22:** Registrar anotações livres, datas relevantes e histórico de mudanças de status por candidatura.

---

## 3. Regras de Negócio Críticas (RN)

- **RN-01 (Anti-Alucinação / Veracidade Estrita):** A IA nunca pode inventar experiências, empresas, cargos, datas, tecnologias ou métricas numéricas. Quando uma métrica fortalecer um bullet, a IA deve sugerir um marcador explícito (ex.: `[informe o resultado real, se houver]`) para o usuário preencher.
- **RN-02 (Human-in-the-Loop):** Nenhuma saída de IA sobrescreve um currículo automaticamente; o usuário revisa e aprova/rejeita cada sugestão.
- **RN-03 (Imutabilidade de Snapshots):** Editar ou excluir versões futuras de um currículo nunca altera snapshots já vinculados a candidaturas registradas.
- **RN-04 (Integração Ética de Fontes de Vagas):** Conectores externos utilizam exclusivamente APIs oficiais/abertas, feeds autorizados ou entrada manual — nunca scraping não autorizado ou contorno de anti-bot/CAPTCHAs.
- **RN-05 (Degradação Graciosa sem IA):** Sem chave de IA configurada ou com provedor indisponível, todo o restante do sistema (múltiplos currículos, compilação LaTeX/PDF, Visão do Robô ATS, auditoria ATS determinística, busca de vagas em APIs e funil de candidaturas) deve funcionar 100%.
- **RN-06 (Sem Keyword Stuffing):** Otimizações ATS devem preservar leitura natural e honesta para recrutadores humanos (proibido texto invisível ou repetição artificial de palavras-chave).
- **RN-07 (Determinístico Primeiro):** Auditoria estrutural ATS, checagem de pronomes/verbos de ação, contagem de páginas, deduplicação, filtros e pré-ranqueamento de keywords rodam em código local a **custo zero de tokens**.
- **RN-08 (Sem Loops ou Retries Cegos de IA):** Erros de parsing ou falha de provedor têm no máximo 1 tentativa controlada, jamais disparando loops de chamadas à API.

---

## 4. Requisitos Não Funcionais (RNF)

- **RNF-01 (Local-First e Privacidade):** Persistência 100% local; dados pessoais saem da máquina apenas nas chamadas explícitas ao provedor de IA escolhido pelo usuário.
- **RNF-02 (Portabilidade via Docker):** A stack completa deve subir localmente com `docker compose up` em Windows, Linux e macOS, com variáveis documentadas em `.env.example`.
- **RNF-03 (Confiabilidade e Observabilidade de IA):** Respostas estruturadas validadas com schemas **Zod** rígidos; toda chamada registrada em `ai_usage_logs` (provedor, modelo, versão do prompt, tokens, custo estimado, latência e cache hit).
- **RNF-04 (Eficiência de Tokens e Cache):** Cache persistente em `ai_cache` por hash SHA-256 `(entrada + operação + modelo + versão_prompt)`, higienização de payload (sem HTML/boilerplate), chamadas *stateless* com teto de `max_tokens` e proteção contra cliques duplicados.
- **RNF-05 (Testabilidade sem Custo):** Provedores de IA, compilador LaTeX e fontes de vagas isolados atrás de interfaces (*Ports & Adapters*), permitindo testes unitários e de integração com mocks determinísticos sem gastar tokens.
- **RNF-06 (Segurança Local):** Segredos fora do Git (`.env` no `.gitignore`), compilação LaTeX com `-no-shell-escape`, timeout rígido e limpeza de temporários, escape rigoroso de caracteres LaTeX (`& % $ # _ { } ~ ^ \`) e validação de URLs contra SSRF.
- **RNF-07 (Desempenho Local):** Operações locais de CRUD < 200ms; compilação LaTeX sob demanda < 5s (timeout máximo 15s); chamadas de IA com feedback visual e timeout seguro.

---

## 5. Critério de Sucesso do MVP (Jornada Ponta a Ponta)

O MVP `v1.0.0` será considerado concluído quando o seguinte fluxo rodar com sucesso em ambiente limpo via Docker:
1. Subir a aplicação com `docker compose up` (sem cadastro/login).
2. Criar/importar dois currículos distintos (ex.: PT-BR e EN), editar e clicar em **Compilar PDF**, validando o PDF gerado, a contagem de 1 página e a **Visão do Robô ATS**.
3. Rodar a **Auditoria ATS Determinística** (0 tokens) e corrigir problemas de estrutura/linguagem.
4. Buscar vagas tech via APIs integradas e colar uma vaga real do LinkedIn/Indeed manualmente.
5. Executar a análise de match e otimização ATS com IA (verificando estimativa de tokens, cache hit na segunda execução e registro no painel de consumo), aprovar sugestões no *diff* sem dados inventados e gerar uma versão personalizada.
6. Marcar a vaga como `applied` gerando um snapshot imutável da versão enviada.

---

## 6. Fora do Escopo do MVP (Planejado para v1.1 / v2.0)

- Geração de Carta de Apresentação (*Cover Letter*) contextualizada.
- Busca automatizada agendada em segundo plano + alertas locais.
- Busca semântica com embeddings (`pgvector`) em larga escala.
- Plano de estudos agregando *skill gaps* recorrentes das vagas salvas.
- Extensão de navegador para enviar vagas ao `localhost` com 1 clique.
- Empacotamento desktop opcional (Tauri/Electron).
