import { deterministicAtsReportSchema, type ResumeContent } from "@curriculum-craft/shared";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { parseEnv } from "../../config/env.js";
import { extractTechKeywordsFromText, matchResumeKeywords } from "./domain/tech-keywords.js";

function makeResumeContent(skills: string[], summary: string): ResumeContent {
  return {
    contact: {
      fullName: "João Gabriel",
      email: "joao@example.com",
      location: "Brasil (Remoto)",
      github: "https://github.com/joaogabrielgs1",
    },
    summary,
    experiences: [
      {
        id: "exp-1",
        company: "Tech Corp",
        role: "Software Engineer",
        location: "Remoto",
        startDate: "Jan 2024",
        current: true,
        bullets: [
          `Desenvolveu serviços escaláveis utilizando ${skills.join(", ")} reduzindo latência em 30%.`,
        ],
      },
    ],
    projects: [],
    leadership: [],
    education: [
      {
        id: "edu-1",
        institution: "UF",
        degree: "Ciência da Computação",
        startDate: "2020",
        endDate: "2024",
        highlights: [],
      },
    ],
    certifications: [],
    skills: [{ category: "Stack", items: skills }],
    languages: [{ name: "Português", proficiency: "Nativo" }],
  };
}

describe("Tech keyword extraction & synonyms", () => {
  it("extracts special-character tech terms and avoids false positives for Go", () => {
    const noGo = extractTechKeywordsFromText(
      "We are going to build good web apps with C#, .NET, Node.js and CI/CD pipelines.",
    ).map((k) => k.canonical);

    expect(noGo).toContain("C#");
    expect(noGo).toContain(".NET");
    expect(noGo).toContain("Node.js");
    expect(noGo).toContain("CI/CD");
    expect(noGo).not.toContain("Go");

    const withGo = extractTechKeywordsFromText("Experience with Go and PostgreSQL.").map(
      (k) => k.canonical,
    );
    expect(withGo).toContain("Go");
    expect(withGo).toContain("PostgreSQL");
  });

  it("matches synonyms (Postgres/PostgreSQL, K8s/Kubernetes, NodeJS/Node.js) and reports alias hints", () => {
    const content = makeResumeContent(
      ["NodeJS", "Postgres", "K8s", "Docker", "RESTful"],
      "Engenheiro Backend com experiência em Postgres, K8s e APIs RESTful.",
    );

    const job =
      "Buscamos Backend Engineer com domínio de Node.js, PostgreSQL, Kubernetes, Redis e TypeScript.";

    const coverage = matchResumeKeywords(content, job, ["Apache Airflow"]);

    expect(coverage.matchedKeywords).toEqual(
      expect.arrayContaining(["Node.js", "PostgreSQL", "Kubernetes"]),
    );
    expect(coverage.missingKeywords).toEqual(
      expect.arrayContaining(["Redis", "TypeScript", "Apache Airflow"]),
    );
    expect(coverage.keywordCoveragePercent).toBe(50);

    // Deve apontar que a vaga usou 'postgresql' e o currículo usou 'postgres'
    const pgAlias = coverage.aliasMatches.find((a) => a.canonical === "PostgreSQL");
    expect(pgAlias).toBeDefined();
    expect(pgAlias?.jobTerm).toBe("postgresql");
    expect(pgAlias?.resumeTerm).toBe("postgres");
  });
});

describe("ATS keyword match & best-resume ranking endpoints", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  it("matches a resume against a job and ranks multiple resumes to find the best fit (0 tokens)", async () => {
    const app = await buildApp({
      env: parseEnv({ NODE_ENV: "test" }),
      logger: false,
    });
    cleanups.push(() => app.close());

    const backendRes = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: {
        title: "Backend Node.js",
        language: "pt-BR",
        content: makeResumeContent(
          ["Node.js", "TypeScript", "Fastify", "PostgreSQL", "Docker", "Redis"],
          "Engenheiro Backend especializado em Node.js, TypeScript e PostgreSQL.",
        ),
      },
    });
    const backendId = backendRes.json().resume.id as string;

    const aiRes = await app.inject({
      method: "POST",
      url: "/api/v1/resumes",
      payload: {
        title: "AI Engineer Python",
        language: "en",
        content: makeResumeContent(
          ["Python", "PyTorch", "LLMs", "RAG", "Embeddings", "FastAPI"],
          "AI Engineer building production LLM pipelines with Python, RAG, and PyTorch.",
        ),
      },
    });
    const aiId = aiRes.json().resume.id as string;

    // 1. Match individual
    const matchRes = await app.inject({
      method: "POST",
      url: `/api/v1/ats/match/${backendId}`,
      payload: {
        jobDescription:
          "Vaga Backend: Node.js, TypeScript, Postgres, Docker, Kubernetes e GraphQL.",
      },
    });
    expect(matchRes.statusCode).toBe(200);
    const matchBody = matchRes.json();
    expect(matchBody.tokenCost).toBe(0);
    expect(() => deterministicAtsReportSchema.parse(matchBody.report)).not.toThrow();
    expect(matchBody.report.matchedKeywords).toEqual(
      expect.arrayContaining(["Node.js", "TypeScript", "PostgreSQL", "Docker"]),
    );
    expect(matchBody.report.missingKeywords).toEqual(
      expect.arrayContaining(["Kubernetes", "GraphQL"]),
    );

    // 2. Rank contra vaga Backend -> deve escolher backendId
    const rankBackend = await app.inject({
      method: "POST",
      url: "/api/v1/ats/rank-resumes",
      payload: {
        jobDescription:
          "Senior Backend Engineer: Node.js, TypeScript, PostgreSQL, Redis and Docker.",
      },
    });
    expect(rankBackend.statusCode).toBe(200);
    expect(rankBackend.json().tokenCost).toBe(0);
    expect(rankBackend.json().bestResumeId).toBe(backendId);
    expect(rankBackend.json().rankings).toHaveLength(2);

    // 3. Rank contra vaga AI/Python -> deve escolher aiId
    const rankAi = await app.inject({
      method: "POST",
      url: "/api/v1/ats/rank-resumes",
      payload: {
        jobDescription: "AI Engineer: Python, LLMs, RAG, Embeddings, PyTorch and FastAPI.",
      },
    });
    expect(rankAi.statusCode).toBe(200);
    expect(rankAi.json().bestResumeId).toBe(aiId);
  });
});
