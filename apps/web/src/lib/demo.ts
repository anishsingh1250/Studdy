import crypto from "node:crypto";
import { q } from "./db";
import { BADGES, type BadgeKey } from "./catalog";
import { dayStart, localHour } from "./time";

/**
 * Fills the dashboard with a believable week so the parent can explore Studdy before
 * the desktop agent has collected anything. Demo students are flagged and removable.
 */
const TZ = "Asia/Kolkata";

type Act = { state: string; label: string; tag: string | null; app: string; title: string; domain: string | null; url: string | null };

const STUDY: Act[] = [
  { state: "study", label: "Physics Wallah", tag: "video", app: "Google Chrome", title: "Rotational Motion | One Shot | Lakshya JEE", domain: "pw.live", url: "https://www.pw.live/study/batches" },
  { state: "study", label: "PDF notes", tag: "reading", app: "Preview", title: "Organic Chemistry Notes – Ch 12.pdf", domain: null, url: null },
  { state: "study", label: "TuteDude", tag: "video", app: "Google Chrome", title: "Python for Data Science – Lesson 14", domain: "tutedude.com", url: "https://tutedude.com/course" },
  { state: "study", label: "YouTube (study videos)", tag: "video", app: "Google Chrome", title: "Limits & Continuity full chapter | JEE Maths - YouTube", domain: "youtube.com", url: "https://www.youtube.com/watch?v=demo" },
  { state: "study", label: "Physics Wallah", tag: "video", app: "Google Chrome", title: "Electrostatics L3 | Arjuna NEET", domain: "pw.live", url: "https://www.pw.live/study/batches" },
];
const WASTE: Act[] = [
  { state: "distraction", label: "Instagram", tag: "social", app: "Google Chrome", title: "Instagram • Reels", domain: "instagram.com", url: "https://www.instagram.com/reels/" },
  { state: "distraction", label: "YouTube", tag: "video", app: "Google Chrome", title: "Minecraft but every block is random - YouTube", domain: "youtube.com", url: "https://www.youtube.com/watch?v=fun" },
  { state: "distraction", label: "WhatsApp", tag: "chat", app: "WhatsApp", title: "WhatsApp", domain: null, url: null },
  { state: "distraction", label: "X / Twitter", tag: "social", app: "Google Chrome", title: "Home / X", domain: "x.com", url: "https://x.com/home" },
];
const OTHER: Act[] = [
  { state: "neutral", label: "Finder", tag: null, app: "Finder", title: "Downloads", domain: null, url: null },
  { state: "productive", label: "Notion", tag: "notes", app: "Notion", title: "Formula sheet", domain: null, url: null },
  { state: "neutral", label: "Spotify", tag: null, app: "Spotify", title: "Lo-fi beats to study to", domain: null, url: null },
];

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Seg = Act & { id: string; start: number; end: number; active: number; session_id: string | null };

function genDay(r: () => number, day0: number, intensity: number, until: number): Seg[] {
  const segs: Seg[] = [];
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)];
  const blocks = [
    r() < 0.25 * intensity ? 6.5 : null,
    10 + r() * 0.8,
    15 + r(),
    18.5 + r() * 0.8,
    r() < 0.6 ? 21 + r() * 0.5 : null,
  ].filter((x): x is number => x !== null);
  const wasteP = Math.min(0.5, Math.max(0.12, 0.24 + 0.3 * (1.2 - intensity)));
  for (const startHour of blocks) {
    let t = day0 + startHour * 3600_000;
    const blockEnd = t + (40 + r() * 85 * intensity) * 60_000;
    let study = pick(STUDY);
    while (t < blockEnd && t < until) {
      const chunkMin = (10 + r() * 36) * Math.min(1.25, intensity + 0.15);
      const end = Math.min(t + chunkMin * 60_000, until);
      const sec = (end - t) / 1000;
      segs.push({ ...study, id: crypto.randomUUID(), start: t, end, active: sec * (study.tag === "video" ? 0.25 + r() * 0.3 : 0.55 + r() * 0.35), session_id: null });
      t = end;
      if (t >= until) break;
      const roll = r();
      let gap: Act;
      let gapMin: number;
      if (roll < 0.14) {
        gap = pick(WASTE);
        gapMin = 0.15 + r() * 0.3; // quick peek at the phone-brain — streak survives, Studdy grumbles
      } else if (roll < 0.36) {
        gap = pick(OTHER);
        gapMin = 0.3 + r() * 1.0; // short hop — session survives
      } else if (roll < 0.36 + wasteP) {
        gap = pick(WASTE);
        gapMin = 3 + r() * 16;
      } else if (roll < 0.88) {
        gap = { state: "idle", label: study.label, tag: study.tag, app: study.app, title: study.title, domain: study.domain, url: study.url };
        gapMin = 0.5 + r() * 7;
      } else {
        gap = pick(OTHER);
        gapMin = 2 + r() * 6;
      }
      const gEnd = Math.min(t + gapMin * 60_000, until);
      const gSec = (gEnd - t) / 1000;
      segs.push({ ...gap, id: crypto.randomUUID(), start: t, end: gEnd, active: gap.state === "idle" ? 0 : gSec * 0.6, session_id: null });
      t = gEnd;
      if (r() < 0.35) study = pick(STUDY);
    }
  }
  return segs.filter((s) => s.end > s.start);
}

