#!/usr/bin/env python3
"""Generates lib/adult-categories.ts with the 4-level hierarchy:
Category → Subcategory → Related terms → Sub-related terms.
"""

# Each category: (name, icon, color, desc, [(subName, [(topicName, [subTerms])])])
CATS = [
    ("Video Platforms", "🎬", "#ec4899", "Free tube sites, premium studios and the in-app Spectrum platform.", [
        ("Free Tube Sites", [
            ("Amateur", ["Real Amateur", "User Uploads", "DIY Content"]),
            ("Gonzo", ["Gonzo Style", "Direct-to-camera", "POV-adjacent"]),
            ("Hardcore", ["Explicit", "Hardcore Content", "Uncensored"]),
            ("Softcore", ["Sensual", "Softcore", "Suggestive"]),
            ("Reality", ["Reality Style", "Staged Reality", "Pseudo-reality"]),
            ("Point-of-View", ["POV", "First-person", "Viewer POV"]),
            ("Verified Creators", ["Verified Amateurs", "ID-verified", "Real Couples"]),
            ("Trending", ["Popular Now", "Trending Clips", "Current Hits"]),
        ]),
        ("Premium Studios", [
            ("Feature Films", ["Feature-length", "Producer Films", "Studio Films"]),
            ("Series", ["Episodic", "Series Content", "Multi-episode"]),
            ("High Production", ["High-end", "Cinematic", "Studio Quality"]),
            ("Exclusive Content", ["Exclusives", "Member Content", "Subscriber-only"]),
            ("Subscriptions", ["Subscriptions", "Membership", "Recurring"]),
            ("Interracial", ["Cross-race", "Interracial Content"]),
        ]),
        ("In-App Platform", [
            ("Spectrum", ["Spectrum App", "In-app Spectrum", "Built-in"]),
            ("Own Uploads", ["User Uploads", "Personal Uploads", "Own Content"]),
            ("Private Collection", ["Private Vault", "Saved Content", "Personal Library"]),
        ]),
    ]),
    ("Creator Platforms", "🎥", "#8b5cf6", "Subscription and creator-driven platforms where performers sell content directly.", [
        ("Subscription Platforms", [
            ("Pay-per-Content", ["PPV", "Pay-per-view", "Per-content Payment"]),
            ("Custom Content", ["Custom Requests", "Made-to-order", "Custom Videos"]),
            ("Direct Messaging", ["DMs", "Direct Chat", "Private Messages"]),
            ("Tip-based", ["Tipping", "Tips", "Gift-based"]),
            ("Exclusive Feeds", ["Subscriber Feed", "Exclusive Feed", "Member Feed"]),
        ]),
        ("Clip Markets", [
            ("Fetish Clips", ["Fetish Clip", "Niche Clips", "Specialty Clips"]),
            ("Custom Requests", ["Requested Content", "Custom Orders", "Bespoke"]),
            ("Selling Content", ["Content Sales", "Selling Clips", "Creator Sales"]),
            ("Clip Sales", ["Clip Store", "Clip Market", "Selling Videos"]),
        ]),
    ]),
    ("Live Cams", "🟡", "#f59e0b", "Live webcam and interactive adult streaming platforms.", [
        ("Live Video Cams", [
            ("Interactive Shows", ["Live Interaction", "Interactive Cam", "Two-way Cam"]),
            ("Tip-based Shows", ["Tip Shows", "Tip-driven", "Tip-goal Shows"]),
            ("Private Shows", ["Private Sessions", "Private Cam", "One-on-one"]),
            ("Group Shows", ["Group Sessions", "Multi-viewer", "Public Group"]),
            ("Cam Performers", ["Cam Models", "Cam Performers", "Live Performers"]),
        ]),
        ("Phone & Chat", [
            ("Phone Sex", ["Phone Calls", "Phone Service", "Audio Calls"]),
            ("Text Chat", ["Texting", "Chat Service", "Messaging"]),
            ("Direct Calls", ["Direct Line", "1-on-1 Calls", "Personal Calls"]),
            ("Paid Chat", ["Paid Messaging", "Paid Text", "Subscription Chat"]),
        ]),
    ]),
    ("Fetish & BDSM", "🟣", "#7c3aed", "BDSM, domination and niche fetish content.", [
        ("BDSM & Domination", [
            ("Bondage", ["Restraint", "Tie-up", "Restrained Play"]),
            ("Domination", ["Dominant Play", "Control", "Power Exchange"]),
            ("Submission", ["Submissive Play", "Surrender", "Obedience"]),
            ("Pain Play", ["Impact Play", "Pain Play", "Sensation Play"]),
            ("Rope Play", ["Shibari", "Rope Bondage", "Rope Art"]),
            ("Discipline", ["Discipline Play", "Training", "Rules & Protocols"]),
            ("Dominant Women", ["Dominatrix", "Femdom", "Dominant Women"]),
        ]),
        ("Fetish Sites", [
            ("Foot Fetish", ["Foot Worship", "Feet Content", "Foot Play"]),
            ("Fetish Gear", ["Leather", "Latex", "Fetish Equipment", "Rigging Gear"]),
            ("Tickling", ["Tickle Play", "Tickling Fetish", "Tickle Content"]),
            ("Wet & Messy", ["WAM", "Wet Play", "Messy Content"]),
            ("Body Fetish", ["Body Worship", "Body Focus", "Curves"]),
            ("Roleplay", ["Fantasy Roleplay", "Character Roleplay", "Scenario Play"]),
        ]),
    ]),
    ("Erotic Media", "📚", "#06b6d4", "Erotic literature and audio content.", [
        ("Erotic Stories", [
            ("Erotica", ["Erotic Writing", "Erotic Literature", "Sensual Fiction"]),
            ("Fanfiction", ["Fan Fiction", "Fan Stories", "Fan Works"]),
            ("Memoir", ["Personal Memoir", "Real-life Memoir", "Autobiographical"]),
            ("Audio Erotica", ["Audio Erotica", "Erotic Audio", "Audio Stories"]),
            ("Literary Works", ["Literary Erotica", "Fiction", "Written Content"]),
            ("Romance", ["Romantic Fiction", "Romance", "Love Stories"]),
        ]),
        ("Erotic Audio", [
            ("ASMR", ["ASMR Audio", "Sensory Audio", "Whisper Audio"]),
            ("Audio Erotica", ["Audio Erotica", "Erotic Audio", "Sound Erotica"]),
            ("Soundgasm", ["Soundgasm", "Audio Climax", "Sound Release"]),
            ("Voice Roleplay", ["Voice Acting", "Voice Roleplay", "Voice Stories"]),
            ("Audio Stories", ["Audio Fiction", "Narrative Audio", "Story Audio"]),
            ("Hypnosis", ["Erotic Hypnosis", "Hypnotic Audio", "Trance Audio"]),
        ]),
    ]),
    ("Content Themes", "🏷️", "#f43f5e", "Genre and content-tag themes that can apply across site types.", [
        ("Performer & Orientation", [
            ("Amateur", ["Real Amateur", "Non-pro", "Unprofessional"]),
            ("MILF", ["Mature Woman", "Older Woman", "MILF Content"]),
            ("LGBTQ+", ["Queer Content", "LGBTQ+ Content", "Diverse Orientation"]),
            ("Interracial", ["Cross-race", "Interracial Content", "Mixed Race"]),
            ("BBW", ["Fuller Figure", "BBW Content", "Plus-size"]),
            ("Transgender", ["Trans Content", "Transgender", "Trans Performers"]),
            ("Lesbian", ["Lesbian Content", "Female-female", "Girl-girl"]),
            ("Gay", ["Gay Content", "Male-male", "Gay Performers"]),
            ("Mature", ["Older Performers", "Mature Content", "Experienced"]),
            ("Verified", ["ID-verified", "Verified Performers", "Verified Content"]),
        ]),
        ("Narrative & Roleplay", [
            ("Fauxcest", ["Faux-family", "Step-roleplay", "Fictional Family"]),
            ("Step-family", ["Step-relationship", "Step-roleplay", "Fictional Step"]),
            ("Romance", ["Romantic", "Romantic Content", "Love-themed"]),
            ("Erotic Hypnosis", ["Hypnotic Play", "Mind-control", "Hypnotic Theme"]),
            ("Roleplay", ["Character Play", "Scenario", "Role-play"]),
            ("Taboo", ["Taboo Theme", "Forbidden Theme", "Taboo Fantasy"]),
            ("Hypnosis", ["Hypnotic Theme", "Mind Play", "Hypnotic Content"]),
        ]),
        ("Anime & Animation", [
            ("Hentai", ["Hentai Content", "Anime Erotica", "Animated Erotica"]),
            ("Anime", ["Anime Style", "Japanese Animation", "Anime Genre"]),
            ("Furry", ["Furry Content", "Fursuit", "Anthropomorphic"]),
            ("Cartoon", ["Cartoon Style", "Animated Cartoon", "Stylized"]),
            ("3D Animation", ["3D Animated", "CGI Erotica", "3D Rendered"]),
            ("Illustration", ["Illustration", "Artwork", "Static Art"]),
        ]),
    ]),
    ("Sex Education & Health", "⚕️", "#22c55e", "Informative sex education and sexual wellness resources.", [
        ("Sex Education", [
            ("Reproduction", ["Reproductive Health", "Fertility", "Reproduction Basics"]),
            ("Contraception", ["Birth Control", "Contraceptive", "Protection"]),
            ("Sexual Health", ["Sexual Wellness", "Health Basics", "Sexual Health Care"]),
            ("Consent", ["Consent Basics", "Consensual Practice", "Consent Education"]),
            ("Anatomy", ["Body Anatomy", "Physiology", "Anatomical Basics"]),
            ("STI Awareness", ["STD Awareness", "Sexual Health Awareness", "Infection Prevention"]),
            ("Relationships", ["Relational Health", "Partnership", "Relationship Basics"]),
        ]),
        ("Sexual Wellness", [
            ("Pleasure", ["Pleasure Education", "Enjoyment", "Sensual Wellness"]),
            ("Wellness", ["Sexual Wellness", "Wellbeing", "Holistic Wellness"]),
            ("Communication", ["Communication Skills", "Partner Communication", "Talking About Sex"]),
            ("Boundaries", ["Setting Boundaries", "Personal Limits", "Boundary Setting"]),
            ("Self-Care", ["Self-care", "Personal Wellness", "Self-nurture"]),
            ("Intimacy", ["Intimate Health", "Closeness", "Intimate Wellness"]),
        ]),
    ]),
]


