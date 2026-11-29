import Link from "next/link";
import type { Metadata } from "next";
import { leaderboard } from "@/lib/stats";
import { fmtDuration } from "@/lib/time";
import { BADGES } from "@/lib/catalog";
import { Pip } from "@/components/Pip";
import { AutoRefresh } from "@/components/AutoRefresh";

export const metadata: Metadata = { title: "Leaderboard" };
export const dynamic = "force-dynamic";

const RANGES = [
  { key: "day", days: 1, label: "Last 24 hours" },
  { key: "week", days: 7, label: "Last 7 days" },
  { key: "month", days: 30, label: "Last 30 days" },
];

export default async function LeaderboardPage({ searchParams }: PageProps<"/leaderboard">) {
  const sp = await searchParams;
  const range = RANGES.find((r) => r.key === sp.range) ?? RANGES[1];
  const rows = await leaderboard(range.days);
  const top = rows[0]?.focus ?? 0;

  return (
    <div className="min-h-full">
      <AutoRefresh every={30000} />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2">
          <Pip size={34} />
          <span className="font-display text-[28px] font-black leading-none">Studdy</span>
        </Link>
        <Link href="/dashboard" className="text-[15px] font-bold underline underline-offset-4">
          Parent dashboard
        </Link>
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-20">
        <div className="sheet relative rounded-sm px-6 py-8 sm:px-12" style={{ transform: "rotate(-0.3deg)" }}>
          <div className="text-center">
            <h1 className="font-display text-[64px] font-black leading-none">Merit list</h1>
            <p className="mt-2 text-[16px] text-ink-2">Ranked by real study time. Only time Studdy saw with the student present counts.</p>
            <nav aria-label="Time range" className="mt-5 inline-flex gap-1 rounded-lg border border-rule p-1">
              {RANGES.map((r) => (
                <Link
                  key={r.key}
                  href={`/leaderboard?range=${r.key}`}
                  className={`rounded-md px-3 py-1 text-[14px] font-bold ${r.key === range.key ? "bg-ink text-paper" : "text-ink-2 hover:text-ink"}`}
                >
                  {r.label}
                </Link>
              ))}
            </nav>
          </div>

          {rows.length === 0 ? (
            <div className="py-16 text-center text-ink-3">
              <Pip mood="idle" size={90} className="mx-auto" />
              <p className="mt-3">No students on the board yet.</p>
            </div>
          ) : (
            <ol className="mt-10 border-t-2 border-ink">
              {rows.map((r, i) => (
                <li key={r.id} className="grid grid-cols-[3rem_1fr_auto] items-center gap-x-4 gap-y-1 border-b border-rule py-4 sm:grid-cols-[4rem_minmax(0,1.4fr)_minmax(0,1fr)_auto]">
                  <span className={`num text-center font-black leading-none ${i < 3 ? "text-[44px]" : "text-[30px] text-ink-3"}`}>
                    {i + 1}
                  </span>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="text-[34px] leading-none">{r.avatar}</span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-[26px] font-extrabold leading-none">
                        {r.name}
                        {r.is_demo && <span className="ml-2 align-middle font-sans text-[11px] font-bold text-ink-3">demo</span>}
                      </p>
                      <p className="truncate text-[13px] text-ink-3">
                        {[r.grade, `Level ${r.level} ${r.levelName}`, r.streak ? `${r.streak}-day streak` : null].filter(Boolean).join(", ")}
                      </p>
                    </div>
                  </div>
                  <div className="col-span-3 hidden sm:col-span-1 sm:block">
                    <div className="h-2.5 overflow-hidden rounded-full bg-[#e3e9f1]">
                      <div className="h-full rounded-full bg-study" style={{ width: `${top ? (r.focus / top) * 100 : 0}%` }} />
                    </div>
                    <p className="mt-1 flex gap-1 text-[18px]" aria-label="Top badges">
                      {r.topBadges.map((b) => (
                        <span key={b} title={BADGES[b].name}>
                          {BADGES[b].emoji}
                        </span>
                      ))}
                      <span className="ml-1 self-center text-[12px] text-ink-3">{r.badgeTotal} badges</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="num text-[34px] font-black leading-none">{fmtDuration(r.focus, { compact: true, seconds: false })}</p>
                    <p className="text-[12px] text-ink-3">studied</p>
                  </div>
                  {i === 0 && (
                    <span className="stamp pointer-events-none absolute right-6 hidden -translate-y-10 rotate-12 rounded-full border-[3px] border-current px-3 py-1 font-display text-[20px] font-black lg:block" aria-hidden>
                      Topper
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </main>
    </div>
  );
}
