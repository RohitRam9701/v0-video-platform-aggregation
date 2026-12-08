/**
 * OmniVid category navigation.
 *
 * Replaces the former 5-workspace system. The category navigation IS the
 * single, unified way to browse video content: a rail of subject categories
 * (Education & Learning, Science & Technology, …), each expanding into
 * subcategories and related topics. Users can add their own custom categories
 * (and subcategories/topics) via the "Custom" builder — the category rail
 * itself is the workspace, so there is no separate workspace-switching step.
 *
 * Built-in categories are static. Custom categories are per-profile and
 * persisted in localStorage, so each profile keeps its own navigation.
 */

export interface CategoryTopic {
  name: string;
}

export interface CategorySubcategory {
  id: string;
  name: string;
  topics: string[];
}

export interface CategorySubject {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  subcategories: CategorySubcategory[];
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function build(
  name: string,
  icon: string,
  color: string,
  description: string,
  rows: Array<[string, string[]]>,
): CategorySubject {
  return {
    id: slug(name),
    name,
    icon,
    color,
    description,
    subcategories: rows.map(([subName, topics]) => ({
      id: slug(`${slug(name)}-${subName}`),
      name: subName,
      topics,
    })),
  };
}

/**
 * The 17 built-in subject categories. Each expands into subcategories, and
 * each subcategory lists related topics — the browse-by-subject navigation.
 */
export const CATEGORIES: CategorySubject[] = [
  build(
    "Education & Learning",
    "📚",
    "#3b82f6",
    "Learning, teaching, academic study and skill development.",
    [
      ["School Education", ["Primary Education", "Secondary Education", "Higher Secondary"]],
      ["Higher Education", ["Undergraduate", "Postgraduate", "Doctoral Studies"]],
      ["Competitive Examinations", ["Government Exams", "Entrance Exams", "Professional Certifications"]],
      ["Online Learning", ["Courses", "Tutorials", "Lectures", "Study Materials"]],
      ["Languages", ["English", "Indian Languages", "Foreign Languages", "Linguistics"]],
      ["Research & Academia", ["Academic Research", "Case Studies", "Research Papers", "Educational Documentaries"]],
    ],
  ),
  build(
    "Science & Technology",
    "🔬",
    "#06b6d4",
    "Science, computing, engineering and emerging technology.",
    [
      ["Science", ["Physics", "Chemistry", "Biology", "Mathematics", "Astronomy", "Geology"]],
      ["Technology", ["Information Technology", "Artificial Intelligence", "Robotics", "Cybersecurity", "Electronics", "Telecommunications"]],
      ["Computing", ["Programming", "Software Development", "Web Development", "Data Science", "Computer Hardware", "Operating Systems"]],
      ["Engineering", ["Mechanical", "Civil", "Electrical", "Electronics", "Aerospace", "Chemical"]],
    ],
  ),
  build(
    "Lifestyle & Personal Development",
    "🧠",
    "#8b5cf6",
    "Mind, self-improvement, relationships and everyday living.",
    [
      ["Psychology", ["Human Behaviour", "Cognitive Psychology", "Emotional Intelligence", "Relationships", "Mental Well-being"]],
      ["Philosophy", ["Ethics", "Logic", "Critical Thinking", "Existentialism", "Humanism"]],
      ["Spirituality", ["Meditation", "Mindfulness", "Self-awareness", "Consciousness", "Inner Development"]],
      ["Personal Development", ["Self-improvement", "Productivity", "Communication", "Confidence", "Motivation"]],
      ["Relationships & Family", ["Dating", "Marriage", "Parenting", "Friendship", "Family Life"]],
      ["Daily Lifestyle", ["Daily Routines", "Minimalism", "Home Organisation", "Personal Experiences", "Life Advice"]],
    ],
  ),
  build(
    "Health, Fitness & Well-being",
    "❤️",
    "#ef4444",
    "Physical and mental health, fitness and nutrition.",
    [
      ["Physical Health", ["General Health", "Preventive Care", "Anatomy", "Diseases & Conditions", "Healthcare Awareness"]],
      ["Mental Health", ["Stress Management", "Emotional Well-being", "Mental Health Awareness"]],
      ["Fitness", ["Gym", "Strength Training", "Cardio", "Bodybuilding", "Exercise"]],
      ["Nutrition", ["Diet", "Food Nutrition", "Vegan Nutrition", "Healthy Eating"]],
      ["Sports Fitness", ["Athletic Training", "Flexibility", "Endurance", "Recovery"]],
    ],
  ),
  build(
    "Business, Finance & Economics",
    "💼",
    "#6366f1",
    "Business, money, economics and careers.",
    [
      ["Business", ["Entrepreneurship", "Startups", "Business Management", "Marketing", "Sales", "E-commerce"]],
      ["Finance", ["Personal Finance", "Banking", "Investment", "Stock Market", "Insurance", "Cryptocurrency"]],
      ["Economics", ["Microeconomics", "Macroeconomics", "Global Economy", "Economic Policies"]],
      ["Careers & Employment", ["Job Search", "Interviews", "Career Guidance", "Workplace Skills", "Remote Work"]],
    ],
  ),
  build(
    "Professional & Corporate",
    "🏢",
    "#6366f1",
    "Corporate work, professional skills and industry knowledge.",
    [
      ["Corporate World", ["Corporate Culture", "Leadership", "Management", "Human Resources", "Workplace Communication"]],
      ["Professional Skills", ["Project Management", "Team Management", "Problem-solving", "Business Communication"]],
      ["Industry Knowledge", ["IT Industry", "Manufacturing", "Banking Industry", "Healthcare Industry", "Media Industry"]],
      ["Professional Development", ["Certifications", "Technical Training", "Industry Trends", "Professional Networking"]],
    ],
  ),
  build(
    "Entertainment & Media",
    "🎬",
    "#ec4899",
    "Movies, series, music, comedy and general entertainment.",
    [
      ["Movies & Films", ["Action", "Comedy", "Drama", "Romance", "Thriller", "Horror", "Science Fiction", "Fantasy", "Documentary"]],
      ["Television", ["TV Shows", "Web Series", "Reality Shows", "Talk Shows", "TV Episodes"]],
      ["Comedy & Humour", ["Stand-up Comedy", "Sketch Comedy", "Roasting", "Parody", "Memes", "Funny Clips"]],
      ["Music", ["Songs", "Music Videos", "Live Performances", "Instrumental", "Music Production"]],
      ["Animation", ["Anime", "Cartoons", "Animated Films", "Animated Series"]],
      ["Celebrity & Pop Culture", ["Celebrity Interviews", "Fan Content", "Entertainment News", "Pop Culture"]],
    ],
  ),
  build(
    "Gaming & Sports",
    "🎮",
    "#22c55e",
    "Gaming across platforms and sports of all kinds.",
    [
      ["Gaming", ["PC Gaming", "Console Gaming", "Mobile Gaming", "Online Gaming", "Offline Gaming", "Game Reviews", "Gameplay", "Game Development", "Esports"]],
      ["Indoor Sports & Games", ["Chess", "Table Tennis", "Badminton", "Indoor Cricket", "Board Games", "Card Games"]],
      ["Outdoor Sports", ["Cricket", "Football", "Basketball", "Tennis", "Hockey", "Athletics", "Swimming"]],
      ["Adventure & Extreme Sports", ["Cycling", "Mountaineering", "Skateboarding", "Surfing", "Martial Arts"]],
      ["Sports Media", ["Live Matches", "Highlights", "Player Interviews", "Sports Analysis", "Sports News"]],
    ],
  ),
  build(
    "News, Politics & Current Affairs",
    "📰",
    "#0ea5e9",
    "News, government, law and society.",
    [
      ["News", ["National News", "International News", "Local News", "Breaking News", "Investigative Journalism"]],
      ["Politics", ["Government", "Elections", "Political Parties", "Public Policy", "Political Analysis"]],
      ["Law & Justice", ["Legal Education", "Courts", "Constitutional Law", "Human Rights", "Criminal Justice"]],
      ["Society", ["Social Issues", "Social Reform", "Education Systems", "Public Awareness", "Community Development"]],
    ],
  ),
  build(
    "Arts, Culture & Creativity",
    "🎨",
    "#d946ef",
    "Art, performance, literature, culture and design.",
    [
      ["Visual Arts", ["Painting", "Drawing", "Photography", "Sculpture", "Digital Art"]],
      ["Performing Arts", ["Theatre", "Dance", "Acting", "Stage Performances"]],
      ["Literature", ["Books", "Poetry", "Storytelling", "Creative Writing"]],
      ["Culture & Heritage", ["History", "Traditions", "Languages", "Cultural Practices", "Archaeology"]],
      ["Design", ["Graphic Design", "UI/UX Design", "Fashion Design", "Interior Design", "Architecture"]],
    ],
  ),
  build(
    "Food & Cooking",
    "🍳",
    "#f97316",
    "Recipes, food culture and food entertainment.",
    [
      ["Cooking", ["Recipes", "Home Cooking", "Professional Cooking", "Baking", "Grilling"]],
      ["Food Culture", ["Street Food", "Regional Cuisine", "International Cuisine", "Traditional Food"]],
      ["Food Entertainment", ["Food Challenges", "Food Reviews", "Food Vlogging", "Restaurant Experiences"]],
      ["Food Knowledge", ["Ingredients", "Food Science", "Food Preservation", "Nutrition"]],
    ],
  ),
  build(
    "Travel, Tourism & Places",
    "🌍",
    "#14b8a6",
    "Travel, tourism, geography and transportation.",
    [
      ["Travel", ["Domestic Travel", "International Travel", "Solo Travel", "Family Travel", "Adventure Travel"]],
      ["Tourism", ["Tourist Attractions", "Hotels & Resorts", "Travel Guides", "Travel Planning"]],
      ["Geography & Places", ["Countries", "Cities", "Villages", "Landmarks", "Natural Locations"]],
      ["Transportation", ["Aviation", "Railways", "Road Travel", "Public Transport", "Shipping"]],
    ],
  ),
  build(
    "Nature, Environment & Animals",
    "🌿",
    "#16a34a",
    "Nature, the environment, animals and agriculture.",
    [
      ["Nature", ["Forests", "Mountains", "Oceans", "Rivers", "Wildlife"]],
      ["Environment", ["Climate Change", "Global Warming", "Pollution", "Conservation", "Sustainability"]],
      ["Animals", ["Mammals", "Birds", "Reptiles", "Marine Animals", "Pets"]],
      ["Agriculture", ["Farming", "Gardening", "Organic Agriculture", "Animal Husbandry", "Agricultural Technology"]],
    ],
  ),
  build(
    "Automotive & Vehicles",
    "🚗",
    "#64748b",
    "Cars, motorcycles, commercial vehicles and mobility.",
    [
      ["Cars", ["Reviews", "Comparisons", "Maintenance", "Modifications"]],
      ["Motorcycles", ["Bike Reviews", "Riding", "Repairs", "Touring"]],
      ["Commercial Vehicles", ["Trucks", "Buses", "Construction Vehicles"]],
      ["Mobility", ["Electric Vehicles", "Autonomous Vehicles", "Automotive Technology", "Transportation Systems"]],
    ],
  ),
  build(
    "DIY, Practical Skills & Hobbies",
    "🛠️",
    "#a16207",
    "DIY projects, practical skills and hobbies.",
    [
      ["DIY Projects", ["Home Improvement", "Repairs", "Woodworking", "Electronics Projects"]],
      ["Practical Skills", ["First Aid", "Basic Repairs", "Household Skills", "Survival Skills"]],
      ["Hobbies", ["Gardening", "Collecting", "Crafts", "Model Building", "Musical Instruments"]],
      ["Making & Building", ["3D Printing", "Fabrication", "Handicrafts", "Product Making"]],
    ],
  ),
  build(
    "Religion, Beliefs & Traditions",
    "🕊️",
    "#7c3aed",
    "Religions, practices, comparative study and mythology.",
    [
      ["Religions", ["Hinduism", "Buddhism", "Christianity", "Islam", "Sikhism", "Judaism", "Other Religious Traditions"]],
      ["Religious Practices", ["Rituals", "Festivals", "Worship", "Religious Education"]],
      ["Comparative Religion", ["Religious History", "Comparative Studies", "Belief Systems"]],
      ["Mythology & Folklore", ["Indian Mythology", "Greek Mythology", "Norse Mythology", "Folk Tales", "Legends"]],
    ],
  ),
  build(
    "Creators, Vlogs & Online Communities",
    "🎥",
    "#f43f5e",
    "Vlogs, creator content, communities and internet culture.",
    [
      ["Vlogging", ["Daily Vlogs", "Travel Vlogs", "Lifestyle Vlogs", "Family Vlogs"]],
      ["Creator Content", ["Reactions", "Commentary", "Reviews", "Discussions", "Challenges"]],
      ["Online Communities", ["Community Discussions", "Podcasts", "Interviews", "Live Streams"]],
      ["Internet Culture", ["Viral Videos", "Trends", "Memes", "Internet Personalities"]],
    ],
  ),
];

/* -------------------------------- lookups ----------------------------------- */

export function categoryById(id: string): CategorySubject | undefined {
  return CATEGORIES.find((category) => category.id === id);
}

export function subcategoryById(
  categoryId: string,
  subcategoryId: string,
): CategorySubcategory | undefined {
  return categoryById(categoryId)?.subcategories.find((s) => s.id === subcategoryId);
}

/** All category ids (built-in + custom). */
export function allCategoryIds(custom: CategorySubject[] = []): string[] {
  return [...CATEGORIES, ...custom].map((c) => c.id);
}

/* ---------------------------- custom categories ------------------------------ */
/*
 * Custom categories are per-profile. They merge with the built-in categories
 * so the rail shows both. Persisted in localStorage so each profile keeps its
 * own navigation.
 */

export interface StoredCustomCategory extends CategorySubject {
  custom: true;
}

const CUSTOM_KEY = "omnvid.categories.v1";

function readCustom(): Record<string, StoredCustomCategory[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StoredCustomCategory[]>) : {};
  } catch {
    return {};
  }
}

