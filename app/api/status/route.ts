import { NextResponse } from "next/server";
import { listProviderStatus } from "@/lib/aggregator/aggregate";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode");
  // Unrestricted mode reports both normal providers and additional sources;
  // Normal Mode remains limited to its standard provider list.
  const adult = mode === "adult";
  return NextResponse.json({ providers: listProviderStatus(adult) });
}
