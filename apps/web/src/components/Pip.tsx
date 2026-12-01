import { pipoSVG } from "@/lib/pipo-svg";

export type PipMood = "study" | "productive" | "distraction" | "idle" | "neutral" | "paused" | "celebrate" | "happy" | "pouty" | "annoyed";

/** Pipo, Studdy's baby pet. The same drawing as the desktop app (see lib/pipo-svg.ts). */
export function Pip({ mood = "study", size = 96, className = "", title }: { mood?: PipMood; size?: number; className?: string; title?: string }) {
  return (
    <span
      role="img"
      aria-label={title ?? `Pipo looks ${mood}`}
      className={`inline-block leading-none ${className}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: pipoSVG(mood, size) }}
    />
  );
}
