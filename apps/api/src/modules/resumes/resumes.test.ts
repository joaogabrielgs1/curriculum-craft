import type { CreateResumeInput } from "@curriculum-craft/shared";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { parseEnv } from "../../config/env.js";

function sampleResume(overrides: Partial<CreateResumeInput> = {}): CreateResumeInput {
  return {
    title: "Backend Engineer (PT-BR)",
    language: "pt-BR",
    targetRole: "Backend Engineer",
    templateId: "classic-harvard-ats",
    content: {
      contact: {
        fullName: "João Gabriel",
        email: "joao@example.com",
        location: "Brasil (Remoto)",
        github: "https://github.com/joaogabrielgs1",
      },
      summary: "Engenheiro focado em Node.js, TypeScript, PostgreSQL e sistemas distribuídos.",
      experiences: [
        {
          id: "exp-1",
          company: "Acme Tech",
          role: "Desenvolvedor Backend",
          location: "Remoto",
          startDate: "Jan 2024",
          current: true,
          bullets: ["Desenvolveu APIs REST em Node.js e TypeScript com cobertura de testes."],
        },
      ],
      projects: [],
      leadership: [],
      education: [],
      certifications: [],
      skills: [{ category: "Backend", items: ["Node.js", "TypeScript", "PostgreSQL", "Docker"] }],
      languages: [{ name: "Português", proficiency: "Nativo" }],
    },
    ...overrides,
  };
}

describe("Resumes API (/api/v1/resumes)", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  async function createTestApp() {
    const app = await buildApp({
      env: parseEnv({ NODE_ENV: "test" }),
      logger: false,
    });
    cleanups.push(() => app.close());
    return app;
  }

  it("manages multiple independent resumes (create, list, get, patch, delete)", async () => {
    const app = await createTestApp();

    const resPt = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: sampleResume(),
    });
    expect(resPt.statusCode).toBe(201);
    const resumePt = resPt.json().resume;
    expect(resumePt.title).toBe("Backend Engineer (PT-BR)");
    expect(resumePt.parentResumeId).toBeNull();

    const resEn = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: sampleResume({
        title: "AI Engineer (EN)",
        language: "en",
        targetRole: "AI Engineer",
        templateId: "ultra-ats-linear",
      }),
    });
    expect(resEn.statusCode).toBe(201);
    const resumeEn = resEn.json().resume;

    const listRes = await app.inject({ method: "GET", url: "/api/v1/resumes" });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().total).toBe(2);

    const patchRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/resumes/${resumePt.id}`,
      payload: { targetRole: "Senior Backend Engineer" },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().resume.targetRole).toBe("Senior Backend Engineer");
    expect(patchRes.json().resume.title).toBe("Backend Engineer (PT-BR)");

    const deleteRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/resumes/${resumeEn.id}`,
    });
    expect(deleteRes.statusCode).toBe(204);

    const getDeleted = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${resumeEn.id}`,
    });
    expect(getDeleted.statusCode).toBe(404);
    expect(getDeleted.json().error.code).toBe("NOT_FOUND");
  });

  it("validates UUID params and payload errors cleanly", async () => {
    const app = await createTestApp();

    const badId = await app.inject({ method: "GET", url: "/api/v1/resumes/not-a-uuid" });
    expect(badId.statusCode).toBe(400);
    expect(badId.json().error.code).toBe("VALIDATION_ERROR");

    const badPayload = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: { title: "" },
    });
    expect(badPayload.statusCode).toBe(400);
    expect(badPayload.json().error.code).toBe("VALIDATION_ERROR");
  });

  it("clones a resume keeping parentResumeId and isolating edits from the original", async () => {
    const app = await createTestApp();

    const createdRes = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: sampleResume(),
    });
    const original = createdRes.json().resume;

    const cloneRes = await app.inject({
      method: "POST",
      url: `/api/v1/resumes/${original.id}/clone`,
      payload: {
        title: "Backend Engineer - Empresa X",
        templateId: "ultra-ats-linear",
      },
    });
    expect(cloneRes.statusCode).toBe(201);
    const cloned = cloneRes.json().resume;
    expect(cloned.parentResumeId).toBe(original.id);
    expect(cloned.templateId).toBe("ultra-ats-linear");
    expect(cloned.content.contact.fullName).toBe("João Gabriel");

    // Edita o clone e verifica que o original permanece intacto
    const updatedContent = structuredClone(cloned.content);
    updatedContent.summary = "Resumo customizado exclusivamente para a vaga da Empresa X.";
    await app.inject({
      method: "PATCH",
      url: `/api/v1/resumes/${cloned.id}`,
      payload: { content: updatedContent },
    });

    const fetchedOriginal = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${original.id}`,
    });
    expect(fetchedOriginal.json().resume.content.summary).toBe(
      "Engenheiro focado em Node.js, TypeScript, PostgreSQL e sistemas distribuídos.",
    );

    // Excluir o original limpa parentResumeId do clone sem apagá-lo
    await app.inject({ method: "DELETE", url: `/api/v1/resumes/${original.id}` });
    const fetchedClone = await app.inject({
      method: "GET",
      url: `/api/v1/resumes/${cloned.id}`,
    });
    expect(fetchedClone.statusCode).toBe(200);
    expect(fetchedClone.json().resume.parentResumeId).toBeNull();
  });

  it("exports and imports full JSON backups in append and replace modes", async () => {
    const app = await createTestApp();

    await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: sampleResume({ title: "CV Original 1" }),
    });
    await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: sampleResume({ title: "CV Original 2", language: "en" }),
    });

    const exportRes = await app.inject({ method: "GET", url: "/api/v1/resumes/backup" });
    expect(exportRes.statusCode).toBe(200);
    const backup = exportRes.json();
    expect(backup.schemaVersion).toBe("1.0");
    expect(backup.resumes).toHaveLength(2);

    // Modo append: adiciona os 2 do backup (total vira 4)
    const appendRes = await app.inject({
      method: "POST",
      url: "/api/v1/resumes/backup/import",
      payload: { mode: "append", backup },
    });
    expect(appendRes.statusCode).toBe(201);
    expect(appendRes.json().importedCount).toBe(2);

    const afterAppend = await app.inject({ method: "GET", url: "/api/v1/resumes" });
    expect(afterAppend.json().total).toBe(4);

    // Modo replace: substitui tudo pelos 2 do backup (total volta para 2)
    const replaceRes = await app.inject({
      method: "POST",
      url: "/api/v1/resumes/backup/import",
      payload: { mode: "replace", backup },
    });
    expect(replaceRes.statusCode).toBe(201);

    const afterReplace = await app.inject({ method: "GET", url: "/api/v1/resumes" });
    expect(afterReplace.json().total).toBe(2);
  });
});
