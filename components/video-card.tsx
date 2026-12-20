"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Bookmark,
  Check,
  Clock,
  Globe,
  Heart,
  ListVideo,
  PencilLine,
  Plus,
  Radio,
  Save,
  Search,
  Tag,
  Share2,
  Ban,
  Flag,
  MessageCircle,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  Heading2,
  Link2,
  ThumbsUp,
  Reply,
  Pencil,
  Trash2,
  Send,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { MediaItem } from "@/lib/aggregator/types";
import { canEmbed, formatAgo, formatCount, formatDuration, isDirectVideo, resolvePlatformBadge } from "@/lib/media";
import { readableColor } from "@/lib/platforms";
import { cn } from "@/lib/utils";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  addToCollection,
  addToPlaylist,
  createCollection,
  createNote,
  createPlaylist,
  isFollowedChannel,
  isLiked,
  isSaved,
  listCollections,
  listPlaylists,
  listNotes,
  updateNote,
  toggleFollowChannel,
  toggleLike,
  toggleSave,
} from "@/lib/library";
import { getActiveMode } from "@/lib/adult-mode";
import { blockChannel, isChannelBlocked, reportChannel } from "@/lib/channel-moderation";
import { addVideoComment, deleteVideoComment, listVideoComments, replyToVideoComment, toggleVideoCommentLike, updateVideoComment } from "@/lib/video-comments";

function sanitizeVideoNoteHtml(html: string): string {
  if (typeof DOMParser === "undefined") return html;
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const allowed = new Set(["P", "BR", "STRONG", "B", "EM", "I", "U", "UL", "OL", "LI", "H2", "H3", "A"]);
  const clean = (node: Node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const element = child as HTMLElement;
        if (!allowed.has(element.tagName)) { element.replaceWith(...Array.from(element.childNodes)); return; }
        const href = element.tagName === "A" ? element.getAttribute("href") || "" : "";
        [...element.attributes].forEach((attribute) => element.removeAttribute(attribute.name));
        if (element.tagName === "A") {
          try {
            const url = new URL(href);
            if (["http:", "https:", "mailto:"].includes(url.protocol)) {
              element.setAttribute("href", url.href);
              element.setAttribute("target", "_blank");
              element.setAttribute("rel", "noopener noreferrer");
            }
          } catch { /* Remove invalid links. */ }
        }
        clean(element);
      } else if (child.nodeType !== Node.TEXT_NODE) child.remove();
    });
  };
  clean(parsed.body);
  return parsed.body.innerHTML;
}

interface VideoCardProps {
  item: MediaItem;
  onPlay: (item: MediaItem) => void;
  /** Compact density for dense grids (e.g. search) — tighter, more square cards. */
  compact?: boolean;
  /** Keep saved-note cards visible when their channel is blocked elsewhere. */
  showWhenBlocked?: boolean;
}

