"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CirclePlus, ImagePlus, Play, Send, Type, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useOmnvid } from "@/hooks/use-omnvid-state";

type StatusAudience = "followers" | "subscribers" | "community";
type StatusEntry = {
  id: string;
  profileId: string;
  channelName: string;
  audience: StatusAudience;
  channelId?: string;
  kind: "text" | "image" | "video";
  text: string;
  mediaUrl?: string;
  mediaName?: string;
  createdAt: number;
  expiresAt: number;
};

const STORAGE_KEY = "omnivid:statuses:v1";
const MAX_MEDIA_BYTES = 3 * 1024 * 1024;
const STATUS_LIFETIME = 24 * 60 * 60 * 1000;

function readStatuses(): StatusEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const active = parsed.filter((entry: StatusEntry) => entry.expiresAt > now);
    if (active.length !== parsed.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(active));
    return active;
  } catch {
    return [];
  }
}

export function StatusStrip({ audience, channelId, channelName }: { audience: StatusAudience; channelId?: string; channelName?: string }) {
  const { activeProfile } = useOmnvid();
  const [statuses, setStatuses] = useState<StatusEntry[]>([]);
  const [open, setOpen] = useState(false);
  const [viewer, setViewer] = useState<StatusEntry | null>(null);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () => setStatuses(readStatuses().filter((entry) => entry.audience === audience && (audience !== "community" || entry.channelId === channelId)));
  useEffect(() => {
    refresh();
    const onStorage = () => refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener("omnivid:statuses-changed", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("omnivid:statuses-changed", onStorage);
    };
  }, [audience, activeProfile.id, channelId]);

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const ownStatuses = useMemo(() => statuses.filter((entry) => entry.profileId === activeProfile.id), [statuses, activeProfile.id]);
  const label = audience === "followers" ? "Following status" : audience === "subscribers" ? "Subscriber status" : `${channelName ?? "Community channel"} status`;
  const audienceLabel = audience === "followers" ? "Followers" : audience === "subscribers" ? "Subscribers" : "Community channel audience";

  const publish = async () => {
    if (!text.trim() && !file) { setError("Add text, a photo, or a video first."); return; }
    if (file && file.size > MAX_MEDIA_BYTES) { setError("For this first version, status media must be 3 MB or smaller."); return; }
    setPublishing(true);
    setError("");
    try {
      let mediaUrl: string | undefined;
      if (file) {
        mediaUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read file."));
          reader.onerror = () => reject(new Error("Could not read file."));
          reader.readAsDataURL(file);
        });
      }
      const entry: StatusEntry = {
        id: crypto.randomUUID(),
        profileId: activeProfile.id,
        channelName: channelName ?? activeProfile.name,
        audience,
        channelId,
        kind: file ? (file.type.startsWith("video/") ? "video" : "image") : "text",
        text: text.trim(),
        mediaUrl,
        mediaName: file?.name,
        createdAt: Date.now(),
        expiresAt: Date.now() + STATUS_LIFETIME,
      };
      const next = [...readStatuses(), entry];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("omnivid:statuses-changed"));
      setText("");
      setFile(null);
      setOpen(false);
      refresh();
    } catch {
      setError("Could not save this status. Browser storage may be full.");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <section aria-label={label} className="flex flex-col gap-2 rounded-xl border border-border/70 bg-card/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">{label}</h3>
          <p className="text-[11px] text-muted-foreground">Visible to {audienceLabel.toLowerCase()} · expires after 24 hours</p>
        </div>
        <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) { setError(""); setFile(null); setText(""); } }}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline"><CirclePlus className="mr-1.5 size-4" /> Add status</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create {audience === "followers" ? "follower" : audience === "subscribers" ? "subscriber" : "Community channel"} status</DialogTitle></DialogHeader>
            <div className="flex flex-col gap-3">
              <div className="rounded-lg bg-muted/50 p-2 text-xs text-muted-foreground">Audience: <strong>{audienceLabel}</strong>. This status expires in 24 hours.</div>
              <label htmlFor={`status-text-${audience}`} className="text-xs font-medium">Text update</label>
              <Textarea id={`status-text-${audience}`} value={text} onChange={(event) => setText(event.target.value)} placeholder="Write a status update..." rows={3} maxLength={500} />
              <p className="text-[11px] text-muted-foreground">Text-only updates are supported; adding media is optional.</p>
              <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError(""); }} />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => fileRef.current?.click()}><ImagePlus className="mr-1.5 size-4" /> Add photo or video</Button>
                {file && <Button type="button" size="sm" variant="ghost" onClick={() => setFile(null)}><X className="mr-1 size-4" />{file.name}</Button>}
              </div>
              {preview && (file?.type.startsWith("video/") ? <video src={preview} controls className="max-h-64 w-full rounded-lg bg-black" /> : <img src={preview} alt="Status preview" className="max-h-64 w-full rounded-lg object-contain" />)}
              {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
              <div className="flex justify-end"><Button onClick={publish} disabled={publishing}>{publishing ? "Publishing..." : "Publish status"} <Send className="ml-1.5 size-4" /></Button></div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="flex items-start gap-3 overflow-x-auto pb-1">
        <button type="button" onClick={() => setOpen(true)} className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-center">
          <span className="flex size-14 items-center justify-center rounded-full border-2 border-dashed border-primary/60 bg-primary/5"><CirclePlus className="size-6 text-primary" /></span>
          <span className="max-w-16 truncate text-[11px]">Your status</span>
        </button>
        {ownStatuses.map((entry) => (
          <button key={entry.id} type="button" onClick={() => setViewer(entry)} className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-center">
            <span className="flex size-14 items-center justify-center overflow-hidden rounded-full border-2 border-primary p-0.5">
              {entry.mediaUrl && entry.kind === "image" ? <img src={entry.mediaUrl} alt="" className="size-full rounded-full object-cover" /> : entry.kind === "video" ? <Play className="size-5" /> : <Type className="size-5" />}
            </span>
            <span className="max-w-16 truncate text-[11px]">{entry.channelName}</span>
          </button>
        ))}
        {ownStatuses.length === 0 && <p className="self-center text-xs text-muted-foreground">No {audienceLabel.toLowerCase()} statuses yet. Share an update with your audience.</p>}
      </div>
      <Dialog open={!!viewer} onOpenChange={(next) => !next && setViewer(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{viewer?.channelName} · Status</DialogTitle></DialogHeader>
          {viewer?.mediaUrl && viewer.kind === "image" && <img src={viewer.mediaUrl} alt="" className="max-h-[65vh] w-full rounded-lg object-contain" />}
          {viewer?.mediaUrl && viewer.kind === "video" && <video src={viewer.mediaUrl} controls autoPlay className="max-h-[65vh] w-full rounded-lg bg-black" />}
          {viewer?.text && <p className="whitespace-pre-wrap text-sm">{viewer.text}</p>}
          <p className="text-xs text-muted-foreground">Audience: {viewer?.audience === "followers" ? "Followers" : viewer?.audience === "subscribers" ? "Subscribers" : "Community channel"}</p>
        </DialogContent>
      </Dialog>
    </section>
  );
}
