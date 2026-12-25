import { NextResponse } from "next/server";

export const runtime = "nodejs";

interface Body {
  baseUrl?: string;
  model?: string;
  apiKey?: string;
  prompt?: string;
  imageData?: string;
  test?: boolean;
  maxTokens?: number;
}

function parseResetDuration(value: string | null): number | null {
  if (!value) return null;
  const matches = [...value.matchAll(/(\d+(?:\.\d+)?)(ms|s|m)/gi)];
  if (!matches.length) return null;
  return matches.reduce((total, match) => {
    const amount = Number(match[1]);
    const unit = match[2].toLowerCase();
    return total + amount * (unit === "m" ? 60000 : unit === "s" ? 1000 : 1);
  }, 0);
}

function readRateLimit(response: Response) {
  const numberHeader = (name: string) => {
    const value = response.headers.get(name);
    if (value == null) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  return {
    limitTokens: numberHeader("x-ratelimit-limit-tokens"),
    remainingTokens: numberHeader("x-ratelimit-remaining-tokens"),
    resetMs: parseResetDuration(response.headers.get("x-ratelimit-reset-tokens") ?? response.headers.get("retry-after")),
  };
}

function validateEndpoint(raw: string): URL {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("Enter a valid OpenAI-compatible API base URL."); }
  if (url.protocol !== "https:") throw new Error("Use an HTTPS API endpoint. Local HTTP endpoints are not supported by the hosted Atlas API.");
  if (url.username || url.password || !url.hostname || url.hostname === "localhost" || url.hostname.endsWith(".local")) {
    throw new Error("This API host is not allowed.");
  }
  if (/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname) || url.hostname === "::1") {
    throw new Error("Private network API hosts are not supported.");
  }
  return url;
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Body;
    const baseUrl = (body.baseUrl ?? "").trim().replace(/\/+$/, "");
    const model = (body.model ?? "").trim();
    const apiKey = (body.apiKey ?? "").trim();
    if (!baseUrl || !model || !apiKey) {
      return NextResponse.json({ error: "Provider URL, model ID and API key are required." }, { status: 400 });
    }
    const endpoint = validateEndpoint(baseUrl);
    const url = endpoint.toString().replace(/\/+$/, "") + (endpoint.pathname.replace(/\/+$/, "").endsWith("/chat/completions") ? "" : "/chat/completions");
    const rawPrompt = body.prompt ?? "";
    if (!body.test && rawPrompt.length > 250000) return NextResponse.json({ error: "The complete evidence set exceeds the 250,000-character analysis limit. Search results remain available, but this model request was not silently truncated." }, { status: 413 });
    const prompt = body.test
      ? "Look at the supplied image. It is a solid blue square. If you can process the image input, reply exactly BLUE_SQUARE_SEEN. If image input is unavailable, reply NO_IMAGE."
      : rawPrompt;
    if (!prompt.trim()) return NextResponse.json({ error: "A prompt is required." }, { status: 400 });
    const content: Array<Record<string, unknown>> = [{ type: "text", text: prompt }];
    if (body.imageData) {
      if (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(body.imageData) || body.imageData.length > 8_000_000) {
        return NextResponse.json({ error: "Image must be a supported image under 6 MB." }, { status: 400 });
      }
      content.push({ type: "image_url", image_url: { url: body.imageData } });
    } else if (body.test) {
      content.push({ type: "image_url", image_url: { url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAK0lEQVR42u3NQQEAQAQAMC6IdGILcyX4bQWW1ROXXhwTCAQCgUAgEAgEWz4hdAGeOhdHjwAAAABJRU5ErkJggg==" } });
    }
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: body.test ? content : content }],
        max_tokens: Math.max(256, Math.min(4000, Math.round(body.maxTokens ?? 900))),
      }),
      signal: AbortSignal.timeout(45000),
    });
    const rateLimit = readRateLimit(response);
    const data = await response.json().catch(() => ({})) as {
      error?: { message?: string } | string;
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
    };
    if (!response.ok) {
      const message = typeof data.error === "string" ? data.error : data.error?.message;
      return NextResponse.json({ error: message ?? `Provider request failed (${response.status}).`, upstreamStatus: response.status, rateLimit }, { status: 502 });
    }
    const message = data.choices?.[0]?.message?.content;
    const text = typeof message === "string" ? message : Array.isArray(message) ? message.map(part => part.text ?? "").join("\n") : "";
    if (!text) return NextResponse.json({ error: "The provider returned no text response." }, { status: 502 });
    if (body.test && !text.toUpperCase().includes("BLUE_SQUARE_SEEN")) {
      return NextResponse.json({ error: "The model did not confirm that it could process the test image. Choose a vision-capable model." }, { status: 422 });
    }
    return NextResponse.json({ ok: true, text, rateLimit });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Atlas model request failed." }, { status: 400 });
  }
}
