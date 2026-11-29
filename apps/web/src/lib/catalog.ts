/**
 * Everything Studdy knows about categories, badges, levels and default settings.
 * The desktop agent mirrors the badge thresholds in apps/agent/src/tracker.js.
 */

export type Category = "study" | "productive" | "distraction" | "neutral";
export type State = Category | "idle" | "paused";
export type Totals = Record<State, number>;

export const STATES: Record<State, { label: string; short: string; hint: string }> = {
  study: { label: "Study", short: "Study", hint: "Your chosen study apps, sites and PDFs, with the student actually present" },
  productive: { label: "Productive", short: "Productive", hint: "Useful work that isn't study, like notes or docs" },
  distraction: { label: "Wasted", short: "Wasted", hint: "Instagram, YouTube, games and anything else you marked as a distraction" },
  neutral: { label: "Other", short: "Other", hint: "Apps that are neither, like Finder or Settings" },
  idle: { label: "Idle", short: "Idle", hint: "Computer on, nobody touching it" },
  paused: { label: "Paused", short: "Paused", hint: "A parent paused tracking with the PIN" },
};

export const STATE_ORDER: State[] = ["study", "productive", "distraction", "neutral", "idle"];

export type BadgeKey =
  | "locked_in"
  | "hour_power"
  | "deep_diver"
  | "monk_mode"
  | "clean_sheet"
  | "goal_crusher"
  | "early_bird";

export const BADGES: Record<BadgeKey, { name: string; emoji: string; desc: string; xp: number; minutes?: number }> = {
  locked_in: { name: "Locked In", emoji: "🔥", desc: "30 minutes of continuous focus", xp: 10, minutes: 30 },
  hour_power: { name: "Hour of Power", emoji: "⚡", desc: "1 hour without breaking focus", xp: 20, minutes: 60 },
  deep_diver: { name: "Deep Diver", emoji: "🧠", desc: "2 hours of continuous focus", xp: 50, minutes: 120 },
  monk_mode: { name: "Monk Mode", emoji: "🧘", desc: "3 hours of continuous focus", xp: 100, minutes: 180 },
  clean_sheet: { name: "Clean Sheet", emoji: "🛡️", desc: "A 45-minute session with zero distractions", xp: 15 },
  goal_crusher: { name: "Goal Crusher", emoji: "🎯", desc: "Hit the daily study goal", xp: 25 },
  early_bird: { name: "Early Bird", emoji: "🌅", desc: "A focus session started before 7 AM", xp: 10 },
};

/** 1 XP per focused minute plus badge bonuses. A strong week (~30 h) lands around Grinder. */
export const LEVELS: { xp: number; name: string }[] = [
  { xp: 0, name: "Rookie" },
  { xp: 300, name: "Learner" },
  { xp: 1000, name: "Scholar" },
  { xp: 2500, name: "Grinder" },
  { xp: 5000, name: "Topper" },
  { xp: 9000, name: "Ace" },
  { xp: 15000, name: "Legend" },
];

export function levelFor(xp: number) {
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i].xp) idx = i;
  const cur = LEVELS[idx];
  const next = LEVELS[idx + 1];
  return {
    level: idx + 1,
    name: cur.name,
    xp,
    nextAt: next?.xp ?? null,
    nextName: next?.name ?? null,
    progress: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1,
  };
}

export type Settings = {
  graceSec: number;
  distractionGraceSec: number;
  idleTimeoutSec: number;
  studyIdleTimeoutSec: number;
  videoIdleTimeoutSec: number;
  countProductiveAsFocus: boolean;
  presenceCheck: boolean;
  screenshots: { enabled: boolean; intervalMin: number; onDistraction: boolean };
  recording: { mode: "off" | "full"; chunkMin: number; fps: number; quality: "low" | "medium" | "high" };
  timelapse: { enabled: boolean; everySec: number };
  storage: {
    provider: "local" | "cloudinary" | "gdrive" | "youtube";
    cloudinary?: { cloudName: string; apiKey: string; apiSecret: string; folder: string };
  };
  pin: { salt: string; hash: string } | null;
  mode: "study" | "workout" | "training";
  ai: { provider: AiProvider; apiKey?: string; model: string; baseUrl?: string; classify: boolean; chat: boolean };
  fun: { sounds: boolean; chatty: boolean; nudgeMin: number };
};

export type AiProvider = "gemini" | "ollama" | "openai" | "claude";

