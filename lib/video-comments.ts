"use client";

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
function read(): VideoComment[] {
  if (typeof window === "undefined") return [];
  try { const value = JSON.parse(window.localStorage.getItem(KEY) || "[]"); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function write(comments: VideoComment[]) {
  window.localStorage.setItem(KEY, JSON.stringify(comments));
  window.dispatchEvent(new Event("omnivid:comments-changed"));
}
function id() { return `comment_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`; }
export function listVideoComments(profileId: string, videoId: string): VideoComment[] {
  return read().filter((comment) => comment.profileId === profileId && comment.videoId === videoId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export function addVideoComment(profileId: string, videoId: string, content: string): void {
  const text = content.trim(); if (!text) return;
  const comments = read();
  comments.push({ id: id(), profileId, videoId, author: "You", content: text, createdAt: new Date().toISOString(), likes: [], replies: [] });
  write(comments);
}
export function updateVideoComment(profileId: string, commentId: string, content: string): void {
  const comment = read().find((entry) => entry.id === commentId && entry.profileId === profileId);
  if (!comment || !content.trim()) return;
  comment.content = content.trim(); write(read().map((entry) => entry.id === commentId ? comment : entry));
}
export function deleteVideoComment(profileId: string, commentId: string): void {
  write(read().filter((entry) => !(entry.id === commentId && entry.profileId === profileId)));
}
export function toggleVideoCommentLike(profileId: string, commentId: string): void {
  const comments = read(); const comment = comments.find((entry) => entry.id === commentId && entry.profileId === profileId);
  if (!comment) return; comment.likes ??= [];
  comment.likes = comment.likes.includes(profileId) ? comment.likes.filter((id) => id !== profileId) : [...comment.likes, profileId];
  write(comments);
}
export function replyToVideoComment(profileId: string, commentId: string, content: string): void {
  const text = content.trim(); if (!text) return;
  const comments = read(); const comment = comments.find((entry) => entry.id === commentId && entry.profileId === profileId);
  if (!comment) return; comment.replies ??= [];
  comment.replies.push({ id: id(), author: "You", content: text, createdAt: new Date().toISOString() }); write(comments);
}
