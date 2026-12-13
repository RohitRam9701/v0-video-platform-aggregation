import { isHydrated } from "@/lib/hydration";
/**
 * OmniVid category navigation — four-level hierarchy:
 * Category → Subcategory → Related terms → Sub-related terms.
 *
 * Each subject category expands into subcategories; each subcategory
 * lists related terms; each related term may list sub-related terms
 * (synonyms, specific types, search keywords).
 *
 * Built-in categories are static. Custom categories are per-profile and
 * persisted in localStorage, so each profile keeps its own navigation.
 */

export interface CategoryTopic {
  name: string;
  /** 4th-level terms: synonyms, specific types, search keywords. */
  subRelatedTerms: string[];
}

export interface CategorySubcategory {
  id: string;
  name: string;
  /** 3rd-level: related terms (each may have sub-related terms). */
  topics: CategoryTopic[];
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

/**
 * Builds a CategorySubject from rows of `[subName, [topicName, subRelatedTerms[]]]`.
 */
function build(
  name: string,
  icon: string,
  color: string,
  description: string,
  rows: Array<[string, Array<[string, string[]]>]>,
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
      topics: topics.map(([topicName, subTerms]) => ({
        name: topicName,
        subRelatedTerms: subTerms,
      })),
    })),
  };
}

/** 26 built-in subject categories. */
export const CATEGORIES: CategorySubject[] = [
  build(
    "Education & Learning",
    "📚",
    "#3b82f6",
    "Learning, teaching, academic study and skill development.",
    [
      [
        "School Education",
        [
          ["Primary Education", ["Elementary School", "Grade School"]],
          ["Secondary Education", ["Middle School", "High School"]],
          ["Higher Secondary", ["Senior Secondary", "Class 12"]],
        ],
      ],
      [
        "Higher Education",
        [
          ["Undergraduate", ["Bachelor's Degree", "College"]],
          ["Postgraduate", ["Master's Degree", "Graduate Studies"]],
          ["Doctoral Studies", ["PhD", "Doctorate"]],
        ],
      ],
      [
        "Competitive Examinations",
        [
          ["Government Exams", ["Civil Services", "Public Service"]],
          ["Entrance Exams", ["Admission Tests", "Entrance Tests"]],
          ["Professional Certifications", ["Professional Certs", "License Exams"]],
        ],
      ],
      [
        "Online Learning",
        [
          ["Courses", ["Online Courses", "MOOCs"]],
          ["Tutorials", ["How-to", "Step-by-step"]],
          ["Lectures", ["University Lectures", "Class Lectures"]],
          ["Study Materials", ["Notes", "Study Guides"]],
        ],
      ],
      [
        "Languages",
        [
          ["English", ["English Learning", "ESL"]],
          ["Indian Languages", ["Hindi", "Regional Languages"]],
          ["Foreign Languages", ["Spanish", "French", "German"]],
          ["Linguistics", ["Language Study", "Grammar"]],
        ],
      ],
      [
        "Research & Academia",
        [
          ["Academic Research", ["Scholarly Research", "Academic Papers"]],
          ["Case Studies", ["Business Cases", "Case Analysis"]],
          ["Research Papers", ["Academic Publications", "Journal Papers"]],
          ["Educational Documentaries", ["Learning Documentaries", "Educational Films"]],
        ],
      ],
    ],
  ),
  build(
    "Science & Technology",
    "🔬",
    "#06b6d4",
    "Science, computing, engineering and emerging technology.",
    [
      [
        "Science",
        [
          ["Physics", ["Mechanics", "Thermodynamics", "Quantum Physics"]],
          ["Chemistry", ["Organic Chemistry", "Inorganic Chemistry"]],
          ["Biology", ["Zoology", "Botany", "Genetics"]],
          ["Mathematics", ["Algebra", "Geometry", "Statistics"]],
          ["Astronomy", ["Space Science", "Cosmology"]],
          ["Geology", ["Earth Science", "Rocks & Minerals"]],
        ],
      ],
      [
        "Technology",
        [
          ["Information Technology", ["IT Basics", "Computer Tech"]],
          ["Artificial Intelligence", ["Machine Learning", "Deep Learning", "AI Basics"]],
          ["Robotics", ["Robot Engineering", "Automation"]],
          ["Cybersecurity", ["Network Security", "InfoSec"]],
          ["Electronics", ["Circuits", "Electronic Devices"]],
          ["Telecommunications", ["Communication Tech", "Networks"]],
        ],
      ],
      [
        "Computing",
        [
          ["Programming", ["Coding", "Programming Languages"]],
          ["Software Development", ["App Development", "Software Engineering"]],
          ["Web Development", ["Frontend", "Backend", "Full-stack"]],
          ["Data Science", ["Data Analysis", "Data Visualization"]],
          ["Computer Hardware", ["Hardware Basics", "Computer Components"]],
          ["Operating Systems", ["OS Basics", "System Administration"]],
        ],
      ],
      [
        "Engineering",
        [
          ["Mechanical", ["Mechanical Engineering", "Machine Design"]],
          ["Civil", ["Civil Engineering", "Structural Engineering"]],
          ["Electrical", ["Electrical Engineering", "Power Systems"]],
          ["Electronics", ["Electronic Engineering", "Circuit Design"]],
          ["Aerospace", ["Aeronautics", "Space Engineering"]],
          ["Chemical", ["Chemical Engineering", "Process Engineering"]],
        ],
      ],
    ],
  ),
  build(
    "Lifestyle & Personal Development",
    "🧠",
    "#8b5cf6",
    "Mind, self-improvement, relationships and everyday living.",
    [
      [
        "Psychology",
        [
          ["Human Behaviour", ["Behavioural Science", "Human Behavior"]],
          ["Cognitive Psychology", ["Cognitive Science", "Thinking Skills"]],
          ["Emotional Intelligence", ["EQ", "Emotional Skills"]],
          ["Relationships", ["Dating Advice", "Interpersonal Skills"]],
          ["Mental Well-being", ["Mental Health", "Wellness"]],
        ],
      ],
      [
        "Philosophy",
        [
          ["Ethics", ["Moral Philosophy", "Ethical Principles"]],
          ["Logic", ["Logical Reasoning", "Critical Logic"]],
          ["Critical Thinking", ["Analytical Thinking", "Reasoning Skills"]],
          ["Existentialism", ["Existential Thought", "Philosophy of Being"]],
          ["Humanism", ["Humanist Thought", "Humanist Philosophy"]],
        ],
      ],
      [
        "Spirituality",
        [
          ["Meditation", ["Mindfulness Meditation", "Meditation Techniques"]],
          ["Mindfulness", ["Mindful Living", "Present Moment"]],
          ["Self-awareness", ["Self-Knowledge", "Inner Awareness"]],
          ["Consciousness", ["States of Consciousness", "Mind-Body"]],
          ["Inner Development", ["Personal Growth", "Self-Development"]],
        ],
      ],
      [
        "Personal Development",
        [
          ["Self-improvement", ["Self-Help", "Personal Growth"]],
          ["Productivity", ["Time Management", "Efficiency"]],
          ["Communication", ["Communication Skills", "Verbal Skills"]],
          ["Confidence", ["Self-Confidence", "Self-Esteem"]],
          ["Motivation", ["Inspiration", "Drive"]],
        ],
      ],
      [
        "Relationships & Family",
        [
          ["Dating", ["Relationships", "Dating Tips"]],
          ["Marriage", ["Marriage Advice", "Married Life"]],
          ["Parenting", ["Parenting Tips", "Child Rearing"]],
          ["Friendship", ["Friendship Advice", "Social Bonds"]],
          ["Family Life", ["Family Advice", "Home Life"]],
        ],
      ],
      [
        "Daily Lifestyle",
        [
          ["Daily Routines", ["Routine Building", "Daily Habits"]],
          ["Minimalism", ["Minimal Living", "Simple Living"]],
          ["Home Organisation", ["Home Organization", "Decluttering"]],
          ["Personal Experiences", ["Life Stories", "Personal Journeys"]],
          ["Life Advice", ["Life Tips", "Practical Advice"]],
        ],
      ],
    ],
  ),
  build(
    "Health, Fitness & Well-being",
    "❤️",
    "#ef4444",
    "Physical and mental health, fitness and nutrition.",
    [
      [
        "Physical Health",
        [
          ["General Health", ["Health Basics", "Wellness"]],
          ["Preventive Care", ["Prevention", "Preventive Health"]],
          ["Anatomy", ["Body Anatomy", "Human Body"]],
          ["Diseases & Conditions", ["Illnesses", "Medical Conditions"]],
          ["Healthcare Awareness", ["Health Awareness", "Medical Awareness"]],
        ],
      ],
      [
        "Mental Health",
        [
          ["Stress Management", ["Stress Relief", "Stress Coping"]],
          ["Emotional Well-being", ["Emotional Health", "Emotional Balance"]],
          ["Mental Health Awareness", ["Mental Wellness", "Mental Health Topics"]],
        ],
      ],
      [
        "Fitness",
        [
          ["Gym", ["Gym Workouts", "Gym Routines"]],
          ["Strength Training", ["Weight Training", "Strength Work"]],
          ["Cardio", ["Cardio Workouts", "Aerobic Exercise"]],
          ["Bodybuilding", ["Bodybuilding Tips", "Muscle Building"]],
          ["Exercise", ["Workout Routines", "Physical Exercise"]],
        ],
      ],
      [
        "Nutrition",
        [
          ["Diet", ["Dieting", "Diet Plans"]],
          ["Food Nutrition", ["Nutrition Basics", "Nutrients"]],
          ["Vegan Nutrition", ["Vegan Diet", "Plant-based Nutrition"]],
          ["Healthy Eating", ["Healthy Diet", "Eating Well"]],
        ],
      ],
      [
        "Sports Fitness",
        [
          ["Athletic Training", ["Athlete Training", "Sports Training"]],
          ["Flexibility", ["Flexibility Training", "Stretching"]],
          ["Endurance", ["Endurance Training", "Stamina Building"]],
          ["Recovery", ["Recovery Methods", "Post-workout Recovery"]],
        ],
      ],
    ],
  ),
  build(
    "Business, Finance & Economics",
    "💼",
    "#6366f1",
    "Business, money, economics and careers.",
    [
      [
        "Business",
        [
          ["Entrepreneurship", ["Starting a Business", "Entrepreneur Skills"]],
          ["Startups", ["Startup Advice", "Startup Growth"]],
          ["Business Management", ["Business Leadership", "Management Skills"]],
          ["Marketing", ["Digital Marketing", "Marketing Strategy"]],
          ["Sales", ["Sales Techniques", "Selling Skills"]],
          ["E-commerce", ["Online Business", "E-commerce Tips"]],
        ],
      ],
      [
        "Finance",
        [
          ["Personal Finance", ["Personal Money", "Financial Planning"]],
          ["Banking", ["Banking Basics", "Bank Services"]],
          ["Investment", ["Investing", "Investment Strategy"]],
          ["Stock Market", ["Stock Trading", "Market Investment"]],
          ["Insurance", ["Insurance Basics", "Insurance Guides"]],
          ["Cryptocurrency", ["Crypto", "Digital Currency"]],
        ],
      ],
      [
        "Economics",
        [
          ["Microeconomics", ["Micro Economy", "Individual Economics"]],
          ["Macroeconomics", ["Macro Economy", "National Economics"]],
          ["Global Economy", ["World Economy", "International Economy"]],
          ["Economic Policies", ["Policy Analysis", "Economic Policy"]],
        ],
      ],
      [
        "Careers & Employment",
        [
          ["Job Search", ["Finding Jobs", "Job Hunting"]],
          ["Interviews", ["Interview Tips", "Interview Preparation"]],
          ["Career Guidance", ["Career Advice", "Career Planning"]],
          ["Workplace Skills", ["Workplace Skills", "Office Skills"]],
          ["Remote Work", ["Working from Home", "Remote Jobs"]],
        ],
      ],
    ],
  ),
  build(
    "Professional & Corporate",
    "🏢",
    "#6366f1",
    "Corporate work, professional skills and industry knowledge.",
    [
      [
        "Corporate World",
        [
          ["Corporate Culture", ["Workplace Culture", "Office Culture"]],
          ["Leadership", ["Leadership Skills", "Leading Teams"]],
          ["Management", ["Management Skills", "Team Management"]],
          ["Human Resources", ["HR Basics", "HR Management"]],
          ["Workplace Communication", ["Office Communication", "Professional Communication"]],
        ],
      ],
      [
        "Professional Skills",
        [
          ["Project Management", ["Project Planning", "PM Skills"]],
          ["Team Management", ["Managing Teams", "Team Leadership"]],
          ["Problem-solving", ["Problem Solving", "Analytical Skills"]],
          ["Business Communication", ["Professional Communication", "Business Writing"]],
        ],
      ],
      [
        "Industry Knowledge",
        [
          ["IT Industry", ["IT Sector", "Tech Industry"]],
          ["Manufacturing", ["Manufacturing Industry", "Industrial Sector"]],
          ["Banking Industry", ["Banking Sector", "Financial Industry"]],
          ["Healthcare Industry", ["Healthcare Sector", "Medical Industry"]],
          ["Media Industry", ["Media Sector", "Entertainment Industry"]],
        ],
      ],
      [
        "Professional Development",
        [
          ["Certifications", ["Professional Certs", "Credential Building"]],
          ["Technical Training", ["Technical Skills", "Skill Development"]],
          ["Industry Trends", ["Trend Analysis", "Market Trends"]],
          ["Professional Networking", ["Networking Skills", "Professional Connections"]],
        ],
      ],
    ],
  ),
  build(
    "Entertainment & Media",
    "🎬",
    "#ec4899",
    "Movies, series, music, comedy and general entertainment.",
    [
      [
        "Movies & Films",
        [
          ["Action", ["Action Movies", "Action Films"]],
          ["Comedy", ["Comedy Films", "Funny Movies"]],
          ["Drama", ["Drama Films", "Dramatic Movies"]],
          ["Romance", ["Romantic Films", "Love Movies"]],
          ["Thriller", ["Thriller Movies", "Suspense Films"]],
          ["Horror", ["Horror Films", "Spooky Movies"]],
          ["Science Fiction", ["Sci-fi Films", "Futuristic Movies"]],
          ["Fantasy", ["Fantasy Films", "Magic Movies"]],
          ["Documentary", ["Documentary Films", "Doc Films"]],
        ],
      ],
      [
        "Television",
        [
          ["TV Shows", ["TV Series", "Shows"]],
          ["Web Series", ["Web Shows", "Online Series"]],
          ["Reality Shows", ["Reality TV", "Reality Programmes"]],
          ["Talk Shows", ["Talk Programmes", "Chat Shows"]],
          ["TV Episodes", ["Episodes", "TV Episodes"]],
        ],
      ],
      [
        "Comedy & Humour",
        [
          ["Stand-up Comedy", ["Stand-up", "Comedy Performances"]],
          ["Sketch Comedy", ["Sketch Shows", "Comedy Sketches"]],
          ["Roasting", ["Roast Shows", "Comedy Roasts"]],
          ["Parody", ["Parody Films", "Spoof Content"]],
          ["Memes", ["Internet Memes", "Funny Memes"]],
          ["Funny Clips", ["Funny Videos", "Comedy Clips"]],
        ],
      ],
      [
        "Music",
        [
          ["Songs", ["Music Tracks", "Vocal Music"]],
          ["Music Videos", ["MVs", "Song Videos"]],
          ["Live Performances", ["Live Music", "Concerts"]],
          ["Instrumental", ["Instrumental Music", "Instrumental Tracks"]],
          ["Music Production", ["Music Making", "Music Production Tips"]],
        ],
      ],
      [
        "Animation",
        [
          ["Anime", ["Japanese Animation", "Anime Shows"]],
          ["Cartoons", ["Western Animation", "Cartoon Shows"]],
          ["Animated Films", ["Animated Movies", "Animated Features"]],
          ["Animated Series", ["Animated Shows", "Animated TV"]],
        ],
      ],
      [
        "Celebrity & Pop Culture",
        [
          ["Celebrity Interviews", ["Celebrity Chats", "Star Interviews"]],
          ["Fan Content", ["Fan Works", "Fan Creations"]],
          ["Entertainment News", ["Entertainment Updates", "Celebrity News"]],
          ["Pop Culture", ["Pop Culture Trends", "Current Trends"]],
        ],
      ],
    ],
  ),
  build(
    "Gaming & Sports",
    "🎮",
    "#22c55e",
    "Gaming across platforms and sports of all kinds.",
    [
      [
        "Gaming",
        [
          ["PC Gaming", ["PC Games", "PC Gaming"]],
          ["Console Gaming", ["Console Games", "PlayStation", "Xbox"]],
          ["Mobile Gaming", ["Mobile Games", "Phone Gaming"]],
          ["Online Gaming", ["Online Games", "Multiplayer"]],
          ["Offline Gaming", ["Single-player", "Offline Games"]],
          ["Game Reviews", ["Game Reviews", "Game Critiques"]],
          ["Gameplay", ["Gameplay Videos", "Let's Play"]],
          ["Game Development", ["Game Dev", "Game Creation"]],
          ["Esports", ["Esports Events", "Competitive Gaming"]],
        ],
      ],
      [
        "Indoor Sports & Games",
        [
          ["Chess", ["Chess Games", "Chess Strategies"]],
          ["Table Tennis", ["Ping Pong", "Table Tennis Matches"]],
          ["Badminton", ["Badminton Matches", "Badminton Play"]],
          ["Indoor Cricket", ["Indoor Cricket", "Cricket Indoors"]],
          ["Board Games", ["Board Game Play", "Tabletop Games"]],
          ["Card Games", ["Card Game Play", "Card Games"]],
        ],
      ],
      [
        "Outdoor Sports",
        [
          ["Cricket", ["Cricket Matches", "Cricket Play"]],
          ["Football", ["Soccer", "Football Matches"]],
          ["Basketball", ["Basketball Matches", "Basketball Play"]],
          ["Tennis", ["Tennis Matches", "Tennis Play"]],
          ["Hockey", ["Hockey Matches", "Field Hockey"]],
          ["Athletics", ["Track & Field", "Athletics Events"]],
          ["Swimming", ["Swimming Lessons", "Swimming Events"]],
        ],
      ],
      [
        "Adventure & Extreme Sports",
        [
          ["Cycling", ["Bicycle Riding", "Cycling Events"]],
          ["Mountaineering", ["Mountain Climbing", "Climbing"]],
          ["Skateboarding", ["Skateboard Tricks", "Skateboarding"]],
          ["Surfing", ["Surfing Waves", "Surfing"]],
          ["Martial Arts", ["Fighting Arts", "Martial Arts Training"]],
        ],
      ],
      [
        "Sports Media",
        [
          ["Live Matches", ["Live Sports", "Live Games"]],
          ["Highlights", ["Sports Highlights", "Match Highlights"]],
          ["Player Interviews", ["Athlete Interviews", "Sports Chats"]],
          ["Sports Analysis", ["Sports Commentary", "Game Analysis"]],
          ["Sports News", ["Sports Updates", "Sports Reports"]],
        ],
      ],
    ],
  ),
  build(
    "News, Politics & Current Affairs",
    "📰",
    "#0ea5e9",
    "News, government, law and society.",
    [
      [
        "News",
        [
          ["National News", ["Country News", "Domestic News"]],
          ["International News", ["World News", "Global News"]],
          ["Local News", ["Regional News", "Local Updates"]],
          ["Breaking News", ["Breaking Stories", "Latest News"]],
          ["Investigative Journalism", ["Investigations", "Journalism"]],
        ],
      ],
      [
        "Politics",
        [
          ["Government", ["Government Affairs", "Governance"]],
          ["Elections", ["Voting", "Election Coverage"]],
          ["Political Parties", ["Party Politics", "Political Groups"]],
          ["Public Policy", ["Policy Making", "Public Policy"]],
          ["Political Analysis", ["Political Commentary", "Policy Analysis"]],
        ],
      ],
      [
        "Law & Justice",
        [
          ["Legal Education", ["Law Studies", "Legal Basics"]],
          ["Courts", ["Court Proceedings", "Legal Courts"]],
          ["Constitutional Law", ["Constitution", "Constitutional Law"]],
          ["Human Rights", ["Rights Advocacy", "Human Rights Issues"]],
          ["Criminal Justice", ["Criminal Law", "Justice System"]],
        ],
      ],
      [
        "Society",
        [
          ["Social Issues", ["Social Problems", "Societal Issues"]],
          ["Social Reform", ["Reform Movements", "Social Change"]],
          ["Education Systems", ["Education Policy", "School Systems"]],
          ["Public Awareness", ["Public Awareness", "Social Awareness"]],
          ["Community Development", ["Community Work", "Development Projects"]],
        ],
      ],
    ],
  ),
  build(
    "Arts, Culture & Creativity",
    "🎨",
    "#d946ef",
    "Art, performance, literature, culture and design.",
    [
      [
        "Visual Arts",
        [
          ["Painting", ["Painting Techniques", "Art Painting"]],
          ["Drawing", ["Drawing Techniques", "Sketching"]],
          ["Photography", ["Photo Techniques", "Photography Tips"]],
          ["Sculpture", ["Sculpture Art", "3D Art"]],
          ["Digital Art", ["Digital Painting", "Digital Creation"]],
        ],
      ],
      [
        "Performing Arts",
        [
          ["Theatre", ["Drama", "Stage Theatre"]],
          ["Dance", ["Dance Performances", "Dance Styles"]],
          ["Acting", ["Acting Techniques", "Performance Acting"]],
          ["Stage Performances", ["Stage Shows", "Live Performances"]],
        ],
      ],
      [
        "Literature",
        [
          ["Books", ["Book Reviews", "Reading"]],
          ["Poetry", ["Poems", "Poetry Reading"]],
          ["Storytelling", ["Storytelling Techniques", "Narrative"]],
          ["Creative Writing", ["Writing Techniques", "Creative Writing Tips"]],
        ],
      ],
      [
        "Culture & Heritage",
        [
          ["History", ["Historical Content", "History Lessons"]],
          ["Traditions", ["Traditional Practices", "Cultural Traditions"]],
          ["Languages", ["Language & Culture", "Linguistic Heritage"]],
          ["Cultural Practices", ["Culture", "Cultural Practices"]],
          ["Archaeology", ["Archaeological Discoveries", "Archaeology"]],
        ],
      ],
      [
        "Design",
        [
          ["Graphic Design", ["Graphic Design Tips", "Design Work"]],
          ["UI/UX Design", ["User Interface", "UX Design"]],
          ["Fashion Design", ["Fashion Design", "Fashion Creation"]],
          ["Interior Design", ["Interior Decor", "Interior Design"]],
          ["Architecture", ["Architectural Design", "Building Design"]],
        ],
      ],
    ],
  ),
  build(
    "Food & Cooking",
    "🍳",
    "#f97316",
    "Recipes, food culture and food entertainment.",
    [
      [
        "Cooking",
        [
          ["Recipes", ["Recipe Tutorials", "Cooking Recipes"]],
          ["Home Cooking", ["Home Cooked Meals", "Home Kitchen"]],
          ["Professional Cooking", ["Pro Cooking", "Chef Cooking"]],
          ["Baking", ["Baking Recipes", "Bakery"]],
          ["Grilling", ["Grilling Techniques", "BBQ"]],
        ],
      ],
      [
        "Food Culture",
        [
          ["Street Food", ["Street Eats", "Street Food Culture"]],
          ["Regional Cuisine", ["Local Cuisine", "Regional Food"]],
          ["International Cuisine", ["Global Cuisine", "World Cuisine"]],
          ["Traditional Food", ["Traditional Recipes", "Traditional Dishes"]],
        ],
      ],
      [
        "Food Entertainment",
        [
          ["Food Challenges", ["Food Challenge Videos", "Eating Challenges"]],
          ["Food Reviews", ["Food Reviews", "Restaurant Reviews"]],
          ["Food Vlogging", ["Food Vlogs", "Food Blogs"]],
          ["Restaurant Experiences", ["Restaurant Visits", "Dining Experiences"]],
        ],
      ],
      [
        "Food Knowledge",
        [
          ["Ingredients", ["Ingredient Guides", "Cooking Ingredients"]],
          ["Food Science", ["Food Chemistry", "Food Science Basics"]],
          ["Food Preservation", ["Preserving Food", "Food Storage"]],
          ["Nutrition", ["Food Nutrition", "Eating Healthy"]],
        ],
      ],
    ],
  ),
  build(
    "Travel, Tourism & Places",
    "🌍",
    "#14b8a6",
    "Travel, tourism, geography and transportation.",
    [
      [
        "Travel",
        [
          ["Domestic Travel", ["Home Country Travel", "Domestic Trips"]],
          ["International Travel", ["Overseas Travel", "Global Travel"]],
          ["Solo Travel", ["Solo Trips", "Traveling Alone"]],
          ["Family Travel", ["Family Trips", "Traveling with Kids"]],
          ["Adventure Travel", ["Adventure Trips", "Thrill Travel"]],
        ],
      ],
      [
        "Tourism",
        [
          ["Tourist Attractions", ["Places to Visit", "Tourist Spots"]],
          ["Hotels & Resorts", ["Hotel Reviews", "Resort Stays"]],
          ["Travel Guides", ["Travel Tips", "Trip Guides"]],
          ["Travel Planning", ["Trip Planning", "Travel Advice"]],
        ],
      ],
      [
        "Geography & Places",
        [
          ["Countries", ["Country Facts", "World Countries"]],
          ["Cities", ["City Guides", "City Tours"]],
          ["Villages", ["Village Life", "Rural Places"]],
          ["Landmarks", ["Famous Landmarks", "Historic Sites"]],
          ["Natural Locations", ["Natural Places", "Scenic Spots"]],
        ],
      ],
      [
        "Transportation",
        [
          ["Aviation", ["Air Travel", "Airplanes"]],
          ["Railways", ["Train Travel", "Railway Trips"]],
          ["Road Travel", ["Road Trips", "Driving Travel"]],
          ["Public Transport", ["Bus & Metro", "Public Transit"]],
          ["Shipping", ["Sea Travel", "Cruise Travel"]],
        ],
      ],
    ],
  ),
  build(
    "Nature, Environment & Animals",
    "🌿",
    "#16a34a",
    "Nature, the environment, animals and agriculture.",
    [
      [
        "Nature",
        [
          ["Forests", ["Woodland", "Forest Life"]],
          ["Mountains", ["Mountain Ranges", "Peaks"]],
          ["Oceans", ["Sea Life", "Ocean Environments"]],
          ["Rivers", ["River Ecosystems", "Waterways"]],
          ["Wildlife", ["Wild Animals", "Wildlife Films"]],
        ],
      ],
      [
        "Environment",
        [
          ["Climate Change", ["Climate Issues", "Global Warming"]],
          ["Global Warming", ["Warming Effects", "Climate Impact"]],
          ["Pollution", ["Environmental Pollution", "Pollution Issues"]],
          ["Conservation", ["Nature Conservation", "Conservation Work"]],
          ["Sustainability", ["Sustainable Living", "Green Living"]],
        ],
      ],
      [
        "Animals",
        [
          ["Mammals", ["Mammal Species", "Mammal Life"]],
          ["Birds", ["Bird Species", "Avian Life"]],
          ["Reptiles", ["Reptile Species", "Reptile Life"]],
          ["Marine Animals", ["Sea Creatures", "Ocean Animals"]],
          ["Pets", ["Pet Care", "Domestic Animals"]],
        ],
      ],
      [
        "Agriculture",
        [
          ["Farming", ["Farm Work", "Agricultural Farming"]],
          ["Gardening", ["Garden Care", "Home Gardening"]],
          ["Organic Agriculture", ["Organic Farming", "Natural Farming"]],
          ["Animal Husbandry", ["Livestock Care", "Animal Raising"]],
          ["Agricultural Technology", ["Agri-tech", "Farm Technology"]],
        ],
      ],
    ],
  ),
  build(
    "Automotive & Vehicles",
    "🚗",
    "#64748b",
    "Cars, motorcycles, commercial vehicles and mobility.",
    [
      [
        "Cars",
        [
          ["Reviews", ["Car Reviews", "Vehicle Reviews"]],
          ["Comparisons", ["Car Comparisons", "Vehicle Comparisons"]],
          ["Maintenance", ["Car Care", "Vehicle Maintenance"]],
          ["Modifications", ["Car Mods", "Vehicle Upgrades"]],
        ],
      ],
      [
        "Motorcycles",
        [
          ["Bike Reviews", ["Motorcycle Reviews", "Bike Reviews"]],
          ["Riding", ["Motorcycle Riding", "Bike Riding"]],
          ["Repairs", ["Bike Repair", "Motorcycle Repair"]],
          ["Touring", ["Bike Touring", "Motorcycle Tours"]],
        ],
      ],
      [
        "Commercial Vehicles",
        [
          ["Trucks", ["Truck Reviews", "Heavy Vehicles"]],
          ["Buses", ["Bus Reviews", "Public Buses"]],
          ["Construction Vehicles", ["Construction Machinery", "Heavy Equipment"]],
        ],
      ],
      [
        "Mobility",
        [
          ["Electric Vehicles", ["EV Reviews", "Electric Cars"]],
          ["Autonomous Vehicles", ["Self-driving", "Autonomous Cars"]],
          ["Automotive Technology", ["Car Tech", "Vehicle Technology"]],
          ["Transportation Systems", ["Transit Systems", "Mobility Solutions"]],
        ],
      ],
    ],
  ),
  build(
    "DIY, Practical Skills & Hobbies",
    "🛠️",
    "#a16207",
    "DIY projects, practical skills and hobbies.",
    [
      [
        "DIY Projects",
        [
          ["Home Improvement", ["Home Projects", "House Improvement"]],
          ["Repairs", ["Fixing Things", "Repair Guides"]],
          ["Woodworking", ["Wood Crafts", "Woodwork"]],
          ["Electronics Projects", ["Circuit Projects", "DIY Electronics"]],
        ],
      ],
      [
        "Practical Skills",
        [
          ["First Aid", ["First Aid Techniques", "Emergency Care"]],
          ["Basic Repairs", ["Fixing Basics", "Repair Skills"]],
          ["Household Skills", ["Home Skills", "Household Tips"]],
          ["Survival Skills", ["Survival Techniques", "Wilderness Skills"]],
        ],
      ],
      [
        "Hobbies",
        [
          ["Gardening", ["Hobby Gardening", "Garden Hobby"]],
          ["Collecting", ["Collections", "Collecting Hobby"]],
          ["Crafts", ["Handicrafts", "Craft Projects"]],
          ["Model Building", ["Model Kits", "Model Making"]],
          ["Musical Instruments", ["Instrument Play", "Playing Music"]],
        ],
      ],
      [
        "Making & Building",
        [
          ["3D Printing", ["3D Printing Tech", "3D Printing Projects"]],
          ["Fabrication", ["Fabrication Tech", "Making Things"]],
          ["Handicrafts", ["Craft Making", "Handcrafts"]],
          ["Product Making", ["Product Creation", "Making Products"]],
        ],
      ],
    ],
  ),
  build(
    "Religion, Beliefs & Traditions",
    "🕊️",
    "#7c3aed",
    "Religions, practices, comparative study and mythology.",
    [
      [
        "Religions",
        [
          ["Hinduism", ["Hindu Teachings", "Hindu Practice"]],
          ["Buddhism", ["Buddhist Teachings", "Buddhist Practice"]],
          ["Christianity", ["Christian Teachings", "Christian Practice"]],
          ["Islam", ["Islamic Teachings", "Islamic Practice"]],
          ["Sikhism", ["Sikh Teachings", "Sikh Practice"]],
          ["Judaism", ["Jewish Teachings", "Jewish Practice"]],
          ["Other Religious Traditions", ["Other Religions", "World Religions"]],
        ],
      ],
      [
        "Religious Practices",
        [
          ["Rituals", ["Religious Rituals", "Ceremonial Practices"]],
          ["Festivals", ["Religious Festivals", "Festivals"]],
          ["Worship", ["Religious Worship", "Prayer"]],
          ["Religious Education", ["Religious Learning", "Religious Study"]],
        ],
      ],
      [
        "Comparative Religion",
        [
          ["Religious History", ["History of Religion", "Religious History"]],
          ["Comparative Studies", ["Religion Comparison", "Comparative Study"]],
          ["Belief Systems", ["World Beliefs", "Belief Systems"]],
        ],
      ],
      [
        "Mythology & Folklore",
        [
          ["Indian Mythology", ["Hindu Mythology", "Indian Myths"]],
          ["Greek Mythology", ["Greek Myths", "Greek Mythology"]],
          ["Norse Mythology", ["Norse Myths", "Norse Mythology"]],
          ["Folk Tales", ["Folklore", "Traditional Tales"]],
          ["Legends", ["Legendary Stories", "Legends"]],
        ],
      ],
    ],
  ),
  build(
    "Creators, Vlogs & Online Communities",
    "🎥",
    "#f43f5e",
    "Vlogs, creator content, communities and internet culture.",
    [
      [
        "Vlogging",
        [
          ["Daily Vlogs", ["Daily Life Vlogs", "Day in the Life"]],
          ["Travel Vlogs", ["Travel Vlogs", "Trip Vlogs"]],
          ["Lifestyle Vlogs", ["Lifestyle Content", "Life Vlogs"]],
          ["Family Vlogs", ["Family Content", "Family Vlogs"]],
        ],
      ],
      [
        "Creator Content",
        [
          ["Reactions", ["Reaction Videos", "Content Reactions"]],
          ["Commentary", ["Commentary Videos", "Creator Commentary"]],
          ["Reviews", ["Content Reviews", "Creator Reviews"]],
          ["Discussions", ["Creator Discussions", "Talk Content"]],
          ["Challenges", ["Creator Challenges", "Challenge Videos"]],
        ],
      ],
      [
        "Online Communities",
        [
          ["Community Discussions", ["Community Talks", "Group Discussions"]],
          ["Podcasts", ["Podcast Episodes", "Podcast Shows"]],
          ["Interviews", ["Creator Interviews", "Creator Chats"]],
          ["Live Streams", ["Live Streaming", "Live Content"]],
        ],
      ],
      [
        "Internet Culture",
        [
          ["Viral Videos", ["Viral Content", "Going Viral"]],
          ["Trends", ["Internet Trends", "Online Trends"]],
          ["Memes", ["Internet Memes", "Funny Memes"]],
          ["Internet Personalities", ["Online Personalities", "Internet Stars"]],
        ],
      ],
    ],
  ),
  build(
    "Agriculture & Farming",
    "🌾",
    "#65a30d",
    "Farming, livestock, fisheries and agricultural production.",
    [
      [
        "Farming",
        [
          ["Crop Farming", ["Crop Cultivation", "Growing Crops"]],
          ["Organic Farming", ["Organic Agriculture", "Natural Farming"]],
          ["Sustainable Agriculture", ["Sustainable Farming", "Eco Farming"]],
          ["Irrigation", ["Watering Crops", "Irrigation Systems"]],
          ["Soil Management", ["Soil Care", "Soil Health"]],
          ["Seed Technology", ["Seed Science", "Seed Technology"]],
        ],
      ],
      [
        "Animal Husbandry",
        [
          ["Dairy Farming", ["Milk Farming", "Dairy Work"]],
          ["Livestock Farming", ["Raising Livestock", "Livestock Care"]],
          ["Poultry Farming", ["Chicken Farming", "Poultry Work"]],
          ["Cattle Handler", ["Cattle Care", "Cattle Handling"]],
          ["Animal Breeding", ["Breeding Animals", "Animal Breeding"]],
          ["Veterinary Care", ["Animal Health", "Vet Care"]],
        ],
      ],
      [
        "Fisheries & Aquaculture",
        [
          ["Fish Farming", ["Fish Cultivation", "Fish Farming"]],
          ["Aquaculture", ["Water Farming", "Aquaculture Work"]],
          ["Fisheries Work", ["Fishery Work", "Fishing Industry"]],
          ["Aquaculture Technician", ["Aquaculture Tech", "Water Farm Tech"]],
        ],
      ],
      [
        "Agricultural Technology",
        [
          ["Agricultural Engineering", ["Agri Engineering", "Farm Engineering"]],
          ["Precision Agriculture", ["Precision Farming", "Smart Farming"]],
          ["Agri-robotics", ["Farm Robots", "Agri Automation"]],
          ["Farm Management Software", ["Farm Software", "Farm Management"]],
          ["Agricultural Science", ["Agri Science", "Farm Science"]],
        ],
      ],
      [
        "Agribusiness",
        [
          ["Agri-marketing", ["Farm Marketing", "Agri Sales"]],
          ["Farm Economics", ["Farm Business", "Agri Economics"]],
          ["Agri-finance", ["Farm Finance", "Agri Financial"]],
          ["Supply Chain", ["Agri Supply Chain", "Farm Supply"]],
          ["Cooperative Management", ["Farm Cooperatives", "Cooperative Mgmt"]],
        ],
      ],
    ],
  ),
  build(
    "Construction & Infrastructure",
    "🏗️",
    "#92400e",
    "Building, civil works, infrastructure and construction trades.",
    [
      [
        "Civil Engineering",
        [
          ["Structural Engineering", ["Structure Design", "Structural Work"]],
          ["Surveying", ["Land Surveying", "Survey Work"]],
          ["Geotechnical Engineering", ["Soil Engineering", "Geotech Work"]],
          ["Transport Engineering", ["Transport Design", "Transport Engineering"]],
          ["Water Resources", ["Water Engineering", "Water Resources"]],
        ],
      ],
      [
        "Building Trades",
        [
          ["Masonry", ["Brick Work", "Masonry Work"]],
          ["Carpentry", ["Wood Work", "Carpentry Skills"]],
          ["Plumbing", ["Pipe Work", "Plumbing Work"]],
          ["Electrical Wiring", ["Wiring Work", "Electrical Installation"]],
          ["Painting", ["Paint Work", "Painting Skills"]],
          ["Roofing", ["Roof Work", "Roofing"]],
          ["Welding", ["Weld Work", "Welding Skills"]],
        ],
      ],
      [
        "Construction Operations",
        [
          ["Site Supervision", ["Site Oversight", "Site Supervision"]],
          ["Construction Labour", ["Construction Work", "Labour Work"]],
          ["Crane Operation", ["Crane Driving", "Crane Operation"]],
          ["Excavation", ["Digging Work", "Excavation Work"]],
          ["Project Planning", ["Project Planning", "Construction Planning"]],
        ],
      ],
      [
        "Infrastructure",
        [
          ["Roads & Highways", ["Road Work", "Highway Construction"]],
          ["Bridges", ["Bridge Construction", "Bridge Work"]],
          ["Railways", ["Rail Construction", "Railway Work"]],
          ["Water Supply", ["Water Systems", "Water Supply Work"]],
          ["Urban Planning", ["City Planning", "Urban Development"]],
          ["Public Infrastructure", ["Public Works", "Infrastructure Projects"]],
        ],
      ],
      [
        "Building Materials",
        [
          ["Concrete Technology", ["Concrete Work", "Concrete Tech"]],
          ["Steel Construction", ["Steel Work", "Steel Construction"]],
          ["Timber", ["Wood Materials", "Timber Work"]],
          ["Insulation", ["Insulation Work", "Insulating Materials"]],
          ["Sustainable Materials", ["Green Materials", "Sustainable Building"]],
        ],
      ],
    ],
  ),
  build(
    "Manufacturing & Industry",
    "🏭",
    "#b45309",
    "Factory production, industrial processes and manufacturing technology.",
    [
      [
        "Production",
        [
          ["Factory Work", ["Factory Operations", "Factory Work"]],
          ["Assembly Line", ["Assembly Work", "Line Production"]],
          ["Production Engineering", ["Production Tech", "Production Engineering"]],
          ["Production Supervision", ["Production Oversight", "Supervision"]],
          ["Lean Manufacturing", ["Lean Production", "Lean Methods"]],
        ],
      ],
      [
        "Machine Operation",
        [
          ["CNC Operation", ["CNC Machining", "CNC Work"]],
          ["Machine Operating", ["Machine Work", "Operating Machines"]],
          ["Industrial Automation", ["Automation Work", "Automation Tech"]],
          ["Robotics in Manufacturing", ["Factory Robots", "Manufacturing Robots"]],
          ["3D Printing", ["3D Manufacturing", "3D Print Work"]],
        ],
      ],
      [
        "Quality & Control",
        [
          ["Quality Inspection", ["Quality Checking", "Inspection Work"]],
          ["Quality Assurance", ["QA Work", "Quality Assurance"]],
          ["Quality Control", ["QC Work", "Quality Control"]],
          ["Testing & Validation", ["Testing Work", "Validation Work"]],
        ],
      ],
      [
        "Industrial Engineering",
        [
          ["Industrial Engineering", ["Industrial Tech", "Industrial Engineering"]],
          ["Process Engineering", ["Process Tech", "Process Engineering"]],
          ["Supply Chain", ["Supply Chain Work", "Supply Management"]],
          ["Industrial Maintenance", ["Maintenance Work", "Industrial Repair"]],
          ["Safety Engineering", ["Safety Work", "Safety Engineering"]],
        ],
      ],
      [
        "Manufacturing Sectors",
        [
          ["Textiles", ["Textile Manufacturing", "Textile Work"]],
          ["Food Processing", ["Food Manufacturing", "Food Processing"]],
          ["Electronics Manufacturing", ["Electronics Production", "Electronics Work"]],
          ["Automotive Manufacturing", ["Car Manufacturing", "Automotive Production"]],
          ["Pharmaceuticals", ["Pharma Manufacturing", "Drug Production"]],
        ],
      ],
    ],
  ),
  build(
    "Transportation & Logistics",
    "🚛",
    "#0891b2",
    "Moving people and goods — driving, aviation, rail, shipping and logistics.",
    [
      [
        "Road Transport",
        [
          ["Truck Driving", ["Trucking", "Heavy Driving"]],
          ["Bus Driving", ["Bus Operation", "Bus Driving"]],
          ["Taxi & Ride-hailing", ["Taxi Work", "Ride-hailing"]],
          ["Delivery Driving", ["Delivery Work", "Delivery Driving"]],
          ["Auto-rickshaw", ["Auto-rickshaw Driving", "Rickshaw Work"]],
          ["Chauffeur", ["Driver Work", "Chauffeur Work"]],
        ],
      ],
      [
        "Aviation",
        [
          ["Piloting", ["Pilot Work", "Flying"]],
          ["Aviation Maintenance", ["Aircraft Maintenance", "Aviation Repair"]],
          ["Air Traffic Control", ["ATC Work", "Traffic Control"]],
          ["Aviation Operations", ["Airport Operations", "Aviation Work"]],
          ["Ground Handling", ["Ground Work", "Ground Handling"]],
        ],
      ],
      [
        "Rail & Transit",
        [
          ["Train Driving", ["Locomotive Driving", "Train Operation"]],
          ["Locomotive Engineering", ["Locomotive Tech", "Engineering Work"]],
          ["Rail Operations", ["Rail Work", "Rail Operations"]],
          ["Metro & Transit", ["Metro Operation", "Transit Work"]],
          ["Railway Maintenance", ["Rail Repair", "Railway Maintenance"]],
        ],
      ],
      [
        "Shipping & Maritime",
        [
          ["Ship Captain", ["Ship Operation", "Captain Work"]],
          ["Maritime Operations", ["Sea Operations", "Maritime Work"]],
          ["Port Operations", ["Port Work", "Port Operations"]],
          ["Maritime Engineering", ["Marine Engineering", "Ship Engineering"]],
          ["Shipping Logistics", ["Shipping Work", "Logistics Work"]],
        ],
      ],
      [
        "Logistics & Warehousing",
        [
          ["Warehouse Operations", ["Warehouse Work", "Storage Operations"]],
          ["Forklift Operation", ["Forklift Driving", "Forklift Work"]],
          ["Inventory Management", ["Inventory Work", "Stock Management"]],
          ["Supply Chain Coordination", ["Supply Work", "Chain Coordination"]],
          ["Courier & Delivery", ["Courier Work", "Delivery Work"]],
          ["Fleet Management", ["Fleet Work", "Fleet Management"]],
        ],
      ],
    ],
  ),
  build(
    "Healthcare & Medicine",
    "⚕️",
    "#dc2626",
    "Medical care, nursing, pharmacy and allied health professions.",
    [
      [
        "Medical Practice",
        [
          ["Doctor", ["Physician Work", "Doctor Practice"]],
          ["Surgeon", ["Surgery", "Surgical Work"]],
          ["Physician", ["Medical Practice", "Physician Work"]],
          ["Diagnostic Medicine", ["Diagnosis Work", "Diagnostic Medicine"]],
          ["Clinical Practice", ["Clinical Work", "Patient Care"]],
        ],
      ],
      [
        "Nursing & Care",
        [
          ["Nursing", ["Nurse Work", "Nursing Practice"]],
          ["Healthcare Assistant", ["Care Assistant", "Healthcare Support"]],
          ["Caregiving", ["Care Work", "Caregiving"]],
          ["Patient Care", ["Patient Support", "Patient Care Work"]],
          ["Paramedics", ["Emergency Care", "Paramedic Work"]],
        ],
      ],
      [
        "Pharmacy & Allied Health",
        [
          ["Pharmacy", ["Pharmacist Work", "Pharmacy Practice"]],
          ["Pharmacology", ["Drug Science", "Pharmacology"]],
          ["Dentistry", ["Dental Work", "Dental Practice"]],
          ["Physiotherapy", ["Physical Therapy", "Physiotherapy Work"]],
          ["Radiography", ["Radiology Work", "X-ray Work"]],
          ["Medical Lab Technology", ["Lab Work", "Medical Lab Tech"]],
        ],
      ],
      [
        "Medical Specialties",
        [
          ["Cardiology", ["Heart Medicine", "Cardiology Work"]],
          ["Neurology", ["Brain Medicine", "Neurology Work"]],
          ["Oncology", ["Cancer Medicine", "Oncology Work"]],
          ["Pediatrics", ["Child Medicine", "Pediatric Work"]],
          ["Emergency Medicine", ["ER Work", "Emergency Care"]],
          ["Obstetrics", ["Pregnancy Care", "OB Work"]],
        ],
      ],
      [
        "Public Health",
        [
          ["Epidemiology", ["Disease Study", "Epidemiology Work"]],
          ["Health Promotion", ["Health Awareness", "Promotion Work"]],
          ["Disease Prevention", ["Preventive Health", "Prevention Work"]],
          ["Community Health", ["Community Care", "Community Health"]],
          ["Healthcare Administration", ["Health Admin", "Admin Work"]],
        ],
      ],
    ],
  ),
  build(
    "Retail & Commerce",
    "🛒",
    "#ca8a04",
    "Retail, wholesale, trade and commercial business.",
    [
      [
        "Retail Operations",
        [
          ["Shop Management", ["Store Management", "Shop Work"]],
          ["Cashiing", ["Cashier Work", "Billing"]],
          ["Sales Assistant", ["Sales Support", "Assistant Work"]],
          ["Store Operations", ["Store Work", "Store Operations"]],
          ["Retail Management", ["Retail Admin", "Retail Management"]],
        ],
      ],
      [
        "Trade & Wholesale",
        [
          ["Wholesale Trade", ["Bulk Trade", "Wholesale Work"]],
          ["Merchandising", ["Merch Work", "Merchandising"]],
          ["Purchasing", ["Buying Work", "Purchasing"]],
          ["Trade Relations", ["Trade Work", "Trade Relations"]],
          ["Distribution", ["Distribution Work", "Distribution"]],
        ],
      ],
      [
        "E-commerce",
        [
          ["Online Selling", ["Online Sales", "Selling Online"]],
          ["E-commerce Operations", ["E-comm Work", "Online Operations"]],
          ["Digital Retail", ["Digital Sales", "Digital Retail"]],
          ["Marketplace Management", ["Marketplace Work", "Marketplace Admin"]],
          ["Dropshipping", ["Dropship Work", "Dropshipping"]],
        ],
      ],
      [
        "Customer Commerce",
        [
          ["Customer Service", ["Customer Support", "Service Work"]],
          ["Sales", ["Sales Work", "Selling"]],
          ["Tele-sales", ["Tele-selling", "Tele-sales Work"]],
          ["Customer Relations", ["Customer Relations", "Relations Work"]],
          ["Retail Marketing", ["Retail Promotion", "Retail Marketing"]],
        ],
      ],
    ],
  ),
  build(
    "Government & Public Services",
    "🏛️",
    "#0f766e",
    "Government administration, public services and civic institutions.",
    [
      [
        "Public Administration",
        [
          ["Civil Service", ["Civil Work", "Civil Service"]],
          ["Administrative Officer", ["Admin Work", "Administrative Work"]],
          ["Government Clerk", ["Clerk Work", "Government Clerk"]],
          ["Revenue Administration", ["Revenue Work", "Revenue Administration"]],
          ["Policy Implementation", ["Policy Work", "Implementation Work"]],
        ],
      ],
      [
        "Public Sector Engineering",
        [
          ["Public Works", ["Public Works", "PWD Work"]],
          ["Government Engineer", ["Gov Engineer", "Engineer Work"]],
          ["Municipal Engineering", ["Municipal Work", "Municipal Engineering"]],
          ["Infrastructure Administration", ["Infra Admin", "Infrastructure Work"]],
        ],
      ],
      [
        "Civic Services",
        [
          ["Municipal Services", ["Municipal Work", "City Services"]],
          ["Public Utilities", ["Utility Work", "Public Utilities"]],
          ["Civil Registration", ["Registration Work", "Civil Registration"]],
          ["Social Welfare", ["Welfare Work", "Social Welfare"]],
          ["Public Health Administration", ["Public Health Admin", "Health Admin"]],
        ],
      ],
      [
        "Government Education",
        [
          ["Government Teacher", ["Gov Teacher", "Teacher Work"]],
          ["Public Education Administration", ["Education Admin", "Public Education"]],
          ["Education Policy", ["Policy Work", "Education Policy"]],
        ],
      ],
    ],
  ),
  build(
    "Careers, Jobs & Occupations",
    "🎯",
    "#7c3aed",
    "Every occupation organised by industry: industry → specialisation → job group → occupation. Connects career guidance, training and practical videos to real jobs.",
    [
      [
        "Agriculture & Farming",
        [
          ["Farmer", ["Agriculturist", "Crop Grower"]],
          ["Agricultural Labourer", ["Farm Worker", "Agri Labourer"]],
          ["Farm Manager", ["Agri Manager", "Farm Administrator"]],
          ["Agricultural Engineer", ["Agri Engineer", "Farm Engineer"]],
          ["Agronomist", ["Crop Scientist", "Agri Scientist"]],
          ["Horticulturist", ["Garden Scientist", "Plant Specialist"]],
          ["Tractor Operator", ["Tractor Driver", "Machine Operator"]],
          ["Irrigation Technician", ["Water Tech", "Irrigation Specialist"]],
          ["Agricultural Scientist", ["Agri Researcher", "Farm Scientist"]],
          ["Seed Technician", ["Seed Specialist", "Seed Work"]],
        ],
      ],
      [
        "Animal Husbandry & Fisheries",
        [
          ["Dairy Farmer", ["Milk Farmer", "Dairy Worker"]],
          ["Livestock Farmer", ["Stock Farmer", "Livestock Worker"]],
          ["Cattle Handler", ["Cattle Worker", "Cow Handler"]],
          ["Poultry Farmer", ["Chicken Farmer", "Poultry Worker"]],
          ["Veterinary Doctor", ["Vet", "Animal Doctor"]],
          ["Veterinary Assistant", ["Vet Helper", "Animal Care Helper"]],
          ["Fisheries Worker", ["Fish Worker", "Fishery Worker"]],
          ["Fish Farmer", ["Aqua Farmer", "Fish Grower"]],
          ["Aquaculture Technician", ["Water Farm Tech", "Aqua Tech"]],
          ["Animal Breeder", ["Breeding Worker", "Animal Breeder"]],
        ],
      ],
      [
        "Construction & Civil Infrastructure",
        [
          ["Civil Engineer", ["Structural Engineer", "Infrastructure Engineer"]],
          ["Architect", ["Building Designer", "Architectural Designer"]],
          ["Mason", ["Bricklayer", "Stone Worker"]],
          ["Plumber", ["Pipe Worker", "Plumbing Worker"]],
          ["Electrician", ["Wiring Worker", "Electrical Worker"]],
          ["Carpenter", ["Wood Worker", "Joiner"]],
          ["Welder", ["Welding Worker", "Fitter"]],
          ["Painter", ["Paint Worker", "Decorator"]],
          ["Roofer", ["Roof Worker", "Roofing Specialist"]],
          ["Construction Labourer", ["Construction Worker", "Labourer"]],
          ["Crane Operator", ["Crane Driver", "Heavy Equipment Operator"]],
          ["Site Supervisor", ["Site Manager", "Supervisor"]],
        ],
      ],
      [
        "Manufacturing & Industrial Production",
        [
          ["Factory Worker", ["Production Worker", "Factory Employee"]],
          ["Machine Operator", ["Machine Worker", "Operator"]],
          ["Production Engineer", ["Production Tech", "Prod Engineer"]],
          ["Assembly-line Worker", ["Assembly Worker", "Line Worker"]],
          ["Quality Inspector", ["QA Inspector", "Checker"]],
          ["Industrial Technician", ["Industrial Worker", "Technician"]],
          ["Production Supervisor", ["Prod Supervisor", "Supervisor"]],
          ["CNC Operator", ["CNC Machinist", "CNC Worker"]],
        ],
      ],
      [
        "Mechanical & Automotive",
        [
          ["Mechanical Engineer", ["Mech Engineer", "Design Engineer"]],
          ["Automobile Mechanic", ["Car Mechanic", "Auto Repairer"]],
          ["Motorcycle Mechanic", ["Bike Mechanic", "MC Repairer"]],
          ["Diesel Mechanic", ["Diesel Tech", "Diesel Worker"]],
          ["Vehicle Technician", ["Car Tech", "Vehicle Worker"]],
          ["Auto Electrician", ["Car Electrician", "Auto Electrical Worker"]],
          ["Service Advisor", ["Service Consultant", "Service Rep"]],
          ["Bodywork Technician", ["Body Worker", "Panel Beater"]],
        ],
      ],
      [
        "Electrical & Electronics",
        [
          ["Electrical Engineer", ["Power Engineer", "Electrical Engineer"]],
          ["Electrician", ["Wiring Worker", "Electrical Worker"]],
          ["Electronics Technician", ["Electronics Worker", "ET Tech"]],
          ["Electrical Maintenance Worker", ["Maintenance Electrician", "Elec Maintenance"]],
          ["Solar Panel Technician", ["Solar Tech", "PV Technician"]],
          ["Instrumentation Technician", ["Instrument Tech", "Inst Worker"]],
          ["Circuit Repair Technician", ["Circuit Worker", "Repair Tech"]],
        ],
      ],
      [
        "Plumbing, Repair & Maintenance",
        [
          ["Plumber", ["Pipe Worker", "Plumbing Worker"]],
          ["Pipe Fitter", ["Pipe Worker", "Fitting Worker"]],
          ["AC Technician", ["AC Repairer", "Cooling Tech"]],
          ["Refrigeration Technician", ["Fridge Tech", "Cooling Worker"]],
          ["Appliance Repairer", ["Appliance Tech", "Repair Worker"]],
          ["Lift Technician", ["Elevator Tech", "Lift Worker"]],
          ["Maintenance Worker", ["Maintenance Tech", "Maintenance Employee"]],
          ["Equipment Repair Technician", ["Equipment Tech", "Repair Specialist"]],
        ],
      ],
      [
        "Transportation & Driving",
        [
          ["Truck Driver", ["Trucker", "Lorry Driver"]],
          ["Bus Driver", ["Bus Operator", "Coach Driver"]],
          ["Taxi Driver", ["Cab Driver", "Taxi Operator"]],
          ["Chauffeur", ["Driver", "Personal Driver"]],
          ["Train Driver", ["Loco Driver", "Rail Operator"]],
          ["Locomotive Technician", ["Loco Tech", "Train Tech"]],
          ["Pilot", ["Aviation Pilot", "Airman"]],
          ["Ship Captain", ["Maritime Captain", "Ship Operator"]],
          ["Delivery Driver", ["Courier", "Delivery Person"]],
          ["Auto-rickshaw Driver", ["Rickshaw Driver", "Auto Driver"]],
        ],
      ],
      [
        "Logistics & Warehousing",
        [
          ["Warehouse Worker", ["Store Worker", "Warehouse Employee"]],
          ["Delivery Executive", ["Delivery Person", "Runner"]],
          ["Courier", ["Messenger", "Delivery Worker"]],
          ["Logistics Coordinator", ["Logistics Worker", "Chain Coordinator"]],
          ["Forklift Operator", ["Forklift Driver", "Lift Operator"]],
          ["Loader", ["Loading Worker", "Loader Employee"]],
          ["Packer", ["Packing Worker", "Packager"]],
          ["Inventory Controller", ["Stock Controller", "Inventory Worker"]],
          ["Supply Chain Manager", ["Chain Manager", "Supply Manager"]],
        ],
      ],
      [
        "Retail & Commerce",
        [
          ["Shopkeeper", ["Store Owner", "Retailer"]],
          ["Cashier", ["Billing Worker", "Cash Operator"]],
          ["Salesperson", ["Sales Worker", "Sales Rep"]],
          ["Store Manager", ["Shop Manager", "Retail Manager"]],
          ["Retail Assistant", ["Shop Assistant", "Sales Assistant"]],
          ["Merchandiser", ["Merch Worker", "Display Worker"]],
          ["Wholesale Trader", ["Bulk Seller", "Trader"]],
          ["Purchasing Officer", ["Buying Officer", "Purchase Worker"]],
        ],
      ],
      [
        "Hospitality & Tourism",
        [
          ["Hotel Manager", ["Hotel Admin", "Hotel Operator"]],
          ["Chef", ["Cook", "Culinary Worker"]],
          ["Cook", ["Kitchen Worker", "Culinary Assistant"]],
          ["Waiter", ["Server", "Waitstaff"]],
          ["Housekeeping Attendant", ["Cleaning Staff", "Room Attendant"]],
          ["Receptionist", ["Front Desk", "Front Office"]],
          ["Tour Guide", ["Guide", "Tourist Guide"]],
          ["Travel Agent", ["Travel Consultant", "Travel Worker"]],
          ["Hotel Maintenance Worker", ["Hotel Tech", "Maintenance Staff"]],
        ],
      ],
      [
        "Food Production & Processing",
        [
          ["Food Processing Worker", ["Food Worker", "Processing Employee"]],
          ["Food Technologist", ["Food Scientist", "Food Tech"]],
          ["Baker", ["Baking Worker", "Bakery Worker"]],
          ["Butcher", ["Meat Worker", "Meat Cutter"]],
          ["Dairy Technician", ["Dairy Tech", "Milk Tech"]],
          ["Food Safety Inspector", ["Food Inspector", "Safety Worker"]],
          ["Packaging Operator", ["Packing Operator", "Packaging Worker"]],
        ],
      ],
      [
        "Healthcare & Medicine",
        [
          ["Doctor", ["Physician", "Medical Doctor"]],
          ["Surgeon", ["Operation Specialist", "Surgical Doctor"]],
          ["Nurse", ["Nursing Staff", "Nursing Professional"]],
          ["Pharmacist", ["Chemist", "Drug Expert"]],
          ["Dentist", ["Dental Doctor", "Oral Specialist"]],
          ["Physiotherapist", ["Physical Therapist", "Physio"]],
          ["Medical Laboratory Technician", ["Lab Tech", "MLT"]],
          ["Radiographer", ["X-ray Tech", "Radiology Worker"]],
          ["Paramedic", ["Emergency Tech", "Ambulance Worker"]],
          ["Healthcare Assistant", ["Care Helper", "Medical Assistant"]],
        ],
      ],
      [
        "Education & Training",
        [
          ["School Teacher", ["Teacher", "Instructor"]],
          ["Professor", ["University Teacher", "Academic"]],
          ["Lecturer", ["College Teacher", "Instructor"]],
          ["Tutor", ["Private Teacher", "Coach"]],
          ["Trainer", ["Instructor", "Training Worker"]],
          ["Educational Counsellor", ["Guidance Counsellor", "Academic Advisor"]],
          ["Special Education Teacher", ["Special Ed Teacher", "Inclusive Teacher"]],
          ["Vocational Instructor", ["Skill Trainer", "Trade Teacher"]],
          ["Academic Researcher", ["Researcher", "Scholar"]],
        ],
      ],
      [
        "Information Technology & Computing",
        [
          ["Software Developer", ["Programmer", "Coder"]],
          ["Web Developer", ["Web Programmer", "Web Designer"]],
          ["Data Analyst", ["Data Worker", "Analyst"]],
          ["Data Scientist", ["Data Researcher", "ML Scientist"]],
          ["Cybersecurity Analyst", ["Security Analyst", "InfoSec Worker"]],
          ["Network Engineer", ["Network Tech", "Net Engineer"]],
          ["IT Support Technician", ["Helpdesk", "Support Tech"]],
          ["System Administrator", ["SysAdmin", "System Worker"]],
          ["Cloud Engineer", ["Cloud Tech", "Cloud Worker"]],
        ],
      ],
      [
        "Telecommunications & Networking",
        [
          ["Telecom Engineer", ["Comm Engineer", "Telecom Worker"]],
          ["Fibre-optic Technician", ["Fiber Tech", "Optic Worker"]],
          ["Broadband Installer", ["Internet Installer", "Broadband Worker"]],
          ["Network Technician", ["Net Tech", "Network Worker"]],
          ["Tower Technician", ["Tower Worker", "Tower Tech"]],
          ["Telecommunications Operator", ["Comm Operator", "Telecom Worker"]],
        ],
      ],
      [
        "Banking, Finance & Insurance",
        [
          ["Bank Employee", ["Bank Staff", "Banking Worker"]],
          ["Accountant", ["Accounting Worker", "Bookkeeper"]],
          ["Auditor", ["Audit Worker", "Checker"]],
          ["Financial Analyst", ["Finance Analyst", "Financial Worker"]],
          ["Investment Analyst", ["Investment Worker", "Investment Analyst"]],
          ["Insurance Agent", ["Insurance Worker", "Policy Agent"]],
          ["Loan Officer", ["Loan Worker", "Credit Officer"]],
          ["Tax Consultant", ["Tax Worker", "Tax Advisor"]],
          ["Actuary", ["Risk Analyst", "Actuarial Worker"]],
        ],
      ],
      [
        "Business, Management & Administration",
        [
          ["Business Manager", ["Manager", "Business Worker"]],
          ["HR Executive", ["HR Worker", "People Worker"]],
          ["Office Administrator", ["Office Worker", "Admin Staff"]],
          ["Operations Manager", ["Ops Manager", "Operations Worker"]],
          ["Project Manager", ["PM", "Project Worker"]],
          ["Business Analyst", ["BA", "Business Worker"]],
          ["Management Consultant", ["Consultant", "Advisor"]],
          ["Executive Assistant", ["EA", "Assistant"]],
        ],
      ],
      [
        "Sales, Marketing & Customer Service",
        [
          ["Sales Executive", ["Sales Worker", "Sales Rep"]],
          ["Marketing Manager", ["Marketing Worker", "Marketing Lead"]],
          ["Digital Marketer", ["Digital Marketing Worker", "Online Marketer"]],
          ["Call-centre Agent", ["Call Worker", "Contact Centre Worker"]],
          ["Customer Support Executive", ["Support Worker", "Customer Worker"]],
          ["Telesales Agent", ["Phone Sales", "Tele-sales Worker"]],
          ["Technical Support Specialist", ["Tech Support", "Support Specialist"]],
          ["Back-office Executive", ["Back Office Worker", "Admin Executive"]],
        ],
      ],
      [
        "Government & Public Administration",
        [
          ["Civil Servant", ["Government Worker", "Public Employee"]],
          ["Government Clerk", ["Gov Clerk", "Office Worker"]],
          ["Administrative Officer", ["Admin Officer", "Admin Worker"]],
          ["Revenue Officer", ["Tax Officer", "Revenue Worker"]],
          ["Municipal Worker", ["City Worker", "Municipal Employee"]],
          ["Public-sector Engineer", ["Gov Engineer", "Public Engineer"]],
          ["Government Teacher", ["Gov Teacher", "Public Teacher"]],
        ],
      ],
      [
        "Police, Defence & Emergency Services",
        [
          ["Police Officer", ["Cop", "Police Worker"]],
          ["Soldier", ["Army Person", "Military Worker"]],
          ["Firefighter", ["Fire Worker", "Firefighter"]],
          ["Paramedic", ["Emergency Worker", "Ambulance Worker"]],
          ["Rescue Worker", ["Rescue Staff", "Rescue Worker"]],
          ["Security Guard", ["Guard", "Security Worker"]],
          ["Disaster Management Specialist", ["Disaster Worker", "Crisis Specialist"]],
        ],
      ],
      [
        "Law & Legal Services",
        [
          ["Lawyer", ["Advocate", "Legal Worker"]],
          ["Advocate", ["Legal Advocate", "Barrister"]],
          ["Judge", ["Magistrate", "Judicial Worker"]],
          ["Legal Advisor", ["Legal Consultant", "Advisor"]],
          ["Paralegal", ["Legal Assistant", "Paralegal Worker"]],
          ["Legal Assistant", ["Legal Helper", "Assistant"]],
          ["Court Clerk", ["Court Worker", "Clerk"]],
          ["Legal Researcher", ["Research Worker", "Legal Researcher"]],
        ],
      ],
      [
        "Science & Research",
        [
          ["Physicist", ["Physics Scientist", "Physics Worker"]],
          ["Chemist", ["Chemistry Scientist", "Chem Worker"]],
          ["Biologist", ["Biology Scientist", "Bio Worker"]],
          ["Mathematician", ["Math Scientist", "Math Worker"]],
          ["Astronomer", ["Space Scientist", "Astro Worker"]],
          ["Geologist", ["Earth Scientist", "Geo Worker"]],
          ["Laboratory Technician", ["Lab Worker", "Lab Tech"]],
          ["Research Scientist", ["Scientist", "Researcher"]],
        ],
      ],
      [
        "Mining, Oil & Natural Resources",
        [
          ["Miner", ["Mining Worker", "Mine Worker"]],
          ["Mining Engineer", ["Mine Engineer", "Mining Tech"]],
          ["Geologist", ["Earth Scientist", "Geo Worker"]],
          ["Drilling Operator", ["Drill Worker", "Rig Worker"]],
          ["Petroleum Engineer", ["Oil Engineer", "Petroleum Worker"]],
          ["Oil-rig Worker", ["Rig Worker", "Offshore Worker"]],
          ["Mining Technician", ["Mine Tech", "Mining Tech"]],
        ],
      ],
      [
        "Energy & Renewable Energy",
        [
          ["Power Plant Operator", ["Plant Worker", "Power Operator"]],
          ["Electrical Engineer", ["Power Engineer", "Elec Engineer"]],
          ["Solar Technician", ["PV Tech", "Solar Worker"]],
          ["Wind Turbine Technician", ["Wind Tech", "Turbine Worker"]],
          ["Energy Auditor", ["Energy Worker", "Audit Specialist"]],
          ["Renewable Energy Researcher", ["Green Researcher", "Renewable Worker"]],
        ],
      ],
      [
        "Environment & Conservation",
        [
          ["Environmental Engineer", ["Env Engineer", "Green Engineer"]],
          ["Environmental Scientist", ["Env Scientist", "Eco Scientist"]],
          ["Forest Officer", ["Forest Worker", "Range Officer"]],
          ["Wildlife Conservationist", ["Wildlife Worker", "Conservationist"]],
          ["Forestry Worker", ["Forest Worker", "Timber Worker"]],
          ["Waste Management Worker", ["Waste Worker", "Garbage Worker"]],
          ["Environmental Inspector", ["Env Inspector", "Compliance Worker"]],
        ],
      ],
      [
        "Cleaning, Sanitation & Waste Management",
        [
          ["Cleaner", ["Cleaning Worker", "Sweeper"]],
          ["Housekeeper", ["Home Cleaner", "House Cleaner"]],
          ["Sanitation Worker", ["Sanitation Staff", "Sewage Worker"]],
          ["Street Cleaner", ["Road Cleaner", "Street Worker"]],
          ["Waste Collector", ["Garbage Collector", "Dustbin Worker"]],
          ["Recycling Plant Operator", ["Recycling Worker", "Plant Operator"]],
          ["Sewage Treatment Technician", ["Sewage Tech", "Treatment Worker"]],
        ],
      ],
      [
        "Domestic & Household Services",
        [
          ["Domestic Worker", ["House Worker", "Home Worker"]],
          ["Cook", ["Kitchen Worker", "Home Cook"]],
          ["Housemaid", ["Maid", "Housekeeper"]],
          ["Babysitter", ["Child Care Worker", "Nanny Helper"]],
          ["Nanny", ["Child Worker", "Care Nanny"]],
          ["Home Attendant", ["Home Helper", "Attendant"]],
          ["Caretaker", ["Care Worker", "Caretaker Worker"]],
          ["Household Maintenance Worker", ["Home Maintenance", "House Worker"]],
        ],
      ],
      [
        "Beauty, Grooming & Personal Care",
        [
          ["Barber", ["Hair Cutter", "Barber Worker"]],
          ["Hairdresser", ["Hair Stylist", "Salon Worker"]],
          ["Beautician", ["Beauty Worker", "Beauty Specialist"]],
          ["Makeup Artist", ["MUA", "Makeup Worker"]],
          ["Cosmetologist", ["Cosmetics Worker", "Beauty Expert"]],
          ["Nail Technician", ["Nail Worker", "Manicurist"]],
          ["Skincare Specialist", ["Skin Worker", "Skincare Expert"]],
          ["Massage Therapist", ["Masseur", "Therapy Worker"]],
        ],
      ],
      [
        "Arts, Design & Creative Industries",
        [
          ["Graphic Designer", ["Graphic Worker", "Designer"]],
          ["Animator", ["Animation Worker", "Animator"]],
          ["Illustrator", ["Drawing Artist", "Illustration Worker"]],
          ["Painter", ["Art Painter", "Painting Artist"]],
          ["Sculptor", ["Sculpture Artist", "Sculptor Worker"]],
          ["Fashion Designer", ["Fashion Worker", "Designer"]],
          ["Interior Designer", ["Interior Worker", "Decor Designer"]],
          ["Photographer", ["Photo Artist", "Photo Worker"]],
          ["Architect", ["Design Architect", "Architecture Worker"]],
        ],
      ],
      [
        "Media, Journalism & Entertainment",
        [
          ["Journalist", ["Reporter", "News Worker"]],
          ["Reporter", ["News Reporter", "Coverage Worker"]],
          ["News Anchor", ["Anchor", "Presenter"]],
          ["Actor", ["Performer", "Acting Worker"]],
          ["Filmmaker", ["Director", "Film Worker"]],
          ["Editor", ["Editing Worker", "Editor"]],
          ["Cinematographer", ["Camera Worker", "Cinema Worker"]],
          ["Musician", ["Music Artist", "Music Worker"]],
          ["Sound Engineer", ["Audio Engineer", "Sound Worker"]],
          ["Content Creator", ["Creator", "Content Worker"]],
        ],
      ],
      [
        "Sports & Fitness",
        [
          ["Professional Athlete", ["Sports Person", "Player"]],
          ["Coach", ["Trainer", "Sports Coach"]],
          ["Sports Trainer", ["Fitness Trainer", "Trainer"]],
          ["Referee", ["Umpire", "Match Official"]],
          ["Fitness Instructor", ["Gym Instructor", "Fitness Worker"]],
          ["Gym Trainer", ["Gym Coach", "Fitness Coach"]],
          ["Sports Physiotherapist", ["Sports Physio", "Physio Worker"]],
          ["Sports Analyst", ["Commentator", "Analyst"]],
        ],
      ],
      [
        "Textile, Clothing & Handicrafts",
        [
          ["Tailor", ["Dressmaker", "Stitching Worker"]],
          ["Seamstress", ["Dress Worker", "Stitching Worker"]],
          ["Weaver", ["Textile Worker", "Weaving Worker"]],
          ["Garment Worker", ["Clothing Worker", "Garment Employee"]],
          ["Textile Engineer", ["Textile Tech", "Textile Worker"]],
          ["Fashion Merchandiser", ["Merch Worker", "Fashion Worker"]],
          ["Embroidery Worker", ["Embroidery Artist", "Embroidery Worker"]],
          ["Handicraft Artisan", ["Craft Worker", "Artisan"]],
        ],
      ],
      [
        "Education Technology & Vocational Training",
        [
          ["Technical Trainer", ["Tech Trainer", "Training Worker"]],
          ["IT Instructor", ["IT Trainer", "IT Teacher"]],
          ["Industrial Skills Trainer", ["Skill Trainer", "Trade Trainer"]],
          ["Vocational Teacher", ["Vocational Instructor", "Trade Teacher"]],
          ["Instructional Designer", ["Course Designer", "Design Worker"]],
          ["Online Course Creator", ["Course Creator", "Online Teacher"]],
        ],
      ],
      [
        "Research, Consulting & Specialist Services",
        [
          ["Management Consultant", ["Mgmt Consultant", "Advisor"]],
          ["Technical Consultant", ["Tech Consultant", "Advisor"]],
          ["Business Consultant", ["Business Advisor", "Consultant"]],
          ["Policy Researcher", ["Policy Worker", "Researcher"]],
          ["Market Researcher", ["Market Worker", "Research Analyst"]],
          ["Industry Specialist", ["Industry Expert", "Specialist"]],
        ],
      ],
    ],
  ),
  build(
    "Animation",
    "🎞️",
    "#ec4899",
    "Animated video classified by origin, production technique, audience, genre and release format — five independent dimensions under one category.",
    [
      [
        "Animation by Origin",
        [
          ["Japanese Animation (Anime)", ["Japanese anime", "Japanese animation", "TV anime", "anime film", "shonen", "shojo", "seinen"]],
          ["Western Animation (Cartoons)", ["Cartoon", "American cartoon", "British cartoon", "animated sitcom", "western animation"]],
          ["Chinese Animation (Donghua)", ["Chinese animation", "Chinese anime", "Chinese 2D animation", "Chinese 3D animation", "donghua"]],
          ["Korean Animation (Aeni)", ["Aeni", "Korean cartoons", "Korean animated series", "Korean animation"]],
          ["Indian Animation", ["Indian cartoons", "Indian animated films", "Indian animated series", "Indian animation"]],
          ["European Animation", ["French animation", "British animation", "German animation", "Spanish animation", "European cartoons"]],
          ["Russian Animation", ["Soviet animation", "Russian cartoons", "Russian animated films", "Soviet cartoons"]],
          ["Southeast Asian Animation", ["Filipino animation", "Indonesian animation", "Thai animation", "Vietnamese animation", "SEA animation"]],
          ["African Animation", ["African animation", "African animated films", "African cartoons"]],
          ["Latin American Animation", ["Latin American animation", "Latin American cartoons", "LATAM animation"]],
          ["Middle Eastern Animation", ["Middle Eastern animation", "Arabic animation", "Arab cartoons"]],
          ["Australian Animation", ["Australian animation", "Australian cartoons", "Oz animation"]],
        ],
      ],
      [
        "Animation Technique",
        [
          ["Traditional 2D", ["Hand-drawn", "cel animation", "frame-by-frame", "traditional hand-drawn"]],
          ["Digital 2D", ["Digital drawing", "vector animation", "2D rigging", "digital 2D"]],
          ["3D CGI", ["CGI animation", "computer animation", "3D rendering", "Pixar-style", "Disney CGI"]],
          ["Stop Motion", ["Frame-by-frame physical animation", "object animation", "stop-motion film"]],
          ["Clay Animation", ["Claymation", "plasticine animation", "clay stop-motion"]],
          ["Puppet Animation", ["Puppet film", "animated puppets", "puppetry animation"]],
          ["Cut-out Animation", ["Paper cut-out", "digital cut-out", "cutout animation"]],
          ["Rotoscoping", ["Rotoscope animation", "traced animation", "rotoscoped film"]],
          ["Motion Graphics", ["Animated graphics", "kinetic typography", "motion design"]],
          ["Mixed Media Animation", ["Hybrid animation", "live-action animation", "mixed technique"]],
          ["Sand Animation", ["Sand art animation", "sand drawing animation"]],
          ["Paint-on-glass Animation", ["Glass painting animation", "paint-on-glass"]],
          ["Experimental Animation", ["Abstract animation", "avant-garde animation", "experimental film"]],
          ["2.5D Animation", ["2.5D", "parallax animation", "layered 2D"]],
          ["Motion Capture", ["Mocap", "motion capture animation", "performance capture"]],
        ],
      ],
      [
        "Animation Content",
        [
          ["Children's Animation", ["Kids cartoons", "preschool animation", "children's cartoons"]],
          ["Family Animation", ["All-ages animation", "family films", "family-friendly"]],
          ["Teen Animation", ["Young adult animation", "teen cartoons", "YA animation"]],
          ["Adult Animation", ["Mature animation", "adult cartoons", "adult-oriented"]],
          ["Educational Animation", ["Learning animation", "instructional animation", "educational cartoons"]],
          ["Documentary Animation", ["Animated documentary", "historical animation", "animated doc"]],
          ["Religious Animation", ["Mythological animation", "spiritual animation", "religious cartoons"]],
          ["Promotional Animation", ["Advertising animation", "branded animation", "promo animation"]],
          ["Experimental Animation", ["Artistic animation", "abstract storytelling", "art animation"]],
        ],
      ],
      [
        "Animation Genre",
        [
          ["Action", ["Fighting", "battles", "combat", "action anime"]],
          ["Adventure", ["Exploration", "quests", "journeys", "adventure anime"]],
          ["Comedy", ["Humour", "slapstick", "parody", "comedy anime"]],
          ["Romance", ["Love story", "romantic comedy", "romance anime"]],
          ["Drama", ["Emotional drama", "tragedy", "drama anime"]],
          ["Fantasy", ["Magic", "supernatural worlds", "fantasy anime"]],
          ["Science Fiction", ["Sci-fi", "futuristic", "space", "sci-fi anime"]],
          ["Horror", ["Supernatural horror", "psychological horror", "horror anime"]],
          ["Mystery", ["Detective", "investigation", "suspense", "mystery anime"]],
          ["Thriller", ["Psychological thriller", "crime thriller", "thriller anime"]],
          ["Slice of Life", ["Everyday life", "school life", "iyashikei", "healing anime"]],
          ["Sports", ["Sports anime", "competitive animation", "sports cartoons"]],
          ["Musical", ["Animated musical", "singing", "music anime"]],
          ["Historical", ["Period animation", "historical fiction", "historical anime"]],
          ["Psychological", ["Mind games", "psychological drama", "psychological anime"]],
          ["Mecha", ["Giant robots", "robot warfare", "mecha anime", "super robot", "real robot"]],
          ["Isekai", ["Another world", "transported to another world", "isekai anime", "reincarnation anime"]],
          ["Superhero", ["Superhero cartoons", "comic-book animation", "superhero anime"]],
          ["Mahou Shoujo", ["Magical girl", "magical girl anime", "mahou shoujo"]],
          ["Harem", ["Harem anime", "harem genre"]],
          ["Yuri", ["Yuri anime", "girls' love", "GL anime"]],
          ["BL", ["Boys' love", "BL anime", "shounen-ai"]],
          ["Josei", ["Josei anime", "women's demographic"]],
          ["Kodomomuke", ["Kodomo anime", "children's demographic"]],
        ],
      ],
      [
        "Animation Format",
        [
          ["Animated Feature Film", ["Animated movie", "feature-length animation", "animated feature"]],
          ["Animated TV Series", ["Cartoon series", "anime series", "animated series"]],
          ["Animated Web Series", ["Web animation", "internet series", "web anime"]],
          ["Animated Short Film", ["Animation short", "short cartoon", "animated short"]],
          ["OVA", ["Original Video Animation", "OVA anime"]],
          ["ONA", ["Original Net Animation", "web anime", "ONA anime"]],
          ["Animated Mini-Series", ["Limited animated series", "mini-series animation"]],
          ["Animated Music Video", ["Anime music video", "AMV", "animated MV"]],
          ["Animated Explainer", ["Explainer video", "educational motion video", "explainer animation"]],
          ["Animated Advertisement", ["Commercial animation", "promotional video", "ad animation"]],
          ["Motion Comic", ["Animated comic", "comic video", "motion comic"]],
          ["Animated Loop", ["Looping animation", "animated GIF", "loop animation"]],
        ],
      ],
    ],
  ),
];

