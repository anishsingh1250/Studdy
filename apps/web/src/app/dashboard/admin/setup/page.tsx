import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { H2 } from "@/components/ui";

export const metadata: Metadata = { title: "Setup guide" };

const SERVER = "https://studdy-five.vercel.app";

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="list-decimal space-y-3 pl-6 text-[16px] text-ink-2 marker:font-bold marker:text-ink">
      {items.map((item, i) => (
        <li key={i} className="pl-1">
          {item}
        </li>
      ))}
    </ol>
  );
}

/** Full setup guide: parent and admin preparation, installing on Mac and Windows, pairing, and troubleshooting. */
export default async function SetupGuidePage() {
  await requireAdmin();
  return (
    <div className="space-y-14">
      <div className="max-w-3xl space-y-3">
        <Link href="/dashboard/admin" className="text-[14px] font-bold text-ink-2 underline-offset-4 hover:underline">
          Back to Admin
        </Link>
        <h1 className="font-display text-[56px] font-black leading-none">Set up Studdy on a computer</h1>
        <p className="text-[17px] text-ink-2">
          Follow these steps once per child computer. The parent does the first part in the dashboard, then the computer is paired, and the child can carry on as normal.
        </p>
      </div>

      <section className="max-w-3xl space-y-4">
        <H2>1. Prepare the student in the dashboard</H2>
        <Steps
          items={[
            <>Go to <strong>Students</strong> and add the student. Write their goal in their own words (for example, &ldquo;Finish MCA, then performance marketing&rdquo;).</>,
            <>Open <strong>Settings → Parent PIN</strong> and set a PIN. You need it to pause, quit or change Studdy on that computer. Keep it private.</>,
            <>Check <strong>Study sources</strong>. These are the websites and apps that count as study, productive, wasted or other.</>,
            <>Optional: in <strong>Settings → AI</strong>, add a free Gemini key so Studdy can answer questions and judge unfamiliar windows. Saving checks the key; if it fails, the message says why.</>,
          ]}
        />
      </section>

      <section className="max-w-3xl space-y-4">
        <H2>2. Install on a Mac</H2>
        <Steps
          items={[
            <>Open the Studdy GitHub page at <code className="text-ink">github.com/anishsingh1250/Studdy/releases</code> and download the <strong>.dmg</strong> file from the newest release.</>,
            <>Open the .dmg and drag <strong>Studdy</strong> into <strong>Applications</strong>.</>,
            <>The app isn&apos;t code-signed yet, so the first time, right-click Studdy, choose <strong>Open</strong>, then <strong>Open</strong> again.</>,
            <>Go to <strong>System Settings → Privacy &amp; Security</strong> and allow Studdy under <strong>Screen Recording</strong> and <strong>Accessibility</strong>. Quit Studdy and open it again so the permissions take effect.</>,
          ]}
        />
      </section>

      <section className="max-w-3xl space-y-4">
        <H2>3. Install on Windows</H2>
        <Steps
          items={[
            <>On the same releases page, download the <strong>Setup .exe</strong> file.</>,
            <>Run it. If Windows shows a warning, choose <strong>More info</strong>, then <strong>Run anyway</strong>. The app isn&apos;t signed yet.</>,
            <>Windows doesn&apos;t expose browser addresses to apps. Studdy matches websites by the tab title instead, so keep titles descriptive (the default titles of most study sites work).</>,
          ]}
        />
        <p className="text-[14px] text-ink-3">
          If the releases page has no download yet, the builds haven&apos;t been published. Ask whoever runs Studdy to push a version tag, which builds both installers.
        </p>
      </section>

      <section className="max-w-3xl space-y-4">
        <H2>4. Pair the computer</H2>
        <Steps
          items={[
            <>In the dashboard, go to <strong>Computers</strong>, choose the student, and make a pairing code. It works for 30 minutes.</>,
            <>Open Studdy on the child&apos;s computer. Enter the server address <code className="text-ink">{SERVER}</code> and the code.</>,
            <>Studdy starts counting straight away and opens at login from now on. A small character appears on the screen and an icon in the menu bar (Mac) or system tray (Windows).</>,
          ]}
        />
      </section>

      <section className="max-w-3xl space-y-4">
        <H2>5. Check that it works</H2>
        <Steps
          items={[
            <>Open a study source, such as a PDF or a course site. Studdy shows that time as study.</>,
            <>Open something outside your study sources, such as a game or social media. That time is not counted as study.</>,
            <>On the student&apos;s page, the computer should show as <strong>Online now</strong> within about a minute.</>,
          ]}
        />
      </section>

      <section className="max-w-3xl space-y-4">
        <H2>Hiding, the PIN and pausing</H2>
        <ul className="list-disc space-y-3 pl-6 text-[16px] text-ink-2">
          <li>
            <strong>Hide:</strong> choose &ldquo;Hide Studdy for 30 minutes&rdquo; from the menu bar or tray menu. It comes back by itself after 30 minutes. To bring it back sooner, click the Studdy icon, or choose <strong>Show Studdy</strong>.
          </li>
          <li>
            <strong>The PIN</strong> protects Studdy on that computer. Without a PIN, anyone can quit Studdy, pause it, unpair it or open its settings. With a PIN, those actions ask for it. Five wrong tries lock the attempts for 60 seconds.
          </li>
          <li>
            <strong>Pause from the dashboard:</strong> on the student&apos;s page, choose <strong>Pause 30 min</strong>, <strong>Pause 1 hour</strong> or <strong>Pause until I resume</strong>. While paused, no time from that child&apos;s computer is saved.
          </li>
        </ul>
      </section>

      <section className="max-w-3xl space-y-4">
        <H2>Troubleshooting</H2>
        <ul className="list-disc space-y-3 pl-6 text-[16px] text-ink-2">
          <li><strong>Screen Recording or Accessibility is missing:</strong> allow it in System Settings, then quit and reopen Studdy.</li>
          <li><strong>The pairing code doesn&apos;t work:</strong> codes last 30 minutes. Make a new one.</li>
          <li><strong>Nothing shows on the dashboard:</strong> check the computer shows as online, and that the student&apos;s time zone is right.</li>
          <li><strong>AI doesn&apos;t answer:</strong> open Settings → AI and check the message after saving. The key must be valid, and AI must be on for the family or in the admin&apos;s shared setup.</li>
        </ul>
      </section>

      <section className="max-w-3xl space-y-4">
        <H2>For the admin</H2>
        <ul className="list-disc space-y-3 pl-6 text-[16px] text-ink-2">
          <li>Use the Admin page to switch each parent&apos;s permissions on or off, and to pause or resume any child.</li>
          <li>A shared AI key in Admin&apos;s own settings is used by every family that hasn&apos;t added one.</li>
          <li>Business demo requests appear on the Admin page. Mark them handled once you&apos;ve replied.</li>
        </ul>
      </section>
    </div>
  );
}
