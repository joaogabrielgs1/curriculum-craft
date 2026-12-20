import type { ResumeContent, ResumeRecord } from "@curriculum-craft/shared";
import { auditResumeDeterministically } from "./ats-auditor.js";

export interface TechSynonymEntry {
  canonical: string;
  aliases: string[];
  /** Optional custom regexes for ambiguous terms like "Go" or "C" */
  customPatterns?: RegExp[];
}

export const TECH_KEYWORD_DICTIONARY: TechSynonymEntry[] = [
  // Languages
  { canonical: "TypeScript", aliases: ["typescript", "ts"] },
  { canonical: "JavaScript", aliases: ["javascript", "ecmascript", "es6", "js"] },
  { canonical: "Node.js", aliases: ["node.js", "nodejs", "node js"] },
  { canonical: "Python", aliases: ["python", "python3"] },
  {
    canonical: "Go",
    aliases: ["golang"],
    customPatterns: [/(?<![a-z0-9])Go(?![a-z0-9])/],
  },
  { canonical: "Java", aliases: ["java"] },
  { canonical: "C#", aliases: ["c#", "csharp", "c-sharp"] },
  { canonical: ".NET", aliases: [".net", "dotnet", "asp.net"] },
  { canonical: "C++", aliases: ["c++", "cpp"] },
  { canonical: "Rust", aliases: ["rust", "rustlang"] },
  { canonical: "SQL", aliases: ["sql"] },

  // Backend Frameworks & APIs
  { canonical: "Fastify", aliases: ["fastify"] },
  { canonical: "Express", aliases: ["express", "express.js", "expressjs"] },
  { canonical: "NestJS", aliases: ["nestjs", "nest.js"] },
  { canonical: "FastAPI", aliases: ["fastapi"] },
  { canonical: "Django", aliases: ["django"] },
  { canonical: "Spring Boot", aliases: ["spring boot", "springboot", "spring"] },
  {
    canonical: "REST APIs",
    aliases: ["rest", "restful", "rest api", "rest apis", "api rest", "apis rest"],
  },
  { canonical: "GraphQL", aliases: ["graphql"] },
  { canonical: "gRPC", aliases: ["grpc"] },
  { canonical: "WebSockets", aliases: ["websocket", "websockets"] },

  // Frontend
  { canonical: "React", aliases: ["react", "react.js", "reactjs"] },
  { canonical: "Next.js", aliases: ["next.js", "nextjs"] },
  { canonical: "Tailwind CSS", aliases: ["tailwind", "tailwindcss", "tailwind css"] },
  { canonical: "HTML/CSS", aliases: ["html5", "css3", "html", "css"] },
  { canonical: "Vite", aliases: ["vite"] },

  // Databases & ORMs
  { canonical: "PostgreSQL", aliases: ["postgresql", "postgres", "psql"] },
  { canonical: "MySQL", aliases: ["mysql"] },
  { canonical: "SQLite", aliases: ["sqlite"] },
  { canonical: "MongoDB", aliases: ["mongodb", "mongo"] },
  { canonical: "Redis", aliases: ["redis"] },
  { canonical: "Drizzle ORM", aliases: ["drizzle", "drizzle orm"] },
  { canonical: "Prisma", aliases: ["prisma", "prisma orm"] },
  {
    canonical: "pgvector",
    aliases: ["pgvector", "vector database", "vector databases", "banco vetorial"],
  },

  // Messaging & Architecture
  { canonical: "Kafka", aliases: ["kafka", "apache kafka"] },
  { canonical: "RabbitMQ", aliases: ["rabbitmq"] },
  { canonical: "Microservices", aliases: ["microservices", "microsserviços", "microsservicos"] },
  {
    canonical: "Clean Architecture",
    aliases: [
      "clean architecture",
      "arquitetura limpa",
      "hexagonal",
      "ports & adapters",
      "ports and adapters",
    ],
  },
  {
    canonical: "System Design",
    aliases: [
      "system design",
      "distributed systems",
      "sistemas distribuídos",
      "sistemas distribuidos",
    ],
  },
  { canonical: "DDD", aliases: ["ddd", "domain-driven design", "domain driven design"] },
  { canonical: "Zod", aliases: ["zod"] },

  // DevOps, Cloud & Quality
  {
    canonical: "Docker",
    aliases: ["docker", "docker compose", "docker-compose", "containers", "containerização"],
  },
  { canonical: "Kubernetes", aliases: ["kubernetes", "k8s"] },
  { canonical: "AWS", aliases: ["aws", "amazon web services"] },
  { canonical: "GCP", aliases: ["gcp", "google cloud", "google cloud platform"] },
  { canonical: "Azure", aliases: ["azure", "microsoft azure"] },
  { canonical: "CI/CD", aliases: ["ci/cd", "cicd", "github actions", "gitlab ci", "jenkins"] },
  { canonical: "Terraform", aliases: ["terraform", "iac", "infrastructure as code"] },
  { canonical: "Linux", aliases: ["linux", "ubuntu", "debian"] },
  { canonical: "Git", aliases: ["git", "github", "gitlab"] },
  { canonical: "Vitest", aliases: ["vitest"] },
  { canonical: "Jest", aliases: ["jest"] },
  { canonical: "Playwright", aliases: ["playwright"] },
  {
    canonical: "TDD",
    aliases: [
      "tdd",
      "test-driven development",
      "testes automatizados",
      "unit tests",
      "testes unitários",
    ],
  },
  {
    canonical: "Observability",
    aliases: [
      "observability",
      "observabilidade",
      "opentelemetry",
      "prometheus",
      "grafana",
      "datadog",
    ],
  },

  // AI Engineering
  {
    canonical: "LLMs",
    aliases: ["llm", "llms", "large language models", "genai", "generative ai", "ia generativa"],
  },
  {
    canonical: "RAG",
    aliases: ["rag", "retrieval-augmented generation", "retrieval augmented generation"],
  },
  {
    canonical: "Prompt Engineering",
    aliases: ["prompt engineering", "engenharia de prompt", "engenharia de prompts"],
  },
  { canonical: "OpenAI API", aliases: ["openai", "gpt-4", "gpt-4o"] },
  { canonical: "Gemini API", aliases: ["gemini", "google gemini", "vertex ai"] },
  { canonical: "Ollama", aliases: ["ollama"] },
  {
    canonical: "AI Agents",
    aliases: [
      "ai agents",
      "agentes de ia",
      "agentic",
      "mcp",
      "model context protocol",
      "tool calling",
      "function calling",
    ],
  },
  {
    canonical: "Embeddings",
    aliases: ["embeddings", "semantic search", "busca semântica", "busca semantica"],
  },
  { canonical: "Evals", aliases: ["evals", "llm evaluation", "ai evaluation"] },
  { canonical: "PyTorch", aliases: ["pytorch"] },
  { canonical: "Machine Learning", aliases: ["machine learning", "ml"] },
  { canonical: "LaTeX", aliases: ["latex", "pdflatex", "tinytex", "tectonic"] },
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildBoundaryRegex(term: string): RegExp {
  const escaped = escapeRegExp(term);
  // Evita que "js" case no sufixo ".js" de "Node.js", preservando termos que começam com "." como ".NET"
  const prefixBoundary = term.startsWith(".") ? "(?<![A-Za-z0-9_])" : "(?<![A-Za-z0-9_.])";
  return new RegExp(`${prefixBoundary}${escaped}(?![A-Za-z0-9_])`, "i");
}

function findMatchingAlias(text: string, entry: TechSynonymEntry): string | null {
  for (const alias of entry.aliases) {
    if (buildBoundaryRegex(alias).test(text)) {
      return alias;
    }
  }
  if (entry.customPatterns) {
    for (const pattern of entry.customPatterns) {
      const match = text.match(pattern);
      if (match?.[0]) {
        return match[0];
      }
    }
  }
  return null;
}

export interface DetectedKeyword {
  canonical: string;
  matchedTerm: string;
}

export function extractTechKeywordsFromText(text: string): DetectedKeyword[] {
  const detected: DetectedKeyword[] = [];
  for (const entry of TECH_KEYWORD_DICTIONARY) {
    const matchedTerm = findMatchingAlias(text, entry);
    if (matchedTerm) {
      detected.push({ canonical: entry.canonical, matchedTerm });
    }
  }
  return detected;
}

export function serializeResumeContent(content: ResumeContent): string {
  const parts: string[] = [
    content.contact.fullName,
    content.contact.location ?? "",
    content.summary ?? "",
  ];

  for (const exp of content.experiences) {
    parts.push(exp.company, exp.role, exp.location ?? "", ...exp.bullets);
  }
  for (const proj of content.projects) {
    parts.push(proj.name, proj.description ?? "", ...proj.technologies, ...proj.bullets);
  }
  for (const lead of content.leadership) {
    parts.push(lead.organization, lead.role, ...lead.bullets);
  }
  for (const edu of content.education) {
    parts.push(edu.institution, edu.degree, ...edu.highlights);
  }
  for (const cert of content.certifications) {
    parts.push(cert.name, cert.issuer);
  }
  for (const skill of content.skills) {
    parts.push(skill.category, ...skill.items);
  }
  for (const lang of content.languages) {
    parts.push(lang.name, lang.proficiency);
  }

  return parts.join("\n");
}

export interface AliasMatchHint {
  canonical: string;
  jobTerm: string;
  resumeTerm: string;
}

export interface KeywordCoverageResult {
  detectedJobKeywords: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
  aliasMatches: AliasMatchHint[];
  keywordCoveragePercent: number;
}

export function matchResumeKeywords(
  content: ResumeContent,
  jobDescription: string,
  customKeywords: string[] = [],
): KeywordCoverageResult {
  const resumeText = serializeResumeContent(content);
  const jobDetected = extractTechKeywordsFromText(jobDescription);

  const detectedCanonicalSet = new Set<string>();
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  const aliasMatches: AliasMatchHint[] = [];

  for (const item of jobDetected) {
    detectedCanonicalSet.add(item.canonical);
    const entry = TECH_KEYWORD_DICTIONARY.find((e) => e.canonical === item.canonical);
    if (!entry) continue;

    const resumeTerm = findMatchingAlias(resumeText, entry);
    if (resumeTerm) {
      matchedKeywords.push(item.canonical);
      if (resumeTerm.toLowerCase() !== item.matchedTerm.toLowerCase()) {
        aliasMatches.push({
          canonical: item.canonical,
          jobTerm: item.matchedTerm,
          resumeTerm,
        });
      }
    } else {
      missingKeywords.push(item.canonical);
    }
  }

  // Palavras-chave customizadas adicionais informadas pelo usuário
  for (const rawCustom of customKeywords) {
    const term = rawCustom.trim();
    if (!term) continue;

    // Verifica se o termo custom já pertence a um canônico detectado
    const matchingEntry = TECH_KEYWORD_DICTIONARY.find(
      (entry) =>
        entry.aliases.some((a) => a.toLowerCase() === term.toLowerCase()) ||
        entry.canonical.toLowerCase() === term.toLowerCase(),
    );

    if (matchingEntry && detectedCanonicalSet.has(matchingEntry.canonical)) {
      continue;
    }

    const label = matchingEntry?.canonical ?? term;
    if (detectedCanonicalSet.has(label)) continue;
    detectedCanonicalSet.add(label);

    const foundInResume = matchingEntry
      ? Boolean(findMatchingAlias(resumeText, matchingEntry))
      : buildBoundaryRegex(term).test(resumeText);

    if (foundInResume) {
      matchedKeywords.push(label);
    } else {
      missingKeywords.push(label);
    }
  }

  const total = matchedKeywords.length + missingKeywords.length;
  const keywordCoveragePercent =
    total === 0 ? 100 : Math.round((matchedKeywords.length / total) * 1000) / 10;

  return {
    detectedJobKeywords: Array.from(detectedCanonicalSet),
    matchedKeywords,
    missingKeywords,
    aliasMatches,
    keywordCoveragePercent,
  };
}

export interface RankedResumeMatch {
  resumeId: string;
  title: string;
  language: ResumeRecord["language"];
  templateId: ResumeRecord["templateId"];
  combinedScore: number;
  atsScore: number;
  keywordCoveragePercent: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  aliasMatches: AliasMatchHint[];
}

export interface RankResumesResult {
  bestResumeId: string | null;
  detectedJobKeywords: string[];
  rankings: RankedResumeMatch[];
}

export function rankResumesForJob(
  resumes: ResumeRecord[],
  jobDescription: string,
  customKeywords: string[] = [],
): RankResumesResult {
  const baseDetected = matchResumeKeywords(
    resumes[0]?.content ?? {
      contact: { fullName: "N/A", email: "na@example.com" },
      experiences: [],
      projects: [],
      leadership: [],
      education: [],
      certifications: [],
      skills: [],
      languages: [],
    },
    jobDescription,
    customKeywords,
  ).detectedJobKeywords;

  const rankings: RankedResumeMatch[] = resumes.map((resume) => {
    const audit = auditResumeDeterministically({
      language: resume.language,
      content: resume.content,
    });
    const coverage = matchResumeKeywords(resume.content, jobDescription, customKeywords);

    const hasKeywords = coverage.detectedJobKeywords.length > 0;
    const combinedScore = hasKeywords
      ? Math.round(coverage.keywordCoveragePercent * 0.65 + audit.score * 0.35)
      : audit.score;

    return {
      resumeId: resume.id,
      title: resume.title,
      language: resume.language,
      templateId: resume.templateId,
      combinedScore,
      atsScore: audit.score,
      keywordCoveragePercent: coverage.keywordCoveragePercent,
      matchedKeywords: coverage.matchedKeywords,
      missingKeywords: coverage.missingKeywords,
      aliasMatches: coverage.aliasMatches,
    };
  });

  rankings.sort((a, b) => {
    if (b.combinedScore !== a.combinedScore) return b.combinedScore - a.combinedScore;
    if (b.keywordCoveragePercent !== a.keywordCoveragePercent) {
      return b.keywordCoveragePercent - a.keywordCoveragePercent;
    }
    return b.atsScore - a.atsScore;
  });

  return {
    bestResumeId: rankings[0]?.resumeId ?? null,
    detectedJobKeywords: baseDetected,
    rankings,
  };
}
