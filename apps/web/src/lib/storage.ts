import { platformStorage } from "./platform";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./db";
import { getSettings } from "./data";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Neon Object Storage: credentials, endpoint and region come from the standard AWS_* env vars
// that `neon deploy` pulls in. Path-style addressing is required.
export const NEON_BUCKET = process.env.STUDDY_BUCKET ?? "uploads";
export const neonStorageReady = () => !!(process.env.AWS_ENDPOINT_URL_S3 && process.env.AWS_ACCESS_KEY_ID);
let s3: S3Client | null = null;
const client = () => (s3 ??= new S3Client({ forcePathStyle: true }));

export async function putNeonObject(key: string, data: ArrayBuffer, contentType: string) {
  await client().send(new PutObjectCommand({ Bucket: NEON_BUCKET, Key: key, Body: Buffer.from(data), ContentType: contentType }));
}

export async function neonObjectUrl(key: string, expiresIn = 3600) {
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: NEON_BUCKET, Key: key }), { expiresIn });
}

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
  const env = cloudinaryFromEnv();
  if (settings.storage.provider === "cloudinary") {
    if (env) return env;
    const c = settings.storage.cloudinary;
    if (c?.cloudName && c.apiKey && c.apiSecret) return { ...c, folder: c.folder || "clocked" };
    return null;
  }
  // Otherwise follow the admin's choice for everyone.
  if (env && (await platformStorage()) === "cloudinary") return env;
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