function writeCustom(store: Record<string, StoredCustomCategory[]>): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(store));
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

/** Custom categories for a profile (built-in are always present separately). */
export function getCustomCategories(profileId: string): StoredCustomCategory[] {
  return readCustom()[profileId] ?? [];
}

/** All categories for a profile: built-in followed by custom. */
export function getCategories(profileId: string): CategorySubject[] {
  return [...CATEGORIES, ...getCustomCategories(profileId)];
}

/** Find a category (built-in or custom) by id for a profile. */
export function resolveCategory(
  profileId: string,
  categoryId: string,
): CategorySubject | undefined {
  return getCategories(profileId).find((c) => c.id === categoryId);
}

/** Add a custom category for a profile (empty subcategories). */
export function addCustomCategory(profileId: string, name: string): StoredCustomCategory {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Category name is required.");
  const store = readCustom();
  const list = store[profileId] ?? [];
  const duplicate = [...CATEGORIES, ...list].some(
    (c) => c.name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (duplicate) throw new Error("A category with this name already exists.");
  const category: StoredCustomCategory = {
    id: uid("cat"),
    name: trimmed,
    icon: "✨",
    color: "#64748b",
    description: "A custom category.",
    subcategories: [],
    custom: true,
  };
  list.push(category);
  store[profileId] = list;
  writeCustom(store);
  return category;
}

/** Add a subcategory to a custom category. */
export function addCustomSubcategory(
  profileId: string,
  categoryId: string,
  name: string,
): CategorySubcategory {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Subcategory name is required.");
  const store = readCustom();
  const list = store[profileId] ?? [];
  const category = list.find((c) => c.id === categoryId);
  if (!category) throw new Error("Custom category not found.");
  if (category.subcategories.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
    throw new Error("A subcategory with this name already exists.");
  }
  const subcategory: CategorySubcategory = {
    id: uid("sub"),
    name: trimmed,
    topics: [],
  };
  category.subcategories.push(subcategory);
  writeCustom(store);
  return subcategory;
}

/** Add a topic to a custom subcategory. */
export function addCustomTopic(
  profileId: string,
  categoryId: string,
  subcategoryId: string,
  topic: string,
): void {
  const trimmed = topic.trim();
  if (!trimmed) throw new Error("Topic name is required.");
  const store = readCustom();
  const list = store[profileId] ?? [];
  const category = list.find((c) => c.id === categoryId);
  const subcategory = category?.subcategories.find((s) => s.id === subcategoryId);
  if (!subcategory) throw new Error("Custom subcategory not found.");
  if (!subcategory.topics.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
    subcategory.topics.push(trimmed);
    writeCustom(store);
  }
}

/** Remove a custom category (and its subcategories/topics) for a profile. */
export function removeCustomCategory(profileId: string, categoryId: string): void {
  const store = readCustom();
  const list = store[profileId] ?? [];
  store[profileId] = list.filter((c) => c.id !== categoryId);
  writeCustom(store);
}
