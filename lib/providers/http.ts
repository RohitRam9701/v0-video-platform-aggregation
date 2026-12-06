/** Shared fetch helper: timeout, JSON parsing, readable errors (never includes the URL, which may hold keys). */

interface GetJsonOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  method?: "GET" | "POST";
  body?: string;
  /** Seconds to cache the upstream response (0 = no cache). Default 300. */
  revalidate?: number;
  timeoutMs?: number;
}

export async function getJSON<T>(url: string, opts: GetJsonOptions = {}): Promise<T> {
  const timeout = AbortSignal.timeout(opts.timeoutMs ?? 8000);
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout;
  const revalidate = opts.revalidate ?? 300;

  const res = await fetch(url, {
    signal,
    method: opts.method ?? "GET",
    body: opts.body,
    headers: {
      Accept: "application/json",
      "User-Agent": "OmniVid/1.0 (video aggregator)",
      ...opts.headers,
    },
    ...(revalidate === 0 ? { cache: "no-store" as const } : { next: { revalidate } }),
  });

  if (!res.ok) {
    let detail = "";
    try {
      const j = (await res.json()) as { error?: unknown; message?: unknown };
      const e = j?.error ?? j?.message;
      if (typeof e === "string") detail = e;
      else if (e && typeof e === "object" && "message" in e) detail = String((e as { message: unknown }).message);
    } catch {
      // ignore body parse errors
    }
    throw new Error(`HTTP ${res.status}${detail ? `: ${detail}` : ""}`.slice(0, 200));
  }
  return (await res.json()) as T;
}
