import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { parseEnv } from "../../config/env.js";
import { assertSafeExternalUrl, stripHtmlToText } from "./domain/url-guard.js";
import { AdzunaJobProvider } from "./infrastructure/providers/adzuna.provider.js";
import { ArbeitnowJobProvider } from "./infrastructure/providers/arbeitnow.provider.js";
import { RemotiveJobProvider } from "./infrastructure/providers/remotive.provider.js";

describe("URL SSRF guard & HTML sanitizer", () => {
  it("blocks localhost, private IPv4/IPv6 ranges, cloud metadata and non-HTTP schemes", () => {
    expect(() => assertSafeExternalUrl("http://localhost:3000/admin")).toThrow();
    expect(() => assertSafeExternalUrl("http://127.0.0.1/secret")).toThrow();
    expect(() => assertSafeExternalUrl("http://192.168.1.10/router")).toThrow();
    expect(() => assertSafeExternalUrl("http://10.0.0.5/internal")).toThrow();
    expect(() => assertSafeExternalUrl("http://169.254.169.254/latest/meta-data")).toThrow();
    expect(() => assertSafeExternalUrl("http://[::1]:5432/")).toThrow();
    expect(() => assertSafeExternalUrl("ftp://example.com/job")).toThrow();

    expect(assertSafeExternalUrl("https://www.linkedin.com/jobs/view/12345")).toBe(
      "https://www.linkedin.com/jobs/view/12345",
    );
  });

  it("strips HTML tags cleanly to plain text", () => {
    const clean = stripHtmlToText(
      "<p>Node.js &amp; <strong>PostgreSQL</strong></p><li>Docker</li>",
    );
    expect(clean).toContain("Node.js & PostgreSQL");
    expect(clean).toContain("Docker");
    expect(clean).not.toContain("<p>");
  });
});

describe("Official tech job providers & HTTP routes (/api/v1/jobs)", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  it("imports manual jobs with SSRF guard, auto-extracts tech stack and deduplicates", async () => {
    const app = await buildApp({
      env: parseEnv({ NODE_ENV: "test" }),
      logger: false,
      jobProviders: [],
    });
    cleanups.push(() => app.close());

    // Bloqueia URL interna via SSRF guard
    const ssrfRes = await app.inject({
      method: "POST",
      url: "/api/v1/jobs/manual",
      payload: {
        title: "Backend Engineer",
        company: "Internal",
        url: "http://127.0.0.1:5432/secret",
        rawDescription: "Descrição válida com mais de vinte caracteres para passar no Zod.",
      },
    });
    expect(ssrfRes.statusCode).toBe(400);
    expect(ssrfRes.json().error.code).toBe("UNSAFE_URL");

    // Cria vaga manual válida
    const validPayload = {
      title: "Senior Backend Engineer (Node.js)",
      company: "Nubank",
      location: "São Paulo, Brasil (Remoto)",
      url: "https://www.linkedin.com/jobs/view/998877",
      rawDescription:
        "Buscamos Backend Engineer remoto com experiência sólida em Node.js, TypeScript, PostgreSQL e Docker.",
    };

    const first = await app.inject({
      method: "POST",
      url: "/api/v1/jobs/manual",
      payload: validPayload,
    });
    expect(first.statusCode).toBe(201);
    expect(first.json().deduplicated).toBe(false);
    expect(first.json().job.workMode).toBe("remote");
    expect(first.json().job.seniority).toBe("senior");
    expect(first.json().job.structuredRequirements.mustHaveSkills).toEqual(
      expect.arrayContaining(["Node.js", "TypeScript", "PostgreSQL", "Docker"]),
    );

    // Segunda inserção da mesma URL -> deduplicada (200)
    const duplicate = await app.inject({
      method: "POST",
      url: "/api/v1/jobs/manual",
      payload: validPayload,
    });
    expect(duplicate.statusCode).toBe(200);
    expect(duplicate.json().deduplicated).toBe(true);
    expect(duplicate.json().job.id).toBe(first.json().job.id);
  });

  it("aggregates Remotive, Arbeitnow and optional Adzuna via mocked fetch tolerating partial errors", async () => {
    const remotiveFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          jobs: [
            {
              id: 101,
              url: "https://remotive.com/remote-jobs/software-dev/backend-node-101",
              title: "Backend Engineer (Node.js)",
              company_name: "Global SaaS",
              candidate_required_location: "Worldwide",
              publication_date: "2026-12-18T10:00:00Z",
              description: "<p>Build APIs with Node.js, TypeScript, PostgreSQL and Docker.</p>",
              tags: ["node.js", "postgresql"],
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const arbeitnowFetch: typeof fetch = async () =>
      new Response("Service Unavailable", { status: 503 });

    const adzunaFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          results: [
            {
              id: "adz-55",
              title: "Engenheiro Backend Pleno",
              company: { display_name: "Fintech BR" },
              location: { display_name: "São Paulo, Brasil" },
              redirect_url: "https://www.adzuna.com.br/details/55",
              created: "2026-12-19T12:00:00Z",
              description: "Atuação remota com TypeScript, Node.js, Fastify e Docker.",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const app = await buildApp({
      env: parseEnv({ NODE_ENV: "test" }),
      logger: false,
      jobProviders: [
        new RemotiveJobProvider(remotiveFetch),
        new ArbeitnowJobProvider(arbeitnowFetch),
        new AdzunaJobProvider(
          { appId: "demo-id", appKey: "demo-key", defaultCountry: "br" },
          adzunaFetch,
        ),
      ],
    });
    cleanups.push(() => app.close());

    const providersRes = await app.inject({ method: "GET", url: "/api/v1/jobs/providers" });
    expect(providersRes.statusCode).toBe(200);
    expect(providersRes.json().providers).toHaveLength(3);

    const searchRes = await app.inject({
      method: "POST",
      url: "/api/v1/jobs/search",
      payload: { technology: "Node.js", workMode: "remote", limit: 10 },
    });
    expect(searchRes.statusCode).toBe(200);
    const body = searchRes.json();
    // Remotive + Adzuna passaram; Arbeitnow falhou mas não derrubou a busca!
    expect(body.total).toBe(2);
    expect(body.providerResults).toEqual(
      expect.arrayContaining([
        { source: "remotive", status: "ok", count: 1 },
        expect.objectContaining({ source: "arbeitnow", status: "error", count: 0 }),
        { source: "adzuna", status: "ok", count: 1 },
      ]),
    );

    // Salva uma vaga encontrada na busca externa
    const saveRes = await app.inject({
      method: "POST",
      url: "/api/v1/jobs/save",
      payload: body.jobs[0],
    });
    expect(saveRes.statusCode).toBe(201);
    expect(saveRes.json().job.source).toBe("remotive");
  });
});
