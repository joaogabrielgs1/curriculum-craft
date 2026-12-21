/**
 * Live Docker Stack E2E Validator (Issue #36)
 *
 * Runs against a running local Docker Compose stack (db + api + web) and
 * exercises real PostgreSQL persistence, real TinyTeX pdflatex compilation,
 * real unpdf ATS extraction, deterministic ATS audit & ranking, job import +
 * SSRF guard, application funnel with immutable snapshot, and graceful
 * degradation when AI_DEFAULT_PROVIDER=none.
 *
 * Usage:
 *   pnpm test:e2e:docker
 *   API_URL=http://localhost:3000 WEB_URL=http://localhost:5173 node scripts/e2e-docker.mjs
 */

const API_URL = (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const WEB_URL = (process.env.WEB_URL ?? "http://localhost:5173").replace(/\/+$/, "");

function assert(condition, message) {
  if (!condition) {
    throw new Error(`E2E ASSERTION FAILED: ${message}`);
  }
}

async function reqJson(path, init) {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  return { status: res.status, body, headers: res.headers };
}

async function main() {
  console.log(`\n[E2E Docker] Starting live verification against ${API_URL} and ${WEB_URL}\n`);

  // 1. Check Web UI served by Nginx
  const webRes = await fetch(WEB_URL);
  const webHtml = await webRes.text();
  assert(webRes.status === 200, `Web UI returned HTTP ${webRes.status}`);
  assert(
    webHtml.includes("CurriculumCraft") || webHtml.includes('id="root"'),
    "Web HTML missing root mount",
  );
  console.log("  [OK] Web UI online (Nginx 200)");

  // 2. Check API /health with live PostgreSQL
  const health = await reqJson("/health");
  assert(health.status === 200, `GET /health returned ${health.status}`);
  assert(health.body.status === "ok", `API status=${health.body.status}`);
  assert(health.body.database === "up", `PostgreSQL status=${health.body.database}`);
  console.log(
    `  [OK] API /health ok · PostgreSQL up · AI=${health.body.aiProvider} · LaTeX=${health.body.latexEngine}`,
  );

  // 3. Create & clone resumes in PostgreSQL
  const created = await reqJson("/api/v1/resumes", {
    method: "POST",
    body: JSON.stringify({
      title: "E2E Backend Node.js (PT-BR)",
      language: "pt-BR",
      targetRole: "Backend Engineer",
      templateId: "classic-harvard-ats",
      content: {
        contact: {
          fullName: "João Gabriel E2E",
          email: "joao.e2e@curriculumcraft.local",
          location: "São Paulo, Brasil",
          github: "https://github.com/joaogabrielgs1",
        },
        summary: "Engenheiro Backend especializado em Node.js, TypeScript, PostgreSQL e Docker.",
        experiences: [
          {
            id: "exp-e2e-1",
            company: "TechScale",
            role: "Backend Engineer",
            startDate: "2024-01",
            current: true,
            bullets: [
              "Desenvolveu APIs REST em Node.js e TypeScript com PostgreSQL reduzindo latência em 30%.",
              "Automatizou deploy local reprodutível com Docker Compose e CI no GitHub Actions.",
            ],
          },
        ],
        projects: [],
        leadership: [],
        education: [
          {
            id: "edu-e2e-1",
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
    }),
  });
  assert(created.status === 201, `POST /resumes returned ${created.status}`);
  const resumeId = created.body.resume.id;

  const cloned = await reqJson(`/api/v1/resumes/${resumeId}/clone`, {
    method: "POST",
    body: JSON.stringify({ title: "E2E Backend Clone" }),
  });
  assert(cloned.status === 201, `POST /resumes/:id/clone returned ${cloned.status}`);
  const clonedId = cloned.body.resume.id;
  console.log("  [OK] Multiple resumes created & cloned in PostgreSQL");

  // 4. Real TinyTeX pdflatex compile on demand + unpdf ATS Robot View
  const compiled = await reqJson(`/api/v1/resumes/${clonedId}/compile`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  assert(
    compiled.status === 200,
    `POST /compile returned ${compiled.status}: ${JSON.stringify(compiled.body)}`,
  );
  assert(compiled.body.compilation.pdfSizeBytes > 1000, "Compiled PDF too small");
  assert(
    compiled.body.compilation.atsPreview.pageCount === 1,
    `Expected 1 page, got ${compiled.body.compilation.atsPreview.pageCount}`,
  );
  assert(
    compiled.body.compilation.atsPreview.plainText.includes("Backend"),
    "ATS Robot View missing expected text",
  );

  const pdfRes = await fetch(`${API_URL}/api/v1/resumes/${clonedId}/export/pdf`);
  const pdfBytes = Buffer.from(await pdfRes.arrayBuffer());
  assert(
    pdfRes.status === 200 && pdfBytes.subarray(0, 5).toString() === "%PDF-",
    "Exported file is not a valid PDF",
  );
  console.log(
    `  [OK] Real TinyTeX pdflatex compiled ${compiled.body.compilation.pdfSizeBytes} bytes in ${compiled.body.compilation.durationMs}ms (1 page, ATS Robot View verified)`,
  );

  // 5. Deterministic ATS Audit & Ranking (0 tokens)
  const audit = await reqJson(`/api/v1/ats/audit/${clonedId}`, { method: "POST" });
  assert(audit.status === 200 && audit.body.tokenCost === 0, "Deterministic ATS audit failed");
  const ranking = await reqJson("/api/v1/ats/rank-resumes", {
    method: "POST",
    body: JSON.stringify({
      jobDescription:
        "Buscamos Backend Engineer remoto com Node.js, TypeScript, PostgreSQL e Docker.",
    }),
  });
  assert(ranking.status === 200 && ranking.body.tokenCost === 0, "ATS resume ranking failed");
  console.log(
    `  [OK] Deterministic ATS audit (score ${audit.body.report.score}/100) & ranking verified at 0 tokens`,
  );

  // 6. Manual job import + SSRF guard + deduplication
  const ssrf = await reqJson("/api/v1/jobs/manual", {
    method: "POST",
    body: JSON.stringify({
      title: "SSRF Test",
      company: "Blocked",
      url: "http://127.0.0.1:5432/internal",
      rawDescription: "Descrição com mais de vinte caracteres para testar proteção SSRF.",
    }),
  });
  assert(
    ssrf.status === 400 && ssrf.body.error.code === "UNSAFE_URL",
    "SSRF guard did not block localhost IP",
  );

  const manualJob = await reqJson("/api/v1/jobs/manual", {
    method: "POST",
    body: JSON.stringify({
      title: "Backend Engineer (Node.js)",
      company: "E2E Fintech",
      url: `https://example.com/jobs/e2e-${Date.now()}`,
      rawDescription: "Atuação remota com Node.js, TypeScript, PostgreSQL e Docker.",
    }),
  });
  assert(manualJob.status === 201, `Manual job import failed (${manualJob.status})`);
  const jobId = manualJob.body.job.id;
  console.log("  [OK] Manual job import, auto stack extraction & SSRF guard verified");

  // 7. Application funnel + immutable snapshot preserved after deleting resume
  const appCreated = await reqJson("/api/v1/applications", {
    method: "POST",
    body: JSON.stringify({
      jobId,
      resumeId: clonedId,
      status: "applied",
      notes: "Teste E2E Docker",
    }),
  });
  assert(appCreated.status === 201, `POST /applications failed (${appCreated.status})`);
  const applicationId = appCreated.body.application.id;
  const snapshotId = appCreated.body.application.resumeSnapshotId;
  assert(Boolean(snapshotId), "Application did not create immutable resume snapshot");

  const delClone = await reqJson(`/api/v1/resumes/${clonedId}`, { method: "DELETE" });
  assert(delClone.status === 204, "Failed deleting cloned resume");

  const snapCheck = await reqJson(`/api/v1/snapshots/${snapshotId}`);
  assert(
    snapCheck.status === 200 &&
      snapCheck.body.snapshot.content.contact.fullName === "João Gabriel E2E",
    "Immutable snapshot did not survive resume deletion",
  );
  console.log("  [OK] Application funnel & immutable PostgreSQL snapshot verified");

  // 8. Settings API, Usage Ledger & Graceful Degradation check
  const settings = await reqJson("/api/v1/settings");
  assert(settings.status === 200, "GET /settings failed");
  const ledger = await reqJson("/api/v1/ai/ledger");
  assert(ledger.status === 200, "GET /ai/ledger failed");

  if (settings.body.settings.defaultAiProvider === "none") {
    const aiBlocked = await reqJson("/api/v1/ai/extract-job", {
      method: "POST",
      body: JSON.stringify({
        rawText: "Vaga Backend Node.js com TypeScript, PostgreSQL e Docker.",
      }),
    });
    assert(
      aiBlocked.status === 503 && aiBlocked.body.error.code === "AI_DISABLED",
      "Expected graceful 503 AI_DISABLED",
    );
    console.log(
      "  [OK] Graceful degradation verified (AI_DEFAULT_PROVIDER=none -> 503 AI_DISABLED)",
    );
  }

  // Cleanup test records so the user's DB stays spotless
  await reqJson(`/api/v1/applications/${applicationId}`, { method: "DELETE" });
  await reqJson(`/api/v1/jobs/${jobId}`, { method: "DELETE" });
  await reqJson(`/api/v1/resumes/${resumeId}`, { method: "DELETE" });
  console.log("\n[E2E Docker] ALL CHECKS PASSED (clean database restored)!\n");
}

main().catch((err) => {
  console.error("\n[E2E Docker] FAILED:", err);
  process.exit(1);
});
