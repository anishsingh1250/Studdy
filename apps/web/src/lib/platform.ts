import { q, q1 } from "./db";

/** Server-wide settings the admin controls (stored in platform_settings). */
export async function getPlatform<T>(key: string, fallback: T): Promise<T> {
  const row = await q1<{ value: T }>("SELECT value FROM platform_settings WHERE key = $1", [key]);
  return row ? row.value : fallback;
}

export async function setPlatform(key: string, value: unknown) {
  await q(
    `INSERT INTO platform_settings (key, value, updated_at) VALUES ($1, $2::text::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}

export const cloudinaryEnvReady = () =>
  !!(process.env.CLOUDINARY_URL || (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET));

export type PlatformStorage = "cloudinary" | "server";

/** Where everyone's screenshots and recordings go, unless an account chose its own Cloudinary. */
export async function platformStorage(): Promise<PlatformStorage> {
  const v = await getPlatform<string>("storage", cloudinaryEnvReady() ? "cloudinary" : "server");
  return v === "cloudinary" && cloudinaryEnvReady() ? "cloudinary" : "server";
}
