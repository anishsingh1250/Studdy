import crypto from "node:crypto";
import { q, q1 } from "@/lib/db";
import { newToken, sha256 } from "@/lib/auth";
import { agentConfig, type Student } from "@/lib/data";
import { str } from "@/lib/agent";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = String(body.code ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 6) return Response.json({ error: "Enter the 6-character code from the parent dashboard." }, { status: 400 });

  const pc = await q1<{ student_id: string; expires_at: Date; used_at: Date | null }>(
    "SELECT student_id, expires_at, used_at FROM pairing_codes WHERE code = $1",
    [code],
  );
  if (!pc) return Response.json({ error: "That code doesn't exist. Check it on the Devices page." }, { status: 404 });
  if (pc.used_at) return Response.json({ error: "That code was already used. Make a new one on the Devices page." }, { status: 410 });
  if (new Date(pc.expires_at).getTime() < Date.now())
    return Response.json({ error: "That code expired. Make a new one on the Devices page." }, { status: 410 });

  const token = newToken();
  const deviceId = crypto.randomUUID();
  await q(
    "INSERT INTO devices (id, student_id, name, platform, token_hash, agent_version) VALUES ($1,$2,$3,$4,$5,$6)",
    [deviceId, pc.student_id, str(body.deviceName, 80) ?? "Computer", str(body.platform, 40), sha256(token), str(body.agentVersion, 20)],
  );
  await q("UPDATE pairing_codes SET used_at = now() WHERE code = $1", [code]);
  const tz = str(body.timezone, 60);
  if (tz) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
      await q("UPDATE students SET timezone = $1 WHERE id = $2", [tz, pc.student_id]);
    } catch {
      /* ignore unknown zone */
    }
  }
  const student = (await q1<Student>("SELECT * FROM students WHERE id = $1", [pc.student_id]))!;
  await q("INSERT INTO events (id, student_id, device_id, type, at, meta) VALUES ($1,$2,$3,'paired',now(),$4::text::jsonb)", [
    crypto.randomUUID(),
    student.id,
    deviceId,
    JSON.stringify({ deviceName: str(body.deviceName, 80) }),
  ]);
  return Response.json({ deviceId, token, config: await agentConfig(student) });
}
