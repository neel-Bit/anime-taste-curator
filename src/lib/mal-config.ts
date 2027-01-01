import type { NextRequest } from "next/server";

/**
 * Public MyAnimeList OAuth2 Client ID (NOT a secret — sent openly in browser
 * authorization URLs). Overridable via the `MAL_CLIENT_ID` environment variable.
 */
const DEFAULT_MAL_CLIENT_ID = "a11af0ec1cee597e13ee5ac4716dc1fe";

export function getMalClientId(override?: string | null): string {
  const fromOverride = override?.trim();
  if (fromOverride) return fromOverride;
  return process.env.MAL_CLIENT_ID?.trim() || DEFAULT_MAL_CLIENT_ID;
}

/**
 * Resolves the real public request origin behind reverse proxies like Vercel
 * so OAuth2 `redirect_uri` uses https://<public-host> instead of an internal origin.
 */
export function getRequestOrigin(req: NextRequest): string {
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedHost) {
    const proto = forwardedProto || (forwardedHost.startsWith("localhost") || forwardedHost.startsWith("127.0.0.1") ? "http" : "https");
    return `${proto}://${forwardedHost}`;
  }
  return req.nextUrl.origin;
}
