"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ExternalLink, Loader2, PlayCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AtlasVisionModel } from "@/lib/atlas-models";
import type { MediaItem } from "@/lib/aggregator/types";

export function AiResponsePanel({ query, model, imageData, imageContext, requestKey, videoResults, videosLoading, videoSearchError }: {
  query: string;
  model: AtlasVisionModel | null;
  imageData?: string;
  imageContext?: string;
  requestKey: number;
  videoResults: MediaItem[];
  videosLoading: boolean;
  videoSearchError?: string;
}) {
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const lastAnalysisKeyRef = useRef<string | null>(null);

  const candidateVideos = useMemo(() => videoResults.slice(0, 12).map((video, index) => ({
    number: index + 1,
    title: video.title,
    creator: video.creator,
    platform: video.platformId,
    url: video.url,
    description: video.description?.slice(0, 700) ?? "",
    tags: video.tags?.slice(0, 10) ?? [],
    durationSeconds: video.durationSeconds,
    views: video.views,
    publishedAt: video.publishedAt,
    kind: video.kind,
  })), [videoResults]);
  const analysisKey = useMemo(
    () => `${requestKey}:${model?.id ?? "no-model"}:${JSON.stringify(candidateVideos)}`,
    [requestKey, model?.id, candidateVideos],
  );

  useEffect(() => {
    if (!model || !query.trim() || requestKey <= 0 || videosLoading || lastAnalysisKeyRef.current === analysisKey) return;
    lastAnalysisKeyRef.current = analysisKey;
    let cancelled = false;
    setAnswer("");
    setError("");
    setLoading(true);

    const prompt = [
      "You are OmniVid's video research, recommendation, explanation, and cross-checking assistant.",
      "The user's query is a VIDEO SEARCH request. Your primary job is to explain and evaluate the videos returned by Browse, not to give a standalone encyclopedia answer about the keyword.",
      "Start by explaining the search term briefly and only to the extent needed to understand the videos. Then make the returned videos the centre of the response.",
      "Recommend the 3 to 5 most relevant videos from the supplied candidate list. Use each selected video's exact title, creator, and platform. Explain why each is useful and what its title, synopsis, and tags indicate it covers.",
      "Explain what the returned videos appear to teach or demonstrate, how their coverage relates to the search term, and where their approaches or perspectives differ. Suggest a sensible viewing order when the metadata supports one.",
      "Cross-check consistency only across the supplied video metadata. Distinguish explicit description/tag information from reasonable inference. Never claim that metadata proves a video's factual claims.",
      "CRITICAL: You have not watched these videos. Do not claim to know scenes, spoken explanations, demonstrations, conclusions, or timestamps unless that information is explicitly present in the supplied metadata or visual attachment. Do not invent video titles, creators, platforms, facts, or URLs. Recommend only candidate videos supplied below. When metadata is insufficient, say exactly what cannot be determined.",
      "If no videos were returned, say so plainly. You may still define the term briefly, but do not fabricate recommendations or pretend there are videos.",
      "Use these headings: Search term explained; Recommended videos; What the videos cover; How the coverage compares; Suggested viewing order; Verification notes.",
      "",
      "USER SEARCH QUERY:",
      query.trim(),
      "",
      "BROWSE VIDEO RESULTS (authoritative candidates; URLs must be copied exactly if referenced):",
      JSON.stringify(candidateVideos, null, 2),
      "",
      "VISUAL ATTACHMENT CONTEXT:",
      imageContext ?? "No visual attachment context was supplied.",
      "",
      "Explain the query through the returned videos. Keep the response specific, useful, and transparent about metadata limitations.",
    ].join("\n");

    void fetch("/api/atlas-model", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseUrl: model.baseUrl,
        model: model.model,
        apiKey: model.apiKey,
        prompt,
        imageData,
        direct: true,
        limits: {
          contextWindow: model.contextWindow,
          maxOutputTokens: model.maxOutputTokens,
          maxInputTokensPerMinute: model.maxInputTokensPerMinute,
          requestsPerMinute: model.requestsPerMinute,
        },
      }),
    }).then(async response => {
      const body = await response.text();
      let data: { text?: string; error?: string } = {};
      try {
        data = body ? JSON.parse(body) as typeof data : {};
      } catch {
        throw new Error(`AI request returned a non-JSON response (HTTP ${response.status}).`);
      }
      if (!response.ok) throw new Error(data.error || `AI request failed (HTTP ${response.status}).`);
      if (!data.text?.trim()) throw new Error("The selected model returned an empty response.");
      if (!cancelled) setAnswer(data.text);
    }).catch(cause => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : "The AI request failed.");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => { cancelled = true; };
  }, [query, model, imageData, imageContext, requestKey, videosLoading, candidateVideos, analysisKey]);

  return (
    <aside className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/80 bg-card/80 p-3 shadow-sm" aria-label="AI video research and explanation">
      <div className="flex min-w-0 items-start gap-2 border-b border-border/70 pb-2">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
        <div className="min-w-0">
          <h2 className="text-xs font-semibold">Research &amp; cross-verification</h2>
          <p className="mt-0.5 break-words text-[10px] leading-relaxed text-muted-foreground">
            {model ? `${model.provider} · ${model.model}` : "Select a vision-capable model"}{query ? ` · ${query}` : ""}
          </p>
        </div>
      </div>

      {videoResults.length > 0 ? (
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-semibold">Video recommendations <span className="font-normal text-muted-foreground">({videoResults.length} Browse matches)</span></h3>
          <div className="space-y-1.5">
            {videoResults.slice(0, 5).map((video, index) => (
              <a key={video.id} href={video.url} target="_blank" rel="noreferrer" className="group flex min-w-0 items-start gap-2 rounded-lg border border-border/70 bg-background/60 p-2 transition-colors hover:border-primary/40 hover:bg-accent/50">
                <PlayCircle className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block line-clamp-2 text-[11px] font-medium leading-snug group-hover:text-primary">{index + 1}. {video.title}</span>
                  <span className="mt-0.5 block truncate text-[9px] text-muted-foreground">{video.creator} · {video.platformId}</span>
                  {video.description && <span className="mt-1 block line-clamp-2 text-[9px] leading-relaxed text-muted-foreground">{video.description}</span>}
                </span>
                <ExternalLink className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
              </a>
            ))}
          </div>
        </section>
      ) : videosLoading ? (
        <div className="rounded-lg bg-muted/30 px-3 py-3 text-[10px] text-muted-foreground">
          <Loader2 className="mr-1.5 inline size-3 animate-spin" />Finding videos before generating the explanation…
        </div>
      ) : (
        <div className="rounded-lg bg-muted/30 px-3 py-3 text-[10px] text-muted-foreground">
          No video candidates are currently available for this search. The explanation will state that limitation rather than invent recommendations.
        </div>
      )}

      {videoSearchError && <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-[10px] text-destructive">Browse video search reported: {videoSearchError}</p>}

      <section className="min-w-0 space-y-2">
        <h3 className="text-[11px] font-semibold">What these videos mean</h3>
        {!requestKey ? (
          <p className="rounded-lg bg-muted/30 px-3 py-3 text-[10px] leading-relaxed text-muted-foreground">Submit a search with the selected AI model to get a video-focused explanation and recommendations here.</p>
        ) : videosLoading ? (
          <div className="flex items-center gap-2 rounded-lg bg-muted/30 px-3 py-3 text-[10px] text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />Waiting for Browse video results so the model can explain the actual videos…</div>
        ) : loading ? (
          <div className="flex items-center gap-2 rounded-lg bg-muted/30 px-3 py-3 text-[10px] text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />Analysing the returned video titles and descriptions…</div>
        ) : error ? (
          <p role="alert" className="rounded-lg border border-destructive/30 p-2 text-[10px] text-destructive">{error}</p>
        ) : answer ? (
          <div className="whitespace-pre-wrap break-words text-[11px] leading-relaxed text-foreground/90">{answer}</div>
        ) : (
          <p className="text-[10px] text-muted-foreground">The video explanation will appear here.</p>
        )}
      </section>

      <div className="border-t border-border/70 pt-2">
        <Button variant="outline" size="sm" className="w-full justify-start gap-2 text-[11px]" onClick={() => window.dispatchEvent(new CustomEvent("omnvid:open-atlas-research", { detail: { query } }))}>
          <BookOpen className="size-3.5" />Research with Atlas
        </Button>
        <p className="mt-1.5 text-[9px] leading-relaxed text-muted-foreground">Atlas keeps its independent multi-provider research workflow and starts only when requested.</p>
      </div>
    </aside>
  );
}
