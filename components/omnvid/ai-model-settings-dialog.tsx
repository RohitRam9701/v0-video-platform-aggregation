"use client";

import { useEffect, useState } from "react";
import { Eye, KeyRound, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { deleteAtlasVisionModel, listAtlasVisionModels, saveAtlasVisionModel, type AtlasVisionModel } from "@/lib/atlas-models";

async function readJson<T>(response: Response): Promise<T> {
  const body = await response.text();
  let data: any = {};
  try { data = body ? JSON.parse(body) : {}; } catch { throw new Error(`Model test returned a non-JSON response (HTTP ${response.status}).`); }
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : `Model test failed (HTTP ${response.status}).`);
  return data as T;
}

export function AiModelSettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { activeProfile } = useOmnvid();
  const [models, setModels] = useState<AtlasVisionModel[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [provider, setProvider] = useState("");
  const [modelId, setModelId] = useState("");
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1");
  const [apiKey, setApiKey] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [contextWindow, setContextWindow] = useState("");
  const [maxOutputTokens, setMaxOutputTokens] = useState("");
  const [maxInputTokensPerMinute, setMaxInputTokensPerMinute] = useState("");
  const [requestsPerMinute, setRequestsPerMinute] = useState("");
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState("");

  const refresh = () => setModels(listAtlasVisionModels(activeProfile.id));
  useEffect(() => { refresh(); }, [activeProfile.id, open]);
  useEffect(() => {
    const handler = () => refresh();
    window.addEventListener("omnvid:ai-models-updated", handler);
    return () => window.removeEventListener("omnvid:ai-models-updated", handler);
  }, [activeProfile.id]);

  const addModel = async () => {
    setTesting(true); setMessage("");
    try {
      await readJson<{ ok?: boolean }>(await fetch("/api/atlas-model", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, model: modelId, apiKey, test: true }),
      }));
      const entry: AtlasVisionModel = {
        id: editingId ?? crypto.randomUUID(), provider: provider.trim(), model: modelId.trim(), baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(), visionCapable: true,
        contextWindow: Number(contextWindow) || undefined,
        maxOutputTokens: Number(maxOutputTokens) || undefined,
        maxInputTokensPerMinute: Number(maxInputTokensPerMinute) || undefined,
        requestsPerMinute: Number(requestsPerMinute) || undefined,
      };
      saveAtlasVisionModel(activeProfile.id, entry);
      refresh();
      window.dispatchEvent(new Event("omnvid:ai-models-updated"));
      setEditingId(null);
      setProvider(""); setModelId(""); setApiKey(""); setConfirmed(false);
      setContextWindow(""); setMaxOutputTokens(""); setMaxInputTokensPerMinute(""); setRequestsPerMinute("");
      setMessage("Vision test passed. Model saved.");
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Vision model test failed.");
    } finally { setTesting(false); }
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="w-[min(94vw,720px)] max-h-[88dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2"><KeyRound className="size-4" />Manage AI Model API Keys</DialogTitle>
        <DialogDescription>Connect vision-capable models through an OpenAI-compatible Chat Completions API. Credentials are stored in this browser for the active profile and sent only when you use the model.</DialogDescription>
      </DialogHeader>
      <section className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Configured models</h3><Badge variant="outline">{models.length} saved</Badge></div>
        {models.length ? <div className="space-y-1.5">{models.map(entry => <div key={entry.id} className="flex min-w-0 items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs">
          <Eye className="size-4 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate">{entry.provider} · {entry.model}</span><Badge variant="secondary">Vision verified</Badge>
          <Button variant="ghost" size="icon" className="size-7" onClick={() => { setEditingId(entry.id); setProvider(entry.provider); setModelId(entry.model); setBaseUrl(entry.baseUrl); setApiKey(entry.apiKey); setConfirmed(true); setContextWindow(String(entry.contextWindow ?? "")); setMaxOutputTokens(String(entry.maxOutputTokens ?? "")); setMaxInputTokensPerMinute(String(entry.maxInputTokensPerMinute ?? "")); setRequestsPerMinute(String(entry.requestsPerMinute ?? "")); setMessage("Editing saved model. Test it again before saving."); }} aria-label={`Edit ${entry.model}`}><Pencil className="size-3.5" /></Button>
          <Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={() => { deleteAtlasVisionModel(activeProfile.id, entry.id); if (editingId === entry.id) { setEditingId(null); setProvider(""); setModelId(""); setApiKey(""); setConfirmed(false); } refresh(); window.dispatchEvent(new Event("omnvid:ai-models-updated")); }} aria-label={`Remove ${entry.model}`}><Trash2 className="size-3.5" /></Button>
        </div>)}</div> : <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">No AI models configured yet.</p>}
      </section>
      <section className="space-y-3 border-t border-border pt-4">
        <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{editingId ? "Edit AI model" : "Add an AI model"}</h3><Badge variant="outline">OpenAI-compatible</Badge></div>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={provider} onChange={e => setProvider(e.target.value)} placeholder="Provider name (e.g. Groq)" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
          <input value={modelId} onChange={e => setModelId(e.target.value)} placeholder="Exact model ID" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
          <input value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="API base URL" className="h-9 rounded-md border border-input bg-background px-3 text-sm sm:col-span-2" />
          <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="API key" autoComplete="off" className="h-9 rounded-md border border-input bg-background px-3 text-sm sm:col-span-2" />
          <input type="number" min="2048" value={contextWindow} onChange={e => setContextWindow(e.target.value)} placeholder="Context window (optional)" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
          <input type="number" min="256" value={maxOutputTokens} onChange={e => setMaxOutputTokens(e.target.value)} placeholder="Max output tokens (optional)" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
          <input type="number" min="1" value={maxInputTokensPerMinute} onChange={e => setMaxInputTokensPerMinute(e.target.value)} placeholder="Input tokens/min (optional)" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
          <input type="number" min="1" value={requestsPerMinute} onChange={e => setRequestsPerMinute(e.target.value)} placeholder="Requests/min (optional)" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
        </div>
        <p className="text-[11px] text-muted-foreground">Only add models that support image/vision input. The test sends a small test image before saving. Leave rate limits blank when unknown.</p>
        <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-0.5 size-4" /><span>I confirm that this exact model supports image/vision inputs.</span></label>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={testing || !provider.trim() || !modelId.trim() || !baseUrl.trim() || !apiKey.trim() || !confirmed} onClick={() => void addModel()}>{testing ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : editingId ? <Pencil className="mr-1.5 size-3.5" /> : <Plus className="mr-1.5 size-3.5" />}{editingId ? "Test & save changes" : "Test & add model"}</Button>
          {editingId && <Button size="sm" variant="ghost" disabled={testing} onClick={() => { setEditingId(null); setProvider(""); setModelId(""); setBaseUrl("https://api.openai.com/v1"); setApiKey(""); setConfirmed(false); setContextWindow(""); setMaxOutputTokens(""); setMaxInputTokensPerMinute(""); setRequestsPerMinute(""); setMessage(""); }}><X className="mr-1 size-3.5" />Cancel edit</Button>}
          {message && <span role="status" className="text-xs text-muted-foreground">{message}</span>}
        </div>
      </section>
    </DialogContent>
  </Dialog>;
}
