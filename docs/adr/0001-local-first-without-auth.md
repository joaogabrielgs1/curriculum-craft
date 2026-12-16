# ADR-0001: Aplicação Local-First de Uso Pessoal (sem Autenticação no MVP)

- **Status:** Aceita
- **Data:** 2026-12-15

## Contexto
Currículos e históricos de candidaturas contêm dados pessoais altamente sensíveis (contatos, histórico profissional, pretensões e processos seletivos ativos). Além disso, hospedar um serviço SaaS multiusuário exige custos contínuos de infraestrutura, gestão de credenciais, proteção de dados de terceiros (LGPD), isolamento de tenants e financiamento de chamadas de IA para terceiros.

## Decisão
O **CurriculumCraft** será projetado no MVP (`v1.0.0`) como uma aplicação **local-first / self-hosted de uso pessoal**, executada na própria máquina de cada usuário via Docker Compose (`localhost`), **sem cadastro de contas, login ou multi-tenancy**.

## Alternativas Consideradas
- **SaaS multiusuário na nuvem com autenticação (JWT/OAuth):**
  - *Prós:* Acesso de qualquer dispositivo sem instalar Docker.
  - *Contras:* Custo recorrente de servidor/IA, grande complexidade de auth/segurança no MVP e risco de privacidade centralizando currículos de terceiros.
- **App Desktop nativo (Electron/Tauri) desde o dia 1:**
  - *Prós:* Instalação por executável.
  - *Contras:* Complexidade extra de empacotamento multiplataforma e menor alinhamento com o objetivo de aprofundar engenharia de backend, APIs e Docker.

## Consequências
### Positivas
- Privacidade máxima por padrão: 100% dos dados ficam no computador do usuário.
- Custo zero de hospedagem e modelo BYOK/Ollama para IA.
- Tempo de engenharia concentrado no núcleo do produto (múltiplos currículos, LaTeX, ATS, vagas e IA econômica).
- Compilação local de LaTeX deixa de oferecer risco a infraestrutura compartilhada de terceiros.

### Negativas / Trade-offs
- Exige que o usuário rode localmente (ex.: Docker Desktop) em vez de apenas abrir uma URL pública.
- Caso no futuro o projeto evolua para multiusuário, será necessário adicionar uma camada de autenticação e coluna `user_id` nas tabelas principais (o domínio permanecerá limpo para facilitar essa evolução).
