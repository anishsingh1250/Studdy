"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1 } from "@/lib/db";
import {
  can,
  checkPassword,
  endSession,
  requireAdmin,
  hashPassword,
  hashPin,
  newPairingCode,
  requireUser,
  startSession,
} from "@/lib/auth";
import { bumpConfig, getSettings, getStudent, saveSettings, seedOwner } from "@/lib/data";
import { AI_PROVIDERS, AVATARS, COURSES, PERMISSIONS, providerInfo, RULE_PRESETS, ruleTargetFor, type AiProvider, type PermissionKey, type Settings } from "@/lib/catalog";
import { clearDemo, seedDemo } from "@/lib/demo";
import { cloudinaryEnvReady, setPlatform } from "@/lib/platform";
import { endStudentSession } from "@/lib/student-auth";
import { aiFor, describeAiError, isKeyProblem, listModels, summarizeDay } from "@/lib/ai";
import { dayFacts } from "@/lib/facts";
import { dayKey, dayStart } from "@/lib/time";

export type FormState = { error?: string; ok?: string } | undefined;

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string, min: number, max: number, dflt: number) => {
  const v = Number(fd.get(k));
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : dflt;
};
const on = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";

function refresh() {
  revalidatePath("/", "layout");
}

// ── Accounts ────────────────────────────────────────────────────────────────