/** Free options first. Studdy's fun chatter never uses AI; only unknown windows, chat and day notes do. */
export const AI_PROVIDERS: { id: AiProvider; label: string; hint: string; model: string; needsKey: boolean; baseUrl?: string }[] = [
  { id: "gemini", label: "Google Gemini (free tier)", hint: "Free key from aistudio.google.com. Best free choice.", model: "gemini-3.5-flash", needsKey: true },
  { id: "ollama", label: "Ollama on this computer", hint: "Free and offline. Install Ollama and run: ollama pull llama3.2:3b", model: "llama3.2:3b", needsKey: false, baseUrl: "http://localhost:11434/v1" },
  { id: "openai", label: "OpenAI-compatible", hint: "Groq or OpenRouter free models, OpenAI, LM Studio. Needs a base URL.", model: "llama-3.3-70b-versatile", needsKey: true, baseUrl: "https://api.groq.com/openai/v1" },
  { id: "claude", label: "Anthropic Claude (paid)", hint: "Best judgment, billed per use.", model: "claude-opus-5-5", needsKey: true },
];
export const providerInfo = (id: string) => AI_PROVIDERS.find((p) => p.id === id) ?? AI_PROVIDERS[0];

export const DEFAULT_SETTINGS: Settings = {
  graceSec: 90,
  distractionGraceSec: 30,
  idleTimeoutSec: 300,
  studyIdleTimeoutSec: 180,
  videoIdleTimeoutSec: 900,
  countProductiveAsFocus: false,
  presenceCheck: true,
  screenshots: { enabled: true, intervalMin: 10, onDistraction: true },
  recording: { mode: "off", chunkMin: 5, fps: 4, quality: "low" },
  timelapse: { enabled: true, everySec: 10 },
  storage: { provider: "local" },
  pin: null,
  mode: "study",
  ai: { provider: "gemini", model: "gemini-3.5-flash", classify: true, chat: true },
  fun: { sounds: true, chatty: true, nudgeMin: 30 },
};

export function mergeSettings(raw: unknown): Settings {
  const r = (raw ?? {}) as Partial<Settings>;
  return {
    ...DEFAULT_SETTINGS,
    ...r,
    screenshots: { ...DEFAULT_SETTINGS.screenshots, ...(r.screenshots ?? {}) },
    recording: { ...DEFAULT_SETTINGS.recording, ...(r.recording ?? {}) },
    timelapse: { ...DEFAULT_SETTINGS.timelapse, ...(r.timelapse ?? {}) },
    storage: { ...DEFAULT_SETTINGS.storage, ...(r.storage ?? {}) },
    ai: { ...DEFAULT_SETTINGS.ai, ...(r.ai ?? {}) },
    fun: { ...DEFAULT_SETTINGS.fun, ...(r.fun ?? {}) },
  };
}

export type RulePreset = {
  key: string;
  name: string;
  category: Category;
  tag: string | null;
  match_type: "domain" | "app" | "title" | "url" | "pdf";
  pattern: string;
  title_includes?: string;
  idle_timeout_sec?: number;
  priority?: number;
};

const STUDY_WORDS =
  "lecture, class, lesson, physics, chemistry, maths, math, biology, jee, neet, cbse, ncert, one shot, chapter, tutorial, pw, physics wallah, unacademy, notes, revision, solution, dsa, data structures, algorithm, java, python, c++, programming, coding, dbms, sql, operating system, computer networks, oops, machine learning, semester, university, gate, nptel, full course, crash course, exam";

