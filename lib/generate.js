/**
 * Turning the teacher's file into an exam.
 *
 * Same contract as Edukova's exam generation (lib/builder/build.ts): the model gets the
 * teacher's own file as the only source, and answers with questions that have four
 * options, one correct index and a one-line reason. Two things are done here rather than
 * trusted to the model: the correct answer is moved to a random position per question,
 * and every question is checked before it reaches the page.
 */

import { askModelJson, modelName, aiEnabled } from "./gemini.js";
import { textFromWord, kindOf } from "./extract.js";

const LETTERS_AR = ["أ", "ب", "ج", "د"];
const LETTERS_EN = ["A", "B", "C", "D"];

export function buildPrompt({ count, lang, grade, unit, title, fileName, hasPage }) {
  const n = Math.max(3, Math.min(25, Number(count) || 5));
  const ar = lang !== "en";
  const lines = ar
    ? [
        "أنت مدرس مصري بتكتب امتحان لطلبة ثانوي من مادة الأستاذ المرفوعة.",
        "قواعد:",
        `- اكتب ${n} سؤال اختيار من متعدد بالعربي المصري الواضح اللي طالب في ${grade || "ثانوي"} يفهمه.`,
        "- كل سؤال من محتوى الملف المرفوع نفسه. مفيش سؤال إجابته مش في الملف، ومفيش سؤال من برّه الملف.",
        "- كل سؤال ليه ٤ اختيارات، واحد بس فيهم صح، والتلاتة التانية قريبة من الصح ومقنعة.",
        "- كل سؤال ليه شرح سطر واحد بيقول ليه الإجابة دي صح.",
        "- وزّع الأسئلة على الملف كله، من أول صفحة لآخر صفحة، وما تكررش نفس السؤال.",
        "- الأسئلة تقيس الفهم مش الحفظ الحرفي: سبب، نتيجة، مقارنة، ترتيب، استنتاج من النص.",
        "- نوّع مكان الإجابة الصح بين الاختيارات الأربعة.",
        "- ممنوع أي كلام زيادة حوالين الـ JSON، وممنوع Markdown.",
        'رجّع JSON بالشكل ده بالظبط: {"questions":[{"text":"نص السؤال","options":["اختيار ١","اختيار ٢","اختيار ٣","اختيار ٤"],"correctIndex":0,"explanation":"ليه دي صح"}]}',
      ]
    : [
        "You write an exam for secondary-school students from the teacher's own material.",
        "Rules:",
        `- Write ${n} multiple-choice questions in clear English that a student in ${grade || "secondary school"} reads easily.`,
        "- Every question must come from the uploaded file itself. No question whose answer is not in the file.",
        "- Four options per question, exactly one correct, the other three plausible and close to it.",
        "- One-line explanation per question saying why the answer is right.",
        "- Spread the questions across the whole file, first page to last, with no repeats.",
        "- Test understanding, not recall of a phrase: cause, result, comparison, order, inference.",
        "- Vary which option is the correct one.",
        "- Return JSON only, no prose and no Markdown around it.",
        'Shape: {"questions":[{"text":"question","options":["a","b","c","d"],"correctIndex":0,"explanation":"why it is right"}]}',
      ];

  if (hasPage) {
    lines.push(
      ar
        ? "الملف المرفق هو مادة الأستاذ (صفحة أو صفحات). اقراه هو، ومتسألش على حاجة برّه."
        : "The attached file is the teacher's material (one or more pages). Read it; do not ask about anything outside it."
    );
  }
  lines.push(
    (ar ? "بيانات الامتحان: " : "Exam details: ") +
      JSON.stringify({
        title: title || null,
        grade: grade || null,
        unit: unit || null,
        file: fileName || null,
        questions: n,
      })
  );
  return lines.join("\n");
}

function clean(value, max) {
  return String(value == null ? "" : value)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Fisher-Yates, so the correct answer is not always in the same slot. */
function shuffleOptions(options, correctIndex) {
  const order = options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const shuffled = order.map((i) => options[i]);
  return { options: shuffled, correctIndex: order.indexOf(correctIndex) };
}

export function checkQuestions(raw, count, lang) {
  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.questions) ? raw.questions : [];
  const out = [];
  for (const item of list) {
    const text = clean(item?.text, 400);
    const options = (Array.isArray(item?.options) ? item.options : []).map((o) => clean(o, 220));
    const correctIndex = Number(item?.correctIndex);
    if (!text || options.length !== 4 || options.some((o) => !o)) continue;
    if (new Set(options).size !== 4) continue;
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) continue;
    const moved = shuffleOptions(options, correctIndex);
    out.push({
      text,
      options: moved.options,
      correctIndex: moved.correctIndex,
      explanation: clean(item?.explanation, 400),
      letters: lang === "en" ? LETTERS_EN : LETTERS_AR,
    });
    if (out.length >= count) break;
  }
  return out;
}

