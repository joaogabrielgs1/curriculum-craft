import type { JobSearchQuery, NormalizedJob } from "@curriculum-craft/shared";
import { extractTechKeywordsFromText } from "../../../ats/domain/tech-keywords.js";
import { inferSeniority, inferWorkMode, stripHtmlToText } from "../../domain/url-guard.js";
import type { JobSourceProvider } from "../../ports/job-source.port.js";

interface AdzunaApiJob {
  id: string;
  title: string;
  description?: string;
  redirect_url?: string;
  created?: string;
  company?: { display_name?: string };
  location?: { display_name?: string };
}

export interface AdzunaProviderConfig {
  appId?: string;
  appKey?: string;
  defaultCountry?: string;
}

export class AdzunaJobProvider implements JobSourceProvider {
  readonly name = "adzuna" as const;
  readonly description =
    "API oficial (chave gratuita developer) com forte cobertura para Brasil (br) e exterior.";

  constructor(
    private readonly config: AdzunaProviderConfig,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.config.appId?.trim() && this.config.appKey?.trim());
  }

  async search(query: JobSearchQuery): Promise<NormalizedJob[]> {
    if (!this.isConfigured()) {
      return [];
    }

    const country = (this.config.defaultCountry || "br").toLowerCase();
    const params = new URLSearchParams({
      app_id: this.config.appId!.trim(),
      app_key: this.config.appKey!.trim(),
      results_per_page: String(Math.min(query.limit, 30)),
    });

    const what =
      [query.query, query.technology].filter(Boolean).join(" ").trim() || "software developer";
    params.set("what", what);
    if (query.location && query.location.toLowerCase() !== "remote") {
      params.set("where", query.location);
    }

    const response = await this.fetchImpl(
      `https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(country)}/search/1?${params.toString()}`,
      {
        headers: { Accept: "application/json", "User-Agent": "CurriculumCraft/0.5" },
        signal: AbortSignal.timeout(8000),
      },
    );

    if (!response.ok) {
      throw new Error(`Adzuna API returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { results?: AdzunaApiJob[] };
    const items = payload.results ?? [];

    return items.map((item): NormalizedJob => {
      const company = item.company?.display_name?.trim() || "Empresa confidencial";
      const location = item.location?.display_name?.trim() || country.toUpperCase();
      const plainDesc = stripHtmlToText(item.description ?? "");
      const fallbackDesc =
        plainDesc.length >= 20
          ? plainDesc
          : `${item.title} — ${company} (${location})`.padEnd(24, ".");

      const detectedSkills = extractTechKeywordsFromText(`${item.title} ${fallbackDesc}`).map(
        (k) => k.canonical,
      );

      return {
        source: "adzuna",
        externalId: String(item.id),
        title: item.title.trim().slice(0, 160),
        company: company.slice(0, 140),
        location,
        workMode: inferWorkMode(`${item.title} ${location} ${fallbackDesc}`),
        seniority: inferSeniority(item.title, fallbackDesc),
        url: item.redirect_url || null,
        rawDescription: fallbackDesc,
        structuredRequirements: {
          mustHaveSkills: detectedSkills,
          niceToHaveSkills: [],
          responsibilities: [],
          languages: [],
        },
        postedAt: item.created ? new Date(item.created).toISOString() : null,
      };
    });
  }
}
