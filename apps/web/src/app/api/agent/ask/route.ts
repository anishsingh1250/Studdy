import { authDevice, num, str, unauthorized } from "@/lib/agent";
import { aiFor, allow, askPip, describeAiError, type ChatTurn } from "@/lib/ai";
import { chatFacts } from "@/lib/facts";

/** Studdy's chat: the student's question plus today's real numbers go to Claude. */
export async function POST(req: Request) {
  const auth = await authDevice(req);
  if (!auth) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const question = str(body.question, 600);
  if (!question) return Response.json({ error: "Ask Studdy something first." }, { status: 400 });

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
    const answer = await askPip(ai, facts, history, question);
    return Response.json(answer ? { answer } : { error: "Studdy couldn't think of an answer." });
  } catch (err) {
    return Response.json({ error: describeAiError(err) });
  }
}
