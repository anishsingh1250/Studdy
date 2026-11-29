"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { STATES, STATE_ORDER, type State, type Totals } from "@/lib/catalog";
import { fmtDuration, fmtStopwatch, timeAgo } from "@/lib/time";
import { DayRuler, type Block } from "./charts";
import { Swatch } from "./ui";

export type LiveStatus = {
  state: string;
  label: string | null;
  app: string | null;
  title: string | null;
  sessionFocusSec: number;
  todayFocusSec: number;
  recording: boolean;
  paused: boolean;
  permissions?: { screen?: string; accessibility?: boolean };
  at: string;
};

export type LiveData = {
  live: LiveStatus | null;
  lastSeenAt: string | null;
  hasDevice: boolean;
  today: { totals: Totals; focus: number; scrolling: number; blocks: Block[]; from: string };
};

/** 2h 14m 08s with the digits set large and the units small. */
function HeroTime({ sec }: { sec: number }) {
  const s = Math.max(0, Math.floor(sec));
  const parts: [string, string][] = [];
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) parts.push([String(h), "h"]);
  if (h || m) parts.push([h ? String(m).padStart(2, "0") : String(m), "m"]);
  parts.push([h || m ? String(s % 60).padStart(2, "0") : String(s % 60), "s"]);
  return (
    <span className="num inline-flex items-baseline gap-[0.12em] font-black leading-[0.82] text-[clamp(72px,11vw,148px)]">
      {parts.map(([v, u]) => (
        <span key={u} className="inline-flex items-baseline">
          {v}
          <span className="ml-[0.04em] text-[0.36em] font-bold text-ink-3">{u}</span>
        </span>
      ))}
    </span>
  );
}

