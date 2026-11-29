import { q } from "./db";
import { BADGES, levelFor, STATE_ORDER, type BadgeKey, type State, type Totals } from "./catalog";
import { dayKey, dayStart, weekdayShort } from "./time";
import { getSettings, type Student } from "./data";

export type SegRow = {
  id: string;
  started_at: Date;
  ended_at: Date;
  state: State;
  label: string | null;
  tag: string | null;
  app: string | null;
  title: string | null;
  domain: string | null;
  url: string | null;
  active_sec: number;
  session_id: string | null;
  ai_key: string | null;
};

const emptyTotals = (): Totals => ({ study: 0, productive: 0, distraction: 0, neutral: 0, idle: 0, paused: 0 });

export async function segmentsBetween(studentId: string, from: Date, to: Date) {
  return q<SegRow>(
    `SELECT id, started_at, ended_at, state, label, tag, app, title, domain, url, active_sec, session_id, ai_key
     FROM segments WHERE student_id = $1 AND ended_at > $2 AND started_at < $3 ORDER BY started_at`,
    [studentId, from, to],
  );
}

function clipSec(s: SegRow, from: Date, to: Date) {
  const a = Math.max(new Date(s.started_at).getTime(), from.getTime());
  const b = Math.min(new Date(s.ended_at).getTime(), to.getTime());
  return Math.max(0, (b - a) / 1000);
}

export type SourceRow = { label: string; state: State; tag: string | null; seconds: number; activePct: number | null; ai: boolean };

export function summarize(segs: SegRow[], from: Date, to: Date, countProductive: boolean) {
  const totals = emptyTotals();
  let scrolling = 0;
  let studyActive = 0;
  const sources = new Map<string, SourceRow & { active: number }>();
  for (const s of segs) {
    const sec = clipSec(s, from, to);
    if (sec <= 0) continue;
    const full = Math.max(1, (new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 1000);
    const active = (s.active_sec ?? 0) * (sec / full);
    totals[s.state] = (totals[s.state] ?? 0) + sec;
    if (s.state === "distraction" && s.tag === "social") scrolling += sec;
    if (s.state === "study") studyActive += active;
    if (s.state === "idle" || s.state === "paused") continue;
    const label = s.label || s.app || "Unknown";
    const key = `${s.state}:${label}`;
    const cur = sources.get(key) ?? { label, state: s.state, tag: s.tag, seconds: 0, active: 0, activePct: null, ai: false };
    cur.seconds += sec;
    if (s.ai_key) cur.ai = true;
    cur.active += active;
    sources.set(key, cur);
  }
  const bySource = [...sources.values()]
    .map((r) => ({ ...r, activePct: r.seconds > 0 ? Math.min(1, r.active / r.seconds) : null }))
    .sort((a, b) => b.seconds - a.seconds);
  const focus = totals.study + (countProductive ? totals.productive : 0);
  const tracked = STATE_ORDER.reduce((acc, k) => acc + totals[k], 0);
  return {
    totals,
    focus,
    scrolling,
    tracked,
    studyActivePct: totals.study > 0 ? Math.min(1, studyActive / totals.study) : null,
    bySource,
  };
}

export type Block = { start: number; end: number; state: State; label: string | null; title: string | null };

/** Highlighter strokes for the day ruler: seconds from day start, adjacent runs merged. */
export function timelineBlocks(segs: SegRow[], from: Date, to: Date): Block[] {
  const blocks: Block[] = [];
  for (const s of segs) {
    const a = Math.max(new Date(s.started_at).getTime(), from.getTime());
    const b = Math.min(new Date(s.ended_at).getTime(), to.getTime());
    if (b <= a) continue;
    const start = (a - from.getTime()) / 1000;
    const end = (b - from.getTime()) / 1000;
    const last = blocks[blocks.length - 1];
    if (last && last.state === s.state && last.label === s.label && start - last.end <= 5) {
      last.end = end;
    } else {
      blocks.push({ start, end, state: s.state, label: s.label ?? s.app, title: s.title });
    }
  }
  return blocks;
}

export async function daySummary(student: Student, date = new Date()) {
  const { settings } = await getSettings(student.owner_id);
  const from = dayStart(date, student.timezone);
  const to = dayStart(date, student.timezone, 1);
  const segs = await segmentsBetween(student.id, from, to);
  return {
    from,
    to,
    ...summarize(segs, from, to, settings.countProductiveAsFocus),
    blocks: timelineBlocks(segs, from, to),
    countProductive: settings.countProductiveAsFocus,
  };
}

export async function weekSeries(student: Student, days = 7) {
  const { settings } = await getSettings(student.owner_id);
  const now = new Date();
  const from = dayStart(now, student.timezone, -(days - 1));
  const to = dayStart(now, student.timezone, 1);
  const segs = await segmentsBetween(student.id, from, to);
  const out: { key: string; label: string; totals: Totals; focus: number; isToday: boolean }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const a = dayStart(now, student.timezone, -i);
    const b = dayStart(now, student.timezone, -i + 1);
    const { totals, focus } = summarize(segs, a, b, settings.countProductiveAsFocus);
    out.push({ key: dayKey(a, student.timezone), label: weekdayShort(a, student.timezone), totals, focus, isToday: i === 0 });
  }
  return out;
}

