import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { DATA_DIR, q1 } from "./db";
import type { PermissionKey } from "./catalog";

const COOKIE = "clocked_session";

let cachedSecret: Uint8Array | null = null;
export function secret(): Uint8Array {
  if (cachedSecret) return cachedSecret;
  let raw = process.env.AUTH_SECRET;
  if (!raw) {
    // Zero-config local beta: generate once and keep it next to the database.
    const file = path.join(DATA_DIR, "auth-secret");
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
    raw = fs.readFileSync(file, "utf8").trim();
  }
  cachedSecret = new TextEncoder().encode(raw);
  return cachedSecret;
}

export type User = {
  id: string;
  email: string;
  name: string;
  is_admin: boolean;
  admin_only: boolean;
  permissions: Record<string, boolean>;
  account_type: "family" | "business";
  company_name: string | null;
};

/** Parents can do what their admin allows; everything is allowed unless switched off. Admin accounts can do everything. */
export function can(user: User, key: PermissionKey) {
  return user.admin_only || user.permissions?.[key] !== false;
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}

export async function checkPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function startSession(userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !process.env.CLOCKED_INSECURE_COOKIES,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function getUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    return await q1<User>("SELECT id, email, name, is_admin, admin_only, permissions, account_type, company_name FROM users WHERE id = $1 AND NOT disabled", [payload.sub]);
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<User> {
  const user = await getUser();
  if (!user) {
    const any = await q1<{ n: number }>("SELECT count(*)::int AS n FROM users");
    redirect(any && any.n > 0 ? "/login" : "/setup");
  }
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  // Only dedicated admin accounts. A parent account with an old admin flag gets no admin access.
  if (!user.admin_only) redirect("/dashboard");
  return user;
}

/** Parent PIN → PBKDF2, verified offline by the desktop agent with the same parameters. */
export function hashPin(pin: string, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(pin, salt, 120_000, 32, "sha256").toString("hex");
  return { salt, hash };
}

export function sha256(text: string) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

export function newToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function newPairingCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