export async function signup(_: FormState, fd: FormData): Promise<FormState> {
  const name = s(fd, "name");
  const email = s(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const business = s(fd, "accountType") === "business";
  const company = s(fd, "company").slice(0, 120);
  if (!name) return { error: "Add your name so students know who set this up." };
  if (business && !company) return { error: "Add your company name." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "That email doesn't look right." };
  if (password.length < 8) return { error: "Use at least 8 characters for the password." };
  const exists = await q1("SELECT 1 FROM users WHERE email = $1", [email]);
  if (exists) return { error: "There's already an account with that email. Sign in instead." };
  const id = crypto.randomUUID();
  // The very first account (or an email in ADMIN_EMAILS) becomes the admin.
  const first = !(await q1("SELECT 1 FROM users LIMIT 1"));
  const listed = (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((e) => e.trim()).includes(email);
  await q("INSERT INTO users (id, email, name, password_hash, is_admin, account_type, company_name) VALUES ($1,$2,$3,$4,$5,$6,$7)", [
    id,
    email,
    name,
    await hashPassword(password),
    first || listed,
    business ? "business" : "family",
    business ? company : null,
  ]);
  await seedOwner(id);
  await startSession(id);
  redirect("/dashboard");
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = s(fd, "email").toLowerCase();
  const user = await q1<{ id: string; password_hash: string; disabled: boolean }>("SELECT id, password_hash, disabled FROM users WHERE email = $1", [email]);
  if (!user || !(await checkPassword(String(fd.get("password") ?? ""), user.password_hash)))
    return { error: "Email or password is wrong." };
  if (user.disabled) return { error: "This account is turned off. Contact the Studdy admin." };
  await seedOwner(user.id);
  await startSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await endSession();
  redirect("/");
}

// ── Students ────────────────────────────────────────────────────────────────

export async function createStudent(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!can(user, "students")) return { error: "Your Studdy admin has turned this off for your account." };
  const name = s(fd, "name");
  if (!name) return { error: "Give the student a name." };
  const goal = s(fd, "studyGoal").slice(0, 200);
  if (!goal) return { error: "Tell Studdy what they're working towards, e.g. MCA, then performance marketing." };
  const avatar = AVATARS.includes(s(fd, "avatar")) ? s(fd, "avatar") : AVATARS[0];
  const id = crypto.randomUUID();
  await q(
    "INSERT INTO students (id, owner_id, name, avatar, grade, daily_goal_min, timezone, course, study_goal) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    [id, user.id, name.slice(0, 40), avatar, s(fd, "grade").slice(0, 40) || null, Math.round(n(fd, "goalHours", 0.5, 14, 4) * 60), s(fd, "timezone") || "Asia/Kolkata", COURSES.some((c) => c.id === s(fd, "course")) ? s(fd, "course") : "school", goal],
  );
  refresh();
  redirect(`/dashboard/devices?student=${id}`);
}

export async function updateStudent(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const st = await getStudent(user.id, s(fd, "id"));
  if (!st) return { error: "Student not found." };
  const avatar = AVATARS.includes(s(fd, "avatar")) ? s(fd, "avatar") : st.avatar;
  await q("UPDATE students SET name = $1, avatar = $2, grade = $3, daily_goal_min = $4, leaderboard = $5, course = $7, study_goal = $8 WHERE id = $6", [
    s(fd, "name").slice(0, 40) || st.name,
    avatar,
    s(fd, "grade").slice(0, 40) || null,
    Math.round(n(fd, "goalHours", 0.5, 14, st.daily_goal_min / 60) * 60),
    on(fd, "leaderboard"),
    st.id,
    COURSES.some((c) => c.id === s(fd, "course")) ? s(fd, "course") : st.course,
    s(fd, "studyGoal").slice(0, 200) || st.study_goal,
  ]);
  await bumpConfig(user.id);
  refresh();
  return { ok: "Saved." };
}

export async function deleteStudent(fd: FormData) {
  const user = await requireUser();
  if (!can(user, "students")) return;
  await q("DELETE FROM students WHERE id = $1 AND owner_id = $2", [s(fd, "id"), user.id]);
  refresh();
  redirect("/dashboard");
}

// ── Devices ─────────────────────────────────────────────────────────────────

export async function createPairingCode(_: unknown, fd: FormData): Promise<{ code?: string; expiresAt?: string; error?: string }> {
  const user = await requireUser();
  const st = await getStudent(user.id, s(fd, "studentId"));
  if (!st) return { error: "Pick a student first." };
  const code = newPairingCode();
  const expiresAt = new Date(Date.now() + 30 * 60_000);
  await q("INSERT INTO pairing_codes (code, student_id, expires_at) VALUES ($1,$2,$3)", [code, st.id, expiresAt]);
  return { code, expiresAt: expiresAt.toISOString() };
}

export async function revokeDevice(fd: FormData) {
  const user = await requireUser();
  await q(
    "UPDATE devices SET revoked = true FROM students WHERE devices.student_id = students.id AND students.owner_id = $1 AND devices.id = $2",
    [user.id, s(fd, "id")],
  );
  refresh();
}

// ── Sources (rules) ─────────────────────────────────────────────────────────

const CATS = new Set(["study", "productive", "distraction", "neutral"]);
const MATCHES = new Set(["domain", "app", "title", "url", "pdf"]);

export async function saveRule(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!can(user, "sources")) return { error: "Your Studdy admin has turned this off for your account." };
  const name = s(fd, "name");
  const category = s(fd, "category");
  const matchType = s(fd, "match_type");
  const pattern = s(fd, "pattern");
  if (!name) return { error: "Name the source, e.g. Physics Wallah." };
  if (!CATS.has(category) || !MATCHES.has(matchType)) return { error: "Pick a category and how to match it." };
  if (matchType !== "pdf" && !pattern) return { error: "Add what to match, e.g. pw.live" };
  const idle = fd.get("idle_timeout_min") ? Math.round(n(fd, "idle_timeout_min", 1, 120, 3) * 60) : null;
  const values = [
    name.slice(0, 60),
    category,
    s(fd, "tag") || null,
    matchType,
    pattern.slice(0, 500),
    s(fd, "title_includes").slice(0, 500) || null,
    idle,
    Math.round(n(fd, "priority", -100, 100, 0)),
  ];
  const id = s(fd, "id");
  if (id) {
    await q(
      `UPDATE rules SET name=$1, category=$2, tag=$3, match_type=$4, pattern=$5, title_includes=$6, idle_timeout_sec=$7, priority=$8 WHERE id=$9 AND owner_id=$10`,
      [...values, id, user.id],
    );
  } else {
    await q(
      `INSERT INTO rules (id, owner_id, name, category, tag, match_type, pattern, title_includes, idle_timeout_sec, priority) VALUES ($9,$10,$1,$2,$3,$4,$5,$6,$7,$8)`,
      [...values, crypto.randomUUID(), user.id],
    );
  }
  await bumpConfig(user.id);
  refresh();
  return { ok: id ? "Source updated." : "Source added." };
}

