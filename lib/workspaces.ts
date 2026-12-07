// Config-driven master workspaces. Add/remove entries here to change the set;
// nothing else in the app hard-codes workspace ids.
export type ProfileKind = "adult" | "teen" | "child"

export interface WorkspaceCategory {
  id: string
  label: string
  /** Search query used to populate the category from the video APIs. */
  query: string
}

export interface WorkspaceDef {
  id: string
  name: string
  description: string
  /** Lowest profile kind allowed. child < teen < adult. */
  minKind: ProfileKind
  categories: WorkspaceCategory[]
}

const cat = (id: string, label: string, query = label): WorkspaceCategory => ({ id, label, query })

export const WORKSPACES: WorkspaceDef[] = [
  {
    id: "education",
    name: "Education & Learning",
    description: "Courses, lectures, science, languages, coding and exam prep.",
    minKind: "child",
    categories: [
      cat("science", "Science"), cat("math", "Mathematics"), cat("coding", "Coding & Tech", "programming tutorial"),
      cat("languages", "Languages", "learn language"), cat("history", "History"), cat("exams", "Exam Prep", "exam preparation"),
    ],
  },
  {
    id: "professional",
    name: "Professional & Business",
    description: "Business, finance, careers, marketing and productivity.",
    minKind: "teen",
    categories: [
      cat("business", "Business"), cat("finance", "Finance"), cat("marketing", "Marketing"),
      cat("career", "Career", "career advice"), cat("productivity", "Productivity"), cat("startups", "Startups"),
    ],
  },
  {
    id: "entertainment",
    name: "Entertainment & Media",
    description: "Music, movies, comedy, shows and creators.",
    minKind: "child",
    categories: [
      cat("music", "Music"), cat("movies", "Movies", "movie trailers"), cat("comedy", "Comedy"),
      cat("shows", "TV & Shows", "tv show"), cat("anime", "Anime & Animation", "animation"), cat("podcasts", "Podcasts"),
    ],
  },
  {
    id: "gaming-sports",
    name: "Gaming & Sports",
    description: "Games, esports, cricket, football and live action.",
    minKind: "teen",
    categories: [
      cat("gaming", "Gaming"), cat("esports", "Esports"), cat("cricket", "Cricket"),
      cat("football", "Football"), cat("fitness", "Fitness"), cat("highlights", "Match Highlights"),
    ],
  },
  {
    id: "general",
    name: "General & Discovery",
    description: "Trending, news, documentaries and everything else.",
    minKind: "child",
    categories: [
      cat("news", "News"), cat("documentary", "Documentaries"), cat("travel", "Travel"),
      cat("food", "Food"), cat("diy", "DIY & How-to", "diy how to"), cat("tech-news", "Tech Reviews", "tech review"),
    ],
  },
]

const RANK: Record<ProfileKind, number> = { child: 0, teen: 1, adult: 2 }

export const getWorkspace = (id: string) => WORKSPACES.find((w) => w.id === id)
export const isWorkspaceId = (id: string) => WORKSPACES.some((w) => w.id === id)
export const kindAllows = (kind: ProfileKind, ws: WorkspaceDef) => RANK[kind] >= RANK[ws.minKind]
export const allowedWorkspaces = (kind: ProfileKind) => WORKSPACES.filter((w) => kindAllows(kind, w))