type Session = { id: string; start: number; end: number; focus: number; distraction: number; idle: number; other: number; labels: Map<string, number> };

function buildSessions(segs: Seg[], goalSec: number, studentTz: string) {
  const GRACE = 90;
  const DGRACE = 30;
  const sessions: Session[] = [];
  const awards: { badge: BadgeKey; at: number; session_id: string }[] = [];
  let cur: Session | null = null;
  let lastStudyEnd = 0;
  let gap = { distraction: 0, idle: 0, other: 0 };
  let dayFocus = 0;
  let goalHit = false;
  const close = () => {
    if (!cur) return;
    cur.end = lastStudyEnd;
    if (cur.focus >= 45 * 60 && cur.distraction === 0) awards.push({ badge: "clean_sheet", at: cur.end, session_id: cur.id });
    sessions.push(cur);
    cur = null;
  };
  for (const s of segs) {
    const dur = (s.end - s.start) / 1000;
    if (s.state === "study") {
      if (cur && ((s.start - lastStudyEnd) / 1000 > GRACE || gap.distraction > DGRACE)) close();
      if (!cur) {
        cur = { id: crypto.randomUUID(), start: s.start, end: s.end, focus: 0, distraction: 0, idle: 0, other: 0, labels: new Map() };
        if (localHour(new Date(s.start), studentTz) < 7) awards.push({ badge: "early_bird", at: s.start + 20 * 60_000, session_id: cur.id });
      } else {
        cur.distraction += gap.distraction;
        cur.idle += gap.idle;
        cur.other += gap.other;
      }
      gap = { distraction: 0, idle: 0, other: 0 };
      const before = cur.focus;
      cur.focus += dur;
      cur.labels.set(s.label, (cur.labels.get(s.label) ?? 0) + dur);
      for (const key of ["locked_in", "hour_power", "deep_diver", "monk_mode"] as BadgeKey[]) {
        const t = (BADGES[key].minutes ?? 0) * 60;
        if (before < t && cur.focus >= t) awards.push({ badge: key, at: s.start + (t - before) * 1000, session_id: cur.id });
      }
      const dBefore = dayFocus;
      dayFocus += dur;
      if (!goalHit && dBefore < goalSec && dayFocus >= goalSec) {
        goalHit = true;
        awards.push({ badge: "goal_crusher", at: s.start + (goalSec - dBefore) * 1000, session_id: cur.id });
      }
      s.session_id = cur.id;
      lastStudyEnd = s.end;
    } else if (cur) {
      if (s.state === "distraction") gap.distraction += dur;
      else if (s.state === "idle") gap.idle += dur;
      else gap.other += dur;
      if ((s.end - lastStudyEnd) / 1000 > GRACE || gap.distraction > DGRACE) close();
      else s.session_id = cur.id;
    }
  }
  close();
  return { sessions, awards };
}

async function insertSegments(studentId: string, segs: Seg[]) {
  for (let i = 0; i < segs.length; i += 150) {
    const chunk = segs.slice(i, i + 150);
    const params: unknown[] = [];
    const values = chunk.map((s, j) => {
      const o = j * 14;
      params.push(s.id, studentId, s.session_id, new Date(s.start), new Date(s.end), s.state, s.label, s.tag, s.app, s.title, s.url, s.domain, Math.round(s.active), null);
      return `($${o + 1},$${o + 2},$${o + 3},$${o + 4},$${o + 5},$${o + 6},$${o + 7},$${o + 8},$${o + 9},$${o + 10},$${o + 11},$${o + 12},$${o + 13},$${o + 14})`;
    });
    await q(
      `INSERT INTO segments (id, student_id, session_id, started_at, ended_at, state, label, tag, app, title, url, domain, active_sec, device_id) VALUES ${values.join(",")}`,
      params,
    );
  }
}

