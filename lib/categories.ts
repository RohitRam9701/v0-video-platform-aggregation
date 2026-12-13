import { isHydrated } from "@/lib/hydration";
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
 * The 22 built-in subject categories. Each expands into subcategories, and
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

  build(
    "Agriculture & Farming",
    "🌾",
    "#65a30d",
    "Farming, livestock, fisheries and agricultural production.",
    [
      ["Farming", ["Crop Farming", "Organic Farming", "Sustainable Agriculture", "Irrigation", "Soil Management", "Seed Technology"]],
      ["Animal Husbandry", ["Dairy Farming", "Livestock Farming", "Poultry Farming", "Cattle Handler", "Animal Breeding", "Veterinary Care"]],
      ["Fisheries & Aquaculture", ["Fish Farming", "Aquaculture", "Fisheries Work", "Aquaculture Technician"]],
      ["Agricultural Technology", ["Agricultural Engineering", "Precision Agriculture", "Agri-robotics", "Farm Management Software", "Agricultural Science"]],
      ["Agribusiness", ["Agri-marketing", "Farm Economics", "Agri-finance", "Supply Chain", "Cooperative Management"]],
    ],
  ),
  build(
    "Construction & Infrastructure",
    "🏗️",
    "#92400e",
    "Building, civil works, infrastructure and construction trades.",
    [
      ["Civil Engineering", ["Structural Engineering", "Surveying", "Geotechnical Engineering", "Transport Engineering", "Water Resources"]],
      ["Building Trades", ["Masonry", "Carpentry", "Plumbing", "Electrical Wiring", "Painting", "Roofing", "Welding"]],
      ["Construction Operations", ["Site Supervision", "Construction Labour", "Crane Operation", "Excavation", "Project Planning"]],
      ["Infrastructure", ["Roads & Highways", "Bridges", "Railways", "Water Supply", "Urban Planning", "Public Infrastructure"]],
      ["Building Materials", ["Concrete Technology", "Steel Construction", "Timber", "Insulation", "Sustainable Materials"]],
    ],
  ),
  build(
    "Manufacturing & Industry",
    "🏭",
    "#b45309",
    "Factory production, industrial processes and manufacturing technology.",
    [
      ["Production", ["Factory Work", "Assembly Line", "Production Engineering", "Production Supervision", "Lean Manufacturing"]],
      ["Machine Operation", ["CNC Operation", "Machine Operating", "Industrial Automation", "Robotics in Manufacturing", "3D Printing"]],
      ["Quality & Control", ["Quality Inspection", "Quality Assurance", "Quality Control", "Testing & Validation"]],
      ["Industrial Engineering", ["Industrial Engineering", "Process Engineering", "Supply Chain", "Industrial Maintenance", "Safety Engineering"]],
      ["Manufacturing Sectors", ["Textiles", "Food Processing", "Electronics Manufacturing", "Automotive Manufacturing", "Pharmaceuticals"]],
    ],
  ),
  build(
    "Transportation & Logistics",
    "🚛",
    "#0891b2",
    "Moving people and goods — driving, aviation, rail, shipping and logistics.",
    [
      ["Road Transport", ["Truck Driving", "Bus Driving", "Taxi & Ride-hailing", "Delivery Driving", "Auto-rickshaw", "Chauffeur"]],
      ["Aviation", ["Piloting", "Aviation Maintenance", "Air Traffic Control", "Aviation Operations", "Ground Handling"]],
      ["Rail & Transit", ["Train Driving", "Locomotive Engineering", "Rail Operations", "Metro & Transit", "Railway Maintenance"]],
      ["Shipping & Maritime", ["Ship Captain", "Maritime Operations", "Port Operations", "Maritime Engineering", "Shipping Logistics"]],
      ["Logistics & Warehousing", ["Warehouse Operations", "Forklift Operation", "Inventory Management", "Supply Chain Coordination", "Courier & Delivery", "Fleet Management"]],
    ],
  ),
  build(
    "Healthcare & Medicine",
    "⚕️",
    "#dc2626",
    "Medical care, nursing, pharmacy and allied health professions.",
    [
      ["Medical Practice", ["Doctor", "Surgeon", "Physician", "Diagnostic Medicine", "Clinical Practice"]],
      ["Nursing & Care", ["Nursing", "Healthcare Assistant", "Caregiving", "Patient Care", "Paramedics"]],
      ["Pharmacy & Allied Health", ["Pharmacy", "Pharmacology", "Dentistry", "Physiotherapy", "Radiography", "Medical Lab Technology"]],
      ["Medical Specialties", ["Cardiology", "Neurology", "Oncology", "Pediatrics", "Emergency Medicine", "Obstetrics"]],
      ["Public Health", ["Epidemiology", "Health Promotion", "Disease Prevention", "Community Health", "Healthcare Administration"]],
    ],
  ),
  build(
    "Retail & Commerce",
    "🛒",
    "#ca8a04",
    "Retail, wholesale, trade and commercial business.",
    [
      ["Retail Operations", ["Shop Management", "Cashiing", "Sales Assistant", "Store Operations", "Retail Management"]],
      ["Trade & Wholesale", ["Wholesale Trade", "Merchandising", "Purchasing", "Trade Relations", "Distribution"]],
      ["E-commerce", ["Online Selling", "E-commerce Operations", "Digital Retail", "Marketplace Management", "Dropshipping"]],
      ["Customer Commerce", ["Customer Service", "Sales", "Tele-sales", "Customer Relations", "Retail Marketing"]],
    ],
  ),
  build(
    "Government & Public Services",
    "🏛️",
    "#0f766e",
    "Government administration, public services and civic institutions.",
    [
      ["Public Administration", ["Civil Service", "Administrative Officer", "Government Clerk", "Revenue Administration", "Policy Implementation"]],
      ["Public Sector Engineering", ["Public Works", "Government Engineer", "Municipal Engineering", "Infrastructure Administration"]],
      ["Civic Services", ["Municipal Services", "Public Utilities", "Civil Registration", "Social Welfare", "Public Health Administration"]],
      ["Government Education", ["Government Teacher", "Public Education Administration", "Education Policy"]],
    ],
  ),
  build(
    "Careers, Jobs & Occupations",
    "🎯",
    "#7c3aed",
    "Every occupation organised by industry: industry → specialisation → job group → occupation. Connects career guidance, training and practical videos to real jobs.",
    [
      ["Agriculture & Farming", ["Farmer", "Agricultural Labourer", "Farm Manager", "Agricultural Engineer", "Agronomist", "Horticulturist", "Tractor Operator", "Irrigation Technician", "Agricultural Scientist", "Seed Technician"]],
      ["Animal Husbandry & Fisheries", ["Dairy Farmer", "Livestock Farmer", "Cattle Handler", "Poultry Farmer", "Veterinary Doctor", "Veterinary Assistant", "Fisheries Worker", "Fish Farmer", "Aquaculture Technician", "Animal Breeder"]],
      ["Construction & Civil Infrastructure", ["Civil Engineer", "Architect", "Mason", "Plumber", "Electrician", "Carpenter", "Welder", "Painter", "Roofer", "Construction Labourer", "Crane Operator", "Site Supervisor"]],
      ["Manufacturing & Industrial Production", ["Factory Worker", "Machine Operator", "Production Engineer", "Assembly-line Worker", "Quality Inspector", "Industrial Technician", "Production Supervisor", "CNC Operator"]],
      ["Mechanical & Automotive", ["Mechanical Engineer", "Automobile Mechanic", "Motorcycle Mechanic", "Diesel Mechanic", "Vehicle Technician", "Auto Electrician", "Service Advisor", "Bodywork Technician"]],
      ["Electrical & Electronics", ["Electrical Engineer", "Electrician", "Electronics Technician", "Electrical Maintenance Worker", "Solar Panel Technician", "Instrumentation Technician", "Circuit Repair Technician"]],
      ["Plumbing, Repair & Maintenance", ["Plumber", "Pipe Fitter", "AC Technician", "Refrigeration Technician", "Appliance Repairer", "Lift Technician", "Maintenance Worker", "Equipment Repair Technician"]],
      ["Transportation & Driving", ["Truck Driver", "Bus Driver", "Taxi Driver", "Chauffeur", "Train Driver", "Locomotive Technician", "Pilot", "Ship Captain", "Delivery Driver", "Auto-rickshaw Driver"]],
      ["Logistics & Warehousing", ["Warehouse Worker", "Delivery Executive", "Courier", "Logistics Coordinator", "Forklift Operator", "Loader", "Packer", "Inventory Controller", "Supply Chain Manager"]],
      ["Retail & Commerce", ["Shopkeeper", "Cashier", "Salesperson", "Store Manager", "Retail Assistant", "Merchandiser", "Wholesale Trader", "Purchasing Officer"]],
      ["Hospitality & Tourism", ["Hotel Manager", "Chef", "Cook", "Waiter", "Housekeeping Attendant", "Receptionist", "Tour Guide", "Travel Agent", "Hotel Maintenance Worker"]],
      ["Food Production & Processing", ["Food Processing Worker", "Food Technologist", "Baker", "Butcher", "Dairy Technician", "Food Safety Inspector", "Packaging Operator"]],
      ["Healthcare & Medicine", ["Doctor", "Surgeon", "Nurse", "Pharmacist", "Dentist", "Physiotherapist", "Medical Laboratory Technician", "Radiographer", "Paramedic", "Healthcare Assistant"]],
      ["Education & Training", ["School Teacher", "Professor", "Lecturer", "Tutor", "Trainer", "Educational Counsellor", "Special Education Teacher", "Vocational Instructor", "Academic Researcher"]],
      ["Information Technology & Computing", ["Software Developer", "Web Developer", "Data Analyst", "Data Scientist", "Cybersecurity Analyst", "Network Engineer", "IT Support Technician", "System Administrator", "Cloud Engineer"]],
      ["Telecommunications & Networking", ["Telecom Engineer", "Fibre-optic Technician", "Broadband Installer", "Network Technician", "Tower Technician", "Telecommunications Operator"]],
      ["Banking, Finance & Insurance", ["Bank Employee", "Accountant", "Auditor", "Financial Analyst", "Investment Analyst", "Insurance Agent", "Loan Officer", "Tax Consultant", "Actuary"]],
      ["Business, Management & Administration", ["Business Manager", "HR Executive", "Office Administrator", "Operations Manager", "Project Manager", "Business Analyst", "Management Consultant", "Executive Assistant"]],
      ["Sales, Marketing & Customer Service", ["Sales Executive", "Marketing Manager", "Digital Marketer", "Call-centre Agent", "Customer Support Executive", "Telesales Agent", "Technical Support Specialist", "Back-office Executive"]],
      ["Government & Public Administration", ["Civil Servant", "Government Clerk", "Administrative Officer", "Revenue Officer", "Municipal Worker", "Public-sector Engineer", "Government Teacher"]],
      ["Police, Defence & Emergency Services", ["Police Officer", "Soldier", "Firefighter", "Paramedic", "Rescue Worker", "Security Guard", "Disaster Management Specialist"]],
      ["Law & Legal Services", ["Lawyer", "Advocate", "Judge", "Legal Advisor", "Paralegal", "Legal Assistant", "Court Clerk", "Legal Researcher"]],
      ["Science & Research", ["Physicist", "Chemist", "Biologist", "Mathematician", "Astronomer", "Geologist", "Laboratory Technician", "Research Scientist"]],
      ["Mining, Oil & Natural Resources", ["Miner", "Mining Engineer", "Geologist", "Drilling Operator", "Petroleum Engineer", "Oil-rig Worker", "Mining Technician"]],
      ["Energy & Renewable Energy", ["Power Plant Operator", "Electrical Engineer", "Solar Technician", "Wind Turbine Technician", "Energy Auditor", "Renewable Energy Researcher"]],
      ["Environment & Conservation", ["Environmental Engineer", "Environmental Scientist", "Forest Officer", "Wildlife Conservationist", "Forestry Worker", "Waste Management Worker", "Environmental Inspector"]],
      ["Cleaning, Sanitation & Waste Management", ["Cleaner", "Housekeeper", "Sanitation Worker", "Street Cleaner", "Waste Collector", "Recycling Plant Operator", "Sewage Treatment Technician"]],
      ["Domestic & Household Services", ["Domestic Worker", "Cook", "Housemaid", "Babysitter", "Nanny", "Home Attendant", "Caretaker", "Household Maintenance Worker"]],
      ["Beauty, Grooming & Personal Care", ["Barber", "Hairdresser", "Beautician", "Makeup Artist", "Cosmetologist", "Nail Technician", "Skincare Specialist", "Massage Therapist"]],
      ["Arts, Design & Creative Industries", ["Graphic Designer", "Animator", "Illustrator", "Painter", "Sculptor", "Fashion Designer", "Interior Designer", "Photographer", "Architect"]],
      ["Media, Journalism & Entertainment", ["Journalist", "Reporter", "News Anchor", "Actor", "Filmmaker", "Editor", "Cinematographer", "Musician", "Sound Engineer", "Content Creator"]],
      ["Sports & Fitness", ["Professional Athlete", "Coach", "Sports Trainer", "Referee", "Fitness Instructor", "Gym Trainer", "Sports Physiotherapist", "Sports Analyst"]],
      ["Textile, Clothing & Handicrafts", ["Tailor", "Seamstress", "Weaver", "Garment Worker", "Textile Engineer", "Fashion Merchandiser", "Embroidery Worker", "Handicraft Artisan"]],
      ["Education Technology & Vocational Training", ["Technical Trainer", "IT Instructor", "Industrial Skills Trainer", "Vocational Teacher", "Instructional Designer", "Online Course Creator"]],
      ["Research, Consulting & Specialist Services", ["Management Consultant", "Technical Consultant", "Business Consultant", "Policy Researcher", "Market Researcher", "Industry Specialist"]],
    ],
  ),

  // ---------------------------------------------------------------------------
  // Animation & Animated Media — comprehensive classification.
  // Five independent dimensions, each a separate category so they never
  // collapse into one flat tree. Subcategory naming uses the "Descriptive
  // Name (Common Industry Term)" convention.
  // ---------------------------------------------------------------------------

  // Dimension A: Origin / Industry / Region
  build(
    "Animation",
    "🎞️",
    "#ec4899",
    "Animated video classified by animation tradition, industry and region of origin.",
    [
      ["Japanese Animation (Anime)", ["Japanese anime", "Japanese animation", "TV anime", "anime film"]],
      ["Western Animation (Cartoons)", ["Cartoon", "American cartoon", "British cartoon", "animated sitcom"]],
      ["Chinese Animation (Donghua)", ["Chinese animation", "Chinese anime", "Chinese 2D animation", "Chinese 3D animation"]],
      ["Korean Animation (Aeni)", ["Aeni", "Korean cartoons", "Korean animated series"]],
      ["Indian Animation", ["Indian cartoons", "Indian animated films", "Indian animated series"]],
      ["European Animation", ["French animation", "British animation", "German animation", "Spanish animation"]],
      ["Russian Animation", ["Soviet animation", "Russian cartoons", "Russian animated films"]],
      ["Southeast Asian Animation", ["Filipino animation", "Indonesian animation", "Thai animation", "Vietnamese animation"]],
      ["African Animation", ["African animation", "African animated films"]],
      ["Latin American Animation", ["Latin American animation", "Latin American cartoons"]],
      ["Middle Eastern Animation", ["Middle Eastern animation", "Arabic animation"]],
      ["Australian Animation", ["Australian animation", "Australian cartoons"]],
    ],
  ),

  // Dimension B: Animation Technique (production method — independent of region)
  build(
    "Animation Technique",
    "🖌️",
    "#06b6d4",
    "How the animation is produced — applies across all animation traditions.",
    [
      ["Traditional 2D", ["Hand-drawn", "cel animation", "frame-by-frame"]],
      ["Digital 2D", ["Digital drawing", "vector animation", "2D rigging"]],
      ["3D CGI", ["CGI animation", "computer animation", "3D rendering"]],
      ["Stop Motion", ["Frame-by-frame physical animation", "object animation"]],
      ["Clay Animation", ["Claymation", "plasticine animation"]],
      ["Puppet Animation", ["Puppet film", "animated puppets"]],
      ["Cut-out Animation", ["Paper cut-out", "digital cut-out"]],
      ["Rotoscoping", ["Rotoscope animation", "traced animation"]],
      ["Motion Graphics", ["Animated graphics", "kinetic typography"]],
      ["Mixed Media Animation", ["Hybrid animation", "live-action animation"]],
      ["Sand Animation", ["Sand art animation"]],
      ["Paint-on-glass Animation", ["Glass painting animation"]],
      ["Experimental Animation", ["Abstract animation", "avant-garde animation"]],
    ],
  ),

  // Dimension C: Content / Target Audience
  build(
    "Animation Content",
    "👥",
    "#8b5cf6",
    "Animated content classified by target audience and content type.",
    [
      ["Children's Animation", ["Kids cartoons", "preschool animation"]],
      ["Family Animation", ["All-ages animation", "family films"]],
      ["Teen Animation", ["Young adult animation", "teen cartoons"]],
      ["Adult Animation", ["Mature animation", "adult cartoons"]],
      ["Educational Animation", ["Learning animation", "instructional animation"]],
      ["Documentary Animation", ["Animated documentary", "historical animation"]],
      ["Religious Animation", ["Mythological animation", "spiritual animation"]],
      ["Promotional Animation", ["Advertising animation", "branded animation"]],
      ["Experimental Animation", ["Artistic animation", "abstract storytelling"]],
    ],
  ),

  // Dimension D: Genre
  build(
    "Animation Genre",
    "⚔️",
    "#ef4444",
    "Story genres commonly found in animated content.",
    [
      ["Action", ["Fighting", "battles", "combat"]],
      ["Adventure", ["Exploration", "quests", "journeys"]],
      ["Comedy", ["Humour", "slapstick", "parody"]],
      ["Romance", ["Love story", "romantic comedy"]],
      ["Drama", ["Emotional drama", "tragedy"]],
      ["Fantasy", ["Magic", "supernatural worlds"]],
      ["Science Fiction", ["Sci-fi", "futuristic", "space"]],
      ["Horror", ["Supernatural horror", "psychological horror"]],
      ["Mystery", ["Detective", "investigation", "suspense"]],
      ["Thriller", ["Psychological thriller", "crime thriller"]],
      ["Slice of Life", ["Everyday life", "school life"]],
      ["Sports", ["Sports anime", "competitive animation"]],
      ["Musical", ["Animated musical", "singing"]],
      ["Historical", ["Period animation", "historical fiction"]],
      ["Psychological", ["Mind games", "psychological drama"]],
      ["Mecha", ["Giant robots", "robot warfare"]],
      ["Isekai", ["Another world", "transported to another world"]],
      ["Superhero", ["Superhero cartoons", "comic-book animation"]],
    ],
  ),

  // Dimension E: Release / Distribution Format
  build(
    "Animation Format",
    "📺",
    "#22c55e",
    "Release and distribution formats for animated content.",
    [
      ["Animated Feature Film", ["Animated movie", "feature-length animation"]],
      ["Animated TV Series", ["Cartoon series", "anime series"]],
      ["Animated Web Series", ["Web animation", "internet series"]],
      ["Animated Short Film", ["Animation short", "short cartoon"]],
      ["OVA", ["Original Video Animation"]],
      ["ONA", ["Original Net Animation", "web anime"]],
      ["Animated Mini-Series", ["Limited animated series"]],
      ["Animated Music Video", ["Anime music video", "AMV", "animated MV"]],
      ["Animated Explainer", ["Explainer video", "educational motion video"]],
      ["Animated Advertisement", ["Commercial animation", "promotional video"]],
      ["Motion Comic", ["Animated comic", "comic video"]],
      ["Animated Loop", ["Looping animation", "animated GIF"]],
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
            ? s.topics.filter((t): t is string => typeof t === "string")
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