export async function dailyFocusMap(studentIds: string[], countProductiveByStudent: Map<string, boolean>) {
  if (studentIds.length === 0) return new Map<string, Map<string, number>>();
  const rows = await q<{ student_id: string; d: string; state: string; secs: number }>(
    `SELECT g.student_id, to_char(g.started_at AT TIME ZONE s.timezone, 'YYYY-MM-DD') AS d, g.state,
            SUM(EXTRACT(EPOCH FROM (g.ended_at - g.started_at)))::float8 AS secs
     FROM segments g JOIN students s ON s.id = g.student_id
     WHERE g.state IN ('study','productive') AND g.started_at > now() - interval '120 days' AND g.student_id = ANY($1::uuid[])
     GROUP BY 1, 2, 3`,
    [studentIds],
  );
  const map = new Map<string, Map<string, number>>();
  for (const r of rows) {
    if (r.state === "productive" && !countProductiveByStudent.get(r.student_id)) continue;
    const m = map.get(r.student_id) ?? new Map<string, number>();
    m.set(r.d, (m.get(r.d) ?? 0) + r.secs);
    map.set(r.student_id, m);
  }
  return map;
}

/** Consecutive days (ending today, or yesterday if today isn't done yet) with ≥ 30 min of focus. */
export function streakFrom(days: Map<string, number> | undefined, tz: string, minSec = 1800) {
  if (!days) return 0;
  const now = new Date();
  let streak = 0;
  for (let i = 0; i < 120; i++) {
    const key = dayKey(dayStart(now, tz, -i), tz);
    const ok = (days.get(key) ?? 0) >= minSec;
    if (ok) streak++;
    else if (i === 0) continue;
    else break;
  }
  return streak;
}

export async function badgeCounts(studentIds: string[]) {
  const map = new Map<string, Partial<Record<BadgeKey, number>>>();
  if (studentIds.length === 0) return map;
  const rows = await q<{ student_id: string; badge: BadgeKey; n: number }>(
    "SELECT student_id, badge, count(*)::int AS n FROM awards WHERE student_id = ANY($1::uuid[]) GROUP BY 1, 2",
    [studentIds],
  );
  for (const r of rows) {
    const m = map.get(r.student_id) ?? {};
    m[r.badge] = r.n;
    map.set(r.student_id, m);
  }
  return map;
}

