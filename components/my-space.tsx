"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowDown, ArrowUp, Eye, EyeOff, FolderPlus, Link2, Pencil, Plus, Trash2, Play } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/client-api";
import { useProfile } from "@/components/profile-provider";
import { usePlayer } from "@/components/player-provider";
import type { Video } from "@/lib/providers/types";

interface Section { id: string; name: string; hidden: boolean; position: number }
interface Item { item: { id: string; sectionId: string | null }; video: { id: string; provider: string; title: string; channel: string | null; thumbnail: string | null; embedUrl: string | null; canonicalUrl: string } }

const PROVIDER_PLATFORM: Record<string, string> = { youtube: "youtube", dailymotion: "dailymotion", vimeo: "vimeo", twitch: "twitch", "internet-archive": "internet-archive", rutube: "rutube", niconico: "niconico" };
const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm";

function toVideo(i: Item): Video {
  const v = i.video;
  return { id: v.id, title: v.title, channel: v.channel ?? new URL(v.canonicalUrl).hostname, platformId: PROVIDER_PLATFORM[v.provider] ?? "youtube", views: "", duration: "", likes: "", timeAgo: "", thumbnail: v.thumbnail ?? undefined, videoUrl: v.canonicalUrl, embedUrl: v.embedUrl ?? undefined };
}

