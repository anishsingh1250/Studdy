import { q, q1 } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { authDevice, date, num, str, unauthorized, uuidOrNull } from "@/lib/agent";
import { daySummary, progressFor } from "@/lib/stats";
import { BADGES } from "@/lib/catalog";

const STATES = new Set(["study", "productive", "distraction", "neutral", "idle", "paused"]);
const EVENT_TYPES = new Set([
  "agent_started",
  "agent_quit",
  "unclean_shutdown",
  "paused",
  "resumed",
  "pin_failed",
  "permission_missing",
  "presence_missed",
  "pip_hidden",
]);

/** Run fn over items with at most n in flight. */
async function pool<T>(items: T[], n: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

type Body = {
  agentVersion?: string;
  status?: Record<string, unknown>;
  segments?: Record<string, unknown>[];
  sessions?: Record<string, unknown>[];
  awards?: Record<string, unknown>[];
  events?: Record<string, unknown>[];
};

/**
 * The agent sends everything that changed since its last sync. Every record carries a client UUID,
 * so retries are idempotent and the agent can correct recent records (e.g. re-label study → idle).
 */
export async function POST(req: Request) {
  const auth = await authDevice(req);
  if (!auth) return unauthorized();
  const { device_id: deviceId, student } = auth;
  const body = (await req.json().catch(() => ({}))) as Body;
  const now = Date.now();
  const accepted = { segments: 0, sessions: 0, awards: 0, events: 0 };
  // A parent can pause a child's tracking. While paused, nothing is saved; the device still checks in.
  const pausedRow = await q1<{ paused: boolean; until: Date | null }>(
    "SELECT (paused_until IS NOT NULL AND paused_until > now()) AS paused, paused_until AS until FROM students WHERE id = $1",
    [student.id],
  );
  const paused = pausedRow?.paused === true;
  const pausedUntil = paused && pausedRow?.until ? new Date(pausedRow.until).getTime() : null;

  // Saved several at a time: a big backlog (after a day offline) used to take longer than the app waits.
  await pool(paused ? [] : (body.segments ?? []).slice(0, 2000), 8, async (s) => {
    const id = uuidOrNull(s.id);
    const a = date(s.startedAt);
    const b = date(s.endedAt);
    const state = String(s.state);
    if (!id || !a || !b || !STATES.has(state) || b < a || a.getTime() > now + 120_000) return;
    await q(
      `INSERT INTO segments (id, student_id, device_id, session_id, started_at, ended_at, state, rule_id, label, tag, app, title, url, domain, active_sec, ai_key, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16, now())
       ON CONFLICT (id) DO UPDATE SET session_id = EXCLUDED.session_id, started_at = EXCLUDED.started_at, ended_at = EXCLUDED.ended_at,
         state = EXCLUDED.state, rule_id = EXCLUDED.rule_id, label = EXCLUDED.label, tag = EXCLUDED.tag, app = EXCLUDED.app,
         title = EXCLUDED.title, url = EXCLUDED.url, domain = EXCLUDED.domain, active_sec = EXCLUDED.active_sec,
         ai_key = EXCLUDED.ai_key, updated_at = now()
       WHERE segments.device_id = EXCLUDED.device_id`,
      [
        id,
        student.id,
        deviceId,
        uuidOrNull(s.sessionId),
        a,
        b,
        state,
        uuidOrNull(s.ruleId),
        str(s.label, 120),
        str(s.tag, 30),
        str(s.app, 120),
        str(s.title, 300),
        str(s.url, 600),
        str(s.domain, 200),
        Math.round(num(s.activeSec, 0, 86400)),
        str(s.aiKey, 300),
      ],
    );
    accepted.segments++;
  });

  for (const s of paused ? [] : (body.sessions ?? []).slice(0, 200)) {
    const id = uuidOrNull(s.id);
    const a = date(s.startedAt);
    const b = date(s.endedAt);
    if (!id || !a || !b || b < a) continue;
    await q(
      `INSERT INTO sessions (id, student_id, device_id, started_at, ended_at, focus_sec, distraction_sec, idle_sec, other_sec, top_label, is_open, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now())
       ON CONFLICT (id) DO UPDATE SET started_at = EXCLUDED.started_at, ended_at = EXCLUDED.ended_at, focus_sec = EXCLUDED.focus_sec,
         distraction_sec = EXCLUDED.distraction_sec, idle_sec = EXCLUDED.idle_sec, other_sec = EXCLUDED.other_sec,
         top_label = EXCLUDED.top_label, is_open = EXCLUDED.is_open, updated_at = now()
       WHERE sessions.device_id = EXCLUDED.device_id`,
      [
        id,
        student.id,
        deviceId,
        a,
        b,
        Math.round(num(s.focusSec, 0, 86400)),
        Math.round(num(s.distractionSec, 0, 86400)),
        Math.round(num(s.idleSec, 0, 86400)),
        Math.round(num(s.otherSec, 0, 86400)),
        str(s.topLabel, 120),
        s.isOpen === true,
      ],
    );
    accepted.sessions++;
  }

  for (const a of paused ? [] : (body.awards ?? []).slice(0, 100)) {
    const id = uuidOrNull(a.id);
    const at = date(a.awardedAt);
    if (!id || !at || !(String(a.badge) in BADGES)) continue;
    await q(
      `INSERT INTO awards (id, student_id, session_id, badge, awarded_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING`,
      [id, student.id, uuidOrNull(a.sessionId), String(a.badge), at],
    );
    accepted.awards++;
  }

  for (const e of paused ? [] : (body.events ?? []).slice(0, 200)) {
    const id = uuidOrNull(e.id);
    const at = date(e.at);
    if (!id || !at || !EVENT_TYPES.has(String(e.type))) continue;
    await q(
      `INSERT INTO events (id, student_id, device_id, type, at, meta) VALUES ($1,$2,$3,$4,$5,$6::text::jsonb) ON CONFLICT (id) DO NOTHING`,
      [id, student.id, deviceId, String(e.type), at, JSON.stringify(e.meta ?? null)],
    );
    accepted.events++;
  }

  const st = body.status ?? {};
  const live = {
    state: str(st.state, 20) ?? "neutral",
    label: str(st.label, 120),
    app: str(st.app, 120),
    title: str(st.title, 200),
    sessionFocusSec: Math.round(num(st.sessionFocusSec, 0, 86400)),
    todayFocusSec: Math.round(num(st.todayFocusSec, 0, 86400)),
    recording: st.recording === true,
    paused: st.paused === true,
    permissions: typeof st.permissions === "object" ? st.permissions : undefined,
    at: new Date().toISOString(),
  };
  await q("UPDATE devices SET last_seen_at = now(), live = $2::text::jsonb, agent_version = COALESCE($3, agent_version) WHERE id = $1", [
    deviceId,
    JSON.stringify(live),
    str(body.agentVersion, 20),
  ]);

  const [{ version }, today, progress] = await Promise.all([
    getSettings(student.owner_id),
    daySummary(student),
    progressFor([student]),
  ]);
  const p = progress.get(student.id)!;
  return Response.json({
    ok: true,
    accepted,
    paused,
    pausedUntil,
    configVersion: version,
    stats: {
      todayFocusSec: today.focus,
      todayTotals: today.totals,
      xp: p.xp,
      level: p.level.level,
      levelName: p.level.name,
      streakDays: p.streak,
      badges: p.badges,
    },
  });
}
