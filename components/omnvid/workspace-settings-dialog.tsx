"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
  resetWorkspaceCustomization,
  setWorkspaceCategories,
  updateSection,
  type CustomSection,
} from "@/lib/profile-store";
import { WORKSPACES } from "@/lib/workspaces";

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

export function WorkspaceSettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeProfile, activeWorkspace, refresh } = useOmnvid();
  const def = WORKSPACES[activeWorkspace];
  const [sections, setSections] = useState<CustomSection[]>([]);
  const [selected, setSelectedCategories] = useState<string[]>([]);

  const [sectionDialog, setSectionDialog] = useState(false);
  const [editingSection, setEditingSection] = useState<CustomSection | null>(null);
  const [sectionName, setSectionName] = useState("");
  const [sectionIcon, setSectionIcon] = useState("Bookmark");
  const [sectionDesc, setSectionDesc] = useState("");
  const [sectionTags, setSectionTags] = useState("");

  const sync = () => {
    setSections(listSections(activeProfile.id, activeWorkspace));
    setSelectedCategories(activeProfile.workspaces.categories[activeWorkspace] ?? []);
  };

  useEffect(() => {
    if (open) sync();
  }, [open, activeProfile.id, activeWorkspace, refresh]);

  const handleToggleCategory = (categoryId: string) => {
    const next = selected.includes(categoryId)
      ? selected.filter((id) => id !== categoryId)
      : [...selected, categoryId];
    setSelectedCategories(next);
    setWorkspaceCategories(activeProfile.id, activeWorkspace, next);
  };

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
      updateSection(activeProfile.id, activeWorkspace, editingSection.id, {
        name,
        icon: sectionIcon,
        description: sectionDesc,
        tags,
      });
    } else {
      createSection(activeProfile.id, activeWorkspace, {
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
    deleteSection(activeProfile.id, activeWorkspace, section.id);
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
      activeWorkspace,
      ordered.map((s) => s.id),
    );
    sync();
    refresh();
  };

  const handleReset = () => {
    resetWorkspaceCustomization(activeProfile.id);
    sync();
    refresh();
  };

  const activatedCount = useMemo(
    () => activeProfile.workspaces.activated.length,
    [activeProfile],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{def.name} · Workspace Settings</DialogTitle>
          <DialogDescription>
            {def.description} Activate categories, manage custom sections and reset customization.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[55vh] pr-4">
          <div className="flex flex-col gap-6">
            {/* Categories */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Categories</h3>
                <span className="text-xs text-muted-foreground">
                  {selected.length} selected
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {def.categories.map((category) => {
                  const isSelected = selected.includes(category.id);
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => handleToggleCategory(category.id)}
                      className={`rounded-full border px-3 py-1 text-xs transition ${
                        isSelected
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:bg-accent"
                      }`}
                    >
                      {category.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Selected categories filter and shape this workspace's dashboard and search.
              </p>
            </section>

            {/* Custom sections */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Custom Sections</h3>
                <Button size="sm" variant="outline" onClick={openCreateSection}>
                  <Plus className="size-4" />
                  New section
                </Button>
              </div>
              {sections.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
                  No custom sections yet. Create one to organize saved videos and custom URLs.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {sections
                    .sort((a, b) => a.order - b.order)
                    .map((section) => (
                      <div
                        key={section.id}
                        className="flex items-center gap-3 rounded-lg border border-border bg-card/40 p-3"
                      >
                        <div className="flex flex-col gap-1 min-w-0 flex-1">
                          <span className="flex items-center gap-2 text-sm font-medium">
                            <span>{section.icon}</span>
                            {section.name}
                          </span>
                          {section.description && (
                            <span className="line-clamp-1 text-xs text-muted-foreground">
                              {section.description}
                            </span>
                          )}
                          <span className="text-[10px] text-muted-foreground">
                            {section.videoUrls.length} video · {section.tags.length} tags
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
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
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            disabled={section.order >= sections.length - 1}
                            onClick={() => handleMoveSection(section, 1)}
                            aria-label="Move down"
                          >
                            <ChevronDown className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() => openEditSection(section)}
                            aria-label="Edit section"
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 text-destructive hover:text-destructive"
                            onClick={() => handleDeleteSection(section)}
                            aria-label="Delete section"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>

            {/* Workspace activation */}
            <section className="rounded-lg border border-border p-3">
              <h3 className="mb-1 text-sm font-semibold">Workspace status</h3>
              <p className="text-xs text-muted-foreground">
                {activatedCount} of {WORKSPACES[activeWorkspace] ? Object.keys(WORKSPACES).length : 5} workspaces active.
                Switch or activate workspaces from the workspace switcher.
              </p>
            </section>

            {/* Reset */}
            <section className="flex flex-col gap-2 rounded-lg border border-destructive/30 p-3">
              <h3 className="text-sm font-semibold text-destructive">Reset customization</h3>
              <p className="text-xs text-muted-foreground">
                Removes selected categories and custom sections for this workspace in this profile.
                Predefined workspaces remain available.
              </p>
              <Button
                variant="outline"
                className="border-destructive/40 text-destructive hover:bg-destructive/10"
                onClick={handleReset}
              >
                <RotateCcw className="size-4" />
                Reset to defaults
              </Button>
            </section>
          </div>
        </ScrollArea>

        <div className="flex justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>

        {/* Section create/edit dialog */}
        <Dialog open={sectionDialog} onOpenChange={setSectionDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingSection ? "Edit section" : "New custom section"}</DialogTitle>
              <DialogDescription>
                Sections organize saved videos and custom URLs within this workspace.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="section-name">Name</Label>
                <Input
                  id="section-name"
                  value={sectionName}
                  onChange={(e) => setSectionName(e.target.value)}
                  placeholder="e.g. React tutorials"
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
                      className={`rounded-md border px-2 py-1 text-xs transition ${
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
                <Label htmlFor="section-tags">Tags (comma separated)</Label>
                <Input
                  id="section-tags"
                  value={sectionTags}
                  onChange={(e) => setSectionTags(e.target.value)}
                  placeholder="react, frontend, tutorial"
                />
              </div>
              <Button onClick={handleSaveSection}>
                {editingSection ? "Save changes" : "Create section"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
