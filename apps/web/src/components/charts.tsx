"use client";

import { useState } from "react";
import { STATES, type State, type Totals } from "@/lib/catalog";
import { fmtDuration } from "@/lib/time";
import { STATE_BG } from "./ui";

export type Block = { start: number; end: number; state: State; label: string | null; title: string | null };

function clockLabel(fromIso: string, sec: number, tz: string) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(
    new Date(new Date(fromIso).getTime() + sec * 1000),
  );
}

/**
 * The day, drawn as highlighter strokes along a ruled line.
 * Hour range follows the data (default 6 AM → midnight). Hover any stroke for the detail.
 */
export function DayRuler({ blocks, from, tz, nowSec }: { blocks: Block[]; from: string; tz: string; nowSec?: number | null }) {
  const [hover, setHover] = useState<{ b: Block; x: number } | null>(null);
  const firstH = blocks.length ? Math.floor(Math.min(...blocks.map((b) => b.start)) / 3600) : 6;
  const startH = Math.max(0, Math.min(6, firstH));
  const lastH = blocks.length ? Math.ceil(Math.max(...blocks.map((b) => b.end)) / 3600) : 24;
  const endH = Math.min(24, Math.max(lastH, nowSec ? Math.ceil(nowSec / 3600) : 0, 22));
  const span = (endH - startH) * 3600;
  const pct = (s: number) => ((s - startH * 3600) / span) * 100;
  const ticks: number[] = [];
  for (let h = startH; h <= endH; h++) ticks.push(h);
  const visible = blocks.filter((b) => b.state !== "paused" || b.end - b.start > 30);

  return (
    <div className="relative select-none">
      <div className="relative h-[38px]" onMouseLeave={() => setHover(null)}>
        <div className="absolute inset-x-0 top-1/2 h-px bg-rule" />
        {visible.map((b, i) => {
          const left = pct(b.start);
          const width = Math.max(pct(b.end) - left, 0.12);
          return (
            <button
              key={i}
              type="button"
              aria-label={`${STATES[b.state].label}: ${b.label ?? ""}, ${clockLabel(from, b.start, tz)} to ${clockLabel(from, b.end, tz)}, ${fmtDuration(b.end - b.start)}`}
              onMouseEnter={(e) => setHover({ b, x: e.currentTarget.offsetLeft + e.currentTarget.offsetWidth / 2 })}
              onFocus={(e) => setHover({ b, x: e.currentTarget.offsetLeft + e.currentTarget.offsetWidth / 2 })}
              onBlur={() => setHover(null)}
              className="group absolute inset-y-0 px-px"
              style={{ left: `${left}%`, width: `${width}%`, minWidth: 3 }}
            >
              <span
                className={`block h-full w-full rounded-[4px] ${STATE_BG[b.state]} transition-[filter] group-hover:brightness-95 ${b.state === "idle" ? "opacity-80" : ""}`}
                style={{ transform: `skewX(-4deg)` }}
              />
            </button>
          );
        })}
        {nowSec != null && nowSec / 3600 >= startH && nowSec / 3600 <= endH && (
          <div className="pointer-events-none absolute -top-2 -bottom-2 w-0.5 rounded bg-redpen" style={{ left: `${pct(nowSec)}%` }}>
            <span className="absolute -top-5 left-1/2 -translate-x-1/2 font-hand text-[13px] text-redpen">now</span>
          </div>
        )}
        {hover && (
          <div
            role="tooltip"
            className="pointer-events-none absolute bottom-[calc(100%+10px)] z-20 w-max max-w-[280px] -translate-x-1/2 rounded-lg border border-rule bg-sheet px-3 py-2 text-[13px] shadow-lg"
            style={{ left: Math.max(120, hover.x) }}
          >
            <span className="flex items-center gap-2 font-bold text-ink">
              <span className={`inline-block h-2.5 w-4 rounded-[3px] ${STATE_BG[hover.b.state]}`} />
              {STATES[hover.b.state].label}
              {hover.b.label ? `: ${hover.b.label}` : ""}
            </span>
            {hover.b.title && <span className="mt-0.5 block truncate text-ink-3">{hover.b.title}</span>}
            <span className="mt-0.5 block text-ink-2">
              {clockLabel(from, hover.b.start, tz)} to {clockLabel(from, hover.b.end, tz)}, <strong>{fmtDuration(hover.b.end - hover.b.start)}</strong>
            </span>
          </div>
        )}
      </div>
      <div className="relative mt-1.5 h-5 text-[12px] text-ink-3">
        {ticks.map((h) =>
          (h - startH) % 3 === 0 ? (
            <span key={h} className="absolute -translate-x-1/2 num text-[13px]" style={{ left: `${pct(h * 3600)}%` }}>
              {h === 0 || h === 24 ? "12 AM" : h === 12 ? "12 PM" : h > 12 ? `${h - 12} PM` : `${h} AM`}
            </span>
          ) : (
            <span key={h} className="absolute top-0 h-1.5 w-px bg-rule" style={{ left: `${pct(h * 3600)}%` }} />
          ),
        )}
      </div>
    </div>
  );
}

