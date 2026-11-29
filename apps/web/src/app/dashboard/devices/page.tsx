import type { Metadata } from "next";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import { getSettings, isLive, listDevices, listStudents } from "@/lib/data";
import { revokeDevice } from "@/app/actions";
import { PairDevice } from "@/components/forms";
import { H2, Notice } from "@/components/ui";
import { timeAgo } from "@/lib/time";

export const metadata: Metadata = { title: "Computers" };

export default async function DevicesPage({ searchParams }: PageProps<"/dashboard/devices">) {
  const user = await requireUser();
  const sp = await searchParams;
  const students = (await listStudents(user.id)).filter((s) => !s.is_demo);
  const devices = await listDevices(students.map((s) => s.id));
  const { settings } = await getSettings(user.id);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const serverUrl = `${proto}://${host}`;
  const defaultStudent = typeof sp.student === "string" ? sp.student : undefined;

  return (
    <div className="space-y-12">
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-[56px] font-black leading-none">Computers</h1>
        <p className="text-[17px] text-ink-2">
          Install the Studdy app on the student&apos;s Mac, then pair it with a one-time code. Studdy lives in the menu bar and as a little orb on the screen.
        </p>
      </div>

      {!settings.pin && (
        <Notice>
          Set a parent PIN in Settings before handing the computer back. Without it, anyone can quit Studdy.
        </Notice>
      )}

      <section className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <H2>Pair a computer</H2>
          <PairDevice students={students.map((s) => ({ id: s.id, name: s.name }))} defaultStudentId={defaultStudent} serverUrl={serverUrl} />
        </div>
        <div className="space-y-3 text-[15px] text-ink-2">
          <H2>Set up the student&apos;s Mac</H2>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Run the agent: <code className="rounded bg-sheet px-1.5 py-0.5 text-[13px] text-ink">npm run agent</code> from the project folder, or open the packaged <strong>Studdy.app</strong>.
            </li>
            <li>Enter the server address and the pairing code.</li>
            <li>
              Allow <strong>Screen Recording</strong> (to read window titles and take screenshots) and <strong>Accessibility</strong> (to read the browser&apos;s address). macOS asks once per app.
            </li>
            <li>Leave it running. It starts again automatically after a restart.</li>
          </ol>
        </div>
      </section>

      <section>
        <H2>Paired computers</H2>
        {devices.length === 0 ? (
          <p className="text-ink-3">None yet.</p>
        ) : (
          <ul className="ruled border-y border-rule">
            {devices.map((d) => {
              const st = students.find((s) => s.id === d.student_id);
              const live = isLive(d);
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
                  <span className={`inline-block h-2.5 w-2.5 rounded-full ${live ? "live-dot bg-study" : "bg-other"}`} />
                  <div className="min-w-[200px] flex-1">
                    <p className="font-bold">
                      {d.name} <span className="font-normal text-ink-3">for {st?.name ?? "?"}</span>
                    </p>
                    <p className="text-[13px] text-ink-3">
                      {d.platform ?? "unknown system"}, app {d.agent_version ?? "?"}, {live ? "online now" : `last seen ${timeAgo(d.last_seen_at)}`}
                      {d.live?.permissions?.screen && d.live.permissions.screen !== "granted" ? ", Screen Recording is off" : ""}
                    </p>
                  </div>
                  <form action={revokeDevice}>
                    <input type="hidden" name="id" value={d.id} />
                    <button className="text-[14px] font-bold text-ink-3 hover:text-redpen">Unpair</button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
