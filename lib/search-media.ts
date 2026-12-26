import type { AtlasVisionModel } from "@/lib/atlas-models";

export const MAX_SEARCH_IMAGE_BYTES = 6 * 1024 * 1024;
export const MAX_SEARCH_VIDEO_BYTES = 25 * 1024 * 1024;
const MAX_VISUAL_VIDEO_SECONDS = 10 * 60;

export interface SearchMediaAttachment {
  fileName: string;
  kind: "image" | "video";
  imageData: string;
  context: string;
}

export async function prepareSearchMediaAttachment(file: File): Promise<SearchMediaAttachment> {
  if (file.type.startsWith("image/")) {
    if (file.size > MAX_SEARCH_IMAGE_BYTES) {
      throw new Error("Images must be 6 MB or smaller.");
    }
    const imageData = await normalizeImage(file);
    return {
      fileName: file.name,
      kind: "image",
      imageData,
      context: "The user attached an image as visual context for this search.",
    };
  }

  if (file.type.startsWith("video/") || /\.(mp4|webm|mov|m4v|ogv|ogg)$/i.test(file.name)) {
    if (file.size > MAX_SEARCH_VIDEO_BYTES) {
      throw new Error("Videos must be 25 MB or smaller.");
    }
    const result = await createVideoContactSheet(file);
    return {
      fileName: file.name,
      kind: "video",
      imageData: result.imageData,
      context: `Attached video duration: ${result.durationSeconds.toFixed(1)} seconds. Atlas sampled ${result.timestamps.length} visual frames at approximately ${result.timestamps.map(value => value.toFixed(1) + "s").join(", ")}. The frames are shown together in a contact sheet. Video audio is not transcribed or analysed.`,
    };
  }

  throw new Error("Attach an image or video. Supported image and video formats depend on what your browser can decode.");
}

async function normalizeImage(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image format cannot be decoded by the browser. Try JPG, PNG or WebP.");
  }

  try {
    const scale = Math.min(1, 1920 / bitmap.width, 1920 / bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not prepare this image.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    bitmap.close();
  }
}

async function createVideoContactSheet(file: File): Promise<{ imageData: string; durationSeconds: number; timestamps: number[] }> {
  const video = document.createElement("video");
  const objectUrl = URL.createObjectURL(file);
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;
  video.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => resolve();
      const onError = () => reject(new Error("The browser could not decode this video. Try MP4 or WebM."));
      video.addEventListener("loadedmetadata", onLoaded, { once: true });
      video.addEventListener("error", onError, { once: true });
      video.load();
    });

    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error("This video has no readable duration.");
    }
    if (duration > MAX_VISUAL_VIDEO_SECONDS) {
      throw new Error("Videos longer than 10 minutes are not supported as search attachments. Trim the clip and try again.");
    }

    const frameCount = Math.min(9, Math.max(1, Math.ceil(duration / 4)));
    const timestamps = Array.from({ length: frameCount }, (_, index) =>
      frameCount === 1 ? 0 : Math.min(duration - 0.05, (duration * index) / (frameCount - 1)),
    );
    const columns = 3;
    const rows = Math.ceil(frameCount / columns);
    const tileWidth = 320;
    const tileHeight = 180;
    const canvas = document.createElement("canvas");
    canvas.width = columns * tileWidth;
    canvas.height = rows * tileHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not prepare the video frames.");

    for (let index = 0; index < timestamps.length; index += 1) {
      const timestamp = timestamps[index];
      await new Promise<void>((resolve, reject) => {
        const onSeeked = () => resolve();
        const onError = () => reject(new Error("The browser could not extract frames from this video."));
        video.addEventListener("seeked", onSeeked, { once: true });
        video.addEventListener("error", onError, { once: true });
        video.currentTime = timestamp;
      });
      const x = (index % columns) * tileWidth;
      const y = Math.floor(index / columns) * tileHeight;
      context.fillStyle = "#111";
      context.fillRect(x, y, tileWidth, tileHeight);
      context.drawImage(video, x, y, tileWidth, tileHeight);
      context.fillStyle = "rgba(0,0,0,.72)";
      context.fillRect(x + 6, y + tileHeight - 24, 50, 18);
      context.fillStyle = "#fff";
      context.font = "12px sans-serif";
      context.fillText(timestamp.toFixed(1) + "s", x + 11, y + tileHeight - 11);
    }

    return { imageData: canvas.toDataURL("image/jpeg", 0.82), durationSeconds: duration, timestamps };
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

export async function inferVisualSearchQuery(
  imageData: string,
  text: string,
  context: string,
  model: AtlasVisionModel,
): Promise<string> {
  const prompt = [
    "Inspect the attached image or video contact sheet and turn it into a useful video-search query.",
    "Return exactly one concise search query, no explanation, no quotation marks, and no markdown. Keep it under 90 characters. Name clearly visible subjects, activities, objects, places or recognizable context. Do not guess identities or facts that cannot be seen.",
    context,
    text.trim() ? "User's written search intent: " + text.trim() : "There is no written search phrase. Infer a neutral query from visible content.",
  ].filter(Boolean).join("\n\n");

  const response = await fetch("/api/atlas-model", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      baseUrl: model.baseUrl,
      model: model.model,
      apiKey: model.apiKey,
      limits: {
        contextWindow: model.contextWindow,
        maxOutputTokens: Math.min(model.maxOutputTokens ?? 256, 256),
        maxInputTokensPerMinute: model.maxInputTokensPerMinute,
        requestsPerMinute: model.requestsPerMinute,
      },
      prompt,
      imageData,
    }),
  });

  const body = await response.text();
  let payload: { text?: unknown; error?: unknown };
  try {
    payload = body ? JSON.parse(body) as typeof payload : {};
  } catch {
    throw new Error(`Visual search preparation returned a non-JSON response (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    throw new Error(typeof payload.error === "string" ? payload.error : `Visual search preparation failed (HTTP ${response.status}).`);
  }
  if (typeof payload.text !== "string" || !payload.text.trim()) {
    throw new Error("The selected vision model did not return a searchable description.");
  }
  const query = payload.text
    .replace(/^\s*(search query|query)\s*:\s*/i, "")
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  if (query.length < 2) throw new Error("The visual description was too short to search.");
  return query;
}
