import { NextResponse } from "next/server";
import { listProviderStatus } from "@/lib/aggregator/aggregate";

export async function GET() {
  return NextResponse.json({ providers: listProviderStatus() });
}
