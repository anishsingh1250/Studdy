import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { ADMIN_TABLES, redactRow, tableQuery } from "@/lib/admin-data";

const cell = (v: unknown) => {
  const t = v == null ? "" : v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** Admin only: one table as CSV (up to 50,000 rows), secrets masked. */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user?.admin_only) return new Response("Admins only", { status: 403 });
  const url = new URL(req.url);
  const table = url.searchParams.get("table") ?? "";
  if (!(table in ADMIN_TABLES)) return new Response("Unknown table", { status: 404 });
  const search = (url.searchParams.get("q") ?? "").slice(0, 80);
  const { sql, params } = tableQuery(table, search, 50_000, 0);
  const rows = (await q<Record<string, unknown>>(sql, params)).map(redactRow);
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  const body = [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${table}.csv"` } });
}
