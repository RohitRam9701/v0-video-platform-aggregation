/**
 * OmniVid workspace system.
 *
 * Five master workspaces. Each represents a major purpose and contains
 * multiple related activities as categories — not separate workspaces.
 *
 * Every workspace carries a behaviour config so switching workspaces
 * adapts discovery, ranking, platform priorities and AI instructions
 * while reusing the same shared video infrastructure.
 */

export type WorkspaceId =
  | "education"
  | "professional"
  | "entertainment"
  | "gaming-sports"
  | "general";

export interface WorkspaceCategory {
  id: string;
  label: string;
}

export interface WorkspaceBehavior {
  /** Feed filters shown in this workspace's dashboard. */
  feeds: readonly string[];
  /** Platform ids prioritized when recommending/browsing in this workspace. */
  platformPriority: readonly string[];
  /** Default search strategy hints. */
  searchHints: readonly string[];
  /** AI assistant persona/instructions for this workspace. */
  aiPersona: string;
  /** Whether Adult Mode may exist in this workspace (Entertainment only). */
  adultModeAllowed: boolean;
}

export interface WorkspaceDef {
  id: WorkspaceId;
  name: string;
  shortName: string;
  description: string;
  icon: string; // lucide icon name
  color: string; // tailwind-ish accent color (hex)
  categories: WorkspaceCategory[];
  behavior: WorkspaceBehavior;
}

const DEFAULT_GENERAL_FILTERS = ["trending", "latest", "popular"] as const;