export function LivePanel({
  studentId,
  tz,
  goalSec,
  initial,
  isToday,
  isDemo = false,
}: {
  studentId: string;
  tz: string;
  goalSec: number;
  initial: LiveData;
  isToday: boolean;
  isDemo?: boolean;
}) {
  const [data, setData] = useState(initial);
  // Wall-clock values live in state and only change from timers, so render stays pure and
  // the server and browser produce the same first HTML.
  const [now, setNow] = useState<number | null>(null);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);

  useEffect(() => {
    if (!isToday) return;
    let alive = true;
    const first = setTimeout(() => {
      const t = Date.now();
      setNow(t);
      setFetchedAt(t);
    }, 0);
    const load = async () => {
      try {
        const res = await fetch(`/api/students/${studentId}/live`, { cache: "no-store" });
        if (res.ok && alive) {
          setData(await res.json());
          setFetchedAt(Date.now());
        }
      } catch {
        /* keep last good data */
      }
    };
    const poll = setInterval(load, 5000);
    const sec = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(poll);
      clearInterval(sec);
    };
  }, [studentId, isToday]);

  const live = data.live;
  const studying = !!live && live.state === "study" && !live.paused;
  const drift = studying && now && fetchedAt ? Math.min(15, Math.max(0, (now - fetchedAt) / 1000)) : 0;
  const focus = data.today.focus + drift;
  const pct = goalSec > 0 ? Math.min(1, focus / goalSec) : 0;
  const nowSec = isToday && now ? (now - new Date(data.today.from).getTime()) / 1000 : null;
  const tracked = STATE_ORDER.reduce((a, s) => a + (data.today.totals[s] ?? 0), 0);

  return (
    <section aria-label="Today" className="space-y-7">
      {isDemo ? (
        <p className="text-[17px] text-ink-2">Demo data. Add a real student and pair their computer to see Studdy live.</p>
      ) : (
        <LiveLine data={data} drift={drift} studentId={studentId} isToday={isToday} />
      )}
      <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
        <div>
          <HeroTime sec={focus} />
          <p className="mt-2 text-[17px] text-ink-2">
            {isToday ? "of real study today" : "of real study that day"}
            <span className="font-hand text-[19px] text-ink">
              {" "}
              {pct >= 1 ? "goal smashed!" : `${Math.round(pct * 100)}% of the ${fmtDuration(goalSec, { seconds: false })} goal`}
            </span>
          </p>
        </div>
        <div className="mb-3 min-w-[220px] flex-1">
          <div className="h-3 overflow-hidden rounded-full bg-[#e3e9f1]" role="meter" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Daily goal">
            <div className="h-full rounded-full bg-study transition-[width] duration-700" style={{ width: `${pct * 100}%` }} />
          </div>
        </div>
      </div>

      <DayRuler blocks={data.today.blocks} from={data.today.from} tz={tz} nowSec={nowSec} />

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5">
        {STATE_ORDER.map((s: State) => {
          const v = (data.today.totals[s] ?? 0) + (s === "study" ? drift : 0);
          return (
            <div key={s} className="border-t-2 border-ink/80 pt-2" title={STATES[s].hint}>
              <dt className="flex items-center gap-2 text-[14px] text-ink-2">
                <Swatch state={s} />
                {STATES[s].label}
              </dt>
              <dd className="num mt-0.5 text-[30px] font-bold leading-tight">{fmtDuration(v, { compact: true })}</dd>
              <dd className="text-[13px] text-ink-3">
                {tracked > 0 ? `${Math.round((v / tracked) * 100)}% of screen time` : "nothing yet"}
                {s === "distraction" && data.today.scrolling > 0 ? `, ${fmtDuration(data.today.scrolling, { compact: true, seconds: false })} scrolling feeds` : ""}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function LiveLine({ data, drift, studentId, isToday }: { data: LiveData; drift: number; studentId: string; isToday: boolean }) {
  if (!isToday) return null;
  const live = data.live;
  if (!data.hasDevice)
    return (
      <p className="text-[17px] text-ink-2">
        No computer paired yet.{" "}
        <Link href={`/dashboard/devices?student=${studentId}`} className="font-bold text-ink underline underline-offset-4">
          Pair a computer
        </Link>{" "}
        and Studdy starts clocking.
      </p>
    );
  if (!live)
    return (
      <p className="flex items-center gap-2 text-[17px] text-ink-2">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-other" />
        Studdy is offline. Last seen {timeAgo(data.lastSeenAt)}.
      </p>
    );
  const state = (live.paused ? "paused" : live.state) as State;
  const what =
    state === "study"
      ? `Studying: ${live.label ?? live.app}`
      : state === "productive"
        ? `Working in ${live.label ?? live.app}`
        : state === "distraction"
          ? `On ${live.label ?? live.app} right now. This counts as wasted.`
          : state === "idle"
            ? "Computer on, nobody at it"
            : state === "paused"
              ? "Tracking paused by a parent"
              : `Using ${live.app ?? "another app"}`;
  const noScreen = live.permissions?.screen && live.permissions.screen !== "granted";
  return (
    <div className="space-y-2">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[19px]">
        <span className={`live-dot inline-block h-3 w-3 rounded-full ${state === "study" ? "bg-study" : state === "distraction" ? "bg-wasted" : state === "idle" ? "bg-idle" : "bg-other"}`} />
        <strong className="font-bold">{what}</strong>
        {state === "study" && live.sessionFocusSec > 0 && (
          <span className="num text-[22px] text-ink-2">{fmtStopwatch(live.sessionFocusSec + drift)} into this session</span>
        )}
        {live.recording && (
          <span className="rounded border border-redpen px-1.5 text-[12px] font-bold text-redpen">REC</span>
        )}
      </p>
      {live.title && state !== "idle" && <p className="truncate pl-6 text-[14px] text-ink-3">{live.title}</p>}
      {noScreen && (
        <p className="pl-6 font-hand text-[16px] text-redpen">
          Screen Recording is off for Studdy on that Mac, so window titles can&apos;t be read. Turn it on in System Settings.
        </p>
      )}
    </div>
  );
}
