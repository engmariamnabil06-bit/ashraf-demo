/**
 * Exams and submissions.
 *
 * One rule runs through all of it: the answers never leave the server until a student has
 * handed in. The public view of an exam carries the questions and the four options and
 * nothing else; the mark, the right option and the explanation come back only from the
 * submit call.
 */

import crypto from "node:crypto";
import { query, dbReady } from "./db.js";

const ID_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
const MAX_QUESTIONS = 25;
const MAX_TITLE = 160;

export class StoreError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status || 400;
  }
}

export function newId(length) {
  let out = "";
  while (out.length < length) out += ID_ALPHABET[crypto.randomInt(ID_ALPHABET.length)];
  return out;
}

function text(value, max) {
  return String(value == null ? "" : value)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Same rules the page applies, re-checked here because the browser is not trusted. */
export function cleanQuestions(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const out = [];
  for (const item of list) {
    const prompt = text(item && item.text, 400);
    const options = (Array.isArray(item && item.options) ? item.options : []).map((option) => text(option, 220));
    const correctIndex = Number(item && item.correctIndex);
    if (!prompt || options.length !== 4 || options.some((option) => !option)) continue;
    if (new Set(options).size !== 4) continue;
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) continue;
    out.push({
      text: prompt,
      options,
      correctIndex,
      explanation: text(item && item.explanation, 400),
    });
    if (out.length >= MAX_QUESTIONS) break;
  }
  return out;
}

export async function createExam(input) {
  if (!dbReady()) throw new StoreError("store_unavailable", 503);
  const body = input || {};
  const questions = cleanQuestions(body.questions);
  if (!questions.length) throw new StoreError("no_questions", 400);
  const lang = body.lang === "en" ? "en" : "ar";
  const id = newId(10);
  const token = crypto.randomBytes(16).toString("hex");
  const durationSeconds = Math.min(3600, Math.max(60, Number(body.durationSeconds) || 600));
  const title = text(body.title, MAX_TITLE) || (lang === "ar" ? "امتحان" : "Exam");
  await query(
    `insert into ashraf_demo.exams
       (id, teacher_token, lang, title, grade, unit, meta, source, duration_seconds, questions)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
    [
      id,
      token,
      lang,
      title,
      text(body.grade, 60) || null,
      text(body.unit, 120) || null,
      text(body.meta, 80) || null,
      text(body.source, 160) || null,
      durationSeconds,
      JSON.stringify(questions),
    ]
  );
  return { id, token, count: questions.length, lang, title, durationSeconds };
}

export async function getExam(id) {
  if (!/^[a-z0-9]{4,32}$/.test(String(id || ""))) return null;
  const rows = await query(`select * from ashraf_demo.exams where id = $1`, [id]);
  return rows[0] || null;
}

/** What a student's browser is allowed to see before handing in. */
export function publicExam(exam) {
  return {
    id: exam.id,
    lang: exam.lang,
    title: exam.title,
    grade: exam.grade,
    unit: exam.unit,
    meta: exam.meta,
    durationSeconds: exam.duration_seconds,
    count: exam.questions.length,
    questions: exam.questions.map((q) => ({ text: q.text, options: q.options })),
  };
}

export async function submissionsFor(examId) {
  const rows = await query(
    `select id, student_name, answers, score, total, duration_seconds, submitted_at
       from ashraf_demo.submissions where exam_id = $1 order by submitted_at desc`,
    [examId]
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.student_name,
    answers: row.answers,
    score: row.score,
    total: row.total,
    durationSeconds: row.duration_seconds,
    submittedAt: row.submitted_at,
  }));
}

function sameToken(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  if (left.length !== right.length || !left.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export async function teacherView(exam, token) {
  if (!sameToken(token, exam.teacher_token)) return null;
  const submissions = await submissionsFor(exam.id);
  const totals = submissions.map((s) => (s.total ? Math.round((s.score / s.total) * 100) : 0));
  return {
    exam: {
      ...publicExam(exam),
      questions: exam.questions,
      createdAt: exam.created_at,
      source: exam.source,
    },
    submissions,
    stats: {
      count: submissions.length,
      average: totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : null,
      best: totals.length ? Math.max(...totals) : null,
      worst: totals.length ? Math.min(...totals) : null,
    },
  };
}

export async function recordSubmission(exam, body) {
  if (!dbReady()) throw new StoreError("store_unavailable", 503);
  const name = text(body && body.name, 40);
  if (!name) throw new StoreError("no_name", 400);
  const total = exam.questions.length;
  const raw = Array.isArray(body && body.answers) ? body.answers : [];
  const answers = exam.questions.map((_, index) => {
    const value = Number(raw[index]);
    return Number.isInteger(value) && value >= 0 && value <= 3 ? value : -1;
  });
  const score = exam.questions.reduce((sum, q, index) => sum + (answers[index] === q.correctIndex ? 1 : 0), 0);
  const durationSeconds = Math.min(36000, Math.max(0, Number(body && body.durationSeconds) || 0));
  await query(
    `insert into ashraf_demo.submissions
       (id, exam_id, student_name, answers, score, total, duration_seconds)
     values ($1,$2,$3,$4::jsonb,$5,$6,$7)`,
    [newId(12), exam.id, name, JSON.stringify(answers), score, total, durationSeconds]
  );
  return {
    name,
    score,
    total,
    pct: total ? Math.round((score / total) * 100) : 0,
    submittedAt: new Date().toISOString(),
    review: exam.questions.map((q, index) => ({
      text: q.text,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      chosen: answers[index],
    })),
  };
}
