import { NextResponse } from "next/server";
import { runWithEnv, getEnv } from "@/lib/aggregator/env-override";
import { requestJson, ProviderError } from "@/lib/aggregator/http";

const ENV_NAME_PATTERN = /^[A-Z][A-Z0-9_]{0,59}$/;

interface TestBody {
  providerId?: string;
  keys?: Record<string, string>;
}

function sanitizeKeys(keys: Record<string, string> | undefined) {
  if (!keys) return undefined;
  const overrides: Record<string, string> = {};
  for (const [envName, value] of Object.entries(keys)) {
    if (ENV_NAME_PATTERN.test(envName) && value) {
      overrides[envName] = String(value);
    }
  }
  return overrides;
}

/**
 * POST /api/test-connection
 * Tests whether a provider's API key works by making a minimal call.
 * Currently supports Vimeo (calls GET /me to verify the token).
 *
 * Returns:
 *   { ok: true, message: "Token valid" } on success
 *   { ok: false, message: "HTTP 401: ..." } on failure
 */
export async function POST(request: Request) {
  let body: TestBody = {};
  if (request.body) {
    body = (await request.json()) as TestBody;
  }
  const providerId = body.providerId ?? "vimeo";
  const envOverrides = sanitizeKeys(body.keys);

  if (providerId === "vimeo") {
    // Read the token inside the env-override context so profile keys work.
    const token = runWithEnv(envOverrides ?? {}, () =>
      getEnv("VIMEO_ACCESS_TOKEN") ?? "",
    );

    if (!token) {
      return NextResponse.json(
        { ok: false, message: "VIMEO_ACCESS_TOKEN is not set" },
        { status: 400 },
      );
    }

    try {
      const me = await requestJson<{ name?: string; id?: number }>(
        "https://api.vimeo.com/me",
        {
          headers: {
            Accept: "application/vnd.vimeo.*+json;version=3.4",
            Authorization: `Bearer ${token}`,
          },
          revalidate: 0,
        },
      );
      return NextResponse.json({
        ok: true,
        message: `Token valid — connected as ${me.name ?? "Vimeo user"} (ID: ${me.id ?? "unknown"})`,
      });
    } catch (error) {
      const message =
        error instanceof ProviderError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Unknown error";
      return NextResponse.json({ ok: false, message });
    }
  }

  return NextResponse.json(
    { ok: false, message: `Testing for ${providerId} is not yet supported.` },
    { status: 400 },
  );
}
