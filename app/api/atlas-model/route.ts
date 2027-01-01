import { NextResponse } from "next/server";
import { runAtlasAnalysis, type AtlasModelLimits } from "@/lib/atlas-ai-orchestrator";

export const runtime = "nodejs";
export const maxDuration = 300;

interface Body {
  baseUrl?: string;
  model?: string;
  apiKey?: string;
  prompt?: string;
  imageData?: string;
  test?: boolean;
  vision?: boolean;
  direct?: boolean;
  maxTokens?: number;
  limits?: AtlasModelLimits;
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

function chatCompletionsUrl(endpoint: URL): string {
  const pathname = endpoint.pathname.replace(/\/+$/, "");
  return endpoint.toString().replace(/\/+$/, "") + (pathname.endsWith("/chat/completions") ? "" : "/chat/completions");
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
    const url = chatCompletionsUrl(endpoint);

    // Keep the existing vision-capability onboarding test small and isolated.
    // It deliberately uses one user message for classification-model compatibility.
    if (body.test) {
      const content: Array<Record<string, unknown>> = body.vision === false
        ? [{ type: "text", text: "Reply exactly API_KEY_VALID." }]
        : [{
            type: "text",
            text: "Look at the supplied image. It is a solid blue square. If you can process the image input, reply exactly BLUE_SQUARE_SEEN. If image input is unavailable, reply NO_IMAGE.",
          }, {
            type: "image_url",
            image_url: { url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAKklEQVR4nO3OIQEAAAACIP+f1hkWAp0k7ZeAgICAgICAgICAgICAgMA5MFuV+GrdUsdsAAAAAElFTkSuQmCC" },
          }];
      const response = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages: [{ role: "user", content }], max_tokens: 128 }),
        signal: AbortSignal.timeout(45000),
      });
      const data = await response.json().catch(() => ({})) as {
        error?: { message?: string } | string;
        choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
      };
      if (!response.ok) {
        const message = typeof data.error === "string" ? data.error : data.error?.message;
        return NextResponse.json({ error: message ?? `Provider request failed (${response.status}).` }, { status: 502 });
      }
      const message = data.choices?.[0]?.message?.content;
      const text = typeof message === "string" ? message : Array.isArray(message) ? message.map(part => part.text ?? "").join("\n") : "";
      const expected = body.vision === false ? "API_KEY_VALID" : "BLUE_SQUARE_SEEN";
      if (!text.toUpperCase().includes(expected)) {
        return NextResponse.json({ error: body.vision === false ? "The provider did not return the expected text response." : "The model did not confirm that it could process the test image. Choose a vision-capable model." }, { status: 422 });
      }
      return NextResponse.json({ ok: true, text });
    }

    const prompt = body.prompt ?? "";
    if (!prompt.trim()) return NextResponse.json({ error: "A prompt is required." }, { status: 400 });
    if (prompt.length > 2_000_000) {
      return NextResponse.json({ error: "The evidence payload exceeds Atlas's 2-million-character safety limit. Search results remain available; the payload was not truncated." }, { status: 413 });
    }
    if (body.imageData && (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(body.imageData) || body.imageData.length > 8_000_000)) {
      return NextResponse.json({ error: "Image payload is too large for one model request. The image could not be prepared within the current processing budget." }, { status: 400 });
    }

    if (body.direct) {
      const content: Array<Record<string, unknown>> = [{ type: "text", text: prompt }];
      if (body.imageData) content.push({ type: "image_url", image_url: { url: body.imageData } });
      const response = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content }],
          max_tokens: Math.max(256, Math.min(8192, body.limits?.maxOutputTokens ?? body.maxTokens ?? 2048)),
        }),
        signal: AbortSignal.timeout(90000),
      });
      const data = await response.json().catch(() => ({})) as {
        error?: { message?: string } | string;
        choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
      };
      if (!response.ok) {
        const message = typeof data.error === "string" ? data.error : data.error?.message;
        return NextResponse.json({ error: message ?? `Provider request failed (${response.status}).` }, { status: 502 });
      }
      const message = data.choices?.[0]?.message?.content;
      const text = typeof message === "string" ? message : Array.isArray(message) ? message.map(part => part.text ?? "").join("\\n") : "";
      if (!text.trim()) return NextResponse.json({ error: "The selected model returned an empty response." }, { status: 502 });
      return NextResponse.json({ ok: true, text });
    }

    const result = await runAtlasAnalysis({
      endpoint: url,
      apiKey,
      model,
      prompt,
      imageData: body.imageData,
      limits: body.limits,
    });

    return NextResponse.json({
      ok: true,
      text: result.text,
      orchestration: {
        provider: result.provider,
        model: result.model,
        batchesProcessed: result.batchesProcessed,
        evidenceRecords: result.evidenceRecords,
        evidenceIds: result.evidenceIds,
        elapsedMs: result.elapsedMs,
        rateLimitWaitMs: result.rateLimitWaitMs,
        retries: result.retries,
      },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Atlas model request failed." }, { status: 400 });
  }
}
