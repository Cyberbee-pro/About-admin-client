import { NextRequest } from "next/server";

/**
 * Normalizes a URL/host string by ensuring it has a valid http/https protocol prefix.
 */
function normalizeUrl(urlOrHost: string, defaultProtocol = "https"): string {
  const trimmed = urlOrHost.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `${defaultProtocol}://${trimmed}`;
}

/**
 * Validates and normalizes an origin candidate into `<protocol>//<host>` (`http:` or `https:`),
 * rejecting malformed URLs, embedded credentials, or path/query smuggling.
 */
function parseValidHttpOrigin(urlOrHost: string, defaultProtocol = "https"): string | null {
  const normalized = normalizeUrl(urlOrHost, defaultProtocol);
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Extracts and sanitizes the primary value from a potentially comma-separated header value.
 */
function extractFirstHeaderValue(headerVal: string | null | undefined): string | null {
  if (!headerVal) return null;
  const first = headerVal.split(",")[0].trim();
  return first.length > 0 ? first : null;
}

/**
 * Resolves the canonical application origin with strict trust ordering:
 * 1. Explicit configured origins (`NEXT_PUBLIC_APP_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL`)
 * 2. Request headers (`host` / `x-forwarded-host`, `x-forwarded-proto`), validated via WHATWG URL
 * 3. Request URL / nextUrl origin
 * 4. Default fallback: http://localhost:3000
 */
export function getAppOrigin(request?: NextRequest | Request): string {
  // 1. Explicit environment variable override (never overridable by request headers)
  if (process.env.NEXT_PUBLIC_APP_URL && process.env.NEXT_PUBLIC_APP_URL.trim() !== "") {
    const origin = parseValidHttpOrigin(process.env.NEXT_PUBLIC_APP_URL);
    if (origin) return origin;
  }

  // 2. Vercel deployment variables
  if (
    process.env.VERCEL_PROJECT_PRODUCTION_URL &&
    process.env.VERCEL_PROJECT_PRODUCTION_URL.trim() !== ""
  ) {
    const origin = parseValidHttpOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL);
    if (origin) return origin;
  }

  if (process.env.VERCEL_URL && process.env.VERCEL_URL.trim() !== "") {
    const origin = parseValidHttpOrigin(process.env.VERCEL_URL);
    if (origin) return origin;
  }

  // 3. Fallback resolution from request headers when no configured origin exists
  if (request) {
    const rawProto = extractFirstHeaderValue(request.headers.get("x-forwarded-proto"))?.toLowerCase();
    const forwardedProto = rawProto === "http" || rawProto === "https" ? rawProto : null;
    const hostHeader = extractFirstHeaderValue(request.headers.get("host"));
    const forwardedHost = extractFirstHeaderValue(request.headers.get("x-forwarded-host"));
    const host = hostHeader || forwardedHost;

    if (host) {
      const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
      const proto = forwardedProto || (isLocal ? "http" : "https");
      const origin = parseValidHttpOrigin(`${proto}://${host}`);
      if (origin) return origin;
    }

    if ("nextUrl" in request && request.nextUrl?.origin) {
      const origin = parseValidHttpOrigin(request.nextUrl.origin);
      if (origin) return origin;
    }

    if (request.url) {
      const origin = parseValidHttpOrigin(request.url);
      if (origin) return origin;
    }
  }

  // 4. Default fallback for local development
  return "http://localhost:3000";
}

/**
 * Computes the GitHub OAuth callback URL.
 * Prioritizes GITHUB_REDIRECT_URI from environment, then dynamic origin + path.
 */
export function getGitHubCallbackUrl(request?: NextRequest | Request): string {
  const envRedirect = process.env.GITHUB_REDIRECT_URI?.trim();
  if (envRedirect) {
    return normalizeUrl(envRedirect);
  }

  const origin = getAppOrigin(request);
  return `${origin}/api/auth/github/callback`;
}
