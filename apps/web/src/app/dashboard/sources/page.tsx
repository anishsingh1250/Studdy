import type { Metadata } from "next";
import { can, requireUser } from "@/lib/auth";
import { getSettings, hasAiKey, listRules } from "@/lib/data";
import { AiReview } from "@/components/AiReview";
import { restorePresets } from "@/app/actions";
import { RuleForm } from "@/components/forms";
import { RuleRow } from "@/components/RuleRow";
import { Button, H2, Hl, LockedNote } from "@/components/ui";
import type { State } from "@/lib/catalog";

export const metadata: Metadata = { title: "Study sources" };

const GROUPS: { cat: State; title: string; blurb: string }[] = [
  { cat: "study", title: "Counts as study", blurb: "Time here earns focus minutes, XP and badges, as long as the student is actually there." },
  { cat: "productive", title: "Productive, not study", blurb: "Shown separately. Turn on “count productive as study” in Settings if you want it to count." },
  { cat: "distraction", title: "Wasted", blurb: "Never counts. Studdy says something, and the time shows up in pink." },
  { cat: "neutral", title: "Other", blurb: "Anything not listed anywhere is Other automatically." },
];

export default async function SourcesPage() {
  const user = await requireUser();
  const rules = await listRules(user.id);
  const { settings } = await getSettings(user.id);
  return (
    <div className="space-y-12">
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-[56px] font-black leading-none">Study sources</h1>
        <p className="text-[17px] text-ink-2">
          Studdy checks the app, window title and website in front every second. The first matching source decides whether that second is <Hl state="study">study</Hl>,{" "}
          <Hl state="productive">productive</Hl> or <Hl state="distraction">wasted</Hl>. A YouTube lecture can count as study while other videos don&apos;t.
        </p>
      </div>

      {!can(user, "sources") ? <LockedNote /> : <details className="group max-w-4xl">
        <summary className="inline-flex cursor-pointer list-none items-center rounded-lg bg-ink px-4 py-2 font-bold text-paper">Add a source</summary>
        <div className="sheet mt-4 rounded-xl p-6">
          <RuleForm />
        </div>
      </details>}

      <AiReview ownerId={user.id} aiReady={hasAiKey(settings)} />

      <div className="grid gap-12 lg:grid-cols-2">
        {GROUPS.map((g) => {
          const list = rules.filter((r) => r.category === g.cat);
          return (
            <section key={g.cat}>
              <H2 aside={<span className="text-[14px] text-ink-3">{list.length}</span>}>{g.title}</H2>
              <p className="mb-3 text-[14px] text-ink-3">{g.blurb}</p>
              {list.length === 0 ? (
                <p className="text-[14px] text-ink-3">None yet.</p>
              ) : (
                <ul className="ruled border-y border-rule">
                  {list.map((r) => (
                    <RuleRow key={r.id} rule={r} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <form action={restorePresets}>
        <Button variant="ghost">Restore any deleted built-in sources</Button>
      </form>
    </div>
  );
}
