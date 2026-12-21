import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { buildApp } from "../../app.js";
import { parseEnv } from "../../config/env.js";
import type { PdfInspectorPort } from "../documents/ports/pdf-inspector.port.js";
import { InMemoryAiFinopsRepository } from "./infrastructure/in-memory-ai-finops.repository.js";
import { GeminiLLMProvider } from "./infrastructure/providers/gemini.provider.js";
import { MockLLMProvider } from "./infrastructure/providers/mock.provider.js";
import { OllamaLLMProvider } from "./infrastructure/providers/ollama.provider.js";
import { OpenAiLLMProvider } from "./infrastructure/providers/openai.provider.js";

const sampleResumePayload = {
  title: "Backend Node.js (PT-BR)",
  language: "pt-BR" as const,
  targetRole: "Backend Engineer",
  templateId: "classic-harvard-ats" as const,
  content: {
    contact: {
      fullName: "João Gabriel",
      email: "joao@example.com",
      location: "São Paulo, Brasil",
    },
    summary: "Desenvolvedor backend focado em Node.js, TypeScript e PostgreSQL.",
    experiences: [
      {
        id: "exp-1",
        company: "Acme Labs",
        role: "Backend Developer",
        startDate: "2024-01",
        current: true,
        bullets: [
          "Desenvolveu APIs REST em Node.js e TypeScript integradas ao PostgreSQL.",
          "Containerizou microsserviços com Docker Compose para ambiente local.",
        ],
      },
    ],
    projects: [],
    leadership: [],
    education: [
      {
        id: "edu-1",
        institution: "Universidade Federal",
        degree: "Ciência da Computação",
        startDate: "2021",
        endDate: "2025",
        highlights: [],
      },
    ],
    certifications: [],
    skills: [{ category: "Backend", items: ["Node.js", "TypeScript", "PostgreSQL", "Docker"] }],
    languages: [{ name: "Português", proficiency: "Nativo" }],
  },
};

describe("LLM Provider Adapters (zero external network calls)", () => {
  it("GeminiLLMProvider uses @google/genai interactions API, upgrades legacy models and parses usage", async () => {
    const captured: { params: Record<string, unknown> | null } = { params: null };
    const provider = new GeminiLLMProvider("fake-gemini-key", () => ({
      interactions: {
        async create(params) {
          captured.params = params;
          return {
            output_text: JSON.stringify({ skills: ["Node.js", "PostgreSQL"] }),
            usage: { total_input_tokens: 150, total_output_tokens: 45 },
          };
        },
      },
    }));

    expect(provider.isConfigured()).toBe(true);
    const res = await provider.generateStructured({
      model: "gemini-2.5-flash", // legacy model should auto-upgrade
      systemInstruction: "Extract skills.",
      prompt: "Need Node.js and PostgreSQL",
      schema: z.object({ skills: z.array(z.string()) }),
      schemaName: "test_skills",
      maxOutputTokens: 200,
    });

    expect(res.model).toBe("gemini-3.5-flash-lite");
    expect(captured.params?.model).toBe("gemini-3.5-flash-lite");
    expect(captured.params?.store).toBe(false);
    expect(res.data.skills).toEqual(["Node.js", "PostgreSQL"]);
    expect(res.inputTokens).toBe(150);
    expect(res.outputTokens).toBe(45);
  });

  it("OpenAiLLMProvider calls /chat/completions via mocked fetch and extracts real token usage", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ summary: "OK" }) } }],
          usage: { prompt_tokens: 210, completion_tokens: 60 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const provider = new OpenAiLLMProvider(
      "fake-openai-key",
      "https://api.openai.com/v1",
      mockFetch,
    );
    const res = await provider.generateStructured({
      model: "gpt-4o-mini",
      systemInstruction: "Return JSON.",
      prompt: "Hello",
      schema: z.object({ summary: z.string() }),
      schemaName: "summary_test",
      maxOutputTokens: 100,
    });

    expect(res.data.summary).toBe("OK");
    expect(res.inputTokens).toBe(210);
    expect(res.outputTokens).toBe(60);
  });

  it("OllamaLLMProvider calls local /api/chat and /api/tags via mocked fetch at zero cost", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/tags")) {
        return new Response(JSON.stringify({ models: [{ name: "llama3.2:latest" }] }), {
          status: 200,
        });
      }
      return new Response(
        JSON.stringify({
          message: { content: '```json\n{"ok": true}\n```' },
          prompt_eval_count: 95,
          eval_count: 15,
        }),
        { status: 200 },
      );
    };

    const provider = new OllamaLLMProvider("http://localhost:11434", mockFetch);
    const conn = await provider.testConnection("llama3.2");
    expect(conn.ok).toBe(true);
    expect(conn.message).toContain("disponível");

    const res = await provider.generateStructured({
      model: "llama3.2",
      systemInstruction: "Return JSON",
      prompt: "Ping",
      schema: z.object({ ok: z.boolean() }),
      schemaName: "ping",
      maxOutputTokens: 50,
    });
    expect(res.data.ok).toBe(true);
    expect(res.inputTokens).toBe(95);
    expect(res.outputTokens).toBe(15);
  });
});

