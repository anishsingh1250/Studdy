import { q } from "./db";
import { BADGES, courseLabel, STATES, type BadgeKey, type State } from "./catalog";
import { daySummary, progressFor } from "./stats";
import { fmtClock, fmtDate, fmtDuration } from "./time";
import type { Student } from "./data";

/** Plain-text facts handed to Claude, so every number it mentions comes from Studdy. */

const d = (s: number) => fmtDuration(s, { compact: true, seconds: false });

export type AgentSnapshot = {
  state?: string;
  label?: string | null;
  sessionFocusSec?: number;
  nextBadge?: { name: string; inSec: number } | null;
};

export async function chatFacts(student: Student, snap: AgentSnapshot = {}) {
  const [day, progress] = await Promise.all([daySummary(student), progressFor([student])]);
  const p = progress.get(student.id)!;
  const goal = student.daily_goal_min * 60;
  const study = day.bySource.filter((r) => r.state === "study").slice(0, 4);
  const waste = day.bySource.filter((r) => r.state === "distraction").slice(0, 4);
  const stateLabel = snap.state && snap.state in STATES ? STATES[snap.state as State].label : "unknown";
  return [
    `Name: ${student.name}. Studies: ${courseLabel(student.course)}${student.grade ? ` (${student.grade})` : ""}. Local time: ${fmtClock(new Date(), student.timezone)}.`,
    student.study_goal ? `Their goal, in their own words: ${student.study_goal}` : "No goal written yet.",
    `Daily goal: ${d(goal)}. Studied today: ${d(day.focus)}, which is ${goal ? Math.round((day.focus / goal) * 100) : 0}% of the goal.`,
    `Rest of today: productive ${d(day.totals.productive)}, wasted ${d(day.totals.distraction)} (scrolling feeds ${d(day.scrolling)}), other apps ${d(day.totals.neutral)}, idle ${d(day.totals.idle)}.`,
    study.length ? `Study by source today: ${study.map((r) => `${r.label} ${d(r.seconds)}`).join(", ")}.` : "No study yet today.",
    waste.length ? `Distractions today: ${waste.map((r) => `${r.label} ${d(r.seconds)}`).join(", ")}.` : "No distractions today.",
    snap.state === "study" && snap.sessionFocusSec
      ? `Right now: studying ${snap.label ?? ""}, ${d(snap.sessionFocusSec)} into this session.${snap.nextBadge ? ` Next badge: ${snap.nextBadge.name} in ${d(snap.nextBadge.inSec)}.` : ""}`
      : `Right now: ${stateLabel}${snap.label ? ` (${snap.label})` : ""}.`,
    `Study streak: ${p.streak} day${p.streak === 1 ? "" : "s"}. Level ${p.level.level} ${p.level.name}, ${p.xp} XP${p.level.nextName ? `, ${p.level.nextAt! - p.xp} XP to ${p.level.nextName}` : ""}.`,
  ].join("\n");
}

export async function dayFacts(student: Student, date: Date) {
  const tz = student.timezone;
  const day = await daySummary(student, date);
  const [sessions, awards, events] = await Promise.all([
    q<{ started_at: Date; ended_at: Date; focus_sec: number; distraction_sec: number; idle_sec: number; top_label: string | null }>(
      "SELECT started_at, ended_at, focus_sec, distraction_sec, idle_sec, top_label FROM sessions WHERE student_id = $1 AND started_at >= $2 AND started_at < $3 ORDER BY started_at",
      [student.id, day.from, day.to],
    ),
    q<{ badge: BadgeKey; awarded_at: Date }>("SELECT badge, awarded_at FROM awards WHERE student_id = $1 AND awarded_at >= $2 AND awarded_at < $3 ORDER BY awarded_at", [
      student.id,
      day.from,
      day.to,
    ]),
    q<{ type: string; at: Date }>("SELECT type, at FROM events WHERE student_id = $1 AND at >= $2 AND at < $3 ORDER BY at", [student.id, day.from, day.to]),
  ]);
  const goal = student.daily_goal_min * 60;
  const at = (sec: number) => fmtClock(new Date(day.from.getTime() + sec * 1000), tz);
  const stretches = day.blocks.filter((b) => b.state === "distraction" && b.end - b.start >= 60).slice(0, 10);
  const badgeCounts = new Map<string, number>();
  for (const a of awards) badgeCounts.set(BADGES[a.badge]?.name ?? a.badge, (badgeCounts.get(BADGES[a.badge]?.name ?? a.badge) ?? 0) + 1);
  const notes = events
    .filter((e) => ["unclean_shutdown", "presence_missed", "pin_failed", "paused", "agent_quit"].includes(e.type))
    .map((e) => `${e.type.replace(/_/g, " ")} at ${fmtClock(e.at, tz)}`);
  return [
    `Student: ${student.name}${student.grade ? ` (${student.grade})` : ""}. Day: ${fmtDate(day.from, tz, { weekday: "long" })}. Daily goal: ${d(goal)}.`,
    `Totals: study ${d(day.focus)} (${goal ? Math.round((day.focus / goal) * 100) : 0}% of goal), productive ${d(day.totals.productive)}, wasted ${d(day.totals.distraction)} (of which scrolling feeds ${d(day.scrolling)}), other apps ${d(day.totals.neutral)}, idle ${d(day.totals.idle)}.`,
    `Study by source: ${day.bySource.filter((r) => r.state === "study").map((r) => `${r.label} ${d(r.seconds)}`).join(", ") || "none"}.`,
    `Distractions by source: ${day.bySource.filter((r) => r.state === "distraction").map((r) => `${r.label} ${d(r.seconds)}`).join(", ") || "none"}.`,
    `Study sessions (${sessions.length}): ${
      sessions
        .slice(0, 12)
        .map((s) => `${fmtClock(s.started_at, tz)} to ${fmtClock(s.ended_at, tz)}, ${d(s.focus_sec)} focused${s.top_label ? ` on ${s.top_label}` : ""}${s.distraction_sec ? `, ${d(s.distraction_sec)} distracted` : ""}`)
        .join("; ") || "none"
    }.`,
    `Distraction stretches longer than a minute: ${stretches.map((b) => `${at(b.start)} ${b.label ?? "unknown"} ${d(b.end - b.start)}`).join("; ") || "none"}.`,
    `Badges earned: ${[...badgeCounts.entries()].map(([k, n]) => (n > 1 ? `${k} x${n}` : k)).join(", ") || "none"}.`,
    notes.length ? `Tracker notes: ${notes.join("; ")}.` : "Tracker notes: none.",
  ].join("\n");
}
