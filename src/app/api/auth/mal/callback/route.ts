import { NextRequest } from "next/server";
import { GET as malHandler } from "../route";

export async function GET(req: NextRequest) {
  return malHandler(req);
}
