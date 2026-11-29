"use client";

import { useEffect, useRef, useState } from "react";
import { Pip, type PipMood } from "./Pip";
import { STATE_BG } from "./ui";
import { fmtStopwatch } from "@/lib/time";
import type { State } from "@/lib/catalog";

type Tab = { key: string; site: string; title: string; state: State; say: string; idle?: boolean };

const TABS: Tab[] = [
  { key: "pw", site: "pw.live", title: "Rotational Motion | One Shot", state: "study", say: "Physics Wallah. Clock's running." },
  { key: "ig", site: "instagram.com", title: "Reels", state: "distraction", say: "Instagram? That's not on the plan." },
  { key: "pdf", site: "Preview", title: "Organic Chemistry Notes.pdf", state: "study", say: "Notes count. Keep scrolling." },
  { key: "away", site: "Preview", title: "Organic Chemistry Notes.pdf", state: "idle", say: "No scrolling for 3 minutes. Pausing.", idle: true },
  { key: "yt", site: "youtube.com", title: "Limits full chapter | JEE Maths", state: "study", say: "A JEE lecture on YouTube. That counts." },
  { key: "yt2", site: "youtube.com", title: "Minecraft but every block is random", state: "distraction", say: "Same site, not a lecture. Wasted." },
];

const MOOD: Record<State, PipMood> = { study: "study", productive: "productive", distraction: "distraction", neutral: "neutral", idle: "idle", paused: "paused" };

/** A pretend screen: the tab in front changes and Studdy decides, second by second, what counts. */
export function HeroDemo() {
  const [idx, setIdx] = useState(0);
  const [auto, setAuto] = useState(true);
  const [study, setStudy] = useState(42 * 60 + 13);
  const [wasted, setWasted] = useState(3 * 60 + 20);
  const [strokes, setStrokes] = useState<{ state: State; w: number }[]>([
    { state: "study", w: 14 },
    { state: "distraction", w: 3 },
    { state: "study", w: 9 },
  ]);
  const tab = TABS[idx];
  const tabRef = useRef(tab);
  useEffect(() => {
    tabRef.current = tab;
  }, [tab]);

  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % TABS.length), 3600);
    return () => clearInterval(t);
  }, [auto]);

  useEffect(() => {
    const t = setInterval(() => {
      const s = tabRef.current.state;
      if (s === "study") setStudy((v) => v + 1);
      if (s === "distraction") setWasted((v) => v + 1);
      setStrokes((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.state === s) next[next.length - 1] = { ...last, w: last.w + 0.35 };
        else next.push({ state: s, w: 0.35 });
        let total = next.reduce((a, b) => a + b.w, 0);
        while (total > 60 && next.length > 1) {
          total -= next[0].w;
          next.shift();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const total = strokes.reduce((a, b) => a + b.w, 0);
  return (
    <div className="relative">
      <div className="sheet overflow-hidden rounded-xl">
        <div className="flex items-center gap-1.5 border-b border-rule bg-[#edf1f7] px-3 pt-2.5">
          <span className="mr-2 flex gap-1.5" aria-hidden>
            <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          </span>
          <div role="tablist" aria-label="Pretend browser tabs" className="flex min-w-0 gap-1 overflow-x-auto">
            {TABS.filter((t) => !t.idle).map((t) => {
              const active = tab.key === t.key || (tab.idle && t.key === "pdf");
              return (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setAuto(false);
                    setIdx(TABS.indexOf(t));
                  }}
                  className={`max-w-[150px] shrink-0 truncate rounded-t-lg px-3 py-1.5 text-left text-[12px] ${active ? "bg-sheet font-bold text-ink" : "text-ink-3 hover:text-ink"}`}
                >
                  {t.site === "Preview" ? "Notes.pdf" : t.site}
                </button>
              );
            })}
          </div>
        </div>
        <div className="relative h-[230px] px-6 py-5">
          <p className="text-[12px] text-ink-3">{tab.site}</p>
          <p className="mt-1 font-display text-[30px] font-extrabold leading-tight">{tab.title}</p>
          <div className="mt-4 space-y-2" aria-hidden>
            <div className={`h-2.5 w-[85%] rounded ${tab.state === "distraction" ? "bg-wasted/25" : "bg-ink/10"}`} />
            <div className={`h-2.5 w-[70%] rounded ${tab.state === "distraction" ? "bg-wasted/25" : "bg-ink/10"}`} />
            <div className={`h-2.5 w-[78%] rounded ${tab.state === "distraction" ? "bg-wasted/25" : "bg-ink/10"}`} />
            <div className={`h-2.5 w-[40%] rounded ${tab.state === "distraction" ? "bg-wasted/25" : "bg-ink/10"}`} />
          </div>
          <div className="absolute bottom-4 right-4 flex items-end gap-2">
            <p className="max-w-[210px] rounded-2xl rounded-br-sm border border-rule bg-sheet px-3 py-2 font-hand text-[17px] leading-snug shadow-md" aria-live="polite">
              {tab.say}
            </p>
            <Pip key={tab.key} mood={MOOD[tab.state]} size={72} />
          </div>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-6">
        <div className="border-t-2 border-ink pt-2">
          <p className="text-[14px] text-ink-2">Study today</p>
          <p className="num text-[40px] font-black leading-none">{fmtStopwatch(study)}</p>
        </div>
        <div className="border-t-2 border-ink pt-2">
          <p className="text-[14px] text-ink-2">Wasted today</p>
          <p className="num text-[40px] font-black leading-none text-ink">{fmtStopwatch(wasted)}</p>
        </div>
      </div>
      <div className="relative mt-4 flex h-6 gap-[2px]" aria-hidden>
        {strokes.map((s, i) => (
          <span key={i} className={`block h-full rounded-[4px] ${STATE_BG[s.state]}`} style={{ width: `${(s.w / Math.max(total, 1)) * 100}%`, transform: "skewX(-4deg)" }} />
        ))}
      </div>
    </div>
  );
}
