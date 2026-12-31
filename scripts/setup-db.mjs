/**
 * One-off setup for the exam database, kept here so the storage can be rebuilt.
 *
 *   ADMIN_DATABASE_URL='postgres://…' GEMINI_API_KEY='…' node scripts/setup-db.mjs
 *
 * ADMIN_DATABASE_URL is the project owner's pooled connection string; it is only used to
 * create the `ashraf_app` login, the `ashraf_demo` schema and its two tables. The app's own
 * password is derived from GEMINI_API_KEY exactly as lib/db.js derives it, so no password
 * is ever written down here. Re-run this after the Gemini key changes.
 */

import crypto from "node:crypto";
import pg from "pg";

const url = process.env.ADMIN_DATABASE_URL;
const key = process.env.GEMINI_API_KEY;
if (!url || !key) {
  console.error("ADMIN_DATABASE_URL and GEMINI_API_KEY are both required");
  process.exit(1);
}

const password = crypto.createHmac("sha256", key).update("ashraf-demo-db-v1").digest("hex").slice(0, 32);
const pool = new pg.Pool({ connectionString: url.replace("channel_binding=require", ""), ssl: { rejectUnauthorized: false }, max: 1 });
const database = new URL(url).pathname.replace(/^\//, "") || "neondb";

const statements = [
  `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='ashraf_app') THEN CREATE ROLE ashraf_app LOGIN; END IF; END $$`,
  `ALTER ROLE ashraf_app PASSWORD '${password.replace(/'/g, "''")}'`,
  `CREATE SCHEMA IF NOT EXISTS ashraf_demo`,
  `GRANT CONNECT ON DATABASE ${database} TO ashraf_app`,
  `GRANT USAGE ON SCHEMA ashraf_demo TO ashraf_app`,
  `CREATE TABLE IF NOT EXISTS ashraf_demo.exams (
     id text primary key,
     teacher_token text not null,
     lang text not null default 'ar',
     title text not null,
     grade text,
     unit text,
     meta text,
     source text,
     duration_seconds integer not null default 600,
     questions jsonb not null,
     created_at timestamptz not null default now())`,
  `CREATE TABLE IF NOT EXISTS ashraf_demo.submissions (
     id text primary key,
     exam_id text not null references ashraf_demo.exams(id) on delete cascade,
     student_name text not null,
     answers jsonb not null,
     score integer not null,
     total integer not null,
     duration_seconds integer,
     submitted_at timestamptz not null default now())`,
  `CREATE INDEX IF NOT EXISTS submissions_exam_idx ON ashraf_demo.submissions (exam_id, submitted_at desc)`,
  `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ashraf_demo TO ashraf_app`,
  `ALTER DEFAULT PRIVILEGES IN SCHEMA ashraf_demo GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ashraf_app`,
];

try {
  for (const statement of statements) await pool.query(statement);
  console.log("ashraf_demo schema is ready");
} catch (error) {
  console.error("setup failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
