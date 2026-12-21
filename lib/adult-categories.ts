/**
 * UNRESTRICTED MODE — BROAD SUBJECT TAXONOMY (hierarchical, 4 levels).
 *
 * Mirrors the normal mode's category structure: a rail of top-level subject
 * categories, each expanding into subcategories, each subcategory listing
 * related topics, and each topic carrying sub-related terms (synonyms,
 * specific types, search keywords) — the browse-by-subject navigation for
 * Unrestricted Mode.
 *
 * The taxonomy combines Normal Mode vocabulary with additional
 * cross-domain subject areas. It is not limited to adult media or platform
 * directories: the same everyday concepts can be reused in new contexts such
 * as food-related interests, medical incidents, censorship, crime and media.
 *
 * Configured sources may reference relevant subcategory ids where applicable.
 * The virtual "all" filter is a discovery filter, not a subject category.
 *
 * Note: content tagged "incest"/"family" refers to fictional step-relationship
 * role-play between consenting 18+ adult performers, not real relatives.
 */

export interface AdultCategoryTopic {
  name: string;
  /** 4th-level terms: synonyms, specific types, search keywords. */
  subRelatedTerms: string[];
}

export interface AdultCategorySubcategory {
  id: string;
  name: string;
  /** 3rd-level: related terms (each may have sub-related terms). */
  topics: AdultCategoryTopic[];
}

