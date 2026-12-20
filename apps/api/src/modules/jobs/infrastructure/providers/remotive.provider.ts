import type { JobSearchQuery, NormalizedJob } from "@curriculum-craft/shared";
import { extractTechKeywordsFromText } from "../../../ats/domain/tech-keywords.js";
import { inferSeniority, stripHtmlToText } from "../../domain/url-guard.js";
import type { JobSourceProvider } from "../../ports/job-source.port.js";

interface RemotiveApiJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  candidate_required_location?: string;
  publication_date?: string;
  description?: string;
  tags?: string[];
}

export class RemotiveJobProvider implements JobSourceProvider {
  readonly name = "remotive" as const;
  readonly description = "API pública gratuita focada em vagas remotas globais de tecnologia.";

  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  isConfigured(): boolean {
    return true;
  }

  async search(query: JobSearchQuery): Promise<NormalizedJob[]> {
    const params = new URLSearchParams();
    params.set("category", "software-dev");
    const searchTerm = [query.query, query.technology].filter(Boolean).join(" ").trim();
    if (searchTerm) params.set("search", searchTerm);
    params.set("limit", String(Math.min(query.limit, 40)));

    const response = await this.fetchImpl(
      `https://remotive.com/api/remote-jobs?${params.toString()}`,
      {
        headers: { Accept: "application/json", "User-Agent": "CurriculumCraft/0.5" },
        signal: AbortSignal.timeout(8000),
      },
    );

    if (!response.ok) {
      throw new Error(`Remotive API returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { jobs?: RemotiveApiJob[] };
    const items = payload.jobs ?? [];

    return items
      .map((item): NormalizedJob | null => {
        const plainDesc = stripHtmlToText(item.description ?? "");
        const fallbackDesc =
          plainDesc.length >= 20
            ? plainDesc
            : `${item.title} at ${item.company_name} (${(item.tags ?? []).join(", ")})`.padEnd(
                24,
                ".",
              );

        const detectedSkills = extractTechKeywordsFromText(
          `${item.title} ${(item.tags ?? []).join(" ")} ${fallbackDesc}`,
        ).map((k) => k.canonical);

        return {
          source: "remotive",
          externalId: String(item.id),
          title: item.title.trim().slice(0, 160),
          company: item.company_name.trim().slice(0, 140),
          location: item.candidate_required_location?.trim() || "Worldwide (Remote)",
          workMode: "remote",
          seniority: inferSeniority(item.title, fallbackDesc),
          url: item.url || null,
          rawDescription: fallbackDesc,
          structuredRequirements: {
            mustHaveSkills: detectedSkills,
            niceToHaveSkills: [],
            responsibilities: [],
            languages: [],
          },
          postedAt: item.publication_date ? new Date(item.publication_date).toISOString() : null,
        };
      })
      .filter((job): job is NormalizedJob => job !== null);
  }
}
