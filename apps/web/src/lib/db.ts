import fs from "node:fs";
import path from "node:path";

/**
 * Tiny SQL adapter.
 * - Local beta: embedded Postgres (PGlite) stored in apps/web/.data/pglite — zero setup.
 * - Cloud: set DATABASE_URL (Supabase / Neon / any Postgres) and the same SQL runs there.
 */
export type Row = Record<string, unknown>;
type Db = {
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
  exec(text: string): Promise<void>;
};

// On Vercel only /tmp is writable (and it's temporary): connect Postgres there via DATABASE_URL.
export const DATA_DIR = process.env.CLOCKED_DATA_DIR ?? (process.env.VERCEL ? "/tmp/studdy" : path.join(process.cwd(), ".data"));

const SCHEMA = /* sql */ `
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY,
  email text UNIQUE NOT NULL,
  name text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS settings (
  owner_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  avatar text NOT NULL DEFAULT '🦊',
  grade text,
  daily_goal_min integer NOT NULL DEFAULT 240,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  leaderboard boolean NOT NULL DEFAULT true,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS devices (
  id uuid PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  name text NOT NULL,
  platform text,
  token_hash text NOT NULL UNIQUE,
  agent_version text,
  paired_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz,
  live jsonb,
  revoked boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS pairing_codes (
  code text PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE TABLE IF NOT EXISTS rules (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL,
  tag text,
  match_type text NOT NULL,
  pattern text NOT NULL DEFAULT '',
  title_includes text,
  idle_timeout_sec integer,
  priority integer NOT NULL DEFAULT 0,
  enabled boolean NOT NULL DEFAULT true,
  preset_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS segments (
  id uuid PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  device_id uuid,
  session_id uuid,
  started_at timestamptz NOT NULL,
  ended_at timestamptz NOT NULL,
  state text NOT NULL,
  rule_id uuid,
  label text,
  tag text,
  app text,
  title text,
  url text,
  domain text,
  active_sec integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS segments_student_time ON segments (student_id, started_at);
CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  device_id uuid,
  started_at timestamptz NOT NULL,
  ended_at timestamptz NOT NULL,
  focus_sec integer NOT NULL DEFAULT 0,
  distraction_sec integer NOT NULL DEFAULT 0,
  idle_sec integer NOT NULL DEFAULT 0,
  other_sec integer NOT NULL DEFAULT 0,
  top_label text,
  is_open boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_student_time ON sessions (student_id, started_at);
CREATE TABLE IF NOT EXISTS awards (
  id uuid PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  session_id uuid,
  badge text NOT NULL,
  awarded_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS awards_student ON awards (student_id, awarded_at);
CREATE TABLE IF NOT EXISTS media (
  id uuid PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  device_id uuid,
  session_id uuid,
  kind text NOT NULL,
  provider text NOT NULL,
  url text NOT NULL,
  thumb_url text,
  public_id text,
  bytes integer,
  duration_sec real,
  captured_at timestamptz NOT NULL,
  state text,
  label text
);
CREATE INDEX IF NOT EXISTS media_student_time ON media (student_id, captured_at);
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  device_id uuid,
  type text NOT NULL,
  at timestamptz NOT NULL,
  meta jsonb
);
CREATE INDEX IF NOT EXISTS events_student_time ON events (student_id, at);
ALTER TABLE segments ADD COLUMN IF NOT EXISTS ai_key text;
CREATE TABLE IF NOT EXISTS ai_verdicts (
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key text NOT NULL,
  category text NOT NULL,
  suggested text NOT NULL,
  tag text,
  label text NOT NULL,
  confidence real,
  reason text,
  app text,
  domain text,
  sample_title text,
  model text,
  status text NOT NULL DEFAULT 'auto',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, key)
);
ALTER TABLE students ADD COLUMN IF NOT EXISTS course text NOT NULL DEFAULT 'school';
ALTER TABLE students ADD COLUMN IF NOT EXISTS study_goal text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_only boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE students ADD COLUMN IF NOT EXISTS paused_until timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'family';
ALTER TABLE users ADD COLUMN IF NOT EXISTS company_name text;
ALTER TABLE media ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS business_requests (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  company text NOT NULL,
  email text NOT NULL,
  team_size text,
  message text,
  handled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS disabled boolean NOT NULL DEFAULT false;
UPDATE users SET is_admin = true
  WHERE id = (SELECT id FROM users ORDER BY created_at LIMIT 1) AND NOT EXISTS (SELECT 1 FROM users WHERE is_admin);
CREATE TABLE IF NOT EXISTS ai_summaries (
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  day text NOT NULL,
  text text NOT NULL,
  model text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, day)
);
`;
// Bump when SCHEMA changes so a running dev server applies it without a restart.
const SCHEMA_VERSION = 7;

async function createDb(): Promise<Db> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const postgres = (await import("postgres")).default;
    const sql = postgres(url, { max: 5, prepare: false, onnotice: () => {} });
    const db: Db = {
      query: async <T,>(text: string, params: unknown[] = []) =>
        (await sql.unsafe(text, params as never[])) as unknown as T[],
      exec: async (text: string) => {
        await sql.unsafe(text);
      },
    };
    await db.exec(SCHEMA);
    return db;
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = path.join(DATA_DIR, "pglite");
  fs.mkdirSync(dir, { recursive: true });
  const pg = await PGlite.create(dir);
  await pg.exec(SCHEMA);
  return {
    query: async <T,>(text: string, params: unknown[] = []) => (await pg.query<T>(text, params)).rows,
    exec: async (text: string) => {
      await pg.exec(text);
    },
  };
}

// Survive Next.js hot reloads: one embedded database per process.
const g = globalThis as unknown as { __clockedDb?: Promise<Db>; __clockedSchema?: number };

export async function getDb(): Promise<Db> {
  if (!g.__clockedDb) {
    g.__clockedDb = createDb()
      .then((db) => {
        g.__clockedSchema = SCHEMA_VERSION;
        return db;
      })
      .catch((err) => {
        g.__clockedDb = undefined;
        throw err;
      });
  }
  const db = await g.__clockedDb;
  if (g.__clockedSchema !== SCHEMA_VERSION) {
    await db.exec(SCHEMA);
    g.__clockedSchema = SCHEMA_VERSION;
  }
  return db;
}

export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await getDb()).query<T>(text, params);
}

export async function q1<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}