export const FAILURE_TEXT = {
  ar: {
    no_key: "التوليد مش متظبط على السيرفر (مفتاح الموديل ناقص).",
    timeout: "الموديل خد وقت أطول من المسموح. جرّب تاني، أو اطلب عدد أسئلة أقل.",
    http: "مكالمة الموديل فشلت. جرّب تاني بعد شوية.",
    busy: "الموديل مشغول دلوقتي. جرّب تاني بعد دقيقة.",
    parse: "الموديل رد بشكل مش مفهوم. جرّب تاني.",
    blocked: "الملف فيه محتوى الموديل رفض يشتغل عليه.",
    empty: "الموديل مرجّعش أسئلة من الملف ده. جرّب ملف أوضح أو عدد أسئلة أقل.",
    unknown_kind: "الملف ده مش مدعوم. ارفع PDF أو Word أو صورة صفحة.",
    unreadable_word: "مش عارفين نقرا ملف الوورد ده. حوّله PDF وارفع تاني.",
    too_big: "الملف كبير على الرفع. ارفع الجزء اللي عايز أسئلة منه، أو صور الصفحات.",
  },
  en: {
    no_key: "Generation is not configured on the server (the model key is missing).",
    timeout: "The model took longer than allowed. Try again, or ask for fewer questions.",
    http: "The model call failed. Try again in a moment.",
    busy: "The model is busy right now. Try again in a minute.",
    parse: "The model answered in a shape we could not read. Try again.",
    blocked: "The model refused to work on this file's content.",
    empty: "No questions came back from this file. Try a clearer file or fewer questions.",
    unknown_kind: "That file type is not supported. Upload a PDF, a Word file or a photo of a page.",
    unreadable_word: "We could not read this Word file. Save it as PDF and upload that.",
    too_big: "The file is too large to upload. Upload the part you want questions from, or photos of the pages.",
  },
};

/**
 * The whole path: bytes in, questions out.
 * Throws an Error whose message is already teacher-facing, with .reason for the caller.
 */
export async function generateExam({ fileName, mime, bytes, count, lang, grade, unit, title }) {
  const t = FAILURE_TEXT[lang === "en" ? "en" : "ar"];
  const n = Math.max(3, Math.min(25, Number(count) || 5));
  const kind = kindOf(fileName, mime);
  const parts = [];
  let hasPage = false;

  if (kind === "pdf") {
    parts.push({ inline_data: { mime_type: "application/pdf", data: bytes.toString("base64") } });
    hasPage = true;
  } else if (kind === "image") {
    parts.push({ inline_data: { mime_type: "image/jpeg", data: bytes.toString("base64") } });
    hasPage = true;
  } else if (kind === "docx" || kind === "doc" || kind === "text") {
    const text = kind === "text" ? bytes.toString("utf8").slice(0, 20000) : await textFromWord(bytes);
    if (!text.trim()) throw Object.assign(new Error(t.unreadable_word), { reason: "unreadable_word" });
    parts.push({ text: (lang === "en" ? "The teacher's material:\n" : "مادة الأستاذ:\n") + text });
  } else {
    throw Object.assign(new Error(t.unknown_kind), { reason: "unknown_kind" });
  }

  parts.unshift({ text: buildPrompt({ count: n, lang, grade, unit, title, fileName, hasPage }) });

  if (!aiEnabled) throw Object.assign(new Error(t.no_key), { reason: "no_key" });

  const answer = await askModelJson(parts, 52000);
  if (!answer.ok) throw Object.assign(new Error(t[answer.reason] || t.http), { reason: answer.reason });

  const questions = checkQuestions(answer.value, n, lang);
  if (questions.length < Math.min(3, n)) {
    throw Object.assign(new Error(t.empty), { reason: "empty" });
  }
  return { questions, model: modelName };
}
