# Módulo: Vagas Tech Éticas & Funil de Candidaturas com Snapshots Imutáveis

**Localização:** `apps/api/src/modules/jobs/`, `apps/api/src/modules/applications/`, `apps/web/src/features/{jobs,applications}/`  
**ADRs relacionadas:** `ADR-0003`, `ADR-0006`

---

## 1. Busca Legítima de Vagas Tech (`jobs`)

O **CurriculumCraft** proíbe scraping não autorizado e contorno de mecanismos anti-bot em portais fechados. Em vez disso, combina **conectores oficiais/abertos** atrás de `JobSourceProvider` com **importação manual rápida**:

- **Remotive (`remotive.provider.ts`):** vagas remotas internacionais de tecnologia (sem necessidade de chave).
- **Arbeitnow (`arbeitnow.provider.ts`):** vagas tech / Europa & internacional (sem necessidade de chave).
- **Adzuna (`adzuna.provider.ts`):** opcional via plano developer gratuito (`ADZUNA_APP_ID` / `ADZUNA_APP_KEY`), com excelente cobertura Brasil (`br`) e exterior.
- **Tolerância a falhas parciais:** uma falha ou timeout em um provedor não derruba a busca — a resposta inclui `providerResults` detalhando o status individual de cada fonte.

### Segurança, Normalização & Deduplicação (`url-guard.ts`)
- **Proteção SSRF (`assertSafeExternalUrl`):** bloqueia `localhost`, `.local`, `.internal`, faixas privadas IPv4/IPv6 (RFC1918, CGNAT, loopback `::1`), endpoints de metadados cloud (`169.254.169.254`), credenciais embutidas e protocolos fora de `http://`/`https://`.
- **Inferência automática (0 tokens):** remove HTML com segurança, extrai a stack técnica da vaga e infere modalidade (`remote`/`hybrid`/`onsite`) e senioridade em PT-BR (incluindo formas masculinas e femininas como *remoto/remota*, *pleno/plena*) e EN.
- **Deduplicação (`dedup_hash`):** hash SHA-256 canônico evita vagas duplicadas no banco local (`200 deduplicated: true`).

---

## 2. Funil de Candidaturas & Snapshots Imutáveis (`applications`)

Cada vaga salva pode virar uma candidatura rastreada no funil:
`saved` → `preparing` → `applied` → `interview` → `technical_test` → `offer` | `rejected` | `withdrawn` | `archived`.

### Garantia de Imutabilidade (`resume_snapshots`)
Ao associar um currículo a uma candidatura (na criação ou via `POST /api/v1/applications/:id/snapshot`), o serviço grava uma fotografia imutável em `resume_snapshots`:
- Cópia profunda do `contentJson` naquele instante.
- Código fonte `.tex` exato gerado/editado.
- Caminho do PDF, texto linear ATS e `pageCount` (se já compilado).

Mesmo que o currículo original seja editado várias vezes ou excluído no futuro (`ON DELETE SET NULL`), o snapshot congelado permanece íntegro e auditável no modal `<dialog>` da tela **Candidaturas**.

---

## 3. Endpoints HTTP

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `GET` | `/api/v1/jobs/providers` | Status de configuração dos conectores oficiais |
| `POST` | `/api/v1/jobs/search` | Busca agregada multi-fonte com filtros tech |
| `POST` | `/api/v1/jobs/manual` | Importa vaga manual (LinkedIn, Gupy, Indeed, etc.) com guarda SSRF |
| `POST` / `GET` / `DELETE` | `/api/v1/jobs/save`, `/api/v1/jobs`, `/api/v1/jobs/:id` | Persiste, lista e remove vagas salvas |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/applications` & `/:id` | Gerencia candidaturas, notas e `status_history` |
| `POST` | `/api/v1/applications/:id/snapshot` | Congela snapshot imutável do currículo na candidatura |
| `GET` | `/api/v1/snapshots/:id` | Inspeciona o conteúdo exato congelado no snapshot |