export async function toggleRule(fd: FormData) {
  const user = await requireUser();
  if (!can(user, "sources")) return;
  await q("UPDATE rules SET enabled = NOT enabled WHERE id = $1 AND owner_id = $2", [s(fd, "id"), user.id]);
  await bumpConfig(user.id);
  refresh();
}

export async function deleteRule(fd: FormData) {
  const user = await requireUser();
  if (!can(user, "sources")) return;
  await q("DELETE FROM rules WHERE id = $1 AND owner_id = $2", [s(fd, "id"), user.id]);
  await bumpConfig(user.id);
  refresh();
}

export async function restorePresets() {
  const user = await requireUser();
  if (!can(user, "sources")) return;
  const have = new Set(
    (await q<{ preset_key: string }>("SELECT preset_key FROM rules WHERE owner_id = $1 AND preset_key IS NOT NULL", [user.id])).map(
      (r) => r.preset_key,
    ),
  );
  for (const p of RULE_PRESETS) {
    if (have.has(p.key)) continue;
    await q(
      `INSERT INTO rules (id, owner_id, name, category, tag, match_type, pattern, title_includes, idle_timeout_sec, priority, preset_key) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [crypto.randomUUID(), user.id, p.name, p.category, p.tag, p.match_type, p.pattern, p.title_includes ?? null, p.idle_timeout_sec ?? null, p.priority ?? 0, p.key],
    );
  }
  await bumpConfig(user.id);
  refresh();
}

// ── Settings ────────────────────────────────────────────────────────────────

export async function saveTracking(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!can(user, "sources")) return { error: "Your Studdy admin has turned this off for your account." };
  await saveSettings(user.id, {
    graceSec: Math.round(n(fd, "graceSec", 15, 900, 90)),
    distractionGraceSec: Math.round(n(fd, "distractionGraceSec", 0, 600, 30)),
    studyIdleTimeoutSec: Math.round(n(fd, "studyIdleMin", 1, 60, 3) * 60),
    videoIdleTimeoutSec: Math.round(n(fd, "videoIdleMin", 3, 120, 15) * 60),
    idleTimeoutSec: Math.round(n(fd, "idleMin", 1, 60, 5) * 60),
    countProductiveAsFocus: on(fd, "countProductiveAsFocus"),
    presenceCheck: on(fd, "presenceCheck"),
  });
  refresh();
  return { ok: "Tracking rules saved. Agents pick them up within a minute." };
}

export async function saveCapture(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!can(user, "capture")) return { error: "Your Studdy admin has turned this off for your account." };
  const mode = s(fd, "recordingMode") === "full" ? "full" : "off";
  const quality = (["low", "medium", "high"].includes(s(fd, "quality")) ? s(fd, "quality") : "low") as Settings["recording"]["quality"];
  await saveSettings(user.id, {
    screenshots: {
      enabled: on(fd, "screenshots"),
      intervalMin: Math.round(n(fd, "intervalMin", 1, 120, 10)),
      onDistraction: on(fd, "onDistraction"),
    },
    recording: { mode, chunkMin: Math.round(n(fd, "chunkMin", 1, 30, 5)), fps: Math.round(n(fd, "fps", 1, 15, 4)), quality },
    timelapse: { enabled: on(fd, "timelapse"), everySec: Math.round(n(fd, "everySec", 3, 120, 10)) },
  });
  refresh();
  return { ok: "Capture settings saved." };
}

export async function saveStorage(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!can(user, "capture")) return { error: "Your Studdy admin has turned this off for your account." };
  const provider = s(fd, "provider");
  const { settings } = await getSettings(user.id);
  if (provider === "gdrive" || provider === "youtube")
    return { error: "Google Drive and YouTube uploads are coming in the next build. Use Cloudinary or this computer for now." };
  if (provider === "cloudinary") {
    const prev = settings.storage.cloudinary;
    const cloudinary = {
      cloudName: s(fd, "cloudName") || prev?.cloudName || "",
      apiKey: s(fd, "apiKey") || prev?.apiKey || "",
      apiSecret: s(fd, "apiSecret") || prev?.apiSecret || "",
      folder: s(fd, "folder") || prev?.folder || "clocked",
    };
    const envReady = !!(process.env.CLOUDINARY_URL || process.env.CLOUDINARY_CLOUD_NAME);
    if (!envReady && (!cloudinary.cloudName || !cloudinary.apiKey || !cloudinary.apiSecret))
      return { error: "Add the cloud name, API key and API secret from your Cloudinary console." };
    await saveSettings(user.id, { storage: { provider: "cloudinary", cloudinary } });
  } else {
    await saveSettings(user.id, { storage: { ...settings.storage, provider: "local" } });
  }
  refresh();
  return { ok: provider === "cloudinary" ? "Cloudinary connected. New captures upload there." : "Captures stay on this computer." };
}

export async function savePin(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const pin = s(fd, "pin");
  if (!/^\d{4,8}$/.test(pin)) return { error: "Use 4 to 8 digits." };
  if (pin !== s(fd, "confirm")) return { error: "The two PINs don't match." };
  await saveSettings(user.id, { pin: hashPin(pin) });
  refresh();
  return { ok: "Parent PIN set. Quitting or pausing Studdy now needs it." };
}

// ── AI ──────────────────────────────────────────────────────────────────────

export async function saveAi(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!can(user, "ai")) return { error: "Your Studdy admin has turned this off for your account." };
  const { settings } = await getSettings(user.id);
  const provider = (AI_PROVIDERS.some((p) => p.id === s(fd, "provider")) ? s(fd, "provider") : settings.ai.provider) as AiProvider;
  const switched = provider !== settings.ai.provider;
  const typedKey = s(fd, "apiKey");
  const apiKey = on(fd, "clearKey") ? undefined : typedKey || (switched ? undefined : settings.ai.apiKey);
  const baseUrl = s(fd, "baseUrl") || (switched ? providerInfo(provider).baseUrl : settings.ai.baseUrl) || undefined;
  const model = s(fd, "model") || (switched ? providerInfo(provider).model : settings.ai.model);
  const next = { provider, apiKey, baseUrl, model, classify: on(fd, "classify"), chat: on(fd, "chat") };
  let note = "";
  if (aiReady(next)) {
    try {
      const models = await listModels(provider, apiKey, baseUrl);
      if (models.length && !models.includes(model)) note = ` Heads up: "${model}" isn't in this key's model list. Try ${models.slice(0, 3).join(", ")}.`;
    } catch (err) {
      if (isKeyProblem(err)) return { error: describeAiError(err) };
      note = ` Saved, but couldn't check it just now: ${describeAiError(err)}`;
    }
  }
  await saveSettings(user.id, { ai: next });
  refresh();
  return { ok: (aiReady(next) ? "AI is on. Computers pick it up within a minute." : "Saved. Add a key to turn AI on.") + note };
}

