"use client";

import { useEffect, useState } from "react";
import { BookOpen, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { AtlasVisionModel } from "@/lib/atlas-models";

export function AiResponsePanel({ open, onOpenChange, query, model, imageData, imageContext, requestKey }: {
  open: boolean; onOpenChange: (open: boolean) => void; query: string; model: AtlasVisionModel | null; imageData?: string; imageContext?: string; requestKey: number;
}) {
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !model || !query.trim()) return;
    let cancelled = false;
    setAnswer(""); setError(""); setLoading(true);
    const prompt = [
      "Answer the user's request directly and accurately. Distinguish established facts from uncertainty. If current information is needed, explain that this model does not have live web retrieval through this interface.",
      query.trim(),\n      imageContext ?? "",
    ].join("\n\n");
    void fetch("/api/atlas-model", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseUrl: model.baseUrl, model: model.model, apiKey: model.apiKey, prompt, imageData, direct: true,
        limits: { contextWindow: model.contextWindow, maxOutputTokens: model.maxOutputTokens, maxInputTokensPerMinute: model.maxInputTokensPerMinute, requestsPerMinute: model.requestsPerMinute },
      }),
    }).then(async response => {
      const body = await response.text();
      let data: { text?: string; error?: string } = {};
      try { data = body ? JSON.parse(body) as typeof data : {}; } catch { throw new Error(`AI request returned a non-JSON response (HTTP ${response.status}).`); }
      if (!response.ok) throw new Error(data.error || `AI request failed (HTTP ${response.status}).`);
      if (!data.text?.trim()) throw new Error("The selected model returned an empty response.");
      if (!cancelled) setAnswer(data.text);
    }).catch(cause => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : "The AI request failed.");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, query, model?.id, imageData, imageContext, requestKey]);

  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="right" className="flex w-[min(94vw,560px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[560px]">
      <SheetHeader className="border-b border-border px-4 py-4 pr-12">
        <SheetTitle className="flex items-center gap-2 text-sm"><Sparkles className="size-4 text-primary" />AI response</SheetTitle>
        <SheetDescription className="text-xs">{model ? `${model.provider} · ${model.model}` : "No model selected"} · ${query}</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {loading ? <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Waiting for the selected model…</div>
          : error ? <p role="alert" className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>
          : <div className="whitespace-pre-wrap text-sm leading-7">{answer}</div>}
      </div>
      <div className="border-t border-border p-3">
        <Button variant="outline" className="w-full justify-start gap-2" onClick={() => { onOpenChange(false); window.dispatchEvent(new CustomEvent("omnvid:open-atlas-research", { detail: { query } })); }}>
          <BookOpen className="size-4" />Research with Atlas
        </Button>
        <p className="mt-2 text-[10px] text-muted-foreground">Atlas runs its independent multi-provider research workflow only when you request it.</p>
      </div>
    </SheetContent>
  </Sheet>;
}
