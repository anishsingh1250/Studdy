import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { q1 } from "@/lib/db";
import { can, getUser } from "@/lib/auth";
import { neonObjectUrl, resolveLocalFile } from "@/lib/storage";
import { UUID } from "@/lib/agent";

const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".webm": "video/webm", ".mp4": "video/mp4" };

/** Serves locally stored media to the signed-in parent, with Range support so videos can seek. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getUser();
  if (!user) return new Response("Sign in to view media", { status: 401 });
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  // Admins see every file. Families and companies see their own, unless the admin hid it or turned media off for them.
  if (!user.admin_only && !can(user, "media")) return new Response("Not available", { status: 403 });
  const m = user.admin_only
    ? await q1<{ provider: string; url: string; public_id: string | null }>(`SELECT provider, url, public_id FROM media WHERE id = $1`, [id])
    : await q1<{ provider: string; url: string; public_id: string | null }>(
        `SELECT m.provider, m.url, m.public_id FROM media m JOIN students s ON s.id = m.student_id WHERE m.id = $1 AND s.owner_id = $2 AND NOT m.hidden`,
        [id, user.id],
      );
  if (!m) return new Response("Not found", { status: 404 });
  if (m.provider === "neon" && m.public_id) return Response.redirect(await neonObjectUrl(m.public_id), 302);
  if (m.provider !== "local") return Response.redirect(m.url, 302);
  if (!m.public_id) return new Response("Not found", { status: 404 });

  const abs = resolveLocalFile(m.public_id);
  const stat = await fs.promises.stat(abs).catch(() => null);
  if (!stat) return new Response("File is missing", { status: 404 });
  const type = MIME[path.extname(abs).toLowerCase()] ?? "application/octet-stream";
  const range = req.headers.get("range");
  const base = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" };

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    let start = match?.[1] ? Number(match[1]) : 0;
    let end = match?.[2] ? Number(match[2]) : stat.size - 1;
    if (match && !match[1] && match[2]) {
      start = Math.max(0, stat.size - Number(match[2]));
      end = stat.size - 1;
    }
    end = Math.min(end, stat.size - 1);
    if (start > end || start >= stat.size)
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
    const stream = Readable.toWeb(fs.createReadStream(abs, { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: { ...base, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": String(end - start + 1) },
    });
  }
  const stream = Readable.toWeb(fs.createReadStream(abs)) as ReadableStream;
  return new Response(stream, { headers: { ...base, "Content-Length": String(stat.size) } });
}