function aiReady(ai: Settings["ai"]) {
  return ai.provider === "ollama" || !!ai.apiKey || (ai.provider === "gemini" && !!process.env.GEMINI_API_KEY) || (ai.provider === "claude" && !!process.env.ANTHROPIC_API_KEY);
}

export async function saveFun(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!can(user, "fun")) return { error: "Your Studdy admin has turned this off for your account." };
  await saveSettings(user.id, { fun: { sounds: on(fd, "sounds"), chatty: on(fd, "chatty"), nudgeMin: Math.round(n(fd, "nudgeMin", 10, 180, 30)) } });
  refresh();
  return { ok: "Saved. Studdy picks it up within a minute." };
}

// ── Admin ───────────────────────────────────────────────────────────────────

export async function setParentDisabled(fd: FormData) {
  const admin = await requireAdmin();
  const id = s(fd, "id");
  if (id === admin.id) return;
  await q("UPDATE users SET disabled = $2 WHERE id = $1", [id, s(fd, "disabled") === "true"]);
  refresh();
}

/** A dedicated admin login: no students, no parent dashboard, only the Admin page. */
export async function createAdminAccount(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = s(fd, "name");
  const email = s(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!name) return { error: "Give the admin a name." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "That email doesn't look right." };
  if (password.length < 10) return { error: "Use at least 10 characters for an admin password." };
  if (await q1("SELECT 1 FROM users WHERE email = $1", [email])) return { error: "That email already has an account." };
  await q("INSERT INTO users (id, email, name, password_hash, is_admin, admin_only) VALUES ($1,$2,$3,$4,true,true)", [
    crypto.randomUUID(),
    email,
    name.slice(0, 60),
    await hashPassword(password),
  ]);
  refresh();
  return { ok: `Admin account created for ${email}. Sign in with it at /login.` };
}