def ts_str(s):
    return s.replace("\\", "\\\\").replace('"', '\\"')


lines = []
lines.append("/**")
lines.append(" * SEPARATE ADULT MODE — CATEGORY TAXONOMY (hierarchical, 4 levels).")
lines.append(" *")
lines.append(" * Mirrors the normal mode's category structure: a rail of top-level subject")
lines.append(" * categories, each expanding into subcategories, each subcategory listing")
lines.append(" * related topics, and each topic carrying sub-related terms (synonyms,")
lines.append(" * specific types, search keywords) — the browse-by-subject navigation for")
lines.append(" * Adult Mode.")
lines.append(" *")
lines.append(" * Each site in `lib/adult-sites.ts` declares one or more **subcategory ids**")
lines.append(" * (the leaf level). A site belongs to a top-level category through its")
lines.append(" * subcategory. The virtual \"all\" filter shows every site and is not a real")
lines.append(" * category.")
lines.append(" *")
lines.append(" * Taxonomy is derived from standard adult-content categorisation schemes")
lines.append(" * (site-type groupings: free tubes, premium studios, creator platforms, live")
lines.append(" * cams, fetish, erotic media, content themes, sex education) plus content-genre")
lines.append(" * themes drawn from common adult-video genre taxonomies.")
lines.append(" *")
lines.append(" * Note: content tagged \"incest\"/\"family\" refers to fictional step-relationship")
lines.append(" * role-play between consenting 18+ adult performers, not real relatives.")
lines.append(" */")
lines.append("")
lines.append("export interface AdultCategoryTopic {")
lines.append("  name: string;")
lines.append("  /** 4th-level terms: synonyms, specific types, search keywords. */")
lines.append("  subRelatedTerms: string[];")
lines.append("}")
lines.append("")
lines.append("export interface AdultCategorySubcategory {")
lines.append("  id: string;")
lines.append("  name: string;")
lines.append("  /** 3rd-level: related terms (each may have sub-related terms). */")
lines.append("  topics: AdultCategoryTopic[];")
lines.append("}")
lines.append("")
lines.append("export interface AdultCategorySubject {")
lines.append("  id: string;")
lines.append("  name: string;")
lines.append("  icon: string;")
lines.append("  color: string;")
lines.append("  description: string;")
lines.append("  subcategories: AdultCategorySubcategory[];")
lines.append("}")
lines.append("")
lines.append("function slug(value: string): string {")
lines.append("  return value")
lines.append("    .toLowerCase()")
lines.append("    .replace(/[^a-z0-9]+/g, \"-\")")
lines.append("    .replace(/(^-|-$)/g, \"\");")
lines.append("}")
lines.append("")
lines.append("function build(")
lines.append("  name: string,")
lines.append("  icon: string,")
lines.append("  color: string,")
lines.append("  description: string,")
lines.append("  rows: Array<[string, Array<[string, string[]]>]>,")
lines.append("): AdultCategorySubject {")
lines.append("  return {")
lines.append("    id: slug(name),")
lines.append("    name,")
lines.append("    icon,")
lines.append("    color,")
lines.append("    description,")
lines.append("    subcategories: rows.map(([subName, topics]) => ({")
lines.append("      id: slug(`${slug(name)}-${subName}`),")
lines.append("      name: subName,")
lines.append("      topics: topics.map(([topicName, subTerms]) => ({")
lines.append("        name: topicName,")
lines.append("        subRelatedTerms: subTerms,")
lines.append("      })),")
lines.append("    })),")
lines.append("  };")
lines.append("}")
lines.append("")
lines.append("/**")
lines.append(" * The top-level Adult Mode categories. \"all\" is a virtual filter (every site)")
lines.append(" * and is handled separately — it is not part of this array.")
lines.append(" */")
lines.append("export const ADULT_CATEGORIES: AdultCategorySubject[] = [")

