/**
 * /api/exam?id=…  — one exam.
 *
 * GET  without t   the student's copy: questions and options, no answers, no marks.
 * GET  with t      the teacher's copy: the answers plus every submission.
 * POST             a student handing in: the mark, the right answer and the explanation.
 *
 * Nothing here ever trusts the browser's count of what is right: the score is worked out
 * again from the questions stored with the exam.
 */

import { getExam, publicExam, recordSubmission, teacherView, StoreError } from "../lib/exams.js";
import { applyCors } from "../lib/cors.js";

export const config = { maxDuration: 20 };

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

  const params = req.query || {};
  const id = String(params.id || "");
  // The old page polled ?job=… while generation ran in the background. Generation answers
  // in one call now; a 404 keeps that stale poll from spinning.
  if (!id) {
    res.status(404).json({ error: "not_found" });
    return;
  }

  let exam;
  try {
    exam = await getExam(id);
  } catch (error) {
    console.error("exam read failed", error && error.message);
    res.status(503).json({ error: "store_unavailable" });
    return;
  }
  if (!exam) {
    res.status(404).json({ error: "not_found" });
    return;
  }

  if (req.method === "GET") {
    if (params.t) {
      const view = await teacherView(exam, String(params.t));
      if (!view) {
        res.status(403).json({ error: "forbidden" });
        return;
      }
      res.status(200).json(view);
      return;
    }
    res.status(200).json(publicExam(exam));
    return;
  }

  if (req.method === "POST") {
    try {
      const result = await recordSubmission(exam, body(req));
      res.status(200).json(result);
    } catch (error) {
      const code = error instanceof StoreError ? error.code : "store_error";
      const status = error instanceof StoreError ? error.status : 500;
      console.error("submit failed", code, error && error.message);
      res.status(status).json({ error: code });
    }
    return;
  }

  res.status(405).json({ error: "method_not_allowed" });
}
