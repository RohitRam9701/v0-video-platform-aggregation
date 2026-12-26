type Source = { id?: string; platformId?: string; name: string; state: string; count: number; durationMs?: number; message?: string };

function List({ sources }: { sources: Source[] }) {
  return <ul className="mt-2 flex flex-wrap gap-1.5">{sources.map((source, index) => <li key={source.platformId ?? source.id ?? index} className="rounded-md border border-border px-2 py-1 text-xs"><span className="font-medium">{source.name}</span>: {source.state} ({source.count}){source.message ? <span className="text-muted-foreground"> · {source.message}</span> : null}</li>)}</ul>;
}

/** Folded by default. Sources without results sit one level deeper. */
export function SourceStatus({ sources, durationMs }: { sources: Source[]; durationMs?: number }) {
  const found = sources.filter(source => source.count > 0);
  const none = sources.filter(source => !(source.count > 0));
  return <details className="rounded-xl border border-border p-3">
    <summary className="cursor-pointer text-sm">{found.length} of {sources.length} sources returned results{durationMs != null ? ` · ${(durationMs / 1000).toFixed(1)}s` : ""}</summary>
    <List sources={found} />
    {none.length > 0 && <details className="mt-3"><summary className="cursor-pointer text-xs text-muted-foreground">{none.length} sources without results (empty, blocked, failed or not set up)</summary><List sources={none} /></details>}
  </details>;
}
