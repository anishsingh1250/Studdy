import { getUser } from "@/lib/auth";
import { getStudent, isLive, listDevices } from "@/lib/data";
import { daySummary } from "@/lib/stats";

/** Polled by the dashboard every few seconds for the live line and today's numbers. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getUser();
  if (!user) return Response.json({ error: "Sign in again" }, { status: 401 });
  const student = await getStudent(user.id, id);
  if (!student) return Response.json({ error: "Student not found" }, { status: 404 });
  const [devices, today] = await Promise.all([listDevices([student.id]), daySummary(student)]);
  const device = devices[0] ?? null;
  return Response.json({
    live: device && isLive(device) ? device.live : null,
    lastSeenAt: device?.last_seen_at ?? null,
    hasDevice: !!device,
    today: { totals: today.totals, focus: today.focus, scrolling: today.scrolling, blocks: today.blocks, from: today.from },
  });
}
