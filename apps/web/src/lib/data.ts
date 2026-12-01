import crypto from "node:crypto";
import { q, q1 } from "./db";
import { businessDefaults, DEFAULT_SETTINGS, mergeSettings, RULE_PRESETS, WORK_PRESETS, type Settings } from "./catalog";
import { platformStorage } from "./platform";

export type Student = {
  id: string;
  owner_id: string;
  name: string;
  avatar: string;
  grade: string | null;
  daily_goal_min: number;
  timezone: string;
  course: string;
  study_goal: string | null;
  paused_until: Date | null;
  leaderboard: boolean;
  is_demo: boolean;
  created_at: Date;
};

export type Device = {
  id: string;
  student_id: string;
  name: string;
  platform: string | null;
  agent_version: string | null;
  paired_at: Date;
  last_seen_at: Date | null;
  live: LiveStatus | null;
  revoked: boolean;
};

export type LiveStatus = {
  state: string;
  label: string | null;
  app: string | null;
  title: string | null;
  sessionFocusSec: number;
  todayFocusSec: number;
  recording: boolean;
  paused: boolean;
  permissions?: { screen?: string; accessibility?: boolean };
  at: string;
};

export type Rule = {
  id: string;
  owner_id: string;
  name: string;
  category: string;
  tag: string | null;
  match_type: string;
  pattern: string;
  title_includes: string | null;
  idle_timeout_sec: number | null;
  priority: number;
  enabled: boolean;
  preset_key: string | null;
};

export async function getSettings(ownerId: string): Promise<{ settings: Settings; version: number }> {
  const row = await q1<{ data: unknown; version: number }>("SELECT data, version FROM settings WHERE owner_id = $1", [
    ownerId,
  ]);
  // Rows written by the old bug hold the settings as a JSON string inside JSON; read both forms.
  const raw = typeof row?.data === "string" ? JSON.parse(row.data) : row?.data;
  return { settings: mergeSettings(raw), version: row?.version ?? 1 };
}

export async function saveSettings(ownerId: string, patch: Partial<Settings>) {
  const { settings } = await getSettings(ownerId);
  const next = { ...settings, ...patch };
  await q(
    `INSERT INTO settings (owner_id, data, version, updated_at) VALUES ($1, $2::text::jsonb, 1, now())
     ON CONFLICT (owner_id) DO UPDATE SET data = EXCLUDED.data, version = settings.version + 1, updated_at = now()`,
    [ownerId, JSON.stringify(next)],
  );
  return next;
}

/** Any rule change must reach the agents: bump the config version they poll. */
export async function bumpConfig(ownerId: string) {
  await q(
    `INSERT INTO settings (owner_id, data, version) VALUES ($1, $2::text::jsonb, 1)
     ON CONFLICT (owner_id) DO UPDATE SET version = settings.version + 1, updated_at = now()`,
    [ownerId, JSON.stringify(DEFAULT_SETTINGS)],
  );
}

export async function seedOwner(ownerId: string) {
  const owner = await q1<{ account_type: string; admin_only: boolean }>("SELECT account_type, admin_only FROM users WHERE id = $1", [ownerId]);
  const business = owner?.account_type === "business";
  await q(`INSERT INTO settings (owner_id, data) VALUES ($1, $2::text::jsonb) ON CONFLICT (owner_id) DO NOTHING`, [
    ownerId,
    JSON.stringify(business ? businessDefaults() : DEFAULT_SETTINGS),
  ]);
  if (owner?.admin_only) return;
  const existing = await q1<{ n: number }>("SELECT count(*)::int AS n FROM rules WHERE owner_id = $1", [ownerId]);
  if (existing && existing.n > 0) {
    if (!business) await addMissingPresets(ownerId);
    return;
  }
  const presets = business ? [...WORK_PRESETS, ...RULE_PRESETS.filter((p) => p.category === "distraction")] : RULE_PRESETS;
  for (const p of presets) {
    await q(
      `INSERT INTO rules (id, owner_id, name, category, tag, match_type, pattern, title_includes, idle_timeout_sec, priority, enabled, preset_key)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,$11)`,
      [
        crypto.randomUUID(),
        ownerId,
        p.name,
        p.category,
        p.tag,
        p.match_type,
        p.pattern,
        p.title_includes ?? null,
        p.idle_timeout_sec ?? null,
        p.priority ?? 0,
        p.key,
      ],
    );
  }
}

const NEW_PRESETS = ["gfg", "leetcode", "nptel", "coursera", "udemy", "w3", "hackerrank", "codechef"];

/** New built-in sources (e.g. college sites) reach families that signed up earlier. */
async function addMissingPresets(ownerId: string) {
  const have = new Set((await q<{ preset_key: string }>("SELECT preset_key FROM rules WHERE owner_id = $1 AND preset_key IS NOT NULL", [ownerId])).map((r) => r.preset_key));
  for (const p of RULE_PRESETS) {
    if (have.has(p.key) || !NEW_PRESETS.includes(p.key)) continue;
    await q(
      `INSERT INTO rules (id, owner_id, name, category, tag, match_type, pattern, priority, enabled, preset_key) VALUES ($1,$2,$3,$4,$5,$6,$7,0,true,$8)`,
      [crypto.randomUUID(), ownerId, p.name, p.category, p.tag, p.match_type, p.pattern, p.key],
    );
  }
  await bumpConfig(ownerId);
}

