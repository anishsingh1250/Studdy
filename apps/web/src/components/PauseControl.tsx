import { pauseStudent } from "@/app/actions";

/** "Paused until …" when a pause is running, otherwise null. */
export function pausedText(pausedUntil: Date | string | null) {
  if (!pausedUntil) return null;
  const t = new Date(pausedUntil);
  if (t.getTime() <= Date.now()) return null;
  if (t.getFullYear() > 9000) return "Paused until you resume";
  return `Paused until ${t.toLocaleString("en-IN", { hour: "numeric", minute: "2-digit", day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}`;
}

function Act({ id, minutes, text }: { id: string; minutes: number; text: string }) {
  return (
    <form action={pauseStudent}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="minutes" value={minutes} />
      <button className="rounded-md border border-rule px-2.5 py-1 font-bold text-ink-2 hover:border-ink-3 hover:text-ink">{text}</button>
    </form>
  );
}

/** Parent controls for one child's tracking. Time is not saved while paused. */
export function PauseControl({ id, pausedUntil, canControl = true }: { id: string; pausedUntil: Date | string | null; canControl?: boolean }) {
  const label = pausedText(pausedUntil);
  if (!canControl) return label ? <p className="text-[14px] font-bold text-ink">{label}</p> : null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-[14px]">
      {label ? (
        <>
          <span className="font-bold text-ink">{label}.</span>
          <Act id={id} minutes={0} text="Resume now" />
        </>
      ) : (
        <>
          <span className="text-ink-3">Tracking on.</span>
          <Act id={id} minutes={30} text="Pause 30 min" />
          <Act id={id} minutes={60} text="Pause 1 hour" />
          <Act id={id} minutes={-1} text="Pause until I resume" />
        </>
      )}
    </div>
  );
}
