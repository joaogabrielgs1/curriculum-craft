import type { ResumeContent } from "@curriculum-craft/shared";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { parseEnv } from "../../config/env.js";
import { escapeLatex, escapeLatexUrl } from "./domain/latex-escape.js";
import { generateResumeLatex, toSafeFileSlug } from "./domain/latex-generator.js";
import { generateResumeMarkdown } from "./domain/markdown-generator.js";

function createSampleContent(overrides: Partial<ResumeContent> = {}): ResumeContent {
  return {
    contact: {
      fullName: "João Gabriel",
      email: "joao@example.com",
      phone: "+55 11 99999-0000",
      location: "São Paulo, Brasil",
      linkedin: "https://linkedin.com/in/joaogabrielgs1",
      github: "https://github.com/joaogabrielgs1",
    },
    summary:
      "Engenheiro Backend & IA focado em APIs de alta confiabilidade (Node.js & PostgreSQL).",
    experiences: [
      {
        id: "exp-1",
        company: "R&D Payments",
        role: "Backend Engineer (C# & Node.js)",
        location: "Remoto",
        startDate: "Jan 2024",
        current: true,
        bullets: [
          "Reduziu latência em 40% e economizou $10k/ano usando cache em Redis e node_modules enxuto.",
        ],
      },
    ],
    projects: [
      {
        id: "proj-1",
        name: "CurriculumCraft",
        description: "Plataforma local-first para currículos ATS e IA econômica.",
        url: "https://github.com/joaogabrielgs1/curriculum-craft",
        technologies: ["TypeScript", "Fastify", "PostgreSQL", "Docker"],
        bullets: ["Arquitetura modular com compilação LaTeX sob demanda."],
      },
    ],
    leadership: [],
    education: [
      {
        id: "edu-1",
        institution: "Universidade Federal",
        degree: "Bacharelado em Ciência da Computação",
        location: "Brasil",
        startDate: "2020",
        endDate: "2024",
        highlights: [],
      },
    ],
    certifications: [],
    skills: [
      { category: "Backend & Dados", items: ["Node.js", "TypeScript", "PostgreSQL", "C#"] },
      { category: "Infra & IA", items: ["Docker", "GitHub Actions", "Gemini API"] },
    ],
    languages: [
      { name: "Português", proficiency: "Nativo" },
      { name: "Inglês", proficiency: "Avançado" },
    ],
    ...overrides,
  };
}

describe("LaTeX escaping and slug utilities", () => {
  it("escapes all 10 special LaTeX characters safely", () => {
    const raw = "C# & R&D saved 40% ($10k) in node_modules/{core}^2 ~user \\path";
    const escaped = escapeLatex(raw);

    expect(escaped).toContain("C\\#");
    expect(escaped).toContain("R\\&D");
    expect(escaped).toContain("40\\%");
    expect(escaped).toContain("\\$10k");
    expect(escaped).toContain("node\\_modules");
    expect(escaped).toContain("\\{core\\}");
    expect(escaped).toContain("\\textasciicircum{}2");
    expect(escaped).toContain("\\textasciitilde{}user");
    expect(escaped).toContain("\\textbackslash{}path");
  });

  it("escapes special characters inside URLs and generates clean file slugs", () => {
    expect(escapeLatexUrl("https://example.com/a%20b#top")).toBe(
      "https://example.com/a\\%20b\\#top",
    );
    expect(toSafeFileSlug("Currículo Backend (Node.js) — 2026!")).toBe(
      "curriculo-backend-node-js-2026",
    );
  });
});

