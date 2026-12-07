// Central, server-side permission rules. UI hiding is never the enforcement.
import { getWorkspace, kindAllows, type ProfileKind } from "./workspaces"

export interface ActorProfile {
  id: string
  accountId: string
  kind: ProfileKind
  role: "owner" | "member"
}

export class PermissionError extends Error {
  status: number
  constructor(message: string, status = 403) { super(message); this.status = status }
}

export const canManageProfiles = (p: ActorProfile) => p.role === "owner" && p.kind === "adult"
export const canAddCustomVideos = (p: ActorProfile) => p.kind !== "child"
export const canUseWorkspace = (p: ActorProfile, workspaceId: string) => {
  const ws = getWorkspace(workspaceId)
  return !!ws && kindAllows(p.kind, ws)
}

export function assertManageProfiles(p: ActorProfile) {
  if (!canManageProfiles(p)) throw new PermissionError("Only an adult owner profile can manage profiles")
}
export function assertWorkspace(p: ActorProfile, workspaceId: string) {
  if (!getWorkspace(workspaceId)) throw new PermissionError("Unknown workspace", 404)
  if (!canUseWorkspace(p, workspaceId)) throw new PermissionError("This profile cannot access that workspace")
}
export function assertAddVideos(p: ActorProfile) {
  if (!canAddCustomVideos(p)) throw new PermissionError("Child profiles cannot add custom videos")
}
