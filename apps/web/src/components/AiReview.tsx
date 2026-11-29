import Link from "next/link";
import { q } from "@/lib/db";
import { ruleTargetFor, STATES, type State } from "@/lib/catalog";
import { fmtDuration } from "@/lib/time";
import { reviewVerdict, ruleFromVerdict } from "@/app/actions";
import { H2, Swatch } from "./ui";

type V = {
  key: string;
  category: State;
  suggested: State;
  label: string;
  confidence: number | null;
  reason: string | null;
  app: string | null;
  domain: string | null;
  sample_title: string | null;
  status: string;
  seconds: number;
};

const STATUS: Record<string, string> = { auto: "AI decided", confirmed: "You kept it", overridden: "You changed it" };

/** Every window Claude judged, newest undecided first, so a parent can keep or correct it. */
export async function AiReview({ ownerId, aiReady }: { ownerId: string; aiReady: boolean }) {
  const rows = await q<V>(
    `SELECT v.key, v.category, v.suggested, v.label, v.confidence, v.reason, v.app, v.domain, v.sample_title, v.status,
            COALESCE(t.secs, 0)::float8 AS seconds
     FROM ai_verdicts v
     LEFT JOIN (
       SELECT g.ai_key, SUM(EXTRACT(EPOCH FROM (g.ended_at - g.started_at))) AS secs
       FROM segments g JOIN students s ON s.id = g.student_id
       WHERE s.owner_id = $1 AND g.ai_key IS NOT NULL GROUP BY g.ai_key
     ) t ON t.ai_key = v.key
     WHERE v.owner_id = $1
     ORDER BY (v.status = 'auto') DESC, v.updated_at DESC LIMIT 60`,
    [ownerId],
  );
  const open = rows.filter((r) => r.status === "auto").length;
  return (
    <section>
      <H2 aside={<span className="text-[14px] text-ink-3">{rows.length ? `${open} to review` : ""}</span>}>Decided by AI</H2>
      {rows.length === 0 ? (
        <p className="max-w-2xl text-[15px] text-ink-3">
          {aiReady ? (
            "Nothing yet. When the student opens a window none of your sources cover, Claude decides and it shows up here for you to check."
          ) : (
            <>
              Add an Anthropic API key in{" "}
              <Link href="/dashboard/settings#ai" className="font-bold text-ink underline underline-offset-4">
                Settings
              </Link>{" "}
              and Claude will judge windows none of these sources cover, like a new coaching site or a lecture on YouTube.
            </>
          )}
        </p>
      ) : (
        <ul className="ruled border-y border-rule">
          {rows.map((v) => {
            const target = ruleTargetFor(v);
            return (
              <li key={v.key} className="grid gap-x-6 gap-y-2 py-3 lg:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Swatch state={v.category} />
                    <strong>{v.label}</strong>
                    <span className="text-[13px] text-ink-2">counts as {STATES[v.category].label.toLowerCase()}</span>
                    <span className={`rounded border px-1.5 text-[11px] font-bold ${v.status === "auto" ? "border-stamp/40 text-stamp" : "border-rule text-ink-3"}`}>
                      {STATUS[v.status] ?? v.status}
                    </span>
                    {v.confidence != null && <span className="text-[12px] text-ink-3">{Math.round(v.confidence * 100)}% sure</span>}
                    {v.seconds > 0 && <span className="text-[12px] text-ink-3">{fmtDuration(v.seconds, { compact: true })} on screen</span>}
                  </p>
                  <p className="mt-0.5 truncate text-[13px] text-ink-3">
                    {v.domain ?? v.app}
                    {v.sample_title ? `: ${v.sample_title}` : ""}
                  </p>
                  {v.reason && (
                    <p className="mt-0.5 font-hand text-[15px] leading-snug text-ink-2">
                      {v.suggested !== v.category && v.status === "auto" ? `Leaning ${STATES[v.suggested].label.toLowerCase()} but unsure. ` : ""}
                      {v.reason}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start text-[14px]">
                  {v.status === "auto" && (
                    <form action={reviewVerdict}>
                      <input type="hidden" name="key" value={v.key} />
                      <input type="hidden" name="category" value="keep" />
                      <button className="rounded-md border border-rule bg-sheet px-2.5 py-1 font-bold hover:border-ink-3">Keep</button>
                    </form>
                  )}
                  <form action={reviewVerdict} className="flex items-center gap-1">
                    <input type="hidden" name="key" value={v.key} />
                    <label className="sr-only" htmlFor={`cat-${v.key}`}>
                      Counts as
                    </label>
                    {/* key: remount when the decision changes so the dropdown shows the new value */}
                    <select key={v.category} id={`cat-${v.key}`} name="category" defaultValue={v.category} className="rounded-md border border-rule bg-sheet px-2 py-1">
                      <option value="study">Study</option>
                      <option value="productive">Productive</option>
                      <option value="distraction">Wasted</option>
                      <option value="neutral">Other</option>
                    </select>
                    <button className="rounded-md border border-rule bg-sheet px-2.5 py-1 font-bold hover:border-ink-3">Change</button>
                  </form>
                  {target && (
                    <form action={ruleFromVerdict}>
                      <input type="hidden" name="key" value={v.key} />
                      <button className="rounded-md px-2 py-1 font-bold text-ink-2 underline-offset-4 hover:text-ink hover:underline">
                        Always for {target.pattern}
                      </button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
