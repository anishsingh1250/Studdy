import crypto from "node:crypto";
import { q } from "@/lib/db";
import { authDevice, unauthorized } from "@/lib/agent";

/** "Resume now" on the computer: lifts a pause set from the dashboard. Resuming only turns recording back on, so no PIN. */
export async function POST(req: Request) {
  const auth = await authDevice(req);
  if (!auth) return unauthorized();
  await q("UPDATE students SET paused_until = NULL WHERE id = $1", [auth.student.id]);
  await q("INSERT INTO events (id, student_id, device_id, type, at, meta) VALUES ($1,$2,$3,'resumed',now(),$4::text::jsonb)", [
    crypto.randomUUID(),
    auth.student.id,
    auth.device_id,
    JSON.stringify({ from: "computer" }),
  ]);
  return Response.json({ ok: true });
}
