import type { Seniority, WorkMode } from "@curriculum-craft/shared";
import crypto from "node:crypto";
import net from "node:net";
import { AppError } from "../../../shared/errors.js";

function isPrivateOrLoopbackIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }

  const [a, b] = parts as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

function isPrivateOrLoopbackIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === "::1" || normalized === "::") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // ULA
  if (
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  ) {
    return true; // link-local
  }
  if (normalized.startsWith("::ffff:")) {
    const mappedV4 = normalized.slice(7);
    if (net.isIP(mappedV4) === 4) {
      return isPrivateOrLoopbackIpv4(mappedV4);
    }
  }
  return false;
}

/**
 * Validates external job URLs and prevents SSRF against loopback,
 * RFC1918 private ranges, link-local metadata endpoints and non-HTTP schemes.
 */
export function assertSafeExternalUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppError("INVALID_URL", "URL da vaga inválida.", 400);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError(
      "UNSAFE_URL",
      `Protocolo '${parsed.protocol}' não permitido. Use apenas http:// ou https://.`,
      400,
    );
  }

  if (parsed.username || parsed.password) {
    throw new AppError("UNSAFE_URL", "URLs com credenciais embutidas não são permitidas.", 400);
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname === "metadata.google.internal"
  ) {
    throw new AppError(
      "UNSAFE_URL",
      "Endereços locais ou internos não são permitidos por segurança (proteção SSRF).",
      400,
    );
  }

  const ipVersion = net.isIP(hostname);
  if (ipVersion === 4 && isPrivateOrLoopbackIpv4(hostname)) {
    throw new AppError(
      "UNSAFE_URL",
      "Endereços IP privados ou loopback não são permitidos (proteção SSRF).",
      400,
    );
  }
  if (ipVersion === 6 && isPrivateOrLoopbackIpv6(hostname)) {
    throw new AppError(
      "UNSAFE_URL",
      "Endereços IPv6 locais ou loopback não são permitidos (proteção SSRF).",
      400,
    );
  }

  return parsed.toString();
}

export function computeJobDedupHash(input: {
  source: string;
  externalId?: string | null;
  url?: string | null;
  title: string;
  company: string;
}): string {
  const canonicalKey =
    input.externalId && input.source !== "manual"
      ? `${input.source}:ext:${input.externalId.trim().toLowerCase()}`
      : input.url
        ? `url:${input.url.trim().toLowerCase().replace(/\/+$/, "")}`
        : `text:${input.company.trim().toLowerCase()}|${input.title.trim().toLowerCase()}`;

  return crypto.createHash("sha256").update(canonicalKey).digest("hex");
}

export function stripHtmlToText(raw: string): string {
  return raw
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<\/(p|div|li|h1|h2|h3|h4|br|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function inferWorkMode(text: string): WorkMode {
  const lower = text.toLowerCase();
  if (/\b(hybrid|h[íi]brid[oa])\b/i.test(lower)) return "hybrid";
  if (/\b(remote|remot[oa]|work from home|home office|worldwide|anywhere)\b/i.test(lower)) {
    return "remote";
  }
  if (/\b(on-?site|onsite|presencial|in-office)\b/i.test(lower)) return "onsite";
  return "unknown";
}

export function inferSeniority(title: string, description = ""): Seniority {
  const combined = `${title} ${description.slice(0, 400)}`.toLowerCase();
  if (/\b(intern|internship|est[áa]gio|estagi[áa]ri[oa])\b/i.test(combined)) return "intern";
  if (/\b(staff|principal)\b/i.test(title.toLowerCase())) return "staff";
  if (/\b(lead|tech lead|tl|head)\b/i.test(title.toLowerCase())) return "lead";
  if (/\b(senior|sr\.?|s[êe]nior)\b/i.test(title.toLowerCase())) return "senior";
  if (/\b(mid|mid-level|plen[oa])\b/i.test(title.toLowerCase())) return "mid";
  if (/\b(junior|jr\.?|j[úu]nior|entry[- ]level)\b/i.test(title.toLowerCase())) return "junior";
  return "unknown";
}
