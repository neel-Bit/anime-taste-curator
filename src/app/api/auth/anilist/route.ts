import { NextRequest, NextResponse } from "next/server";
import { anilistQuery } from "@/lib/anilist";
import { generateStateToken, getCookieOptions } from "@/lib/security";

async function exchangeAniListCode(
  req: NextRequest,
  code: string,
  state: string | null
): Promise<NextResponse> {
  const origin = req.nextUrl.origin;
  const savedState = req.cookies.get("kura_anilist_state")?.value;

  if (!state || !savedState || state !== savedState) {
    return NextResponse.redirect(`${origin}/?auth_error=anilist_state_mismatch`);
  }

  const clientId = process.env.ANILIST_CLIENT_ID;
  const clientSecret = process.env.ANILIST_CLIENT_SECRET;
  const redirectUri = process.env.ANILIST_REDIRECT_URI || `${origin}/api/auth/anilist/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/?auth_error=anilist_not_configured`);
  }

  const tokenRes = await fetch("https://anilist.co/api/v2/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      code,
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${origin}/?auth_error=anilist_token_exchange_failed`);
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token: string;
    expires_in?: number;
  };

  let username = "AniList User";
  let avatarUrl: string | undefined;
  try {
    const viewerData = await anilistQuery<{
      Viewer: { name: string; avatar?: { large?: string; medium?: string } };
    }>(
      `query { Viewer { name avatar { large medium } } }`,
      {},
      tokenJson.access_token
    );
    username = viewerData.Viewer.name;
    avatarUrl = viewerData.Viewer.avatar?.large || viewerData.Viewer.avatar?.medium;
  } catch {
    // keep default label
  }

  const maxAge = Math.min(tokenJson.expires_in ?? 60 * 60 * 24 * 14, 60 * 60 * 24 * 30);
  const res = NextResponse.redirect(`${origin}/?connected=anilist`);
  res.cookies.set("kura_anilist_token", tokenJson.access_token, getCookieOptions(maxAge));
  res.cookies.set(
    "kura_anilist_user",
    JSON.stringify({ username, avatarUrl, connectedAt: Date.now() }),
    getCookieOptions(maxAge)
  );
  res.cookies.delete("kura_anilist_state");
  return res;
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (code) {
    return exchangeAniListCode(req, code, state);
  }

  const clientId = process.env.ANILIST_CLIENT_ID;
  const origin = req.nextUrl.origin;
  if (!clientId) {
    return NextResponse.redirect(`${origin}/?auth_error=anilist_not_configured`);
  }

  const csrfState = generateStateToken();
  const redirectUri = process.env.ANILIST_REDIRECT_URI || `${origin}/api/auth/anilist/callback`;

  const authUrl = new URL("https://anilist.co/api/v2/oauth/authorize");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("state", csrfState);

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set("kura_anilist_state", csrfState, getCookieOptions(600));
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete("kura_anilist_token");
  res.cookies.delete("kura_anilist_user");
  return res;
}
