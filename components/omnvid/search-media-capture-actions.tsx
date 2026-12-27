"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Circle, Loader2, Paperclip, Video, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type SearchMediaCaptureActionsProps = {
  onCapture: (file: File) => void | Promise<void>;
  disabled?: boolean;
  showFilePicker?: boolean;
  accept?: string;
};

export function SearchMediaCaptureActions({ onCapture, disabled = false, showFilePicker = false, accept = "image/*,video/*" }: SearchMediaCaptureActionsProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const stopTimerRef = useRef<number | null>(null);
  const stopRecordingRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let cameraStream: MediaStream | null = null;
    setCameraError("");
    setStream(null);

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera access requires a supported browser and a secure HTTPS connection (or localhost).");
        return;
      }
      try {
        const nextStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (!active) {
          nextStream.getTracks().forEach(track => track.stop());
          return;
        }
        cameraStream = nextStream;
        setStream(nextStream);
      } catch (cause) {
        const name = cause instanceof DOMException ? cause.name : "";
        setCameraError(
          name === "NotAllowedError"
            ? "Camera or microphone permission was denied. Allow access in your browser settings and try again."
            : name === "NotFoundError"
              ? "No compatible camera was found on this device."
              : "The camera could not be started. Close other apps using it and try again.",
        );
      }
    };
    void start();
    return () => {
      active = false;
      cameraStream?.getTracks().forEach(track => track.stop());
    };
  }, [open, mode]);

  useEffect(() => {
    if (!stream || !videoRef.current) return;
    videoRef.current.srcObject = stream;
    void videoRef.current.play().catch(() => undefined);
  }, [stream]);

  useEffect(() => () => {
    if (stopTimerRef.current !== null) window.clearTimeout(stopTimerRef.current);
    recorderRef.current?.state === "recording" && recorderRef.current.stop();
    stream?.getTracks().forEach(track => track.stop());
  }, [stream]);

  const openCapture = (nextMode: "photo" | "video") => {
    setMode(nextMode);
    setElapsed(0);
    setOpen(true);
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError("The camera preview is not ready yet. Try again.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("Your browser could not capture this photo.");
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob) {
      setCameraError("Your browser could not encode this photo.");
      return;
    }
    const file = new File([blob], `camera-photo-${Date.now()}.jpg`, { type: "image/jpeg" });
    await onCapture(file);
    setOpen(false);
  };

  const stopRecording = () => {
    const recorder = recorderRef.current;
    if (recorder?.state === "recording") recorder.stop();
  };
  stopRecordingRef.current = stopRecording;

  const startRecording = () => {
    if (!stream) return;
    if (typeof MediaRecorder === "undefined") {
      setCameraError("Video recording is not supported by this browser.");
      return;
    }
    const mimeType = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
      "video/mp4",
    ].find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) {
      setCameraError("This browser does not expose a supported video recording format.");
      return;
    }

    chunksRef.current = [];
    setCameraError("");
    const recorder = new MediaRecorder(stream, { mimeType });
    recorderRef.current = recorder;
    recorder.ondataavailable = event => {
      if (event.data.size) chunksRef.current.push(event.data);
    };
    recorder.onerror = () => {
      setRecording(false);
      setCameraError("Video recording failed. Check camera and microphone permissions.");
    };
    recorder.onstop = async () => {
      if (stopTimerRef.current !== null) window.clearTimeout(stopTimerRef.current);
      setRecording(false);
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType });
      if (!blob.size) {
        setCameraError("No video data was recorded.");
        return;
      }
      if (blob.size > 25 * 1024 * 1024) {
        setCameraError("This recording exceeded the 25 MB attachment limit. Record a shorter clip.");
        return;
      }
      const extension = blob.type.includes("mp4") ? "mp4" : "webm";
      const file = new File([blob], `camera-video-${Date.now()}.${extension}`, { type: blob.type });
      try {
        await onCapture(file);
        setOpen(false);
      } catch (cause) {
        setCameraError(cause instanceof Error ? cause.message : "The recording could not be attached.");
      }
    };

    recorder.start(250);
    setRecording(true);
    setElapsed(0);
    const startedAt = Date.now();
    const updateElapsed = () => {
      const seconds = Math.floor((Date.now() - startedAt) / 1000);
      setElapsed(seconds);
      if (seconds >= 30) {
        stopRecordingRef.current();
      } else if (recorderRef.current?.state === "recording") {
        stopTimerRef.current = window.setTimeout(updateElapsed, 250);
      }
    };
    stopTimerRef.current = window.setTimeout(updateElapsed, 250);
  };

  return (
    <>
      <div className="flex shrink-0 items-center gap-1.5 px-0.5">
        {showFilePicker && <>
          <input ref={fileInputRef} type="file" className="hidden" accept={accept} onChange={event => { const file = event.target.files?.[0]; if (file) void onCapture(file); event.target.value = ""; }} />
          <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" disabled={disabled} onClick={() => fileInputRef.current?.click()} aria-label="Attach an image or video" title="Attach an image or video">
            <Paperclip className="size-4" />
          </Button>
        </>}
        <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" disabled={disabled} onClick={() => openCapture("photo")} aria-label="Open camera to capture a photo" title="Take a photo">
          <Camera className="size-4" />
        </Button>
        <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" disabled={disabled} onClick={() => openCapture("video")} aria-label="Open camera to record a video" title="Record a video">
          <Video className="size-4" />
        </Button>
      </div>

      <Dialog open={open} onOpenChange={next => { if (!next) { stopRecording(); setRecording(false); setStream(null); setOpen(false); } }}>
        <DialogContent className="w-[min(94vw,720px)] max-w-[720px] p-4">
          <DialogHeader>
            <DialogTitle>{mode === "photo" ? "Capture a photo" : "Record a video"}</DialogTitle>
            <DialogDescription>
              {mode === "photo" ? "Take a picture and use it as visual search context." : "Record up to 30 seconds. The video will be represented by sampled frames. Camera recording does not request microphone access."}
            </DialogDescription>
          </DialogHeader>
          {cameraError ? (
            <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{cameraError}</div>
          ) : !stream ? (
            <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Requesting camera access…</div>
          ) : (
            <div className="overflow-hidden rounded-xl bg-black">
              <video ref={videoRef} autoPlay muted playsInline className="aspect-video max-h-[65vh] w-full object-contain" />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{recording ? `Recording · 00:${String(elapsed).padStart(2, "0")} / 00:30` : "Camera access is controlled by your browser permissions."}</p>
            {mode === "photo" ? (
              <Button type="button" disabled={!stream || Boolean(cameraError)} onClick={() => void capturePhoto()}><Camera className="mr-2 size-4" />Capture photo</Button>
            ) : (
              <Button type="button" variant={recording ? "destructive" : "default"} disabled={!stream || Boolean(cameraError)} onClick={() => recording ? stopRecording() : startRecording()}>
                {recording ? <><Circle className="mr-2 size-3 fill-current" />Stop recording</> : <><Circle className="mr-2 size-3" />Start recording</>}
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={() => { stopRecording(); setRecording(false); setStream(null); setOpen(false); }}><X className="mr-1 size-4" />Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
