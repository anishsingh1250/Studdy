/** Tables the admin can browse, newest first. Columns or JSON keys that hold secrets are always masked. */
export const ADMIN_TABLES: Record<string, string> = {
  users: "created_at",
  students: "created_at",
  devices: "paired_at",
  sessions: "started_at",
  segments: "started_at",
  awards: "awarded_at",
  media: "captured_at",
  events: "at",
  rules: "created_at",
  settings: "updated_at",
  ai_verdicts: "updated_at",
  ai_summaries: "created_at",
  pairing_codes: "expires_at",
  business_requests: "created_at",
  platform_settings: "updated_at",
};

const SECRET = /pass(word)?_?hash|token|secret|api_?key|^hash$|^salt$/i;

function mask(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(mask);
  if (v && typeof v === "object" && !(v instanceof Date))
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, SECRET.test(k) && x ? "•••" : mask(x)]));
  return v;
}

export function redactRow(row: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, SECRET.test(k) && v ? "•••" : mask(v)]));
}

/** Table and order column come only from the list above; the search text is a bound parameter. */
export function tableQuery(table: string, search: string, limit: number, offset: number) {
  const order = ADMIN_TABLES[table];
  const where = search ? `WHERE ${table}::text ILIKE $1` : "";
  const params: unknown[] = search ? [`%${search}%`] : [];
  const sql = `SELECT * FROM ${table} ${where} ORDER BY ${order} DESC NULLS LAST LIMIT ${Math.trunc(limit)} OFFSET ${Math.trunc(offset)}`;
  const countSql = `SELECT count(*)::int AS n FROM ${table} ${where}`;
  return { sql, countSql, params };
}
