import { NextResponse } from "next/server";
import { ATLAS_PROVIDER_CATALOG } from "@/lib/atlas-provider-catalog";

export const runtime = "nodejs";
export const maxDuration = 30;

interface Body { providerId?: string; baseUrl?: string; apiKey?: string; }

function safeEndpoint(providerId: string, supplied: string): URL {
  const provider = ATLAS_PROVIDER_CATALOG.find((entry) => entry.id === providerId);
  if (!provider) throw new Error("Unknown provider.");
  const url = new URL(supplied);
  const template = new URL(provider.baseUrl.replace("{_CF_ACCOUNT_ID}", "account-id"));
  if (url.protocol !== "https:" || url.hostname !== template.hostname || url.username || url.password) {
    throw new Error("The API endpoint does not match the selected provider.");
  }
  if (providerId === "cloudflare" && !/^\/client\/v4\/accounts\/[^/]+\/ai\/v1\/?$/.test(url.pathname)) {
    throw new Error("Enter a valid Cloudflare account-specific AI endpoint.");
  }
  return url;
}

function extractModels(payload: unknown): Array<{ id: string; vision: boolean | null }> {
  const root = payload as Record<string, unknown>;
  const candidates = Array.isArray(root.data) ? root.data : Array.isArray(root.models) ? root.models : Array.isArray(root.result) ? root.result : [];
  return candidates.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const model = item as Record<string, unknown>;
    const id = typeof model.id === "string" ? model.id : typeof model.name === "string" ? model.name.replace(/^models\//, "") : "";
    if (!id) return [];
    const architecture = model.architecture && typeof model.architecture === "object" ? model.architecture as Record<string, unknown> : {};
    const modalities = Array.isArray(architecture.input_modalities) ? architecture.input_modalities : Array.isArray(model.input_modalities) ? model.input_modalities : [];
    const vision = modalities.length ? modalities.some((value) => String(value).toLowerCase().includes("image")) : null;
    return [{ id, vision }];
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Body;
    const providerId = (body.providerId ?? "").trim();
    const apiKey = (body.apiKey ?? "").trim();
    if (!apiKey) return NextResponse.json({ error: "API key is required." }, { status: 400 });
    const endpoint = safeEndpoint(providerId, (body.baseUrl ?? "").trim().replace(/\/+$/, ""));
    const url = endpoint.toString().replace(/\/+$/, "") + "/models";
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });
    if (response.status === 401 || response.status === 403) {
      return NextResponse.json({ status: "auth_error", error: "The provider rejected this API key or it lacks model-list permission." }, { status: 200 });
    }
    if (response.status === 404 || response.status === 405 || response.status === 501) {
      return NextResponse.json({ status: "unsupported", error: "This provider does not expose a compatible model-list endpoint. Existing model presets were left unchanged." }, { status: 200 });
    }
    if (response.status === 429) return NextResponse.json({ status: "rate_limited", error: "The provider rate-limited the catalogue check. Try again later." }, { status: 200 });
    if (!response.ok) return NextResponse.json({ status: "provider_error", error: `Provider model-list request failed (HTTP ${response.status}).` }, { status: 200 });
    const payload = await response.json().catch(() => null);
    if (!payload || typeof payload !== "object") return NextResponse.json({ status: "unsupported", error: "The provider returned an unrecognized model-list response. Existing presets were preserved." }, { status: 200 });
    const discovered = extractModels(payload);
    if (!discovered.length) return NextResponse.json({ status: "unsupported", error: "No model IDs could be read from the provider response. Existing presets were preserved." }, { status: 200 });
    return NextResponse.json({ status: "ok", models: discovered, checkedAt: new Date().toISOString() });
  } catch (error) {
    return NextResponse.json({ status: "network_error", error: error instanceof Error ? error.message : "Model catalogue check failed." }, { status: 200 });
  }
}
