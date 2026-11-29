import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { aiUsable, getSettings } from "@/lib/data";
import { providerInfo } from "@/lib/catalog";
import { setParentAdmin, setParentDisabled } from "@/app/actions";
import { fmtDuration, timeAgo } from "@/lib/time";
import { H2 } from "@/components/ui";

export const metadata: Metadata = { title: "Admin" };

type Parent = {
  id: string;
  name: string;
  email: string;
  is_admin: boolean;
  disabled: boolean;
  created_at: Date;
  students: number;
  devices: number;
  last_seen: Date | null;
  week_study: number;
};

/** Platform owner's view: every parent account, how much Studdy is used, and the shared AI setup. */
export default async function AdminPage() {
  const admin = await requireAdmin();
  const [parents, totals, { settings }] = await Promise.all([
    q<Parent>(
      `SELECT u.id, u.name, u.email, u.is_admin, u.disabled, u.created_at,
         (SELECT count(*)::int FROM students s WHERE s.owner_id = u.id AND NOT s.is_demo) AS students,
         (SELECT count(*)::int FROM devices d JOIN students s ON s.id = d.student_id WHERE s.owner_id = u.id AND NOT d.revoked) AS devices,
         (SELECT max(d.last_seen_at) FROM devices d JOIN students s ON s.id = d.student_id WHERE s.owner_id = u.id) AS last_seen,
         COALESCE((SELECT SUM(EXTRACT(EPOCH FROM (g.ended_at - g.started_at))) FROM segments g JOIN students s ON s.id = g.student_id
                   WHERE s.owner_id = u.id AND NOT s.is_demo AND g.state = 'study' AND g.started_at > now() - interval '7 days'), 0)::float8 AS week_study
       FROM users u ORDER BY u.created_at`,
    ),
    q1<{ students: number; devices: number; online: number; verdicts: number }>(
      `SELECT (SELECT count(*)::int FROM students WHERE NOT is_demo) AS students,
              (SELECT count(*)::int FROM devices WHERE NOT revoked) AS devices,
              (SELECT count(*)::int FROM devices WHERE NOT revoked AND last_seen_at > now() - interval '1 minute') AS online,
              (SELECT count(*)::int FROM ai_verdicts) AS verdicts`,
    ),
    getSettings(admin.id),
  ]);
  const studyAll = parents.reduce((a, p) => a + p.week_study, 0);
  const shared = aiUsable(settings.ai);

  return (
    <div className="space-y-12">
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-[56px] font-black leading-none">Admin</h1>
        <p className="text-[17px] text-ink-2">Everyone using Studdy on this server. Parents sign up on their own and only see their own children.</p>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5">
        {[
          ["Parents", String(parents.length)],
          ["Students", String(totals?.students ?? 0)],
          ["Computers", String(totals?.devices ?? 0)],
          ["Online now", String(totals?.online ?? 0)],
          ["Study, last 7 days", fmtDuration(studyAll, { compact: true, seconds: false })],
        ].map(([k, v]) => (
          <div key={k} className="border-t-2 border-ink/80 pt-2">
            <dt className="text-[14px] text-ink-2">{k}</dt>
            <dd className="num text-[34px] font-bold leading-tight">{v}</dd>
          </div>
        ))}
      </dl>

      <section className="max-w-3xl">
        <H2>Shared AI</H2>
        <p className="text-[15px] text-ink-2">
          {shared
            ? `Your ${providerInfo(settings.ai.provider).label} setup (${settings.ai.model}) is used by every parent who hasn't added their own key. ${totals?.verdicts ?? 0} windows judged so far, each only once.`
            : "No shared AI yet. Add a free Gemini key in your Settings and every family gets AI without needing their own key."}{" "}
          <Link href="/dashboard/settings#ai" className="font-bold text-ink underline underline-offset-4">
            AI settings
          </Link>
        </p>
      </section>

      <section>
        <H2>Parents</H2>
        <ul className="ruled border-y border-rule">
          {parents.map((p) => (
            <li key={p.id} className={`flex flex-wrap items-center gap-x-6 gap-y-1 py-3 ${p.disabled ? "opacity-55" : ""}`}>
              <div className="min-w-[220px] flex-1">
                <p className="font-bold">
                  {p.name}
                  {p.is_admin && <span className="ml-2 rounded border border-stamp/40 px-1.5 text-[11px] font-bold text-stamp">admin</span>}
                  {p.disabled && <span className="ml-2 text-[12px] font-bold text-redpen">turned off</span>}
                </p>
                <p className="text-[13px] text-ink-3">
                  {p.email}, joined {timeAgo(p.created_at)}
                </p>
              </div>
              <p className="text-[14px] text-ink-2">
                {p.students} student{p.students === 1 ? "" : "s"}, {p.devices} computer{p.devices === 1 ? "" : "s"}, last seen {timeAgo(p.last_seen)}
              </p>
              <p className="num w-24 text-right text-[20px] font-bold">{fmtDuration(p.week_study, { compact: true, seconds: false })}</p>
              {p.id !== admin.id && (
                <div className="flex gap-1 text-[14px]">
                  <form action={setParentDisabled}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="disabled" value={String(!p.disabled)} />
                    <button className="rounded-md px-2 py-1 font-bold text-ink-2 hover:bg-sheet hover:text-redpen">{p.disabled ? "Turn on" : "Turn off"}</button>
                  </form>
                  <form action={setParentAdmin}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="admin" value={String(!p.is_admin)} />
                    <button className="rounded-md px-2 py-1 font-bold text-ink-2 hover:bg-sheet hover:text-ink">{p.is_admin ? "Remove admin" : "Make admin"}</button>
                  </form>
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-ink-3">Study time column: last 7 days, real students only.</p>
      </section>
    </div>
  );
}
