/**
 * One reading of the request body, shared by every host the demo runs on, so the same
 * rules (size, type, count) apply wherever it is served from.
 */
import { FAILURE_TEXT } from "./generate.js";

const MAX_BYTES = 4 * 1024 * 1024;

export function readRequest(raw) {
  const body = typeof raw === "string" ? safeParse(raw) : raw || {};
  const lang = body.lang === "en" ? "en" : "ar";
  const t = FAILURE_TEXT[lang];

  if (!body.fileName || !body.data) {
    return { error: t.unknown_kind, status: 400 };
  }

  let bytes;
  try {
    bytes = Buffer.from(String(body.data), "base64");
  } catch {
    return { error: t.unknown_kind, status: 400 };
  }

  if (bytes.length > MAX_BYTES) {
    return { error: t.too_big, status: 413 };
  }

  return {
    lang,
    bytes,
    job: typeof body.job === "string" ? body.job.slice(0, 64) : "",
    input: {
      fileName: body.fileName,
      mime: body.mime,
      bytes,
      count: body.count,
      lang,
      grade: body.grade,
      unit: body.unit,
      title: body.title,
    },
  };
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}