export const RULE_PRESETS: RulePreset[] = [
  // Study
  { key: "pw", name: "Physics Wallah", category: "study", tag: "video", match_type: "domain", pattern: "pw.live, physicswallah.live, physicswallah.com" },
  { key: "pw-app", name: "PW app", category: "study", tag: "video", match_type: "app", pattern: "Physics Wallah, PW" },
  { key: "tutedude", name: "TuteDude", category: "study", tag: "video", match_type: "domain", pattern: "tutedude.com" },
  { key: "unacademy", name: "Unacademy", category: "study", tag: "video", match_type: "domain", pattern: "unacademy.com" },
  { key: "khan", name: "Khan Academy", category: "study", tag: "video", match_type: "domain", pattern: "khanacademy.org" },
  { key: "gfg", name: "GeeksforGeeks", category: "study", tag: "reading", match_type: "domain", pattern: "geeksforgeeks.org" },
  { key: "leetcode", name: "LeetCode", category: "study", tag: "coding", match_type: "domain", pattern: "leetcode.com" },
  { key: "nptel", name: "NPTEL / Swayam", category: "study", tag: "video", match_type: "domain", pattern: "nptel.ac.in, swayam.gov.in" },
  { key: "coursera", name: "Coursera", category: "study", tag: "video", match_type: "domain", pattern: "coursera.org" },
  { key: "udemy", name: "Udemy", category: "study", tag: "video", match_type: "domain", pattern: "udemy.com" },
  { key: "w3", name: "W3Schools", category: "study", tag: "reading", match_type: "domain", pattern: "w3schools.com" },
  { key: "hackerrank", name: "HackerRank", category: "study", tag: "coding", match_type: "domain", pattern: "hackerrank.com" },
  { key: "codechef", name: "CodeChef / Codeforces", category: "study", tag: "coding", match_type: "domain", pattern: "codechef.com, codeforces.com" },
  { key: "classroom", name: "Google Classroom", category: "study", tag: "reading", match_type: "domain", pattern: "classroom.google.com" },
  { key: "pdf", name: "PDF notes", category: "study", tag: "reading", match_type: "pdf", pattern: "" },
  {
    key: "yt-study",
    name: "YouTube (study videos)",
    category: "study",
    tag: "video",
    match_type: "domain",
    pattern: "youtube.com",
    title_includes: STUDY_WORDS,
    priority: 10,
  },
  // Productive
  { key: "notion", name: "Notion", category: "productive", tag: "notes", match_type: "app", pattern: "Notion" },
  { key: "gdocs", name: "Google Docs", category: "productive", tag: "notes", match_type: "domain", pattern: "docs.google.com" },
  { key: "word", name: "Microsoft Word", category: "productive", tag: "notes", match_type: "app", pattern: "Microsoft Word" },
  { key: "vscode", name: "VS Code", category: "productive", tag: "coding", match_type: "app", pattern: "Code, Visual Studio Code" },
  // Distraction
  { key: "instagram", name: "Instagram", category: "distraction", tag: "social", match_type: "domain", pattern: "instagram.com" },
  { key: "instagram-app", name: "Instagram app", category: "distraction", tag: "social", match_type: "app", pattern: "Instagram" },
  { key: "youtube", name: "YouTube", category: "distraction", tag: "video", match_type: "domain", pattern: "youtube.com, youtu.be" },
  { key: "x", name: "X / Twitter", category: "distraction", tag: "social", match_type: "domain", pattern: "x.com, twitter.com" },
  { key: "facebook", name: "Facebook", category: "distraction", tag: "social", match_type: "domain", pattern: "facebook.com" },
  { key: "reddit", name: "Reddit", category: "distraction", tag: "social", match_type: "domain", pattern: "reddit.com" },
  { key: "snapchat", name: "Snapchat", category: "distraction", tag: "social", match_type: "domain", pattern: "snapchat.com" },
  { key: "netflix", name: "Netflix", category: "distraction", tag: "video", match_type: "domain", pattern: "netflix.com" },
  { key: "prime", name: "Prime Video", category: "distraction", tag: "video", match_type: "domain", pattern: "primevideo.com" },
  { key: "hotstar", name: "JioHotstar", category: "distraction", tag: "video", match_type: "domain", pattern: "hotstar.com, jiohotstar.com" },
  { key: "whatsapp", name: "WhatsApp", category: "distraction", tag: "chat", match_type: "app", pattern: "WhatsApp" },
  { key: "whatsapp-web", name: "WhatsApp Web", category: "distraction", tag: "chat", match_type: "domain", pattern: "web.whatsapp.com" },
  { key: "discord", name: "Discord", category: "distraction", tag: "chat", match_type: "app", pattern: "Discord" },
  { key: "games", name: "Games", category: "distraction", tag: "gaming", match_type: "app", pattern: "Steam, Minecraft, Roblox, Valorant, Epic Games Launcher, League of Legends" },
  { key: "shopping", name: "Shopping", category: "distraction", tag: "shopping", match_type: "domain", pattern: "amazon.in, amazon.com, flipkart.com, myntra.com, meesho.com" },
];

export const TAG_LABELS: Record<string, string> = {
  video: "Video",
  reading: "Reading",
  notes: "Notes",
  coding: "Coding",
  social: "Scrolling",
  chat: "Chat",
  gaming: "Gaming",
  shopping: "Shopping",
};

/** Sites that host both study and fun: AI judges them per page, never as a whole-site rule. */
export const MIXED_SITES = new Set(["youtube.com", "youtu.be", "google.com", "bing.com", "duckduckgo.com", "yahoo.com", "reddit.com", "quora.com", "medium.com", "x.com", "twitter.com", "facebook.com"]);

export function ruleTargetFor(v: { key: string; app: string | null; domain: string | null }) {
  if (v.key.startsWith("web|") && v.domain && !MIXED_SITES.has(v.domain)) return { type: "domain" as const, pattern: v.domain };
  if (v.key.startsWith("app|") && v.app) return { type: "app" as const, pattern: v.app };
  return null;
}

/** What the student studies: picks Studdy's quiz questions and gives the AI context. */
export const COURSES: { id: string; label: string }[] = [
  { id: "school", label: "School (Class 6 to 12)" },
  { id: "jee", label: "JEE preparation" },
  { id: "neet", label: "NEET preparation" },
  { id: "btech", label: "BTech / BE" },
  { id: "bca", label: "BCA" },
  { id: "mca", label: "MCA" },
  { id: "msc", label: "MSc" },
  { id: "bsc", label: "BSc" },
  { id: "commerce", label: "BCom / BBA / commerce" },
  { id: "other", label: "Something else" },
];
export const courseLabel = (id: string) => COURSES.find((c) => c.id === id)?.label ?? "Student";

export const AVATARS = ["🦊", "🐼", "🦉", "🐯", "🐸", "🐙", "🦄", "🐧", "🐨", "🦁", "🐳", "🐝"];
