"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CircleDot,
  KeyRound,
  Pencil,
  Plus,
  Shield,
  ShieldOff,
  Trash2,
  Users,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  canManageApiKeys,
  createProfile,
  deleteProfile,
  getProfile,
  setProfilePin,
  updateProfile,
  verifyProfilePin,
  type Profile,
} from "@/lib/profile-store";
import { ProfileApiKeysDialog } from "@/components/omnvid/profile-api-keys-dialog";

const AVATARS = ["👤", "👑", "🐱", "🐶", "🦊", "🐼", "🦁", "🐸", "🐵", "🐰", "🦉", "🐧"];

export function ProfileManagerDialog() {
  const { account, activeProfile, setActiveProfile, refresh } = useOmnvid();

  const [newName, setNewName] = useState("");
  const [newAvatar, setNewAvatar] = useState("👤");
  const [newIsChild, setNewIsChild] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [error, setError] = useState("");

  const [editing, setEditing] = useState<Profile | null>(null);
  const [editName, setEditName] = useState("");
  const [editAvatar, setEditAvatar] = useState("👤");

  const [pinTarget, setPinTarget] = useState<Profile | null>(null);
  const [pinValue, setPinValue] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinError, setPinError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null);
  const [apiKeysTarget, setApiKeysTarget] = useState<Profile | null>(null);

  useEffect(() => {
    setNewName("");
    setNewAvatar("👤");
    setNewIsChild(false);
    setNewPin("");
    setError("");
  }, [activeProfile.id]);

  useEffect(() => {
    if (pinTarget) {
      setPinValue("");
      setPinConfirm("");
      setPinError("");
    }
  }, [pinTarget]);

  useEffect(() => {
    if (editing) {
      setEditName(editing.name);
      setEditAvatar(editing.avatar);
    }
  }, [editing]);

  const refreshAll = () => {
    refresh();
  };

  const handleCreate = async () => {
    setError("");
    try {
      const profile = await createProfile(account.ownerProfileId, {
        name: newName,
        avatar: newAvatar,
        isChild: newIsChild,
        pin: newPin || undefined,
      });
      setActiveProfile(profile.id);
      setNewName("");
      setNewAvatar("👤");
      setNewIsChild(false);
      setNewPin("");
      refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create profile.");
    }
  };

  const handleSaveEdit = () => {
    if (!editing) return;
    setError("");
    try {
      updateProfile(editing.id, { name: editName, avatar: editAvatar });
      setEditing(null);
      refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile.");
    }
  };

  const handleSetPin = async () => {
    if (!pinTarget) return;
    setPinError("");
    if (!pinValue && !pinConfirm) {
      setPinError("Enter a new PIN to remove the current one.");
      return;
    }
    if (pinValue !== pinConfirm) {
      setPinError("PINs do not match.");
      return;
    }
    if (pinValue.length < 4) {
      setPinError("PIN must be at least 4 characters.");
      return;
    }
    // Verify current PIN if one is already set.
    if (pinTarget.pinHash) {
      const ok = await verifyProfilePin(pinTarget.id, pinValue);
      if (!ok) {
        setPinError("Current PIN is incorrect.");
        return;
      }
    }
    try {
      await setProfilePin(pinTarget.id, pinValue);
      setPinTarget(null);
      refreshAll();
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "Failed to set PIN.");
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    try {
      deleteProfile(deleteTarget.id);
      if (activeProfile.id === deleteTarget.id) {
        setActiveProfile(account.ownerProfileId);
      }
      setDeleteTarget(null);
      refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete profile.");
      setDeleteTarget(null);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex h-full flex-col overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg leading-none font-semibold">
            <Users className="size-5" />
            Family Management
          </h2>
          <p className="text-muted-foreground text-sm">
            Create, edit, protect and restrict family profiles. Click <strong>Switch</strong> to
            make a profile the active one you are browsing with.
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {account.profiles.map((profile) => (
            <div
              key={profile.id}
              className="flex items-center gap-3 rounded-lg border border-border bg-card/40 p-3"
            >
              <Avatar className="size-9">
                <AvatarFallback className="text-base">{profile.avatar}</AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0">
                <span className="flex items-center gap-2 text-sm font-medium">
                  {profile.name}
                  {profile.id === account.ownerProfileId && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                      Owner
                    </span>
                  )}
                  {profile.isChild && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] uppercase text-amber-600">
                      Child
                    </span>
                  )}
                  {profile.pinHash && (
                    <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                      <KeyRound className="size-3" /> PIN
                    </span>
                  )}
                </span>
                <span className="text-xs text-muted-foreground">
                  {profile.isChild
                    ? "Restrictions active — adult content and PIN locks enforced"
                    : "Standard profile"}
                </span>
              </div>
              <div className="ml-auto flex items-center gap-1">
                {profile.id === activeProfile.id ? (
                  <span className="flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-[10px] font-medium text-primary">
                    <CircleDot className="size-3" />
                    Active
                  </span>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1 px-2 text-xs font-medium text-primary hover:bg-primary/10"
                    onClick={() => {
                      setActiveProfile(profile.id);
                    }}
                    aria-label={`Switch to ${profile.name}`}
                    title={`Switch to ${profile.name}`}
                  >
                    Switch
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  onClick={() => setEditing(profile)}
                  aria-label="Edit profile"
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  onClick={() =>
                    setPinTarget(profile)
                  }
                  aria-label="Set PIN"
                >
                  <KeyRound className="size-4" />
                </Button>
                {canManageApiKeys(profile) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => setApiKeysTarget(profile)}
                    aria-label="API keys"
                    title="Provider API keys"
                  >
                    <KeyRound className="size-4" />
                  </Button>
                )}
                {profile.id !== account.ownerProfileId && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-destructive hover:text-destructive"
                    onClick={() => setDeleteTarget(profile)}
                    aria-label="Delete profile"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="rounded-lg border border-dashed border-border p-4">
          <h3 className="mb-3 text-sm font-semibold">Add a new profile</h3>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="profile-name">Name</Label>
              <Input
                id="profile-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Alex"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Avatar</Label>
              <div className="flex flex-wrap gap-1.5">
                {AVATARS.map((avatar) => (
                  <button
                    key={avatar}
                    type="button"
                    onClick={() => setNewAvatar(avatar)}
                    className={`size-8 rounded-md border text-sm transition ${
                      newAvatar === avatar
                        ? "border-primary bg-primary/10"
                        : "border-border hover:bg-accent"
                    }`}
                  >
                    {avatar}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={newIsChild}
                onChange={(e) => setNewIsChild(e.target.checked)}
                className="size-4 rounded"
              />
              Mark as child (restrictions enforced)
            </label>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="profile-pin">PIN (optional)</Label>
              <Input
                id="profile-pin"
                type="password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="At least 4 characters"
              />
            </div>
            <Button onClick={handleCreate} className="self-start">
              <Plus className="size-4" />
              Add profile
            </Button>
          </div>
        </div>

        <div className="border-t border-border px-5 py-3">
          <span className="text-xs text-muted-foreground">
            {account.profiles.length} profile{account.profiles.length !== 1 ? "s" : ""} · click Switch to browse as a profile
          </span>
        </div>

        {/* Edit profile dialog */}
        <Dialog open={Boolean(editing)} onOpenChange={(v) => !v && setEditing(null)}>
          <DialogContent>
            <DialogHeader>
              <h2 className="text-lg leading-none font-semibold">Edit profile</h2>
            </DialogHeader>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-name">Name</Label>
                <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Avatar</Label>
                <div className="flex flex-wrap gap-1.5">
                  {AVATARS.map((avatar) => (
                    <button
                      key={avatar}
                      type="button"
                      onClick={() => setEditAvatar(avatar)}
                      className={`size-8 rounded-md border text-sm transition ${
                        editAvatar === avatar
                          ? "border-primary bg-primary/10"
                          : "border-border hover:bg-accent"
                      }`}
                    >
                      {avatar}
                    </button>
                  ))}
                </div>
              </div>
              <Button onClick={handleSaveEdit}>Save changes</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* PIN dialog */}
        <Dialog open={Boolean(pinTarget)} onOpenChange={(v) => !v && setPinTarget(null)}>
          <DialogContent>
            <DialogHeader>
              <h2 className="flex items-center gap-2 text-lg leading-none font-semibold">
                <KeyRound className="size-5" />
                Set PIN for {pinTarget?.name}
              </h2>
              <p className="text-muted-foreground text-sm">
                The PIN protects this profile and is required for Adult Mode activation.
              </p>
            </DialogHeader>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pin-value">New PIN</Label>
                <Input
                  id="pin-value"
                  type="password"
                  value={pinValue}
                  onChange={(e) => setPinValue(e.target.value)}
                  placeholder="At least 4 characters"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pin-confirm">Confirm PIN</Label>
                <Input
                  id="pin-confirm"
                  type="password"
                  value={pinConfirm}
                  onChange={(e) => setPinConfirm(e.target.value)}
                />
              </div>
              {pinError && <p className="text-sm text-destructive">{pinError}</p>}
              <Button
                onClick={handleSetPin}
                variant={pinTarget?.pinHash ? "secondary" : "default"}
              >
                {pinTarget?.pinHash ? "Update PIN" : "Set PIN"}
              </Button>
              {pinTarget?.pinHash && (
                <Button
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={async () => {
                    await setProfilePin(pinTarget.id, null);
                    setPinTarget(null);
                    refreshAll();
                  }}
                >
                  <ShieldOff className="size-4" />
                  Remove PIN
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Delete confirmation */}
        <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(v) => !v && setDeleteTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <Shield className="size-5 text-destructive" />
                Delete profile?
              </AlertDialogTitle>
              <AlertDialogDescription>
                This permanently removes <strong>{deleteTarget?.name}</strong>, its custom
                sections and library. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                <Check className="size-4" />
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Per-profile provider API keys */}
        <ProfileApiKeysDialog
          profile={apiKeysTarget}
          open={Boolean(apiKeysTarget)}
          onOpenChange={(open) => {
            if (!open) setApiKeysTarget(null);
          }}
          onChange={refreshAll}
        />
      </div>
    </div>
  );
}
