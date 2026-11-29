import crypto from "node:crypto";
import { authDevice, unauthorized, uuidOrNull } from "@/lib/agent";
import { cloudinaryFor, signCloudinary } from "@/lib/storage";

/**
 * Cloudinary path: the agent asks for a short-lived signature and uploads straight to Cloudinary,
 * so big recordings never pass through this server (keeps it deployable on Vercel's 4.5 MB body limit).
 */
export async function POST(req: Request) {
  const auth = await authDevice(req);
  if (!auth) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const creds = await cloudinaryFor(auth.student.owner_id);
  if (!creds) return Response.json({ provider: "local" });
  const publicId = uuidOrNull(body.id) ?? crypto.randomUUID();
  const folder = `${creds.folder}/${auth.student.id}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinary({ folder, public_id: publicId, timestamp }, creds.apiSecret);
  return Response.json({
    provider: "cloudinary",
    uploadUrl: `https://api.cloudinary.com/v1_1/${creds.cloudName}/${body.kind === "screenshot" ? "image" : "video"}/upload`,
    apiKey: creds.apiKey,
    timestamp,
    folder,
    publicId,
    signature,
  });
}
