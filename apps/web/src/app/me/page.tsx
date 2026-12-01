import Link from "next/link";
import type { Metadata } from "next";
import { getStudentSession } from "@/lib/student-auth";
import { daySummary, progressFor, weekSeries } from "@/lib/stats";
import { BADGES, type BadgeKey } from "@/lib/catalog";
import { fmtDuration } from "@/lib/time";
import { studentLogout } from "@/app/actions";
import { Pip } from "@/components/Pip";
import { Stamp } from "@/components/ui";

export const metadata: Metadata = { title: "My page" };
export const dynamic = "force-dynamic";

/** The student's own page: their time, goal, badges and the leaderboard. No parent settings here. */
export default async function MePage() {
  const st = await getStudentSession();
  if (!st) {
    return (
      <main className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center gap-5 px-5 py-20 text-center">
        <Pip size={120} mood="idle" />
        <h1 className="font-display text-[44px] font-black leading-none">Open your page from Studdy</h1>
        <p className="text-[17px] text-ink-2">Click the little robot on your screen, then choose <strong>My page</strong>. It opens right here, just for you.</p>
      </main>
    );
  }
  const [day, week, progress] = await Promise.all([daySummary(st), weekSeries(st, 7), progressFor([st])]);
  const p = progress.get(st.id)!;
  const goal = st.daily_goal_min * 60;
  const pct = goal ? Math.min(100, Math.round((day.focus / goal) * 100)) : 0;
  const maxDay = Math.max(1, ...week.map((d) => d.focus));
  const top = day.bySource.filter((r) => r.state === "study").slice(0, 5);
  const earned = (Object.keys(BADGES) as BadgeKey[]).filter((k) => (p.badges[k] ?? 0) > 0);

  return (
    <div className="min-h-full">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2">
          <Pip size={34} mood="study" />
          <span className="font-display text-[28px] font-black leading-none">Studdy</span>
        </div>
        <div className="flex items-center gap-4 text-[15px]">
          <Link href="/leaderboard" className="font-bold underline-offset-4 hover:underline">
            Leaderboard
          </Link>
          <form action={studentLogout}>
            <button className="text-ink-2 underline-offset-4 hover:underline">Sign out</button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-12 px-5 pb-16 pt-4">
        <section className="flex flex-wrap items-center gap-6">
          <span className="text-[64px] leading-none">{st.avatar}</span>
          <div>
            <h1 className="font-display text-[56px] font-black leading-[0.9]">Hi {st.name}!</h1>
            <p className="mt-1 text-[16px] text-ink-2">
              Level {p.level.level} {p.level.name}, {p.xp.toLocaleString("en-IN")} XP{p.streak ? `, ${p.streak}-day streak` : ""}
            </p>
            {st.study_goal && <p className="mt-1 text-[15px] text-ink-3">Goal: {st.study_goal}</p>}
          </div>
        </section>

        <section className="sheet rounded-xl p-6">
          <p className="text-[15px] text-ink-2">Real study today</p>
          <p className="num font-display text-[64px] font-black leading-none">{fmtDuration(day.focus, { compact: true, seconds: false })}</p>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-paper">
            <div className="h-full rounded-full bg-[#2c9f45]" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-[14px] text-ink-2">{pct >= 100 ? "Goal smashed!" : `${pct}% of your ${fmtDuration(goal, { compact: true, seconds: false })} goal`}</p>
        </section>

        <section>
          <h2 className="mb-3 font-display text-[32px] font-black">This week</h2>
          <div className="flex h-40 items-end gap-3">
            {week.map((d) => (
              <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
                <span className="num text-[12px] text-ink-3">{d.focus ? fmtDuration(d.focus, { compact: true, seconds: false }) : ""}</span>
                <div className={`w-full rounded-t-md ${d.isToday ? "bg-[#2c9f45]" : "bg-[#2c9f45]/55"}`} style={{ height: `${Math.max(3, (d.focus / maxDay) * 110)}px` }} />
                <span className={`text-[13px] ${d.isToday ? "font-bold" : "text-ink-2"}`}>{d.label}</span>
              </div>
            ))}
          </div>
        </section>

        {top.length > 0 && (
          <section>
            <h2 className="mb-3 font-display text-[32px] font-black">Where you studied today</h2>
            <ul className="ruled border-y border-rule">
              {top.map((r) => (
                <li key={r.label} className="flex justify-between py-2.5 text-[16px]">
                  <span>{r.label}</span>
                  <span className="num font-bold">{fmtDuration(r.seconds, { compact: true, seconds: false })}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h2 className="mb-3 font-display text-[32px] font-black">Your badges</h2>
          {earned.length === 0 ? (
            <p className="text-[16px] text-ink-2">Study for 30 minutes in one go to earn your first badge.</p>
          ) : (
            <div className="flex flex-wrap gap-4">
              {earned.map((k) => (
                <Stamp key={k} badge={k} count={p.badges[k] ?? 0} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
