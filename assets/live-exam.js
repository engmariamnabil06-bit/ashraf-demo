/**
 * The live exam a teacher's link opens: /exam.html?e=<id> and /exam.ar.html?e=<id>.
 *
 * Without ?e= there is no exam to open: the page says so instead of showing a sample, because
 * every paper has to be one the teacher generated and can see the results of. With ?e= the
 * questions come from that exam:
 * they carry no answers, the mark is worked out on the server when the student hands in,
 * and the paper is kept in localStorage so a reload (or a phone locking itself) does not
 * lose what the student has already answered.
 */
(function () {
  var params = new URLSearchParams(location.search);
  var examId = params.get("e");

  var LANG = (document.documentElement.lang || "").toLowerCase().indexOf("ar") === 0 ? "ar" : "en";
  var STORE = "ashraf.exam." + examId;
  var shell = document.querySelector(".exam-shell");
  if (!shell) return;

  // Same switch as the teacher's page: on the GitHub Pages copy the API is the deployment.
  var API =
    window.ASHRAF_API_BASE != null
      ? window.ASHRAF_API_BASE
      : /\.github\.io$/i.test(location.hostname)
      ? "https://ashraf-demo-six.vercel.app"
      : "";
  function api(path) {
    return API + path;
  }

  var T = {
    ar: {
      loading: "بنفتح الامتحان…",
      notFound: "الامتحان ده مش موجود. اتأكد من اللينك اللي الأستاذ بعتهولك.",
      failed: "مش عارفين نفتح الامتحان دلوقتي. اتأكد من النت وجرّب تاني.",
      retry: "جرّب تاني",
      exam: "امتحان",
      nameLabel: "اسمك",
      namePlaceholder: "اكتب اسمك زي ما الأستاذ يعرفه",
      nameHint: "الاسم مطلوب عشان الأستاذ يشوف نتيجتك.",
      start: "ابدأ الامتحان",
      questions: "سؤال",
      minutes: "دقيقة",
      marks: "درجة",
      answered: "تمت الإجابة",
      unanswered: "لسه",
      left: "فاضل",
      allAnswered: "جاوبت على كل الأسئلة. سلّم لما تكون جاهز.",
      handIn: "سلّم الامتحان",
      submitting: "بنصحّح…",
      submitFailed: "التسليم ماحصلش. جرّب تاني.",
      result: "النتيجة",
      good: "تمام، الدرس ثبت",
      ok: "مش وحش، بس محتاج مراجعة",
      weak: "راجع الدرس تاني",
      yourAnswer: "إجابتك كانت صح: ",
      rightAnswer: "الإجابة الصح: ",
      yourAnswerWrong: "إجابتك كانت",
      notAnswered: "لسه مجاوبتش",
      sent: "الورقة اتسلّمت، والنتيجة وصلت للأستاذ.",
      backToLesson: "ارجع للدرس",
      again: "امتحان تاني",
      alreadySent: "انت سلّمت الامتحان ده قبل كده، ودي نتيجتك.",
      resume: "بنكمل الامتحان من اللي وقفت عنده.",
      nameNeeded: "اكتب اسمك الأول.",
      linkNeeded: "الامتحان بيتفتح من اللينك",
      linkNeededNote: "الامتحان بيوصلك من الأستاذ على لينك خاص بيه. لو مش معاك اللينك، اطلبه منه، وهيفتحلك هنا وتسليمك يوصل له.",
    },
    en: {
      loading: "Opening the exam…",
      notFound: "This exam does not exist. Check the link your teacher sent you.",
      failed: "We could not open the exam right now. Check your connection and try again.",
      retry: "Try again",
      exam: "Exam",
      nameLabel: "Your name",
      namePlaceholder: "The name your teacher knows you by",
      nameHint: "The name is how your teacher sees your result.",
      start: "Start the exam",
      questions: "questions",
      minutes: "minutes",
      marks: "marks",
      answered: "Answered",
      unanswered: "Not yet",
      left: "Left",
      allAnswered: "Every question has an answer. Hand in when you are ready.",
      handIn: "Hand in the exam",
      submitting: "Marking…",
      submitFailed: "The hand-in did not go through. Try again.",
      result: "Result",
      good: "Good, the lesson has stuck",
      ok: "Not bad, but it needs a review",
      weak: "Go over the lesson again",
      yourAnswer: "Your answer was right: ",
      rightAnswer: "The right answer: ",
      yourAnswerWrong: "You answered",
      notAnswered: "Not answered",
      sent: "Your paper is in, and the result reached your teacher.",
      backToLesson: "Back to the lesson",
      again: "Another exam",
      alreadySent: "You have already handed this exam in. This is your result.",
      resume: "Picking up where you stopped.",
      nameNeeded: "Write your name first.",
      linkNeeded: "The exam opens from its link",
      linkNeededNote: "Your teacher sends each exam as its own link. If you do not have it, ask for it, and the paper will open here and your hand-in reach your teacher.",
    },
  }[LANG];

  if (!examId) {
    shell.innerHTML =
      '<div class="exam-intro"><span class="eyebrow">' + esc(T.exam) + "</span><h2>" + esc(T.linkNeeded) + "</h2>" +
      "<p>" + esc(T.linkNeededNote) + "</p></div>";
    return;
  }

  var ARD = "٠١٢٣٤٥٦٧٨٩";
  function num(value) {
    var s = String(value);
    return LANG === "ar" ? s.replace(/[0-9]/g, function (d) { return ARD[+d]; }) : s;
  }
  function mmss(seconds) {
    var m = Math.floor(Math.max(0, seconds) / 60), s = Math.max(0, seconds) % 60;
    return num(String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0"));
  }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  var LETTERS = LANG === "ar" ? ["أ", "ب", "ج", "د"] : ["A", "B", "C", "D"];

  function load() {
    try {
      return JSON.parse(localStorage.getItem(STORE) || "null");
    } catch (e) {
      return null;
    }
  }
  function save(state) {
    try {
      state.savedAt = Date.now();
      localStorage.setItem(STORE, JSON.stringify(state));
    } catch (e) {}
  }

  var exam = null;
  var state = load() || { name: "", answers: [], startedAt: null, deadline: null, result: null };
  // Older saves kept a remaining-seconds number that never went down; turn one into a deadline.
  if (state.startedAt && !state.deadline && state.savedAt) {
    state.deadline = state.savedAt + (Number(state.left) || 600) * 1000;
  }
  function remaining() {
    if (!state.deadline) return exam ? exam.durationSeconds : 0;
    return Math.max(0, Math.round((state.deadline - Date.now()) / 1000));
  }
  var timer = null;

  function errorPanel(text, withRetry) {
    shell.innerHTML =
      '<div class="exam-intro"><span class="eyebrow">' + esc(T.exam) + "</span><h2>" + esc(text) + "</h2>" +
      (withRetry ? '<button class="btn btn-solid" id="lv-retry">' + esc(T.retry) + "</button>" : "") +
      "</div>";
    var retry = document.getElementById("lv-retry");
    if (retry) retry.addEventListener("click", function () { open(); });
  }

  function open() {
    shell.innerHTML = '<div class="exam-intro"><span class="eyebrow">' + esc(T.exam) + "</span><h2>" + esc(T.loading) + "</h2></div>";
    fetch(api("/api/exam?id=" + encodeURIComponent(examId)), { cache: "no-store" })
      .then(function (res) {
        if (res.status === 404) throw new Error("not_found");
        if (!res.ok) throw new Error("failed");
        return res.json();
      })
      .then(function (data) {
        exam = data;
        if (!Array.isArray(state.answers) || state.answers.length !== exam.count) {
          state.answers = new Array(exam.count).fill(-1);
        }
        if (state.result) {
          renderResult(state.result, true);
        } else if (state.startedAt) {
          renderExam(true);
        } else {
          renderIntro();
        }
      })
      .catch(function (error) {
        errorPanel(error && error.message === "not_found" ? T.notFound : T.failed, error && error.message !== "not_found");
      });
  }

  function facts() {
    var chips = [
      num(exam.count) + " " + T.questions,
      num(Math.round(exam.durationSeconds / 60)) + " " + T.minutes,
      num(exam.count) + " " + T.marks,
    ];
    if (exam.grade) chips.push(exam.grade);
    return chips.map(function (chip) { return '<span class="chip">' + esc(chip) + "</span>"; }).join("");
  }

  function renderIntro() {
    shell.innerHTML =
      '<div class="exam-intro" id="lv-intro">' +
      '<span class="eyebrow">' + esc(T.exam) + "</span>" +
      "<h2>" + esc(exam.title) + "</h2>" +
      "<p>" + esc(exam.meta || (num(exam.count) + " " + T.questions)) + "</p>" +
      '<div class="exam-facts">' + facts() + "</div>" +
      '<div class="field" style="max-width:420px"><label for="lv-name">' + esc(T.nameLabel) + "</label>" +
      '<input id="lv-name" maxlength="40" autocomplete="name" placeholder="' + esc(T.namePlaceholder) + '" value="' + esc(state.name || "") + '"></div>' +
      '<button class="btn btn-solid" id="lv-start">' + esc(T.start) + "</button>" +
      '<p class="gen-hint" id="lv-namehint" style="margin-top:10px">' + esc(T.nameHint) + "</p>" +
      "</div>";
    document.getElementById("lv-start").addEventListener("click", function () {
      var name = document.getElementById("lv-name").value.trim();
      if (!name) {
        var hint = document.getElementById("lv-namehint");
        hint.textContent = T.nameNeeded;
        hint.style.color = "#E08A6B";
        document.getElementById("lv-name").focus();
        return;
      }
      state.name = name.slice(0, 40);
      state.startedAt = new Date().toISOString();
      state.deadline = Date.now() + exam.durationSeconds * 1000;
      state.result = null;
      save(state);
      renderExam(false);
    });
  }

  function paintQuestions() {
    var wrap = document.getElementById("lv-q");
    if (!wrap) return;
    wrap.innerHTML = exam.questions
      .map(function (q, qi) {
        var done = state.answers[qi] > -1;
        return (
          '<div class="qcard' + (done ? " done" : "") + '">' +
          '<div class="qh"><span class="qn">' + esc(T.questions) + " " + num(qi + 1) + "</span>" +
          '<span class="qstate' + (done ? " done" : "") + '">' + (done ? esc(T.answered) : esc(T.unanswered)) + "</span></div>" +
          '<div class="qt">' + esc(q.text) + "</div>" +
          '<div class="opts">' +
          q.options
            .map(function (option, oi) {
              return (
                '<div class="opt' + (state.answers[qi] === oi ? " sel" : "") + '" data-q="' + qi + '" data-o="' + oi + '">' +
                '<span class="k">' + LETTERS[oi] + "</span><span>" + esc(option) + "</span></div>"
              );
            })
            .join("") +
          "</div></div>"
        );
      })
      .join("");
    wrap.querySelectorAll(".opt").forEach(function (el) {
      el.addEventListener("click", function () {
        state.answers[+el.dataset.q] = +el.dataset.o;
        save(state);
        paintQuestions();
        paintProgress();
      });
    });
  }

  function paintProgress() {
    var answered = state.answers.filter(function (a) { return a > -1; }).length;
    var prog = document.getElementById("lv-prog");
    var cnt = document.getElementById("lv-count");
    var submit = document.getElementById("lv-submit");
    var hint = document.getElementById("lv-hint");
    if (prog) prog.style.width = (answered / exam.count) * 100 + "%";
    if (cnt) cnt.textContent = num(answered) + " / " + num(exam.count);
    if (submit) submit.disabled = answered < exam.count;
    if (hint) {
      hint.textContent = answered < exam.count ? T.left + " " + num(exam.count - answered) + " " + T.questions : T.allAnswered;
    }
  }

  function startTimer() {
    if (timer) clearInterval(timer);
    var el = document.getElementById("lv-time");
    function tick() {
      var shown = remaining();
      if (el) el.textContent = mmss(shown);
      if (shown <= 0) {
        clearInterval(timer);
        timer = null;
        handIn(true);
      }
    }
    tick();
    timer = setInterval(tick, 1000);
  }

  function renderExam(resumed) {
    if (resumed && !state.deadline) state.deadline = Date.now() + exam.durationSeconds * 1000;
    shell.innerHTML =
      '<div class="exam-bar" id="lv-bar">' +
      '<div class="eb-l"><span class="eb-timer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg><span id="lv-time">' + mmss(remaining()) + "</span></span>" +
      '<div class="eb-prog"><i id="lv-prog"></i></div></div>' +
      '<span class="eb-count" id="lv-count"></span></div>' +
      (resumed ? '<div class="callout" style="margin-bottom:16px">' + esc(T.resume) + "</div>" : "") +
      '<div id="lv-q"></div>' +
      '<div class="exam-foot" id="lv-foot"><span class="eb-count" id="lv-hint"></span>' +
      '<button class="btn btn-solid" id="lv-submit" disabled>' + esc(T.handIn) + "</button></div>" +
      '<div class="res" id="lv-res"></div>';
    paintQuestions();
    paintProgress();
    startTimer();
    document.getElementById("lv-submit").addEventListener("click", function () { handIn(false); });
  }

  function handIn(auto) {
    if (state.result) return;
    var submit = document.getElementById("lv-submit");
    if (!auto && submit && submit.disabled) return;
    if (timer) { clearInterval(timer); timer = null; }
    if (submit) { submit.disabled = true; submit.textContent = T.submitting; }
    var elapsed = Math.max(0, exam.durationSeconds - remaining());
    fetch(api("/api/exam?id=" + encodeURIComponent(examId)), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: state.name,
        answers: state.answers,
        durationSeconds: Math.max(0, Math.round(elapsed)),
      }),
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) throw new Error(data.error || "failed");
          return data;
        });
      })
      .then(function (result) {
        result.elapsed = elapsed;
        state.result = result;
        save(state);
        renderResult(result, false);
      })
      .catch(function () {
        if (submit) { submit.disabled = false; submit.textContent = T.handIn; }
        var hint = document.getElementById("lv-hint");
        if (hint) {
          hint.textContent = T.submitFailed;
          hint.style.color = "#E08A6B";
        }
      });
  }

  function renderResult(result, fromReload) {
    var pct = result.pct;
    var C = 2 * Math.PI * 56;
    var head = pct >= 80 ? T.good : pct >= 50 ? T.ok : T.weak;
    var spent = Number(result.elapsed) || (exam ? Math.max(0, exam.durationSeconds - remaining()) : 0);
    shell.innerHTML =
      '<div class="scorecard"><div class="ring"><svg viewBox="0 0 132 132">' +
      '<circle cx="66" cy="66" r="56" stroke="rgba(243,239,231,.12)" stroke-width="4" fill="none"/>' +
      '<circle cx="66" cy="66" r="56" stroke="#D9A45B" stroke-width="4" fill="none" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C - (C * pct) / 100) + '"/></svg>' +
      "<div><b>" + num(result.score) + "/" + num(result.total) + "</b><span>" + num(pct) + "%</span></div></div>" +
      '<div class="score-txt"><span class="eyebrow">' + esc(T.result) + "</span><h2>" + esc(head) + "</h2>" +
      "<p>" + esc(result.name) + " · " + num(result.score) + " / " + num(result.total) + " · " + mmss(spent) + "</p>" +
      '<p style="color:var(--ink-3);font-size:13px">' + esc(fromReload ? T.alreadySent : T.sent) + "</p></div></div>" +
      result.review
        .map(function (q, qi) {
          var right = q.chosen === q.correctIndex;
          var chosenText = q.chosen > -1 ? q.options[q.chosen] : T.notAnswered;
          return (
            '<div class="rev' + (right ? "" : " bad") + '"><div class="rt">' + num(qi + 1) + ". " + esc(q.text) + "</div>" +
            '<div class="ra">' + esc(right ? T.yourAnswer : T.rightAnswer) + esc(right ? chosenText : q.options[q.correctIndex]) + "</div>" +
            (right ? "" : '<div class="ra" style="color:var(--ink-3);font-size:13px">' + esc(q.chosen > -1 ? T.yourAnswerWrong : T.notAnswered) + ": " + esc(chosenText) + "</div>") +
            '<div style="color:var(--ink-3);font-size:13.5px;margin-top:6px">' + esc(q.explanation) + "</div></div>"
          );
        })
        .join("") +
      '<div class="exam-foot"><a class="btn btn-line" href="' + (LANG === "ar" ? "lesson.ar.html" : "lesson.html") + '">' + esc(T.backToLesson) + "</a></div>";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  open();
})();
