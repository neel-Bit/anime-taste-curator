import { NextRequest, NextResponse } from "next/server";
import { generateCodeVerifier, generateStateToken, getCookieOptions } from "@/lib/security";

async function exchangeMalCode(
  req: NextRequest,
  code: string,
  state: string | null
): Promise<NextResponse> {
  const origin = req.nextUrl.origin;
  const savedState = req.cookies.get("kura_mal_state")?.value;
  const verifier = req.cookies.get("kura_mal_verifier")?.value;

  if (!state || !savedState || state !== savedState || !verifier) {
    return NextResponse.redirect(`${origin}/?auth_error=mal_state_mismatch`);
  }

  const clientId = process.env.MAL_CLIENT_ID;
  const clientSecret = process.env.MAL_CLIENT_SECRET;
  const redirectUri = process.env.MAL_REDIRECT_URI || `${origin}/api/auth/mal/callback`;

  if (!clientId) {
    return NextResponse.redirect(`${origin}/?auth_error=mal_not_configured`);
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: "authorization_code",
    code,
    code_verifier: verifier,
    redirect_uri: redirectUri,
  });
  if (clientSecret) {
    body.set("client_secret", clientSecret);
  }

  const tokenRes = await fetch("https://myanimelist.net/v1/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${origin}/?auth_error=mal_token_exchange_failed`);
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token: string;
    expires_in?: number;
  };

  // Fetch user profile for badge display
  const userRes = await fetch("https://api.myanimelist.net/v2/users/@me", {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  const userJson = userRes.ok
    ? ((await userRes.json()) as { name?: string; picture?: string })
    : { name: "MAL User" };

  const res = NextResponse.redirect(`${origin}/?connected=mal`);
  res.cookies.set(
    "kura_mal_token",
    tokenJson.access_token,
    getCookieOptions(tokenJson.expires_in ?? 60 * 60 * 24 * 7)
  );
  res.cookies.set(
    "kura_mal_user",
    JSON.stringify({
      username: userJson.name ?? "MAL User",
      avatarUrl: userJson.picture,
      connectedAt: Date.now(),
    }),
    getCookieOptions(tokenJson.expires_in ?? 60 * 60 * 24 * 7)
  );
  res.cookies.delete("kura_mal_state");
  res.cookies.delete("kura_mal_verifier");
  return res;
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (code) {
    return exchangeMalCode(req, code, state);
  }

  const clientId = process.env.MAL_CLIENT_ID;
  const origin = req.nextUrl.origin;
  if (!clientId) {
    return NextResponse.redirect(`${origin}/?auth_error=mal_not_configured`);
  }

  const codeVerifier = generateCodeVerifier(64);
  const csrfState = generateStateToken();
  const redirectUri = process.env.MAL_REDIRECT_URI || `${origin}/api/auth/mal/callback`;

  // MAL OAuth2 uses plain PKCE challenge method
  const authUrl = new URL("https://myanimelist.net/v1/oauth2/authorize");
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("code_challenge", codeVerifier);
  authUrl.searchParams.set("code_challenge_method", "plain");
  authUrl.searchParams.set("state", csrfState);
  authUrl.searchParams.set("redirect_uri", redirectUri);

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set("kura_mal_verifier", codeVerifier, getCookieOptions(600));
  res.cookies.set("kura_mal_state", csrfState, getCookieOptions(600));
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete("kura_mal_token");
  res.cookies.delete("kura_mal_user");
  return res;
}
