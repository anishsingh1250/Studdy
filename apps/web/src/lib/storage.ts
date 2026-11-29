import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./db";
import { getSettings } from "./data";

/**
 * Where screenshots, recordings and timelapses go.
 * - local: apps/web/.data/uploads (default — works offline, nothing to set up)
 * - cloudinary: the agent uploads straight to Cloudinary with a short-lived signature
 * - Google Drive / YouTube (unlisted): adapters planned; the provider switch is already in settings.
 */
export type CloudinaryCreds = { cloudName: string; apiKey: string; apiSecret: string; folder: string };

function cloudinaryFromEnv(): CloudinaryCreds | null {
  const url = process.env.CLOUDINARY_URL; // cloudinary://key:secret@cloud
  if (url) {
    const m = url.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);
    if (m) return { apiKey: m[1], apiSecret: m[2], cloudName: m[3], folder: process.env.CLOUDINARY_FOLDER ?? "clocked" };
  }
  const { CLOUDINARY_CLOUD_NAME: c, CLOUDINARY_API_KEY: k, CLOUDINARY_API_SECRET: s } = process.env;
  if (c && k && s) return { cloudName: c, apiKey: k, apiSecret: s, folder: process.env.CLOUDINARY_FOLDER ?? "clocked" };
  return null;
}

export async function cloudinaryFor(ownerId: string): Promise<CloudinaryCreds | null> {
  const { settings } = await getSettings(ownerId);
  if (settings.storage.provider !== "cloudinary") return null;
  const env = cloudinaryFromEnv();
  if (env) return env;
  const c = settings.storage.cloudinary;
  if (c?.cloudName && c.apiKey && c.apiSecret) return { ...c, folder: c.folder || "clocked" };
  return null;
}

export function cloudinaryEnvConfigured() {
  return cloudinaryFromEnv() !== null;
}

/** Cloudinary signature: sha1 of the sorted params + api secret. */
export function signCloudinary(params: Record<string, string | number>, apiSecret: string) {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return crypto.createHash("sha1").update(toSign + apiSecret).digest("hex");
}

export function cloudinaryThumb(url: string, kind: string) {
  if (!url.includes("/upload/")) return null;
  if (kind === "screenshot") return url.replace("/upload/", "/upload/w_640,q_auto,f_auto/");
  return url.replace("/upload/", "/upload/so_1,w_640,q_auto/").replace(/\.(webm|mp4|mov)$/i, ".jpg");
}

export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

export async function saveLocalFile(studentId: string, id: string, ext: string, data: ArrayBuffer) {
  const day = new Date().toISOString().slice(0, 10);
  // Runtime upload paths: keep the bundler from tracing the whole project for them.
  const rel = path.join(/*turbopackIgnore: true*/ studentId, day, `${id}.${ext}`);
  const abs = path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, rel);
  await fs.promises.mkdir(path.dirname(abs), { recursive: true });
  await fs.promises.writeFile(abs, Buffer.from(data));
  return rel;
}

export function resolveLocalFile(rel: string) {
  const abs = path.resolve(/*turbopackIgnore: true*/ UPLOAD_DIR, rel);
  if (!abs.startsWith(path.resolve(/*turbopackIgnore: true*/ UPLOAD_DIR) + path.sep)) throw new Error("Bad media path");
  return abs;
}
