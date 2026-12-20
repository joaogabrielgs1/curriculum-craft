import type { JobSearchQuery, NormalizedJob } from "@curriculum-craft/shared";
import { extractTechKeywordsFromText } from "../../../ats/domain/tech-keywords.js";
import { inferSeniority, inferWorkMode, stripHtmlToText } from "../../domain/url-guard.js";
import type { JobSourceProvider } from "../../ports/job-source.port.js";

interface ArbeitnowApiJob {
  slug: string;
  company_name: string;
  title: string;
  description?: string;
  remote?: boolean;
  url: string;
  tags?: string[];
  location?: string;
  created_at?: number;
}

export class ArbeitnowJobProvider implements JobSourceProvider {
  readonly name = "arbeitnow" as const;
  readonly description = "API pública gratuita de vagas tech e remotas (Europa e internacional).";

  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  isConfigured(): boolean {
    return true;
  }

  async search(query: JobSearchQuery): Promise<NormalizedJob[]> {
    const response = await this.fetchImpl("https://www.arbeitnow.com/api/job-board-api", {
      headers: { Accept: "application/json", "User-Agent": "CurriculumCraft/0.5" },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`Arbeitnow API returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { data?: ArbeitnowApiJob[] };
    const items = payload.data ?? [];

    return items
      .map((item): NormalizedJob => {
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

        const workMode = item.remote
          ? "remote"
          : inferWorkMode(`${item.location ?? ""} ${fallbackDesc.slice(0, 300)}`);

        return {
          source: "arbeitnow",
          externalId: item.slug,
          title: item.title.trim().slice(0, 160),
          company: item.company_name.trim().slice(0, 140),
          location: item.location?.trim() || (item.remote ? "Remote" : "Não informada"),
          workMode,
          seniority: inferSeniority(item.title, fallbackDesc),
          url: item.url || null,
          rawDescription: fallbackDesc,
          structuredRequirements: {
            mustHaveSkills: detectedSkills,
            niceToHaveSkills: [],
            responsibilities: [],
            languages: [],
          },
          postedAt: item.created_at ? new Date(item.created_at * 1000).toISOString() : null,
        };
      })
      .slice(0, Math.min(query.limit * 2, 60));
  }
}
