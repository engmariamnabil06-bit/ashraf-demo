/**
 * Where a generated exam and its submissions live.
 *
 * The demo has no database of its own and adding one would mean another paid signup, so
 * it uses a schema in the Postgres project Mariam already runs her other sites on
 * (Neon, free tier). Everything sits under `ashraf_demo`; nothing else in that database
 * is read or written.
 *
 * No password is written in this file or anywhere else in the repo: the login's password
 * is derived from GEMINI_API_KEY, which this deployment already holds for generation.
 * Rotating that key means re-running `node scripts/setup-db.mjs` (see README) — the demo
 * then stops saving exams and says so, rather than failing quietly.
 *
 * Set ASHRAF_DB_URL to override the whole connection (pooled URL, any Postgres).
 */

import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;

const HOST = process.env.ASHRAF_DB_HOST || "ep-ancient-wind-bgcrnfuy-pooler.c-9.eu-central-1.aws.neon.tech";
const PORT = Number(process.env.ASHRAF_DB_PORT || 5432);
const NAME = process.env.ASHRAF_DB_NAME || "neondb";
const USER = process.env.ASHRAF_DB_USER || "ashraf_app";
const SECRET_LABEL = "ashraf-demo-db-v1";

function password() {
  if (process.env.ASHRAF_DB_PASSWORD) return process.env.ASHRAF_DB_PASSWORD;
  const base = process.env.GEMINI_API_KEY || "";
  if (!base) return "";
  return crypto.createHmac("sha256", base).update(SECRET_LABEL).digest("hex").slice(0, 32);
}

export function dbReady() {
  return Boolean(process.env.ASHRAF_DB_URL || password());
}

function pool() {
  if (globalThis.__ashrafPool) return globalThis.__ashrafPool;
  const url = process.env.ASHRAF_DB_URL;
  const config = url
    ? { connectionString: url, ssl: { rejectUnauthorized: false } }
    : {
        host: HOST,
        port: PORT,
        database: NAME,
        user: USER,
        password: password(),
        ssl: { rejectUnauthorized: false },
      };
  const made = new Pool({ ...config, max: 1, idleTimeoutMillis: 8000, connectionTimeoutMillis: 8000 });
  made.on("error", (error) => console.error("db pool error", error && error.message));
  globalThis.__ashrafPool = made;
  return made;
}

export async function query(text, params) {
  const result = await pool().query(text, params);
  return result.rows;
}
