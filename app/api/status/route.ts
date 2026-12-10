import { NextResponse } from "next/server";
import { listProviderStatus } from "@/lib/aggregator/aggregate";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode");
  // In adult mode, report the Adult Mode provider list (adult sites) so the
  // API Keys section shows adult platforms only — never the normal video
  // platforms (YouTube, Dailymotion, etc.).
  const adult = mode === "adult";
  return NextResponse.json({ providers: listProviderStatus(adult) });
}
