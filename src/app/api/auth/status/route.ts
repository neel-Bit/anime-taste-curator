import { NextRequest, NextResponse } from "next/server";
import { getMalClientId } from "@/lib/mal-config";

export async function GET(req: NextRequest) {
  const malUserRaw = req.cookies.get("kura_mal_user")?.value;
  const alUserRaw = req.cookies.get("kura_anilist_user")?.value;

  let mal: { username: string; avatarUrl?: string; connectedAt?: number } | null = null;
  let anilist: { username: string; avatarUrl?: string; connectedAt?: number } | null = null;

  if (malUserRaw) {
    try {
      mal = JSON.parse(malUserRaw);
    } catch {
      mal = null;
    }
  }
  if (alUserRaw) {
    try {
      anilist = JSON.parse(alUserRaw);
    } catch {
      anilist = null;
    }
  }

  return NextResponse.json({
    mal,
    anilist,
    oauthConfigured: {
      mal: Boolean(getMalClientId()),
      anilist: Boolean(process.env.ANILIST_CLIENT_ID && process.env.ANILIST_CLIENT_SECRET),
    },
    serverCapabilities: {
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
      hasMalClientId: Boolean(getMalClientId()),
    },
  });
}
