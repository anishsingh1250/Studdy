import { startStudentSession, verifyLinkToken } from "@/lib/student-auth";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const studentId = await verifyLinkToken(url.searchParams.get("t") ?? "");
  if (studentId) await startStudentSession(studentId);
  const next = url.searchParams.get("next") === "leaderboard" ? "/leaderboard" : "/me";
  return Response.redirect(new URL(studentId ? next : "/me", url.origin), 302);
}
