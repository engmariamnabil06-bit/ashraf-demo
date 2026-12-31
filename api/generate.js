/**
 * POST /api/generate — reads the teacher's file and returns a real exam from it.
 *
 * The browser sends JSON ({ fileName, mime, data (base64), count, lang, grade, unit, title })
 * because the file has to travel with the request and Vercel caps a function's request body
 * at 4.5 MB; the page keeps files under that and shrinks photos before sending.
 *
 * The key never reaches the browser: it is read here, from GEMINI_API_KEY.
 */

import { generateExam } from "../lib/generate.js";
import { readRequest } from "../lib/request.js";
import { applyCors } from "../lib/cors.js";

export const config = { maxDuration: 60 };

export default async function handler(req, res) {

  // The GitHub Pages copy of these pages calls this deployment from another origin.
  if (applyCors(req, res)) {
    res.status(204).end();
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: "method_not_allowed" });
    return;
  }

  const parsed = readRequest(req.body);
  if (parsed.error) {
    res.status(parsed.status || 400).json({ error: parsed.error });
    return;
  }

  try {
    const result = await generateExam(parsed.input);
    res.status(200).json(result);
  } catch (error) {
    const reason = error && error.reason;
    console.error("generate failed", reason, error && error.message);
    res.status(reason === "timeout" ? 504 : 502).json({
      error: (error && error.message) || "Generation failed.",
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
