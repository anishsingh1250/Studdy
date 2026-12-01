import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { ADMIN_TABLES, redactRow, tableQuery } from "@/lib/admin-data";
import { H2 } from "@/components/ui";

export const metadata: Metadata = { title: "Database" };

function show(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().replace("T", " ").slice(0, 19);
  if (typeof v === "object") return JSON.stringify(v).slice(0, 140);
  const t = String(v);
  return t.length > 90 ? `${t.slice(0, 90)}…` : t;
}

/** Read-only view of every table, with search and CSV export. Secrets are masked. */
export default async function DataPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const table = typeof sp.table === "string" && sp.table in ADMIN_TABLES ? sp.table : "users";
  const search = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const page = Math.max(0, Number(sp.page) || 0);
  const { sql, countSql, params } = tableQuery(table, search, 50, page * 50);
  const [rows, [{ n }]] = await Promise.all([q<Record<string, unknown>>(sql, params), q<{ n: number }>(countSql, search ? [params[0]] : [])]);
  const clean = rows.map(redactRow);
  const cols = clean[0] ? Object.keys(clean[0]) : [];
  const qs = (o: Record<string, string | number>) => `?${new URLSearchParams({ table, ...(search ? { q: search } : {}), ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) })}`;

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Link href="/dashboard/admin" className="text-[14px] font-bold text-ink-2 underline-offset-4 hover:underline">
          Back to Admin
        </Link>
        <h1 className="font-display text-[56px] font-black leading-none">Database</h1>
        <p className="max-w-3xl text-[16px] text-ink-2">Every table, read-only. Passwords, tokens and API keys are hidden. Change data through the Admin page and the dashboards, so nothing breaks.</p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {Object.keys(ADMIN_TABLES).map((t) => (
          <Link key={t} href={`?table=${t}`} className={`rounded-md px-2.5 py-1 text-[14px] font-bold ${t === table ? "bg-ink text-paper" : "border border-rule text-ink-2 hover:border-ink-3"}`}>
            {t}
          </Link>
        ))}
      </div>

      <form className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="table" value={table} />
        <input name="q" defaultValue={search} placeholder={`Search ${table}`} className="field max-w-sm" />
        <button className="rounded-lg bg-ink px-4 py-2 font-bold text-paper">Search</button>
        <a href={`/api/admin/export?table=${table}${search ? `&q=${encodeURIComponent(search)}` : ""}`} className="rounded-lg border border-ink/30 px-4 py-2 font-bold hover:border-ink">
          Download CSV
        </a>
      </form>

      <section>
        <H2 aside={<span className="text-[14px] text-ink-3">{n.toLocaleString("en-IN")} rows</span>}>{table}</H2>
        {clean.length === 0 ? (
          <p className="text-ink-2">No rows.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-rule">
            <table className="min-w-full text-left text-[13px]">
              <thead className="bg-sheet">
                <tr>
                  {cols.map((c) => (
                    <th key={c} className="whitespace-nowrap px-3 py-2 font-bold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {clean.map((r, i) => (
                  <tr key={i} className="border-t border-rule align-top">
                    {cols.map((c) => (
                      <td key={c} className="max-w-[320px] break-words px-3 py-1.5 font-mono text-[12px]">
                        {show(r[c])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3 flex gap-3 text-[14px] font-bold">
          {page > 0 && <Link href={qs({ page: page - 1 })}>Previous</Link>}
          {(page + 1) * 50 < n && <Link href={qs({ page: page + 1 })}>Next</Link>}
        </div>
      </section>
    </div>
  );
}
