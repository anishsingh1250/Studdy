import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { cloudinaryEnvReady, platformStorage } from "@/lib/platform";
import { setMediaHidden, setPlatformStorage } from "@/app/actions";
import { timeAgo } from "@/lib/time";
import { H2 } from "@/components/ui";

export const metadata: Metadata = { title: "Files and storage" };

type Row = {
  id: string;
  kind: string;
  provider: string;
  captured_at: Date;
  hidden: boolean;
  label: string | null;
  bytes: number | null;
  student: string;
  owner_id: string;
  owner: string;
  company_name: string | null;
};

/** Every screenshot, timelapse and recording on the server, where they're stored, and who may see each one. */
export default async function MediaAdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const owner = typeof sp.owner === "string" && /^[0-9a-f-]{36}$/i.test(sp.owner) ? sp.owner : null;
  const [storage, rows, totals, owners] = await Promise.all([
    platformStorage(),
    q<Row>(
      `SELECT m.id, m.kind, m.provider, m.captured_at, m.hidden, m.label, m.bytes, s.name AS student, u.id AS owner_id, u.name AS owner, u.company_name
       FROM media m JOIN students s ON s.id = m.student_id JOIN users u ON u.id = s.owner_id
       ${owner ? "WHERE u.id = $1" : ""} ORDER BY m.captured_at DESC LIMIT 120`,
      owner ? [owner] : [],
    ),
    q<{ provider: string; n: number; mb: number }>(`SELECT provider, count(*)::int AS n, COALESCE(sum(bytes), 0)::float8 / 1048576 AS mb FROM media GROUP BY provider ORDER BY n DESC`),
    q<{ id: string; label: string }>(
      `SELECT DISTINCT u.id, COALESCE(u.company_name, u.name) AS label FROM media m JOIN students s ON s.id = m.student_id JOIN users u ON u.id = s.owner_id ORDER BY label`,
    ),
  ]);
  const cloud = cloudinaryEnvReady();

  return (
    <div className="space-y-12">
      <div className="space-y-3">
        <Link href="/dashboard/admin" className="text-[14px] font-bold text-ink-2 underline-offset-4 hover:underline">
          Back to Admin
        </Link>
        <h1 className="font-display text-[56px] font-black leading-none">Files and storage</h1>
        <p className="max-w-3xl text-[16px] text-ink-2">Every screenshot, timelapse and recording. You decide where new files go, and whether each family or company can see a file.</p>
      </div>

      <section className="max-w-3xl space-y-3">
        <H2>Where new files are stored</H2>
        <div className="flex flex-wrap gap-3">
          {[
            ["cloudinary", "Cloudinary (cloud)", cloud ? "Connected. Files go straight from the computer to Cloudinary." : "Not connected: add CLOUDINARY_URL on the server first."],
            ["server", "Studdy server storage", "Neon storage on this server."],
          ].map(([value, label, hint]) => (
            <form key={value} action={setPlatformStorage}>
              <input type="hidden" name="storage" value={value} />
              <button
                disabled={value === "cloudinary" && !cloud}
                className={`flex w-72 flex-col items-start gap-1 rounded-xl border-2 p-4 text-left ${storage === value ? "border-ink bg-sheet" : "border-rule hover:border-ink-3"} disabled:opacity-50`}
              >
                <span className="font-bold">
                  {label} {storage === value && <span className="ml-1 rounded bg-ink px-1.5 text-[11px] text-paper">in use</span>}
                </span>
                <span className="text-[13px] text-ink-2">{hint}</span>
              </button>
            </form>
          ))}
        </div>
        <p className="text-[14px] text-ink-3">
          Stored so far: {totals.map((t) => `${t.n} on ${t.provider} (${t.mb.toFixed(1)} MB)`).join(", ") || "nothing yet"}. Computers switch within a minute.
        </p>
      </section>

      <section>
        <H2 aside={<span className="text-[14px] text-ink-3">Newest 120</span>}>All files</H2>
        <div className="mb-4 flex flex-wrap gap-1.5 text-[14px]">
          <Link href="?" className={`rounded-md px-2.5 py-1 font-bold ${!owner ? "bg-ink text-paper" : "border border-rule"}`}>
            Everyone
          </Link>
          {owners.map((o) => (
            <Link key={o.id} href={`?owner=${o.id}`} className={`rounded-md px-2.5 py-1 font-bold ${owner === o.id ? "bg-ink text-paper" : "border border-rule"}`}>
              {o.label}
            </Link>
          ))}
        </div>
        {rows.length === 0 ? (
          <p className="text-ink-2">No files yet. Screenshots appear here once a computer takes them.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((m) => (
              <figure key={m.id} className={`sheet overflow-hidden rounded-xl ${m.hidden ? "opacity-60" : ""}`}>
                {m.kind === "screenshot" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/media/${m.id}`} alt={m.label ?? m.kind} loading="lazy" className="aspect-video w-full bg-paper object-cover" />
                ) : (
                  <video src={`/api/media/${m.id}`} preload="none" controls className="aspect-video w-full bg-ink" />
                )}
                <figcaption className="space-y-1 p-3 text-[13px]">
                  <p className="font-bold">
                    {m.student} <span className="font-normal text-ink-2">· {m.company_name ?? m.owner}</span>
                  </p>
                  <p className="text-ink-3">
                    {m.kind} on {m.provider}, {timeAgo(m.captured_at)}
                    {m.label ? `, ${m.label}` : ""}
                  </p>
                  <form action={setMediaHidden}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="hidden" value={String(!m.hidden)} />
                    <button className="font-bold underline underline-offset-4">{m.hidden ? "Hidden from them. Show to them" : "Visible to them. Hide"}</button>
                  </form>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
