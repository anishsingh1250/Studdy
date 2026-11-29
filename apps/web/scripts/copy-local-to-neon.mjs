// One-time copy of the local embedded database (.data/pglite) into Postgres at DATABASE_URL.
// Usage (dashboard stopped): node --env-file=.env.local scripts/copy-local-to-neon.mjs
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dbTs = fs.readFileSync(path.join(here, "../src/lib/db.ts"), "utf8");
const SCHEMA = dbTs.match(/const SCHEMA = \/\* sql \*\/ `([\s\S]*?)`;/)[1];
const TABLES = ["users", "settings", "students", "devices", "pairing_codes", "rules", "segments", "sessions", "awards", "media", "events", "ai_verdicts", "ai_summaries"];

const local = await PGlite.create(path.join(here, "../.data/pglite"));
const remote = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
await remote.unsafe(SCHEMA);
for (const t of TABLES) {
  const rows = (await local.query(`SELECT * FROM ${t}`)).rows;
  let copied = 0;
  for (const r of rows) {
    const cols = Object.keys(r);
    const vals = cols.map((c) => (r[c] !== null && typeof r[c] === "object" && !(r[c] instanceof Date) ? JSON.stringify(r[c]) : r[c]));
    const res = await remote.unsafe(
      `INSERT INTO ${t} (${cols.join(",")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(",")}) ON CONFLICT DO NOTHING`,
      vals,
    );
    copied += res.count;
  }
  console.log(`${t.padEnd(14)} local ${String(rows.length).padStart(5)}  copied ${copied}`);
}
await local.close();
await remote.end();
