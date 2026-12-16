/* Casing & Handling Equipment Course — interactions */
(function () {
  'use strict';

  var PROGRESS_KEY = 'chc-progress-v1';
  var BEST_EXAM_KEY = 'chc-exam-best-v1';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  var UNIT_RE = /(\d+(?:[.,]\d+)?)\s*(ft-lb|ft·lb|N·m|Nm|bbl\/ft|BPM|gpm|LPM|L\/min|l\/min|bbl|bar|L\/min|kW|kWh|tonne|tons|ton|lb\/ft|psi|kPa|MPa|°F|°C|°|mm|cm²|cm2|cm³|cm3|rpm|cSt|µm|micron|kg|ml|L|ft|in|gal|min|s|%)(?![A-Za-z0-9])/g;
  function rich(s) {
    return esc(s).replace(UNIT_RE, '<bdi dir="ltr">$1 $2</bdi>');
  }

  /* ---------- Progress ---------- */
  function getProgress() {
    try {
      var raw = localStorage.getItem(PROGRESS_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveProgress(arr) {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(Array.from(new Set(arr)))); } catch (e) {}
  }
  function isDone(id) { return getProgress().indexOf(id) !== -1; }
  function setDone(id, done) {
    var arr = getProgress();
    var i = arr.indexOf(id);
    if (done && i === -1) arr.push(id);
    if (!done && i !== -1) arr.splice(i, 1);
    saveProgress(arr);
    renderProgress();
  }
  function totalModules() { return Number(document.body.getAttribute('data-total') || 0); }

  function renderProgress() {
    var total = totalModules() || 15;
    var done = getProgress().filter(function (id) { return id; }).length;
    var pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;

    $$('[data-progress-fill]').forEach(function (el) { el.style.width = pct + '%'; });
    $$('[data-progress-text]').forEach(function (el) { el.textContent = pct + '%'; });
    $$('[data-progress-count]').forEach(function (el) { el.textContent = done + ' من ' + total; });

    // module cards
    $$('[data-course-card]').forEach(function (card) {
      var id = card.getAttribute('data-course-card');
      card.classList.toggle('is-done', isDone(id));
    });

    // sidebar links
    $$('[data-side-id]').forEach(function (link) {
      link.classList.toggle('is-done', isDone(link.getAttribute('data-side-id')));
    });

    // complete button state
    var btn = $('#mark-complete');
    if (btn) {
      var id = btn.getAttribute('data-id');
      if (isDone(id)) {
        btn.textContent = '✓ مكتملة — إلغاء الإكمال';
        btn.classList.remove('btn-teal');
        btn.classList.add('btn-outline');
      } else {
        btn.textContent = 'علّم الوحدة كمكتملة';
        btn.classList.add('btn-teal');
        btn.classList.remove('btn-outline');
      }
    }
  }

  /* ---------- Header / nav ---------- */
  function initNav() {
    var btn = $('.menu-btn');
    var links = $('.nav-links');
    if (btn && links) {
      btn.addEventListener('click', function () {
        links.classList.toggle('open');
        btn.setAttribute('aria-expanded', links.classList.contains('open') ? 'true' : 'false');
      });
    }
    // active nav
    var page = document.body.getAttribute('data-page');
    if (page) {
      $$('.nav-links a').forEach(function (a) {
        if (a.getAttribute('data-nav') === page) a.classList.add('active');
      });
    }
    // sidebar active by module id
    var mod = document.body.getAttribute('data-module');
    if (mod) {
      $$('.sidebar a').forEach(function (a) {
        if (a.getAttribute('data-side-id') === mod) a.classList.add('active');
      });
    }
  }

  /* ---------- Mark complete ---------- */
  function initComplete() {
    var btn = $('#mark-complete');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-id');
      setDone(id, !isDone(id));
      if (isDone(id)) {
        var bar = $('#complete-msg');
        if (bar) bar.textContent = 'تم تسجيل الوحدة. أحسنت — تابع للوحدة التالية.';
      }
    });
  }

  /* ---------- Module quiz ---------- */
  function initQuiz() {
    var root = $('#quiz-app');
    var holder = $('#quiz-data');
    if (!root || !holder) return;

    var data;
    try { data = JSON.parse(holder.textContent); } catch (e) { return; }
    if (!Array.isArray(data) || !data.length) return;

    var moduleId = document.body.getAttribute('data-module') || '';
    var passMark = Math.ceil(data.length * 0.8);
    var submitted = false;

    function render() {
      submitted = false;
      root.innerHTML = '';

      var head = document.createElement('div');
      head.className = 'quiz-head';
      head.innerHTML = '<h2>اختبر فهمك</h2><span class="score-pill">' + data.length + ' أسئلة · النجاح ' + passMark + '</span>';
      root.appendChild(head);

      data.forEach(function (item, qi) {
        var q = document.createElement('div');
        q.className = 'q';
        q.setAttribute('data-qi', qi);
        var html = '<div class="q-title"><span>' + (qi + 1) + '.</span><div>' + rich(item.q) + '</div></div><div class="opts">';
        item.options.forEach(function (opt, oi) {
          html += '<label class="opt" data-oi="' + oi + '">' +
            '<input type="radio" name="q' + qi + '" value="' + oi + '">' +
            '<span>' + rich(opt) + '</span><span class="mark"></span></label>';
        });
        html += '</div><div class="explain">' + rich(item.explain || '') + '</div>';
        q.innerHTML = html;
        root.appendChild(q);
      });

      var actions = document.createElement('div');
      actions.className = 'quiz-actions';
      actions.innerHTML = '<button class="btn btn-teal" id="quiz-submit" type="button">صحّح الإجابات</button>' +
        '<button class="btn btn-outline hide" id="quiz-retry" type="button">إعادة المحاولة</button>' +
        '<span class="muted" id="quiz-hint" style="font-size:13px">أجب على جميع الأسئلة ثم اضغط تصحيح.</span>';
      root.appendChild(actions);

      var result = document.createElement('div');
      result.className = 'quiz-result';
      result.id = 'quiz-result';
      root.appendChild(result);

      $('#quiz-submit').addEventListener('click', submit);
      var retry = $('#quiz-retry');
      retry.addEventListener('click', render);
    }

    function submit() {
      if (submitted) return;
      var unanswered = 0;
      var correct = 0;

      data.forEach(function (item, qi) {
        var q = $('.q[data-qi="' + qi + '"]', root);
        var picked = $('input[name="q' + qi + '"]:checked', q);
        var answer = Number(item.answer);
        var oi = picked ? Number(picked.value) : -1;
        if (!picked) unanswered++;
        else if (oi === answer) correct++;
        $$('.opt', q).forEach(function (optEl) {
          var idx = Number(optEl.getAttribute('data-oi'));
          if (idx === answer) {
            optEl.classList.add('correct');
            $('.mark', optEl).textContent = '✓';
          } else if (idx === oi) {
            optEl.classList.add('wrong');
            $('.mark', optEl).textContent = '✕';
          }
          var input = $('input', optEl);
          if (input) input.disabled = true;
        });
        q.classList.add('answered');
      });

      submitted = true;
      var hint = $('#quiz-hint');
      if (hint) hint.textContent = '';

      var result = $('#quiz-result');
      var pct = Math.round((correct / data.length) * 100);
      var passed = correct >= passMark;
      result.className = 'quiz-result show ' + (passed ? 'pass' : 'fail');
      result.innerHTML = 'نتيجتك: <b>' + correct + ' من ' + data.length + '</b> (' + pct + '%) — ' +
        (passed ? 'ممتاز، اجتزت الاختبار. يمكنك الآن تعليم الوحدة كمكتملة.' : 'تحتاج ' + passMark + ' إجابات صحيحة. راجع الشرح وأعد المحاولة.') +
        (unanswered ? '<br><small>تركت ' + unanswered + ' سؤالًا دون إجابة.</small>' : '');

      var submitBtn = $('#quiz-submit');
      if (submitBtn) submitBtn.classList.add('hide');
      var retryBtn = $('#quiz-retry');
      if (retryBtn) retryBtn.classList.remove('hide');

      if (passed && moduleId) {
        setDone(moduleId, true);
        var msg = $('#complete-msg');
        if (msg) msg.textContent = 'تم اجتياز اختبار الوحدة وتسجيلها كمكتملة.';
      }
    }

    render();
    renderProgress();
  }

  /* ---------- Final exam ---------- */
  function initExam() {
    var app = $('#exam-app');
    if (!app || !Array.isArray(window.EXAM_BANK) || !window.EXAM_BANK.length) return;

    var bank = window.EXAM_BANK.slice();
    var QUESTION_COUNT = Math.min(20, bank.length);
    var PASS_RATIO = 0.7;
    var DURATION = 25 * 60; // seconds
    var questions = [];
    var timerId = null;
    var submitted = false;

    function shuffle(a) {
      var arr = a.slice();
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }

    function pick() {
      return shuffle(bank).slice(0, QUESTION_COUNT);
    }

    function intro() {
      submitted = false;
      app.innerHTML =
        '<div class="exam-intro">' +
        '<h2 class="mt-0">الاختبار النهائي للمسار</h2>' +
        '<p class="muted">' + QUESTION_COUNT + ' سؤالًا عشوائيًا من بنك أسئلة الوحدات. النجاح بـ ' +
        Math.ceil(QUESTION_COUNT * PASS_RATIO) + ' إجابة صحيحة على الأقل (70%).</p>' +
        '<ul>' +
        '<li>المدة: 25 دقيقة.</li>' +
        '<li>الأسئلة اختيار من متعدد، بلا رجوع بعد الإرسال.</li>' +
        '<li>يمكنك إعادة المحاولة لتحسين نتيجتك.</li>' +
        '</ul>' +
        '<button class="btn btn-teal" id="exam-start" type="button">ابدأ الاختبار</button>' +
        '</div>';
      $('#exam-start').addEventListener('click', start);
    }

    function start() {
      submitted = false;
      questions = pick();
      var html = '<div class="exam-topbar"><b>الاختبار النهائي</b><div class="timer" id="exam-timer">25:00</div></div><div id="exam-questions">';
      questions.forEach(function (item, qi) {
        html += '<div class="q" data-qi="' + qi + '"><div class="q-title"><span>' + (qi + 1) + '.</span><div>' + rich(item.q) + '</div></div><div class="opts">';
        item.options.forEach(function (opt, oi) {
          html += '<label class="opt"><input type="radio" name="ex' + qi + '" value="' + oi + '"><span>' + rich(opt) + '</span></label>';
        });
        html += '</div></div>';
      });
      html += '</div><div class="quiz-actions"><button class="btn btn-primary" id="exam-submit" type="button">إرسال الإجابات</button>' +
        '<span class="muted" id="exam-progress" style="font-size:13px"></span></div><div id="exam-result"></div>';
      app.innerHTML = html;

      $('#exam-submit').addEventListener('click', submit);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      startTimer();
    }

    function startTimer() {
      var left = DURATION;
      var el = $('#exam-timer');
      function tick() {
        var m = Math.floor(left / 60), s = left % 60;
        if (el) el.textContent = m + ':' + (s < 10 ? '0' : '') + s;
        if (left <= 0) { stopTimer(); submit(true); return; }
        left--;
      }
      tick();
      timerId = setInterval(tick, 1000);
    }
    function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }

    function submit(auto) {
      if (submitted) return;
      submitted = true;
      stopTimer();
      var correct = 0;
      var wrongModules = {};

      questions.forEach(function (item, qi) {
        var q = $('.q[data-qi="' + qi + '"]', app);
        var picked = $('input[name="ex' + qi + '"]:checked', q);
        var oi = picked ? Number(picked.value) : -1;
        if (oi === Number(item.answer)) correct++;
        else if (item.module) wrongModules[item.module] = true;

        $$('.opt', q).forEach(function (optEl, idx) {
          if (idx === Number(item.answer)) optEl.classList.add('correct');
          else if (idx === oi) optEl.classList.add('wrong');
          var input = $('input', optEl); if (input) input.disabled = true;
        });
      });

      var total = questions.length;
      var pct = Math.round((correct / total) * 100);
      var passed = pct >= PASS_RATIO * 100;
      var best = 0;
      try { best = Number(localStorage.getItem(BEST_EXAM_KEY) || 0); } catch (e) {}
      if (pct > best) { try { localStorage.setItem(BEST_EXAM_KEY, String(pct)); } catch (e) {} best = Math.max(best, pct); }

      var review = Object.keys(wrongModules);
      var html = '<div class="result-hero">' +
        '<div class="big">' + pct + '%</div>' +
        '<div class="verdict" style="color:' + (passed ? 'var(--ok)' : 'var(--bad)') + '">' +
        (passed ? 'مبروك، اجتزت الاختبار' : 'لم تجتز هذه المرة') + '</div>' +
        '<p class="muted">' + correct + ' إجابة صحيحة من ' + total + ' · أفضل نتيجة: ' + best + '%</p>' +
        (review.length ? '<p class="muted">راجع وحدات: ' + review.map(esc).join(' · ') + '</p>' : '') +
        '<div class="quiz-actions" style="justify-content:center">' +
        '<button class="btn btn-teal" id="exam-again" type="button">إعادة المحاولة</button>' +
        '<a class="btn btn-outline" href="roadmap.html">العودة لخريطة المسار</a>' +
        '</div></div>';
      $('#exam-result').innerHTML = html;
      $('#exam-submit').disabled = true;
      var again = $('#exam-again');
      if (again) again.addEventListener('click', intro);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    intro();
  }

  /* ---------- Boot ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    initNav();
    renderProgress();
    initComplete();
    initQuiz();
    initExam();

    var y = $('#year');
    if (y) y.textContent = String(new Date().getFullYear());
  });
})();