const AI_CATS = new Set(["study", "productive", "distraction", "neutral"]);

/** Parent keeps or changes what the AI decided; past time for that window follows the decision. */
export async function reviewVerdict(fd: FormData) {
  const user = await requireUser();
  if (!can(user, "sources")) return;
  const key = s(fd, "key");
  const choice = s(fd, "category");
  if (choice === "keep") {
    await q("UPDATE ai_verdicts SET status = 'confirmed', updated_at = now() WHERE owner_id = $1 AND key = $2", [user.id, key]);
  } else if (AI_CATS.has(choice)) {
    const v = await q1<{ label: string }>(
      "UPDATE ai_verdicts SET status = 'overridden', category = $3, updated_at = now() WHERE owner_id = $1 AND key = $2 RETURNING label",
      [user.id, key, choice],
    );
    if (v)
      await q(
        `UPDATE segments SET state = $3, label = $4, updated_at = now()
         WHERE ai_key = $2 AND state IN ('study','productive','distraction','neutral')
           AND student_id IN (SELECT id FROM students WHERE owner_id = $1)`,
        [user.id, key, choice, v.label],
      );
  }
  await bumpConfig(user.id);
  refresh();
}

export async function ruleFromVerdict(fd: FormData) {
  const user = await requireUser();
  if (!can(user, "sources")) return;
  const v = await q1<{ key: string; category: string; label: string; tag: string | null; app: string | null; domain: string | null }>(
    "SELECT key, category, label, tag, app, domain FROM ai_verdicts WHERE owner_id = $1 AND key = $2",
    [user.id, s(fd, "key")],
  );
  if (!v) return;
  const target = ruleTargetFor(v);
  if (!target) return;
  const name = target.type === "app" ? target.pattern : v.label.split(":")[0].trim() || target.pattern;
  await q(
    "INSERT INTO rules (id, owner_id, name, category, tag, match_type, pattern, priority) VALUES ($1,$2,$3,$4,$5,$6,$7,0)",
    [crypto.randomUUID(), user.id, name.slice(0, 60), v.category, v.tag, target.type, target.pattern],
  );
  await q("UPDATE ai_verdicts SET status = 'confirmed', updated_at = now() WHERE owner_id = $1 AND key = $2", [user.id, v.key]);
  await bumpConfig(user.id);
  refresh();
}

export async function writeSummary(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const st = await getStudent(user.id, s(fd, "studentId"));
  if (!st) return { error: "Student not found." };
  const ai = await aiFor(user.id);
  if (!ai) return { error: "Add an Anthropic API key in Settings first." };
  const offset = Math.round(n(fd, "day", 0, 6, 0));
  const date = new Date(dayStart(new Date(), st.timezone, -offset).getTime() + 12 * 3600_000);
  try {
    const text = await summarizeDay(ai, await dayFacts(st, date));
    if (!text) return { error: "Claude didn't write a note this time. Try again." };
    await q(
      `INSERT INTO ai_summaries (student_id, day, text, model) VALUES ($1,$2,$3,$4)
       ON CONFLICT (student_id, day) DO UPDATE SET text = EXCLUDED.text, model = EXCLUDED.model, created_at = now()`,
      [st.id, dayKey(date, st.timezone), text, ai.model],
    );
  } catch (err) {
    return { error: describeAiError(err) };
  }
  refresh();
  return { ok: "Note written." };
}

// ── Demo data ───────────────────────────────────────────────────────────────

export async function loadDemo() {
  const user = await requireUser();
  const { id, todayHasData } = await seedDemo(user.id);
  refresh();
  // Early in the morning the demo "today" is still empty, so open yesterday instead.
  redirect(`/dashboard/students/${id}${todayHasData ? "" : "?day=1"}`);
}

