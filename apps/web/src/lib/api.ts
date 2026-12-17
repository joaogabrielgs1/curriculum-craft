import type { AiProvider, AppInfo } from "@curriculum-craft/shared";

export const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export interface HealthResponse {
  status: "ok" | "degraded";
  service: "api";
  database: "up" | "down" | "not_configured";
  app: AppInfo;
  aiProvider: AiProvider;
  latexEngine: "pdflatex" | "tectonic";
  uptimeSeconds: number;
  timestamp: string;
}

export async function fetchApiHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/health`, {
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`API healthcheck failed with status ${response.status}`);
  }

  return (await response.json()) as HealthResponse;
}
