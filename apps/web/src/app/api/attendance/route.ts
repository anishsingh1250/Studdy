import { getUser } from "@/lib/auth";
import { attendance } from "@/lib/attendance";
import { fmtClock } from "@/lib/time";

const csv = (v: unknown) => {
  const t = v == null ? "" : String(v);
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** Attendance as a spreadsheet: one row per person per day. */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  const days = Math.min(92, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 30));
  const a = await attendance(user.id, days);
  const lines = [["Date", "Name", "Team", "Status", "First activity", "Last activity", "Focused work (h)", "In role tools (h)", "Role share %"].join(",")];
  for (const d of a.days)
    for (const r of a.rows) {
      const c = r.cells.get(d.key)!;
      lines.push(
        [d.key, r.name, r.team, c.status, c.firstAt ? fmtClock(c.firstAt, a.tz) : "", c.lastAt ? fmtClock(c.lastAt, a.tz) : "", (c.workSec / 3600).toFixed(2), (c.roleSec / 3600).toFixed(2), c.activeSec ? Math.round((c.roleSec / c.activeSec) * 100) : ""]
          .map(csv)
          .join(","),
      );
    }
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="attendance-${days}d.csv"` },
  });
}
