import { NextRequest, NextResponse } from "next/server";
import { requestPinnedPublicUrl, resolvePublicUrl } from "@/lib/master-player-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MEDIA_TYPES = new Set([
  "video/mp4", "video/webm", "video/ogg", "video/quicktime", "video/x-matroska",
  "audio/mpeg", "audio/mp4", "audio/aac", "audio/ogg", "audio/wav", "audio/x-wav",
  "audio/flac", "audio/webm", "audio/opus", "audio/x-m4a", "audio/vnd.wave",
]);

function safeFilename(value: string): string {
  const cleaned = value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\s+/g, " ").trim().slice(0, 160);
  return cleaned || "omnivid-media";
}

export async function GET(request: NextRequest) {
  try {
    const input = request.nextUrl.searchParams.get("url") ?? "";
    if (!input || input.length > 2048) return NextResponse.json({ error: "A valid media URL is required." }, { status: 400 });
    let target = await resolvePublicUrl(input);
    let upstream: Response | null = null;
    for (let hop = 0; hop <= 3; hop++) {
      upstream = await requestPinnedPublicUrl(target);
      if ([301, 302, 303, 307, 308].includes(upstream.status)) {
        const location = upstream.headers.get("location");
        await upstream.body?.cancel();
        if (!location || hop === 3) throw new Error("The media host redirected too many times.");
        target = await resolvePublicUrl(new URL(location, target.url).toString());
        continue;
      }
      break;
    }
    if (!upstream?.ok) {
      await upstream?.body?.cancel();
      throw new Error(`The media host returned HTTP ${upstream?.status ?? "error"}.`);
    }
    const type = upstream.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!MEDIA_TYPES.has(type)) {
      await upstream.body?.cancel();
      throw new Error("The resolved URL is not a supported direct audio or video file.");
    }
    const length = Number(upstream.headers.get("content-length"));
    if (Number.isFinite(length) && length > 2_000_000_000) {
      await upstream.body?.cancel();
      throw new Error("The file exceeds the 2 GB download limit.");
    }
    const filename = safeFilename(request.nextUrl.searchParams.get("filename") ?? "omnivid-media");
    const headers = new Headers({
      "Content-Type": type,
      "Content-Disposition": "attachment; filename*=UTF-8''" + encodeURIComponent(filename),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (upstream.headers.has("content-length")) headers.set("Content-Length", upstream.headers.get("content-length")!);
    return new Response(upstream.body, { status: 200, headers });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The media download could not be started." }, { status: 422 });
  }
}