describe("Deterministic LaTeX generators (ATS templates)", () => {
  it("generates classic-harvard-ats in PT-BR with ATS Unicode mapping and omits empty sections", () => {
    const tex = generateResumeLatex({
      language: "pt-BR",
      templateId: "classic-harvard-ats",
      content: createSampleContent(),
    });

    expect(tex).toContain("\\usepackage[brazil]{babel}");
    expect(tex).toContain("\\input{glyphtounicode}");
    expect(tex).toContain("\\pdfgentounicode=1");
    expect(tex).toContain("devcelio/resume-template");
    expect(tex).toContain("\\section{Resumo Profissional}");
    expect(tex).toContain("\\section{Experiência}");
    expect(tex).toContain("\\section{Projetos}");
    expect(tex).toContain("\\section{Habilidades}");
    expect(tex).toContain("\\section{Formação Acadêmica}");
    // Empty sections must not appear
    expect(tex).not.toContain("\\section{Atividades de Liderança}");
    expect(tex).not.toContain("\\section{Certificações}");
    // Escaped content inside bullets and company
    expect(tex).toContain("R\\&D Payments");
    expect(tex).toContain("40\\%");
    expect(tex).toContain("\\$10k/ano");
  });

  it("generates ultra-ats-linear in English strictly without tables", () => {
    const tex = generateResumeLatex({
      language: "en",
      templateId: "ultra-ats-linear",
      content: createSampleContent(),
    });

    expect(tex).toContain("\\usepackage[english]{babel}");
    expect(tex).toContain("\\pdfgentounicode=1");
    expect(tex).toContain("\\section{Experience}");
    expect(tex).toContain("\\section{Projects}");
    expect(tex).toContain("\\section{Skills}");
    expect(tex).toContain("\\hfill");
    // Must not use tabularx or tabular environments
    expect(tex).not.toContain("tabularx");
    expect(tex).not.toContain("\\begin{tabular}");
  });

  it("respects customLatex when preferCustomLatex is enabled and regenerates when disabled", () => {
    const custom = "\\documentclass{article}\\begin{document}Custom\\end{document}";

    const effective = generateResumeLatex({
      language: "pt-BR",
      templateId: "classic-harvard-ats",
      content: createSampleContent(),
      customLatex: custom,
    });
    expect(effective).toBe(custom);

    const regenerated = generateResumeLatex(
      {
        language: "pt-BR",
        templateId: "classic-harvard-ats",
        content: createSampleContent(),
        customLatex: custom,
      },
      { preferCustomLatex: false },
    );
    expect(regenerated).toContain("\\section{Experiência}");
  });
});

describe("Deterministic Markdown generator", () => {
  it("renders structured Markdown in PT-BR and EN omitting empty sections", () => {
    const mdPt = generateResumeMarkdown({
      language: "pt-BR",
      content: createSampleContent(),
    });

    expect(mdPt).toContain("# João Gabriel");
    expect(mdPt).toContain("## Resumo Profissional");
    expect(mdPt).toContain("## Experiência");
    expect(mdPt).toContain(
      "### [CurriculumCraft](https://github.com/joaogabrielgs1/curriculum-craft)",
    );
    expect(mdPt).not.toContain("## Certificações");

    const mdEn = generateResumeMarkdown({
      language: "en",
      content: createSampleContent(),
    });
    expect(mdEn).toContain("## Professional Summary");
    expect(mdEn).toContain("## Experience");
  });
});

describe("Document export HTTP endpoints", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  it("exports .tex (effective & generated) and .md with proper headers", async () => {
    const app = await buildApp({
      env: parseEnv({ NODE_ENV: "test" }),
      logger: false,
    });
    cleanups.push(() => app.close());

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: {
        title: "Currículo Backend Node.js",
        language: "pt-BR",
        templateId: "ultra-ats-linear",
        content: createSampleContent(),
        customLatex: "% custom tex override",
      },
    });
    const resumeId = createRes.json().resume.id as string;

    const texEffective = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${resumeId}/export/latex`,
    });
    expect(texEffective.statusCode).toBe(200);
    expect(texEffective.headers["content-type"]).toContain("text/x-tex");
    expect(texEffective.headers["content-disposition"]).toContain("curriculo-backend-node-js.tex");
    expect(texEffective.body).toBe("% custom tex override");

    const texGenerated = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${resumeId}/export/latex?mode=generated`,
    });
    expect(texGenerated.statusCode).toBe(200);
    expect(texGenerated.body).toContain("template: ultra-ats-linear");

    const mdRes = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${resumeId}/export/markdown`,
    });
    expect(mdRes.statusCode).toBe(200);
    expect(mdRes.headers["content-type"]).toContain("text/markdown");
    expect(mdRes.headers["content-disposition"]).toContain("curriculo-backend-node-js.md");
    expect(mdRes.body).toContain("# João Gabriel");

    const notFoundRes = await app.inject({
      method: "GET",
      url: "/api/v1/resumes/550e8400-e29b-41d4-a716-446655440000/export/latex",
    });
    expect(notFoundRes.statusCode).toBe(404);
  });
});