describe("Settings API, AI Gateway FinOps (Cache, BudgetGuard, Tiering, Ledger) & Workflows", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  it("degrades gracefully when AI is disabled (none) while keeping Settings API and deterministic ATS alive", async () => {
    const app = await buildApp({
      env: parseEnv({ NODE_ENV: "test", AI_DEFAULT_PROVIDER: "none" }),
      logger: false,
    });
    cleanups.push(() => app.close());

    const settingsRes = await app.inject({ method: "GET", url: "/api/v1/settings" });
    expect(settingsRes.statusCode).toBe(200);
    expect(settingsRes.json().settings.defaultAiProvider).toBe("none");
    expect(settingsRes.json().providers).toHaveLength(3);

    const aiRes = await app.inject({
      method: "POST",
      url: "/api/v1/ai/extract-job",
      payload: {
        rawText: "Vaga Backend Node.js com TypeScript, PostgreSQL e Docker 100% remota.",
      },
    });
    expect(aiRes.statusCode).toBe(503);
    expect(aiRes.json().error.code).toBe("AI_DISABLED");

    // Deterministic resume flow still works at 0 tokens
    const createResumeRes = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: sampleResumePayload,
    });
    expect(createResumeRes.statusCode).toBe(201);
  });

  it("enforces SHA-256 cache hits (0 tokens), model tiering, BudgetGuard 429 and Usage Ledger", async () => {
    const mockGemini = new MockLLMProvider(
      "gemini",
      ({ schemaName }) => {
        if (schemaName === "extract_job") {
          return {
            mustHaveSkills: ["Node.js", "TypeScript", "PostgreSQL"],
            niceToHaveSkills: ["Kubernetes"],
            responsibilities: ["Desenvolver APIs REST escaláveis"],
            languages: ["Português", "Inglês técnico"],
            summary: "Vaga Backend Node.js remota.",
          };
        }
        return {};
      },
      { inputTokens: 600, outputTokens: 400 },
    );

    const app = await buildApp({
      env: parseEnv({
        NODE_ENV: "test",
        AI_DEFAULT_PROVIDER: "gemini",
        GEMINI_API_KEY: "test-key",
        AI_DAILY_TOKEN_LIMIT: "1000",
        AI_MONTHLY_BUDGET_USD: "2",
        AI_CACHE_ENABLED: "true",
      }),
      logger: false,
      llmProviders: [mockGemini],
    });
    cleanups.push(() => app.close());

    // Pre-call cost estimate (0 spent)
    const estimateRes = await app.inject({
      method: "POST",
      url: "/api/v1/ai/estimate",
      payload: {
        operation: "extract_job",
        inputText: "Buscamos Backend Engineer com Node.js, TypeScript, PostgreSQL e Kubernetes.",
      },
    });
    expect(estimateRes.statusCode).toBe(200);
    expect(estimateRes.json().estimate.model).toBe("gemini-3.5-flash-lite");
    expect(estimateRes.json().estimate.tier).toBe("eco");
    expect(mockGemini.callCount).toBe(0);

    // 1st call -> cache miss (1000 tokens consumed, hits daily cap on next miss)
    const first = await app.inject({
      method: "POST",
      url: "/api/v1/ai/extract-job",
      payload: {
        rawText: "Buscamos Backend Engineer com Node.js, TypeScript, PostgreSQL e Kubernetes.",
      },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().meta.cacheHit).toBe(false);
    expect(first.json().meta.model).toBe("gemini-3.5-flash-lite");
    expect(first.json().requirements.mustHaveSkills).toContain("Node.js");
    expect(mockGemini.callCount).toBe(1);

    // 2nd identical call -> SHA-256 cache hit at 0 tokens (even at 100% daily budget!)
    const second = await app.inject({
      method: "POST",
      url: "/api/v1/ai/extract-job",
      payload: {
        rawText: "Buscamos Backend Engineer com Node.js, TypeScript, PostgreSQL e Kubernetes.",
      },
    });
    expect(second.statusCode).toBe(200);
    expect(second.json().meta.cacheHit).toBe(true);
    expect(second.json().meta.inputTokens).toBe(0);
    expect(second.json().meta.estimatedCostUsd).toBe(0);
    expect(mockGemini.callCount).toBe(1);

    // New uncached prompt -> BudgetGuard blocks with HTTP 429!
    const blocked = await app.inject({
      method: "POST",
      url: "/api/v1/ai/extract-job",
      payload: {
        rawText: "Outra vaga completamente diferente pedindo Python, FastAPI e LangGraph.",
      },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe("AI_BUDGET_EXCEEDED");

    // Usage Ledger records ok, cache_hit and budget_blocked accurately
    const ledgerRes = await app.inject({ method: "GET", url: "/api/v1/ai/ledger" });
    expect(ledgerRes.statusCode).toBe(200);
    const ledger = ledgerRes.json().ledger;
    expect(ledger.today.tokensUsed).toBe(1000);
    expect(ledger.today.percentUsed).toBe(100);
    expect(ledger.month.cacheHitsCount).toBe(1);
    expect(ledger.month.budgetBlockedCount).toBe(1);

    // Raise budget via PATCH /api/v1/settings and clear cache
    const patchSettings = await app.inject({
      method: "PATCH",
      url: "/api/v1/settings",
      payload: { dailyTokenLimit: 50_000 },
    });
    expect(patchSettings.statusCode).toBe(200);
    expect(patchSettings.json().settings.dailyTokenLimit).toBe(50_000);

    const clearRes = await app.inject({ method: "DELETE", url: "/api/v1/ai/cache" });
    expect(clearRes.statusCode).toBe(200);
    expect(clearRes.json().clearedEntries).toBe(1);
  });

  it("supports PDF/text resume import, 3-state job match, grounded tailoring and applying approved diffs to a derived resume", async () => {
    const finopsRepo = new InMemoryAiFinopsRepository();
    const fakePdfInspector: PdfInspectorPort = {
      async inspect() {
        return {
          pageCount: 1,
          wordCount: 55,
          plainText:
            "João Gabriel - joao@example.com - Backend Engineer com experiência em Node.js, TypeScript e PostgreSQL na Acme Labs.",
          onePageCheck: {
            isOnePage: true,
            status: "ok",
            message: "1 página OK",
          },
          readabilityWarnings: [],
        };
      },
    };

    const mockProvider = new MockLLMProvider("gemini", ({ schemaName }) => {
      if (schemaName === "import_resume") {
        return {
          titleSuggestion: "Backend Node.js (Importado)",
          language: "pt-BR",
          targetRoleSuggestion: "Backend Engineer",
          content: sampleResumePayload.content,
          warnings: ["Revise as datas de início e fim das experiências."],
        };
      }
      if (schemaName === "match_job") {
        return {
          overallMatchScore: 82,
          summary: "Forte aderência em Node.js/TypeScript/PostgreSQL; gap em Kubernetes.",
          requirementsMatrix: [
            {
              requirement: "Node.js e TypeScript",
              priority: "must_have",
              status: "matched",
              evidenceInResume:
                "Desenvolveu APIs REST em Node.js e TypeScript integradas ao PostgreSQL.",
            },
            {
              requirement: "Kubernetes",
              priority: "nice_to_have",
              status: "related",
              evidenceInResume:
                "Containerizou microsserviços com Docker Compose para ambiente local.",
              note: "Domina Docker, mas sem produção em Kubernetes.",
            },
            {
              requirement: "Go",
              priority: "nice_to_have",
              status: "gap",
              evidenceInResume: null,
            },
          ],
          skillGaps: ["Kubernetes", "Go"],
          interviewTalkingPoints: [
            "Destacar arquitetura de APIs Node.js/TypeScript com PostgreSQL.",
            "Conectar base em Docker Compose com estudos em Kubernetes.",
          ],
        };
      }
      if (schemaName === "tailor_resume") {
        return {
          overallMatchScore: 84,
          summary: "Ajustes de clareza ATS para vaga Backend Node.js.",
          requirementsMatrix: [
            {
              requirement: "Node.js e TypeScript",
              priority: "must_have",
              status: "matched",
              evidenceInResume:
                "Desenvolveu APIs REST em Node.js e TypeScript integradas ao PostgreSQL.",
            },
          ],
          skillGaps: ["Kubernetes"],
          interviewTalkingPoints: ["Explicar decisões de modelagem relacional em PostgreSQL."],
          suggestedDiffs: [
            {
              id: "diff-1",
              section: "experiences",
              targetItemId: "exp-1",
              before: "Desenvolveu APIs REST em Node.js e TypeScript integradas ao PostgreSQL.",
              after:
                "Arquitetou e desenvolveu APIs REST em Node.js e TypeScript com PostgreSQL, atendendo [INSERIR MÉTRICA] requisições diárias.",
              rationale:
                "Reforça verbo de impacto ATS e sinaliza espaço para métrica real sem inventar números.",
              groundedInFact: true,
              requiresUserMetric: true,
            },
          ],
        };
      }
      return {};
    });

    const app = await buildApp({
      env: parseEnv({
        NODE_ENV: "test",
        AI_DEFAULT_PROVIDER: "gemini",
        GEMINI_API_KEY: "test-key",
      }),
      logger: false,
      aiFinopsRepository: finopsRepo,
      llmProviders: [mockProvider],
      pdfInspector: fakePdfInspector,
    });
    cleanups.push(() => app.close());

    // 1. Import resume from PDF base64 -> extracted locally via PdfInspectorPort first!
    const importRes = await app.inject({
      method: "POST",
      url: "/api/v1/ai/import-resume",
      payload: {
        pdfBase64: Buffer.from("%PDF-1.4 fake-binary-content-long-enough").toString("base64"),
        language: "pt-BR",
      },
    });
    expect(importRes.statusCode).toBe(200);
    expect(importRes.json().draft.titleSuggestion).toBe("Backend Node.js (Importado)");

    // 2. Save resume and run 3-state Match (uses ecoModel by default)
    const createdResume = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: sampleResumePayload,
    });
    const resumeId = createdResume.json().resume.id as string;

    const matchRes = await app.inject({
      method: "POST",
      url: "/api/v1/ai/match-job",
      payload: {
        resumeId,
        jobDescription:
          "Vaga Backend Engineer remoto com Node.js, TypeScript, PostgreSQL, Docker, Kubernetes e Go.",
      },
    });
    expect(matchRes.statusCode).toBe(200);
    expect(matchRes.json().meta.model).toBe("gemini-3.5-flash-lite");
    expect(matchRes.json().report.requirementsMatrix).toHaveLength(3);

    // Persisted in ats_analyses
    const savedAnalyses = await finopsRepo.listAtsAnalyses(resumeId);
    expect(savedAnalyses).toHaveLength(1);
    expect(savedAnalyses[0]?.aiMatchScore).toBe(82);

    // 3. Run Tailoring (uses strongModel by default!)
    const tailorRes = await app.inject({
      method: "POST",
      url: "/api/v1/ai/tailor-resume",
      payload: {
        resumeId,
        jobDescription:
          "Vaga Backend Engineer remoto com Node.js, TypeScript, PostgreSQL e Docker.",
      },
    });
    expect(tailorRes.statusCode).toBe(200);
    expect(tailorRes.json().meta.model).toBe("gemini-4-hydrogen");
    expect(tailorRes.json().report.suggestedDiffs[0].requiresUserMetric).toBe(true);

    // 4. User fills in real metric and approves the diff -> creates derived resume!
    const approvedDiff = {
      ...tailorRes.json().report.suggestedDiffs[0],
      after:
        "Arquitetou e desenvolveu APIs REST em Node.js e TypeScript com PostgreSQL, atendendo 50 mil requisições diárias.",
    };

    const applyRes = await app.inject({
      method: "POST",
      url: "/api/v1/ai/tailor-resume/apply",
      payload: {
        resumeId,
        newTitle: "Backend Node.js — Vaga Fintech",
        approvedDiffs: [approvedDiff],
      },
    });
    expect(applyRes.statusCode).toBe(201);
    expect(applyRes.json().appliedCount).toBe(1);
    expect(applyRes.json().resume.parentResumeId).toBe(resumeId);
    expect(applyRes.json().resume.content.experiences[0].bullets[0]).toContain("50 mil");

    // Original resume remains untouched!
    const originalCheck = await app.inject({ method: "GET", url: `/api/v1/resumes/${resumeId}` });
    expect(originalCheck.json().resume.content.experiences[0].bullets[0]).toBe(
      "Desenvolveu APIs REST em Node.js e TypeScript integradas ao PostgreSQL.",
    );
  });
});
