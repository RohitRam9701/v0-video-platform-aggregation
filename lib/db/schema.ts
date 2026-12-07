import { pgTable, text, integer, boolean, timestamp, uniqueIndex, index, primaryKey } from "drizzle-orm/pg-core"

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID())

export const accounts = pgTable("accounts", {
  id: id(),
  clerkUserId: text("clerk_user_id").notNull().unique(),
  email: text("email"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

export const profiles = pgTable("profiles", {
  id: id(),
  accountId: text("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  avatar: text("avatar").notNull().default("🙂"),
  kind: text("kind").$type<"adult" | "teen" | "child">().notNull().default("adult"),
  role: text("role").$type<"owner" | "member">().notNull().default("member"),
  pinHash: text("pin_hash"),
  failedPinAttempts: integer("failed_pin_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until"),
  activeWorkspace: text("active_workspace").notNull().default("general"),
  adultEnabled: boolean("adult_enabled").notNull().default(false),
  adultPinHash: text("adult_pin_hash"),
  adultFailedAttempts: integer("adult_failed_attempts").notNull().default(0),
  adultLockedUntil: timestamp("adult_locked_until"),
  adultBirthDate: text("adult_birth_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [index("profiles_account_idx").on(t.accountId)])

export const profileWorkspaces = pgTable("profile_workspaces", {
  profileId: text("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  workspaceId: text("workspace_id").notNull(),
  enabled: boolean("enabled").notNull().default(true),
}, (t) => [primaryKey({ columns: [t.profileId, t.workspaceId] })])

export const sections = pgTable("sections", {
  id: id(),
  profileId: text("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  workspaceId: text("workspace_id").notNull(),
  name: text("name").notNull(),
  position: integer("position").notNull().default(0),
  hidden: boolean("hidden").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [index("sections_profile_ws_idx").on(t.profileId, t.workspaceId)])

// Shared video library: one row per canonical URL across all users.
export const videos = pgTable("videos", {
  id: id(),
  canonicalUrl: text("canonical_url").notNull().unique(),
  provider: text("provider").notNull(),
  providerVideoId: text("provider_video_id"),
  title: text("title").notNull(),
  channel: text("channel"),
  thumbnail: text("thumbnail"),
  embedUrl: text("embed_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

export const workspaceItems = pgTable("workspace_items", {
  id: id(),
  profileId: text("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  workspaceId: text("workspace_id").notNull(),
  sectionId: text("section_id").references(() => sections.id, { onDelete: "set null" }),
  videoId: text("video_id").notNull().references(() => videos.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [uniqueIndex("items_unique").on(t.profileId, t.workspaceId, t.videoId)])
