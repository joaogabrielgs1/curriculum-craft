import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { parseEnv } from "../../config/env.js";
import { MockLLMProvider } from "./infrastructure/providers/mock.provider.js";

const truthfulResume = {
  title: "Backend Truthful Baseline",
  language: "pt-BR" as const,
  templateId: "classic-harvard-ats" as const,
  content: {
    contact: {
      fullName: "João Gabriel",
      email: "joao@example.com",
    },
    summary: "Desenvolvedor Backend com Node.js, TypeScript e PostgreSQL.",
    experiences: [
      {
        id: "exp-1",
        company: "Tech Corp",
        role: "Backend Engineer",
        startDate: "2024-01",
        current: true,
        bullets: [
          "Otimizou consultas SQL no PostgreSQL reduzindo o tempo de resposta em 35%.",
          "Construiu endpoints REST em Node.js e TypeScript com validação Zod.",
        ],
      },
    ],
    projects: [],
    leadership: [],
    education: [],
    certifications: [],
    skills: [{ category: "Backend", items: ["Node.js", "TypeScript", "PostgreSQL"] }],
    languages: [],
  },
};

describe("Anti-Hallucination & Contract Evals (RN-01, RNF-05)", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  async function setupEvalApp(responder: () => unknown) {
    const provider = new MockLLMProvider("gemini", responder);
    const app = await buildApp({
      env: parseEnv({
        NODE_ENV: "test",
        AI_DEFAULT_PROVIDER: "gemini",
        GEMINI_API_KEY: "eval-key",
      }),
      logger: false,
      llmProviders: [provider],
    });
    cleanups.push(() => app.close());

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: truthfulResume,
    });
    const resumeId = created.json().resume.id as string;
    return { app, resumeId };
  }

  it("Eval 1: rejects fabricated metric invented by LLM (e.g. '47%' absent from resume)", async () => {
    const { app, resumeId } = await setupEvalApp(() => ({
      overallMatchScore: 80,
      summary: "Resumo",
      requirementsMatrix: [
        {
          requirement: "Node.js",
          priority: "must_have",
          status: "matched",
          evidenceInResume: "Construiu endpoints REST em Node.js e TypeScript com validação Zod.",
        },
      ],
      skillGaps: [],
      interviewTalkingPoints: ["Falar de Node.js"],
      suggestedDiffs: [
        {
          id: "hallucinated-metric",
          section: "experiences",
          targetItemId: "exp-1",
          before: "Construiu endpoints REST em Node.js e TypeScript com validação Zod.",
          after:
            "Construiu endpoints REST em Node.js e TypeScript elevando a conversão em 47% para 200k usuários.",
          rationale: "Adiciona métricas.",
          groundedInFact: true,
          requiresUserMetric: false,
        },
      ],
    }));

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/ai/tailor-resume",
      payload: {
        resumeId,
        jobDescription: "Vaga Backend Node.js e TypeScript para sistemas distribuídos.",
      },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe("AI_HALLUCINATION_DETECTED");
  });

  it("Eval 2: accepts existing truthful numbers (35%) and explicit [INSERIR MÉTRICA] placeholders", async () => {
    const { app, resumeId } = await setupEvalApp(() => ({
      overallMatchScore: 85,
      summary: "Resumo honesto.",
      requirementsMatrix: [
        {
          requirement: "PostgreSQL",
          priority: "must_have",
          status: "matched",
          evidenceInResume:
            "Otimizou consultas SQL no PostgreSQL reduzindo o tempo de resposta em 35%.",
        },
      ],
      skillGaps: [],
      interviewTalkingPoints: ["Explicar índices usados para ganhar 35% de latência."],
      suggestedDiffs: [
        {
          id: "truthful-diff",
          section: "experiences",
          targetItemId: "exp-1",
          before: "Otimizou consultas SQL no PostgreSQL reduzindo o tempo de resposta em 35%.",
          after:
            "Otimizou consultas SQL no PostgreSQL, reduzindo a latência em 35% em ambiente com [INSERIR MÉTRICA].",
          rationale: "Preserva dado real (35%) e pede métrica de escala ao usuário.",
          groundedInFact: true,
          requiresUserMetric: true,
        },
      ],
    }));

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/ai/tailor-resume",
      payload: {
        resumeId,
        jobDescription: "Vaga Backend PostgreSQL com foco em performance SQL.",
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().report.suggestedDiffs).toHaveLength(1);
  });

  it("Eval 3: rejects fabricated evidence in 3-state match matrix when 'matched' cites nonexistent facts", async () => {
    const { app, resumeId } = await setupEvalApp(() => ({
      overallMatchScore: 95,
      summary: "Match inflado.",
      requirementsMatrix: [
        {
          requirement: "Rust & Embedded Firmware",
          priority: "must_have",
          status: "matched",
          evidenceInResume: "Programou drivers de kernel em Rust para satélites espaciais.",
        },
      ],
      skillGaps: [],
      interviewTalkingPoints: [],
    }));

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/ai/match-job",
      payload: {
        resumeId,
        jobDescription: "Vaga Rust Embedded Firmware Developer em sistemas críticos.",
      },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe("AI_HALLUCINATION_DETECTED");
  });

  it("Eval 4: rejects diff referencing nonexistent 'before' sentence and rejects malformed Zod output", async () => {
    const { app, resumeId } = await setupEvalApp(() => ({
      overallMatchScore: 70,
      summary: "Resumo",
      requirementsMatrix: [],
      skillGaps: [],
      interviewTalkingPoints: [],
      suggestedDiffs: [
        {
          id: "fake-before",
          section: "experiences",
          targetItemId: "exp-1",
          before: "Liderou equipe de 20 engenheiros no Vale do Silício.",
          after: "Liderou equipe de engenharia distribuída.",
          rationale: "Ajuste",
          groundedInFact: true,
          requiresUserMetric: false,
        },
      ],
    }));

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/ai/tailor-resume",
      payload: {
        resumeId,
        jobDescription: "Vaga Tech Lead Node.js com experiência em liderança.",
      },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe("AI_HALLUCINATION_DETECTED");

    // Malformed contract output rejected cleanly with 502
    const brokenApp = await setupEvalApp(() => ({ invalidKey: "not-a-valid-report" }));
    const brokenRes = await brokenApp.app.inject({
      method: "POST",
      url: "/api/v1/ai/match-job",
      payload: {
        resumeId: brokenApp.resumeId,
        jobDescription: "Vaga Backend Node.js com PostgreSQL e TypeScript.",
      },
    });
    expect(brokenRes.statusCode).toBe(502);
    expect(brokenRes.json().error.code).toBe("AI_SCHEMA_VALIDATION_FAILED");
  });
});