const STACK: State[] = ["study", "productive", "distraction", "neutral", "idle"];

/** Seven days as stacked columns. Study sits on the baseline so it reads against the goal line. */
export function WeekBars({
  days,
  goalSec,
}: {
  days: { key: string; label: string; totals: Totals; focus: number; isToday: boolean }[];
  goalSec: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const totals = days.map((d) => STACK.reduce((a, s) => a + (d.totals[s] ?? 0), 0));
  // Headroom above the tallest bar for its value label.
  const max = Math.max(goalSec * 1.15, ...totals.map((t) => t * 1.14), 3600);
  const H = 180;
  return (
    <div className="relative">
      <div className="relative flex items-end gap-3 border-b border-ink/40 pl-1" style={{ height: H }} onMouseLeave={() => setHover(null)}>
        <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-study/70" style={{ bottom: (goalSec / max) * H }}>
          <span className="absolute -top-6 right-0 font-hand text-[14px] text-[#1d6b31]">goal {fmtDuration(goalSec, { seconds: false })}</span>
        </div>
        {days.map((d, i) => (
          <button
            key={d.key}
            type="button"
            className="relative flex h-full flex-1 flex-col items-center justify-end focus-visible:outline-2"
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            aria-label={`${d.label}: studied ${fmtDuration(d.focus)}`}
          >
            <span className="num mb-1 text-[14px] font-bold text-ink">{d.focus > 0 ? fmtDuration(d.focus, { compact: true, seconds: false }) : ""}</span>
            <span className="flex w-full max-w-[34px] flex-col-reverse gap-[2px]">
              {STACK.map((s, si) => {
                const h = ((d.totals[s] ?? 0) / max) * H;
                if (h < 0.5) return null;
                const isTop = STACK.slice(si + 1).every((x) => ((d.totals[x] ?? 0) / max) * H < 0.5);
                return (
                  <span
                    key={s}
                    className={`block w-full ${STATE_BG[s]} ${isTop ? "rounded-t-[4px]" : ""}`}
                    style={{ height: Math.max(h - 2, 1), opacity: hover === null || hover === i ? 1 : 0.45 }}
                  />
                );
              })}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex gap-3 pl-1">
        {days.map((d) => (
          <span key={d.key} className={`flex-1 text-center text-[13px] ${d.isToday ? "font-bold text-ink" : "text-ink-3"}`}>
            {d.isToday ? "Today" : d.label}
          </span>
        ))}
      </div>
      {hover !== null && (
        <div
          role="tooltip"
          className="pointer-events-none absolute top-0 z-20 w-max rounded-lg border border-rule bg-sheet px-3 py-2 text-[13px] shadow-lg"
          style={{ left: `${Math.min(70, Math.max(0, (hover / days.length) * 100 - 6))}%` }}
        >
          <span className="block font-bold">{days[hover].isToday ? "Today" : days[hover].label}</span>
          {STACK.map((s) => (
            <span key={s} className="flex items-center justify-between gap-6 text-ink-2">
              <span className="inline-flex items-center gap-1.5">
                <span className={`inline-block h-2.5 w-4 rounded-[3px] ${STATE_BG[s]}`} />
                {STATES[s].label}
              </span>
              <span className="num">{fmtDuration(days[hover].totals[s] ?? 0, { compact: true })}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
