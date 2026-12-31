/**
 * POST /api/exams — saves a generated exam and hands back the student link and the
 * teacher's key for its results.
 *
 * The questions arrive from the teacher's own browser, already checked by the page and
 * re-checked here. What comes back is the id only; the answers stay in the database.
 */

import { createExam, StoreError } from "../lib/exams.js";
import { applyCors } from "../lib/cors.js";

export const config = { maxDuration: 20 };

const LIMIT = { windowMs: 60 * 60 * 1000, max: 40 };

function tooMany(ip) {
  const now = Date.now();
  const store = (globalThis.__ashrafRate = globalThis.__ashrafRate || new Map());
  const entry = store.get(ip);
  if (!entry || now > entry.reset) {
    store.set(ip, { count: 1, reset: now + LIMIT.windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > LIMIT.max;
}

function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return {};
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  // The GitHub Pages copy of these pages calls this deployment from another origin.
  if (applyCors(req, res)) {
    res.status(204).end();
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: "method_not_allowed" });
    return;
  }

  const ip =
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  if (tooMany(ip)) {
    res.status(429).json({ error: "rate_limited" });
    return;
  }

  try {
    const saved = await createExam(body(req));
    res.status(200).json(saved);
  } catch (error) {
    const code = error instanceof StoreError ? error.code : "store_error";
    const status = error instanceof StoreError ? error.status : 500;
    console.error("create exam failed", code, error && error.message);
    res.status(status).json({ error: code });
  }
}
