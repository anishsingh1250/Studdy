import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { aiUsable, getSettings } from "@/lib/data";
import { PERMISSIONS, providerInfo } from "@/lib/catalog";
import { markDemoHandled, setParentDisabled, setParentPermission } from "@/app/actions";
import { fmtDuration, timeAgo } from "@/lib/time";
import { AdminAccountForm } from "@/components/forms";
import { PauseControl } from "@/components/PauseControl";
import { H2 } from "@/components/ui";

export const metadata: Metadata = { title: "Admin" };

type Account = {
  id: string;
  name: string;
  email: string;
  admin_only: boolean;
  account_type: string;
  company_name: string | null;
  disabled: boolean;
  created_at: Date;
  permissions: Record<string, boolean> | null;
  students: number;
  devices: number;
  last_seen: Date | null;
  week_study: number;
};
type StudentRow = { id: string; owner_id: string; name: string; course: string; study_goal: string | null; paused_until: Date | null };
type DemoRequest = { id: string; name: string; company: string; email: string; team_size: string | null; message: string | null; handled: boolean; created_at: Date };

/** Admin's control room: every account, what each parent may do, every child, and business requests. */
export default async function AdminPage() {
  const admin = await requireAdmin();
  const [accounts, students, requests, totals, { settings }] = await Promise.all([
    q<Account>(
      `SELECT u.id, u.name, u.email, u.admin_only, u.account_type, u.company_name, u.disabled, u.created_at, u.permissions,
         (SELECT count(*)::int FROM students s WHERE s.owner_id = u.id AND NOT s.is_demo) AS students,
         (SELECT count(*)::int FROM devices d JOIN students s ON s.id = d.student_id WHERE s.owner_id = u.id AND NOT d.revoked) AS devices,
         (SELECT max(d.last_seen_at) FROM devices d JOIN students s ON s.id = d.student_id WHERE s.owner_id = u.id) AS last_seen,
         COALESCE((SELECT SUM(EXTRACT(EPOCH FROM (g.ended_at - g.started_at))) FROM segments g JOIN students s ON s.id = g.student_id
                   WHERE s.owner_id = u.id AND NOT s.is_demo AND g.state = 'study' AND g.started_at > now() - interval '7 days'), 0)::float8 AS week_study
       FROM users u ORDER BY u.admin_only, u.created_at`,
    ),
    q<StudentRow>("SELECT id, owner_id, name, course, study_goal, paused_until FROM students WHERE NOT is_demo ORDER BY created_at"),
    q<DemoRequest>("SELECT id, name, company, email, team_size, message, handled, created_at FROM business_requests ORDER BY created_at DESC LIMIT 200"),
    q1<{ students: number; devices: number; online: number }>(
      `SELECT (SELECT count(*)::int FROM students WHERE NOT is_demo) AS students,
              (SELECT count(*)::int FROM devices WHERE NOT revoked) AS devices,
              (SELECT count(*)::int FROM devices WHERE NOT revoked AND last_seen_at > now() - interval '1 minute') AS online`,
    ),
    getSettings(admin.id),
  ]);
  const parents = accounts.filter((a) => !a.admin_only);
  const admins = accounts.filter((a) => a.admin_only);
  const studyAll = parents.reduce((a, p) => a + p.week_study, 0);
  const shared = aiUsable(settings.ai);
  const openRequests = requests.filter((r) => !r.handled).length;

  return (
    <div className="space-y-12">
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-[56px] font-black leading-none">Admin</h1>
        <p className="text-[17px] text-ink-2">Every family, company, child and employee on this Studdy server. Each account only sees its own people, and only what you allow.</p>
        <div className="flex flex-wrap gap-2 pt-2 text-[15px]">
          {[
            ["/download/mac", "Mac installer"],
            ["/download/windows", "Windows installer"],
            ["/dashboard/admin/setup", "Setup guide"],
            ["/dashboard/admin/data", "Database"],
            ["/dashboard/admin/media", "Files and storage"],
            ["/business", "Business page"],
          ].map(([href, label]) => (
            <a key={href} href={href} className="rounded-lg border border-ink/30 px-3 py-1.5 font-bold hover:border-ink">
              {label}
            </a>
          ))}
        </div>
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
        <H2 aside={<span className="text-[14px] text-ink-3">{openRequests} open</span>}>Business requests</H2>
        {requests.length === 0 ? (
          <p className="text-[15px] text-ink-2">
            Nothing yet. Companies can request a demo at{" "}
            <Link href="/business" className="font-bold text-ink underline underline-offset-4">
              /business
            </Link>
            .
          </p>
        ) : (
          <ul className="ruled border-y border-rule">
            {requests.map((r) => (
              <li key={r.id} className={`space-y-1 py-3 ${r.handled ? "opacity-55" : ""}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <p className="font-bold">
                    {r.company} <span className="font-normal text-ink-2">· {r.name}, {r.email}</span>
                  </p>
                  <form action={markDemoHandled}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="handled" value={String(!r.handled)} />
                    <button className="rounded-md px-2 py-1 text-[14px] font-bold text-ink-2 hover:bg-sheet hover:text-ink">{r.handled ? "Mark open" : "Mark handled"}</button>
                  </form>
                </div>
                <p className="text-[14px] text-ink-3">
                  Team size {r.team_size ?? "not given"}, {timeAgo(r.created_at)}
                </p>
                {r.message && <p className="text-[15px] text-ink-2">{r.message}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <H2 aside={<span className="text-[14px] text-ink-3">Time column: last 7 days, real people only</span>}>Families and companies</H2>
        <ul className="ruled border-y border-rule">
          {parents.map((p) => {
            const kids = students.filter((s) => s.owner_id === p.id);
            return (
              <li key={p.id} className={`space-y-3 py-4 ${p.disabled ? "opacity-55" : ""}`}>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                  <div className="min-w-[220px] flex-1">
                    <p className="font-bold">
                      {p.name}
                      {p.account_type === "business" && (
                        <span className="ml-2 rounded border border-[#2b7fd0]/50 px-1.5 text-[11px] font-bold text-[#1d5c9e]">company{p.company_name ? `: ${p.company_name}` : ""}</span>
                      )}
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
                  <form action={setParentDisabled}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="disabled" value={String(!p.disabled)} />
                    <button className="rounded-md px-2 py-1 text-[14px] font-bold text-ink-2 hover:bg-sheet hover:text-redpen">{p.disabled ? "Turn on" : "Turn off"}</button>
                  </form>
                </div>

                <div>
                  <p className="mb-1.5 text-[13px] font-bold text-ink-3">What this parent can do (click to switch off or on)</p>
                  <div className="flex flex-wrap gap-2">
                    {PERMISSIONS.map((perm) => {
                      const on = p.permissions?.[perm.key] !== false;
                      return (
                        <form key={perm.key} action={setParentPermission}>
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="key" value={perm.key} />
                          <input type="hidden" name="allowed" value={String(!on)} />
                          <button
                            className={`rounded-md border px-2.5 py-1 text-[13px] font-bold ${on ? "border-ink/25 text-ink hover:border-ink" : "border-redpen/40 text-redpen line-through"}`}
                            aria-pressed={on}
                          >
                            {perm.label}
                          </button>
                        </form>
                      );
                    })}
                  </div>
                </div>

                {kids.length > 0 && (
                  <ul className="space-y-2 border-l-2 border-rule pl-4">
                    {kids.map((k) => (
                      <li key={k.id} className="space-y-1">
                        <p className="font-bold">
                          {k.name} <span className="font-normal text-ink-2">· {k.course}</span>
                        </p>
                        <p className="text-[14px] text-ink-2">{k.study_goal ? `Goal: ${k.study_goal}` : <span className="text-redpen">No goal set</span>}</p>
                        <PauseControl id={k.id} pausedUntil={k.paused_until} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="max-w-3xl">
        <H2>Admin accounts</H2>
        <p className="mb-4 text-[15px] text-ink-2">Separate from parent accounts. An admin account only opens this page.</p>
        {admins.length > 0 && (
          <ul className="mb-5 space-y-1 text-[15px]">
            {admins.map((a) => (
              <li key={a.id} className="text-ink-2">
                <strong className="text-ink">{a.name}</strong> · {a.email}
                {a.id === admin.id && " (you)"}
              </li>
            ))}
          </ul>
        )}
        <AdminAccountForm />
      </section>

      <section className="max-w-3xl">
        <H2>Shared AI</H2>
        <p className="text-[15px] text-ink-2">
          {shared
            ? `Your ${providerInfo(settings.ai.provider).label} setup (${settings.ai.model}) is used by every parent who hasn't added their own key. ${await verdictCount()} windows judged so far, each only once.`
            : "No shared AI yet. Add a free Gemini key in your Settings and every family gets AI without needing their own key."}{" "}
          <Link href="/dashboard/settings#ai" className="font-bold text-ink underline underline-offset-4">
            AI settings
          </Link>
        </p>
      </section>
    </div>
  );
}

async function verdictCount() {
  return (await q1<{ n: number }>("SELECT count(*)::int AS n FROM ai_verdicts"))?.n ?? 0;
}
