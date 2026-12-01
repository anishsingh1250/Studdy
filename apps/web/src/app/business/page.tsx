import Link from "next/link";
import type { Metadata } from "next";
import { Pip } from "@/components/Pip";
import { BusinessForm } from "@/components/forms";
import { H2 } from "@/components/ui";

export const metadata: Metadata = {
  title: "Studdy for teams",
  description: "Verified work sessions and job-relevant focus for distributed teams. Consent-based, employee-visible, and easy to switch off.",
};

const STEPS = [
  { title: "Set each role's tools", body: "Pick the apps, websites and documents that matter for a job profile: a support agent's helpdesk, a marketer's ad manager, a developer's repo. Everything else is simply 'Other'." },
  { title: "Employees opt in", body: "Each person installs Studdy on their own computer and sees exactly what it records. Nobody is tracked without installing it, and they can pause it at any time." },
  { title: "The company sees the day", body: "Daily attendance from verified work sessions, time in role tools, and which apps and sites were used. Screenshots stay off unless the company turns them on." },
];

const PRINCIPLES = [
  "Visible to the employee. Every person can see their own day, exactly what was recorded, and when it was paused.",
  "No keystroke logging. Studdy records which app or website is in front and for how long, not what is typed.",
  "Screenshots and timelapses are optional and can be switched off for the whole company.",
  "Idle time is shown separately from work time, so a break is never counted as focused work.",
];

export default function BusinessPage() {
  return (
    <div className="min-h-full">
      <header className="border-b border-rule bg-paper/85">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/business" className="flex items-center gap-2">
            <Pip size={34} mood="study" title="Studdy" />
            <span className="font-display text-[28px] font-black leading-none">Studdy</span>
            <span className="ml-1 text-[15px] text-ink-3">for teams</span>
          </Link>
          <Link href="/login" className="text-[15px] font-bold text-ink-2 underline-offset-4 hover:text-ink hover:underline">
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-20 px-5 py-14">
        <section className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-start">
          <div className="space-y-6">
            <h1 className="font-display text-[56px] font-black leading-[0.95] sm:text-[68px]">Verified work sessions, without the surveillance.</h1>
            <p className="max-w-xl text-[18px] text-ink-2">
              Studdy helps distributed and hybrid teams confirm that focused work happened, and that it happened in the tools the role needs. Employees keep control of their own data.
            </p>
            <div className="flex flex-wrap gap-3">
              <a href="/business/signup" className="inline-flex items-center rounded-lg bg-ink px-5 py-2.5 font-bold text-paper">
                Create a company account
              </a>
              <a href="#request" className="inline-flex items-center rounded-lg border border-rule px-5 py-2.5 font-bold text-ink hover:border-ink-3">
                Request a demo
              </a>
              <a href="#how" className="inline-flex items-center rounded-lg border border-rule px-5 py-2.5 font-bold text-ink hover:border-ink-3">
                How it works
              </a>
            </div>
          </div>
          <div className="sheet rounded-xl p-6">
            <H2>What a manager sees</H2>
            <dl className="mt-2 grid grid-cols-2 gap-4">
              {[
                ["Verified work time", "6h 42m"],
                ["In role-relevant tools", "81%"],
                ["Sessions today", "4"],
                ["Paused by employee", "25m"],
              ].map(([k, v]) => (
                <div key={k} className="border-t-2 border-ink/80 pt-2">
                  <dt className="text-[13px] text-ink-2">{k}</dt>
                  <dd className="num text-[30px] font-bold leading-tight">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[13px] text-ink-3">Illustrative numbers. Real figures come from each team&apos;s own sessions.</p>
          </div>
        </section>

        <section id="how" className="space-y-8">
          <H2>How it works</H2>
          <ol className="grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="space-y-2 border-t-2 border-ink/80 pt-4">
                <p className="text-[14px] font-bold text-ink-3">Step {i + 1}</p>
                <h3 className="font-display text-[26px] font-black leading-tight">{s.title}</h3>
                <p className="text-[15px] text-ink-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-10 lg:grid-cols-2">
          <div className="space-y-4">
            <H2>Built on trust</H2>
            <ul className="space-y-3">
              {PRINCIPLES.map((p) => (
                <li key={p} className="border-l-2 border-ink/30 pl-4 text-[16px] text-ink-2">
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-4">
            <H2>What you get</H2>
            <ul className="space-y-3 text-[16px] text-ink-2">
              <li>Verified work sessions with start and end times, and time split by app and website. Available now.</li>
              <li>Work tools (Google Workspace, Slack, GitHub, Figma, CRMs, ads managers and more), editable per company. Available now.</li>
              <li>Daily attendance (present, partial, absent) with first and last activity and a CSV export. Available now. Manager summaries per team: in progress.</li>
              <li>Company-wide controls for what is recorded and what can be switched off. Available now for screenshots and recordings.</li>
            </ul>
          </div>
        </section>

        <section id="request" className="space-y-6 scroll-mt-10">
          <div className="max-w-2xl space-y-3">
            <H2>Request a demo</H2>
            <p className="text-[16px] text-ink-2">Tell us about your team and what you want to check. We&apos;ll reply to your work email.</p>
          </div>
          <div className="sheet max-w-3xl rounded-xl p-6">
            <BusinessForm />
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-4 px-5 py-6 text-[14px] text-ink-3">
          <span>Studdy for teams. Beta.</span>
          <span>Parents and students: studdy-five.vercel.app</span>
        </div>
      </footer>
    </div>
  );
}
