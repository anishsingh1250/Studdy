import Link from "next/link";
import { notFound } from "next/navigation";
import { can, requireUser } from "@/lib/auth";
import { PauseControl } from "@/components/PauseControl";
import { q, q1 } from "@/lib/db";
import { getSettings, getStudent, hasAiKey, isLive, listDevices } from "@/lib/data";
import { daySummary, progressFor, weekSeries, type SourceRow } from "@/lib/stats";
import { dayKey, dayStart, fmtClock, fmtDate, fmtDuration } from "@/lib/time";
import { BADGES, STATES, TAG_LABELS, type BadgeKey } from "@/lib/catalog";
import { deleteStudent } from "@/app/actions";
import { LivePanel, type LiveData } from "@/components/LivePanel";
import { WeekBars } from "@/components/charts";
import { EditStudentForm, SummaryForm } from "@/components/forms";
import { Button, H2, Legend, Stamp, Swatch } from "@/components/ui";

type Media = { id: string; kind: string; url: string; thumb_url: string | null; captured_at: Date; state: string | null; label: string | null; duration_sec: number | null };
type Sess = { id: string; started_at: Date; ended_at: Date; focus_sec: number; distraction_sec: number; idle_sec: number; other_sec: number; top_label: string | null; is_open: boolean };
type Ev = { id: string; type: string; at: Date; meta: Record<string, unknown> | null };

export async function generateMetadata({ params }: PageProps<"/dashboard/students/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const s = await getStudent(user.id, id);
  return { title: s ? s.name : "Student" };
}

