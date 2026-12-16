# ADR-0003: PostgreSQL 16 em Docker (`pgvector`) + Drizzle ORM como Persistência Local

- **Status:** Aceita
- **Data:** 2026-12-15

## Contexto
O CurriculumCraft precisa armazenar dados relacionais íntegros (candidaturas vinculadas a snapshots imutáveis, deduplicação de vagas, logs de uso de IA e cache por hash) combinados com documentos estruturados flexíveis (conteúdo completo de múltiplos currículos e relatórios ATS). Também queremos pavimentar o caminho para busca vetorial com embeddings na fase pós-MVP.

## Decisão
Utilizar **PostgreSQL 16** (imagem Docker oficial `pgvector/pgvector:pg16` com volume local persistente) como banco de dados local e **Drizzle ORM** como camada de schema, migrations e queries em TypeScript. Arquivos PDF compilados serão salvos em volume local (`./data/pdfs`), armazenando apenas o caminho no banco.

## Alternativas Consideradas
- **SQLite:** Mais leve (arquivo único sem container), porém menos representativo de ambientes de produção Backend e sem a experiência nativa de `JSONB`, `tsvector` e `pgvector` do PostgreSQL.
- **MongoDB:** Flexível para JSON, mas inferior em integridade relacional (snapshots imutáveis, chaves estrangeiras e consultas analíticas de consumo de IA).
- **Prisma ORM:** Excelente produtividade inicial, mas mais pesado e abstrai demais o SQL real; Drizzle favorece o aprendizado direto de SQL, índices e transações.

## Consequências
### Positivas
- Experiência direta com a stack de dados mais valorizada em vagas de Backend e AI Engineering.
- `JSONB` resolve com elegância os currículos estruturados e snapshots; `pgvector` já deixa a infraestrutura pronta para busca semântica na v1.1/v2.0 sem adicionar outro banco.
- Volume local evita inflar o PostgreSQL com arquivos binários de PDF.

### Negativas / Trade-offs
- Requer o container do PostgreSQL rodando via Docker Compose (mitigado por ser um único comando `docker compose up`).