export async function progressFor(students: Student[]) {
  const ids = students.map((s) => s.id);
  const cp = new Map<string, boolean>();
  for (const s of students) cp.set(s.id, (await getSettings(s.owner_id)).settings.countProductiveAsFocus);
  const [allTime, badges, daily] = await Promise.all([
    ids.length
      ? q<{ student_id: string; state: string; secs: number }>(
          `SELECT student_id, state, SUM(EXTRACT(EPOCH FROM (ended_at - started_at)))::float8 AS secs
           FROM segments WHERE state IN ('study','productive') AND student_id = ANY($1::uuid[]) GROUP BY 1, 2`,
          [ids],
        )
      : Promise.resolve([]),
    badgeCounts(ids),
    dailyFocusMap(ids, cp),
  ]);
  const out = new Map<
    string,
    { focusAllTime: number; xp: number; level: ReturnType<typeof levelFor>; badges: Partial<Record<BadgeKey, number>>; badgeTotal: number; streak: number }
  >();
  for (const s of students) {
    const focusAllTime = allTime
      .filter((r) => r.student_id === s.id && (r.state === "study" || cp.get(s.id)))
      .reduce((a, r) => a + r.secs, 0);
    const b = badges.get(s.id) ?? {};
    const badgeXp = Object.entries(b).reduce((a, [k, n]) => a + (BADGES[k as BadgeKey]?.xp ?? 0) * (n ?? 0), 0);
    const xp = Math.floor(focusAllTime / 60) + badgeXp;
    out.set(s.id, {
      focusAllTime,
      xp,
      level: levelFor(xp),
      badges: b,
      badgeTotal: Object.values(b).reduce((a, n) => a + (n ?? 0), 0),
      streak: streakFrom(daily.get(s.id), s.timezone),
    });
  }
  return out;
}

export type LeaderRow = {
  id: string;
  name: string;
  avatar: string;
  grade: string | null;
  is_demo: boolean;
  focus: number;
  wasted: number;
  xp: number;
  levelName: string;
  level: number;
  streak: number;
  badgeTotal: number;
  topBadges: BadgeKey[];
};

export async function leaderboard(windowDays = 7): Promise<LeaderRow[]> {
  const to = new Date();
  const from = new Date(to.getTime() - windowDays * 86400_000);
  const students = await q<Student & { study: number; productive: number; wasted: number }>(
    `SELECT s.*,
       COALESCE(SUM(CASE WHEN g.state = 'study' THEN EXTRACT(EPOCH FROM (LEAST(g.ended_at, $2) - GREATEST(g.started_at, $1))) END), 0)::float8 AS study,
       COALESCE(SUM(CASE WHEN g.state = 'productive' THEN EXTRACT(EPOCH FROM (LEAST(g.ended_at, $2) - GREATEST(g.started_at, $1))) END), 0)::float8 AS productive,
       COALESCE(SUM(CASE WHEN g.state = 'distraction' THEN EXTRACT(EPOCH FROM (LEAST(g.ended_at, $2) - GREATEST(g.started_at, $1))) END), 0)::float8 AS wasted
     FROM students s
     LEFT JOIN segments g ON g.student_id = s.id AND g.ended_at > $1 AND g.started_at < $2
     WHERE s.leaderboard
     GROUP BY s.id`,
    [from, to],
  );
  const progress = await progressFor(students);
  const rows: LeaderRow[] = [];
  for (const s of students) {
    const p = progress.get(s.id)!;
    const cp = (await getSettings(s.owner_id)).settings.countProductiveAsFocus;
    const order: BadgeKey[] = ["monk_mode", "deep_diver", "hour_power", "locked_in", "clean_sheet", "goal_crusher", "early_bird"];
    rows.push({
      id: s.id,
      name: s.name,
      avatar: s.avatar,
      grade: s.grade,
      is_demo: s.is_demo,
      focus: s.study + (cp ? s.productive : 0),
      wasted: s.wasted,
      xp: p.xp,
      level: p.level.level,
      levelName: p.level.name,
      streak: p.streak,
      badgeTotal: p.badgeTotal,
      topBadges: order.filter((k) => (p.badges[k] ?? 0) > 0).slice(0, 3),
    });
  }
  return rows.sort((a, b) => b.focus - a.focus || b.xp - a.xp);
}

export async function todayFocusSec(student: Student) {
  const d = await daySummary(student);
  return d.focus;
}