/* ---------------------------- runtime helpers -------------------------------- */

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

/**
 * Specialised filter fields for the Careers, Jobs & Occupations category.
 *
 * These are independent metadata dimensions — NOT main categories. Per the
 * recommended hierarchy, the main structure is Industry → Specialisation →
 * Job group → Occupation, while employment type, workplace, skill level and
 * collar classification are kept as separate filters so every occupation can
 * be refined without flattening the tree.
 */

export type CareerFieldGroup = {
  id: string;
  label: string;
  description: string;
  options: { id: string; label: string; description: string }[];
};

export const CAREER_FIELDS: CareerFieldGroup[] = [
  {
    id: "collar",
    label: "Collar Classification",
    description: "How the occupation is categorised by work nature.",
    options: [
      { id: "blue-collar", label: "Blue-collar", description: "Manual, practical and trade-based work." },
      { id: "white-collar", label: "White-collar", description: "Administrative, professional or office-based work." },
      { id: "pink-collar", label: "Pink-collar", description: "Service, care and people-oriented work." },
      { id: "grey-collar", label: "Grey-collar", description: "Combines technical, practical and service responsibilities." },
      { id: "gold-collar", label: "Gold-collar", description: "Highly specialised expert occupations." },
      { id: "green-collar", label: "Green-collar", description: "Environment and sustainability-related work." },
      { id: "new-collar", label: "New-collar", description: "Technology-oriented work based on specialised practical skills." },
    ],
  },
  {
    id: "skill-level",
    label: "Skill Level",
    description: "The level of expertise an occupation requires.",
    options: [
      { id: "entry-level", label: "Entry-level", description: "Beginner positions with minimal prior experience." },
      { id: "skilled", label: "Skilled", description: "Positions requiring specific training or a trade." },
      { id: "specialist", label: "Specialist", description: "Advanced expertise and advanced qualifications." },
    ],
  },
  {
    id: "employment-type",
    label: "Employment Type",
    description: "How the person is engaged for the work.",
    options: [
      { id: "full-time", label: "Full-time", description: "Permanent full-time employment." },
      { id: "part-time", label: "Part-time", description: "Reduced working hours." },
      { id: "contractual", label: "Contractual", description: "Fixed-term or contract-based engagement." },
      { id: "self-employed", label: "Self-employed", description: "Independent or freelance work." },
    ],
  },
  {
    id: "workplace",
    label: "Workplace",
    description: "The typical environment where the work happens.",
    options: [
      { id: "government", label: "Government", description: "Public-sector or government employment." },
      { id: "private", label: "Private", description: "Private-sector company employment." },
      { id: "on-site", label: "On-site", description: "Work performed at a fixed physical site." },
      { id: "field", label: "Field", description: "Work performed outdoors or on location." },
      { id: "office", label: "Office", description: "Office-based or desk work." },
      { id: "remote", label: "Remote", description: "Work performed from a remote location." },
    ],
  },
];

