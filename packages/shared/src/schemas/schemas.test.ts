import { describe, expect, it } from "vitest";
import {
  aiTailorReportSchema,
  appSettingsSchema,
  cloneResumeInputSchema,
  createApplicationInputSchema,
  createManualJobInputSchema,
  createResumeInputSchema,
  deterministicAtsReportSchema,
} from "../index.js";

describe("Resume schemas", () => {
  it("parses a minimal valid resume applying sensible ATS defaults", () => {
    const parsed = createResumeInputSchema.parse({
      title: "Backend Node.js (PT-BR)",
      content: {
        contact: {
          fullName: "João Gabriel",
          email: "joao@example.com",
          github: "https://github.com/joaogabrielgs1",
        },
        skills: [{ category: "Backend", items: ["Node.js", "TypeScript", "PostgreSQL"] }],
      },
    });

    expect(parsed.language).toBe("pt-BR");
    expect(parsed.templateId).toBe("classic-harvard-ats");
    expect(parsed.content.experiences).toEqual([]);
    expect(parsed.content.projects).toEqual([]);
  });

  it("rejects invalid email and empty skill category", () => {
    const invalidEmail = createResumeInputSchema.safeParse({
      title: "Invalid Resume",
      content: {
        contact: {
          fullName: "João",
          email: "email-invalido",
        },
      },
    });
    expect(invalidEmail.success).toBe(false);

    const emptySkills = createResumeInputSchema.safeParse({
      title: "Empty Skills",
      content: {
        contact: {
          fullName: "João",
          email: "joao@example.com",
        },
        skills: [{ category: "Backend", items: [] }],
      },
    });
    expect(emptySkills.success).toBe(false);
  });

  it("validates cloneResumeInputSchema", () => {
    const cloned = cloneResumeInputSchema.parse({
      title: "Backend Node.js - Vaga Empresa X",
      templateId: "ultra-ats-linear",
    });

    expect(cloned.templateId).toBe("ultra-ats-linear");
  });
});

describe("Job and Application schemas", () => {
  it("validates manual job input and rejects too-short descriptions", () => {
    const valid = createManualJobInputSchema.parse({
      title: "Backend Engineer (Node.js)",
      company: "Acme Tech",
      workMode: "remote",
      seniority: "junior",
      url: "https://example.com/jobs/backend-node",
      rawDescription:
        "Buscamos pessoa desenvolvedora Backend com experiência em Node.js, TypeScript, PostgreSQL e Docker.",
    });

    expect(valid.workMode).toBe("remote");

    const tooShort = createManualJobInputSchema.safeParse({
      title: "Dev",
      company: "Acme",
      rawDescription: "curto demais",
    });
    expect(tooShort.success).toBe(false);
  });

  it("requires valid UUID for jobId in application creation", () => {
    const invalid = createApplicationInputSchema.safeParse({
      jobId: "not-a-uuid",
      status: "saved",
    });
    expect(invalid.success).toBe(false);

    const valid = createApplicationInputSchema.safeParse({
      jobId: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.status).toBe("saved");
    }
  });
});

describe("ATS and AI Tailor report schemas", () => {
  it("validates deterministic ATS report bounds", () => {
    const valid = deterministicAtsReportSchema.parse({
      score: 88,
      pageCount: 1,
      wordCount: 410,
      issues: [
        {
          code: "FIRST_PERSON_PRONOUN",
          severity: "warning",
          section: "experiences",
          message: "Uso de primeira pessoa detectado em bullet.",
        },
      ],
      matchedKeywords: ["Node.js", "PostgreSQL"],
      missingKeywords: ["Redis"],
      keywordCoveragePercent: 66.7,
    });

    expect(valid.score).toBe(88);

    const outOfRange = deterministicAtsReportSchema.safeParse({
      score: 120,
      wordCount: 300,
    });
    expect(outOfRange.success).toBe(false);
  });

  it("validates 3-state requirements matrix and grounded diffs", () => {
    const report = aiTailorReportSchema.parse({
      overallMatchScore: 79,
      summary: "Boa aderência em backend Node.js/PostgreSQL; gap principal em Kubernetes.",
      requirementsMatrix: [
        {
          requirement: "Node.js & TypeScript",
          priority: "must_have",
          status: "matched",
          evidenceInResume: "Desenvolveu API REST em Node.js com TypeScript.",
        },
        {
          requirement: "Kubernetes",
          priority: "nice_to_have",
          status: "related",
          evidenceInResume: "Containerização de serviços com Docker Compose.",
          note: "Possui base em containers, mas sem orquestração Kubernetes listada.",
        },
        {
          requirement: "Go",
          priority: "nice_to_have",
          status: "gap",
          evidenceInResume: null,
        },
      ],
      skillGaps: ["Go", "Kubernetes"],
      interviewTalkingPoints: ["Explicar experiência prática com Docker e plano de estudo em K8s."],
      suggestedDiffs: [
        {
          id: "diff-1",
          section: "experiences",
          targetItemId: "exp-1",
          before: "Fiz API em Node.",
          after: "Desenvolveu API REST em Node.js e TypeScript com validação de contratos.",
          rationale: "Remove 1ª pessoa e destaca palavras-chave literais da vaga.",
          groundedInFact: true,
          requiresUserMetric: true,
        },
      ],
    });

    expect(report.requirementsMatrix).toHaveLength(3);
    expect(report.suggestedDiffs[0]?.groundedInFact).toBe(true);
  });
});

describe("AppSettings (AI FinOps) schema", () => {
  it("applies safe local-first defaults and blocks negative budgets", () => {
    const defaults = appSettingsSchema.parse({});
    expect(defaults.defaultAiProvider).toBe("none");
    expect(defaults.cacheEnabled).toBe(true);
    expect(defaults.dailyTokenLimit).toBe(50_000);
    expect(defaults.monthlyBudgetUsd).toBe(2);

    const negativeBudget = appSettingsSchema.safeParse({
      monthlyBudgetUsd: -1,
    });
    expect(negativeBudget.success).toBe(false);

    const negativeTokens = appSettingsSchema.safeParse({
      dailyTokenLimit: -100,
    });
    expect(negativeTokens.success).toBe(false);
  });
});