export default async function StudentPage({ params, searchParams }: PageProps<"/dashboard/students/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const student = await getStudent(user.id, id);
  if (!student) notFound();
  const tz = student.timezone;
  const offset = Math.min(6, Math.max(0, Number(sp.day ?? 0) || 0));
  const isToday = offset === 0;
  const dayDate = new Date(dayStart(new Date(), tz, -offset).getTime() + 12 * 3600_000);

  const [sum, week, progress, devices] = await Promise.all([
    daySummary(student, dayDate),
    weekSeries(student),
    progressFor([student]),
    listDevices([student.id]),
  ]);
  const [{ settings }, note] = await Promise.all([
    getSettings(student.owner_id),
    q1<{ text: string; created_at: Date }>("SELECT text, created_at FROM ai_summaries WHERE student_id = $1 AND day = $2", [student.id, dayKey(dayDate, tz)]),
  ]);
  const [sessions, awards, media, events] = await Promise.all([
    q<Sess>("SELECT * FROM sessions WHERE student_id = $1 AND started_at >= $2 AND started_at < $3 ORDER BY started_at DESC", [student.id, sum.from, sum.to]),
    q<{ session_id: string | null; badge: BadgeKey; awarded_at: Date }>(
      "SELECT session_id, badge, awarded_at FROM awards WHERE student_id = $1 AND awarded_at >= $2 AND awarded_at < $3 ORDER BY awarded_at",
      [student.id, sum.from, sum.to],
    ),
    can(user, "media")
      ? q<Media>("SELECT * FROM media WHERE student_id = $1 AND captured_at >= $2 AND captured_at < $3 AND NOT hidden ORDER BY captured_at DESC LIMIT 60", [student.id, sum.from, sum.to])
      : Promise.resolve([] as Media[]),
    q<Ev>("SELECT id, type, at, meta FROM events WHERE student_id = $1 AND at > now() - interval '14 days' ORDER BY at DESC LIMIT 25", [student.id]),
  ]);
  const p = progress.get(student.id)!;
  const device = devices[0] ?? null;
  const initial: LiveData = {
    live: isToday && device && isLive(device) ? device.live : null,
    lastSeenAt: device?.last_seen_at ? new Date(device.last_seen_at).toISOString() : null,
    hasDevice: !!device || student.is_demo,
    today: { totals: sum.totals, focus: sum.focus, scrolling: sum.scrolling, blocks: sum.blocks, from: sum.from.toISOString() },
  };
  const studySources = sum.bySource.filter((r) => r.state === "study" || r.state === "productive");
  const otherSources = sum.bySource.filter((r) => r.state === "distraction" || r.state === "neutral");
  const allBadges = Object.keys(BADGES) as BadgeKey[];

  return (
    <div className="space-y-14">
      <div>
        <Link href="/dashboard" className="text-[14px] font-bold text-ink-2 underline-offset-4 hover:underline">
          All students
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-4">
            <span className="text-[64px] leading-none">{student.avatar}</span>
            <div>
              <h1 className="font-display text-[60px] font-black leading-[0.9]">{student.name}</h1>
              <div className="mt-2"><PauseControl id={student.id} pausedUntil={student.paused_until} canControl={can(user, "sessions")} /></div>
              <p className="mt-1 text-[15px] text-ink-2">
                {[student.grade, `Level ${p.level.level} ${p.level.name}`, `${p.xp.toLocaleString("en-IN")} XP`, p.streak ? `${p.streak}-day streak` : null]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </div>
          </div>
          <div className="w-full max-w-[280px]">
            <div className="flex justify-between text-[13px] text-ink-3">
              <span>{p.level.name}</span>
              <span>{p.level.nextName ? `${p.level.nextName} at ${p.level.nextAt?.toLocaleString("en-IN")} XP` : "Top level"}</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#e3e9f1]">
              <div className="h-full rounded-full bg-stamp" style={{ width: `${Math.round(p.level.progress * 100)}%` }} />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <nav aria-label="Day" className="flex flex-wrap gap-1.5">
          {Array.from({ length: 7 }, (_, i) => i).map((i) => {
            const d = dayStart(new Date(), tz, -i);
            return (
              <Link
                key={i}
                href={i === 0 ? `/dashboard/students/${student.id}` : `/dashboard/students/${student.id}?day=${i}`}
                className={`rounded-md border px-3 py-1 text-[14px] font-bold ${i === offset ? "border-ink bg-ink text-paper" : "border-rule bg-sheet text-ink-2 hover:border-ink-3"}`}
              >
                {i === 0 ? "Today" : i === 1 ? "Yesterday" : fmtDate(d, tz, { weekday: "short" })}
              </Link>
            );
          })}
        </nav>
        <LivePanel key={offset} studentId={student.id} tz={tz} goalSec={student.daily_goal_min * 60} initial={initial} isToday={isToday} isDemo={student.is_demo} />
      </div>

      <section aria-labelledby="note" className="max-w-3xl">
        <H2 id="note" aside={note ? <span className="text-[13px] text-ink-3">written {fmtClock(note.created_at, tz)}</span> : undefined}>
          Studdy&apos;s note for you
        </H2>
        {note && (
          <div className="sheet margin-page mb-3 rounded-sm py-4 pr-5" style={{ transform: "rotate(-0.4deg)" }}>
            <p className="whitespace-pre-line font-hand text-[19px] leading-relaxed text-ink">{note.text}</p>
          </div>
        )}
        <SummaryForm studentId={student.id} day={offset} hasNote={!!note} aiReady={hasAiKey(settings)} />
      </section>

      <div className="grid gap-12 lg:grid-cols-2">
        <section>
          <H2>Where the time went</H2>
          {sum.bySource.length === 0 ? (
            <p className="text-ink-3">Nothing tracked {isToday ? "yet today" : "that day"}.</p>
          ) : (
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <SourceList title="Study and productive" rows={studySources} showActive />
              <SourceList title="Wasted and other" rows={otherSources} />
            </div>
          )}
        </section>
        <section>
          <H2>This week</H2>
          <div className="mb-8">
            <Legend states={["study", "productive", "distraction", "neutral", "idle"]} />
          </div>
          <WeekBars days={week} goalSec={student.daily_goal_min * 60} />
        </section>
      </div>

      <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr]">
        <section>
          <H2>Study sessions</H2>
          {sessions.length === 0 ? (
            <p className="text-ink-3">No sessions {isToday ? "yet today" : "that day"}. A session starts the moment a study source is in front.</p>
          ) : (
            <ol className="margin-page ruled border-y border-rule">
              {sessions.map((s) => {
                const got = awards.filter((a) => a.session_id === s.id);
                return (
                  <li key={s.id} className="relative py-3">
                    <span className="num absolute -left-[5.25rem] top-3.5 w-[4.25rem] text-right text-[15px] text-ink-3 max-sm:static max-sm:block max-sm:w-auto max-sm:text-left">
                      {fmtClock(s.started_at, tz)}
                    </span>
                    <p className="flex flex-wrap items-baseline gap-x-3">
                      <span className="num text-[26px] font-bold leading-none">{fmtDuration(s.focus_sec, { compact: true })}</span>
                      <span className="text-[15px]">
                        focused{s.top_label ? ` on ${s.top_label}` : ""}
                        {s.is_open && <strong className="ml-2 text-[#1d6b31]">in progress</strong>}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[13px] text-ink-3">
                      {fmtClock(s.started_at, tz)} to {fmtClock(s.ended_at, tz)}
                      {s.distraction_sec > 0 ? `, ${fmtDuration(s.distraction_sec, { compact: true })} distracted` : ", no distractions"}
                      {s.idle_sec > 0 ? `, ${fmtDuration(s.idle_sec, { compact: true })} idle` : ""}
                    </p>
                    {got.length > 0 && (
                      <p className="mt-1.5 flex flex-wrap gap-1.5">
                        {got.map((a, i) => (
                          <span key={i} className="stamp inline-flex items-center gap-1 rounded-full border-2 border-current px-2 py-0.5 text-[12px] font-bold" style={{ transform: `rotate(${i % 2 ? 2 : -3}deg)` }}>
                            {BADGES[a.badge]?.emoji} {BADGES[a.badge]?.name}
                          </span>
                        ))}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
        <section>
          <H2 aside={<span className="text-[14px] text-ink-3">{p.badgeTotal} earned in total</span>}>Badges</H2>
          <div className="flex flex-wrap gap-x-2 gap-y-5">
            {allBadges.map((b, i) => (
              <Stamp key={b} badge={b} count={p.badges[b] ?? 0} rotate={[-8, 5, -4, 7, -6, 3, -9][i % 7]} />
            ))}
          </div>
        </section>
      </div>

      <section>
        <H2 aside={<Link href="/dashboard/settings#capture" className="text-[14px] font-bold text-ink-2 underline underline-offset-4">Capture settings</Link>}>
          Screenshots and recordings
        </H2>
        {media.length === 0 ? (
          <p className="max-w-xl text-ink-3">
            Nothing captured {isToday ? "yet today" : "that day"}. Screenshots and timelapses appear here while the student studies, if they&apos;re turned on in settings.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {media.map((m) => (
              <li key={m.id} className="sheet overflow-hidden rounded-lg">
                {m.kind === "screenshot" ? (
                  <a href={m.url} target="_blank" rel="noreferrer" className="block aspect-video bg-[#e3e9f1]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.thumb_url ?? m.url} alt={`Screen at ${fmtClock(m.captured_at, tz)}${m.label ? `, ${m.label}` : ""}`} loading="lazy" className="h-full w-full object-cover" />
                  </a>
                ) : (
                  <video src={m.url} poster={m.thumb_url ?? undefined} controls preload="metadata" className="aspect-video w-full bg-ink" />
                )}
                <p className="flex items-center gap-1.5 px-3 py-2 text-[13px] text-ink-2">
                  {m.state && m.state in STATES && <Swatch state={m.state as keyof typeof STATES} />}
                  <span className="num font-bold text-ink">{fmtClock(m.captured_at, tz)}</span>
                  <span className="truncate">
                    {m.kind === "timelapse" ? "Timelapse" : m.kind === "recording" ? "Recording" : m.label ?? "Screenshot"}
                    {m.duration_sec ? `, ${fmtDuration(m.duration_sec, { compact: true })}` : ""}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <H2>Notes from Studdy</H2>
        {events.length === 0 ? (
          <p className="text-ink-3">Nothing unusual in the last two weeks.</p>
        ) : (
          <ul className="margin-page ruled max-w-3xl border-y border-rule">
            {events.map((e) => {
              const n = describeEvent(e, tz);
              return (
                <li key={e.id} className="relative py-2.5">
                  <span className="num absolute -left-[5.25rem] top-3 w-[4.25rem] text-right text-[14px] text-ink-3 max-sm:static max-sm:block max-sm:w-auto max-sm:text-left">
                    {fmtDate(e.at, tz)}
                  </span>
                  <p className={n.alert ? "font-hand text-[18px] leading-snug text-redpen" : "text-[15px] text-ink-2"}>{n.text}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <H2>Student settings</H2>
          <EditStudentForm student={student} />
        </div>
        <div className="space-y-3">
          <H2>Computers</H2>
          {devices.length === 0 ? (
            <p className="text-ink-3">None paired.</p>
          ) : (
            <ul className="space-y-1 text-[15px]">
              {devices.map((d) => (
                <li key={d.id}>
                  <strong>{d.name}</strong>
                  <span className="text-ink-3"> {isLive(d) ? "online now" : d.last_seen_at ? `last seen ${fmtDate(d.last_seen_at, tz)} ${fmtClock(d.last_seen_at, tz)}` : "never connected"}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href={`/dashboard/devices?student=${student.id}`} className="inline-block font-bold underline underline-offset-4">
            Pair a computer
          </Link>
          <form action={deleteStudent} className="pt-6">
            <input type="hidden" name="id" value={student.id} />
            <Button variant="danger">Delete {student.name} and all their data</Button>
          </form>
        </div>
      </section>
    </div>
  );
}

function SourceList({ title, rows, showActive }: { title: string; rows: SourceRow[]; showActive?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.seconds));
  return (
    <div>
      <h3 className="mb-2 text-[15px] font-bold text-ink-2">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-[14px] text-ink-3">None.</p>
      ) : (
        <ul className="ruled border-y border-rule">
          {rows.slice(0, 8).map((r) => (
            <li key={`${r.state}${r.label}`} className="py-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <Swatch state={r.state} />
                  <span className="truncate font-bold">{r.label}</span>
                  {r.tag && <span className="shrink-0 text-[12px] text-ink-3">{TAG_LABELS[r.tag] ?? r.tag}</span>}
                  {r.ai && (
                    <span className="shrink-0 rounded border border-stamp/40 px-1 text-[11px] font-bold text-stamp" title="Decided by AI. Review it on the Study sources page.">
                      AI
                    </span>
                  )}
                </span>
                <span className="num shrink-0 text-[18px] font-bold">{fmtDuration(r.seconds, { compact: true })}</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="h-1 rounded-full bg-ink/70" style={{ width: `${(r.seconds / max) * 100}%` }} />
                {showActive && r.activePct != null && r.state === "study" && (
                  <span className="shrink-0 text-[12px] text-ink-3" title="Share of seconds with mouse, trackpad or keyboard input. Low is normal for video lectures.">
                    hands on {Math.round(r.activePct * 100)}%
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function describeEvent(e: Ev, tz: string): { text: string; alert: boolean } {
  const m = e.meta ?? {};
  const at = fmtClock(e.at, tz);
  switch (e.type) {
    case "unclean_shutdown":
      return {
        text: `Studdy was force-quit or crashed${m.lastAliveAt ? ` at ${fmtClock(String(m.lastAliveAt), tz)}` : ""} and came back at ${at}. Nothing was tracked in between.`,
        alert: true,
      };
    case "agent_quit":
      return { text: `Studdy was quit with the parent PIN at ${at}.`, alert: false };
    case "paused":
      return { text: `Tracking paused with the PIN at ${at}${m.minutes ? ` for ${m.minutes} min` : ""}${m.reason ? ` (${m.reason})` : ""}.`, alert: false };
    case "resumed":
      return { text: `Tracking resumed at ${at}.`, alert: false };
    case "pin_failed":
      return { text: `Someone entered a wrong parent PIN at ${at}${m.attempts ? `, ${m.attempts} tries` : ""}.`, alert: true };
    case "presence_missed":
      return { text: `Nobody answered “still there?” during ${m.label ?? "a video"} at ${at}. That time was marked idle.`, alert: true };
    case "permission_missing":
      return { text: `Screen Recording permission was off at ${at}, so window titles couldn't be read.`, alert: true };
    case "paired":
      return { text: `Paired ${m.deviceName ?? "a computer"} at ${at}.`, alert: false };
    case "pip_hidden":
      return { text: `Studdy was hidden for an hour at ${at}. Tracking kept running.`, alert: false };
    case "agent_started":
      return { text: `Studdy started at ${at}.`, alert: false };
    default:
      return { text: `${e.type} at ${at}`, alert: false };
  }
}
