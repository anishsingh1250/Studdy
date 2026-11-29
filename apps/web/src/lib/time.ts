/** Time helpers that respect the student's own timezone (e.g. Asia/Kolkata). */

function partsIn(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: get("weekday"),
  };
}

function offsetMs(date: Date, tz: string) {
  const p = partsIn(date, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** UTC instant of local midnight (in tz) for the day containing `date`, shifted by `addDays`. */
export function dayStart(date: Date, tz: string, addDays = 0): Date {
  const p = partsIn(date, tz);
  const guess = Date.UTC(p.year, p.month - 1, p.day + addDays, 0, 0, 0);
  let ts = guess - offsetMs(new Date(guess), tz);
  const second = offsetMs(new Date(ts), tz);
  if (guess - second !== ts) ts = guess - second;
  return new Date(ts);
}

export function dayKey(date: Date, tz: string): string {
  const p = partsIn(date, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function localHour(date: Date, tz: string): number {
  const p = partsIn(date, tz);
  return p.hour + p.minute / 60;
}

export function weekdayShort(date: Date, tz: string): string {
  return partsIn(date, tz).weekday;
}

export function fmtClock(date: Date | string, tz: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: tz,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

export function fmtDate(date: Date | string, tz: string, opts?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: tz, day: "numeric", month: "short", ...opts }).format(
    new Date(date),
  );
}

/** 2h 14m 08s — exact to the second, the way Studdy always shows time. */
export function fmtDuration(totalSec: number, opts: { seconds?: boolean; compact?: boolean } = {}): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const showSec = opts.seconds ?? true;
  if (opts.compact) {
    if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
    if (m > 0) return showSec ? `${m}m ${String(sec).padStart(2, "0")}s` : `${m}m`;
    return `${sec}s`;
  }
  const parts: string[] = [];
  if (h > 0) parts.push(`${h}h`);
  if (h > 0 || m > 0) parts.push(`${h > 0 ? String(m).padStart(2, "0") : m}m`);
  if (showSec) parts.push(`${h > 0 || m > 0 ? String(sec).padStart(2, "0") : sec}s`);
  return parts.join(" ") || "0s";
}

/** 02:14:08 stopwatch style. */
export function fmtStopwatch(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function timeAgo(date: Date | string | null | undefined): string {
  if (!date) return "never";
  const diff = (Date.now() - new Date(date).getTime()) / 1000;
  if (diff < 45) return "just now";
  if (diff < 3600) return `${Math.round(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)} h ago`;
  return `${Math.round(diff / 86400)} days ago`;
}
