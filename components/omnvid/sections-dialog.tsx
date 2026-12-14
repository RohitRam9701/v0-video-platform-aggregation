"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  createSection,
  deleteSection,
  listSections,
  reorderSections,
  updateSection,
  type CustomSection,
} from "@/lib/profile-store";

const SECTION_ICONS = [
  "Bookmark",
  "Star",
  "BookOpen",
  "Clapperboard",
  "Gamepad2",
  "GraduationCap",
  "Briefcase",
  "Compass",
  "Flame",
  "Sparkles",
];

export function SectionsDialog() {
  const { activeProfile, refresh } = useOmnvid();
  const [sections, setSections] = useState<CustomSection[]>([]);

  const [sectionDialog, setSectionDialog] = useState(false);
  const [editingSection, setEditingSection] = useState<CustomSection | null>(null);
  const [sectionName, setSectionName] = useState("");
  const [sectionIcon, setSectionIcon] = useState("Bookmark");
  const [sectionDesc, setSectionDesc] = useState("");
  const [sectionTags, setSectionTags] = useState("");

  const sync = () => {
    setSections(listSections(activeProfile.id));
  };

  useEffect(() => {
    sync();
  }, [activeProfile.id, refresh]);

  const openCreateSection = () => {
    setEditingSection(null);
    setSectionName("");
    setSectionIcon("Bookmark");
    setSectionDesc("");
    setSectionTags("");
    setSectionDialog(true);
  };

  const openEditSection = (section: CustomSection) => {
    setEditingSection(section);
    setSectionName(section.name);
    setSectionIcon(section.icon);
    setSectionDesc(section.description ?? "");
    setSectionTags(section.tags.join(", "));
    setSectionDialog(true);
  };

  const handleSaveSection = () => {
    const name = sectionName.trim();
    if (!name) return;
    const tags = sectionTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (editingSection) {
      updateSection(activeProfile.id, editingSection.id, {
        name,
        icon: sectionIcon,
        description: sectionDesc,
        tags,
      });
    } else {
      createSection(activeProfile.id, {
        name,
        icon: sectionIcon,
        description: sectionDesc,
        tags,
      });
    }
    setSectionDialog(false);
    sync();
    refresh();
  };

  const handleDeleteSection = (section: CustomSection) => {
    deleteSection(activeProfile.id, section.id);
    sync();
    refresh();
  };

  const handleMoveSection = (section: CustomSection, direction: -1 | 1) => {
    const ordered = [...sections].sort((a, b) => a.order - b.order);
    const index = ordered.findIndex((s) => s.id === section.id);
    const target = index + direction;
    if (target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    reorderSections(
      activeProfile.id,
      ordered.map((s) => s.id),
    );
    sync();
    refresh();
  };

  const sectionCount = useMemo(() => sections.length, [sections]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex h-full flex-col overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-lg leading-none font-semibold">Custom Sections</h2>
          <p className="text-muted-foreground text-sm">
            Manage custom sections for <strong>{activeProfile.name}</strong>. Sections organize
            saved videos and custom video URLs into focused collections.
          </p>
        </div>

        <ScrollArea className="max-h-[55vh] pr-4">
          <div className="flex flex-col gap-4">
            {sectionCount === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                No custom sections yet. Create one to start organizing saved videos and custom URLs.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {sections
                  .sort((a, b) => a.order - b.order)
                  .map((section) => (
                    <div
                      key={section.id}
                      className="flex items-center gap-2 rounded-lg border border-border bg-card/40 p-3"
                    >
                      <span className="text-sm font-medium">{section.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{section.name}</div>
                        {section.description && (
                          <div className="truncate text-xs text-muted-foreground">
                            {section.description}
                          </div>
                        )}
                        <div className="text-[10px] text-muted-foreground">
                          {section.videoUrls.length} video{section.videoUrls.length !== 1 ? "s" : ""}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        disabled={section.order === 0}
                        onClick={() => handleMoveSection(section, -1)}
                        aria-label="Move up"
                      >
                        <ChevronUp className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        disabled={section.order === sections.length - 1}
                        onClick={() => handleMoveSection(section, 1)}
                        aria-label="Move down"
                      >
                        <ChevronDown className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => openEditSection(section)}
                        aria-label="Edit section"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 text-destructive hover:text-destructive"
                        onClick={() => handleDeleteSection(section)}
                        aria-label="Delete section"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="flex-row items-center justify-between border-t border-border px-5 py-3">
          <span className="text-xs text-muted-foreground">
            {sectionCount} section{sectionCount !== 1 ? "s" : ""} · manage custom sections for {activeProfile.name}
          </span>
          <Button onClick={openCreateSection}>
            <Plus className="size-4" />
            Create section
          </Button>
        </div>
      </div>

      {/* Section create/edit dialog */}
      <Dialog open={sectionDialog} onOpenChange={setSectionDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <h2 className="text-lg leading-none font-semibold">{editingSection ? "Edit section" : "Create section"}</h2>
            <p className="text-muted-foreground text-sm">
              Name your section and pick an icon. You can attach custom video URLs later.
            </p>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="section-name">Name</Label>
              <Input
                id="section-name"
                value={sectionName}
                onChange={(e) => setSectionName(e.target.value)}
                placeholder="e.g. React course"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Icon</Label>
              <div className="flex flex-wrap gap-1.5">
                {SECTION_ICONS.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => setSectionIcon(icon)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      sectionIcon === icon
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:bg-accent"
                    }`}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="section-desc">Description (optional)</Label>
              <Input
                id="section-desc"
                value={sectionDesc}
                onChange={(e) => setSectionDesc(e.target.value)}
                placeholder="What is this section for?"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="section-tags">Tags (comma-separated, optional)</Label>
              <Input
                id="section-tags"
                value={sectionTags}
                onChange={(e) => setSectionTags(e.target.value)}
                placeholder="react, tutorial, frontend"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSectionDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveSection} disabled={!sectionName.trim()}>
              {editingSection ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
