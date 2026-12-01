import { authDevice, num, str, unauthorized } from "@/lib/agent";
import { aiFor, allow, askPip, checkinLine, describeAiError, type ChatTurn } from "@/lib/ai";
import { q1 } from "@/lib/db";
import { chatFacts } from "@/lib/facts";

/** Studdy's chat: the student's question plus today's real numbers go to Claude. */
export async function POST(req: Request) {
  const auth = await authDevice(req);
  if (!auth) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const checkin = body.mode === "checkin";
  const question = str(body.question, 600);
  if (!question && !checkin) return Response.json({ error: "Ask Studdy something first." }, { status: 400 });

  const ai = await aiFor(auth.student.owner_id);
  if (!ai || !ai.settings.chat) return Response.json({ disabled: true });
  if (!allow(`ask:${auth.device_id}`, 40, 3_600_000))
    return Response.json({ answer: "I've answered a lot this hour, so I'm taking a short break. Back to your notes for now?", limited: true });

  const history: ChatTurn[] = (Array.isArray(body.history) ? body.history : [])
    .slice(-6)
    .map((t: { role?: string; text?: unknown }) => ({ role: t.role === "assistant" ? "assistant" : "user", text: str(t.text, 1500) ?? "" }) as ChatTurn)
    .filter((t) => t.text);
  const snap = (typeof body.snapshot === "object" && body.snapshot) || {};
  const s = snap as Record<string, unknown>;
  const next = s.nextBadge as { name?: unknown; inSec?: unknown } | null | undefined;
  try {
    const facts = await chatFacts(auth.student, {
      state: str(s.state, 20) ?? undefined,
      label: str(s.label, 120),
      sessionFocusSec: num(s.sessionFocusSec, 0, 86400),
      nextBadge: next && str(next.name, 40) ? { name: str(next.name, 40)!, inSec: num(next.inSec, 0, 86400) } : null,
    });
    const owner = await q1<{ account_type: string }>("SELECT account_type FROM users WHERE id = $1", [auth.student.owner_id]);
    const work = owner?.account_type === "business";
    if (checkin) {
      const recent = (Array.isArray(body.recent) ? body.recent : []).map((t: unknown) => str(t, 200)).filter(Boolean) as string[];
      const line = await checkinLine(ai, facts, recent, work);
      return Response.json(line ? { answer: line } : { error: "No check-in right now." });
    }
    const answer = await askPip(ai, facts, history, question!, work);
    return Response.json(answer ? { answer } : { error: "Studdy couldn't think of an answer." });
  } catch (err) {
    return Response.json({ error: describeAiError(err) });
  }
}
