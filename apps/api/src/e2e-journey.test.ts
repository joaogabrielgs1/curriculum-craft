import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { parseEnv } from "./config/env.js";
import { MockLLMProvider } from "./modules/ai/infrastructure/providers/mock.provider.js";
import type { LatexCompilerPort } from "./modules/documents/ports/latex-compiler.port.js";
import type { PdfInspectorPort } from "./modules/documents/ports/pdf-inspector.port.js";
import { RemotiveJobProvider } from "./modules/jobs/infrastructure/providers/remotive.provider.js";

const fakeCompiler: LatexCompilerPort = {
  async compile(latexSource) {
    return {
      ok: true,
      pdfBuffer: Buffer.from(`%PDF-1.4\n% ${latexSource.slice(0, 60)}\n%%EOF`),
      engine: "pdflatex",
      durationMs: 42,
      warnings: [],
    };
  },
};

const fakePdfInspector: PdfInspectorPort = {
  async inspect() {
    return {
      pageCount: 1,
      wordCount: 140,
      plainText:
        "João Gabriel Backend Engineer Node.js TypeScript PostgreSQL Docker Fastify APIs REST",
      onePageCheck: {
        isOnePage: true,
        status: "ok",
        message: "Currículo dentro do limite ideal de 1 página.",
      },
      readabilityWarnings: [],
    };
  },
};

const backendResumeInput = {
  title: "Backend Engineer Node.js (PT-BR)",
  language: "pt-BR" as const,
  targetRole: "Backend Engineer",
  templateId: "classic-harvard-ats" as const,
  content: {
    contact: {
      fullName: "João Gabriel",
      email: "joao@curriculumcraft.local",
      location: "São Paulo, Brasil",
      github: "https://github.com/joaogabrielgs1",
    },
    summary:
      "Engenheiro Backend focado em Node.js, TypeScript, PostgreSQL e Docker com arquitetura limpa.",
    experiences: [
      {
        id: "exp-1",
        company: "CloudScale Tech",
        role: "Backend Engineer",
        startDate: "2024-01",
        current: true,
        bullets: [
          "Projetou APIs REST em Node.js e TypeScript integradas ao PostgreSQL reduzindo latência em 35%.",
          "Orquestrou ambientes locais reprodutíveis com Docker Compose e CI automatizado.",
        ],
      },
    ],
    projects: [
      {
        id: "proj-1",
        name: "CurriculumCraft",
        description: "Plataforma local-first para currículos LaTeX ATS e FinOps de IA.",
        technologies: ["Node.js", "TypeScript", "Fastify", "PostgreSQL", "Docker"],
        bullets: ["Implementou motor ATS determinístico e compilação LaTeX sob demanda."],
      },
    ],
    leadership: [],
    education: [
      {
        id: "edu-1",
        institution: "Universidade Federal",
        degree: "Bacharelado em Ciência da Computação",
        startDate: "2021",
        endDate: "2025",
        highlights: [],
      },
    ],
    certifications: [],
    skills: [
      {
        category: "Backend & Infra",
        items: ["Node.js", "TypeScript", "Fastify", "PostgreSQL", "Docker", "Git"],
      },
    ],
    languages: [
      { name: "Português", proficiency: "Nativo" },
      { name: "Inglês", proficiency: "Avançado" },
    ],
  },
};

const frontendResumeInput = {
  title: "Frontend React (PT-BR)",
  language: "pt-BR" as const,
  targetRole: "Frontend Engineer",
  templateId: "ultra-ats-linear" as const,
  content: {
    contact: {
      fullName: "João Gabriel",
      email: "joao@curriculumcraft.local",
    },
    summary: "Desenvolvedor Frontend com foco em React, CSS e acessibilidade.",
    experiences: [
      {
        id: "exp-fe-1",
        company: "WebStudio",
        role: "Frontend Developer",
        startDate: "2023-01",
        endDate: "2023-12",
        current: false,
        bullets: ["Desenvolveu interfaces acessíveis em React e Tailwind CSS."],
      },
    ],
    projects: [],
    leadership: [],
    education: [],
    certifications: [],
    skills: [{ category: "Frontend", items: ["React", "Tailwind CSS", "HTML", "CSS"] }],
    languages: [{ name: "Português", proficiency: "Nativo" }],
  },
};