export const WORKSPACES: Record<WorkspaceId, WorkspaceDef> = {
  education: {
    id: "education",
    name: "Education & Learning",
    shortName: "Education",
    description:
      "Learning, teaching, academic study, knowledge acquisition and skill development.",
    icon: "GraduationCap",
    color: "#3b82f6",
    categories: [
      { id: "school", label: "School Education" },
      { id: "university", label: "University & Higher Education" },
      { id: "science", label: "Science" },
      { id: "math", label: "Mathematics" },
      { id: "physics", label: "Physics" },
      { id: "chemistry", label: "Chemistry" },
      { id: "biology", label: "Biology" },
      { id: "computer-science", label: "Computer Science" },
      { id: "languages", label: "Languages" },
      { id: "history", label: "History" },
      { id: "geography", label: "Geography" },
      { id: "competitive-exams", label: "Competitive Examinations" },
      { id: "courses", label: "Courses & Tutorials" },
      { id: "skills", label: "Skill Development" },
      { id: "docs", label: "Educational Documentaries" },
      { id: "research", label: "Academic Research" },
    ],
    behavior: {
      feeds: ["latest", "popular"],
      platformPriority: ["youtube", "dailymotion", "vimeo", "peertube"],
      searchHints: ["lecture", "course", "tutorial", "explained", "study"],
      aiPersona:
        "You are an education assistant. Prioritize learning resources: explain concepts, generate structured notes, quizzes, flashcards and learning paths. Reference videos, transcripts and timestamps.",
      adultModeAllowed: false,
    },
  },

  professional: {
    id: "professional",
    name: "Professional & Business",
    shortName: "Professional",
    description:
      "Corporate work, business, entrepreneurship, management and career development.",
    icon: "Briefcase",
    color: "#6366f1",
    categories: [
      { id: "corporate", label: "Corporate Training" },
      { id: "business", label: "Business" },
      { id: "management", label: "Management" },
      { id: "leadership", label: "Leadership" },
      { id: "marketing", label: "Marketing" },
      { id: "sales", label: "Sales" },
      { id: "finance", label: "Finance" },
      { id: "economics", label: "Economics" },
      { id: "entrepreneurship", label: "Entrepreneurship" },
      { id: "technology", label: "Technology" },
      { id: "industry", label: "Industry Knowledge" },
      { id: "hr", label: "Human Resources" },
      { id: "productivity", label: "Productivity" },
      { id: "communication", label: "Communication" },
      { id: "career", label: "Career Development" },
      { id: "interviews", label: "Interview Preparation" },
      { id: "certifications", label: "Professional Certifications" },
      { id: "workplace", label: "Workplace Skills" },
    ],
    behavior: {
      feeds: ["latest", "popular"],
      platformPriority: ["youtube", "dailymotion", "vimeo"],
      searchHints: ["training", "business", "management", "career", "tutorial"],
      aiPersona:
        "You are a professional knowledge assistant. Prioritize training and industry resources: summarize videos, extract key information, create training notes and knowledge assessments.",
      adultModeAllowed: false,
    },
  },

  entertainment: {
    id: "entertainment",
    name: "Entertainment & Media",
    shortName: "Entertainment",
    description:
      "Movies, series, music, comedy, vlogs, lifestyle and general entertainment.",
    icon: "Clapperboard",
    color: "#ec4899",
    categories: [
      { id: "movies", label: "Movies" },
      { id: "series", label: "Television Series" },
      { id: "web-series", label: "Web Series" },
      { id: "trailers", label: "Trailers" },
      { id: "short-films", label: "Short Films" },
      { id: "animation", label: "Animation" },
      { id: "anime", label: "Anime" },
      { id: "documentaries", label: "Documentaries" },
      { id: "music", label: "Music" },
      { id: "live-music", label: "Live Performances & Concerts" },
      { id: "music-channels", label: "Music Channels" },
      { id: "artist", label: "Artist Discovery" },
      { id: "comedy", label: "Comedy" },
      { id: "standup", label: "Stand-up" },
      { id: "vlogs", label: "Vlogs" },
      { id: "lifestyle", label: "Lifestyle" },
      { id: "fashion", label: "Fashion" },
      { id: "travel", label: "Travel" },
      { id: "food", label: "Food" },
      { id: "culture", label: "Culture" },
      { id: "shows", label: "Entertainment Shows" },
      { id: "trending", label: "Trending Videos" },
      { id: "popular", label: "Popular Videos" },
      { id: "new", label: "New Releases" },
      { id: "country-ent", label: "Country-wise Entertainment" },
    ],
    behavior: {
      feeds: ["trending", "latest", "popular", "shorts"],
      platformPriority: [
        "youtube",
        "dailymotion",
        "vimeo",
        "odysee",
        "rumble",
        "bilibili",
        "niconico",
      ],
      searchHints: ["movie", "series", "music", "comedy", "vlog", "trending"],
      aiPersona:
        "You are an entertainment assistant. Prioritize entertainment discovery: recommend watchlists, related videos and personalized feeds.",
      adultModeAllowed: true,
    },
  },

  "gaming-sports": {
    id: "gaming-sports",
    name: "Gaming & Sports",
    shortName: "Gaming & Sports",
    description:
      "Gaming: PC, console, mobile, esports and reviews. Sports: indoor, outdoor, tournaments, highlights and training.",
    icon: "Gamepad2",
    color: "#22c55e",
    categories: [
      { id: "gameplay", label: "Gameplay" },
      { id: "walkthroughs", label: "Walkthroughs" },
      { id: "reviews", label: "Game Reviews" },
      { id: "gaming-news", label: "Gaming News" },
      { id: "esports", label: "Esports" },
      { id: "game-dev", label: "Game Development" },
      { id: "pc", label: "PC Gaming" },
      { id: "console", label: "Console Gaming" },
      { id: "mobile", label: "Mobile Gaming" },
      { id: "football", label: "Football" },
      { id: "cricket", label: "Cricket" },
      { id: "basketball", label: "Basketball" },
      { id: "tennis", label: "Tennis" },
      { id: "other-sports", label: "Other Sports" },
      { id: "highlights", label: "Match Highlights" },
      { id: "sports-news", label: "Sports News" },
      { id: "training", label: "Training & Tutorials" },
      { id: "board-games", label: "Board & Traditional Games" },
      { id: "fitness", label: "Fitness & Competitions" },
    ],
    behavior: {
      feeds: ["trending", "latest", "live", "popular"],
      platformPriority: ["youtube", "twitch", "dailymotion", "odysee"],
      searchHints: ["gameplay", "walkthrough", "highlights", "esports", "review"],
      aiPersona:
        "You are a gaming and sports assistant. Prioritize gameplay, highlights, reviews and tournament coverage.",
      adultModeAllowed: false,
    },
  },

  general: {
    id: "general",
    name: "General & Discovery",
    shortName: "General",
    description:
      "Flexible everyday video discovery across all areas without a specific context.",
    icon: "Compass",
    color: "#64748b",
    categories: [
      { id: "trending", label: "Trending" },
      { id: "popular", label: "Popular" },
      { id: "recent", label: "Recently Added" },
      { id: "general", label: "General Videos" },
      { id: "discover", label: "Discover" },
      { id: "interests", label: "Personal Interests" },
      { id: "recommended", label: "Recommended" },
      { id: "saved", label: "Saved Videos" },
      { id: "misc", label: "Miscellaneous" },
    ],
    behavior: {
      feeds: DEFAULT_GENERAL_FILTERS,
      platformPriority: ["youtube", "dailymotion", "vimeo", "odysee", "rumble"],
      searchHints: [],
      aiPersona:
        "You are a general video discovery assistant. Provide broad, flexible recommendations and help organize everyday viewing.",
      adultModeAllowed: false,
    },
  },
};

export const WORKSPACE_ORDER: WorkspaceId[] = [
  "education",
  "professional",
  "entertainment",
  "gaming-sports",
  "general",
];

export function workspaceDef(id: WorkspaceId): WorkspaceDef {
  return WORKSPACES[id];
}

export function workspaceById(id: string): WorkspaceDef | undefined {
  return (WORKSPACES as Record<string, WorkspaceDef>)[id];
}

export function isWorkspaceId(value: string): value is WorkspaceId {
  return Object.prototype.hasOwnProperty.call(WORKSPACES, value);
}

/** All category ids across every workspace (for universal search/filtering). */
export function allCategoryIds(): string[] {
  return WORKSPACE_ORDER.flatMap((id) => WORKSPACES[id].categories.map((c) => c.id));
}