export function VideoCard({ item, onPlay, compact, showWhenBlocked }: VideoCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [reportDialog, setReportDialog] = useState(false);
  const [reportReason, setReportReason] = useState("Misleading or harmful channel content");
  const [reportDetails, setReportDetails] = useState("");
  const [reportEvidence, setReportEvidence] = useState<Array<{ name: string; type: string; size: number; dataUrl: string }>>([]);
  const { activeProfile, openInMainframe } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const pid = activeProfile.id;
  const [blocked, setBlocked] = useState(() => isChannelBlocked(item.creator, mode));

  // Local state for instant UI feedback — mirrors library state but updates
  // synchronously on click, so the highlight appears immediately (no delay).
  const [saved, setSaved] = useState(() => isSaved(pid, item.id, mode));
  const [liked, setLiked] = useState(() => isLiked(pid, item.id, mode));
  const [followed, setFollowed] = useState(() => isFollowedChannel(pid, item.creator, mode));

  // Dialog state
  const [saveDialog, setSaveDialog] = useState(false);
  const [collectionDialog, setCollectionDialog] = useState(false);
  const [playlistDialog, setPlaylistDialog] = useState(false);
  const [noteDialog, setNoteDialog] = useState(false);
  const [noteContent, setNoteContent] = useState("");
  const [noteError, setNoteError] = useState("");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const noteEditorRef = useRef<HTMLDivElement>(null);
  const [commentOpen, setCommentOpen] = useState(false);
  const [activeCommentSide, setActiveCommentSide] = useState<"left" | "right">("right");
  const cardRef = useRef<HTMLElement>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentTick, setCommentTick] = useState(0);
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");

  const handleSave = () => {
    const nowSaved = toggleSave(pid, item, mode);
    setSaved(nowSaved);
  };

  const handleLike = () => {
    const nowLiked = toggleLike(pid, item, mode);
    setLiked(nowLiked);
  };

  const handleFollow = () => {
    const nowFollowed = toggleFollowChannel(pid, item.creator, mode);
    setFollowed(nowFollowed);
  };

  const handleBlock = () => {
    blockChannel(item.creator, mode);
    setBlocked(true);
  };
  const handleShare = async () => {
    const url = item.url;
    if (typeof navigator !== "undefined" && navigator.share) {
      try { await navigator.share({ title: item.title, url }); } catch { /* User cancelled sharing. */ }
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
  };
  const handleReport = () => {
    if (reportReason === "Other" && !reportDetails.trim()) return;
    reportChannel(item, reportReason, reportDetails, reportEvidence, mode);
    setReportDialog(false);
    setReportDetails("");
    setReportEvidence([]);
    setReportReason("Misleading or harmful channel content");
  };

  const handleEvidenceFiles = async (files: FileList | null) => {
    if (!files) return;
    const selected = Array.from(files).slice(0, Math.max(0, 3 - reportEvidence.length));
    const converted = await Promise.all(selected.map((file) => new Promise<{ name: string; type: string; size: number; dataUrl: string } | null>((resolve) => {
      if (!/^(image|video)\//.test(file.type) || file.size > 1024 * 1024) { resolve(null); return; }
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? { name: file.name, type: file.type, size: file.size, dataUrl: reader.result } : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    })));
    setReportEvidence((current) => [...current, ...converted.filter((entry): entry is NonNullable<typeof entry> => entry !== null)].slice(0, 3));
  };

  useEffect(() => {
    const sync = () => setBlocked(isChannelBlocked(item.creator));
    window.addEventListener("omnivid:channel-moderation-changed", sync);
    return () => window.removeEventListener("omnivid:channel-moderation-changed", sync);
  }, [item.creator]);

  const openNoteEditor = () => {
    const existing = listNotes(pid, mode).find((note) => note.videoId === item.id);
    setActiveNoteId(existing?.id ?? null);
    setNoteContent(existing?.content ?? "");
    setNoteError("");
    setNoteDialog(true);
  };
  useEffect(() => {
    if (noteDialog && noteEditorRef.current) noteEditorRef.current.innerHTML = sanitizeVideoNoteHtml(noteContent);
  }, [noteDialog, noteContent]);
  const formatNote = (command: string, value?: string) => {
    noteEditorRef.current?.focus();
    document.execCommand(command, false, value);
  };
  const handleSaveNote = () => {
    const content = sanitizeVideoNoteHtml(noteEditorRef.current?.innerHTML ?? "").trim();
    if (!content || content === "<br>") { setNoteError("Note content cannot be empty."); return; }
    if (activeNoteId) updateNote(pid, activeNoteId, { content }, mode);
    else createNote(pid, item.id, item.title, content, mode, item);
    setNoteContent(content);
    setNoteError("");
    setNoteDialog(false);
  };
  const comments = useMemo(() => listVideoComments(pid, item.id, mode), [pid, item.id, commentTick]);
  useEffect(() => {
    const refreshComments = () => setCommentTick((value) => value + 1);
    window.addEventListener("omnivid:comments-changed", refreshComments);
    return () => window.removeEventListener("omnivid:comments-changed", refreshComments);
  }, []);
  const submitComment = () => { addVideoComment(pid, item.id, commentDraft, mode); setCommentDraft(""); };
  const submitReply = (commentId: string) => { replyToVideoComment(pid, commentId, replyDraft, mode); setReplyDraft(""); setReplyTarget(null); };
  const saveEditedComment = (commentId: string) => { updateVideoComment(pid, commentId, editingCommentText, mode); setEditingCommentId(null); setEditingCommentText(""); };

  // Determine the panel direction from the card's actual rendered position.
  // This remains correct across responsive grid breakpoints and viewport sizes.
  const openComments = () => {
    const card = cardRef.current?.getBoundingClientRect();
    const cardCenter = card ? card.left + card.width / 2 : window.innerWidth / 2;
    setActiveCommentSide(cardCenter > window.innerWidth / 2 + 24 ? "left" : "right");
    setCommentOpen(true);
  };

  if (blocked && !showWhenBlocked) return null;

  const platform = resolvePlatformBadge(item.platformId);
  const showImage = Boolean(item.thumbnail) && !imageFailed;
  const labelColor = platform ? readableColor(platform.color) : undefined;
  const audienceText = item.isLive
    ? `${formatCount(item.viewers)} watching`
    : item.views !== undefined
      ? `${formatCount(item.views)} views`
      : "";

  const titleClass = compact ? "line-clamp-1 text-xs" : "line-clamp-2 text-sm";
  const bodyClass = compact ? "p-2.5" : "p-3";
  const creatorClass = compact ? "text-[10px]" : "text-xs";
  const metaClass = compact ? "mt-1 gap-2 text-[10px]" : "mt-2 gap-3 text-[11px]";
  const tagClass = compact ? "mt-1.5 text-[9px]" : "mt-2 text-[11px]";
  const visibleTags = (item.tags ?? []).filter(Boolean).slice(0, compact ? 3 : 5);

  // Open videos inline only when the source provides an embed URL or the item
  // is a direct/native video asset. Non-embeddable watch pages go to the
  // in-app browser instead of opening a player that cannot render them.
  const canPlayInline =
    canEmbed(item) || item.url.startsWith("native:") || isDirectVideo(item.url);
  const activate = () => {
    if (canPlayInline) {
      onPlay(item);
    } else {
      openInMainframe(item.url, item.title);
    }
  };

  return (
    <>
      <article ref={cardRef} className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40">
        <button
          type="button"
          onClick={activate}
          aria-label={`Play: ${item.title}`}
          className="flex min-h-0 w-full flex-1 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="relative shrink-0 aspect-video overflow-hidden bg-muted">
            {showImage ? (
              <img
                src={item.thumbnail}
                alt=""
                loading="lazy"
                onError={() => setImageFailed(true)}
                className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <span
                className="absolute inset-0 flex items-center justify-center text-2xl font-bold"
                style={{ color: labelColor }}
                aria-hidden="true"
              >
                {platform?.icon}
              </span>
            )}
            {item.pricing === "paid" && (
              <Badge className="absolute right-2 top-2 border-0 bg-amber-500/90 text-[10px] font-bold text-white backdrop-blur-sm">
                Paid
              </Badge>
            )}
            {!canPlayInline && (
              <span
                title="Opens in the in-app browser"
                aria-label="Opens in the in-app browser"
                className="absolute left-2 top-2 flex size-7 items-center justify-center rounded-md bg-background/85 text-foreground shadow-sm"
              >
                <Globe className="size-4" aria-hidden="true" />
              </span>
            )}
            <span className="absolute bottom-2 right-2 flex items-center gap-1.5">
              {item.isLive ? (
                <Badge className="gap-1 border-0 bg-destructive text-[10px] font-bold text-destructive-foreground">
                  <Radio className="size-2.5" aria-hidden="true" />
                  LIVE
                </Badge>
              ) : (
                formatDuration(item.durationSeconds) && (
                  <span className="rounded-md bg-background/85 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                    {formatDuration(item.durationSeconds)}
                  </span>
                )
              )}
            </span>

          </span>

          <span className={`flex flex-1 flex-col ${bodyClass}`}>
            <div className="flex flex-col gap-1">
              <span className={`block font-medium leading-snug text-foreground transition-colors group-hover:text-primary ${titleClass}`}>
                {item.title}
              </span>
              {/* Single horizontal line: channel · views · time · platform */}
              <span className={`flex items-center text-muted-foreground ${metaClass}`}>
                <span className="truncate" title={item.creator}>
                  {item.creator}
                </span>
                {audienceText && (
                  <span className="shrink-0">· {audienceText}</span>
                )}
                {item.publishedAt && !item.isLive && (
                  <span className="shrink-0">· {formatAgo(item.publishedAt)}</span>
                )}
                {platform && (
                  <span
                    className="shrink-0 font-medium"
                    style={{ color: labelColor }}
                    title={`Provider: ${platform.name}`}
                  >
                    · {platform.name}
                  </span>
                )}
              </span>
              {/* Tags / hashtags in one sequence */}
              {visibleTags.length > 0 && (
                <span className={`flex flex-wrap items-center gap-1 text-muted-foreground ${tagClass}`}>
                  <Tag className="size-3 shrink-0" aria-hidden="true" />
                  {visibleTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-muted/70 px-1 py-0.5 leading-tight"
                    >
                      #{tag}
                    </span>
                  ))}
                </span>
              )}
              {item.note && (
                <span className="flex items-start gap-1 text-[10px] leading-snug text-muted-foreground">
                  <PencilLine className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  <span className="line-clamp-2">{item.note}</span>
                </span>
              )}
            </div>
          </span>
        </button>

        {/* Six action icons — fixed at the bottom, independent of metadata height. */}
        <div className="mt-auto flex min-h-9 w-full min-w-0 shrink-0 flex-nowrap items-center justify-start gap-0.5 overflow-hidden border-t border-border/40 px-1.5 py-1.5">
              <VideoActionButton
                icon={Save}
                label={saved ? "Remove from Watch Later" : "Save to Watch Later"}
                active={saved}
                onClick={() => setSaveDialog(true)}
              />
              <VideoActionButton
                icon={Heart}
                label={liked ? "Remove from liked" : "Like video"}
                active={liked}
                onClick={handleLike}
              />
              <VideoActionButton
                icon={BookOpen}
                label={followed ? "Unfollow channel" : "Follow channel"}
                active={followed}
                onClick={handleFollow}
              />
              <VideoActionButton
                icon={Bookmark}
                label="Add to collection"
                onClick={() => setCollectionDialog(true)}
              />
              <VideoActionButton
                icon={ListVideo}
                label="Add to playlist"
                onClick={() => setPlaylistDialog(true)}
              />
              <VideoActionButton icon={PencilLine} label="Add or edit note" onClick={openNoteEditor} />
              <VideoActionButton icon={MessageCircle} label="Comments" onClick={openComments} />
              <VideoActionButton icon={Share2} label="Share video" onClick={handleShare} />
              <VideoActionButton icon={Ban} label={`Block ${item.creator}`} onClick={handleBlock} />
              <VideoActionButton icon={Flag} label={`Report ${item.creator}`} onClick={() => setReportDialog(true)} />
        </div>
      </article>

      {/* Save dialog — asks WHERE to save: Watch Later, Collection, or Playlist */}
      <Dialog open={saveDialog} onOpenChange={setSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save video</DialogTitle>
            <DialogDescription className="line-clamp-1">{item.title}</DialogDescription>
          </DialogHeader>
          <SaveDialogBody
            pid={pid}
            mode={mode}
            onWatchLater={() => {
              handleSave();
              setSaveDialog(false);
            }}
            onPickCollection={(cid) => {
              addToCollection(pid, cid, item.id, mode, item);
              setSaveDialog(false);
            }}
            onPickPlaylist={(plId) => {
              addToPlaylist(pid, plId, item.id, mode, item);
              setSaveDialog(false);
            }}
            onNewCollection={(name) => {
              const col = createCollection(pid, name, mode);
              addToCollection(pid, col.id, item.id, mode, item);
              setSaveDialog(false);
            }}
            onNewPlaylist={(name) => {
              const playlist = createPlaylist(pid, "", name, mode);
              addToPlaylist(pid, playlist.id, item.id, mode, item);
              setSaveDialog(false);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Collection dialog — searchable list of collections */}
      <Dialog open={collectionDialog} onOpenChange={setCollectionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add to collection</DialogTitle>
            <DialogDescription>Choose an existing collection or create a new one.</DialogDescription>
          </DialogHeader>
          <CollectionPicker
            pid={pid}
            mode={mode}
            onPick={(cid) => {
              addToCollection(pid, cid, item.id, mode, item);
              setCollectionDialog(false);
            }}
            onCreate={(name) => {
              const col = createCollection(pid, name, mode);
              addToCollection(pid, col.id, item.id, mode, item);
              setCollectionDialog(false);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Playlist dialog — searchable list of playlists */}
      <Dialog open={playlistDialog} onOpenChange={setPlaylistDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add to playlist</DialogTitle>
            <DialogDescription>Choose an existing playlist or create a new one.</DialogDescription>
          </DialogHeader>
          <PlaylistPicker
            pid={pid}
            mode={mode}
            onPick={(plId) => {
              addToPlaylist(pid, plId, item.id, mode, item);
              setPlaylistDialog(false);
            }}
            onCreate={(name) => {
              const playlist = createPlaylist(pid, "", name, mode);
              addToPlaylist(pid, playlist.id, item.id, mode, item);
              setPlaylistDialog(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={reportDialog} onOpenChange={setReportDialog}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Report video or channel</DialogTitle>
            <DialogDescription>Report {item.creator}. Reports are stored locally in this prototype and are not sent to a moderation team.</DialogDescription>
          </DialogHeader>
          <label className="text-sm font-medium" htmlFor={`report-reason-${item.id}`}>Reason</label>
          <select id={`report-reason-${item.id}`} value={reportReason} onChange={event => setReportReason(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
            <option>Misleading or harmful channel content</option><option>Spam or scam</option><option>Harassment or hate</option><option>Copyright or impersonation</option><option>Violence or dangerous content</option><option>Other</option>
          </select>
          <label className="text-sm font-medium" htmlFor={`report-details-${item.id}`}>{reportReason === "Other" ? "Describe the issue (required)" : "Additional details (optional)"}</label>
          <Textarea id={`report-details-${item.id}`} value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} placeholder="Explain what happened and where it appears..." rows={4} />
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor={`report-evidence-${item.id}`}>Attach images or videos (up to 3 files, 1 MB each)</label>
            <input id={`report-evidence-${item.id}`} type="file" accept="image/*,video/*" multiple onChange={(event) => void handleEvidenceFiles(event.target.files)} className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-muted file:px-3 file:py-2" />
            {reportEvidence.map((file, index) => <div key={file.name + index} className="flex items-center gap-2 text-xs"><span className="min-w-0 flex-1 truncate">{file.name} · {(file.size / 1024).toFixed(0)} KB</span><Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => setReportEvidence((current) => current.filter((_, i) => i !== index))} aria-label="Remove attachment"><X className="size-3.5" /></Button></div>)}
          </div>
          <Button onClick={handleReport} disabled={reportReason === "Other" && !reportDetails.trim()}>Submit report</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={noteDialog} onOpenChange={setNoteDialog}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader><DialogTitle>{activeNoteId ? "Edit video note" : "Note on video"}</DialogTitle><DialogDescription className="line-clamp-1">{item.title}</DialogDescription></DialogHeader>
          <div className="mb-2 flex flex-wrap items-center gap-1 border-b border-border pb-2" role="toolbar" aria-label="Note formatting">
            <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => formatNote("bold")} aria-label="Bold" title="Bold"><Bold className="size-3.5" /></Button>
            <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => formatNote("italic")} aria-label="Italic" title="Italic"><Italic className="size-3.5" /></Button>
            <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => formatNote("underline")} aria-label="Underline" title="Underline"><UnderlineIcon className="size-3.5" /></Button>
            <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => formatNote("formatBlock", "h2")} aria-label="Heading" title="Heading"><Heading2 className="size-3.5" /></Button>
            <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => formatNote("insertUnorderedList")} aria-label="Bulleted list" title="Bulleted list"><List className="size-3.5" /></Button>
            <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => formatNote("insertOrderedList")} aria-label="Numbered list" title="Numbered list"><ListOrdered className="size-3.5" /></Button>
            <Button type="button" variant="outline" size="icon" className="size-7" onMouseDown={(event) => event.preventDefault()} onClick={() => { const url = window.prompt("Enter the link URL"); if (url) formatNote("createLink", url); }} aria-label="Add link" title="Add link"><Link2 className="size-3.5" /></Button>
          </div>
          <div ref={noteEditorRef} contentEditable suppressContentEditableWarning className="min-h-64 max-h-[55vh] overflow-y-auto rounded-md border border-input bg-background px-3 py-3 text-sm leading-relaxed outline-none focus-visible:ring-1 focus-visible:ring-ring [&_a]:text-primary [&_a]:underline [&_h2]:my-2 [&_h2]:text-base [&_h2]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc" />
          {noteError && <p className="text-xs text-destructive">{noteError}</p>}
          <div className="flex justify-end"><Button onClick={handleSaveNote}>Save note</Button></div>
        </DialogContent>
      </Dialog>

      <Sheet open={commentOpen} onOpenChange={setCommentOpen}>
        <SheetContent side={activeCommentSide} className="w-[min(92vw,460px)] sm:max-w-[460px] gap-0 p-0">
          <SheetHeader className="border-b border-border pr-12"><SheetTitle>Comments</SheetTitle><SheetDescription className="line-clamp-2">{item.title}</SheetDescription></SheetHeader>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <div className="space-y-2"><Textarea value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Add a comment..." rows={3} /><div className="flex justify-end"><Button size="sm" onClick={submitComment} disabled={!commentDraft.trim()}><Send className="mr-1 size-3.5" />Comment</Button></div></div>
            <div className="text-xs text-muted-foreground">{comments.length} comments</div>
            {comments.map((comment) => <article key={comment.id} className="space-y-2 border-b border-border pb-4">
              <div className="flex items-center gap-2 text-xs"><span className="font-semibold">{comment.author}</span><span className="text-muted-foreground">{new Date(comment.createdAt).toLocaleString()}</span></div>
              {editingCommentId === comment.id ? <div className="space-y-2"><Textarea value={editingCommentText} onChange={(event) => setEditingCommentText(event.target.value)} rows={3} /><div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setEditingCommentId(null)}>Cancel</Button><Button size="sm" onClick={() => saveEditedComment(comment.id)}>Save</Button></div></div> : <p className="whitespace-pre-wrap text-sm">{comment.content}</p>}
              <div className="flex flex-wrap items-center gap-1">
                <Button size="sm" variant="ghost" className="h-7 gap-1 px-2" onClick={() => toggleVideoCommentLike(pid, comment.id, mode)}><ThumbsUp className="size-3.5" />{comment.likes?.length ?? 0}</Button>
                <Button size="sm" variant="ghost" className="h-7 gap-1 px-2" onClick={() => { setReplyTarget(replyTarget === comment.id ? null : comment.id); setReplyDraft(""); }}><Reply className="size-3.5" />Reply</Button>
                <Button size="sm" variant="ghost" className="h-7 gap-1 px-2" onClick={() => { setEditingCommentId(comment.id); setEditingCommentText(comment.content); }}><Pencil className="size-3.5" />Edit</Button>
                <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-destructive" onClick={() => deleteVideoComment(pid, comment.id, mode)}><Trash2 className="size-3.5" />Delete</Button>
              </div>
              {replyTarget === comment.id && <div className="space-y-2 pl-3"><Textarea value={replyDraft} onChange={(event) => setReplyDraft(event.target.value)} placeholder="Write a reply..." rows={2} /><div className="flex justify-end"><Button size="sm" onClick={() => submitReply(comment.id)} disabled={!replyDraft.trim()}>Reply</Button></div></div>}
              {comment.replies?.map((reply) => <div key={reply.id} className="ml-4 border-l-2 border-border pl-3"><div className="text-xs font-semibold">{reply.author} <span className="font-normal text-muted-foreground">{new Date(reply.createdAt).toLocaleString()}</span></div><p className="mt-1 whitespace-pre-wrap text-sm">{reply.content}</p></div>)}
            </article>)}
            {comments.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No comments yet. Start the conversation.</p>}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/* ── Video action button ── */

function VideoActionButton({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-md transition-colors",
        active
          ? "bg-primary/15 text-primary"
          : "text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
    >
      <Icon className="size-3" />
    </button>
  );
}

/* ── Save dialog body ── */

function SaveDialogBody({
  pid,
  mode,
  onWatchLater,
  onPickCollection,
  onPickPlaylist,
  onNewCollection,
  onNewPlaylist,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  onWatchLater: () => void;
  onPickCollection: (collectionId: string) => void;
  onPickPlaylist: (playlistId: string) => void;
  onNewCollection: (name: string) => void;
  onNewPlaylist: (name: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [newColName, setNewColName] = useState("");
  const [newPlName, setNewPlName] = useState("");

  const collections = useMemo(
    () => listCollections(pid, mode),
    [pid, mode],
  );
  const [playlists, setPlaylists] = useState(() => listPlaylists(pid, mode));
  useEffect(() => {
    const refreshPlaylists = () => setPlaylists(listPlaylists(pid, mode));
    refreshPlaylists();
    window.addEventListener("omnvid:library-changed", refreshPlaylists);
    return () => window.removeEventListener("omnvid:library-changed", refreshPlaylists);
  }, [pid, mode]);

  const filteredCollections = search.trim()
    ? collections.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    : collections;
  const filteredPlaylists = search.trim()
    ? playlists.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : playlists;

  return (
    <div className="flex flex-col gap-4">
      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search collections and playlists…"
          className="pl-8 py-1.5"
        />
      </div>

      {/* Watch Later */}
      <div>
        <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Save className="size-3" /> Watch Later
        </h4>
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={onWatchLater}
        >
          <Save className="size-4" />
          Save to Watch Later
        </Button>
      </div>

      {/* Collections */}
      <div>
        <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Bookmark className="size-3" /> Collections ({filteredCollections.length})
        </h4>
        <div className="flex flex-col gap-1">
          {filteredCollections.map((c) => (
            <Button
              key={c.id}
              variant="outline"
              className="justify-start"
              onClick={() => onPickCollection(c.id)}
            >
              <Bookmark className="size-4" />
              {c.name}
              <span className="ml-auto text-xs text-muted-foreground">
                {c.videoIds.length}
              </span>
            </Button>
          ))}
          {filteredCollections.length === 0 && (
            <p className="text-xs text-muted-foreground">No collections found.</p>
          )}
        </div>
        <div className="mt-2 flex gap-1.5">
          <Input
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            placeholder="New collection name"
            className="py-1.5"
          />
          <Button
            size="sm"
            variant="secondary"
            disabled={!newColName.trim()}
            onClick={() => {
              onNewCollection(newColName.trim());
              setNewColName("");
            }}
          >
            <Plus className="size-3.5" />
            Create
          </Button>
        </div>
      </div>

      {/* Playlists */}
      <div>
        <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <ListVideo className="size-3" /> Playlists ({filteredPlaylists.length})
        </h4>
        <div className="flex flex-col gap-1">
          {filteredPlaylists.map((p) => (
            <Button
              key={p.id}
              variant="outline"
              className="justify-start"
              onClick={() => onPickPlaylist(p.id)}
            >
              <ListVideo className="size-4" />
              {p.name}
              <span className="ml-auto text-xs text-muted-foreground">
                {p.videoIds.length}
              </span>
            </Button>
          ))}
          {filteredPlaylists.length === 0 && (
            <p className="text-xs text-muted-foreground">No playlists found.</p>
          )}
        </div>
        <div className="mt-2 flex gap-1.5">
          <Input
            value={newPlName}
            onChange={(e) => setNewPlName(e.target.value)}
            placeholder="New playlist name"
            className="py-1.5"
          />
          <Button
            size="sm"
            variant="secondary"
            disabled={!newPlName.trim()}
            onClick={() => {
              onNewPlaylist(newPlName.trim());
              setNewPlName("");
            }}
          >
            <Plus className="size-3.5" />
            Create
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ── Collection picker (with search) ── */

function CollectionPicker({
  pid,
  mode,
  onPick,
  onCreate,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  onPick: (collectionId: string) => void;
  onCreate: (name: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");

  const collections = useMemo(() => listCollections(pid, mode), [pid, mode]);
  const filtered = search.trim()
    ? collections.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    : collections;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search collections…"
          className="pl-8 py-1.5"
        />
      </div>
      <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
        {filtered.map((c) => (
          <Button
            key={c.id}
            variant="outline"
            className="justify-start"
            onClick={() => onPick(c.id)}
          >
            <Bookmark className="size-4" />
            {c.name}
            <span className="ml-auto text-xs text-muted-foreground">
              {c.videoIds.length}
            </span>
            {c.videoIds.includes(c.videoIds[0]) && (
              <Check className="ml-1 size-3.5 text-primary" />
            )}
          </Button>
        ))}
        {filtered.length === 0 && (
          <p className="text-xs text-muted-foreground py-2">No collections found.</p>
        )}
      </div>
      <div className="flex gap-1.5">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New collection name"
        />
        <Button
          size="sm"
          variant="secondary"
          disabled={!newName.trim()}
          onClick={() => {
            onCreate(newName.trim());
            setNewName("");
          }}
        >
          <Plus className="size-3.5" />
          Create
        </Button>
      </div>
    </div>
  );
}

/* ── Playlist picker (with search) ── */

function PlaylistPicker({
  pid,
  mode,
  onPick,
  onCreate,
}: {
  pid: string;
  mode: ReturnType<typeof getActiveMode>;
  onPick: (playlistId: string) => void;
  onCreate: (name: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");

  const [playlists, setPlaylists] = useState(() => listPlaylists(pid, mode));
  useEffect(() => {
    const refreshPlaylists = () => setPlaylists(listPlaylists(pid, mode));
    refreshPlaylists();
    window.addEventListener("omnvid:library-changed", refreshPlaylists);
    return () => window.removeEventListener("omnvid:library-changed", refreshPlaylists);
  }, [pid, mode]);
  const filtered = search.trim()
    ? playlists.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : playlists;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search playlists…"
          className="pl-8 py-1.5"
        />
      </div>
      <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
        {filtered.map((p) => (
          <Button
            key={p.id}
            variant="outline"
            className="justify-start"
            onClick={() => onPick(p.id)}
          >
            <ListVideo className="size-4" />
            {p.name}
            <span className="ml-auto text-xs text-muted-foreground">
              {p.videoIds.length}
            </span>
          </Button>
        ))}
        {filtered.length === 0 && (
          <p className="text-xs text-muted-foreground py-2">No playlists found.</p>
        )}
      </div>
      <div className="flex gap-1.5">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New playlist name"
        />
        <Button
          size="sm"
          variant="secondary"
          disabled={!newName.trim()}
          onClick={() => {
            onCreate(newName.trim());
            setNewName("");
          }}
        >
          <Plus className="size-3.5" />
          Create
        </Button>
      </div>
    </div>
  );
}