describe("Full Local-First E2E Journey (Issue #36)", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  it("Journey A (Modo 0 Tokens / AI_DEFAULT_PROVIDER=none): completes entire lifecycle with full graceful degradation", async () => {
    const tmpPdfDir = await fs.mkdtemp(path.join(os.tmpdir(), "cc-e2e-zero-"));
    cleanups.push(() => fs.rm(tmpPdfDir, { recursive: true, force: true }));

    const remotiveMock: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          jobs: [
            {
              id: 777,
              url: "https://remotive.com/remote-jobs/software-dev/backend-node-777",
              title: "Senior Backend Engineer (Node.js)",
              company_name: "RemoteScale",
              candidate_required_location: "Worldwide",
              publication_date: "2026-12-20T00:00:00Z",
              description:
                "<p>We need strong Node.js, TypeScript, PostgreSQL and Docker experience.</p>",
              tags: ["node.js", "typescript", "postgresql"],
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const app = await buildApp({
      env: parseEnv({
        NODE_ENV: "test",
        AI_DEFAULT_PROVIDER: "none",
        PDF_STORAGE_DIR: tmpPdfDir,
      }),
      logger: false,
      latexCompiler: fakeCompiler,
      pdfInspector: fakePdfInspector,
      jobProviders: [new RemotiveJobProvider(remotiveMock)],
    });
    cleanups.push(() => app.close());

    // 1. Health check reports local-first + 0-token mode
    const health = await app.inject({ method: "GET", url: "/health" });
    expect(health.statusCode).toBe(200);
    expect(health.json().aiProvider).toBe("none");

    // 2. Create 2 independent resumes + clone one + backup JSON
    const r1 = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: backendResumeInput,
    });
    const r2 = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: frontendResumeInput,
    });
    expect(r1.statusCode).toBe(201);
    expect(r2.statusCode).toBe(201);
    const backendId = r1.json().resume.id as string;

    const cloned = await app.inject({
      method: "POST",
      url: `/api/v1/resumes/${backendId}/clone`,
      payload: { title: "Backend Node.js — Vaga RemoteScale" },
    });
    expect(cloned.statusCode).toBe(201);
    const clonedId = cloned.json().resume.id as string;

    const backup = await app.inject({ method: "GET", url: "/api/v1/resumes/backup" });
    expect(backup.statusCode).toBe(200);
    expect(backup.json().resumes).toHaveLength(3);

    // 3. Compile on demand -> PDF + ATS Robot View + One-Page check
    const compiled = await app.inject({
      method: "POST",
      url: `/api/v1/resumes/${clonedId}/compile`,
      payload: {},
    });
    expect(compiled.statusCode).toBe(200);
    expect(compiled.json().compilation.atsPreview.pageCount).toBe(1);

    const pdfRes = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${clonedId}/export/pdf`,
    });
    expect(pdfRes.statusCode).toBe(200);
    expect(pdfRes.rawPayload.subarray(0, 5).toString()).toBe("%PDF-");

    // 4. Deterministic ATS Audit & Best-Resume Ranking (0 tokens)
    const auditRes = await app.inject({
      method: "POST",
      url: `/api/v1/ats/audit/${clonedId}`,
    });
    expect(auditRes.statusCode).toBe(200);
    expect(auditRes.json().tokenCost).toBe(0);
    expect(auditRes.json().report.score).toBeGreaterThanOrEqual(75);

    const rankRes = await app.inject({
      method: "POST",
      url: "/api/v1/ats/rank-resumes",
      payload: {
        jobDescription:
          "Vaga Backend Engineer remoto com Node.js, TypeScript, PostgreSQL, Fastify e Docker.",
      },
    });
    expect(rankRes.statusCode).toBe(200);
    expect(rankRes.json().tokenCost).toBe(0);
    expect([backendId, clonedId]).toContain(rankRes.json().bestResumeId);

    // 5. Search official job API + save + manual import with SSRF guard
    const searchRes = await app.inject({
      method: "POST",
      url: "/api/v1/jobs/search",
      payload: { technology: "Node.js", workMode: "remote" },
    });
    expect(searchRes.statusCode).toBe(200);
    expect(searchRes.json().total).toBe(1);

    const savedJob = await app.inject({
      method: "POST",
      url: "/api/v1/jobs/save",
      payload: searchRes.json().jobs[0],
    });
    expect(savedJob.statusCode).toBe(201);
    const jobId = savedJob.json().job.id as string;

    const ssrfBlocked = await app.inject({
      method: "POST",
      url: "/api/v1/jobs/manual",
      payload: {
        title: "Internal Job",
        company: "Local",
        url: "http://127.0.0.1:3000/secret",
        rawDescription: "Descrição longa o suficiente para testar a proteção SSRF.",
      },
    });
    expect(ssrfBlocked.statusCode).toBe(400);

    // 6. AI gracefully degrades with HTTP 503 AI_DISABLED without crashing anything
    const aiDisabledRes = await app.inject({
      method: "POST",
      url: "/api/v1/ai/match-job",
      payload: { resumeId: clonedId, jobId },
    });
    expect(aiDisabledRes.statusCode).toBe(503);
    expect(aiDisabledRes.json().error.code).toBe("AI_DISABLED");

    // 7. Create application with immutable snapshot -> advance funnel -> delete resume -> snapshot survives!
    const createdApp = await app.inject({
      method: "POST",
      url: "/api/v1/applications",
      payload: { jobId, resumeId: clonedId, status: "applied", notes: "Enviado via site oficial" },
    });
    expect(createdApp.statusCode).toBe(201);
    const applicationId = createdApp.json().application.id as string;
    const snapshotId = createdApp.json().application.resumeSnapshotId as string;
    expect(snapshotId).toBeTruthy();

    const moved = await app.inject({
      method: "PATCH",
      url: `/api/v1/applications/${applicationId}`,
      payload: { status: "interview", note: "Entrevista técnica agendada" },
    });
    expect(moved.statusCode).toBe(200);
    expect(moved.json().application.statusHistory).toHaveLength(2);

    // Delete original cloned resume and prove immutable snapshot is preserved!
    const deletedResume = await app.inject({
      method: "DELETE",
      url: `/api/v1/resumes/${clonedId}`,
    });
    expect(deletedResume.statusCode).toBe(204);

    const snapshotCheck = await app.inject({
      method: "GET",
      url: `/api/v1/snapshots/${snapshotId}`,
    });
    expect(snapshotCheck.statusCode).toBe(200);
    expect(snapshotCheck.json().snapshot.content.contact.fullName).toBe("João Gabriel");
    expect(snapshotCheck.json().snapshot.latexSource).toContain("\\documentclass");
  });

  it("Journey B (Modo Completo com IA & FinOps): tailor with cache hit, apply diffs to derived resume and freeze snapshot", async () => {
    const tmpPdfDir = await fs.mkdtemp(path.join(os.tmpdir(), "cc-e2e-ai-"));
    cleanups.push(() => fs.rm(tmpPdfDir, { recursive: true, force: true }));

    const mockLlm = new MockLLMProvider(
      "gemini",
      ({ schemaName }) => {
        if (schemaName === "tailor_resume") {
          return {
            overallMatchScore: 89,
            summary: "Ótima aderência em Node.js, TypeScript, PostgreSQL e Docker.",
            requirementsMatrix: [
              {
                requirement: "Node.js & TypeScript",
                priority: "must_have",
                status: "matched",
                evidenceInResume:
                  "Projetou APIs REST em Node.js e TypeScript integradas ao PostgreSQL reduzindo latência em 35%.",
              },
              {
                requirement: "Kubernetes",
                priority: "nice_to_have",
                status: "related",
                evidenceInResume:
                  "Orquestrou ambientes locais reprodutíveis com Docker Compose e CI automatizado.",
                note: "Experiência sólida com containers Docker; Kubernetes em evolução.",
              },
            ],
            skillGaps: ["Kubernetes"],
            interviewTalkingPoints: [
              "Detalhar as otimizações SQL que reduziram a latência em 35%.",
            ],
            suggestedDiffs: [
              {
                id: "e2e-diff-1",
                section: "experiences",
                targetItemId: "exp-1",
                before:
                  "Orquestrou ambientes locais reprodutíveis com Docker Compose e CI automatizado.",
                after:
                  "Padronizou ambientes containerizados com Docker Compose e pipelines CI/CD para [INSERIR MÉTRICA] serviços.",
                rationale: "Aproxima terminologia da vaga preservando 100% veracidade.",
                groundedInFact: true,
                requiresUserMetric: true,
              },
            ],
          };
        }
        return {};
      },
      { inputTokens: 500, outputTokens: 300 },
    );

    const app = await buildApp({
      env: parseEnv({
        NODE_ENV: "test",
        AI_DEFAULT_PROVIDER: "gemini",
        GEMINI_API_KEY: "e2e-mock-key",
        PDF_STORAGE_DIR: tmpPdfDir,
      }),
      logger: false,
      latexCompiler: fakeCompiler,
      pdfInspector: fakePdfInspector,
      llmProviders: [mockLlm],
    });
    cleanups.push(() => app.close());

    const resumeRes = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: backendResumeInput,
    });
    const resumeId = resumeRes.json().resume.id as string;

    const jobRes = await app.inject({
      method: "POST",
      url: "/api/v1/jobs/manual",
      payload: {
        title: "Backend Engineer",
        company: "Fintech Scale",
        url: "https://careers.fintechscale.example/jobs/backend-1",
        rawDescription:
          "Vaga remota para Backend Engineer com Node.js, TypeScript, PostgreSQL, Docker e Kubernetes.",
      },
    });
    const jobId = jobRes.json().job.id as string;

    // 1st tailor call -> miss (consumes tokens)
    const tailor1 = await app.inject({
      method: "POST",
      url: "/api/v1/ai/tailor-resume",
      payload: { resumeId, jobId },
    });
    expect(tailor1.statusCode).toBe(200);
    expect(tailor1.json().meta.cacheHit).toBe(false);
    expect(mockLlm.callCount).toBe(1);

    // 2nd identical tailor call -> SHA-256 Cache Hit at USD 0.00!
    const tailor2 = await app.inject({
      method: "POST",
      url: "/api/v1/ai/tailor-resume",
      payload: { resumeId, jobId },
    });
    expect(tailor2.statusCode).toBe(200);
    expect(tailor2.json().meta.cacheHit).toBe(true);
    expect(tailor2.json().meta.estimatedCostUsd).toBe(0);
    expect(mockLlm.callCount).toBe(1);

    // User approves diff filling real metric -> creates derived resume
    const approvedDiff = {
      ...tailor1.json().report.suggestedDiffs[0],
      after:
        "Padronizou ambientes containerizados com Docker Compose e pipelines CI/CD para 3 serviços.",
    };
    const applied = await app.inject({
      method: "POST",
      url: "/api/v1/ai/tailor-resume/apply",
      payload: {
        resumeId,
        newTitle: "Backend Engineer — Fintech Scale",
        approvedDiffs: [approvedDiff],
      },
    });
    expect(applied.statusCode).toBe(201);
    const derivedId = applied.json().resume.id as string;

    // Compile derived resume and freeze it into an application snapshot
    const compiled = await app.inject({
      method: "POST",
      url: `/api/v1/resumes/${derivedId}/compile`,
      payload: {},
    });
    expect(compiled.statusCode).toBe(200);

    const application = await app.inject({
      method: "POST",
      url: "/api/v1/applications",
      payload: { jobId, resumeId: derivedId, status: "applied" },
    });
    expect(application.statusCode).toBe(201);

    const ledger = await app.inject({ method: "GET", url: "/api/v1/ai/ledger" });
    expect(ledger.statusCode).toBe(200);
    expect(ledger.json().ledger.today.tokensUsed).toBe(800);
    expect(ledger.json().ledger.month.cacheHitsCount).toBe(1);
  });
});
