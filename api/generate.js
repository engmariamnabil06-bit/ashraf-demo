/**
 * POST /api/generate — reads the teacher's file and returns a real exam from it.
 *
 * The browser sends JSON ({ fileName, mime, data (base64), count, lang, grade, unit, title })
 * because the file has to travel with the request and Vercel caps a function's request body
 * at 4.5 MB; the page keeps files under that and shrinks photos before sending.
 *
 * The key never reaches the browser: it is read here, from GEMINI_API_KEY.
 */

import { generateExam, FAILURE_TEXT } from "../lib/generate.js";

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "method_not_allowed" });
    return;
  }

  const body = typeof req.body === "string" ? safeParse(req.body) : req.body || {};
  const lang = body.lang === "en" ? "en" : "ar";
  const t = FAILURE_TEXT[lang];

  if (!body.fileName || !body.data) {
    res.status(400).json({ error: t.unknown_kind });
    return;
  }

  let bytes;
  try {
    bytes = Buffer.from(String(body.data), "base64");
  } catch {
    res.status(400).json({ error: t.unknown_kind });
    return;
  }

  // 4.5 MB is the platform's request cap; anything bigger never arrives.
  if (bytes.length > 4 * 1024 * 1024) {
    res.status(413).json({ error: t.too_big });
    return;
  }

  try {
    const result = await generateExam({
      fileName: body.fileName,
      mime: body.mime,
      bytes,
      count: body.count,
      lang,
      grade: body.grade,
      unit: body.unit,
      title: body.title,
    });
    res.status(200).json(result);
  } catch (error) {
    const reason = error && error.reason;
    console.error("generate failed", reason, error && error.message);
    res.status(reason === "timeout" ? 504 : 502).json({
      error: (error && error.message) || t.http,
      reason: reason || "http",
    });
  }
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}
