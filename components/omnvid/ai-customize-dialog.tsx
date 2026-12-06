"use client";

import { useState } from "react";
import { Bot, Check, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  applySuggestion,
  generateFromPrompt,
  suggestCustomizations,
  type CustomizeSuggestion,
} from "@/lib/ai-customize";
import {
  createSection,
  resetWorkspaceCustomization,
  setWorkspaceCategories,
} from "@/lib/profile-store";
import { WORKSPACES } from "@/lib/workspaces";

export function AiCustomizeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeProfile, activeWorkspace, refresh } = useOmnvid();
  const def = WORKSPACES[activeWorkspace];
  const [prompt, setPrompt] = useState("");
  const [suggestions, setSuggestions] = useState<CustomizeSuggestion[]>([]);
  const [applied, setApplied] = useState<string[]>([]);
  const [searchTerms, setSearchTerms] = useState("");

  const buildSuggestions = (text: string): CustomizeSuggestion[] => {
    const base = suggestCustomizations(activeProfile, activeWorkspace);
    if (text.trim()) {
      return generateFromPrompt(activeProfile, activeWorkspace, text);
    }
    return base;
  };

  const handleGenerate = () => {
    const result = buildSuggestions(prompt);
    setSuggestions(result);
    setApplied([]);
  };

  const handleApply = async (suggestion: CustomizeSuggestion) => {
    try {
      await applySuggestion(
        activeProfile.id,
        suggestion,
        async (name) => {
          createSection(activeProfile.id, activeWorkspace, { name });
        },
        async (ids) => {
          const current = activeProfile.workspaces.categories[activeWorkspace] ?? [];
          const merged = Array.from(new Set([...current, ...ids]));
          setWorkspaceCategories(activeProfile.id, activeWorkspace, merged);
        },
        async () => {
          resetWorkspaceCustomization(activeProfile.id);
        },
      );
      setApplied((prev) => [...prev, suggestion.id]);
      refresh();
    } catch {
      // Ignore — suggestion remains available for retry.
    }
  };

  const handleApplyAll = async () => {
    for (const suggestion of suggestions) {
      if (applied.includes(suggestion.id)) continue;
      await handleApply(suggestion);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setPrompt(""); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="size-5" />
            AI Customization · {def.shortName}
          </DialogTitle>
          <DialogDescription>
            Describe what you want in natural language. Suggestions are reviewed and applied only
            when you confirm — nothing is applied automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ai-prompt">Your request</Label>
            <Input
              id="ai-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={`e.g. "Add math and science categories", "create a section called React course", "reset this workspace"`}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleGenerate();
              }}
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={handleGenerate}>
              <Wand2 className="size-4" />
              Generate suggestions
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setPrompt("");
                setSuggestions(suggestCustomizations(activeProfile, activeWorkspace, searchTerms ? searchTerms.split(",").map(s=>s.trim()).filter(Boolean) : []));
                setApplied([]);
              }}
            >
              <Sparkles className="size-4" />
              Default suggestions
            </Button>
          </div>

          {suggestions.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {suggestions.length} suggestion{suggestions.length > 1 ? "s" : ""} · review before applying
                </span>
                <Button size="sm" variant="outline" onClick={handleApplyAll}>
                  Apply all
                </Button>
              </div>
              <div className="flex flex-col gap-2">
                {suggestions.map((suggestion) => (
                  <div
                    key={suggestion.id}
                    className="rounded-lg border border-border bg-card/40 p-3"
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex flex-1 flex-col gap-1">
                        <span className="text-sm font-medium">{suggestion.summary}</span>
                        <span className="text-xs text-muted-foreground">{suggestion.detail}</span>
                        <code className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {suggestion.prompt}
                        </code>
                      </div>
                      {applied.includes(suggestion.id) ? (
                        <span className="flex items-center gap-1 text-xs text-emerald-500">
                          <Check className="size-4" /> Applied
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleApply(suggestion)}
                        >
                          Apply
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Tip: the assistant is a local rule-based engine that reads your current workspace
            configuration and proposes changes. It never applies anything without your confirmation.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