for c in CATS:
    lines.append("  build(")
    lines.append(f'    "{ts_str(c[0])}",')
    lines.append(f'    "{c[1]}",')
    lines.append(f'    "{c[2]}",')
    lines.append(f'    "{ts_str(c[3])}",')
    lines.append("    [")
    for sub in c[4]:
        lines.append("      [")
        lines.append(f'        "{ts_str(sub[0])}",')
        lines.append("        [")
        for topic in sub[1]:
            subs_ts = "[" + ", ".join(f'"{ts_str(x)}"' for x in topic[1]) + "]"
            lines.append(f'          ["{ts_str(topic[0])}", {subs_ts}],')
        lines.append("        ],")
        lines.append("      ],")
    lines.append("    ],")
    lines.append("  ),")

lines.append("];")
lines.append("")
lines.append("/** The virtual \"all\" filter id — every site, not a real category. */")
lines.append('export const ADULT_CATEGORY_ALL = "all";')
lines.append("")
lines.append("/** Looks up a top-level category by id. */")
lines.append("export function adultCategoryById(id: string): AdultCategorySubject | undefined {")
lines.append("  return ADULT_CATEGORIES.find((category) => category.id === id);")
lines.append("}")
lines.append("")
lines.append("/** True when the id is a known top-level category. */")
lines.append("export function isAdultCategory(id: string): boolean {")
lines.append('  return id !== ADULT_CATEGORY_ALL && adultCategoryById(id) !== undefined;')
lines.append("}")
lines.append("")
lines.append("/** Looks up a subcategory by id across every top-level category. */")
lines.append("export function adultSubcategoryById(id: string): AdultCategorySubcategory | undefined {")
lines.append("  for (const category of ADULT_CATEGORIES) {")
lines.append("    const sub = category.subcategories.find((s) => s.id === id);")
lines.append("    if (sub) return sub;")
lines.append("  }")
lines.append("  return undefined;")
lines.append("}")
lines.append("")
lines.append("/** Subcategories of a top-level category (empty for \"all\" / unknown). */")
lines.append("export function adultSubcategoriesOf(parentId: string): AdultCategorySubcategory[] {")
lines.append("  return adultCategoryById(parentId)?.subcategories ?? [];")
lines.append("}")
lines.append("")
lines.append("/** The top-level category that owns a given subcategory id. */")
lines.append("export function adultParentOfSubcategory(subId: string): AdultCategorySubject | undefined {")
lines.append("  return ADULT_CATEGORIES.find((c) => c.subcategories.some((s) => s.id === subId));")
lines.append("}")
lines.append("")
lines.append("/** True when the id is a known subcategory. */")
lines.append("export function isAdultSubcategory(id: string): boolean {")
lines.append('  return id !== ADULT_CATEGORY_ALL && adultSubcategoryById(id) !== undefined;')
lines.append("}")

print("\n".join(lines))