const PEOPLE = [
  { name: "Aarav", avatar: "🦉", grade: "Class 11, JEE", intensity: 1.0, goal: 240 },
  { name: "Priya", avatar: "🦊", grade: "Class 12, NEET", intensity: 1.15, goal: 300 },
  { name: "Kabir", avatar: "🐯", grade: "Class 11, JEE", intensity: 0.8, goal: 240 },
  { name: "Ananya", avatar: "🐼", grade: "Class 10, CBSE", intensity: 0.9, goal: 180 },
  { name: "Rohan", avatar: "🐸", grade: "Class 12, JEE", intensity: 0.6, goal: 240 },
];

export async function seedDemo(ownerId: string): Promise<{ id: string; todayHasData: boolean }> {
  await q("DELETE FROM students WHERE owner_id = $1 AND is_demo", [ownerId]);
  const now = Date.now();
  let firstId = "";
  let todayHasData = false;
  for (const [pi, p] of PEOPLE.entries()) {
    const id = crypto.randomUUID();
    if (!firstId) firstId = id;
    await q(
      `INSERT INTO students (id, owner_id, name, avatar, grade, daily_goal_min, timezone, leaderboard, is_demo, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,true,true, now() - interval '8 days')`,
      [id, ownerId, p.name, p.avatar, p.grade, p.goal, TZ],
    );
    const r = rng(1000 + pi * 97 + Math.floor(now / 86400_000));
    const allSessions: Session[] = [];
    const allAwards: { badge: BadgeKey; at: number; session_id: string }[] = [];
    const allSegs: Seg[] = [];
    for (let d = 6; d >= 0; d--) {
      const day0 = dayStart(new Date(now), TZ, -d).getTime();
      const segs = genDay(r, day0, p.intensity * (0.8 + r() * 0.4), Math.min(now - 60_000, day0 + 86400_000));
      const { sessions, awards } = buildSessions(segs, p.goal * 60, TZ);
      if (pi === 0 && d === 0 && segs.some((s) => s.state === "study")) todayHasData = true;
      allSegs.push(...segs);
      allSessions.push(...sessions);
      allAwards.push(...awards.filter((a) => a.at <= now));
    }
    await insertSegments(id, allSegs);
    for (const s of allSessions) {
      const top = [...s.labels.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      await q(
        `INSERT INTO sessions (id, student_id, started_at, ended_at, focus_sec, distraction_sec, idle_sec, other_sec, top_label, is_open)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,false)`,
        [s.id, id, new Date(s.start), new Date(s.end), Math.round(s.focus), Math.round(s.distraction), Math.round(s.idle), Math.round(s.other), top],
      );
    }
    for (const a of allAwards) {
      await q("INSERT INTO awards (id, student_id, session_id, badge, awarded_at) VALUES ($1,$2,$3,$4,$5)", [
        crypto.randomUUID(),
        id,
        a.session_id,
        a.badge,
        new Date(a.at),
      ]);
    }
    if (pi === 0) {
      const y = dayStart(new Date(now), TZ, -1).getTime();
      await q(
        "INSERT INTO events (id, student_id, type, at, meta) VALUES ($1,$2,'unclean_shutdown',$3,$4::text::jsonb), ($5,$2,'paused',$6,$7::text::jsonb), ($8,$2,'presence_missed',$9,$10::text::jsonb)",
        [
          crypto.randomUUID(),
          id,
          new Date(y + 17.5 * 3600_000),
          JSON.stringify({ lastAliveAt: new Date(y + 16.2 * 3600_000).toISOString(), note: "Studdy was force-quit" }),
          crypto.randomUUID(),
          new Date(y + 13 * 3600_000),
          JSON.stringify({ minutes: 30, reason: "Lunch" }),
          crypto.randomUUID(),
          new Date(y + 20.1 * 3600_000),
          JSON.stringify({ label: "Physics Wallah" }),
        ],
      );
    }
  }
  return { id: firstId, todayHasData };
}

export async function clearDemo(ownerId: string) {
  await q("DELETE FROM students WHERE owner_id = $1 AND is_demo", [ownerId]);
}
