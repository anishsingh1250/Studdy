import { q1 } from "./db";
import { sha256 } from "./auth";
import type { Student } from "./data";

export type AuthedDevice = { device_id: string; student: Student };

/** Desktop agents authenticate with the device token they got when pairing. */
export async function authDevice(req: Request): Promise<AuthedDevice | null> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!token) return null;
  const row = await q1<{ device_id: string; revoked: boolean } & Student>(
    `SELECT d.id AS device_id, d.revoked, s.* FROM devices d JOIN students s ON s.id = d.student_id WHERE d.token_hash = $1`,
    [sha256(token)],
  );
  if (!row || row.revoked) return null;
  const { device_id, revoked: _r, ...student } = row;
  void _r;
  return { device_id, student: student as Student };
}

export const unauthorized = () => Response.json({ error: "This device is not paired. Pair it again from the dashboard." }, { status: 401 });

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuidOrNull = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : null);
export const str = (v: unknown, max: number) => (typeof v === "string" && v.length ? v.slice(0, max) : null);
export const num = (v: unknown, min = 0, max = 1e9) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
export const date = (v: unknown) => {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
