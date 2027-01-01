import { NextRequest } from "next/server";
import { GET as anilistHandler } from "../route";

export async function GET(req: NextRequest) {
  return anilistHandler(req);
}
