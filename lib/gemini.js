/**
 * One place where the model is called — the same provider and the same call shape as
 * Edukova's lib/ai.ts: Gemini on the free tier, JSON out, one timeout, one retry.
 *
 * Env:
 *   GEMINI_API_KEY  free-tier key from https://aistudio.google.com/apikey
 *   GEMINI_MODEL    optional, defaults to gemini-3.8-flash (Edukova's default)
 */

const API_KEY = process.env.GEMINI_API_KEY || "";
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK = process.env.GEMINI_MODEL_FALLBACK || "gemini-3.1-flash-lite";

export const modelName = MODEL;
export const aiEnabled = Boolean(API_KEY);

function parseJson(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function callOnce(parts, timeoutMs, model) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 8192,
            responseMimeType: "application/json",
            // Reading the file and writing the questions does not need a long think,
            // and a host that caps a request at 10-26s cannot afford one.
            thinkingConfig: { thinkingBudget: Number(process.env.GEMINI_THINKING_BUDGET || 0) },
          },
        }),
      }
    );
    if (!res.ok) {
      const body = await res.text();
      console.error("model call failed", res.status, body.slice(0, 300));
      return { ok: false, reason: res.status === 429 || res.status >= 500 ? "busy" : "http" };
    }
    const data = await res.json();
    const candidate = data?.candidates?.[0];
    if (candidate?.finishReason === "SAFETY" || candidate?.finishReason === "BLOCKLIST") {
      return { ok: false, reason: "blocked" };
    }
    const text = (candidate?.content?.parts || []).map((p) => p.text || "").join("");
    return text.trim() ? { ok: true, text } : { ok: false, reason: "parse" };
  } catch (error) {
    const aborted = (error && error.name) === "AbortError";
    console.error("model call error", error && error.message);
    return { ok: false, reason: aborted ? "timeout" : "http" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Asks the model for JSON and says exactly why it failed if it did. A timeout gets one
 * retry with the same parts. Nothing here ever substitutes template content: the caller
 * decides what to tell the teacher.
 */
export async function askModelJson(parts, timeoutMs = 45000) {
  if (!API_KEY) return { ok: false, reason: "no_key" };

  const deadline = Date.now() + timeoutMs;
  const plan = [MODEL, FALLBACK].filter((m, i, all) => m && all.indexOf(m) === i);

  for (let i = 0; i < plan.length; i++) {
    const left = deadline - Date.now();
    if (left < 8000) break;
    const result = await callOnce(parts, Math.min(left, i === 0 ? 30000 : left), plan[i]);
    if (result.ok) {
      const parsed = parseJson(result.text);
      return parsed ? { ok: true, value: parsed } : { ok: false, reason: "parse" };
    }
    // A busy or slow model is worth one more go on the next model, never a template.
    if (result.reason !== "busy" && result.reason !== "timeout") return { ok: false, reason: result.reason };
  }
  return { ok: false, reason: "timeout" };
}
