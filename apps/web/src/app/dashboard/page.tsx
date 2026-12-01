import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { can, requireUser } from "@/lib/auth";
import { isLive, listDevices, listStudents } from "@/lib/data";
import { daySummary, progressFor } from "@/lib/stats";
import { fmtDuration, timeAgo } from "@/lib/time";
import { loadDemo, removeDemo } from "@/app/actions";
import { NewStudentForm } from "@/components/forms";
import { MiniRuler } from "@/components/MiniRuler";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Pip } from "@/components/Pip";
import { Button, H2, LockedNote, Swatch } from "@/components/ui";
import { words, type State } from "@/lib/catalog";

export const metadata: Metadata = { title: "Students" };

export default async function Overview() {
  const user = await requireUser();
  // Admin-only accounts have no students: send them straight to the Admin page.
  if (user.admin_only) redirect("/dashboard/admin");
  const business = user.account_type === "business";
  const w = words(business);
  const students = await listStudents(user.id);
  const devices = await listDevices(students.map((s) => s.id));
  const [summaries, progress] = await Promise.all([Promise.all(students.map((s) => daySummary(s))), progressFor(students)]);
  const hasDemo = students.some((s) => s.is_demo);

  if (students.length === 0) {
    return (
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        <div className="space-y-5">
          <Pip mood="idle" size={120} />
          <h1 className="font-display text-[56px] font-black leading-[0.95]">{business ? "Who\u2019s on the team?" : "Who\u2019s studying?"}</h1>
          <p className="max-w-md text-[17px] text-ink-2">
            {business
              ? "Add an employee, then install Studdy on their computer. It counts focused time in the work tools you choose, and nothing else."
              : "Add a student, then pair their computer. Studdy only counts time on the study sources you choose, and nothing else."}
          </p>
          <form action={loadDemo}>
            <Button variant="ghost">Explore with a demo week first</Button>
          </form>
        </div>
        <div className="sheet rounded-xl p-6">
          <H2>Add {business ? "an employee" : "a student"}</H2>
          {can(user, "students") ? <NewStudentForm business={business} /> : <LockedNote />}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <AutoRefresh />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-[56px] font-black leading-none">{w.People}</h1>
        <div className="flex gap-2">
          {hasDemo ? (
            <form action={removeDemo}>
              <Button variant="quiet">Remove demo students</Button>
            </form>
          ) : (
            <form action={loadDemo}>
              <Button variant="ghost">Add demo students</Button>
            </form>
          )}
        </div>
      </div>

      <ul className="ruled border-y border-rule">
        {students.map((s, i) => {
          const sum = summaries[i];
          const p = progress.get(s.id)!;
          const dev = devices.find((d) => d.student_id === s.id);
          const live = dev && isLive(dev) ? dev.live : null;
          const liveState = (live?.paused ? "paused" : live?.state) as State | undefined;
          const goal = s.daily_goal_min * 60;
          return (
            <li key={s.id}>
              <Link href={`/dashboard/students/${s.id}`} className="grid items-center gap-x-6 gap-y-2 px-2 py-5 transition-colors hover:bg-sheet/70 md:grid-cols-[minmax(200px,1.2fr)_auto_minmax(180px,1fr)_auto]">
                <div className="flex items-center gap-3">
                  <span className="text-[40px] leading-none">{s.avatar}</span>
                  <div>
                    <p className="font-display text-[28px] font-extrabold leading-none">
                      {s.name}
                      {s.is_demo && <span className="ml-2 align-middle font-sans text-[12px] font-bold text-ink-3">demo</span>}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-[14px] text-ink-2">
                      {liveState ? (
                        <>
                          <Swatch state={liveState} />
                          {liveState === "study" ? `Studying: ${live?.label}` : liveState === "distraction" ? `On ${live?.label ?? live?.app}` : liveState === "idle" ? "Idle" : liveState === "paused" ? "Paused" : `Using ${live?.app ?? "another app"}`}
                        </>
                      ) : dev ? (
                        `Offline, last seen ${timeAgo(dev.last_seen_at)}`
                      ) : s.is_demo ? (
                        "Demo data"
                      ) : (
                        "No computer paired"
                      )}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="num text-[44px] font-black leading-none">{fmtDuration(sum.focus, { compact: true })}</p>
                  <p className="text-[13px] text-ink-3">
                    studied today, {goal ? Math.min(100, Math.round((sum.focus / goal) * 100)) : 0}% of goal
                  </p>
                </div>
                <div className="space-y-1.5">
                  <MiniRuler blocks={sum.blocks} />
                  <p className="text-[13px] text-ink-3">
                    Wasted {fmtDuration(sum.totals.distraction, { compact: true, seconds: false })}, idle {fmtDuration(sum.totals.idle, { compact: true, seconds: false })}
                  </p>
                </div>
                <div className="text-right text-[14px]">
                  <p className="font-bold">{p.streak > 0 ? `${p.streak}-day streak` : "No streak yet"}</p>
                  <p className="text-ink-3">
                    Level {p.level.level}, {p.level.name}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <details className="group max-w-3xl">
        <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-lg border border-rule bg-sheet px-4 py-2 font-bold hover:border-ink-3">
          Add another {w.person}
        </summary>
        <div className="sheet mt-4 rounded-xl p-6">
          {can(user, "students") ? <NewStudentForm business={business} /> : <LockedNote />}
        </div>
      </details>
    </div>
  );
}
