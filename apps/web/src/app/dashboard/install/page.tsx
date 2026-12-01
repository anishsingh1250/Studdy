import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { listStudents } from "@/lib/data";
import { words } from "@/lib/catalog";
import { PairDevice } from "@/components/forms";
import { H2 } from "@/components/ui";

export const metadata: Metadata = { title: "Install Studdy" };

function Download({ href, title, sub }: { href: string; title: string; sub: string }) {
  return (
    <a href={href} className="sheet flex min-w-[240px] flex-1 flex-col gap-1 rounded-xl border-2 border-ink/80 p-5 hover:bg-paper">
      <span className="font-display text-[28px] font-black leading-none">{title}</span>
      <span className="text-[14px] text-ink-2">{sub}</span>
      <span className="mt-2 inline-flex w-fit rounded-lg bg-ink px-4 py-2 font-bold text-paper">Download</span>
    </a>
  );
}

/** Everything a parent or company needs to put Studdy on a computer, in order. */
export default async function InstallPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  if (user.admin_only) redirect("/dashboard/admin/setup");
  const business = user.account_type === "business";
  const w = words(business);
  const sp = await searchParams;
  const students = (await listStudents(user.id)).filter((s) => !s.is_demo);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const serverUrl = `${proto}://${host}`;

  return (
    <div className="space-y-14">
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-[56px] font-black leading-none">Install Studdy</h1>
        <p className="text-[17px] text-ink-2">
          Four steps on {business ? "each employee's" : "your child's"} computer. It takes about five minutes, and you only do it once per computer.
        </p>
      </div>

      <section className="space-y-4">
        <H2>1. Download the app on {business ? "their" : "your child's"} computer</H2>
        <div className="flex flex-wrap gap-4">
          <Download href="/download/mac" title="Mac" sub="Apple Silicon Macs (M1 or newer)" />
          <Download href="/download/windows" title="Windows" sub="Windows 10 and 11" />
        </div>
        <ul className="max-w-3xl list-disc space-y-2 pl-6 text-[15px] text-ink-2">
          <li>
            <strong>Mac:</strong> open the downloaded file, drag Studdy into Applications, then right-click Studdy and choose <strong>Open</strong> (only the first time).
          </li>
          <li>
            <strong>Windows:</strong> run the installer. If a blue warning appears, choose <strong>More info</strong>, then <strong>Run anyway</strong> (only the first time).
          </li>
        </ul>
      </section>

      <section className="max-w-3xl space-y-4">
        <H2>2. Activate it</H2>
        <p className="text-[15px] text-ink-2">
          Choose the {w.person} and make a code. On their computer, Studdy asks for the server address and this code. The code works for 30 minutes.
        </p>
        {students.length === 0 ? (
          <p className="text-[15px]">
            First{" "}
            <Link href="/dashboard" className="font-bold underline underline-offset-4">
              add {business ? "an employee" : "a student"}
            </Link>
            , then come back here.
          </p>
        ) : (
          <div className="sheet rounded-xl p-6">
            <PairDevice students={students.map((s) => ({ id: s.id, name: s.name }))} defaultStudentId={typeof sp.student === "string" ? sp.student : students[0].id} serverUrl={serverUrl} />
          </div>
        )}
      </section>

      <section className="max-w-3xl space-y-4">
        <H2>3. Allow it to see the screen (Mac only)</H2>
        <p className="text-[15px] text-ink-2">
          Studdy asks for two permissions. Open <strong>System Settings → Privacy &amp; Security</strong>, turn Studdy on under <strong>Screen Recording</strong> and{" "}
          <strong>Accessibility</strong>, then quit and reopen Studdy. Without them it can only see app names, not which website is open.
        </p>
      </section>

      <section className="max-w-3xl space-y-4">
        <H2>4. You&apos;re done</H2>
        <ul className="list-disc space-y-2 pl-6 text-[15px] text-ink-2">
          <li>A small robot appears in the corner, with an icon in the menu bar (Mac) or system tray (Windows). It starts the clock only on the {w.sources.toLowerCase()} you chose.</li>
          <li>
            {business ? "Employees" : "Your child"} can click the robot, then <strong>My page</strong>, to see their own time, badges and the leaderboard. That page never shows your account or settings.
          </li>
          <li>
            <strong>Don&apos;t sign in to this dashboard on {business ? "their" : "your child's"} computer.</strong> Use your own phone or laptop.
          </li>
          <li>They can hide the robot for 30 minutes or mute it for an hour. Quitting, pausing or unpairing needs your parent PIN (set it in Settings).</li>
        </ul>
      </section>
    </div>
  );
}
