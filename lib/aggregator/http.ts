export const USER_AGENT = "Mozilla/5.0 (compatible; OmniVidAggregator/1.0)";
export const REQUEST_TIMEOUT_MS = 8_000;

export class ProviderError extends Error {}

export type QueryParams = Record<string, string | readonly string[] | undefined>;

export function buildUrl(base: string, params: QueryParams): string {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    const values: readonly string[] = typeof value === "string" ? [value] : value;
    for (const item of values) url.searchParams.append(key, item);
  }
  return url.toString();
}

export interface RequestOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  revalidate?: number;
}

export async function requestJson<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", headers, body, revalidate = 900 } = options;
  const response = await fetch(url, {
    method,
    body,
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    next: { revalidate },
  });
  if (!response.ok) throw new ProviderError(await describeFailure(response));
  return (await response.json()) as T;
}

/** Fetches an HTML page as text (for sites with no JSON API that we scrape). */
export async function requestText(url: string, options: RequestOptions = {}): Promise<string> {
  const { headers, revalidate = 900 } = options;
  const response = await fetch(url, {
    headers: {
      Accept: "text/html,application/xhtml+xml",
      "User-Agent": USER_AGENT,
      ...headers,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    next: { revalidate },
  });
  if (!response.ok) throw new ProviderError(`HTTP ${response.status}`);
  return response.text();
}

async function describeFailure(response: Response): Promise<string> {
  const text = await response.text().catch(() => "");
  try {
    const parsed = JSON.parse(text) as {
      error?: { message?: string } | string;
      message?: string;
      invalid_parameters?: Array<{ field?: string; error?: string }>;
      error_code?: number;
      developer_message?: string;
    };
    // Extract the top-level error message
    const errorMsg =
      typeof parsed.error === "string"
        ? parsed.error
        : (parsed.error?.message ?? parsed.message);
    // If Vimeo provides invalid_parameters, include the specific field errors
    if (parsed.invalid_parameters?.length) {
      const fieldDetails = parsed.invalid_parameters
        .map((p) => `${p.field}: ${p.error ?? p.field}`)
        .join("; ");
      const base = errorMsg ?? `Error ${parsed.error_code ?? response.status}`;
      return `HTTP ${response.status}: ${base} — ${fieldDetails}`;
    }
    if (errorMsg) return `HTTP ${response.status}: ${errorMsg}`;
  } catch {
    // Non-JSON error bodies fall through to the status-only message.
  }
  return `HTTP ${response.status}`;
}
