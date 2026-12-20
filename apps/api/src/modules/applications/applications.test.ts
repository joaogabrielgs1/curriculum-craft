import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { parseEnv } from "../../config/env.js";

describe("Application tracker & immutable resume snapshots (/api/v1/applications)", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  it("tracks funnel status history and preserves immutable resume snapshot even after editing or deleting the original resume", async () => {
    const app = await buildApp({
      env: parseEnv({ NODE_ENV: "test" }),
      logger: false,
      jobProviders: [],
    });
    cleanups.push(() => app.close());

    // 1. Cria um currículo
    const resumeRes = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: {
        title: "Backend Node.js v1",
        language: "pt-BR",
        templateId: "ultra-ats-linear",
        content: {
          contact: { fullName: "João Gabriel", email: "joao@example.com" },
          summary: "Resumo ORIGINAL congelado na candidatura.",
          experiences: [],
          projects: [],
          leadership: [],
          education: [],
          certifications: [],
          skills: [{ category: "Backend", items: ["Node.js", "PostgreSQL"] }],
          languages: [],
        },
      },
    });
    const resumeId = resumeRes.json().resume.id as string;

    // 2. Cria uma vaga manual
    const jobRes = await app.inject({
      method: "POST",
      url: "/api/v1/jobs/manual",
      payload: {
        title: "Backend Engineer",
        company: "Acme Corp",
        rawDescription: "Vaga remota de Backend Engineer com Node.js, TypeScript e PostgreSQL.",
      },
    });
    const jobId = jobRes.json().job.id as string;

    // 3. Cria candidatura em status "saved" sem snapshot ainda
    const appCreate = await app.inject({
      method: "POST",
      url: "/api/v1/applications",
      payload: {
        jobId,
        status: "saved",
        notes: "Vaga muito alinhada ao meu perfil.",
      },
    });
    expect(appCreate.statusCode).toBe(201);
    const applicationId = appCreate.json().application.id as string;
    expect(appCreate.json().application.resumeSnapshotId).toBeNull();
    expect(appCreate.json().application.appliedAt).toBeNull();
    expect(appCreate.json().application.statusHistory).toHaveLength(1);

    // 4. Move para "applied" vinculando o currículo -> congela snapshot imutável!
    const applyRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/applications/${applicationId}`,
      payload: {
        status: "applied",
        resumeId,
        notes: "Enviado via portal oficial.",
      },
    });
    expect(applyRes.statusCode).toBe(200);
    const applied = applyRes.json().application;
    expect(applied.status).toBe("applied");
    expect(applied.appliedAt).toBeTruthy();
    expect(applied.resumeSnapshotId).toBeTruthy();
    expect(applied.statusHistory).toHaveLength(2);
    const snapshotId = applied.resumeSnapshotId as string;

    // 5. Edita o currículo original e depois EXCLUI o currículo original (RN-03!)
    await app.inject({
      method: "PATCH",
      url: `/api/v1/resumes/${resumeId}`,
      payload: {
        content: {
          contact: { fullName: "João Editado", email: "joao@example.com" },
          summary: "Resumo ALTERADO posteriormente.",
          experiences: [],
          projects: [],
          leadership: [],
          education: [],
          certifications: [],
          skills: [],
          languages: [],
        },
      },
    });
    await app.inject({ method: "DELETE", url: `/api/v1/resumes/${resumeId}` });

    // 6. Confirma que o snapshot congelado continua 100% intacto com o resumo e LaTeX originais!
    const snapRes = await app.inject({
      method: "GET",
      url: `/api/v1/snapshots/${snapshotId}`,
    });
    expect(snapRes.statusCode).toBe(200);
    const snapshot = snapRes.json().snapshot;
    expect(snapshot.content.contact.fullName).toBe("João Gabriel");
    expect(snapshot.content.summary).toBe("Resumo ORIGINAL congelado na candidatura.");
    expect(snapshot.latexSource).toContain("Resumo ORIGINAL congelado na candidatura.");
    expect(snapshot.latexSource).toContain("template: ultra-ats-linear");

    // 7. Move para "interview" e lista filtrando por status
    await app.inject({
      method: "PATCH",
      url: `/api/v1/applications/${applicationId}`,
      payload: { status: "interview", notes: "Entrevista técnica agendada." },
    });

    const listInterview = await app.inject({
      method: "GET",
      url: "/api/v1/applications?status=interview",
    });
    expect(listInterview.statusCode).toBe(200);
    expect(listInterview.json().total).toBe(1);
    expect(listInterview.json().applications[0].job.company).toBe("Acme Corp");
    expect(listInterview.json().applications[0].statusHistory).toHaveLength(3);
  });
});
