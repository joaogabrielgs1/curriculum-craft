# Guia de Contribuição e Fluxo de Desenvolvimento

O **CurriculumCraft** é desenvolvido de forma incremental, tratando cada entrega como parte de um produto real de engenharia de software. Este documento define as convenções de Git, commits, Pull Requests e qualidade adotadas no projeto.

---

## 1. Fluxo de Branches (GitHub Flow)

- A branch `main` deve permanecer **sempre estável** e com a suíte de verificações verde.
- Toda nova funcionalidade, correção ou documentação relevante é desenvolvida em uma branch dedicada vinculada a uma Issue:
  - `docs/<issue>-<slug>` — Documentação e ADRs (ex.: `docs/01-project-foundation`)
  - `feat/<issue>-<slug>` — Novas funcionalidades (ex.: `feat/05-resume-crud`)
  - `fix/<issue>-<slug>` — Correções de bugs
  - `refactor/<issue>-<slug>` — Refatorações sem mudança de comportamento
  - `test/<issue>-<slug>` — Adição ou melhoria de testes
  - `chore/<issue>-<slug>` — Infraestrutura, Docker, CI e configurações

---

## 2. Padrão de Commits (Conventional Commits)

Seguimos [Conventional Commits](https://www.conventionalcommits.org/):

```text
<tipo>(<escopo>): <descrição curta no imperativo em inglês ou português consistente>
```

### Tipos permitidos
- `feat`: nova funcionalidade
- `fix`: correção de bug
- `docs`: documentação, README, ADRs, diagramas
- `refactor`: refatoração de código sem alterar comportamento externo
- `test`: criação ou atualização de testes automatizados
- `chore`: setup, dependências, Docker, CI/CD, tooling
- `perf`: melhoria de performance ou economia de tokens/recursos

### Escopos comuns no CurriculumCraft
`repo`, `adr`, `shared`, `api`, `web`, `db`, `resumes`, `documents`, `latex`, `ats`, `jobs`, `applications`, `ai`, `docker`, `ci`.

### Exemplos
- `docs(adr): add initial architecture decision records 0001-0006`
- `feat(documents): implement deterministic latex generator with escaping`
- `test(ats): add unit tests for first-person pronoun detection`
- `chore(docker): configure api container with tinytex and pt-br packages`

---

## 3. Pull Requests e Registro de Aprendizados

Mesmo trabalhando individualmente, abrir PRs para cada entrega (fechando a Issue com `Closes #N`) cria um histórico auditável no GitHub:
- Explique **o que foi feito** e **por que**;
- Documente **dificuldades encontradas e trade-offs**;
- Liste exatamente **como validar/testar** a mudança;
- Quando uma decisão arquitetural mudar o desenho do sistema, adicione ou atualize uma ADR em `docs/adr/`.

---

## 4. Segurança e Privacidade (Regras Inegociáveis)

- **Nunca** commite `.env`, chaves de API (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ADZUNA_APP_KEY`) ou arquivos pessoais da pasta `data/`.
- **Nunca** faça testes automatizados chamando APIs pagas de IA — use mocks determinísticos atrás da interface `LLMProviderPort`.
- **Nunca** implemente scraping não autorizado ou bypass de mecanismos anti-bot em conectores de vagas.
