import { q } from "@/lib/db";
import { authDevice, date, num, str, unauthorized, uuidOrNull } from "@/lib/agent";
import { cloudinaryThumb } from "@/lib/storage";

/** Registers a file the agent already uploaded to Cloudinary. */
export async function POST(req: Request) {
  const auth = await authDevice(req);
  if (!auth) return unauthorized();
  const m = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = uuidOrNull(m.id);
  const url = str(m.url, 600);
  const kind = String(m.kind);
  if (!id || !url || !url.startsWith("https://res.cloudinary.com/") || !["screenshot", "recording", "timelapse"].includes(kind))
    return Response.json({ error: "Invalid media record" }, { status: 400 });
  await q(
    `INSERT INTO media (id, student_id, device_id, session_id, kind, provider, url, thumb_url, public_id, bytes, duration_sec, captured_at, state, label)
     VALUES ($1,$2,$3,$4,$5,'cloudinary',$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT (id) DO NOTHING`,
    [
      id,
      auth.student.id,
      auth.device_id,
      uuidOrNull(m.sessionId),
      kind,
      url,
      cloudinaryThumb(url, kind),
      str(m.publicId, 300),
      Math.round(num(m.bytes, 0, 2e9)),
      m.durationSec == null ? null : num(m.durationSec, 0, 86400),
      date(m.capturedAt) ?? new Date(),
      str(m.state, 20),
      str(m.label, 120),
    ],
  );
  return Response.json({ ok: true, id });
}
