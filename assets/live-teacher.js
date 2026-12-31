/**
 * The teacher's side of a real exam: the link to send the class, and the class's results.
 *
 * A generated exam is saved on the server first, then the page shows the student link and
 * keeps { id, teacher key } in this browser so the panel can read that exam's submissions.
 * A teacher opening the panel on another device can add an exam back with the results link
 * (teacher.html?e=<id>&t=<key>).
 */
(function () {
  var LANG = (document.documentElement.lang || "").toLowerCase().indexOf("ar") === 0 ? "ar" : "en";
  var AR = LANG === "ar";
  var STORE = "ashraf.exams.v1";
  var EXAM_PAGE = AR ? "exam.ar.html" : "exam.html";

  // The teacher's page is served from two addresses: this deployment, and the GitHub Pages
  // copy the teacher already has open. On Pages the API is this deployment, on another origin.
  var API =
    window.ASHRAF_API_BASE != null
      ? window.ASHRAF_API_BASE
      : /\.github\.io$/i.test(location.hostname)
      ? "https://ashraf-demo-six.vercel.app"
      : "";
  function api(path) {
    return API + path;
  }

  var T = AR
    ? {
        linkTitle: "لينك الامتحان للطلبة — ابعتهم يفتحوه ويكتبوا اسمهم",
        copy: "انسخ اللينك",
        copied: "اتنسخ",
        open: "افتحه",
        results: "لينك النتايج (الخاص بيك انت)",
        saved: "الامتحان اتحفظ، وبقى ليه لينك للطلبة.",
        storeDown: "التخزين مش متظبط على السيرفر دلوقتي، فالامتحان مش هيتحفظ.",
        busy: "في امتحانات كتير اتولدت في وقت قصير. جرّب بعد شوية.",
        failed: "الامتحان اتولد بس مش اتحفظ، فمش هينفع الطلبة يفتحوه. جرّب تولّده تاني.",
        realTag: "بيانات حقيقية",
        realNote: "اللي تحت ده اللي الطلبة سلّموه فعلاً من موبايلاتهم. النتيجة بتظهر هنا أول ما يسلموا.",
        refresh: "حدّث النتايج",
        submitted: "سلّموا",
        none: "لسه محدش سلّم الامتحان ده.",
        summary: "ملخص",
        average: "المتوسط",
        best: "أعلى",
        worst: "أقل",
        loading: "بنقرا النتايج…",
        noExams: "لسه مفيش امتحانات. ولّد امتحان من مادتك، وابعت اللينك للطلبة، ونتايجهم هتظهر هنا.",
        noExamsShort: "لسه مفيش امتحانات.",
        classResultsNote: "النتايج الحقيقية للطلبة اللي سلّموا هتظهر هنا.",
        noClassResults: "النتايج هتظهر هنا بعد ما الطلبة يسلّموا أول امتحان.",
        questions: "أسئلة",
        minutes: "دقايق",
      }
    : {
        linkTitle: "The exam link for the class — send it and they enter their name",
        copy: "Copy the link",
        copied: "Copied",
        open: "Open it",
        results: "Results link (yours only)",
        saved: "The exam is saved and has a link for students.",
        storeDown: "Exam storage is not set up on this server right now, so the exam cannot be saved.",
        busy: "Too many exams generated in a short time. Try again in a bit.",
        failed: "The exam was generated but not saved, so students cannot open it. Generate it again.",
        realTag: "Real data",
        realNote: "Below is what students actually handed in from their own phones. A result appears here as soon as they submit.",
        refresh: "Refresh results",
        submitted: "submitted",
        none: "Nobody has submitted this exam yet.",
        summary: "Summary",
        average: "Average",
        best: "Best",
        worst: "Lowest",
        loading: "Reading the results…",
        noExams: "No exams yet. Generate one from your material, send the class its link, and their results appear here.",
        noExamsShort: "No exams yet.",
        classResultsNote: "Real results from students who hand in will appear here.",
        noClassResults: "Results will appear here after students hand in their first exam.",
        questions: "questions",
        minutes: "minutes",
      };

  var ARD = "٠١٢٣٤٥٦٧٨٩";
  function num(value) {
    var s = String(value);
    return AR ? s.replace(/[0-9]/g, function (d) { return ARD[+d]; }) : s;
  }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function load() {
    try {
      var list = JSON.parse(localStorage.getItem(STORE) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }
  function save(list) {
    try {
      localStorage.setItem(STORE, JSON.stringify(list.slice(0, 40)));
    } catch (e) {}
  }
  function remember(entry) {
    var list = load().filter(function (item) { return item.id !== entry.id; });
    list.unshift(entry);
    save(list);
    return list;
  }
  function metaLine(entry) {
    var minutes = Number(entry.minutes);
    var parts = [];
    if (entry.count) parts.push(num(entry.count) + " " + T.questions);
    if (minutes) parts.push(num(minutes) + " " + T.minutes);
    return parts.join(" · ");
  }
  function when(iso) {
    var date = new Date(iso);
    if (isNaN(date)) return "";
    var now = new Date();
    var sameDay = date.toDateString() === now.toDateString();
    var time = date.toLocaleTimeString(AR ? "ar-EG" : "en-GB", { hour: "2-digit", minute: "2-digit" });
    if (sameDay) return time;
    return date.toLocaleDateString(AR ? "ar-EG" : "en-GB", { day: "2-digit", month: "2-digit" }) + " · " + time;
  }

  function linkBlock(saved) {
    var panel = document.getElementById("genpanel");
    if (!panel) return;
    var foot = panel.querySelector(".gen-foot");
    if (!foot) return;
    var old = document.getElementById("lv-link");
    if (old) old.remove();
    // Built from the folder this page is in, so the same link works on Pages (/ashraf-demo/)
    // and on this deployment (/).
    var dir = location.href.split("#")[0].split("?")[0].replace(/[^\/]*$/, "");
    var studentUrl = dir + EXAM_PAGE + "?e=" + saved.id;
    var resultsUrl = dir + location.pathname.split("/").pop() + "?e=" + saved.id + "&t=" + saved.token;
    var box = document.createElement("div");
    box.id = "lv-link";
    box.style.cssText = "flex:1 1 100%;border:1px solid rgba(217,164,91,.35);background:rgba(217,164,91,.06);padding:12px 14px;margin-top:4px";
    box.innerHTML =
      '<div style="font-size:12px;letter-spacing:.04em;color:rgba(243,239,231,.62);margin-bottom:8px">' + esc(T.linkTitle) + "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
      '<input id="lv-link-input" readonly value="' + esc(studentUrl) + '" style="flex:1 1 220px;min-width:0;background:rgba(5,8,9,.75);border:1px solid rgba(243,239,231,.16);color:#fff;font-family:inherit;font-size:13px;padding:10px 12px" dir="ltr">' +
      '<button type="button" class="btn btn-solid" id="lv-copy">' + esc(T.copy) + "</button>" +
      '<a class="btn btn-line" id="lv-open" href="' + esc(studentUrl) + '" target="_blank" rel="noopener">' + esc(T.open) + "</a>" +
      "</div>" +
      '<div style="font-size:11.5px;color:rgba(243,239,231,.45);margin-top:9px"><a id="lv-results-link" href="' + esc(resultsUrl) + '" style="color:var(--gold-2)">' + esc(T.results) + "</a></div>";
    foot.insertBefore(box, foot.firstChild);
    var input = document.getElementById("lv-link-input");
    document.getElementById("lv-copy").addEventListener("click", function () {
      input.select();
      input.setSelectionRange(0, input.value.length);
      var done = function () {
        var button = document.getElementById("lv-copy");
        var label = button.textContent;
        button.textContent = T.copied;
        setTimeout(function () { button.textContent = label; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(input.value).then(done, function () { document.execCommand("copy"); done(); });
      } else {
        document.execCommand("copy");
        done();
      }
    });
  }

  function renderList() {
    var list = load();
    var holder = document.getElementById("exlist");
    if (!holder) return;
    holder.querySelectorAll("[data-live-exam]").forEach(function (el) { el.remove(); });
    holder.querySelectorAll("[data-empty-state]").forEach(function (el) { el.remove(); });
    if (!list.length) {
      var empty = document.createElement("div");
      empty.className = "att-empty";
      empty.setAttribute("data-empty-state", "1");
      empty.textContent = T.noExamsShort;
      holder.appendChild(empty);
      return;
    }
    list.forEach(function (entry) {
      var row = document.createElement("a");
      row.className = "erow";
      row.setAttribute("data-live-exam", entry.id);
      row.href = EXAM_PAGE + "?e=" + entry.id;
      row.target = "_blank";
      row.rel = "noopener";
      row.innerHTML = "<b>" + esc(entry.title) + "</b><span>" + esc(metaLine(entry)) + "</span>";
      holder.insertBefore(row, holder.firstChild);
    });
  }

  function classResultDate(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return "—";
    return date.toLocaleDateString(AR ? "ar-EG" : "en-GB", { day: "2-digit", month: "long" });
  }

  function summaryRows(stats) {
    stats = stats || {};
    function score(value) { return value == null ? "—" : num(value) + "%"; }
    return '<div class="att-row"><div class="att-l"><b>' + esc(T.average) + "</b></div><span class=\"att-score\">" + score(stats.average) + "</span></div>" +
      '<div class="att-row"><div class="att-l"><b>' + esc(T.best) + "</b></div><span class=\"att-score\">" + score(stats.best) + "</span></div>" +
      '<div class="att-row"><div class="att-l"><b>' + esc(T.worst) + "</b></div><span class=\"att-score\">" + score(stats.worst) + "</span></div>";
  }

  function summaryColumn(count, stats) {
    return '<div class="att-col" style="border-inline-start:1px dashed rgba(243,239,231,.16);padding-inline-start:clamp(12px,2vw,22px)">' +
      '<div class="att-h"><span>' + esc(T.summary) + "</span><i>" + num(count) + "</i></div>" + summaryRows(stats) + "</div>";
  }

  function renderClassResults(results) {
    var holder = document.getElementById("class-results-list");
    var note = document.getElementById("class-results-note");
    if (!holder) return;
    var rows = (results || []).slice().sort(function (a, b) {
      return Date.parse(b.submittedAt || "") - Date.parse(a.submittedAt || "");
    }).slice(0, 3);
    if (note) note.textContent = rows.length ? T.classResultsNote : T.noClassResults;
    while (rows.length < 3) rows.push(null);
    holder.innerHTML = rows.map(function (result) {
      if (!result) {
        return '<div class="smp-row"><div class="smp-top"><b>—</b><span class="smp-sc">—</span></div>' +
          '<div class="smp-bar"><i style="width:0%"></i></div><div class="smp-meta"><span>—</span><span>—</span><span>—</span></div></div>';
      }
      var total = Number(result.total) || 0;
      var score = Number(result.score);
      var pct = total ? Math.round((score / total) * 100) : 0;
      var exam = result.exam || {};
      return '<div class="smp-row"><div class="smp-top"><b>' + esc(result.name) + '</b><span class="smp-sc">' + num(pct) + '%</span></div>' +
        '<div class="smp-bar"><i style="width:' + pct + '%"></i></div><div class="smp-meta"><span>' + esc(exam.grade || "—") + '</span><span>' +
        esc(exam.title || "—") + '</span><span>' + esc(classResultDate(result.submittedAt)) + '</span></div></div>';
    }).join("");
  }

  function renderAttendance() {
    var list = load();
    var holder = document.getElementById("att");
    if (!holder) return;
    var note = document.getElementById("att-note");
    if (note) note.textContent = T.realNote;
    var classResults = [];
    renderClassResults(classResults);
    if (!list.length) {
      holder.innerHTML =
        '<article class="att-ex"><div class="att-cols">' +
        '<div class="att-col"><div class="att-h"><span>' + esc(T.submitted) + '</span><i>0</i></div><div class="att-empty">' + esc(T.noExams) + '</div></div>' +
        summaryColumn(0, {}) + '</div></article>';
      return;
    }
    holder.innerHTML = list
      .map(function (entry) {
        return (
          '<article class="att-ex" data-live-exam="' + esc(entry.id) + '">' +
          '<div class="att-head"><div class="att-ht"><b>' + esc(entry.title) + "</b><span>" +
          esc(metaLine(entry)) + "</span></div>" +
          '<span class="att-count" id="lv-count-' + esc(entry.id) + '">…</span></div>' +
          '<div class="att-cols" id="lv-cols-' + esc(entry.id) + '"><div class="att-col"><div class="att-empty">' + esc(T.loading) + "</div></div>" +
          summaryColumn(0, {}) + '</div></article>'
        );
      })
      .join("");

    list.forEach(function (entry) {
      fetch(api("/api/exam?id=" + encodeURIComponent(entry.id) + "&t=" + encodeURIComponent(entry.token)), { cache: "no-store" })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          var cols = document.getElementById("lv-cols-" + entry.id);
          var count = document.getElementById("lv-count-" + entry.id);
          if (!cols || !count) return;
          if (!data || !data.submissions) {
            cols.innerHTML = '<div class="att-col"><div class="att-empty">' + esc(T.failed) + "</div></div>" + summaryColumn(0, {});
            return;
          }
          var total = (data.exam && data.exam.count) || entry.count;
          count.innerHTML = "<b>" + num(data.submissions.length) + "</b> / <b>" + num(total) + "</b> " + esc(T.submitted);
          if (data.submissions.length) {
            data.submissions.forEach(function (sub) {
              classResults.push({
                name: sub.name,
                score: sub.score,
                total: sub.total,
                submittedAt: sub.submittedAt,
                exam: data.exam || {},
              });
            });
            renderClassResults(classResults);
          }
          var stats = data.stats || {};
          var rows = data.submissions.length
            ? data.submissions.map(function (sub) {
                var pct = sub.total ? Math.round((sub.score / sub.total) * 100) : 0;
                return '<div class="att-row"><div class="att-l"><b>' + esc(sub.name) + "</b>" +
                  '<div class="att-bar"><i style="width:' + pct + '%"></i></div>' +
                  '<small style="color:var(--ink-3);font-size:11px">' + esc(when(sub.submittedAt)) + "</small></div>" +
                  '<span class="att-score">' + num(sub.score) + "/" + num(sub.total) + " · " + num(pct) + "%</span></div>";
              }).join("")
            : '<div class="att-empty">' + esc(T.none) + "</div>";
          cols.innerHTML =
            '<div class="att-col"><div class="att-h"><span>' + esc(T.submitted) + "</span><i>" + num(data.submissions.length) + "</i></div>" + rows + "</div>" +
            summaryColumn(data.submissions.length, stats);
        })
        .catch(function () {
          var cols = document.getElementById("lv-cols-" + entry.id);
          if (cols) cols.innerHTML = '<div class="att-col"><div class="att-empty">' + esc(T.failed) + "</div></div>" + summaryColumn(0, {});
        });
    });
  }

  function addRefreshButton() {
    var panel = document.getElementById("att-panel");
    if (!panel) return;
    var heading = panel.querySelector("h3");
    if (!heading || document.getElementById("lv-refresh")) return;
    var button = document.createElement("button");
    button.type = "button";
    button.id = "lv-refresh";
    button.className = "btn btn-line";
    button.style.cssText = "font-size:12px;padding:7px 12px;margin-inline-start:10px";
    button.textContent = T.refresh;
    button.addEventListener("click", function () { renderAttendance(); });
    heading.appendChild(button);
  }

  /** Saves a generated exam and puts its student link in front of the teacher. */
  function publish(payload) {
    return fetch(api("/api/exams"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) {
            var error = new Error(data.error || "failed");
            error.code = data.error || "failed";
            throw error;
          }
          return data;
        });
      })
      .then(function (saved) {
        remember({
          id: saved.id,
          token: saved.token,
          title: saved.title || payload.title,
          meta: payload.meta || "",
          minutes: Math.round((Number(payload.durationSeconds) || 600) / 60),
          count: saved.count,
          lang: saved.lang,
          createdAt: new Date().toISOString(),
        });
        linkBlock(saved);
        renderList();
        renderAttendance();
        return saved;
      });
  }

  function message(error) {
    var code = error && error.code;
    if (code === "store_unavailable") return T.storeDown;
    if (code === "rate_limited") return T.busy;
    return T.failed;
  }

  function init() {
    var params = new URLSearchParams(location.search);
    var id = params.get("e");
    var token = params.get("t");
    if (id && token) {
      remember({ id: id, token: token, title: id, meta: "", count: 0, createdAt: new Date().toISOString() });
      fetch(api("/api/exam?id=" + encodeURIComponent(id) + "&t=" + encodeURIComponent(token)), { cache: "no-store" })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          if (!data || !data.exam) return;
          var list = load().map(function (item) {
            if (item.id !== id) return item;
            return { id: id, token: token, title: data.exam.title, meta: data.exam.meta || "", minutes: Math.round((data.exam.durationSeconds || 600) / 60), count: data.exam.count, lang: data.exam.lang, createdAt: item.createdAt };
          });
          save(list);
          renderList();
          renderAttendance();
        })
        .catch(function () {});
    }
    addRefreshButton();
    renderList();
    renderAttendance();
  }

  window.AshrafExams = { publish: publish, message: message, refresh: renderAttendance, init: init };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
