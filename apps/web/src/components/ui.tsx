import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { BADGES, STATES, type BadgeKey, type State } from "@/lib/catalog";
import { fmtDuration } from "@/lib/time";

const BTN = {
  primary: "bg-ink text-paper hover:bg-[#2a3360] border border-ink",
  ghost: "bg-sheet text-ink border border-rule hover:border-ink-3",
  danger: "bg-sheet text-redpen border border-rule hover:border-redpen",
  quiet: "bg-transparent text-ink-2 hover:text-ink border border-transparent underline-offset-4 hover:underline",
} as const;

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof BTN }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-[15px] font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${BTN[variant]} ${className}`}
      {...props}
    />
  );
}

export function LinkButton({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof BTN }) {
  return (
    <Link
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-[15px] font-bold transition-colors ${BTN[variant]} ${className}`}
      {...props}
    />
  );
}

export function Hl({ state, children, className = "" }: { state: State; children: ReactNode; className?: string }) {
  return (
    <span className={`hl ${className}`} style={{ "--hl": `var(--hl-${state})` } as CSSProperties}>
      {children}
    </span>
  );
}

export const STATE_BG: Record<State, string> = {
  study: "bg-study",
  productive: "bg-productive",
  distraction: "bg-wasted tex-distraction",
  neutral: "bg-other tex-neutral",
  idle: "bg-idle",
  paused: "bg-[#c9ced8] tex-paused",
};

export function Swatch({ state, className = "" }: { state: State; className?: string }) {
  return <span aria-hidden className={`inline-block h-3 w-5 shrink-0 rounded-[3px] ${STATE_BG[state]} ${className}`} />;
}

export function Legend({ states }: { states: State[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-2">
      {states.map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5">
          <Swatch state={s} />
          {STATES[s].label}
        </li>
      ))}
    </ul>
  );
}

export function H2({ children, aside, id }: { children: ReactNode; aside?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <h2 id={id} className="font-display text-[28px] font-extrabold leading-none tracking-[0.005em]">
        {children}
      </h2>
      {aside}
    </div>
  );
}

/** Rubber-stamp badge. Earned stamps are inked; locked ones are a faint pencil outline. */
export function Stamp({ badge, count = 0, size = 76, rotate = -8 }: { badge: BadgeKey; count?: number; size?: number; rotate?: number }) {
  const b = BADGES[badge];
  const earned = count > 0;
  return (
    <figure className="flex w-[104px] flex-col items-center gap-1.5 text-center" title={`${b.name}: ${b.desc}`}>
      <div
        className={earned ? "stamp" : ""}
        style={{ width: size, height: size, transform: `rotate(${earned ? rotate : 0}deg)` }}
      >
        <div
          className="flex h-full w-full items-center justify-center rounded-full"
          style={{
            border: earned ? "3px solid currentColor" : "2px dashed var(--color-rule)",
            boxShadow: earned ? "inset 0 0 0 3px var(--color-sheet), inset 0 0 0 5px currentColor" : undefined,
            opacity: earned ? 0.92 : 1,
          }}
        >
          <span className="text-[30px] leading-none" style={{ filter: earned ? "none" : "grayscale(1) opacity(0.35)" }}>
            {b.emoji}
          </span>
        </div>
      </div>
      <figcaption className="leading-tight">
        <span className={`block font-display text-[17px] font-bold ${earned ? "text-ink" : "text-ink-3"}`}>{b.name}</span>
        <span className="block text-[12px] text-ink-3">{earned ? `earned ×${count}` : b.desc}</span>
      </figcaption>
    </figure>
  );
}

export function Duration({ sec, className = "" }: { sec: number; className?: string }) {
  return <span className={`num ${className}`}>{fmtDuration(sec)}</span>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[14px] font-bold text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[13px] text-ink-3">{hint}</span>}
    </label>
  );
}

export function Toggle({ name, defaultChecked, label, hint }: { name: string; defaultChecked?: boolean; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span
        aria-hidden
        className="relative mt-0.5 h-6 w-10 shrink-0 rounded-full border border-rule bg-[#e4e9f1] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-[18px] after:w-[18px] after:rounded-full after:bg-sheet after:shadow after:transition-transform peer-checked:bg-study peer-checked:after:translate-x-4 peer-focus-visible:outline-2 peer-focus-visible:outline-stamp"
      />
      <span>
        <span className="block text-[15px] font-bold">{label}</span>
        {hint && <span className="block text-[13px] text-ink-3">{hint}</span>}
      </span>
    </label>
  );
}

export function LockedNote({ children }: { children?: ReactNode }) {
  return <Notice tone="info">{children ?? "Your Studdy admin has turned this off for your account. Ask them if you need it changed."}</Notice>;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "ok"; children: ReactNode }) {
  const cls =
    tone === "error"
      ? "border-redpen/40 text-redpen"
      : tone === "ok"
        ? "border-study/40 text-[#1d6b31]"
        : "border-rule text-ink-2";
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-lg border bg-sheet px-3 py-2 text-[14px] ${cls}`}>
      {children}
    </p>
  );
}
