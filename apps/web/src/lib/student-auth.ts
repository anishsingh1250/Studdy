import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { secret } from "./auth";
import { q1 } from "./db";
import type { Student } from "./data";

/**
 * A student's own page. They never get a password or the parent's login:
 * Studdy on their computer hands them a short-lived link, which becomes a cookie that only opens /me.
 */
const COOKIE = "studdy_student";

export async function studentLinkToken(studentId: string) {
  return new SignJWT({ purpose: "me-link" }).setProtectedHeader({ alg: "HS256" }).setSubject(studentId).setIssuedAt().setExpirationTime("10m").sign(secret());
}

export async function verifyLinkToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload.purpose === "me-link" && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function startStudentSession(studentId: string) {
  const token = await new SignJWT({ purpose: "me" }).setProtectedHeader({ alg: "HS256" }).setSubject(studentId).setIssuedAt().setExpirationTime("30d").sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !process.env.CLOCKED_INSECURE_COOKIES,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function endStudentSession() {
  (await cookies()).delete(COOKIE);
}

export async function getStudentSession(): Promise<Student | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.purpose !== "me" || !payload.sub) return null;
    return await q1<Student>("SELECT * FROM students WHERE id = $1", [payload.sub]);
  } catch {
    return null;
  }
}