export async function removeDemo() {
  const user = await requireUser();
  await clearDemo(user.id);
  refresh();
}

/** A parent pauses or resumes a child's tracking. minutes > 0 pauses for that long, -1 until resumed, 0 resumes. */
export async function pauseStudent(fd: FormData) {
  const user = await requireUser();
  if (!can(user, "sessions")) return;
  const id = s(fd, "id");
  const st = user.admin_only
    ? await q1<{ id: string }>("SELECT id FROM students WHERE id = $1 AND NOT is_demo", [id])
    : await getStudent(user.id, id);
  if (!st) return;
  const minutes = Number(fd.get("minutes"));
  let until: string | null = null;
  if (minutes > 0) until = new Date(Date.now() + Math.min(minutes, 24 * 60) * 60_000).toISOString();
  if (minutes < 0) until = "9999-12-31T00:00:00Z";
  await q("UPDATE students SET paused_until = $2::timestamptz WHERE id = $1", [st.id, until]);
  refresh();
}

/** Admin switches one parent permission on or off. */
export async function setParentPermission(fd: FormData) {
  await requireAdmin();
  const key = s(fd, "key");
  if (!PERMISSIONS.some((p) => p.key === key)) return;
  await q("UPDATE users SET permissions = permissions || jsonb_build_object($2::text, $3::boolean) WHERE id = $1 AND NOT admin_only", [
    s(fd, "id"),
    key as PermissionKey,
    s(fd, "allowed") === "true",
  ]);
  refresh();
}

/** Public form on /business: a company asks for a demo. Stored for the admin to follow up. */
export async function requestDemo(_: FormState, fd: FormData): Promise<FormState> {
  const name = s(fd, "name").slice(0, 80);
  const company = s(fd, "company").slice(0, 120);
  const email = s(fd, "email").toLowerCase().slice(0, 160);
  const teamSize = s(fd, "teamSize").slice(0, 20);
  const message = s(fd, "message").slice(0, 1000);
  if (!name || !company) return { error: "Add your name and company." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Add a work email so we can reply." };
  const recent = await q1<{ n: number }>("SELECT count(*)::int AS n FROM business_requests WHERE created_at > now() - interval '1 hour'");
  if ((recent?.n ?? 0) >= 30) return { error: "Too many requests just now. Please try again in an hour." };
  await q("INSERT INTO business_requests (id, name, company, email, team_size, message) VALUES ($1,$2,$3,$4,$5,$6)", [
    crypto.randomUUID(),
    name,
    company,
    email,
    teamSize || null,
    message || null,
  ]);
  return { ok: "Thanks, we've received your request. The Studdy team will reply to your work email." };
}

export async function markDemoHandled(fd: FormData) {
  await requireAdmin();
  await q("UPDATE business_requests SET handled = $2 WHERE id = $1", [s(fd, "id"), on(fd, "handled")]);
  refresh();
}

/** Admin: where everyone's screenshots and recordings are stored. */
export async function setPlatformStorage(fd: FormData) {
  await requireAdmin();
  const v = s(fd, "storage") === "cloudinary" && cloudinaryEnvReady() ? "cloudinary" : "server";
  await setPlatform("storage", v);
  await q("UPDATE settings SET version = version + 1");
  refresh();
}

/** Admin: hide one file from its family or company, or show it again. */
export async function setMediaHidden(fd: FormData) {
  await requireAdmin();
  await q("UPDATE media SET hidden = $2 WHERE id = $1", [s(fd, "id"), s(fd, "hidden") === "true"]);
  refresh();
}

/** Company: hours of focused work that make a day present or partial. */
export async function saveWorkday(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const presentMin = Math.round(n(fd, "presentHours", 0.5, 14, 6) * 60);
  const partialMin = Math.round(n(fd, "partialHours", 0.25, 14, 1) * 60);
  if (partialMin > presentMin) return { error: "Partial needs fewer hours than present." };
  await saveSettings(user.id, { work: { presentMin, partialMin } });
  refresh();
  return { ok: "Saved." };
}

export async function studentLogout() {
  await endStudentSession();
  redirect("/me");
}
