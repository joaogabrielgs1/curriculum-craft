# ADR-0004: Compilação LaTeX Sob Demanda via TinyTeX (`pdflatex`) no Docker + Validação ATS

- **Status:** Aceita
- **Data:** 2026-12-15

## Contexto
Um diferencial central do CurriculumCraft é gerar currículos em **LaTeX real** com máxima compatibilidade com sistemas **ATS (Applicant Tracking Systems)**, mantendo imagens Docker leves e sem desperdiçar CPU com recompilações contínuas durante a digitação.

A revisão do projeto open source `devcelio/resume-template` (Apache 2.0) confirmou a eficácia de templates baseados em `inputenc`, `fontenc` e `babel` (PT-BR e EN), bem como o valor de verificar automaticamente a contagem de páginas após compilar.

## Decisão
1. **Compilação estritamente sob demanda:** O PDF só é compilado quando o usuário aciona explicitamente **"Compilar PDF"** (sem renderização automática a cada tecla).
2. **Engine padrão no Docker:** Instalar **TinyTeX (`pdflatex`)** no container `apps/api` com o conjunto mínimo pré-instalado de pacotes necessários para currículos em PT-BR e EN (`geometry`, `parskip`, `microtype`, `enumitem`, `titlesec`, `array`, `tabularx`, `hyperref`, `bookmark`, `xurl`, `babel-english`, `babel-portuges`, `glyphtounicode`), garantindo compilação 100% offline e previsível.
3. **Abstração via `LatexCompilerPort`:** Permitir alternar para `tectonic` ou `pdflatex` local (ex.: Basic MiKTeX fora do Docker) via variável `LATEX_ENGINE`.
4. **Garantias ATS e Segurança:**
   - Incluir `\input{glyphtounicode}` e `\pdfgentounicode=1` nos templates gerados;
   - Oferecer dois templates no MVP: `classic-harvard-ats` (inspirado no `devcelio/resume-template`) e `ultra-ats-linear` (sem tabelas);
   - Executar compilação sempre com `-no-shell-escape`, `-interaction=nonstopmode`, diretório temporário isolado e timeout de 15s;
   - Após compilar, extrair o texto linear puro do PDF (`pdf-parse` / `pdfjs-dist`) para a **"Visão do Robô ATS"** e retornar `pageCount` com alerta de 1 página.

## Alternativas Consideradas
- **TeX Live completo no Docker:** Imagem de 3–5 GB e builds lentíssimos.
- **HTML/CSS → PDF via Playwright/Chromium:** Bom preview instantâneo, mas não compila `.tex` real e exige Chromium (~500 MB) no container.
- **TeXstudio / Basic MiKTeX no container:** TeXstudio é uma IDE gráfica (não compilador), e MiKTeX tem maior atrito operacional em containers Linux do que TinyTeX.

## Consequências
### Positivas
- Imagem Docker enxuta (~250–350 MB de camada TeX) e compilação 100% determinística/offline.
- Suporta tanto geração automática a partir do JSON estruturado quanto edição manual de `.tex`.
- Validação real de como robôs ATS leem o PDF gerado + alerta automático de página única.

### Negativas / Trade-offs
- Não há preview visual instantâneo a cada tecla digitada (escolha intencional para priorizar compilação LaTeX real sob demanda e economia de recursos).