export async function listStudents(ownerId: string) {
  return q<Student>("SELECT * FROM students WHERE owner_id = $1 ORDER BY is_demo, created_at", [ownerId]);
}

export async function getStudent(ownerId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return q1<Student>("SELECT * FROM students WHERE id = $1 AND owner_id = $2", [id, ownerId]);
}

export async function listDevices(studentIds: string[]) {
  if (studentIds.length === 0) return [];
  return q<Device>(
    "SELECT id, student_id, name, platform, agent_version, paired_at, last_seen_at, live, revoked FROM devices WHERE student_id = ANY($1::uuid[]) AND NOT revoked ORDER BY last_seen_at DESC NULLS LAST",
    [studentIds],
  );
}

export async function listRules(ownerId: string) {
  return q<Rule>("SELECT * FROM rules WHERE owner_id = $1 ORDER BY category, priority DESC, name", [ownerId]);
}

/** An AI setup is usable when it has what its provider needs (Ollama needs no key). */
export function aiUsable(ai: Settings["ai"]) {
  if (ai.provider === "ollama") return true;
  if (ai.apiKey) return true;
  if (ai.provider === "gemini") return !!process.env.GEMINI_API_KEY;
  if (ai.provider === "claude") return !!process.env.ANTHROPIC_API_KEY;
  if (ai.provider === "nvidia") return !!process.env.NVIDIA_API_KEY;
  return false;
}

export function hasAiKey(settings: Settings) {
  return aiUsable(settings.ai);
}

/** The family's own AI setup, or the admin's shared one so parents don't each need a key. */
export async function effectiveAi(ownerId: string): Promise<Settings["ai"] | null> {
  const { settings } = await getSettings(ownerId);
  if (aiUsable(settings.ai)) return settings.ai;
  // The shared setup lives on an admin account. Use the first admin account whose AI is ready.
  const admins = await q<{ id: string }>("SELECT id FROM users WHERE admin_only AND NOT disabled AND id <> $1 ORDER BY created_at", [ownerId]);
  for (const admin of admins) {
    const shared = (await getSettings(admin.id)).settings.ai;
    if (aiUsable(shared)) return { ...shared, classify: settings.ai.classify, chat: settings.ai.chat };
  }
  // Last resort: the server's own free NVIDIA key, so AI works even before anyone adds a key.
  if (process.env.NVIDIA_API_KEY) return { provider: "nvidia", model: "nvidia/nemotron-3.5-bolt-e4b", classify: settings.ai.classify, chat: settings.ai.chat };
  return null;
}

export function isLive(d: Pick<Device, "last_seen_at"> | null | undefined) {
  return !!d?.last_seen_at && Date.now() - new Date(d.last_seen_at).getTime() < 45_000;
}

/** Config document the desktop agent runs on. Secrets never leave the server. */
export async function agentConfig(student: Student) {
  const { settings, version } = await getSettings(student.owner_id);
  const rules = await q<Rule>("SELECT * FROM rules WHERE owner_id = $1 AND enabled ORDER BY priority DESC", [
    student.owner_id,
  ]);
  const { storage, ai, ...rest } = settings;
  const owner = await q1<{ account_type: string }>("SELECT account_type FROM users WHERE id = $1", [student.owner_id]);
  const cloud = storage.provider === "cloudinary" || (await platformStorage()) === "cloudinary";
  const aiOn = !!(await effectiveAi(student.owner_id));
  // Verdicts the parent kept or changed win over whatever the agent has cached.
  const overrides = aiOn
    ? await q<{ key: string; category: string; label: string; tag: string | null }>(
        "SELECT key, category, label, tag FROM ai_verdicts WHERE owner_id = $1 AND status IN ('confirmed','overridden') ORDER BY updated_at DESC LIMIT 1000",
        [student.owner_id],
      )
    : [];
  return {
    ai: {
      classify: aiOn && ai.classify,
      chat: aiOn && ai.chat,
      overrides: Object.fromEntries(overrides.map((o) => [o.key, { category: o.category, label: o.label, tag: o.tag }])),
    },
    version,
    serverTime: new Date().toISOString(),
    student: {
      id: student.id,
      name: student.name,
      avatar: student.avatar,
      dailyGoalMin: student.daily_goal_min,
      course: student.course ?? "school",
      studyGoal: student.study_goal ?? null,
      timezone: student.timezone,
    },
    rules: rules.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      tag: r.tag,
      matchType: r.match_type,
      pattern: r.pattern,
      titleIncludes: r.title_includes,
      idleTimeoutSec: r.idle_timeout_sec,
      priority: r.priority,
    })),
    account: owner?.account_type === "business" ? "business" : "family",
    settings: { ...rest, storage: { provider: cloud ? "cloudinary" : "local" } },
  };
}
