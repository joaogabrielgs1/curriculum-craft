import { deterministicAtsReportSchema, type ResumeContent } from "@curriculum-craft/shared";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { parseEnv } from "../../config/env.js";
import {
  hasFirstPersonPronoun,
  hasPassiveOrWeakPhrase,
  hasQuantifiedMetric,
  startsWithStrongActionVerb,
} from "./domain/action-verbs.js";
import { auditResumeDeterministically } from "./domain/ats-auditor.js";

function createStrongResumePtBr(): ResumeContent {
  return {
    contact: {
      fullName: "João Gabriel",
      email: "joao@example.com",
      location: "São Paulo, Brasil (Remoto)",
      linkedin: "https://linkedin.com/in/joaogabrielgs1",
      github: "https://github.com/joaogabrielgs1",
    },
    summary:
      "Engenheiro Backend & IA focado em Node.js, TypeScript, PostgreSQL, Docker e arquiteturas modulares com alta confiabilidade e observabilidade.",
    experiences: [
      {
        id: "exp-1",
        company: "Acme Payments",
        role: "Backend Engineer",
        location: "Remoto",
        startDate: "Jan 2024",
        current: true,
        bullets: [
          "Reduziu latência p95 da API de checkout de 850ms para 210ms com cache em Redis e índices PostgreSQL.",
          "Arquitetou pipeline de validação de contratos com Zod e Vitest atingindo 92% de cobertura em serviços críticos.",
          "Automatizou deploy local com Docker Compose reduzindo o tempo de onboarding de novos devs em 60%.",
        ],
      },
      {
        id: "exp-2",
        company: "Cloud Labs",
        role: "Desenvolvedor Node.js",
        location: "São Paulo, Brasil",
        startDate: "Mar 2022",
        endDate: "Dez 2023",
        current: false,
        bullets: [
          "Implementou integração assíncrona com 3 provedores externos de pagamento processando 15k eventos/dia.",
          "Refatorou consultas SQL críticas reduzindo uso de CPU do banco em 35% durante picos de tráfego.",
        ],
      },
    ],
    projects: [
      {
        id: "proj-1",
        name: "CurriculumCraft",
        description: "Plataforma local-first para currículos em LaTeX otimizados para ATS.",
        url: "https://github.com/joaogabrielgs1/curriculum-craft",
        technologies: ["TypeScript", "Fastify", "PostgreSQL", "Docker", "TinyTeX"],
        bullets: [
          "Projetou arquitetura Ports & Adapters com compilação LaTeX sob demanda e auditoria ATS a custo zero de tokens.",
        ],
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
      { category: "Backend", items: ["Node.js", "TypeScript", "Fastify", "PostgreSQL", "Redis"] },
      { category: "Infra & IA", items: ["Docker", "GitHub Actions", "Vitest", "LLM Gateways"] },
    ],
    languages: [
      { name: "Português", proficiency: "Nativo" },
      { name: "Inglês", proficiency: "Avançado" },
    ],
  };
}

describe("ATS deterministic linguistic helpers", () => {
  it("recognizes strong action verbs in PT-BR and EN", () => {
    expect(startsWithStrongActionVerb("Reduziu latência em 40%.", "pt-BR")).toBe(true);
    expect(startsWithStrongActionVerb("Otimização de queries PostgreSQL.", "pt-BR")).toBe(true);
    expect(startsWithStrongActionVerb("Responsável por manter servidores.", "pt-BR")).toBe(false);

    expect(startsWithStrongActionVerb("Engineered distributed API gateway.", "en")).toBe(true);
    expect(startsWithStrongActionVerb("Cut p95 latency by 50%.", "en")).toBe(true);
    expect(startsWithStrongActionVerb("Worked on backend tasks.", "en")).toBe(false);
  });

  it("detects first-person pronouns and passive/weak phrases accurately", () => {
    expect(hasFirstPersonPronoun("Eu desenvolvi a API principal.", "pt-BR")).toBe(true);
    expect(hasFirstPersonPronoun("Desenvolvi a API principal.", "pt-BR")).toBe(true);
    expect(hasFirstPersonPronoun("Desenvolveu a API principal.", "pt-BR")).toBe(false);

    expect(hasFirstPersonPronoun("I built the billing service.", "en")).toBe(true);
    expect(hasFirstPersonPronoun("Built the billing service.", "en")).toBe(false);

    expect(hasPassiveOrWeakPhrase("Responsável por manter bancos de dados.", "pt-BR")).toBe(true);
    expect(hasPassiveOrWeakPhrase("Responsible for maintaining APIs.", "en")).toBe(true);
  });

  it("detects quantified metrics while ignoring standalone years", () => {
    expect(hasQuantifiedMetric("Reduziu latência em 40%")).toBe(true);
    expect(hasQuantifiedMetric("Economizou $10k/ano")).toBe(true);
    expect(hasQuantifiedMetric("Processou 200 req/s")).toBe(true);
    expect(hasQuantifiedMetric("Atuou no projeto durante 2024 sem métricas")).toBe(false);
  });
});

describe("Deterministic ATS auditor (zero tokens)", () => {
  it("scores an exemplary 1-page PT-BR tech resume high with zero errors", () => {
    const report = auditResumeDeterministically({
      language: "pt-BR",
      content: createStrongResumePtBr(),
      pageCount: 1,
    });

    // Valida conformidade estrita com contrato compartilhado Zod
    expect(() => deterministicAtsReportSchema.parse(report)).not.toThrow();
    expect(report.score).toBeGreaterThanOrEqual(95);
    expect(report.issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("catches structural, date consistency, language, metrics and multi-page issues", () => {
    const weakContent: ResumeContent = {
      contact: {
        fullName: "Candidato Teste",
        email: "teste@example.com",
      },
      summary: "Eu sou um desenvolvedor buscando oportunidades.",
      experiences: [
        {
          id: "e1",
          company: "Empresa A",
          role: "Dev",
          startDate: "01/2024",
          current: true,
          bullets: [
            "Eu ajudei a manter o sistema web.",
            "Responsável por corrigir bugs no backend.",
          ],
        },
        {
          id: "e2",
          company: "Empresa B",
          role: "Estagiário",
          startDate: "Jan 2023",
          endDate: "Dez 2023",
          current: false,
          bullets: [],
        },
      ],
      projects: [],
      leadership: [],
      education: [],
      certifications: [],
      skills: [],
      languages: [],
    };

    const report = auditResumeDeterministically({
      language: "pt-BR",
      content: weakContent,
      pageCount: 2,
    });

    const codes = report.issues.map((i) => i.code);
    expect(codes).toContain("CONTACT_MISSING_TECH_LINKS");
    expect(codes).toContain("SUMMARY_FIRST_PERSON");
    expect(codes).toContain("SKILLS_EMPTY");
    expect(codes).toContain("EXPERIENCE_WITHOUT_BULLETS");
    expect(codes).toContain("DATE_FORMAT_INCONSISTENT");
    expect(codes).toContain("FIRST_PERSON_PRONOUN");
    expect(codes).toContain("PASSIVE_OR_WEAK_PHRASE");
    expect(codes).toContain("WEAK_ACTION_VERBS");
    expect(codes).toContain("LOW_QUANTIFIED_IMPACT");
    expect(codes).toContain("WORD_COUNT_LOW");
    expect(codes).toContain("PAGE_COUNT_EXCEEDED");
    expect(report.score).toBeLessThan(35);
  });
});

describe("ATS Audit HTTP routes (/api/v1/ats)", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  it("audits saved resume and draft preview at zero token cost", async () => {
    const app = await buildApp({
      env: parseEnv({ NODE_ENV: "test" }),
      logger: false,
    });
    cleanups.push(() => app.close());

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: {
        title: "Backend PT-BR",
        language: "pt-BR",
        content: createStrongResumePtBr(),
      },
    });
    const resumeId = created.json().resume.id as string;

    const auditRes = await app.inject({
      method: "POST",
      url: `/api/v1/ats/audit/${resumeId}`,
    });
    expect(auditRes.statusCode).toBe(200);
    const body = auditRes.json();
    expect(body.mode).toBe("deterministic");
    expect(body.tokenCost).toBe(0);
    expect(body.report.score).toBeGreaterThanOrEqual(95);

    const previewRes = await app.inject({
      method: "POST",
      url: "/api/v1/ats/audit-preview",
      payload: {
        language: "pt-BR",
        content: createStrongResumePtBr(),
        pageCount: 2,
      },
    });
    expect(previewRes.statusCode).toBe(200);
    expect(previewRes.json().tokenCost).toBe(0);
    expect(
      previewRes
        .json()
        .report.issues.some((i: { code: string }) => i.code === "PAGE_COUNT_EXCEEDED"),
    ).toBe(true);

    const notFound = await app.inject({
      method: "POST",
      url: "/api/v1/ats/audit/550e8400-e29b-41d4-a716-446655440000",
    });
    expect(notFound.statusCode).toBe(404);
  });
});
