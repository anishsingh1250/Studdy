import crypto from "node:crypto";
import { q } from "@/lib/db";
import { authDevice, date, num, str, unauthorized, uuidOrNull } from "@/lib/agent";
import { neonStorageReady, putNeonObject, saveLocalFile } from "@/lib/storage";

const KINDS = new Set(["screenshot", "recording", "timelapse"]);
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/webm": "webm", "video/mp4": "mp4" };

/** Local storage path: the agent posts the file here and the server keeps it in .data/uploads. */
export async function POST(req: Request) {
  const auth = await authDevice(req);
  if (!auth) return unauthorized();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof Blob) || file.size === 0) return Response.json({ error: "No file in upload" }, { status: 400 });
  let meta: Record<string, unknown> = {};
  try {
    meta = JSON.parse(String(form.get("meta") ?? "{}"));
  } catch {
    /* keep defaults */
  }
  const kind = String(meta.kind ?? "screenshot");
  if (!KINDS.has(kind)) return Response.json({ error: "Unknown media kind" }, { status: 400 });
  const mime = (file.type || "").split(";")[0];
  const ext = EXT[mime] ?? (kind === "screenshot" ? "jpg" : "webm");
  const id = uuidOrNull(meta.id) ?? crypto.randomUUID();
  // Hosted on Neon: keep the file in Neon Object Storage; locally without Neon: on disk.
  const neon = neonStorageReady();
  let rel: string;
  if (neon) {
    rel = `${auth.student.id}/${new Date().toISOString().slice(0, 10)}/${id}.${ext}`;
    await putNeonObject(rel, await file.arrayBuffer(), mime || (kind === "screenshot" ? "image/jpeg" : "video/webm"));
  } else rel = await saveLocalFile(auth.student.id, id, ext, await file.arrayBuffer());
  await q(
    `INSERT INTO media (id, student_id, device_id, session_id, kind, provider, url, public_id, bytes, duration_sec, captured_at, state, label)
     VALUES ($1,$2,$3,$4,$5,'${neon ? "neon" : "local"}',$6,$7,$8,$9,$10,$11,$12) ON CONFLICT (id) DO NOTHING`,
    [
      id,
      auth.student.id,
      auth.device_id,
      uuidOrNull(meta.sessionId),
      kind,
      `/api/media/${id}`,
      rel,
      file.size,
      meta.durationSec == null ? null : num(meta.durationSec, 0, 86400),
      date(meta.capturedAt) ?? new Date(),
      str(meta.state, 20),
      str(meta.label, 120),
    ],
  );
  return Response.json({ ok: true, id, url: `/api/media/${id}` });
}
