import { NextResponse } from "next/server";
import { providerInfo } from "@/lib/providers";

export async function GET() {
  return NextResponse.json({ providers: providerInfo() });
}
