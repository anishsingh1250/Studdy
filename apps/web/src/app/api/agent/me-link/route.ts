import { authDevice, unauthorized } from "@/lib/agent";
import { studentLinkToken } from "@/lib/student-auth";

/** Studdy's "My page" button: a 10-minute link that opens the student's own page, never the parent's. */
export async function POST(req: Request) {
  const auth = await authDevice(req);
  if (!auth) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { page?: string };
  const t = await studentLinkToken(auth.student.id);
  const next = body.page === "leaderboard" ? "leaderboard" : "me";
  return Response.json({ url: `${new URL(req.url).origin}/me/enter?t=${encodeURIComponent(t)}&next=${next}` });
}
