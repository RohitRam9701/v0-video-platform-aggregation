"use client";

import type { LibraryMode } from "@/lib/library";

export interface VideoComment {
  id: string;
  profileId: string;
  videoId: string;
  author: string;
  content: string;
  createdAt: string;
  likes: string[];
  replies: Array<{ id: string; author: string; content: string; createdAt: string }>;
}
const KEY = "omnivid.video-comments.v1";
function storageKey(mode: LibraryMode) { return KEY + "." + mode; }
function read(mode: LibraryMode = "normal"): VideoComment[] {
  if (typeof window === "undefined") return [];
  try {
    const legacy = mode === "normal" ? window.localStorage.getItem(KEY) : null;
    const value = JSON.parse(window.localStorage.getItem(storageKey(mode)) || legacy || "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
function write(comments: VideoComment[], mode: LibraryMode = "normal") {
  window.localStorage.setItem(storageKey(mode), JSON.stringify(comments));
  window.dispatchEvent(new Event("omnivid:comments-changed"));
}
function id() { return `comment_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`; }
export function listVideoComments(profileId: string, videoId: string, mode: LibraryMode = "normal"): VideoComment[] {
  return read(mode).filter((comment) => comment.profileId === profileId && comment.videoId === videoId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export function addVideoComment(profileId: string, videoId: string, content: string, mode: LibraryMode = "normal"): void {
  const text = content.trim(); if (!text) return;
  const comments = read(mode);
  comments.push({ id: id(), profileId, videoId, author: "You", content: text, createdAt: new Date().toISOString(), likes: [], replies: [] });
  write(comments, mode);
}
export function updateVideoComment(profileId: string, commentId: string, content: string, mode: LibraryMode = "normal"): void {
  const comments = read(mode);
  const comment = comments.find((entry) => entry.id === commentId && entry.profileId === profileId);
  if (!comment || !content.trim()) return;
  comment.content = content.trim();
  write(comments, mode);
}
export function deleteVideoComment(profileId: string, commentId: string, mode: LibraryMode = "normal"): void {
  write(read(mode).filter((entry) => !(entry.id === commentId && entry.profileId === profileId)), mode);
}
export function toggleVideoCommentLike(profileId: string, commentId: string, mode: LibraryMode = "normal"): void {
  const comments = read(mode); const comment = comments.find((entry) => entry.id === commentId && entry.profileId === profileId);
  if (!comment) return; comment.likes ??= [];
  comment.likes = comment.likes.includes(profileId) ? comment.likes.filter((id) => id !== profileId) : [...comment.likes, profileId];
  write(comments, mode);
}
export function replyToVideoComment(profileId: string, commentId: string, content: string, mode: LibraryMode = "normal"): void {
  const text = content.trim(); if (!text) return;
  const comments = read(mode); const comment = comments.find((entry) => entry.id === commentId && entry.profileId === profileId);
  if (!comment) return; comment.replies ??= [];
  comment.replies.push({ id: id(), author: "You", content: text, createdAt: new Date().toISOString() }); write(comments, mode);
}