export interface AdultCategorySubject {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  subcategories: AdultCategorySubcategory[];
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
  rows: Array<[string, Array<[string, string[]]>]>,
): AdultCategorySubject {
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

/**
 * The top-level Unrestricted Mode categories. "all" is a virtual filter (every site)
 * and is handled separately — it is not part of this array.
 */
export const ADULT_CATEGORIES: AdultCategorySubject[] = [
  build(
    "Video Platforms",
    "🎬",
    "#ec4899",
    "Free tube sites, premium studios and the in-app Spectrum platform.",
    [
      [
        "Free Tube Sites",
        [
          ["Amateur", ["Real Amateur", "User Uploads", "DIY Content"]],
          ["Gonzo", ["Gonzo Style", "Direct-to-camera", "POV-adjacent"]],
          ["Hardcore", ["Explicit", "Hardcore Content", "Uncensored"]],
          ["Softcore", ["Sensual", "Softcore", "Suggestive"]],
          ["Reality", ["Reality Style", "Staged Reality", "Pseudo-reality"]],
          ["Point-of-View", ["POV", "First-person", "Viewer POV"]],
          ["Verified Creators", ["Verified Amateurs", "ID-verified", "Real Couples"]],
          ["Trending", ["Popular Now", "Trending Clips", "Current Hits"]],
        ],
      ],
      [
        "Premium Studios",
        [
          ["Feature Films", ["Feature-length", "Producer Films", "Studio Films"]],
          ["Series", ["Episodic", "Series Content", "Multi-episode"]],
          ["High Production", ["High-end", "Cinematic", "Studio Quality"]],
          ["Exclusive Content", ["Exclusives", "Member Content", "Subscriber-only"]],
          ["Subscriptions", ["Subscriptions", "Membership", "Recurring"]],
          ["Interracial", ["Cross-race", "Interracial Content"]],
        ],
      ],
      [
        "In-App Platform",
        [
          ["Spectrum", ["Spectrum App", "In-app Spectrum", "Built-in"]],
          ["Own Uploads", ["User Uploads", "Personal Uploads", "Own Content"]],
          ["Private Collection", ["Private Vault", "Saved Content", "Personal Library"]],
        ],
      ],
    ],
  ),
  build(
    "Animation",
    "🎞️",
    "#0ea5e9",
    "Anime, cartoons and animated video across regions, techniques, genres and formats.",
    [
      [
        "Animation by Origin",
        [
          ["Japanese Animation (Anime)", ["Japanese anime", "TV anime", "Anime films"]],
          ["Chinese Animation (Donghua)", ["Donghua", "Chinese animation"]],
          ["Korean Animation (Aeni)", ["Aeni", "Korean animation"]],
          ["Western Animation (Cartoons)", ["Western animation", "Cartoon series"]],
          ["Indian Animation", ["Indian animation", "Indian cartoons"]],
          ["Other Regional Animation", ["Global animation", "International cartoons"]],
        ],
      ],
      [
        "Animation Technique",
        [
          ["Traditional 2D", ["2D animation", "Hand-drawn animation"]],
          ["3D CGI", ["3D animation", "CGI", "Computer animation"]],
          ["Stop Motion", ["Stop motion", "Claymation", "Puppetry"]],
          ["Motion Graphics", ["Motion design", "Animated graphics"]],
          ["Experimental Animation", ["Abstract animation", "Experimental film"]],
        ],
      ],
      [
        "Animation Content",
        [
          ["Children's Animation", ["Children's cartoons", "Preschool animation"]],
          ["Family Animation", ["Family animation", "All-ages animation"]],
          ["Teen & Adult Animation", ["Teen animation", "Adult animation"]],
          ["Educational Animation", ["Educational cartoons", "Animated lessons"]],
          ["Documentary Animation", ["Animated documentary", "Historical animation"]],
        ],
      ],
      [
        "Animation Genre",
        [
          ["Action & Adventure", ["Action anime", "Adventure cartoons"]],
          ["Comedy", ["Comedy anime", "Animated comedy"]],
          ["Fantasy & Science Fiction", ["Fantasy animation", "Sci-fi anime"]],
          ["Drama & Romance", ["Animated drama", "Romance anime"]],
          ["Slice of Life", ["Slice-of-life anime", "Everyday stories"]],
          ["Mecha & Isekai", ["Mecha anime", "Isekai"]],
        ],
      ],
      [
        "Animation Format",
        [
          ["Animated Feature Films", ["Animated movies", "Feature animation"]],
          ["Animated Series", ["Anime series", "Cartoon series"]],
          ["Short Films", ["Animated shorts", "Cartoon shorts"]],
          ["OVA & ONA", ["Original Video Animation", "Original Net Animation"]],
        ],
      ],
    ],
  ),
  build(
    "Creator Platforms",
    "🎥",
    "#8b5cf6",
    "Subscription and creator-driven platforms where performers sell content directly.",
    [
      [
        "Subscription Platforms",
        [
          ["Pay-per-Content", ["PPV", "Pay-per-view", "Per-content Payment"]],
          ["Custom Content", ["Custom Requests", "Made-to-order", "Custom Videos"]],
          ["Direct Messaging", ["DMs", "Direct Chat", "Private Messages"]],
          ["Tip-based", ["Tipping", "Tips", "Gift-based"]],
          ["Exclusive Feeds", ["Subscriber Feed", "Exclusive Feed", "Member Feed"]],
        ],
      ],
      [
        "Clip Markets",
        [
          ["Fetish Clips", ["Fetish Clip", "Niche Clips", "Specialty Clips"]],
          ["Custom Requests", ["Requested Content", "Custom Orders", "Bespoke"]],
          ["Selling Content", ["Content Sales", "Selling Clips", "Creator Sales"]],
          ["Clip Sales", ["Clip Store", "Clip Market", "Selling Videos"]],
        ],
      ],
    ],
  ),
  build(
    "Live Cams",
    "🟡",
    "#f59e0b",
    "Live webcam and interactive adult streaming platforms.",
    [
      [
        "Live Video Cams",
        [
          ["Interactive Shows", ["Live Interaction", "Interactive Cam", "Two-way Cam"]],
          ["Tip-based Shows", ["Tip Shows", "Tip-driven", "Tip-goal Shows"]],
          ["Private Shows", ["Private Sessions", "Private Cam", "One-on-one"]],
          ["Group Shows", ["Group Sessions", "Multi-viewer", "Public Group"]],
          ["Cam Performers", ["Cam Models", "Cam Performers", "Live Performers"]],
        ],
      ],
      [
        "Phone & Chat",
        [
          ["Phone Sex", ["Phone Calls", "Phone Service", "Audio Calls"]],
          ["Text Chat", ["Texting", "Chat Service", "Messaging"]],
          ["Direct Calls", ["Direct Line", "1-on-1 Calls", "Personal Calls"]],
          ["Paid Chat", ["Paid Messaging", "Paid Text", "Subscription Chat"]],
        ],
      ],
    ],
  ),
  build(
    "Fetish & BDSM",
    "🟣",
    "#7c3aed",
    "BDSM, domination and niche fetish content.",
    [
      [
        "BDSM & Domination",
        [
          ["Bondage", ["Restraint", "Tie-up", "Restrained Play"]],
          ["Domination", ["Dominant Play", "Control", "Power Exchange"]],
          ["Submission", ["Submissive Play", "Surrender", "Obedience"]],
          ["Pain Play", ["Impact Play", "Pain Play", "Sensation Play"]],
          ["Rope Play", ["Shibari", "Rope Bondage", "Rope Art"]],
          ["Discipline", ["Discipline Play", "Training", "Rules & Protocols"]],
          ["Dominant Women", ["Dominatrix", "Femdom", "Dominant Women"]],
        ],
      ],
      [
        "Fetish Sites",
        [
          ["Foot Fetish", ["Foot Worship", "Feet Content", "Foot Play"]],
          ["Fetish Gear", ["Leather", "Latex", "Fetish Equipment", "Rigging Gear"]],
          ["Tickling", ["Tickle Play", "Tickling Fetish", "Tickle Content"]],
          ["Wet & Messy", ["WAM", "Wet Play", "Messy Content"]],
          ["Body Fetish", ["Body Worship", "Body Focus", "Curves"]],
          ["Roleplay", ["Fantasy Roleplay", "Character Roleplay", "Scenario Play"]],
        ],
      ],
    ],
  ),
  build(
    "Erotic Media",
    "📚",
    "#06b6d4",
    "Erotic literature and audio content.",
    [
      [
        "Erotic Stories",
        [
          ["Erotica", ["Erotic Writing", "Erotic Literature", "Sensual Fiction"]],
          ["Fanfiction", ["Fan Fiction", "Fan Stories", "Fan Works"]],
          ["Memoir", ["Personal Memoir", "Real-life Memoir", "Autobiographical"]],
          ["Audio Erotica", ["Audio Erotica", "Erotic Audio", "Audio Stories"]],
          ["Literary Works", ["Literary Erotica", "Fiction", "Written Content"]],
          ["Romance", ["Romantic Fiction", "Romance", "Love Stories"]],
        ],
      ],
      [
        "Erotic Audio",
        [
          ["ASMR", ["ASMR Audio", "Sensory Audio", "Whisper Audio"]],
          ["Audio Erotica", ["Audio Erotica", "Erotic Audio", "Sound Erotica"]],
          ["Soundgasm", ["Soundgasm", "Audio Climax", "Sound Release"]],
          ["Voice Roleplay", ["Voice Acting", "Voice Roleplay", "Voice Stories"]],
          ["Audio Stories", ["Audio Fiction", "Narrative Audio", "Story Audio"]],
          ["Hypnosis", ["Erotic Hypnosis", "Hypnotic Audio", "Trance Audio"]],
        ],
      ],
    ],
  ),
  build(
    "Content Themes",
    "🏷️",
    "#f43f5e",
    "Genre and content-tag themes that can apply across site types.",
    [
      [
        "Performer & Orientation",
        [
          ["Amateur", ["Real Amateur", "Non-pro", "Unprofessional"]],
          ["MILF", ["Mature Woman", "Older Woman", "MILF Content"]],
          ["LGBTQ+", ["Queer Content", "LGBTQ+ Content", "Diverse Orientation"]],
          ["Interracial", ["Cross-race", "Interracial Content", "Mixed Race"]],
          ["BBW", ["Fuller Figure", "BBW Content", "Plus-size"]],
          ["Transgender", ["Trans Content", "Transgender", "Trans Performers"]],
          ["Lesbian", ["Lesbian Content", "Female-female", "Girl-girl"]],
          ["Gay", ["Gay Content", "Male-male", "Gay Performers"]],
          ["Mature", ["Older Performers", "Mature Content", "Experienced"]],
          ["Verified", ["ID-verified", "Verified Performers", "Verified Content"]],
        ],
      ],
      [
        "Narrative & Roleplay",
        [
          ["Fauxcest", ["Faux-family", "Step-roleplay", "Fictional Family"]],
          ["Step-family", ["Step-relationship", "Step-roleplay", "Fictional Step"]],
          ["Romance", ["Romantic", "Romantic Content", "Love-themed"]],
          ["Erotic Hypnosis", ["Hypnotic Play", "Mind-control", "Hypnotic Theme"]],
          ["Roleplay", ["Character Play", "Scenario", "Role-play"]],
          ["Taboo", ["Taboo Theme", "Forbidden Theme", "Taboo Fantasy"]],
          ["Hypnosis", ["Hypnotic Theme", "Mind Play", "Hypnotic Content"]],
        ],
      ],
    ],
  ),
  build(
    "Sex Education & Health",
    "⚕️",
    "#22c55e",
    "Informative sex education and sexual wellness resources.",
    [
      [
        "Sex Education",
        [
          ["Reproduction", ["Reproductive Health", "Fertility", "Reproduction Basics"]],
          ["Contraception", ["Birth Control", "Contraceptive", "Protection"]],
          ["Sexual Health", ["Sexual Wellness", "Health Basics", "Sexual Health Care"]],
          ["Consent", ["Consent Basics", "Consensual Practice", "Consent Education"]],
          ["Anatomy", ["Body Anatomy", "Physiology", "Anatomical Basics"]],
          ["STI Awareness", ["STD Awareness", "Sexual Health Awareness", "Infection Prevention"]],
          ["Relationships", ["Relational Health", "Partnership", "Relationship Basics"]],
        ],
      ],
      [
        "Sexual Wellness",
        [
          ["Pleasure", ["Pleasure Education", "Enjoyment", "Sensual Wellness"]],
          ["Wellness", ["Sexual Wellness", "Wellbeing", "Holistic Wellness"]],
          ["Communication", ["Communication Skills", "Partner Communication", "Talking About Sex"]],
          ["Boundaries", ["Setting Boundaries", "Personal Limits", "Boundary Setting"]],
          ["Self-Care", ["Self-care", "Personal Wellness", "Self-nurture"]],
          ["Intimacy", ["Intimate Health", "Closeness", "Intimate Wellness"]],
        ],
      ],
    ],
  ),

  build(
    "Violence & Graphic Documentation",
    "🩸",
    "#dc2626",
    "Real-world documentation of violence, injuries, death and forensic evidence.",
    [
      ["Graphic Violence & Injuries", [
        ["Graphic Violence", ["Real-world Violence", "Documentary Footage", "Incident Recording"]],
        ["Severe Injuries", ["Traumatic Injuries", "Critical Injuries", "Emergency Medicine"]],
        ["Wounds & Burns", ["Open Wounds", "Burn Injuries", "Injury Documentation"]],
        ["Amputation & Mutilation", ["Traumatic Amputation", "Mutilation", "Forensic Documentation"]],
        ["Blood & Gore", ["Graphic Imagery", "Gory Footage", "Disturbing Images"]],
      ]],
      ["Death & Mortality", [
        ["Fatal Incidents", ["Accidental Deaths", "Violent Deaths", "Incident Footage"]],
        ["Death Documentation", ["Mortality", "Death Records", "Documentary Evidence"]],
        ["Autopsy & Postmortem", ["Postmortem Examination", "Forensic Autopsy", "Pathology"]],
        ["End-of-life", ["Palliative Care", "Hospice", "Death and Dying"]],
      ]],
      ["Forensic Documentation", [
        ["Forensic Medicine", ["Forensic Pathology", "Medical Examiner", "Clinical Forensics"]],
        ["Crime Scene Documentation", ["Crime Scene Photography", "Evidence Recording", "Scene Investigation"]],
        ["Forensic Science", ["Trace Evidence", "DNA Evidence", "Laboratory Analysis"]],
      ]],
    ],
  ),
  build(
    "War, Conflict & Atrocities",
    "⚔️",
    "#b91c1c",
    "Armed conflict, frontline reporting, atrocities and humanitarian consequences.",
    [
      ["Armed Conflicts", [
        ["Wars", ["International Wars", "Civil Wars", "Historical Conflicts"]],
        ["Military Operations", ["Military Campaigns", "Peacekeeping", "Combat Operations"]],
        ["Frontline Documentation", ["Combat Footage", "Eyewitness Recording", "War Correspondents"]],
      ]],
      ["War Crimes & Atrocities", [
        ["War Crimes", ["International Humanitarian Law", "Investigations", "Tribunals"]],
        ["Genocide & Mass Atrocities", ["Genocide Documentation", "Mass Atrocities", "Survivor Testimony"]],
        ["Civilian Harm", ["Civilian Casualties", "Displacement", "Humanitarian Impact"]],
      ]],
      ["Civil & Political Violence", [
        ["Civil Unrest", ["Riots", "Protests", "Political Clashes"]],
        ["State Violence", ["State Repression", "Police Violence", "Human Rights Documentation"]],
        ["Insurgencies", ["Rebellions", "Armed Movements", "Conflict Reporting"]],
      ]],
    ],
  ),
  build(
    "Crime & Criminal Justice",
    "⚖️",
    "#7c2d12",
    "Crime reporting, investigations, criminal justice and institutional documentation.",
    [
      ["Criminal Investigations", [
        ["Case Files", ["Investigative Reporting", "Evidence Review", "Cold Cases"]],
        ["Forensic Investigations", ["Digital Forensics", "Crime Scene Analysis", "Forensic Evidence"]],
        ["Unsolved Cases", ["Unsolved Crimes", "Missing Persons", "Historical Cases"]],
      ]],
      ["Organized & Underground Crime", [
        ["Organized Crime", ["Criminal Networks", "Syndicates", "Gang Activity"]],
        ["Black Markets", ["Illicit Trade", "Contraband", "Smuggling Documentation"]],
        ["Human Trafficking", ["Trafficking Investigations", "Survivor Accounts", "Prevention"]],
      ]],
      ["Criminal Justice", [
        ["Prisons & Incarceration", ["Prison Conditions", "Prison Life", "Incarceration"]],
        ["Courts & Trials", ["Criminal Trials", "Courtroom Footage", "Legal Proceedings"]],
        ["Policing", ["Police Procedures", "Law Enforcement", "Police Accountability"]],
      ]],
    ],
  ),
  build(
    "Disasters & Accidents",
    "🚨",
    "#ea580c",
    "Natural disasters, industrial failures, accidents, rescue and aftermath documentation.",
    [
      ["Natural Disasters", [
        ["Earthquakes", ["Seismic Events", "Earthquake Aftermath", "Rescue Operations"]],
        ["Floods & Storms", ["Flooding", "Cyclones", "Hurricanes", "Storm Damage"]],
        ["Wildfires & Extreme Weather", ["Wildfires", "Heatwaves", "Extreme Weather Events"]],
      ]],
      ["Industrial & Infrastructure Accidents", [
        ["Industrial Disasters", ["Factory Accidents", "Chemical Incidents", "Workplace Disasters"]],
        ["Structural Failures", ["Building Collapse", "Bridge Failure", "Engineering Investigation"]],
        ["Power & Utility Failures", ["Blackouts", "Grid Failures", "Infrastructure Disruption"]],
      ]],
      ["Transportation Accidents", [
        ["Aviation Accidents", ["Aircraft Incidents", "Crash Investigation", "Flight Safety"]],
        ["Road & Rail Accidents", ["Road Collisions", "Railway Accidents", "Accident Reconstruction"]],
        ["Maritime Accidents", ["Shipwrecks", "Maritime Disasters", "Rescue at Sea"]],
      ]],
      ["Emergency Response", [
        ["Rescue Operations", ["Search and Rescue", "Emergency Response", "First Responders"]],
        ["Disaster Aftermath", ["Recovery", "Reconstruction", "Relief Operations"]],
      ]],

      ["Automotive & Vehicles", [
        ["Road Vehicles", ["Cars", "Motorcycles", "Commercial Vehicles", "Vehicle Types"]],
        ["Vehicle Safety", ["Road Safety", "Vehicle Safety", "Traffic Incidents", "Crash Documentation"]],
        ["Automotive Engineering", ["Vehicle Design", "Vehicle Maintenance", "Mechanical Failures"]],
        ["Automotive Culture", ["Car Culture", "Motorcycle Culture", "Vehicle Modification"]],
      ]],
      ["Construction & Infrastructure", [
        ["Construction", ["Building Construction", "Civil Works", "Construction Trades"]],
        ["Infrastructure Projects", ["Road Construction", "Bridges", "Public Infrastructure"]],
        ["Structural Failures", ["Building Collapse", "Bridge Failure", "Engineering Investigation"]],
        ["Construction Site Safety", ["Workplace Accidents", "Construction Hazards", "Site Safety"]],
      ]],
      ["Transportation & Logistics", [
        ["Transportation", ["Road Transport", "Aviation", "Rail Transport", "Shipping"]],
        ["Logistics", ["Supply Chain", "Freight", "Warehousing", "Distribution"]],
        ["Transport Infrastructure", ["Airports", "Railways", "Ports", "Highways"]],
      ]],
    ],
  ),
  build(
    "Medical & Forensic Documentation",
    "🩺",
    "#0f766e",
    "Clinical procedures, anatomy, medical complications and evidence-based forensic material.",
    [
      ["Medical Procedures", [
        ["Surgery", ["Surgical Procedures", "Operating Theatre", "Surgical Education"]],
        ["Clinical Procedures", ["Medical Procedures", "Patient Care", "Clinical Demonstrations"]],
        ["Emergency Medicine", ["Trauma Care", "Resuscitation", "Emergency Treatment"]],
      ]],
      ["Anatomy & Pathology", [
        ["Human Anatomy", ["Body Anatomy", "Human Body", "Anatomical Studies"]],
        ["Pathology", ["Disease Processes", "Tissue Samples", "Pathological Findings"]],
        ["Medical Imaging", ["X-ray", "MRI", "CT Scan", "Diagnostic Imaging"]],
      ]],
      ["Medical Complications", [
        ["Surgical Complications", ["Postoperative Complications", "Medical Errors", "Patient Safety"]],
        ["Diseases & Conditions", ["Illnesses", "Medical Conditions", "Clinical Cases"]],
        ["Medical Case Studies", ["Case Reports", "Clinical Research", "Patient Outcomes"]],
      ]],
      ["Forensic Medicine", [
        ["Forensic Pathology", ["Postmortem", "Cause of Death", "Medical Examiner"]],
        ["Toxicology", ["Clinical Toxicology", "Poisoning", "Substance Analysis"]],
      ]],

      ["Health, Fitness & Well-being", [
        ["Physical Health", ["General Health", "Wellness", "Preventive Care", "Healthcare Awareness"]],
        ["Mental Health", ["Stress Management", "Emotional Well-being", "Mental Health Awareness"]],
        ["Fitness", ["Gym Workouts", "Strength Training", "Cardio", "Bodybuilding", "Exercise"]],
        ["Nutrition", ["Diet Plans", "Food Nutrition", "Vegan Nutrition", "Healthy Eating"]],
      ]],
      ["Healthcare & Medicine", [
        ["Medical Care", ["Healthcare", "Medical Care", "Patient Care"]],
        ["Nursing & Pharmacy", ["Nursing", "Pharmacy", "Allied Health Professions"]],
        ["Healthcare Systems", ["Hospitals", "Healthcare Services", "Medical Industry"]],
      ]],
    ],
  ),
  build(
    "Drugs & Substance Use",
    "🧪",
    "#9333ea",
    "Substance culture, effects, addiction, toxicology, public health and harm reduction.",
    [
      ["Substances & Effects", [
        ["Psychoactive Substances", ["Stimulants", "Depressants", "Psychedelics"]],
        ["Alcohol & Intoxicants", ["Alcohol Use", "Intoxication", "Substance Effects"]],
        ["Pharmacology", ["Drug Classes", "Drug Interactions", "Pharmacology Education"]],
      ]],
      ["Drug Culture & Society", [
        ["Drug Culture", ["Counterculture", "Social Attitudes", "Cultural History"]],
        ["Drug Policy", ["Prohibition", "Decriminalization", "Public Policy"]],
        ["Drug Markets", ["Illegal Markets", "Trafficking Investigations", "Law Enforcement Reporting"]],
      ]],
      ["Addiction & Recovery", [
        ["Substance Use Disorders", ["Dependency", "Addiction", "Clinical Treatment"]],
        ["Recovery", ["Rehabilitation", "Recovery Stories", "Peer Support"]],
        ["Harm Reduction", ["Overdose Prevention", "Safer-use Education", "Public Health"]],
      ]],
      ["Toxicology & Incidents", [
        ["Overdose", ["Overdose Awareness", "Emergency Response", "Survivor Accounts"]],
        ["Poisoning", ["Toxic Exposure", "Accidental Poisoning", "Toxicology"]],
        ["Drug Testing", ["Toxicology Screening", "Laboratory Testing", "Detection Methods"]],
      ]],
    ],
  ),
  build(
    "Food, Eating & Unusual Practices",
    "🍽️",
    "#ca8a04",
    "Food-related adult interests, unusual practices, dangerous incidents and food-safety documentation.",
    [
      ["Food-related Kinks & Fetishes", [
        ["Food Fetish", ["Food-related Fetish", "Food Sensory Interests", "Food-themed Adult Content"]],
        ["Food Play", ["Messy Food Activities", "Sensory Food Play", "Food-themed Roleplay"]],
        ["Eating-related Fetishes", ["Eating-themed Fetish", "Food Presentation", "Adult Food Performance"]],
      ]],
      ["Eating Challenges & Extremes", [
        ["Extreme Eating", ["Competitive Eating", "Large-quantity Eating", "Eating Performance"]],
        ["Dangerous Eating Challenges", ["Viral Challenges", "Risky Eating", "Challenge Aftermath"]],
        ["Unusual Eating Practices", ["Unconventional Eating", "Food Experiments", "Eating Habits"]],
      ]],
      ["Food Safety & Incidents", [
        ["Food Contamination", ["Contaminated Food", "Food Safety", "Food Testing"]],
        ["Food Poisoning", ["Foodborne Illness", "Outbreak Investigation", "Public Health"]],
        ["Choking & Eating Accidents", ["Choking Incidents", "Eating Injuries", "Emergency Response"]],
      ]],
      ["Food Culture & Documentation", [
        ["Cuisine & Food Traditions", ["Cuisine", "Traditional Food", "Cultural Practices"]],
        ["Ingredients & Preparation", ["Ingredients", "Cooking Methods", "Food Preparation"]],
        ["Food Science", ["Nutrition", "Food Chemistry", "Food Research"]],
      ]],

      ["Food & Cooking", [
        ["Recipes & Cooking", ["Recipes", "Cooking Methods", "Food Preparation", "Home Cooking"]],
        ["Food Culture", ["Cuisine", "Traditional Food", "Food Traditions", "Regional Cuisine"]],
        ["Ingredients", ["Food Ingredients", "Spices", "Food Products", "Ingredient Preparation"]],
        ["Food Entertainment", ["Food Challenges", "Food Shows", "Food Reviews", "Cooking Competitions"]],
      ]],
      ["Agriculture & Food Systems", [
        ["Farming", ["Agriculture", "Crop Production", "Farm Practices", "Agricultural Production"]],
        ["Livestock & Fisheries", ["Livestock", "Animal Husbandry", "Fisheries", "Aquaculture"]],
        ["Food Supply", ["Food Processing", "Food Distribution", "Food Supply Chains"]],
        ["Farm Incidents", ["Farm Accidents", "Agricultural Injuries", "Farm Safety"]],
      ]],
    ],
  ),
  build(
    "Extreme & Dangerous Activities",
    "🧗",
    "#be123c",
    "Extreme sports, risky stunts, dangerous challenges and survival documentation.",
    [
      ["Extreme Sports", [
        ["Extreme Sports", ["Adventure Sports", "High-risk Sports", "Competitive Extremes"]],
        ["Motorsports", ["Racing Accidents", "Motorsport Safety", "Crash Documentation"]],
        ["Combat Sports", ["Martial Arts", "Boxing", "Injury Documentation"]],
      ]],
      ["Stunts & Risky Challenges", [
        ["Stunt Performance", ["Professional Stunts", "Film Stunts", "Safety Practices"]],
        ["Viral Challenges", ["Dangerous Challenges", "Challenge Injuries", "Online Trends"]],
        ["Urban Exploration", ["Abandoned Places", "Rooftopping", "Exploration Risks"]],
      ]],
      ["Survival & Exposure", [
        ["Survival Situations", ["Wilderness Survival", "Rescue", "Survival Stories"]],
        ["Extreme Environments", ["Extreme Heat", "Extreme Cold", "High Altitude"]],
        ["Occupational Hazards", ["Dangerous Work", "Industrial Safety", "Workplace Incidents"]],
      ]],

      ["DIY, Practical Skills & Hobbies", [
        ["DIY Projects", ["DIY", "Do-it-yourself", "Home Projects", "Practical Projects"]],
        ["Home Repairs", ["Home Maintenance", "Repair Guides", "Tools & Equipment"]],
        ["Practical Skills", ["Practical Skills", "Workshop Skills", "Hands-on Learning"]],
        ["Hobby Activities", ["Hobbies", "Crafts", "Model Making", "Collecting"]],
        ["DIY Accidents", ["Workshop Accidents", "Tool Injuries", "Unsafe Projects"]],
      ]],
    ],
  ),
  build(
    "Censorship, Taboos & Controversies",
    "📡",
    "#4f46e5",
    "Censorship, restricted media, social taboos and contested public discourse.",
    [
      ["Censorship & Restricted Media", [
        ["Banned Films & Videos", ["Banned Media", "Restricted Films", "Censored Footage"]],
        ["Internet Censorship", ["Platform Restrictions", "Content Removal", "Online Blocking"]],
        ["Government Censorship", ["State Censorship", "Media Suppression", "Press Freedom"]],
      ]],
      ["Social & Cultural Taboos", [
        ["Social Taboos", ["Cultural Taboos", "Forbidden Subjects", "Changing Social Norms"]],
        ["Controversial Practices", ["Cultural Controversies", "Unconventional Practices", "Social Debate"]],
        ["Sexual Taboos", ["Sexual Norms", "Sexual Stigma", "Adult Social Discourse"]],
      ]],
      ["Platform Power & Moderation", [
        ["Content Moderation", ["Platform Policies", "Demonetization", "Age Restrictions"]],
        ["Deplatforming", ["Account Removal", "Channel Bans", "Platform Appeals"]],
        ["Commercial Pressure", ["Advertiser Influence", "Market Incentives", "Corporate Policies"]],
      ]],
      ["Contested Ideas & Claims", [
        ["Political Controversies", ["Public Debate", "Dissent", "Political Disagreement"]],
        ["Scientific Controversies", ["Scientific Debate", "Research Disputes", "Evidence Review"]],
        ["Conspiracy Claims", ["Conspiracy Theories", "Claim Verification", "Misinformation Analysis"]],
      ]],
    ],
  ),
  build(
    "Animals, Wildlife & Human Encounters",
    "🐾",
    "#15803d",
    "Wildlife encounters, animal injuries, veterinary care and human-animal conflict.",
    [
      ["Wildlife Encounters", [
        ["Animal Attacks", ["Wildlife Conflict", "Human-Animal Encounters", "Attack Documentation"]],
        ["Dangerous Wildlife", ["Predators", "Venomous Animals", "Wildlife Safety"]],
        ["Habitat Conflict", ["Human-Wildlife Conflict", "Habitat Loss", "Conservation"]],
      ]],
      ["Animal Injuries & Veterinary Care", [
        ["Animal Injuries", ["Wildlife Injuries", "Domestic Animal Injuries", "Rescue Cases"]],
        ["Veterinary Procedures", ["Veterinary Surgery", "Animal Anatomy", "Clinical Veterinary Care"]],
        ["Animal Disease", ["Veterinary Pathology", "Infectious Disease", "Animal Health"]],
      ]],
      ["Animal Welfare Documentation", [
        ["Animal Welfare", ["Animal Protection", "Welfare Standards", "Rescue Documentation"]],
        ["Cruelty Investigations", ["Animal Abuse Investigations", "Evidence Documentation", "Legal Cases"]],
        ["Wildlife Conservation", ["Conservation Work", "Poaching Investigations", "Habitat Protection"]],
      ]],

      ["Nature & Animal Science", [
        ["Zoology", ["Animal Biology", "Animal Behaviour", "Wildlife Studies"]],
        ["Botany & Plant Life", ["Botany", "Plant Science", "Plant Biology"]],
        ["Agriculture & Livestock", ["Farming", "Livestock", "Animal Husbandry", "Fisheries"]],
        ["Animal Care", ["Veterinary Care", "Pet Care", "Animal Welfare"]],
      ]],
    ],
  ),
  build(
    "History & Suppressed Records",
    "🏛️",
    "#475569",
    "Historical evidence, archival footage, declassified records and contested histories.",
    [
      ["Historical Atrocities", [
        ["Historical Mass Violence", ["Atrocity Documentation", "Survivor Testimony", "Archival Records"]],
        ["Genocide History", ["Historical Genocide", "Memorial Documentation", "Historical Research"]],
        ["Colonial Violence", ["Colonial History", "Historical Injustice", "Resistance Movements"]],
      ]],
      ["Archives & Declassified Material", [
        ["Declassified Records", ["Government Archives", "Declassified Documents", "Public Records"]],
        ["Leaked Records", ["Investigative Archives", "Whistleblower Material", "Document Analysis"]],
        ["Archival Footage", ["Historical Video", "Newsreels", "Preserved Recordings"]],
      ]],
      ["Contested History", [
        ["Historical Revision", ["Historical Debate", "Source Criticism", "Evidence Review"]],
        ["Suppressed Histories", ["Marginalized Histories", "Censored History", "Oral History"]],
        ["Historical Testimony", ["Witness Accounts", "Oral Testimony", "Personal Records"]],
      ]],
    ],
  ),
  build(
    "Politics, Power & Social Conflict",
    "🏛️",
    "#1d4ed8",
    "Political power, institutional accountability, protest movements and social conflict.",
    [
      ["Political Power & Institutions", [
        ["Government Accountability", ["Public Accountability", "Institutional Oversight", "Investigations"]],
        ["Political Corruption", ["Corruption Cases", "Bribery Investigations", "Public Records"]],
        ["State Institutions", ["Police", "Military", "Intelligence Agencies"]],
      ]],
      ["Protests & Social Movements", [
        ["Protest Movements", ["Demonstrations", "Civil Resistance", "Activism"]],
        ["Social Conflict", ["Communal Conflict", "Ethnic Conflict", "Class Conflict"]],
        ["Labor & Public Demonstrations", ["Labor Protests", "Strikes", "Workers' Rights"]],
      ]],
      ["Political Communication", [
        ["Political Propaganda", ["State Media", "Persuasion", "Information Campaigns"]],
        ["Political Dissent", ["Dissenting Voices", "Opposition", "Freedom of Expression"]],
        ["Media Bias", ["News Analysis", "Editorial Influence", "Media Ownership"]],
      ]],

      ["News & Current Affairs", [
        ["News Reporting", ["Breaking News", "News Analysis", "Investigative Reporting"]],
        ["Current Affairs", ["Public Affairs", "National Issues", "International Issues"]],
        ["Law & Society", ["Law", "Legal Proceedings", "Public Policy", "Civic Institutions"]],
      ]],
      ["Government & Public Services", [
        ["Government Administration", ["Public Administration", "Government Agencies", "Public Records"]],
        ["Public Services", ["Emergency Services", "Public Health Services", "Civic Services"]],
        ["Civic Participation", ["Elections", "Public Consultation", "Citizen Advocacy"]],
      ]],
    ],
  ),


  build(
    "Science, Research & Technology",
    "🔬",
    "#0891b2",
    "Scientific evidence, disputed research, emerging technology and difficult technical subjects.",
    [
      ["Scientific Research & Debate", [
        ["Contested Research", ["Research Disputes", "Peer Review", "Evidence Evaluation"]],
        ["Experimental Science", ["Human Studies", "Laboratory Research", "Experimental Methods"]],
        ["Scientific Misconduct", ["Research Fraud", "Fabricated Data", "Retractions"]],
      ]],
      ["Technology & Cyberculture", [
        ["Cybercrime", ["Digital Fraud", "Ransomware", "Cyber Investigations"]],
        ["Digital Surveillance", ["Mass Surveillance", "Privacy", "Tracking Technologies"]],
        ["Leaks & Data Exposure", ["Data Breaches", "Whistleblower Disclosures", "Public Interest Leaks"]],
        ["Online Subcultures", ["Internet Subcultures", "Underground Communities", "Digital Culture"]],
      ]],
      ["Emerging & Controversial Technologies", [
        ["Artificial Intelligence", ["AI Systems", "Synthetic Media", "Deepfakes"]],
        ["Biotechnology", ["Genetic Engineering", "Bioethics", "Biotech Research"]],
        ["Experimental Engineering", ["Prototype Testing", "Engineering Failures", "Technical Demonstrations"]],
      ]],

      ["Core Sciences", [
        ["Physics", ["Mechanics", "Thermodynamics", "Quantum Physics"]],
        ["Chemistry", ["Organic Chemistry", "Inorganic Chemistry", "Chemical Processes"]],
        ["Biology", ["Zoology", "Botany", "Genetics"]],
        ["Mathematics", ["Algebra", "Geometry", "Statistics"]],
        ["Astronomy & Geology", ["Space Science", "Cosmology", "Earth Science", "Rocks & Minerals"]],
      ]],
      ["Computing & Engineering", [
        ["Programming", ["Coding", "Programming Languages"]],
        ["Software Development", ["App Development", "Software Engineering", "Web Development"]],
        ["Data Science", ["Data Analysis", "Data Visualization"]],
        ["Computer Systems", ["Computer Hardware", "Operating Systems", "System Administration"]],
        ["Engineering", ["Mechanical Engineering", "Civil Engineering", "Electrical Engineering", "Aerospace Engineering"]],
      ]],
      ["Research & Academia", [
        ["Academic Research", ["Scholarly Research", "Academic Papers", "Research Papers"]],
        ["Case Studies", ["Business Cases", "Case Analysis", "Clinical Case Studies"]],
        ["Educational Documentaries", ["Learning Documentaries", "Educational Films", "Research Documentaries"]],
      ]],
    ],
  ),
  build(
    "Sports, Stunts & Physical Risk",
    "🏟️",
    "#0f766e",
    "Sports, dangerous competitions, severe injuries and high-risk physical performances.",
    [
      ["Sports & Competition", [
        ["Contact Sports", ["Boxing", "Wrestling", "Martial Arts"]],
        ["Extreme Sports", ["Adventure Sports", "High-risk Sports", "Extreme Competitions"]],
        ["Motorsports", ["Motor Racing", "Racing Incidents", "Vehicle Safety"]],
      ]],
      ["Injuries & Medical Incidents", [
        ["Sports Injuries", ["Fractures", "Concussions", "Ligament Injuries"]],
        ["On-field Emergencies", ["Medical Emergencies", "Collapse", "Emergency Response"]],
        ["Performance Risks", ["Overtraining", "Dehydration", "Heat Illness"]],
      ]],
      ["Stunts & Dangerous Performances", [
        ["Professional Stunts", ["Film Stunts", "Stunt Coordination", "Safety Measures"]],
        ["Dangerous Challenges", ["Viral Challenges", "Challenge Injuries", "Risky Performances"]],
        ["Extreme Endurance", ["Endurance Events", "Survival Competitions", "Ultra-distance"]],
      ]],
    ],
  ),
  build(
    "Business, Markets & Corporate Power",
    "🏢",
    "#4f46e5",
    "Corporate influence, market incentives, labor practices and commercial control of media.",
    [
      ["Corporate Power", [
        ["Corporate Accountability", ["Corporate Misconduct", "Internal Investigations", "Whistleblowing"]],
        ["Monopolies & Market Control", ["Market Concentration", "Antitrust", "Competition Policy"]],
        ["Corporate Lobbying", ["Political Donations", "Lobbying", "Regulatory Influence"]],
      ]],
      ["Capitalism & Economic Systems", [
        ["Capitalism", ["Market Economy", "Private Ownership", "Capital Accumulation"]],
        ["Labor & Employment", ["Labor Conditions", "Worker Exploitation", "Workplace Safety"]],
        ["Consumer Markets", ["Consumer Protection", "Advertising Practices", "Market Manipulation"]],
      ]],
      ["Media Business & Monetization", [
        ["Advertiser Influence", ["Brand Safety", "Demonetization", "Advertiser Pressure"]],
        ["Platform Economics", ["Creator Revenue", "Platform Fees", "Revenue Sharing"]],
        ["Commercial Censorship", ["Market-driven Removal", "Sponsorship Pressure", "Corporate Content Policies"]],
      ]],

      ["Finance & Economics", [
        ["Personal Finance", ["Personal Money", "Financial Planning", "Budgeting"]],
        ["Banking", ["Banking Basics", "Bank Services", "Financial Institutions"]],
        ["Investment & Stock Markets", ["Investing", "Investment Strategy", "Stock Trading", "Market Investment"]],
        ["Insurance", ["Insurance Basics", "Insurance Guides", "Risk Coverage"]],
        ["Cryptocurrency", ["Crypto", "Digital Currency", "Blockchain Markets"]],
        ["Economic Policy", ["Microeconomics", "Macroeconomics", "Global Economy", "Economic Policies"]],
      ]],
      ["Retail & Commerce", [
        ["Retail", ["Retail Trade", "Retail Business", "Consumer Markets"]],
        ["Wholesale & Trade", ["Wholesale", "Commercial Trade", "Supply Chains"]],
        ["E-commerce", ["Online Business", "E-commerce Tips", "Digital Commerce"]],
        ["Sales & Marketing", ["Sales Techniques", "Digital Marketing", "Marketing Strategy"]],
      ]],
      ["Careers & Employment", [
        ["Job Search", ["Finding Jobs", "Job Hunting", "Recruitment"]],
        ["Interviews", ["Interview Tips", "Interview Preparation", "Hiring Processes"]],
        ["Career Guidance", ["Career Advice", "Career Planning", "Professional Development"]],
        ["Workplace Skills", ["Office Skills", "Remote Work", "Workplace Communication"]],
      ]],
      ["Professional & Corporate", [
        ["Corporate Culture", ["Workplace Culture", "Office Culture", "Corporate Life"]],
        ["Leadership & Management", ["Leadership Skills", "Managing Teams", "Team Leadership"]],
        ["Human Resources", ["HR Basics", "HR Management", "Employment Relations"]],
        ["Industry Knowledge", ["IT Industry", "Manufacturing", "Banking Industry", "Healthcare Industry"]],
      ]],
    ],
  ),
  build(
    "Religion, Belief & Ideology",
    "🕊️",
    "#7c3aed",
    "Religious history, belief systems, institutional power, criticism and ideological movements.",
    [
      ["Religion & Religious History", [
        ["Religious Practices", ["Rituals", "Ceremonies", "Worship"]],
        ["Religious Institutions", ["Institutional History", "Leadership", "Accountability"]],
        ["Religious Conflicts", ["Sectarian Conflict", "Religious Violence", "Historical Conflict"]],
      ]],
      ["Belief & Criticism", [
        ["Religious Criticism", ["Theology Debate", "Secular Criticism", "Institutional Criticism"]],
        ["Atheism & Secularism", ["Atheism", "Agnosticism", "Secular Humanism"]],
        ["Freedom of Belief", ["Freedom of Religion", "Conversion", "Persecution"]],
      ]],
      ["Ideologies & Movements", [
        ["Political Ideologies", ["Liberalism", "Socialism", "Conservatism"]],
        ["Extremist Movements", ["Radicalization", "Extremist Propaganda", "Deradicalization"]],
        ["Cults & High-control Groups", ["Coercive Control", "Group Psychology", "Survivor Accounts"]],
      ]],
    ],
  ),
  build(
    "Human Rights & Social Issues",
    "🤝",
    "#0369a1",
    "Human rights documentation, discrimination, exploitation and difficult social realities.",
    [
      ["Human Rights", [
        ["Human Rights Violations", ["Documented Abuses", "Investigations", "Survivor Testimony"]],
        ["Discrimination", ["Racism", "Caste Discrimination", "Gender Discrimination"]],
        ["Civil Liberties", ["Freedom of Expression", "Privacy Rights", "Due Process"]],
      ]],
      ["Exploitation & Abuse", [
        ["Labor Exploitation", ["Forced Labor", "Unsafe Work", "Worker Testimony"]],
        ["Human Trafficking", ["Trafficking Investigations", "Survivor Support", "Prevention"]],
        ["Institutional Abuse", ["Abuse of Authority", "Institutional Cover-ups", "Accountability"]],
      ]],
      ["Poverty & Inequality", [
        ["Poverty", ["Extreme Poverty", "Homelessness", "Living Conditions"]],
        ["Economic Inequality", ["Wealth Inequality", "Social Mobility", "Access to Resources"]],
        ["Migration & Displacement", ["Refugees", "Forced Migration", "Displacement Camps"]],
      ]],
    ],
  ),
  build(
    "Entertainment, Art & Cultural Expression",
    "🎭",
    "#c026d3",
    "Banned media, underground culture, provocative art and unconventional creative expression.",
    [
      ["Film & Media Controversies", [
        ["Banned Films", ["Restricted Films", "Censored Scenes", "Film Classification"]],
        ["Controversial Productions", ["Provocative Cinema", "Unrated Releases", "Independent Films"]],
        ["Underground Media", ["Underground Film", "Independent Distribution", "Archive Releases"]],
      ]],
      ["Art & Visual Expression", [
        ["Erotic Art", ["Classical Erotica", "Contemporary Erotic Art", "Figure Studies"]],
        ["Provocative Art", ["Political Art", "Taboo Art", "Controversial Exhibitions"]],
        ["Body Art", ["Body Painting", "Performance Art", "Body Modification"]],
      ]],
      ["Animation & Digital Art", [
        ["Adult Animation", ["Mature Animation", "Animated Erotica", "Adult-oriented Anime"]],
        ["Experimental Animation", ["Experimental Film", "Abstract Animation", "Independent Animation"]],
        ["Digital Illustration", ["Digital Art", "CGI", "3D Rendering"]],
      ]],
      ["Subcultures & Counterculture", [
        ["Counterculture", ["Alternative Culture", "Underground Scenes", "Nonconformity"]],
        ["Music Subcultures", ["Punk", "Metal", "Industrial Music"]],
        ["Performance & Expression", ["Experimental Performance", "Avant-garde", "Alternative Theatre"]],
      ]],

      ["Movies & Television", [
        ["Film Genres", ["Action Movies", "Comedy Films", "Drama Films", "Romance", "Thriller", "Horror", "Science Fiction", "Fantasy"]],
        ["Documentaries", ["Documentary Films", "Doc Films", "Educational Documentaries"]],
        ["Television", ["TV Shows", "TV Series", "Web Series", "Reality Shows", "Talk Shows", "TV Episodes"]],
      ]],
      ["Music & Performance", [
        ["Music", ["Songs", "Music Tracks", "Vocal Music", "Instrumental Music"]],
        ["Music Videos", ["MVs", "Song Videos", "Animated Music Videos"]],
        ["Live Performances", ["Live Music", "Concerts", "Stage Performances"]],
        ["Comedy", ["Stand-up Comedy", "Sketch Comedy", "Roasting", "Parody"]],
      ]],
      ["Creators, Vlogs & Online Communities", [
        ["Vlogs", ["Creator Vlogs", "Daily Vlogs", "Personal Journeys"]],
        ["Online Communities", ["Internet Communities", "Fan Communities", "Creator Communities"]],
        ["Internet Culture", ["Memes", "Online Trends", "Digital Subcultures"]],
        ["Celebrity & Pop Culture", ["Celebrity Interviews", "Fan Content", "Entertainment News", "Pop Culture Trends"]],
      ]],
    ],
  ),
  build(
    "Environment, Industry & Ecological Impact",
    "🌍",
    "#15803d",
    "Environmental damage, industrial pollution, ecological conflict and investigative documentation.",
    [
      ["Environmental Damage", [
        ["Pollution", ["Air Pollution", "Water Pollution", "Soil Contamination"]],
        ["Deforestation", ["Forest Loss", "Illegal Logging", "Habitat Destruction"]],
        ["Climate Impacts", ["Extreme Weather", "Climate Displacement", "Environmental Change"]],
      ]],
      ["Industrial Impact", [
        ["Industrial Pollution", ["Toxic Discharge", "Industrial Waste", "Chemical Exposure"]],
        ["Resource Extraction", ["Mining", "Oil Extraction", "Resource Conflicts"]],
        ["Environmental Accidents", ["Chemical Spills", "Oil Spills", "Industrial Disasters"]],
      ]],
      ["Environmental Justice", [
        ["Environmental Activism", ["Protests", "Community Campaigns", "Conservation Movements"]],
        ["Corporate Environmental Misconduct", ["Environmental Violations", "Regulatory Cases", "Investigations"]],
        ["Wildlife & Habitat Protection", ["Conservation", "Habitat Restoration", "Biodiversity"]],
      ]],

      ["Manufacturing & Industry", [
        ["Manufacturing", ["Factory Production", "Industrial Production", "Manufacturing Technology"]],
        ["Industrial Processes", ["Production Processes", "Factory Operations", "Industrial Equipment"]],
        ["Workplace Conditions", ["Factory Conditions", "Occupational Safety", "Industrial Labor"]],
        ["Industrial Incidents", ["Factory Accidents", "Machine Incidents", "Industrial Failures"]],
      ]],
    ],
  ),
  build(
    "Education, Knowledge & Information Access",
    "📖",
    "#2563eb",
    "Academic freedom, restricted knowledge, educational controversies and access to information.",
    [
      ["Knowledge Access", [
        ["Banned Books & Publications", ["Restricted Publications", "Censored Books", "Library Challenges"]],
        ["Academic Freedom", ["Research Freedom", "University Censorship", "Academic Debate"]],
        ["Information Restrictions", ["Information Control", "Access to Records", "Public Information"]],
      ]],
      ["Education Controversies", [
        ["Curriculum Disputes", ["School Curriculum", "Historical Curriculum", "Public Debate"]],
        ["Institutional Misconduct", ["Academic Fraud", "Abuse in Institutions", "Investigations"]],
        ["Educational Inequality", ["Access to Education", "School Conditions", "Education Policy"]],
      ]],
      ["Research & Documentation", [
        ["Investigative Research", ["Document Analysis", "Open Records", "Evidence Review"]],
        ["Public Archives", ["Digital Archives", "Historical Records", "Open Data"]],
        ["Independent Journalism", ["Citizen Journalism", "Investigative Reporting", "Source Verification"]],
      ]],
    ],
  ),


  build(
    "Sexuality, Relationships & Identity",
    "💬",
    "#db2777",
    "Adult sexuality, relationships, intimacy, identity, consent and social perspectives.",
    [
      ["Sexuality & Identity", [
        ["Sexual Orientation", ["Sexual Identity", "Orientation", "LGBTQ+ Perspectives"]],
        ["Gender & Expression", ["Gender Identity", "Gender Expression", "Identity Discussion"]],
        ["Sexual Culture", ["Sexual Norms", "Sexual Stigma", "Sexuality in Society"]],
      ]],
      ["Relationships & Intimacy", [
        ["Dating & Relationships", ["Dating Culture", "Partnership", "Relationship Dynamics"]],
        ["Relationship Structures", ["Monogamy", "Non-monogamy", "Open Relationships"]],
        ["Intimacy", ["Emotional Intimacy", "Physical Intimacy", "Communication"]],
      ]],
      ["Consent & Boundaries", [
        ["Consent", ["Informed Consent", "Enthusiastic Consent", "Consent Education"]],
        ["Boundaries", ["Personal Boundaries", "Negotiation", "Respect"]],
        ["Sexual Communication", ["Partner Communication", "Desire", "Sexual Expectations"]],
      ]],

      ["Psychology & Personal Development", [
        ["Human Behaviour", ["Behavioural Science", "Human Behavior", "Behaviour Studies"]],
        ["Cognitive Psychology", ["Cognitive Science", "Thinking Skills", "Decision-making"]],
        ["Emotional Intelligence", ["EQ", "Emotional Skills", "Emotional Awareness"]],
        ["Mental Well-being", ["Mental Health", "Wellness", "Emotional Well-being"]],
        ["Personal Development", ["Self-improvement", "Self-Help", "Personal Growth", "Self-Development"]],
        ["Communication", ["Communication Skills", "Verbal Skills", "Interpersonal Skills"]],
      ]],
    ],
  ),
  build(
    "Pornography & Explicit Media",
    "🎞️",
    "#be185d",
    "Adult-only explicit media, pornography production, genres, distribution and criticism.",
    [
      ["Pornographic Video & Film", [
        ["Pornography", ["Explicit Adult Video", "Adult Film", "Pornographic Media"]],
        ["Professional Productions", ["Studio Production", "Feature-length Adult Film", "Professional Performers"]],
        ["Independent Productions", ["Independent Adult Film", "Creator-produced Video", "Self-published Media"]],
      ]],
      ["Adult Media Formats", [
        ["Amateur & User-created", ["Amateur Adult Video", "Couples-created Media", "Independent Uploads"]],
        ["Live Adult Media", ["Adult Live Streams", "Interactive Adult Media", "Recorded Live Sessions"]],
        ["Animated Explicit Media", ["Hentai", "Adult Animation", "Explicit CGI"]],
      ]],
      ["Pornography Studies & Criticism", [
        ["Pornography Studies", ["Media Studies", "Audience Research", "Cultural Analysis"]],
        ["Representation & Ethics", ["Representation", "Performer Consent", "Production Ethics"]],
        ["Regulation & Distribution", ["Age Restrictions", "Content Classification", "Distribution Policies"]],
      ]],
    ],
  ),
  build(
    "Sex Work & Adult Industry",
    "🎥",
    "#9d174d",
    "Adult-industry work, creator livelihoods, labor rights, regulation and worker safety.",
    [
      ["Adult Industry Work", [
        ["Adult Performers", ["Performer Careers", "Professional Work", "Performer Interviews"]],
        ["Independent Adult Creators", ["Independent Creators", "Creator Businesses", "Self-publishing"]],
        ["Production & Crew", ["Production Work", "Directors", "Crew and Set Work"]],
      ]],
      ["Worker Rights & Safety", [
        ["Performer Rights", ["Workplace Rights", "Contracts", "Informed Consent"]],
        ["Health & Safety", ["Occupational Health", "Testing Policies", "Workplace Safety"]],
        ["Labor Conditions", ["Working Conditions", "Pay and Contracts", "Industry Standards"]],
      ]],
      ["Law, Policy & Economics", [
        ["Sex Work Law", ["Legal Frameworks", "Regulation", "Decriminalization Debate"]],
        ["Adult Industry Economics", ["Creator Revenue", "Platform Fees", "Payment Systems"]],
        ["Exploitation & Trafficking", ["Trafficking Investigations", "Coercion Prevention", "Worker Support"]],
      ]],
    ],
  ),


  build(
    "Travel, Tourism & Places",
    "🧭",
    "#0d9488",
    "Travel, tourism, geography, transportation and real-world places, including difficult or hazardous destinations.",
    [
      ["Travel & Tourism", [
        ["Travel Experiences", ["Travel Vlogs", "Personal Journeys", "Travel Documentaries"]],
        ["Tourism", ["Tourist Destinations", "Tourism Industry", "Cultural Tourism"]],
        ["Geography & Places", ["Geography", "Cities", "Regions", "Landmarks"]],
        ["Transportation", ["Air Travel", "Road Travel", "Rail Travel", "Sea Travel"]],
      ]],
      ["High-risk & Restricted Destinations", [
        ["Conflict Zones", ["War Zones", "Frontline Areas", "Conflict Reporting"]],
        ["Border & Migration Routes", ["Border Crossings", "Migration Routes", "Border Security"]],
        ["Remote & Hazardous Places", ["Remote Locations", "Extreme Environments", "Expedition Risks"]],
        ["Urban Exploration", ["Abandoned Places", "Restricted Sites", "Exploration Safety"]],
      ]],
      ["Travel Incidents & Documentation", [
        ["Tourism Accidents", ["Tourist Accidents", "Travel Emergencies", "Rescue Operations"]],
        ["Local Conditions", ["Living Conditions", "Public Infrastructure", "Regional Issues"]],
        ["Travel Investigations", ["Tourism Scams", "Travel Safety", "Transport Investigations"]],
      ]],
    ],
  ),

];

/** The virtual "all" filter id — every site, not a real category. */
export const ADULT_CATEGORY_ALL = "all";

/** Looks up a top-level category by id. */
export function adultCategoryById(id: string): AdultCategorySubject | undefined {
  return ADULT_CATEGORIES.find((category) => category.id === id);
}

/** True when the id is a known top-level category. */
export function isAdultCategory(id: string): boolean {
  return id !== ADULT_CATEGORY_ALL && adultCategoryById(id) !== undefined;
}

/** Looks up a subcategory by id across every top-level category. */
export function adultSubcategoryById(id: string): AdultCategorySubcategory | undefined {
  for (const category of ADULT_CATEGORIES) {
    const sub = category.subcategories.find((s) => s.id === id);
    if (sub) return sub;
  }
  return undefined;
}

/** Subcategories of a top-level category (empty for "all" / unknown). */
export function adultSubcategoriesOf(parentId: string): AdultCategorySubcategory[] {
  return adultCategoryById(parentId)?.subcategories ?? [];
}

/** The top-level category that owns a given subcategory id. */
export function adultParentOfSubcategory(subId: string): AdultCategorySubject | undefined {
  return ADULT_CATEGORIES.find((c) => c.subcategories.some((s) => s.id === subId));
}

/** True when the id is a known subcategory. */
export function isAdultSubcategory(id: string): boolean {
  return id !== ADULT_CATEGORY_ALL && adultSubcategoryById(id) !== undefined;
}
