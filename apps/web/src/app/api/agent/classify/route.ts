import { q } from "@/lib/db";
import { authDevice, str, unauthorized } from "@/lib/agent";
import { aiFor, allow, classifyWindows, describeAiError, type WindowInput } from "@/lib/ai";

type Row = { key: string; category: string; tag: string | null; label: string; confidence: number | null; reason: string | null; status: string };
const pub = (r: Row) => ({ category: r.category, tag: r.tag, label: r.label, confidence: r.confidence, reason: r.reason, status: r.status });

/**
 * Studdy asks about windows no study source matches. Known windows come from the cache;
 * new ones go to Claude in one small batch and are remembered for every computer in the family.
 */
export async function POST(req: Request) {
  const auth = await authDevice(req);
  if (!auth) return unauthorized();
  const owner = auth.student.owner_id;
  const body = (await req.json().catch(() => ({}))) as { items?: Record<string, unknown>[] };
  const items: WindowInput[] = (Array.isArray(body.items) ? body.items : [])
    .slice(0, 12)
    .map((i) => ({ key: str(i.key, 300) ?? "", app: str(i.app, 120) ?? "", domain: str(i.domain, 200), title: str(i.title, 300) }))
    .filter((i) => i.key && (i.app || i.domain));
  if (items.length === 0) return Response.json({ verdicts: {} });

  const known = await q<Row>("SELECT key, category, tag, label, confidence, reason, status FROM ai_verdicts WHERE owner_id = $1 AND key = ANY($2::text[])", [
    owner,
    items.map((i) => i.key),
  ]);
  const verdicts: Record<string, ReturnType<typeof pub>> = Object.fromEntries(known.map((r) => [r.key, pub(r)]));

  const ai = await aiFor(owner);
  if (!ai || !ai.settings.classify) return Response.json({ verdicts, disabled: true });
  const missing = items.filter((i) => !verdicts[i.key]).slice(0, 8);
  if (missing.length === 0) return Response.json({ verdicts });
  if (!allow(`classify:${owner}`, 150, 86_400_000)) return Response.json({ verdicts, limited: true });

  try {
    const sources = await q<{ name: string }>("SELECT name FROM rules WHERE owner_id = $1 AND enabled AND category = 'study' ORDER BY priority DESC LIMIT 20", [owner]);
    const fresh = await classifyWindows(ai, { grade: [auth.student.course, auth.student.grade].filter(Boolean).join(", ") }, sources.map((s) => s.name), missing);
    for (const v of fresh) {
      const item = missing.find((m) => m.key === v.key)!;
      await q(
        `INSERT INTO ai_verdicts (owner_id, key, category, suggested, tag, label, confidence, reason, app, domain, sample_title, model)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT (owner_id, key) DO NOTHING`,
        [owner, v.key, v.category, v.suggested, v.tag, v.label, v.confidence, v.reason, item.app || null, item.domain, item.title, ai.model],
      );
      verdicts[v.key] = { category: v.category, tag: v.tag, label: v.label, confidence: v.confidence, reason: v.reason, status: "auto" };
    }
    return Response.json({ verdicts });
  } catch (err) {
    return Response.json({ verdicts, error: describeAiError(err) });
  }
}
