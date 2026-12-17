"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

type DialogRequest = {
  kind: "alert" | "confirm" | "prompt";
  title?: string;
  message: string;
  defaultValue?: string;
  resolve: (value: boolean | string | null) => void;
};

export function appAlert(message: string, title = "Notice"): Promise<void> {
  return request({ kind: "alert", title, message }).then(() => undefined);
}
export function appConfirm(message: string, title = "Confirm action"): Promise<boolean> {
  return request({ kind: "confirm", title, message }).then(value => value === true);
}
export function appPrompt(message: string, defaultValue = "", title = "Enter a value"): Promise<string | null> {
  return request({ kind: "prompt", title, message, defaultValue }).then(value => typeof value === "string" ? value : null);
}
function request(input: Omit<DialogRequest, "resolve">): Promise<boolean | string | null> {
  if (typeof window === "undefined") return Promise.resolve(input.kind === "confirm" ? false : null);
  return new Promise(resolve => window.dispatchEvent(new CustomEvent("omnvid:app-dialog", { detail: { ...input, resolve } })));
}

export function AppDialogProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  const [value, setValue] = useState("");
  useEffect(() => {
    const handler = (event: Event) => {
      const request = (event as CustomEvent<DialogRequest>).detail;
      setValue(request.defaultValue ?? "");
      setDialog(request);
    };
    window.addEventListener("omnvid:app-dialog", handler);
    return () => window.removeEventListener("omnvid:app-dialog", handler);
  }, []);
  const finish = (result: boolean | string | null) => {
    if (!dialog) return;
    dialog.resolve(result);
    setDialog(null);
  };
  return <>
    {children}
    <Dialog open={Boolean(dialog)} onOpenChange={open => { if (!open && dialog) finish(dialog.kind === "confirm" ? false : null); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{dialog?.title ?? "OmniVid"}</DialogTitle>
          <DialogDescription>{dialog?.message}</DialogDescription>
        </DialogHeader>
        {dialog?.kind === "prompt" && <Input autoFocus value={value} onChange={event => setValue(event.target.value)} onKeyDown={event => { if (event.key === "Enter") finish(value); }} />}
        <DialogFooter>
          {dialog?.kind !== "alert" && <Button type="button" variant="outline" onClick={() => finish(dialog?.kind === "confirm" ? false : null)}>Cancel</Button>}
          <Button type="button" variant={dialog?.kind === "confirm" ? "destructive" : "default"} onClick={() => finish(dialog?.kind === "prompt" ? value : true)}>
            {dialog?.kind === "confirm" ? "Confirm" : dialog?.kind === "prompt" ? "Save" : "OK"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
