import type { Block } from "./charts";
import { STATE_BG } from "./ui";

/** Compact, non-interactive version of the day ruler for list rows (6 AM → midnight). */
export function MiniRuler({ blocks }: { blocks: Block[] }) {
  const start = 6 * 3600;
  const span = 18 * 3600;
  return (
    <div className="relative h-3.5 w-full" aria-hidden>
      <div className="absolute inset-x-0 top-1/2 h-px bg-rule" />
      {blocks
        .filter((b) => b.end > start && b.state !== "paused")
        .map((b, i) => {
          const left = ((Math.max(b.start, start) - start) / span) * 100;
          const width = Math.max(((b.end - Math.max(b.start, start)) / span) * 100, 0.25);
          return <span key={i} className={`absolute inset-y-0 rounded-[2px] ${STATE_BG[b.state]}`} style={{ left: `${left}%`, width: `${width}%` }} />;
        })}
    </div>
  );
}
