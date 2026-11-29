import { agentConfig } from "@/lib/data";
import { authDevice, unauthorized } from "@/lib/agent";
import { daySummary, progressFor } from "@/lib/stats";

export async function GET(req: Request) {
  const auth = await authDevice(req);
  if (!auth) return unauthorized();
  const [config, today, progress] = await Promise.all([
    agentConfig(auth.student),
    daySummary(auth.student),
    progressFor([auth.student]),
  ]);
  const p = progress.get(auth.student.id)!;
  return Response.json({
    ...config,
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
