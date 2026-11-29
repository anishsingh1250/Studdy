import Link from "next/link";
import { HeroDemo } from "@/components/HeroDemo";
import { Pip } from "@/components/Pip";
import { Hl, LinkButton, Stamp, Swatch } from "@/components/ui";
import type { BadgeKey, State } from "@/lib/catalog";

const RULES: { what: string; detail: string; state: State; verdict: string }[] = [
  { what: "pw.live", detail: "Rotational Motion, One Shot", state: "study", verdict: "Study" },
  { what: "Organic Chemistry Notes.pdf", detail: "scrolling every few seconds", state: "study", verdict: "Study" },
  { what: "Same PDF", detail: "no scroll, no keys for 3 minutes", state: "idle", verdict: "Idle, clock pauses" },
  { what: "youtube.com", detail: "“Limits full chapter, JEE Maths”", state: "study", verdict: "Study" },
  { what: "youtube.com", detail: "“Minecraft but every block is random”", state: "distraction", verdict: "Wasted" },
  { what: "instagram.com", detail: "Reels", state: "distraction", verdict: "Wasted, Studdy speaks up" },
  { what: "Finder", detail: "looking for a file", state: "neutral", verdict: "Other" },
];

const BADGE_ROW: BadgeKey[] = ["locked_in", "hour_power", "deep_diver", "monk_mode", "clean_sheet", "goal_crusher"];

export default function Home() {
  return (
    <div className="min-h-full">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2">
          <Pip size={36} />
          <span className="font-display text-[30px] font-black leading-none">Studdy</span>
        </Link>
        <nav className="flex items-center gap-5 text-[15px] font-bold">
          <Link href="/leaderboard" className="text-ink-2 hover:text-ink">
            Leaderboard
          </Link>
          <Link href="/login" className="text-ink-2 hover:text-ink">
            Sign in
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-8 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <h1 className="font-display text-[clamp(64px,9vw,118px)] font-black leading-[0.86] tracking-[-0.005em]">
              Only real study counts.
            </h1>
            <p className="mt-6 max-w-[34rem] text-[19px] leading-relaxed text-ink-2">
              Studdy sits on the student&apos;s computer and checks what&apos;s in front, every second. Time on Physics Wallah, TuteDude or your PDF notes gets clocked. Instagram and random YouTube don&apos;t. Walk away and the clock stops.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/setup" className="px-6 py-3 text-[17px]">
                Set up for my child
              </LinkButton>
              <LinkButton href="/leaderboard" variant="ghost" className="px-6 py-3 text-[17px]">
                See the merit list
              </LinkButton>
            </div>
          </div>
          <HeroDemo />
        </section>

        <section className="border-y border-rule bg-sheet/60">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="space-y-4">
              <h2 className="font-display text-[48px] font-black leading-[0.95]">How Studdy decides</h2>
              <p className="text-[17px] text-ink-2">
                You choose the study sources. Studdy reads the app, the window title and the web address, and checks that someone is actually scrolling, typing or watching. No keystrokes are recorded, only whether there was input.
              </p>
              <p className="font-hand text-[20px] text-ink">Video lectures get a “still there?” nudge instead of an instant pause.</p>
            </div>
            <ul className="margin-page ruled border-y border-rule">
              {RULES.map((r, i) => (
                <li key={i} className="relative grid grid-cols-[1fr_auto] items-baseline gap-4 py-3">
                  <span className="absolute -left-[5.25rem] top-3 w-[4.25rem] text-right text-[14px] text-ink-3 num max-sm:hidden">
                    {["4:02", "4:31", "4:58", "5:10", "5:41", "5:44", "5:52"][i]} PM
                  </span>
                  <span className="min-w-0">
                    <strong className="font-bold">{r.what}</strong>
                    <span className="block truncate text-[14px] text-ink-3">{r.detail}</span>
                  </span>
                  <span className="flex items-center gap-2 text-[15px] font-bold">
                    <Swatch state={r.state} />
                    {r.verdict}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-center">
            <div className="space-y-4">
              <h2 className="font-display text-[48px] font-black leading-[0.95]">Stamps for staying locked in</h2>
              <p className="text-[17px] text-ink-2">
                Thirty unbroken minutes earns <Hl state="study">Locked In</Hl>. Two hours earns Deep Diver. Breaks under 90 seconds don&apos;t break the streak; a detour to Instagram does. Every focused minute is 1 XP, from Rookie up to Topper and Legend.
              </p>
              <p className="text-[17px] text-ink-2">The merit list ranks students by real study time, so friends can race each other through the week.</p>
            </div>
            <div className="flex flex-wrap justify-center gap-x-3 gap-y-6">
              {BADGE_ROW.map((b, i) => (
                <Stamp key={b} badge={b} count={[3, 2, 1, 1, 4, 2][i]} rotate={[-8, 6, -4, 9, -6, 4][i]} />
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-rule bg-sheet/60">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-3">
            <div>
              <h3 className="font-display text-[30px] font-extrabold leading-none">Proof, not guesswork</h3>
              <p className="mt-3 text-[16px] text-ink-2">
                A second-by-second log of every app and site. Optional screenshots, a timelapse of each session, or full recordings saved to this computer or Cloudinary.
              </p>
            </div>
            <div>
              <h3 className="font-display text-[30px] font-extrabold leading-none">Locked with your PIN</h3>
              <p className="mt-3 text-[16px] text-ink-2">
                Pausing or quitting Studdy needs the parent PIN. If it gets force-closed anyway, the gap shows up in your notes in red pen.
              </p>
              <p className="mt-3 font-hand text-[18px] leading-snug text-redpen">Studdy was force-quit at 4:12 PM and came back at 5:30 PM.</p>
            </div>
            <div>
              <h3 className="font-display text-[30px] font-extrabold leading-none">Not just for studying</h3>
              <p className="mt-3 text-[16px] text-ink-2">
                The same clock will time workouts and practice from a webcam or room camera: reps, positions and active minutes. Study mode comes first.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-[14px] text-ink-3">
        <span>Studdy beta</span>
        <Link href="/dashboard" className="font-bold text-ink-2 underline underline-offset-4">
          Parent dashboard
        </Link>
      </footer>
    </div>
  );
}
