import { q } from "./db";
import { getSettings, listStudents } from "./data";
import { dayKey, dayStart, weekdayShort } from "./time";

export type AttendanceStatus = "present" | "partial" | "absent" | "off";
export type AttendanceDay = { key: string; label: string; weekend: boolean };
export type AttendanceCell = { status: AttendanceStatus; workSec: number; roleSec: number; activeSec: number; firstAt: Date | null; lastAt: Date | null };
export type AttendanceRow = { id: string; name: string; team: string | null; role: string | null; cells: Map<string, AttendanceCell> };

/** Daily attendance from verified activity: first and last activity, focused work, and time in role tools. */
export async function attendance(ownerId: string, days = 14) {
  const people = (await listStudents(ownerId)).filter((s) => !s.is_demo);
  const { settings } = await getSettings(ownerId);
  const tz = people[0]?.timezone ?? "Asia/Kolkata";
  const now = new Date();
  const dayList: AttendanceDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = dayStart(now, tz, -i);
    const label = weekdayShort(d, tz);
    dayList.push({ key: dayKey(d, tz), label, weekend: label === "Sat" || label === "Sun" });
  }
  const rows = await q<{ student_id: string; day: string; first_at: Date | null; last_at: Date | null; work_sec: number; role_sec: number; active_sec: number }>(
    `SELECT g.student_id, to_char(g.started_at AT TIME ZONE s.timezone, 'YYYY-MM-DD') AS day,
       min(g.started_at) FILTER (WHERE g.state NOT IN ('idle','paused')) AS first_at,
       max(g.ended_at) FILTER (WHERE g.state NOT IN ('idle','paused')) AS last_at,
       COALESCE(sum(EXTRACT(EPOCH FROM (g.ended_at - g.started_at))) FILTER (WHERE g.state IN ('study','productive')), 0)::float8 AS work_sec,
       COALESCE(sum(EXTRACT(EPOCH FROM (g.ended_at - g.started_at))) FILTER (WHERE g.state = 'study'), 0)::float8 AS role_sec,
       COALESCE(sum(EXTRACT(EPOCH FROM (g.ended_at - g.started_at))) FILTER (WHERE g.state NOT IN ('idle','paused')), 0)::float8 AS active_sec
     FROM segments g JOIN students s ON s.id = g.student_id
     WHERE s.owner_id = $1 AND NOT s.is_demo AND g.started_at > now() - make_interval(days => $2::int)
     GROUP BY 1, 2`,
    [ownerId, days + 1],
  );
  const { presentMin, partialMin } = settings.work;
  const out: AttendanceRow[] = people.map((p) => ({ id: p.id, name: p.name, team: p.grade, role: p.study_goal, cells: new Map() }));
  const byId = new Map(out.map((r) => [r.id, r]));
  for (const r of rows) {
    const row = byId.get(r.student_id);
    if (!row) continue;
    const status: AttendanceStatus = r.work_sec >= presentMin * 60 ? "present" : r.work_sec >= partialMin * 60 ? "partial" : "absent";
    row.cells.set(r.day, { status, workSec: r.work_sec, roleSec: r.role_sec, activeSec: r.active_sec, firstAt: r.first_at, lastAt: r.last_at });
  }
  for (const row of out)
    for (const d of dayList)
      if (!row.cells.has(d.key)) row.cells.set(d.key, { status: d.weekend ? "off" : "absent", workSec: 0, roleSec: 0, activeSec: 0, firstAt: null, lastAt: null });
  return { days: dayList, rows: out, presentMin, partialMin, tz };
}
