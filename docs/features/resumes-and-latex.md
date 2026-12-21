# Módulo: Currículos, Motor LaTeX Sob Demanda & Visão do Robô ATS

**Localização:** `apps/api/src/modules/resumes/`, `apps/api/src/modules/documents/`, `apps/web/src/features/resumes/`  
**ADRs relacionadas:** `ADR-0001`, `ADR-0002`, `ADR-0004`

---

## 1. Múltiplos Currículos Independentes (`resumes`)

Ao contrário de plataformas centradas em um único "perfil mestre", o **CurriculumCraft** permite manter quantos currículos independentes forem necessários (por exemplo: *Backend Node.js PT-BR*, *Backend Engineer EN*, *AI Engineer EN*).

- **Clonagem isolada (`parent_resume_id`):** `POST /api/v1/resumes/:id/clone` cria uma cópia profunda independente apontando para o currículo de origem (rastreabilidade sem acoplamento).
- **Backup & Restore local em JSON:** `GET /api/v1/resumes/backup` e `POST /api/v1/resumes/backup/import` (modos `append` e `replace` transacional) garantem portabilidade total dos dados sem depender de nuvem.

---

## 2. Geração Determinística de LaTeX e Markdown (0 tokens)

O gerador converte o JSON estruturado (`ResumeContent`) em `.tex` e `.md` de forma 100% determinística:

- **Sanitização LaTeX rigorosa (`latex-escape.ts`):** escapa caracteres reservados (`\`, `%`, `&`, `$`, `#`, `_`, `{`, `}`, `~`, `^`) prevenindo quebra de compilação ou injeção de comandos TeX.
- **Templates otimizados para ATS:**
  - `classic-harvard-ats`: coluna única, hierarquia tipográfica limpa, suporte nativo a `pt-BR` e `en`, `\pdfgentounicode=1` para extração fiel de acentos e símbolos (inspirado em `devcelio/resume-template`, Apache-2.0).
  - `ultra-ats-linear`: layout 100% linear sem tabelas para máxima compatibilidade com parsers ATS legados.
- **Edição manual opcional (`customLatex`):** o usuário pode customizar o `.tex` diretamente e escolher compilar o modo `effective` (manual se presente) ou `generated` (a partir do JSON).

---

## 3. Compilação Sob Demanda em Docker (`TinyTeX`)

A compilação `.tex → .pdf` **nunca dispara a cada tecla digitada** — ocorre apenas quando o usuário aciona explicitamente o botão **Compilar PDF** (`POST /api/v1/resumes/:id/compile`).

### Controles de Segurança & Confiabilidade (`CliLatexCompiler`)
1. Execução via `execFile` (sem shell intermediário), eliminando risco de *command injection*.
2. Flags obrigatórias: `-no-shell-escape`, `-interaction=nonstopmode`, `-halt-on-error`.
3. Diretório temporário isolado por compilação e removido no bloco `finally`.
4. Timeout rígido de `15s` (`LATEX_COMPILE_TIMEOUT_MS`).
5. **Parser amigável de erros (`latex-error-parser.ts`):** quando há erro de sintaxe `.tex`, retorna **HTTP `422`** com a linha exata, dica de correção e trecho do log.

---

## 4. Visão do Robô ATS & Verificação de 1 Página (`unpdf`)

Logo após gerar o `.pdf`, o `UnpdfInspector` extrai o texto linear real diretamente dos bytes do PDF compilado:
- Calcula `pageCount` e emite alerta inteligente (`onePageCheck`) quando o currículo ultrapassa 1 página.
- Exibe o texto linear exato lido por robôs ATS na aba **Visão do Robô ATS** (`GET /api/v1/resumes/:id/ats-preview`), permitindo detectar problemas de codificação, hifenização quebrada ou perda de texto antes de enviar a candidatura.

---

## 5. Endpoints HTTP

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/resumes` | Lista ou cria um currículo estruturado |
| `GET` / `PATCH` / `DELETE` | `/api/v1/resumes/:id` | Lê, atualiza ou remove um currículo |
| `POST` | `/api/v1/resumes/:id/clone` | Clona criando versão independente |
| `GET` / `POST` | `/api/v1/resumes/backup` & `/backup/import` | Exporta/importa backup completo em JSON |
| `POST` | `/api/v1/resumes/:id/compile` | Compila `.tex → .pdf` sob demanda + extração ATS |
| `GET` | `/api/v1/resumes/:id/export/{pdf,latex,markdown}` | Baixa artefatos finais |
| `GET` | `/api/v1/resumes/:id/ats-preview` | Retorna texto linear extraído do último PDF compilado |