/** All specialised-field option ids (flattened), for reference. */
export function allCareerFieldOptionIds(): string[] {
  return CAREER_FIELDS.flatMap((group) => group.options.map((opt) => opt.id));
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

/** Normalize a single stored custom category so the arrays the UI relies on
  * (`subcategories`, and each subcategory's `topics`) always exist. Older
  * persisted entries (written before the hierarchical category shape) or
  * manually edited localStorage may lack these fields; without normalization,
  * reading `category.subcategories` / `subcategory.topics` at render time
  * throws "Cannot read properties of undefined" and crashes the whole app. */
function normalizeStoredCategory(raw: unknown): StoredCustomCategory | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  if (typeof c.id !== "string" || typeof c.name !== "string") return null;
  const subcategories: CategorySubcategory[] = Array.isArray(c.subcategories)
    ? c.subcategories
        .filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
        .map((s) => ({
          id: typeof s.id === "string" ? s.id : uid("sub"),
          name: typeof s.name === "string" ? s.name : "Untitled",
          topics: Array.isArray(s.topics)
            ? s.topics
                .filter((t): t is Record<string, unknown> => !!t && typeof t === "object")
                .map((t) => ({
                  name: typeof t.name === "string" ? t.name : "Untitled",
                  subRelatedTerms: Array.isArray(t.subRelatedTerms)
                    ? t.subRelatedTerms.filter((x): x is string => typeof x === "string")
                    : [],
                }))
            : [],
        }))
    : [];
  return {
    id: c.id,
    name: c.name,
    icon: typeof c.icon === "string" ? c.icon : "✨",
    color: typeof c.color === "string" ? c.color : "#64748b",
    description: typeof c.description === "string" ? c.description : "A custom category.",
    subcategories,
    custom: true,
  };
}

/** Normalize the entire persisted custom-category store. */
function normalizeCustomStore(raw: unknown): Record<string, StoredCustomCategory[]> {
  const out: Record<string, StoredCustomCategory[]> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [profileId, list] of Object.entries(raw as Record<string, unknown>)) {
    const categories = Array.isArray(list)
      ? list
          .map(normalizeStoredCategory)
          .filter((c): c is StoredCustomCategory => c !== null)
      : [];
    if (categories.length > 0) out[profileId] = categories;
  }
  return out;
}

function readCustom(): Record<string, StoredCustomCategory[]> {
  if (typeof window === "undefined") return {};
  // Until the app hydrates, return the SSR-safe default so the first
  // client render matches the server HTML (avoids hydration mismatches
  // from persisted localStorage data the server never sees).
  if (!isHydrated()) return {};
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY);
    return raw ? normalizeCustomStore(JSON.parse(raw)) : {};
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
  if (!subcategory.topics.some((t) => t.name.toLowerCase() === trimmed.toLowerCase())) {
    subcategory.topics.push({ name: trimmed, subRelatedTerms: [] });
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
