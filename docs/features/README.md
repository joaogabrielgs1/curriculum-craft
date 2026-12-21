# Documentação Técnica por Módulo — CurriculumCraft `v1.0.0`

Esta pasta documenta o desenho interno, decisões de implementação, contratos HTTP e garantias de segurança/testes de cada módulo do **CurriculumCraft**.

| Módulo | Documento | Princípio Central |
| :--- | :--- | :--- |
| **Currículos & LaTeX/PDF ATS** | [resumes-and-latex.md](resumes-and-latex.md) | Múltiplos currículos independentes + compilação LaTeX sob demanda (`TinyTeX`) + Visão do Robô ATS |
| **Motor ATS Determinístico** | [deterministic-ats.md](deterministic-ats.md) | Auditoria estrutural, linguística e cobertura de palavras-chave tech a **0 tokens** |
| **Vagas Éticas & Candidaturas** | [jobs-and-applications.md](jobs-and-applications.md) | Conectores oficiais (sem scraping), guarda SSRF e funil com **snapshots imutáveis** |
| **AI Gateway & FinOps** | [ai-gateway-and-finops.md](ai-gateway-and-finops.md) | Multi-provedor (Gemini/OpenAI/Ollama), cache SHA-256, `BudgetGuard` (`429`) e anti-alucinação |

Para a visão macro e decisões históricas, consulte também:
- [Requisitos do Produto](../requirements.md)
- [Arquitetura e Modelagem](../architecture.md)
- [ADRs (`0001`–`0006`)](../adr/README.md)
