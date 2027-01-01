import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchAniListUserList } from "@/lib/anilist";
import type { ConnectedAccount } from "@/lib/types";

const BodySchema = z.object({
  username: z.string().trim().min(1).max(60).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json().catch(() => ({}));
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please provide a valid AniList username." }, { status: 400 });
    }

    const oauthToken = req.cookies.get("kura_anilist_token")?.value;
    const oauthUserCookie = req.cookies.get("kura_anilist_user")?.value;
    let cookieUsername: string | undefined;
    if (oauthUserCookie) {
      try {
        cookieUsername = (JSON.parse(oauthUserCookie) as { username?: string }).username;
      } catch {
        cookieUsername = undefined;
      }
    }

    const targetUsername = parsed.data.username || cookieUsername;
    if (!targetUsername) {
      return NextResponse.json({ error: "Enter an AniList username to sync." }, { status: 400 });
    }

    const useToken = oauthToken && (!parsed.data.username || parsed.data.username.toLowerCase() === cookieUsername?.toLowerCase())
      ? oauthToken
      : undefined;

    const { user, entries } = await fetchAniListUserList(targetUsername, useToken);

    const account: ConnectedAccount = {
      provider: "anilist",
      username: user.name,
      avatarUrl: user.avatar,
      authMode: useToken ? "oauth" : "public",
      syncedAt: Date.now(),
      totalEntries: entries.length,
    };

    return NextResponse.json({ account, entries });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sync AniList account.";
    const status = /not found/i.test(message) ? 404 : /rate/i.test(message) ? 429 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