export function MySpace() {
  const { me, workspace } = useProfile();
  const { play } = usePlayer();
  const [sections, setSections] = useState<Section[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [targetSection, setTargetSection] = useState("");
  const [busy, setBusy] = useState(false);
  const [newSection, setNewSection] = useState("");

  const profile = me?.activeProfile;
  const canAdd = profile?.kind !== "child";

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [s, l] = await Promise.all([
        apiFetch<{ sections: Section[] }>(`/api/sections?workspace=${workspace.id}`),
        apiFetch<{ items: Item[] }>(`/api/library?workspace=${workspace.id}`),
      ]);
      setSections(s.sections); setItems(l.items);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not load your space"); }
    finally { setLoading(false); }
  }, [profile, workspace.id]);

  useEffect(() => { void load(); }, [load]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); await load(); }
    catch (e) { toast.error(e instanceof ApiError ? e.message : "Something went wrong"); }
    finally { setBusy(false); }
  };

  if (!me || me.mode !== "account") {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <h2 className="text-lg font-semibold">My Space needs an account</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {me?.mode === "guest"
            ? "Accounts are not configured on this deployment yet (Clerk and a database are required). The aggregated feeds keep working without them."
            : "Sign in to create profiles, custom sections and save video links per workspace."}
        </p>
        {me?.mode === "signed_out" && <Button asChild className="mt-4"><Link href="/sign-in">Sign in</Link></Button>}
      </div>
    );
  }
  if (!profile) return null;

  const move = (idx: number, dir: -1 | 1) => {
    const order = sections.map((s) => s.id);
    const j = idx + dir;
    if (j < 0 || j >= order.length) return;
    [order[idx], order[j]] = [order[j], order[idx]];
    void act(() => apiFetch("/api/sections/reorder", "POST", { workspaceId: workspace.id, order }));
  };

  const groups: { id: string | null; name: string; hidden: boolean; idx: number }[] = [
    ...sections.map((s, idx) => ({ id: s.id as string | null, name: s.name, hidden: s.hidden, idx })),
    { id: null, name: "Unsorted", hidden: false, idx: -1 },
  ];

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{workspace.name} · My Space</h2>
          <p className="text-xs text-muted-foreground">Your sections and saved videos in this workspace, private to {profile.name}.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" disabled={!canAdd} title={canAdd ? undefined : "Child profiles cannot add custom videos"} onClick={() => setAddOpen(true)}><Link2 className="size-4" />Add video URL</Button>
        </div>
      </div>

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!newSection.trim()) return; void act(async () => { await apiFetch("/api/sections", "POST", { workspaceId: workspace.id, name: newSection }); setNewSection(""); }, "Section created"); }}>
        <Input placeholder="New section name (e.g. Physics, Watch later)" value={newSection} maxLength={50} onChange={(e) => setNewSection(e.target.value)} />
        <Button type="submit" disabled={busy || !newSection.trim()} className="gap-1.5"><FolderPlus className="size-4" />Create</Button>
      </form>

      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {groups.map((g) => {
        const list = items.filter((i) => i.item.sectionId === g.id);
        if (g.id === null && list.length === 0) return null;
        return (
          <section key={g.id ?? "none"} className={g.hidden ? "opacity-60" : ""}>
            <div className="mb-2 flex items-center gap-2">
              <h3 className="font-medium">{g.name}</h3>
              <Badge variant="outline" className="text-[10px]">{list.length}</Badge>
              {g.id && (
                <div className="ml-auto flex items-center gap-0.5">
                  <Button variant="ghost" size="icon-sm" aria-label="Move up" disabled={busy || g.idx === 0} onClick={() => move(g.idx, -1)}><ArrowUp className="size-4" /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Move down" disabled={busy || g.idx === sections.length - 1} onClick={() => move(g.idx, 1)}><ArrowDown className="size-4" /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Rename section" disabled={busy} onClick={() => { const n = window.prompt("Rename section", g.name); if (n && n.trim()) void act(() => apiFetch(`/api/sections/${g.id}`, "PATCH", { name: n })); }}><Pencil className="size-4" /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={g.hidden ? "Show section" : "Hide section"} disabled={busy} onClick={() => void act(() => apiFetch(`/api/sections/${g.id}`, "PATCH", { hidden: !g.hidden }))}>{g.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Delete section" disabled={busy} onClick={() => { if (window.confirm(`Delete section "${g.name}"? Its videos move to Unsorted.`)) void act(() => apiFetch(`/api/sections/${g.id}`, "DELETE"), "Section deleted"); }}><Trash2 className="size-4 text-destructive" /></Button>
                </div>
              )}
            </div>
            {g.hidden ? <p className="text-xs text-muted-foreground">Hidden section.</p> : list.length === 0 ? <p className="text-xs text-muted-foreground">No videos yet.</p> : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {list.map((i) => (
                  <li key={i.item.id} className="overflow-hidden rounded-xl border border-border bg-card">
                    <button className="group relative block aspect-video w-full bg-muted" onClick={() => play(toVideo(i))} aria-label={`Play ${i.video.title}`}>
                      {i.video.thumbnail && /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.video.thumbnail} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" referrerPolicy="no-referrer" />}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100"><Play className="size-8 fill-white text-white" /></span>
                    </button>
                    <div className="space-y-1.5 p-2.5">
                      <p className="line-clamp-2 text-sm font-medium">{i.video.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{i.video.channel ?? i.video.provider}{!i.video.embedUrl && " · opens on original site"}</p>
                      <div className="flex items-center gap-1.5">
                        <select className={`${sel} h-7 flex-1 text-xs`} aria-label="Move to section" value={i.item.sectionId ?? ""} disabled={busy}
                          onChange={(e) => void act(() => apiFetch(`/api/library/${i.item.id}`, "PATCH", { sectionId: e.target.value || null }))}>
                          <option value="">Unsorted</option>
                          {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                        <Button variant="ghost" size="icon-sm" aria-label="Remove video" disabled={busy} onClick={() => void act(() => apiFetch(`/api/library/${i.item.id}`, "DELETE"), "Removed")}><Trash2 className="size-4 text-destructive" /></Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a video by URL</DialogTitle>
            <DialogDescription>YouTube, Dailymotion, Vimeo, Twitch, Internet Archive, Rutube and Niconico links play inside OmniVid. Other https links are saved as links that open on the original site.</DialogDescription>
          </DialogHeader>
          <Input autoFocus placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
          <select className={sel} value={targetSection} onChange={(e) => setTargetSection(e.target.value)} aria-label="Section">
            <option value="">Unsorted</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button disabled={busy || !url.trim()} className="gap-1.5" onClick={() => void act(async () => { await apiFetch("/api/library", "POST", { workspaceId: workspace.id, url, sectionId: targetSection || null }); setUrl(""); setAddOpen(false); }, "Video added")}><Plus className="size-4" />Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
