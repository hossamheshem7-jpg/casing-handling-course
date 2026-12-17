import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

// Site root is one level up from tools/.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = path.join(ROOT, 'content');
const MODULES_DIR = path.join(ROOT, 'modules');
const JS_DIR = path.join(ROOT, 'assets', 'js');

const modules = JSON.parse(fs.readFileSync(path.join(CONTENT, 'modules.json'), 'utf8'));
const byId = new Map(modules.map((m) => [m.id, m]));

const BRAND = 'أكاديمية معدات الكيسنج';
const BRAND_SUB = 'Casing & Handling Equipment — من الراوتر للبئر';
const BRAND_MARK = 'CH';
const SITE_URL = 'hossamheshem7-jpg.github.io/casing-handling-course';
const PDF_HREF = 'assets/pdf/casing-handling-course.pdf';
const PDF_DOWNLOAD = 'دورة-معدات-الكيسنج.pdf';

const stageOrder = ['handtools', 'fillup', 'flush', 'spider'];
const stageInfo = {
  handtools: {
    label: 'الهاند تولز',
    num: '01',
    icon: '🔧',
    desc: 'الأدوات اليدوية اللي ترفع الوصلة وتثبتها وتلفها وتأمّنها: Hand Slips، الـMaster Bushing، الـElevators، التونجات، والـSafety Clamps.'
  },
  fillup: {
    label: 'الفيل-أب (AutoFill)',
    num: '02',
    icon: '💧',
    desc: 'منظومة تعبئة وتدوير الكيسنج: المكوّنات، حدود الضغط والتصرف، الحسابات، التشغيل، الصيانة، والأعطال.'
  },
  flush: {
    label: 'الفلاش (FMS)',
    num: '03',
    icon: '🕷️',
    desc: 'السبايدر الهيدروليكي المسطّح: المواصفات والعزم وحمل الـCarriers، التشغيل والصيانة، والأعطال والسلامة.'
  },
  spider: {
    label: 'الاسبيدر التقليدي',
    num: '04',
    icon: '🗜️',
    desc: 'الـHinged Casing Spider والـUC Slips: المفهوم والأنواع، التشغيل والصيانة، ثم المقارنة الشاملة والسلامة.'
  }
};

const domainInfo = {
  basics: { label: 'أساسيات', short: 'أ', cls: 'dom-basics' },
  operation: { label: 'تشغيل', short: 'ت', cls: 'dom-operation' },
  maintenance: { label: 'صيانة', short: 'ص', cls: 'dom-maintenance' },
  faults: { label: 'أعطال', short: 'ع', cls: 'dom-faults' },
  safety: { label: 'سلامة', short: 'س', cls: 'dom-safety' }
};

const totalMinutes = modules.reduce((s, m) => s + m.minutes, 0);
const totalModules = modules.length;
const stageCount = (stage) => modules.filter((m) => m.stage === stage).length;

const quizById = new Map();
for (const m of modules) {
  quizById.set(m.id, JSON.parse(fs.readFileSync(path.join(CONTENT, 'quiz', `${m.id}.json`), 'utf8')));
}
const totalQuestions = [...quizById.values()].reduce((s, q) => s + q.length, 0);

// Page numbers for the print book TOC, produced by `npm run pdf` (tools/make-pdf.mjs).
let TOC_PAGES = {};
try {
  TOC_PAGES = JSON.parse(fs.readFileSync(path.join(CONTENT, 'toc-pages.json'), 'utf8'));
} catch {
  TOC_PAGES = {};
}

function mdToHtml(md) {
  return marked
    .parse(fixUnits(md), { gfm: true, breaks: false })
    .replace(/<table>/g, '<div class="table-scroll"><table>')
    .replace(/<\/table>/g, '</table></div>');
}

const OPTION_KEYS = ['أ', 'ب', 'ج', 'د'];

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const jsonForScript = (obj) =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const UNITS =
  'ft-lb|ft·lb|N·m|Nm|bbl/ft|BPM|gpm|LPM|L/min|bbl|bar|tonne|tons|ton|lb/ft|lb|psi|kPa|MPa|°F|°C|mm|rpm|cSt|kg|ft|in|gal|min|s|%';
const UNIT_RE = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(${UNITS})(?![\\p{L}\\p{N}])`, 'gu');

function wrapUnits(text) {
  return text.replace(UNIT_RE, '<bdi dir="ltr">$1 $2</bdi>');
}

function rich(s) {
  return wrapUnits(esc(s));
}

// Wrap number + Latin unit pairs so Arabic RTL layout does not reorder them.
// Fenced and inline code are left untouched.
function fixUnits(md) {
  return md
    .split(/(```[\s\S]*?```|`[^`\n]*`)/g)
    .map((part, i) => (i % 2 ? part : wrapUnits(part)))
    .join('');
}

const fmtMinutes = (m) => {
  if (m < 60) return `${m} دقيقة`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  const hours = h === 1 ? 'ساعة' : h === 2 ? 'ساعتان' : `${h} ساعات`;
  return r ? `${hours} و${r} دقيقة` : hours;
};

function head({ title, description, prefix }) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0b4f6c">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${prefix}assets/css/style.css">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='20' fill='%230b4f6c'/><text x='50' y='70' font-size='46' text-anchor='middle' fill='%23ffd75e' font-family='Arial' font-weight='bold'>CH</text></svg>">
</head>`;
}

function header(prefix, page) {
  const link = (target, key, label) =>
    `<a href="${prefix}${target}" data-nav="${key}"${page === key ? ' class="active"' : ''}>${label}</a>`;
  return `<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="${prefix}index.html" aria-label="الصفحة الرئيسية">
      <span class="brand-mark" aria-hidden="true">${BRAND_MARK}</span>
      <span><span class="b-title">${BRAND}</span><small>${BRAND_SUB}</small></span>
    </a>
    <nav class="nav-links" id="nav" aria-label="التنقل الرئيسي">
      ${link('index.html', 'home', 'الرئيسية')}
      ${link('roadmap.html', 'roadmap', 'خريطة المسار')}
      ${link('guide.html', 'guide', 'دليل المعدات')}
      ${link('reference.html', 'reference', 'المرجع')}
      ${link('exam.html', 'exam', 'الاختبار النهائي')}
      ${link('resources.html', 'resources', 'المصادر')}
      <a class="nav-pdf" href="${prefix}${PDF_HREF}" download="${PDF_DOWNLOAD}" title="تحميل الدورة كاملة PDF">⬇️ تحميل PDF</a>
    </nav>
    <div class="header-progress" title="تقدمك في المسار">
      <div class="progress-top"><span>تقدمك</span><span data-progress-text>0%</span></div>
      <div class="progress-track"><div class="progress-fill" data-progress-fill></div></div>
    </div>
    <button class="menu-btn" type="button" aria-label="فتح القائمة" aria-expanded="false">☰</button>
  </div>
</header>`;
}

function footer(prefix) {
  return `<footer class="site-footer">
  <div class="container footer-grid">
    <div>© <span id="year">2026</span> ${BRAND} — مادة تدريبية لفنيي معدات إنزال الكيسنج والتعامل مع المواسير.</div>
    <div>
      <a href="${prefix}roadmap.html">خريطة المسار</a> ·
      <a href="${prefix}guide.html">دليل المعدات</a> ·
      <a href="${prefix}reference.html">المرجع</a> ·
      <a href="${prefix}exam.html">الاختبار النهائي</a> ·
      <a href="${prefix}resources.html">المصادر</a> ·
      <a href="${prefix}${PDF_HREF}" download="${PDF_DOWNLOAD}">⬇️ تحميل PDF</a>
    </div>
  </div>
</footer>`;
}

function layout({ title, description, page, prefix = '', moduleId = '', content, extraScript = '' }) {
  return `${head({ title, description, prefix })}
<body data-page="${page}" data-total="${totalModules}"${moduleId ? ` data-module="${moduleId}"` : ''}>
<a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
${header(prefix, page)}
<main id="main">
${content}
</main>
${footer(prefix)}
${extraScript}
<script src="${prefix}assets/js/app.js"></script>
</body>
</html>`;
}

/* ---------------- module card ---------------- */
function moduleCard(m) {
  const dom = domainInfo[m.part];
  const st = stageInfo[m.stage];
  return `<article class="module-card" data-course-card="${m.id}">
    <span class="done-badge">✓ مكتملة</span>
    <div class="icon" aria-hidden="true">${m.icon}</div>
    <div class="meta"><span class="badge ${dom.cls}">${dom.short}</span><span class="badge stage-${m.stage}">${st.label}</span><span>${m.minutes} دقيقة</span><span>· 5 أسئلة</span></div>
    <h3><a href="modules/${m.id}.html">${esc(m.title)}</a></h3>
    <p>${esc(m.subtitle)}</p>
    <a class="btn btn-outline" href="modules/${m.id}.html" style="align-self:flex-start;padding:8px 16px;font-size:14px">افتح الوحدة</a>
  </article>`;
}

function stageHead(stage) {
  const s = stageInfo[stage];
  return `<div class="part-head">
      <div class="num">${s.num}</div>
      <div><h2>${s.icon} ${s.label}</h2><p>${esc(s.desc)}</p></div>
    </div>`;
}

/* ---------------- home ---------------- */
function buildHome() {
  const stageSections = stageOrder
    .map((stage) => {
      const list = modules.filter((m) => m.stage === stage);
      return `<div class="stage-block">
    ${stageHead(stage)}
    <div class="grid grid-3">${list.map(moduleCard).join('')}</div>
  </div>`;
    })
    .join('');

  const content = `
<section class="hero">
  <div class="container">
    <div class="hero-grid">
      <div>
        <span class="kicker">4 عائلات معدات · ${totalModules} وحدة تدريبية</span>
        <h1>من <em>الراوتر</em> إلى <em>البئر</em></h1>
        <p class="lead">مسار متخصص في معدات إنزال الكيسنج والتعامل مع المواسير، منظّم حول أربع عائلات: <b>الهاند تولز</b>، <b>الفيل-أب (AutoFill)</b>، <b>الفلاش (FMS)</b>، و<b>الاسبيدر التقليدي</b> — مين يمسك الوزن، مين يلف الوصلة، ومين يعبّي البئر، وإزاي تفضل العملية آمنة من أول وصلة لآخرها.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="modules/h1.html">ابدأ الوحدة الأولى</a>
          <a class="btn btn-ghost" href="${PDF_HREF}" download="${PDF_DOWNLOAD}">⬇️ تحميل الدورة PDF</a>
          <a class="btn btn-ghost" href="guide.html">دليل المعدات</a>
        </div>
        <div class="stats" style="margin-top:34px">
          <div class="stat"><b>${totalModules}</b><span>وحدة تدريبية</span></div>
          <div class="stat"><b>${totalQuestions}</b><span>سؤال اختبار</span></div>
          <div class="stat"><b>${Math.floor(totalMinutes / 60)}</b><span>ساعة و${totalMinutes % 60} دقيقة</span></div>
          <div class="stat"><b>70%</b><span>حد النجاح النهائي</span></div>
        </div>
      </div>
      <aside class="hero-panel">
        <h3>ماذا ينتظرك؟</h3>
        <ul>
          <li><span>${stageInfo.handtools.icon}</span><div><b>${stageCount('handtools')} وحدات هاند تولز</b><br>الـHand Slips والـMaster Bushing، الـElevators، التونجات، والـSafety Clamps.</div></li>
          <li><span>${stageInfo.fillup.icon}</span><div><b>${stageCount('fillup')} وحدات فيل-أب</b><br>مكوّنات AutoFill، حدود الضغط والتصرف، الحسابات، التشغيل، الصيانة، والأعطال.</div></li>
          <li><span>${stageInfo.flush.icon}</span><div><b>${stageCount('flush')} وحدات فلاش</b><br>McCoy FMS 350-ton: المواصفات والعزم، التشغيل، والأعطال والسلامة.</div></li>
          <li><span>${stageInfo.spider.icon}</span><div><b>${stageCount('spider')} وحدات اسبيدر</b><br>Hinged Casing Spider والـUC Slips، ثم المقارنة والسلامة الشاملة.</div></li>
          <li><span>✅</span><div><b>اختبار قصير لكل وحدة</b><br>5 أسئلة مع شرح الإجابة، والنجاح 80%.</div></li>
        </ul>
        <div style="margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.16)">
          <div class="progress-top" style="color:#d7e6ee"><span>تقدمك الحالي</span><span data-progress-text>0%</span></div>
          <div class="progress-track" style="background:rgba(255,255,255,.16)"><div class="progress-fill" data-progress-fill></div></div>
          <p style="margin:8px 0 0;font-size:13px;color:#cfe2ea"><span data-progress-count>0 من ${totalModules}</span> وحدة مكتملة</p>
        </div>
      </aside>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head">
      <span class="eyebrow">المسار</span>
      <h2>أربع عائلات معدات، مسار واحد متكامل</h2>
      <p>ابدأ بالهاند تولز وأساس الراوتر، ثم الفيل-أب للتعبئة والتدوير، ثم الفلاش للعض الهيدروليكي ورد العزم، وأخيرًا الاسبيدر التقليدي والمقارنة الشاملة. كل عائلة ليها وحدات أساسيات وتشغيل وصيانة وأعطال، وبعض الوحدات بتجمع أكتر من وظيفة حسب طبيعة المعدة.</p>
    </div>
    ${stageSections}

    <div class="summary-box trs-highlight">
      <div>
        <span class="badge dom-basics">CASING &amp; HANDLING EQUIPMENT</span>
        <h3 style="margin-top:10px">المحور: مين يمسك الوزن، ومين يلف، ومين يعبّي البئر؟</h3>
        <p>خمسة عشر وحدة ماشية معاك من الراوتر للبئر: الهاند تولز بترفع وتثبت وتلف وتأمّن، الفيل-أب بيحافظ على البئر مليان وجاهز للتدوير، الفلاش بيمسك الوزن ويرد العزم هيدروليكيًا، والاسبيدر التقليدي بيعض بوزن العمود — وإنت بتفهم الحسابات والحدود والفحص والسلامة اللي بتحكم كل ده.</p>
      </div>
      <div class="trs-actions">
        <a class="btn btn-teal" href="guide.html">افتح دليل المعدات</a>
        <a class="btn btn-outline" href="reference.html">المرجع الرقمي</a>
        <a class="btn btn-outline" href="modules/h1.html">ابدأ H1</a>
      </div>
    </div>
  </div>
</section>

<section class="section alt">
  <div class="container">
    <div class="section-head">
      <span class="eyebrow">طريقة العمل</span>
      <h2>كيف تستفيد من المسار؟</h2>
    </div>
    <div class="grid grid-3">
      <article class="module-card"><div class="icon">1️⃣</div><h3>افهم المعدة</h3><p>كل وحدة تبدأ بأهداف واضحة، ثم شرح مبسّط ورسومات توضيحية وجداول من أدلة المصنعين.</p></article>
      <article class="module-card"><div class="icon">2️⃣</div><h3>احسب ثم شغّل</h3><p>معادلات الـSpacer والتعبئة والتصرف، ثم إجراء تشغيل خطوة بخطوة تقدر تنفذه في الوردية.</p></article>
      <article class="module-card"><div class="icon">3️⃣</div><h3>افحص ثم شخّص</h3><p>جدول صيانة وأعطال شائعة وحالات واقعية في كل وحدة، مع قواعد سلامة غير قابلة للتفاوض.</p></article>
    </div>
    <div class="summary-box trs-highlight" style="margin-top:26px">
      <div>
        <span class="badge amber">نسخة PDF كاملة</span>
        <h3 style="margin-top:10px">حمّل الدورة كلها في ملف واحد</h3>
        <p>${totalModules} وحدة + المرجع الرقمي + إجابات الاختبارات الذاتية (${totalQuestions} سؤالًا) في ملف PDF منسّق للطباعة والمراجعة بدون إنترنت.</p>
      </div>
      <div class="trs-actions">
        <a class="btn btn-primary" href="${PDF_HREF}" download="${PDF_DOWNLOAD}">⬇️ تحميل PDF</a>
        <a class="btn btn-outline" href="print.html">نسخة الطباعة</a>
      </div>
    </div>
    <div class="summary-box" style="margin-top:26px">
      <h3 style="margin-top:0">جاهز للاختبار النهائي؟</h3>
      <p>بعد إكمال الوحدات، جرّب الاختبار النهائي: 20 سؤالًا عشوائيًا من بنك من ${totalQuestions} سؤالًا، مدة 25 دقيقة، والنجاح 70%.</p>
      <a class="btn btn-teal" href="exam.html">الاختبار النهائي</a>
      <a class="btn btn-outline" href="resources.html" style="margin-inline-start:8px">كيف تستخدم المصادر؟</a>
    </div>
  </div>
</section>`;

  return layout({
    title: `${BRAND} — معدات إنزال الكيسنج والتعامل مع المواسير`,
    description:
      'مسار تدريبي عربي مبسّط في معدات إنزال الكيسنج: الـSlips والـMaster Bushing، الـFMS، ونظام AutoFill للتعبئة والتدوير، مع الحسابات والتشغيل والصيانة والأعطال والسلامة.',
    page: 'home',
    content
  });
}

/* ---------------- roadmap ---------------- */
function buildRoadmap() {
  const stageBlocks = stageOrder
    .map((stage) => {
      const list = modules.filter((m) => m.stage === stage);
      const timeline = list
        .map(
          (m) => `<div class="tl-item">
      <h3><a href="modules/${m.id}.html">${m.code} — ${esc(m.title)}</a></h3>
      <p>${esc(m.subtitle)} · ${fmtMinutes(m.minutes)} · 5 أسئلة</p>
    </div>`
        )
        .join('');
      return `${stageHead(stage)}
    <div class="timeline">${timeline}</div>`;
    })
    .join('');

  const content = `
<section class="section">
  <div class="container">
    <div class="section-head">
      <span class="eyebrow">خريطة المسار</span>
      <h2>خطتك بين عائلات المعدات الأربعة</h2>
      <p>المسار ماشي بالعائلة: الهاند تولز أولًا (H1–H3)، ثم الفيل-أب (F1–F6)، ثم الفلاش (M1–M3)، وأخيرًا الاسبيدر التقليدي (S1–S3) مع المقارنة والسلامة الشاملة. كل عائلة بتبدأ بالأساسيات وبعدها التشغيل والصيانة والأعطال، وبعض الوحدات بتدمج أكتر من وظيفة حسب المعدة.</p>
    </div>

    <div class="summary-box" style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
      <div style="flex:1;min-width:220px">
        <b>تقدمك: <span data-progress-count>0 من ${totalModules}</span> وحدة</b>
        <div class="progress-track" style="margin-top:8px"><div class="progress-fill" data-progress-fill></div></div>
      </div>
      <div><span class="badge amber">النجاح في الاختبار النهائي 70%</span></div>
      <a class="btn btn-teal" href="exam.html">اذهب للاختبار</a>
    </div>

    ${stageBlocks}

    <div class="part-head" style="margin-top:42px">
      <div class="num">📅</div>
      <div><h2>جدول تدريبي مقترح</h2><p>سبع جلسات قصيرة، كل جلسة تنتهي باختبار وحداتها.</p></div>
    </div>
    <div class="summary-box">
      <table>
        <thead><tr><th>الجلسة</th><th>الوحدات</th><th>التركيز</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>H1 · H2 · H3</td><td>مدخل العائلات الأربعة، الـHand Slips والـMaster Bushing، والأدوات اليدوية المساعدة</td></tr>
          <tr><td>2</td><td>F1 · F2</td><td>مكوّنات الفيل-أب ووظائفه، وحدود التشغيل والضغط والجداول</td></tr>
          <tr><td>3</td><td>F3 · F4</td><td>حسابات الـSpacer والتعبئة والتصرف، والتشغيل في الميدان</td></tr>
          <tr><td>4</td><td>F5 · F6</td><td>صيانة الفيل-أب وتغيير المقاس، والأعطال والتشخيص والسلامة</td></tr>
          <tr><td>5</td><td>M1 · M2 · M3</td><td>الفلاش: المفهوم والمواصفات، التشغيل والصيانة، والأعطال والسلامة</td></tr>
          <tr><td>6</td><td>S1 · S2</td><td>الاسبيدر التقليدي: المفهوم والأنواع، والتشغيل والصيانة والأعطال</td></tr>
          <tr><td>7</td><td>S3 + الاختبار</td><td>المقارنة بين العائلات والسلامة الشاملة، ثم الاختبار النهائي</td></tr>
        </tbody>
      </table>
    </div>

    <div class="callout info" style="margin-top:26px">
      <b>نصيحة للترتيب</b>
      <p>لا تنتقل إلى F3 (الحسابات) قبل فهم F1 وF2 (المكوّنات والحدود)، لأن معادلات الضغط والتصرف مبنية على جداول الفيل-أب. ولو شغلك ميداني على الاسبيدر التقليدي، ابدأ بـ H2 ثم S1 وS2 وارجع للفلاش والفيل-أب عند الحاجة.</p>
    </div>
  </div>
</section>`;

  return layout({
    title: `خريطة المسار — ${BRAND}`,
    description: 'ترتيب وحدات معدات إنزال الكيسنج في أربع عائلات: الهاند تولز، الفيل-أب، الفلاش، والاسبيدر التقليدي.',
    page: 'roadmap',
    content
  });
}

/* ---------------- equipment guide ---------------- */
function buildGuide() {
  const toolTable = refTable(
    ['المعدة', 'العائلة', 'الوظيفة', 'الوحدة'],
    [
      ['الـHand Slips + الـMaster Bushing / Insert Bowl', 'هاند تولز', 'تمسك الأنبوب بالعض الذاتي داخل الـMaster Bushing', '<a href="modules/h2.html">H2</a>'],
      ['الـElevators (Single Joint / TA / SLX Side Door)', 'هاند تولز', 'رفع وتنزيل الوصلات؛ النوع يحدد حساب الـSpacer', '<a href="modules/h3.html">H3</a> / <a href="modules/f3.html">F3</a>'],
      ['التونجات اليدوية + الـBackup', 'هاند تولز', 'لف الوصلات وتطبيق العزم', '<a href="modules/h3.html">H3</a>'],
      ['الـSafety Clamps وSafety Cables', 'هاند تولز', 'أمان إضافي ضد الانفلات — مش بديل عن الـSlips', '<a href="modules/h3.html">H3</a> / <a href="modules/s3.html">S3</a>'],
      ['DrawWorks AutoFill (Push Plate, Circulator, Hose, AutoValve)', 'فيل-أب', 'تعبئة الكيسنج وتدويره أثناء الإنزال', '<a href="modules/f1.html">F1</a>–<a href="modules/f6.html">F6</a>'],
      ['الـFlush Mounted Spider (FMS)', 'فلاش', 'يمسك وزن العمود ويردّ عزم الـBackup هيدروليكيًا', '<a href="modules/m1.html">M1</a>–<a href="modules/m3.html">M3</a>'],
      ['Hinged Casing Spider + UC Slips', 'اسبيدر', 'يمسك وزن العمود يدويًا في الـBowl', '<a href="modules/s1.html">S1</a> / <a href="modules/s2.html">S2</a>'],
      ['الـPower Tong + الـBackup', 'هاند تولز / فلاش', 'ربط وفك الوصلات بعزم محسوب', '<a href="modules/h3.html">H3</a> / <a href="modules/m2.html">M2</a>']
    ],
    'هذا الجدول إرشادي للربط بين المعدة وعائلتها ووحدتها التدريبية. راجع كتالوج المصنع وإجراء الشركة للمقاسات والتصنيفات الدقيقة.'
  );

  const flow = `<ol class="trs-flow">
    <li><b>Pick Up</b><span>الـElevators ترفع الوصلة من الـCatwalk للبرج.</span></li>
    <li><b>Stab</b><span>الـStabber يوجّه الخيط الذكر داخل الأنثى.</span></li>
    <li><b>Make-Up</b><span>الـPower Tong + الـBackup يطبقان العزم المعتمد.</span></li>
    <li><b>Lower &amp; Set</b><span>إنزال العمود ثم تثبيت الوزن في الـFMS أو الاسبيدر أو الـSlips.</span></li>
    <li><b>Fill-Up</b><span>الـAutoFill يعبّي الكيسنج (وممكن التدوير عند الحاجة).</span></li>
    <li><b>Release</b><span>فك الـElevators وتجهيز الوصلة التالية.</span></li>
  </ol>`;

  const roles = refTable(
    ['الدور', 'المسؤولية الأساسية'],
    [
      ['Driller', 'التحكم في الـDrawworks ورفع/إنزال العمود، والرؤية الواضحة لعملية الإدخال'],
      ['Casing Supervisor', 'خطة الإنزال، اعتماد العزم والضغط وطول الـSpacer، والقرار النهائي'],
      ['Stabber', 'توجيه الوصلة وإدخال أداة التعبئة بتعليماته ووضع الـCup داخل الكيسنج'],
      ['Tong Operator', 'تشغيل الـPower Tong أو التونج اليدوي والـBackup بعزم معتمد'],
      ['Slips / Spider / FMS Operator', 'تثبيت الـFMS أو الاسبيدر التقليدي أو الـSlips وتأكيد الـCarriers والـWear Guides أو الفكوك والـLatch'],
      ['Fill-Up Operator', 'تشغيل الـAutoFill ومتابعة الضغط والتصرف والتفريغ للصفر'],
      ['Floor Hand / Crane Operator', 'تجهيز الأدوات وتنظيف الأرضية ورفع الأنابيب وفق الإشارات']
    ]
  );

  const kpis = `<div class="jt-kpi">
    <div><b>350 ton</b><span>حمل شد McCoy FMS 350-ton (317 tonne)</span></div>
    <div><b>200 ton</b><span>تصنيف Hinged Casing Spider (Mud King)</span></div>
    <div><b>50,000 ft-lb</b><span>أقصى عزم Backup للـFMS على وصلة واحدة</span></div>
    <div><b>≤ 10 ft</b><span>الحد الأقصى المطلق لطول الـSpacer في AutoFill</span></div>
  </div>`;

  const content = `
<section class="module-hero">
  <div class="container">
    <div class="crumbs"><a href="index.html">الرئيسية</a> · <a href="roadmap.html">خريطة المسار</a> · دليل المعدات</div>
    <h1>دليل معدات إنزال الكيسنج</h1>
    <p class="sub">من الراوتر للبئر: مين يمسك الوزن، مين يلف الوصلة، ومين يعبّي البئر — خريطة سريعة للعائلات الأربعة والأدوار وربطها بالوحدات.</p>
    <div class="meta">
      <span>Casing Running Equipment</span>
      <span>${totalModules} وحدات مرتبطة</span>
      <span>Hand Tools · AutoFill · FMS · Spider</span>
      <span>عمل ميداني</span>
    </div>
  </div>
</section>

<div class="container" style="padding:36px 0 60px">
  <div class="grid grid-2" style="align-items:stretch">
    <div class="article" style="margin:0">
      <h2 style="margin-top:0">المحور: أربع عائلات، ودورة واحدة متكاملة</h2>
      <p>في إنزال الكيسنج، كل عائلة ليها دور: <b>الهاند تولز</b> بترفع الوصلة وتثبتها وتلفها وتأمّنها، <b>الفيل-أب (AutoFill)</b> بيحافظ على البئر مليان وجاهز للتدوير، <b>الفلاش (FMS)</b> بيمسك الوزن ويرد العزم هيدروليكيًا، و<b>الاسبيدر التقليدي</b> بيمسك الوزن يدويًا بفكوك UC داخل الـBowl.</p>
      <p>لو عرفت كل عائلة بتعمل إيه، هتعرف فين تبحث عند أي عطل أو خطر — وهتعرف ليه المقاس الصحيح والفحص الدوري مش تفاصيل ثانوية.</p>
      <div class="callout info">
        <b>العائلات الأربعة</b>
        <p>الهاند تولز للتعامل المباشر. الفيل-أب للتعبئة والتدوير. الفلاش لمسك الوزن ورد العزم هيدروليكيًا. الاسبيدر التقليدي لمسك الوزن يدويًا. الاختيار بيعتمد على المهمة والحمل والمقاس وتوافر المعدة.</p>
      </div>
    </div>
    <div class="article" style="margin:0">
      <h2 style="margin-top:0">دورة إنزال الوصلة</h2>
      ${flow}
    </div>
  </div>

  <div class="jt-steps" aria-label="دورة إنزال الوصلة">
    <div class="jt-step"><em>01</em><b>Elevators</b><span>رفع الوصلة</span></div>
    <div class="jt-step"><em>02</em><b>Stabber</b><span>إدخال الخيط</span></div>
    <div class="jt-step"><em>03</em><b>Power Tong</b><span>ربط بعزم معتمد</span></div>
    <div class="jt-step"><em>04</em><b>FMS / Spider / Slips</b><span>تثبيت الوزن</span></div>
    <div class="jt-step"><em>05</em><b>AutoFill</b><span>تعبئة وتدوير</span></div>
  </div>

  ${kpis}

  <div class="part-head" style="margin-top:34px">
    <div class="num">🧭</div>
    <div><h2>خريطة المعدة إلى الوظيفة</h2><p>كل معدة في الراوتر ليها وظيفة وخطوة في الدورة.</p></div>
  </div>
  ${toolTable}

  <div class="grid grid-2" style="margin-top:34px">
    <div class="summary-box" style="margin:0">
      <h3 style="margin-top:0">أدوار الطاقم</h3>
      ${roles}
    </div>
    <div class="summary-box" style="margin:0">
      <h3 style="margin-top:0">قواعد سلامة ثابتة</h3>
      <ul class="trs-safety">
        <li>الوزن على الـElevators أثناء التدوير — ممنوع تثبيت الـSlips أو الاسبيدر.</li>
        <li>الضغط لازم يرجع للصفر فعليًا قبل سحب الـCirculator.</li>
        <li>ممنوع الضخ والـAutoValve خارج الكيسنج أو مقفول.</li>
        <li>الـSpacer لا يتجاوز 10 ft، والضغط حسب Table 8/9.</li>
        <li>أوقف العمل فورًا عند أي حركة جانبية أو فقدان رؤية واضحة.</li>
        <li>ممنوع طرق المقابض أو الـBack Cone أو استخدام الـPush Plate في الطرق.</li>
        <li>الفحص الدوري والـNDE وتغيير السيلات عند كل فك — مش اختيار.</li>
      </ul>
      <p class="muted" style="margin-bottom:0;font-size:13.5px">راجع خطة السلامة وإجراءات الطوارئ الخاصة بموقعك؛ فهي تختلف حسب البئر والمشغل.</p>
    </div>
  </div>

  <div class="part-head" style="margin-top:40px">
    <div class="num">📚</div>
    <div><h2>وحدات المسار الخمس عشرة</h2><p>من الهاند تولز إلى الفيل-أب والفلاش والاسبيدر، بترتيب يبني كل وحدة على التي قبلها.</p></div>
  </div>
  <div class="grid grid-3">${modules.map(moduleCard).join('')}</div>

  <div class="callout tip" style="margin-top:30px">
    <b>المرجع الرقمي</b>
    <p>جمعنا في صفحة المرجع: حدود AutoFill وضغط التدوير، جدول Spaceout، سعة الكيسنج، معادلات أشواط المضخة، عزم FMS، جدول الأعطال السريع، وتحويلات الوحدات. الأرقام للتدريب والمراجعة، ويجب التحقق منها مقابل جدول المصنع الحالي وإجراء الشركة قبل أي استخدام تشغيلي.</p>
    <a class="btn btn-teal" href="reference.html">افتح المرجع</a>
    <a class="btn btn-outline" href="modules/f1.html" style="margin-inline-start:8px">ابدأ من الفيل-أب</a>
    <a class="btn btn-outline" href="resources.html" style="margin-inline-start:8px">كيف تستخدم المصادر؟</a>
  </div>
</div>`;

  return layout({
    title: `دليل المعدات | ${BRAND}`,
    description:
      'دليل معدات إنزال الكيسنج: الهاند تولز، الفيل-أب (AutoFill)، الفلاش (FMS)، والاسبيدر التقليدي، دورة إنزال الوصلة، أدوار الطاقم، وقواعد السلامة.',
    page: 'guide',
    content
  });
}

/* ---------------- module pages ---------------- */
function sidebar(currentId) {
  return `<aside class="sidebar" aria-label="وحدات المسار">
    ${stageOrder
      .map((stage) => {
        const list = modules.filter((m) => m.stage === stage);
        return `<h4>${stageInfo[stage].label}</h4>` +
          list
            .map(
              (m) =>
                `<a href="${m.id}.html" data-side-id="${m.id}"${m.id === currentId ? ' aria-current="page"' : ''}><span class="dot"></span><span>${m.code} — ${esc(m.title)}</span></a>`
            )
            .join('');
      })
      .join('')}
  </aside>`;
}

function practiceBlock(m) {
  const hasOp = Array.isArray(m.operation) && m.operation.length;
  const hasMt = Array.isArray(m.maintenance) && m.maintenance.length;
  const hasFl = Array.isArray(m.faults) && m.faults.length;
  if (!hasOp && !hasMt && !hasFl) return '';

  const op = hasOp
    ? `<section class="pcard pcard-op">
        <h3>▶️ التشغيل خطوة بخطوة</h3>
        <ol>${m.operation.map((x) => `<li>${rich(x)}</li>`).join('')}</ol>
      </section>`
    : '';

  const mt = hasMt
    ? `<section class="pcard pcard-mt">
        <h3>🧰 الصيانة الدورية</h3>
        <table>
          <thead><tr><th>البند</th><th>التكرار</th><th>القبول</th></tr></thead>
          <tbody>${m.maintenance
            .map((x) => `<tr><td>${rich(x.task)}</td><td>${rich(x.when)}</td><td>${rich(x.ok)}</td></tr>`)
            .join('')}</tbody>
        </table>
      </section>`
    : '';

  const fl = hasFl
    ? `<section class="pcard pcard-fl">
        <h3>🛠️ أعطال شائعة</h3>
        <table>
          <thead><tr><th>العَرَض</th><th>السبب المحتمل</th><th>الإجراء</th></tr></thead>
          <tbody>${m.faults
            .map((x) => `<tr><td>${rich(x.symptom)}</td><td>${rich(x.cause)}</td><td>${rich(x.action)}</td></tr>`)
            .join('')}</tbody>
        </table>
      </section>`
    : '';

  return `<div class="practice">
    <div class="practice-head">
      <span class="eyebrow">تطبيق ميداني</span>
      <h2>التشغيل والصيانة والأعطال</h2>
      <p>حوّل مفهوم الوحدة إلى إجراء: ماذا تفعل عند التشغيل، ماذا تفحص دوريًا، وماذا تفعل عند ظهور العَرَض.</p>
    </div>
    <div class="practice-grid">${op}${mt}${fl}</div>
  </div>`;
}

function buildModule(m) {
  const md = fs.readFileSync(path.join(CONTENT, `${m.id}.md`), 'utf8');
  const body = mdToHtml(md);
  const quiz = quizById.get(m.id);

  const idx = modules.findIndex((x) => x.id === m.id);
  const prev = modules[idx - 1];
  const next = modules[idx + 1];

  const objectives = `<div class="obj-box">
    <h3>أهداف الوحدة</h3>
    <ul>${m.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
  </div>`;

  const nav = `<div class="mod-nav">
    ${prev ? `<a href="${prev.id}.html"><small>السابق · ${prev.code}</small>${esc(prev.title)}</a>` : '<span>بداية المسار</span>'}
    ${next ? `<a class="next" href="${next.id}.html"><small>التالي · ${next.code}</small>${esc(next.title)}</a>` : '<a class="next" href="../exam.html"><small>النهاية</small>الاختبار النهائي</a>'}
  </div>`;

  const dom = domainInfo[m.part];
  const st = stageInfo[m.stage];

  const content = `
<section class="module-hero">
  <div class="container">
    <div class="crumbs"><a href="../index.html">الرئيسية</a> · <a href="../roadmap.html">خريطة المسار</a> · ${m.code}</div>
    <h1>${esc(m.title)}</h1>
    <p class="sub">${esc(m.subtitle)}</p>
    <div class="meta">
      <span class="badge ${dom.cls}">${dom.label}</span>
      <span class="badge stage-${m.stage}">${st.label}</span>
      <span>${m.code}</span>
      <span>${fmtMinutes(m.minutes)}</span>
      <span>5 أسئلة · النجاح <bdi>80%</bdi></span>
      <button class="btn btn-ghost" type="button" onclick="window.print()" style="padding:5px 12px;font-size:12.5px">طباعة الوحدة</button>
      <a class="btn btn-ghost" href="../${PDF_HREF}" download="${PDF_DOWNLOAD}" style="padding:5px 12px;font-size:12.5px">⬇️ تحميل الكتاب PDF</a>
    </div>
  </div>
</section>

<div class="container module-wrap">
  ${sidebar(m.id)}
  <div class="content">
    <div class="article">
      ${objectives}
      ${body}
    </div>

    ${practiceBlock(m)}

    <div class="quiz" id="quiz-app" aria-live="polite"></div>
    <script type="application/json" id="quiz-data">${jsonForScript(quiz)}</script>

    <div class="complete-bar">
      <button class="btn btn-teal" id="mark-complete" data-id="${m.id}" type="button">علّم الوحدة كمكتملة</button>
      <p id="complete-msg">اقرأ الوحدة وجرّب التشغيل والصيانة، ثم اجتز الاختبار وسجّل إكمالها.</p>
    </div>

    ${nav}
  </div>
</div>`;

  return layout({
    title: `${m.code} — ${m.title} | ${BRAND}`,
    description: m.subtitle,
    page: 'module',
    moduleId: m.id,
    prefix: '../',
    content
  });
}

/* ---------------- reference ---------------- */
function refTable(headers, rows, note = '') {
  return `<div class="table-scroll"><table class="ref-table">
    <thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows
      .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
      .join('')}</tbody>
  </table></div>${note ? `<p class="table-note">${note}</p>` : ''}`;
}

function referenceBody() {
  const basicLimits = refTable(
    ['مقاس أداة AutoFill', 'أقصى حرارة', 'أقصى تصرف عبر الـAutoValve (BPM)'],
    [
      ['4-1/2" – 5-1/2"', '200 °F', '5.5'],
      ['7" و 7-5/8"', '200 °F', '12'],
      ['8-5/8" – 20"', '200 °F', '20']
    ],
    'من Table 1 وTable 2 في دليل DrawWorks AutoFill. الـFlexHose مقنّن 5000 psi وينفجر تحت هذا الضغط — لا تتجاوز تصنيف الخرطوم.'
  );

  const topDrivePressure = refTable(
    ['مقاس الأداة', 'Spacer 10 ft', 'Spacer 9 ft', 'Spacer 8 ft', 'أقل من 7 ft'],
    [
      ['7"', '3000 psi', '3000 psi', '3000 psi', '3000 psi'],
      ['7-5/8"', '3000 psi', '3000 psi', '3000 psi', '3000 psi'],
      ['9-5/8"', '3000 psi', '3000 psi', '3000 psi', '3000 psi'],
      ['10-3/4"', '3000 psi', '3000 psi', '3000 psi', '3000 psi'],
      ['11-3/4"', '3000 psi', '3000 psi', '3000 psi', '3000 psi'],
      ['13-5/8"', '2000 psi', '2750 psi', '3000 psi', '3000 psi'],
      ['16"', '1500 psi', '1750 psi', '2000 psi', '2000 psi'],
      ['18"', '1000 psi', '1000 psi', '1000 psi', '1000 psi'],
      ['20"', '1000 psi', '1000 psi', '1000 psi', '1000 psi']
    ],
    'Table 8 — Maximum Circulating Pressures and Pressure Rating with Spacer Joints (Top Drive). أقصى طول Spacer ‏10 ft تحت أي ظرف.'
  );

  const hookPressure = refTable(
    ['مقاس الأداة', 'Spacer 10 ft', 'Spacer 9 ft', 'Spacer 8 ft', 'أقل من 7 ft'],
    [
      ['7" – 11-3/4"', '1500 psi', '1500 psi', '1500 psi', '1500 psi'],
      ['13-5/8"', '1000 psi', '1375 psi', '1500 psi', '1500 psi'],
      ['16"', '750 psi', '875 psi', '1000 psi', '1000 psi'],
      ['18" – 20"', '500 psi', '500 psi', '500 psi', '500 psi']
    ],
    'Table 9 — الريجات التقليدية (Hook): الضغط = نصف قيم الـTop Drive. لو إجمالي الـSpacer تعدّى 10 ft: 1000 psi لـ13-3/8" وأصغر، و500 psi لـ16"–20".'
  );

  const spaceout = refTable(
    ['الـBail Size', '14 ft', '16 ft', '20 ft', '22 ft', '24 ft'],
    [
      ['Tesco 4\' (Top Drive)', '2\'', '4\'', '6\'', '6\' + 4\'', '6\' + 4\' + 2\''],
      ['Varco 6\' (Top Drive)', '1-1/2\'', '2\'', '4\'', '6\' + 2\'', '6\' + 4\''],
      ['National 7\' (Top Drive)', '1-1/2\'', '1-1/2\'', '3\'', '4\' + 3\'', '6\' + 3\''],
      ['Canrig 7\' (Top Drive)', '1-1/2\'', '1-1/2\'', '3\'', '4\' + 3\'', '6\' + 3\''],
      ['Hook 350–750 Ton (3\')', '3\' + 1-1/2\'', '6\' + 1-1/2\'', '6\' + 4\' + 1-1/2\'', '6\' + 4\' + 3\'', '6\' + 5\' + 4\''],
      ['Hook 1000 Ton (4\')', '4\'', '6\'', '6\' + 4\'', '6\' + 4\' + 2\'', '6\' + 5\' + 3\'']
    ],
    'Table 13 — AutoFill Spaceout (أعمدة 9\' و12\' غير قابلة للتطبيق في الجدول الأصلي). الـSpacers تُقاس بالخيوط شاملة 6" لكل طرف، فمثلًا 6 ft = 5 ft بين الكتفين. الـ1 ft Crossover بديل للـ2 ft في تجميعات الـTop Drive فقط.'
  );

  const capacity = refTable(
    ['مقاس الكيسنج OD', 'الوزن (lb/ft)', 'ID (in)', 'bbl/ft'],
    [
      ['4-1/2"', '9.50', '4.090', '0.0162'],
      ['4-1/2"', '15.10', '3.826', '0.0142'],
      ['5-1/2"', '15.50', '4.950', '0.0238'],
      ['5-1/2"', '20.00', '4.778', '0.0221'],
      ['7"', '26.00', '6.276', '0.0382'],
      ['7"', '38.00', '5.920', '0.0340'],
      ['7-5/8"', '33.70', '6.765', '0.0444'],
      ['9-5/8"', '36.00', '8.921', '0.0773'],
      ['9-5/8"', '53.50', '8.535', '0.0707'],
      ['13-3/8"', '54.50', '12.615', '0.1545'],
      ['13-3/8"', '85.00', '12.159', '0.1436'],
      ['16"', '84.00', '15.010', '0.2188'],
      ['20"', '94.00', '19.124', '0.3552'],
      ['20"', '133.00', '18.730', '0.3407']
    ],
    'عيّنة تدريبية من Table 10 — Capacity of Casing. للقيم الكاملة ارجع لجدول الدليل أو احسب من الـID المعتمد: bbl/ft = 0.0009714 × ID².'
  );

  const torques = refTable(
    ['الوصلة / البند', 'العزم', 'المصدر'],
    [
      ['وصلات أداة AutoFill والـSpacers (7"–20")', '15,000 ft-lb', 'AutoFill Manual — Making Up the Tool'],
      ['وصلات أداة AutoFill (4-1/2"–5-1/2")', '5,000 ft-lb', 'AutoFill Manual'],
      ['Crossover Sub إلى الـTop Drive (في الموقع)', '18,000 ft-lb', 'AutoFill Manual — Assembly at the Wellsite'],
      ['وصلات الخرطوم (Hose Assembly)', '1,500 ft-lb', 'AutoFill Manual — Assembly Instructions / Hose'],
      ['المفتاح: العزم = الشد (lb) × طول مفتاح الربط (ft)', '—', 'AutoFill Manual — Other Formulas']
    ],
    'قيم الربط من دليل DrawWorks AutoFill. أي خيط تالف يُصلح فقط في ورشة معتمدة؛ وأي جزء معوج أو متشقق يخرج من الخدمة.'
  );

  const fmsSpecs = refTable(
    ['البند', 'القيمة'],
    [
      ['أقصى حمل شد (Maximum Tension Rating)', '350 طن (317 tonne)'],
      ['أقصى ضغط تشغيل', '2000 psi (138 bar)'],
      ['التصرف المطلوب', '34 gpm (128 LPM)'],
      ['زمن دورة الأسطوانات', '6 ثوانٍ'],
      ['وزن المعدة فقط', '2900 lb (1315 kg)'],
      ['الوزن مع الـCarriers والـGuide Plates', '3050–3700 lb (1383–1678 kg)'],
      ['مدى العض', '2-3/8" – 13-5/8"'],
      ['الراوتر', '27-1/2" API — و37-1/2" (National / Emeco) بإضافة Adapter Ring']
    ],
    'من نشرة McCoy FMS 350-ton. حمّل دائمًا جدول الـCarriers وجدول العزم حسب مقاس الأنبوب.'
  );

  const fmsTorque = refTable(
    ['مقاس الأنبوب (in)', 'أقصى عزم Backup (ft-lb) عند 2000 psi', 'حمل الـCarrier الأقصى (طن)'],
    [
      ['13.625 – 7.625', '50,000', '350 (317 tonne) — حتى 6.000"'],
      ['7.563 – 7.000', '38,000', '350 (317 tonne) — حتى 6.000"'],
      ['6.938 – 5.500', '30,000', '240 (218 tonne) — من 6.000" إلى 4.500" (5.500–4.500)'],
      ['5.438 – 4.500', '22,000', '240 (218 tonne)'],
      ['4.438 – 3.500', '14,000', '100 (91 tonne) — من 3.500" إلى 2.375"'],
      ['3.438 – 2.375', '3,000', '100 (91 tonne)']
    ],
    'جدولا العزم وحمل الـCarriers منفصلان: العزم يحدده الـSlip الماسك للأنبوب وليس حدود المعدة نفسها، وحمل الـCarrier يعتمد على المقاس. راجع الجدولين معًا عند التخطيط.'
  );

  const spiderSpecs = refTable(
    ['البند', 'ما ذكره كتالوج Mud King'],
    [
      ['الطراز', 'Hinged Casing Spider 200 Ton'],
      ['رقم القطعة', 'J-7704-A-79'],
      ['المقاس', '13-3/8"'],
      ['أقصى حمل', '200 طن'],
      ['مدى المقاسات', '8-5/8" – 13-3/8" باستخدام Insert Bowls مختزلة'],
      ['الفكوك', 'UC-3 Slips — 3° للمقاسات الكبيرة، و4° لـ8-5/8" وأصغر'],
      ['Casing Slips CMSXL', '6-5/8" – 30" (فكوك/مجموعة Slips للكيسنج)'],
      ['Tubing Spider (Cavins C / CHD)', 'حتى 125 طن — 1.315" – 5-1/2"'],
      ['TS 100 Style Tubing Spider', '100 طن — 1.66" – 3.5"']
    ],
    'من كتالوج Mud King Handling Tools. صفحات الكتالوج المتاحة كانت معظمها صورًا، لذلك اقتصرنا على الأرقام والأسماء التي أمكن قراءتها بثقة. راجع الكتالوج الأصلي وشهادة المعدة قبل أي استخدام.'
  );

  const autoFillIntervals = refTable(
    ['البند', 'التوقيت / الحد', 'ملاحظة'],
    [
      ['NDE للوصلات المعدنية (Metal Connections)', 'خلال 30 يومًا، فورًا بعد أي حادث تحميل جانبي، ثم كل 360 يومًا على الأقل', 'مع فحص بصري للخيوط والأجزاء المعوجة'],
      ['NDE لـHose End Fittings', 'خلال 30 يومًا، فورًا بعد أي حادث تحميل جانبي، ثم سنويًا', '—'],
      ['فحص الخرطوم', 'بصري: Fittings / Outer Covering / Inner Liner / Kink قبل كل عملية', 'أي Kink أو Braid ظاهر = استبعاد فوري'],
      ['Gage Ring', 'الـOD داخل 0.032" من المقاس المحدد', 'تآكل خارج الحد = استبدال'],
      ['Packer Cup', 'استبعاد عند التآكل الشديد / ظهور سلك التسليح / القطع / تآكل 10% من قطر السلك', '—'],
      ['O-Rings والسيلات', 'تُستبدل كلها عند كل فك وتجميع', 'تُشحّم قبل التركيب'],
      ['الـHandle بعد التجميع', 'يسقط بحرية', 'لو مشقوق: ارجع بالـNose ربع لفة'],
      ['الـSlips (دوري)', 'كل شهرين على الأقل', 'إنسيرتس، Back Cone، I-Beam، Hinge Pin'],
      ['الـMaster Bushing', 'قياس قطر الطرف الصغير عند الفحص', 'استبدال عند تجاوز الحد'],
      ['تغيير مقاس الكيسنج', 'Circulator + AutoValve', 'أقل من 15 دقيقة لشخص خبير (حسب الدليل)']
    ],
    'فترات وحدود من دليل DrawWorks AutoFill ودليل JSPM للـSlips. لو فيه إجراء مشغل/مصنع أشد، التزم بالأشد.'
  );

  const faults = refTable(
    ['العَرَض', 'السبب المحتمل', 'الإجراء الفوري'],
    [
      ['ضغط المضخة يرتفع فجأة والتدوير يتوقف', 'الـAutoValve مقفول أو خط مسدود أو سدادة', 'أوقف المضخة، افحص المسار، ممنوع سحب الأداة تحت الضغط'],
      ['الضغط مش راجع للصفر بعد التدوير', 'هواء محبوس أو ضغط متبقي', 'افتح Standpipe وانتظر، اقفل وافحص ثم افتح حتى الصفر'],
      ['الـHose ينتفخ أو ينفجر', 'ضخ والـAutoValve مقفول/خارجه، تصرف زائد، تآكل، أو Kink', 'أوقف المضخة، استبعد الخرطوم، لا تعيد التشغيل قبل الفحص'],
      ['الـCup Seal يتلف عند الإدخال', 'عدم توسيط أو Gage Ring غير مناسب', 'Special Gage Ring للمقاس والوزن وتأكيد المحاذاة'],
      ['الكيسنج يتحرك لأعلى أثناء التدوير', 'قوة دفع لأعلى / ضغط أعلى من الجدول / Spacer طويل', 'الوزن على الـElevators، الضغط داخل Table 8/9، Spacer ≤ 10 ft'],
      ['الـHandle مش بيسقط بحرية', 'الـNose مشدود زيادة أو الـArms بتحتك', 'ارجع بالـNose ربع لفة وأعد شد الـSetscrews'],
      ['الأنبوب ينزلق في الـSlips أو الـFMS', 'إنسيرتس متآكلة، مقاس غلط، سطح متسخ', 'أنزل الحمل على الـElevators، استبدل الطقم كامل، طابق المقاس'],
      ['الـFMS لا يفتح أو يغلق / دورة بطيئة', 'ضغط أو تصرف أقل من 2000 psi / 34 gpm أو خط مسدود', 'أوقف التشغيل وافحص الضغط والتصرف والخطوط والهواء'],
      ['الـCarrier غير ثابت', 'Spring Latch تالف', 'استبعد المعدة واستبدل الـLatch'],
      ['الـSlips تفقد العضة بسبب تآكل سريع', 'سطح الـMaster Bushing متآكل أو حبيبات صلبة', 'نظّف السطح واقِس الطرف الصغير واستبدل الـMaster Bushing عند الحد']
    ],
    'قبل أي فحص: أوقف العمل واعزل الطاقة وأفرغ الضغط. راجع وحدات F6 وM3 وS2 للتفاصيل والحالات الواقعية.'
  );

  const incidents = refTable(
    ['الحالة', 'اللي حصل', 'الدرس المستفاد'],
    [
      ['AutoValve Handle على Floater في بحر عالي', 'كاميرا ثابتة حجبت قمة الكيسنج/الأداة؛ الـGage Ring نزل على قمة الكيسنج والـHose انثنى بشدة → فشل الـHandle', 'رؤية واضحة ومتحركة + إيقاف فوري عند أي حركة جانبية'],
      ['تآكل شديد في الـGage Rings', 'اكتُشف أثناء تعديل مخزون عملاء؛ المصنع لا يصلح أو يعدّل مكوّنًا لا يطابق المواصفات', 'قياس الـOD (0.032") واستبدال الـGage Ring عند التآكل'],
      ['انحشار الخرطوم تحت الـElevators', 'خراطيم اتخنقت بين الـElevators والكيسنج وأجزاء انكسرت تحت الـCirculator ووقعت على الأرضية أو في البئر', 'فحص مستمر وNDE ومنع التحميل الجانبي'],
      ['انفصال البطانة الداخلية للخرطوم', 'تصرف أعلى من تصنيف الأداة → البطانة والـBraid اتفككوا وسدوا الـAutoValve → انفجار الخرطوم/سقوطه', 'التزم بجدول التصرف 5.5 / 12 / 20 BPM وافحص الـLiner'],
      ['كسر Pin الـPush Plate Sub', 'استخدام الـPush Plate في طرق الكيسنج لتحت', 'الـPush Plate كتف كاذب فقط — ممنوع الطرق'],
      ['الـSlips الملحومة في الميدان', 'اللحام الميداني يسبب شروخًا وهشاشة في الفولاذ السبائكي', 'اللحام فقط في ورشة معتمدة وبقطع أصلية']
    ],
    'حوادث وملاحظات مذكورة في أدلة DrawWorks AutoFill وJSPM وMcCoy. راجع F6 وS3 للتفاصيل.'
  );

  const glossary = refTable(
    ['المصطلح', 'المعنى'],
    [
      ['Rotary Table', 'الطاولة الدوارة في أرضية الحفر'],
      ['Master Bushing', 'الجلبة الرئيسية المخروطية في الراوتر'],
      ['Insert Bowl / Casing Bushing', 'جلبة وسيطة بين الـMaster Bushing والـSlips لمقاس معين'],
      ['Slips', 'أداة مخروطية تمسك الأنبوب بالعض الذاتي'],
      ['Back Cone', 'السطح المخروطي الخارجي للـSlips الملامس للـMaster Bushing'],
      ['Inserts / Dies', 'أسنان العض في الـSlips'],
      ['Flush Mounted Spider (FMS)', 'سبايدر هيدروليكي مسطّح داخل الراوتر يمسك الوزن ويردّ عزم الـBackup'],
      ['Casing Spider (Hinged)', 'سبايدر كيسنج مفصلي يدوي يمسك الوزن بفكوك UC داخل الـBowl'],
      ['UC Slips', 'فكوك الاسبيدر التقليدي — 3° للمقاسات الكبيرة و4° لـ8-5/8" وأصغر'],
      ['Bowl / Insert Bowl', 'السطح المخروطي اللي يستقبل فكوك الاسبيدر ويخلق العضة'],
      ['Taper', 'زاوية ميل سطح الفكوك والـBowl — لازم تتطابق (3° أو 4°)'],
      ['Insert Carrier', 'حامل الإنسيرتس القابل للاستبدال في الـFMS'],
      ['Wear Guide', 'موجّه تآكل في الـFMS يضبط العضة حسب مقاس الكيسنج'],
      ['Spring Latch', 'قفل زنبركي يثبّت الـCarrier في الـFMS'],
      ['Elevators', 'أداة رفع وتنزيل الأنابيب (Slip Type / Side Door / Single Joint)'],
      ['Bails', 'أذرع تعليق الـElevators من الـTop Drive أو الـHook'],
      ['Push Plate', 'كتف كاذب في AutoFill يستقبل الكيسنج لو عاّم أو خبط عائق'],
      ['Circulator', 'وحدة الإحكام في AutoFill (Cup Seal + Gage Ring)'],
      ['Cup Seal / Packer Cup', 'كوب مطاطي يعزل داخل الكيسنج أوتوماتيك'],
      ['Gage Ring', 'حلقة توسيط وتوجيه الأداة داخل الكيسنج'],
      ['AutoValve', 'صمام كروي يفتح داخل الكيسنج ويقفل خارجه'],
      ['FlexHose', 'خرطوم مرن مقنّن 5000 psi لتوصيل سائل التعبئة/التدوير'],
      ['Spacer', 'إطالة بين الـCrossover والـCirculator لضبط عمق الأداة (≤ 10 ft)'],
      ['Crossover Sub', 'وصلة تحويل بين الـTop Drive والـHook Adaptor والأداة'],
      ['Side Door Elevators', 'Elevators بباب جانبي تشترط B + C + F ≥ A'],
      ['NDE', 'الفحص غير الإتلافي (Non-Destructive Examination)'],
      ['MPI', 'فحص الجسيمات المغناطيسية (Magnetic Particle Inspection)'],
      ['Load Test', 'اختبار تحميل موثق للمعدة'],
      ['BPM', 'برميل في الدقيقة (Barrels Per Minute)'],
      ['bbl/ft', 'برميل لكل قدم — وحدة سعة الكيسنج'],
      ['Stop-Work Authority', 'حق أي عامل في إيقاف العمل عند وجود خطر'],
      ['Lateral Load', 'تحميل جانبي على الأداة بسبب سوء المحاذاة أو حركة الكيسنج'],
      ['Pinch Point', 'نقطة ضغط ممكن تحشر أو تقطع اليد'],
      ['Latch', 'قفل تثبيت (في الـSlips أو الـFMS أو الـRod Hook)']
    ]
  );

  const conversions = `
    <div class="formula">bbl/ft = 0.0009714 × (ID in)²</div>
    <div class="formula">Strokes = (bbl/ft × Joint Length ft) ÷ (bbl/stroke)</div>
    <div class="formula">Strokes (single acting) = (bbl/ft × L) ÷ (0.000219 × Stroke × Bore²)</div>
    <div class="formula">Cycles (double acting) = (bbl/ft × L) ÷ (0.000314 × Stroke × Bore²)</div>
    <div class="formula">F = A − B − C − D − E &nbsp;(Slip Type) &nbsp;·&nbsp; B + C + F ≥ A &nbsp;(Side Door) &nbsp;·&nbsp; F ≤ 10 ft</div>`;

  const conversionsTable = refTable(
    ['من', 'إلى', 'اضرب في'],
    [
      ['psi', 'bar', '0.06895'],
      ['bar', 'psi', '14.504'],
      ['bbl', 'جالون أمريكي', '42'],
      ['bbl', 'لتر', '158.987'],
      ['BPM', 'LPM (لتر/دقيقة)', '158.987'],
      ['ft', 'متر', '0.3048'],
      ['in', 'مم', '25.4'],
      ['ft-lb', 'N·m', '1.3558'],
      ['lb', 'kg', '0.4536'],
      ['ton (US)', 'tonne', '0.9072']
    ]
  );

  return `
<div class="container ref-wrap">
  <div class="callout warn">
    <b>اقرأ هذا قبل أي رقم</b>
    <p>هذه الصفحة مادة تدريبية. القيم مختارة من أدلة المصنعين (DrawWorks AutoFill، McCoy FMS 350-ton، JSPM SD Slips، BJ Tubular، Mud King). قد تختلف الإصدارات والمقاسات بين المصنعين. قبل أي استخدام تشغيلي، تحقق من دليل المصنع الحالي، شهادة المعدة، وإجراء الشركة المعتمد. لا تستخدم هذه الصفحة بديلًا عن المشرف أو المهندس المسؤول.</p>
  </div>

  <nav class="ref-nav" aria-label="محتويات المرجع">
    <a href="#limits">حدود AutoFill</a>
    <a href="#pressure">ضغط التدوير</a>
    <a href="#spaceout">Spaceout</a>
    <a href="#capacity">سعة الكيسنج</a>
    <a href="#torque">عزم الربط والفحص</a>
    <a href="#fms">الـFMS</a>
    <a href="#spider">الاسبيدر</a>
    <a href="#faults">أعطال سريعة</a>
    <a href="#incidents">حالات واقعية</a>
    <a href="#units">الحسابات والتحويلات</a>
    <a href="#glossary">المصطلحات</a>
  </nav>

  <p class="table-hint">📱 على الجوال: اسحب الجداول أفقيًا لرؤية بقية الأعمدة.</p>

  <section class="ref-section" id="limits">
    <h2>1. حدود تشغيل AutoFill الأساسية</h2>
    <p>نظام DrawWorks AutoFill مصمم ليعمل داخل حدود واضحة. تجاوز أي حد منها لا يعني «عطلًا» — يعني فشلًا محتملًا في الـSpacer أو الخرطوم.</p>
    ${basicLimits}
    <div class="callout info">
      <b>أضعف حلقة</b>
      <p>الـFlexHose مقنّن <bdi>5000 psi</bdi> وقد ينفجر عند ضغط أقل منه. ممنوع تشغيل المضخة والـAutoValve خارج الكيسنج أو في وضع الإغلاق، وممنوع سحب الـAutoValve والمضخة شغالة.</p>
    </div>
  </section>

  <section class="ref-section" id="pressure">
    <h2>2. أقصى ضغط تدوير وطول الـSpacer</h2>
    <p>الضغط داخل الكيسنج يعمل قوة دفع لأعلى قد تقترب من <bdi>250,000 lb</bdi>. الجداول التالية تحدد أقصى ضغط آمن حسب مقاس الأداة وطول الـSpacer ونوع الريج.</p>
    <h3>Top Drive — Table 8</h3>
    ${topDrivePressure}
    <h3>Hook (Rotary Rig) — Table 9</h3>
    ${hookPressure}
    <div class="callout warn">
      <b>ممنوع تثبيت الـSlips أثناء التدوير</b>
      <p>الـElevators لازم تحمل وزن الكيسنج والـSlips متشالة. قوى الانبعاج تصبح حرجة جدًا لو الكيسنج والـTraveling Block مش على استقامة واحدة. وطول الـSpacer لا يتجاوز <bdi>10 ft</bdi> تحت أي ظرف.</p>
    </div>
  </section>

  <section class="ref-section" id="spaceout">
    <h2>3. حساب الـSpacer وجدول Spaceout</h2>
    <div class="formula">F = A − B − C − D − E</div>
    <p>حيث <b>A</b> طول الـBails، <b>B</b> المسافة من تعليق الـBails لأسفل الـTop Drive/Hook، <b>C</b> طول الـCrossover (2 ft) أو الـHook Adaptor، <b>D</b> طول الأداة (3.5 ft)، <b>E</b> المسافة من أسفل الـCirculator لنقطة تعليق الـBails. مع الـSide Door Elevators: <b>B + C + F ≥ A</b>.</p>
    ${spaceout}
    <div class="callout tip">
      <b>ملاحظة الـCrossover القصير</b>
      <p>الـ1 ft Crossover (بديل 2 ft) يشتغل فقط مع تجميعات الـTop Drive (وهو مش بديل عن الـSpacer نفسه). في تجميعات الـHook، لو أقصر Spacer مش بيطلّع الـCup برّه الكيسنج، يبقى الـCup جوه الكيسنج في التعبئة والتدوير معًا.</p>
    </div>
  </section>

  <section class="ref-section" id="capacity">
    <h2>4. سعة الكيسنج ومعادلات أشواط المضخة</h2>
    <div class="formula">Barrels per foot = 0.0009714 × (ID in)²</div>
    ${capacity}
    <h3>Equation 1 — لو سعة المضخة معروفة (bbl/stroke)</h3>
    <div class="formula">Strokes = (bbl/ft × Joint Length) ÷ (bbl per stroke)</div>
    <p><b>مثال الدليل:</b> كيسنج 7" وزن 38 lb/ft، طول الوصلة 42 ft، وكثافة السعة 0.0340 bbl/ft → الحجم = 0.0340 × 42 = 1.428 برميل. مضخة Double Acting Triplex (18" stroke، 6" bore، 2.5" rod، كفاءة 100%) سعتها 0.1916 bbl/stroke → 1.428 ÷ 0.1916 = <bdi>7.45 شوط</bdi>.</p>
    <h3>Equation 2 — لو الـBore والـStroke فقط معروفين</h3>
    <div class="formula">Single Acting: Strokes = (bbl/ft × L) ÷ (0.000219 × Stroke × Bore²)</div>
    <div class="formula">Double Acting: Cycles = (bbl/ft × L) ÷ (0.000314 × Stroke × Bore²)</div>
    <p><b>مثال الدليل:</b> نفس الكيسنج (0.0340 × 42 = 1.428 برميل)، مضخة 12" bore و8" stroke: Single Acting → 1.428 ÷ (0.000219 × 8 × 144) = 1.428 ÷ 0.2523 = <bdi>5.66 شوط</bdi>؛ Double Acting → 1.428 ÷ (0.000314 × 8 × 144) = 1.428 ÷ 0.3617 = <bdi>3.95 دورة</bdi>.</p>
    <div class="callout info">
      <b>مستوى السائل</b>
      <p>يمكن إبقاء مستوى السائل نصف لوصلة إلى لوصلة تحت الـAutoValve لتبقى الأسطح الخارجية والـHose والـValve جافة — لكن قبل التدوير الكيسنج لازم يكون ممتلئًا بالكامل (الهواء المسموح 10–15 ft فقط أعلى العمود).</p>
    </div>
  </section>

  <section class="ref-section" id="torque">
    <h2>5. عزم ربط الوصلات وفترات الفحص</h2>
    ${torques}
    <h3>فترات وحدود الفحص والاستبدال</h3>
    ${autoFillIntervals}
  </section>

  <section class="ref-section" id="fms">
    <h2>6. McCoy FMS 350-ton — المواصفات والعزم والحمل</h2>
    ${fmsSpecs}
    <h3>العزم وحمل الـCarriers حسب المقاس</h3>
    ${fmsTorque}
  </section>

  <section class="ref-section" id="spider">
    <h2>7. الاسبيدر التقليدي — Hinged Casing Spider</h2>
    <p>الاسبيدر التقليدي جسم مفصلي بيقعد في الـBowl، وبيعض بوزن العمود نفسه (Self-Tightening) بفكوك UC داخل مخروط. أهم قاعدة: تطابق المقاس والـTaper بين الفكوك والـBowl، وحمل العمود داخل تصنيف المعدة.</p>
    ${spiderSpecs}
    <div class="callout warn">
      <b>قاعدة الـTaper</b>
      <p>لازم الـTaper بتاع الفكوك يطابق الـTaper بتاع الـBowl: <bdi>3°</bdi> للمقاسات الكبيرة و<bdi>4°</bdi> لـ8-5/8" وأصغر. خلط 3° مع 4° معناه عضة غير منتظمة وخطر انزلاق. راجع S1 وS2 للتفاصيل.</p>
    </div>
  </section>

  <section class="ref-section" id="faults">
    <h2>8. جدول أعطال سريع</h2>
    ${faults}
  </section>

  <section class="ref-section" id="incidents">
    <h2>9. حالات واقعية من أدلة المصنعين</h2>
    ${incidents}
  </section>

  <section class="ref-section" id="units">
    <h2>10. الحسابات والتحويلات</h2>
    ${conversions}
    <h3>تحويلات وحدات سريعة</h3>
    ${conversionsTable}
    <p class="muted">معادلات الدليل مكتوبة بوحدات الحقل (bbl، ft، in، psi، ft-lb). حوّل الوحدات أولًا ثم احسب، ولا تخلط وحدتين في نفس المعادلة.</p>
  </section>

  <section class="ref-section" id="glossary">
    <h2>11. مصطلحات سريعة</h2>
    ${glossary}
  </section>

  <div class="callout info">
    <b>ملاحظة مرجعية</b>
    <p>الجداول العددية مختارة من أدلة DrawWorks AutoFill وMcCoy FMS 350-ton وJSPM SD Slips وBJ Tubular وMud King لأغراض التدريب والمراجعة. عند النشر العام أو الاستخدام التشغيلي، اعتمد أحدث إصدارات المصنع وإجراءات الشركة، وتأكد من ترخيص أي مرجع تنقله.</p>
    <a class="btn btn-teal" href="modules/f3.html">راجع حسابات الـSpacer</a>
    <a class="btn btn-outline" href="guide.html" style="margin-inline-start:8px">العودة إلى دليل المعدات</a>
  </div>
</div>`;
}

function buildReference() {
  const content = `
<section class="module-hero">
  <div class="container">
    <div class="crumbs"><a href="index.html">الرئيسية</a> · <a href="guide.html">دليل المعدات</a> · المرجع</div>
    <h1>المرجع الرقمي لمعدات إنزال الكيسنج</h1>
    <p class="sub">حدود AutoFill وضغط التدوير، جدول Spaceout، سعة الكيسنج ومعادلات المضخة، عزم الربط وفترات الفحص، مواصفات FMS 350-ton، الاسبيدر التقليدي، جدول أعطال سريع، حالات واقعية، وتحويلات الوحدات.</p>
    <div class="meta">
      <span>مرجع تدريبي</span>
      <span>${totalModules} وحدات مرتبطة</span>
      <span>يُحدَّث مع إصدارات المصنع</span>
    </div>
  </div>
</section>

${referenceBody()}`;

  return layout({
    title: `المرجع — معدات إنزال الكيسنج | ${BRAND}`,
    description:
      'مرجع معدات إنزال الكيسنج: حدود AutoFill وضغط التدوير، Spaceout، سعة الكيسنج، معادلات المضخة، عزم الربط، فترات الفحص، FMS 350-ton، الاسبيدر التقليدي، أعطال سريعة، وتحويلات الوحدات.',
    page: 'reference',
    content
  });
}

/* ---------------- exam ---------------- */
function buildExam() {
  const content = `
<section class="exam-shell">
  <div class="exam-card">
    <div class="crumbs" style="font-size:13px;color:#7b909b;margin-bottom:10px"><a href="index.html">الرئيسية</a> · <a href="roadmap.html">خريطة المسار</a> · الاختبار النهائي</div>
    <div id="exam-app"></div>
  </div>
</section>
<div class="container" style="padding-bottom:50px">
  <div class="callout tip">
    <b>قبل أن تبدأ</b>
    <p>الاختبار يختار 20 سؤالًا عشوائيًا من بنك الوحدات (${totalQuestions} سؤالًا). راجع الوحدات أولًا، وتأكد من إكمال الاختبارات القصيرة. يمكنك إعادة الاختبار لتحسين أفضل نتيجة.</p>
  </div>
</div>`;

  return layout({
    title: `الاختبار النهائي — ${BRAND}`,
    description: 'اختبار نهائي من 20 سؤالًا عشوائيًا من بنك أسئلة الوحدات، مدة 25 دقيقة، والنجاح 70%.',
    page: 'exam',
    content,
    extraScript: '<script src="assets/js/exam-data.js"></script>'
  });
}

/* ---------------- resources ---------------- */
function buildResources() {
  const sourcesTable = refTable(
    ['المصدر', 'نوعه', 'أهم ما أفاد به المسار', 'الوحدات المرتبطة'],
    [
      ['DrawWorks AutoFill — Operating and Maintenance Manual (2003)', 'دليل مصنع (OEM)', 'مكوّنات النظام، حدود الحرارة والتصرف، جداول الضغط (Tables 8 و9)، حساب الـSpacer وTable 13، سعة الكيسنج وأشواط المضخة، عزم الربط، الفحص والـNDE، إجراءات التجميع والتشغيل والصيانة وتغيير المقاس، الإشعار الإلزامي وحادثة الـFloater', 'F1 · F2 · F3 · F4 · F5 · F6'],
      ['JSPM Type SD Rotary Slips — Instruction Manual', 'دليل مصنع (OEM)', 'تصميم الـSlips والعض الذاتي، جداول المقاسات والتصنيف، الإنسيرتس والـBack Cone، الفحص الدوري، الممنوعات ودرجات الحرارة', 'H2 · F6'],
      ['McCoy FMS 350-ton — Datasheet', 'نشرة فنية', 'تصنيف 350 طن، ضغط وتصرف التشغيل، زمن الدورة، مدى العض، جدول حمل الـCarriers وجدول عزم الـBackup حسب المقاس، الراوترات المتوافقة والـAdapter Ring', 'M1 · M2 · M3'],
      ['BJ Tubular Handling Equipment brochure', 'كتالوج معدات', 'BJ PS 21 Power Slips والـUmbilical Chute، الـFMS والـChromemaster Slips للأنابيب المطلية CRA، شهادات MPI وLoad Test وتصنيع API/ISO', 'M1 · S3'],
      ['Mud King Handling Tools Catalog (MKP)', 'كتالوج معدات', 'خريطة عائلة معدات التعامل مع المواسير: Hand Slips وMaster Bushings وElevators وPower Tongs وSafety Clamps وHinged Casing Spider وTubing Spider، وضمان سنة وتراخيص API/ISO', 'H1 · H2 · H3 · S1 · S3']
    ],
    'المصادر الخمسة هي الأساس الذي بُني عليه هذا المسار. بعض صفحات كتالوجات Scribd كانت صورًا غير قابلة للاستخراج النصي، لذلك التزمنا بما أمكن قراءته بثقة وأشرنا إلى ذلك في مواضعه.'
  );

  const content = `
<section class="section">
  <div class="container">
    <div class="section-head">
      <span class="eyebrow">المصادر</span>
      <h2>من أين جاءت الأرقام؟ وكيف تستخدم المصادر؟</h2>
      <p>هذا الموقع مادة تدريبية منظمة من خمسة مصادر فنية (ثلاثة أدلة مصنعين وكتالوجين معدات)، وليس بديلًا عن دليل المصنع أو إجراء الشركة. هنا نوضح ما يجب أن يكون بين يديك وكيف تستخدمه مع المسار.</p>
    </div>

    <div class="part-head">
      <div class="num">📚</div>
      <div><h2>المصادر الخمسة الأساسية</h2><p>لكل مصدر دوره في بناء الوحدات والمشار إليه في مواضعه.</p></div>
    </div>
    ${sourcesTable}

    <div class="grid grid-2" style="margin-top:30px">
      <div class="file-card">
        <div class="ficon">SOP</div>
        <div style="flex:1">
          <b>إجراء الشركة (Company SOP)</b>
          <span>خطوات ما قبل العمل، اعتماد ضغط التدوير وطول الـSpacer، جدول العزم، الإشارات، وخطة الطوارئ. هو الحاكم عند التعارض مع أي ملخص تدريبي.</span>
        </div>
      </div>
      <div class="file-card">
        <div class="ficon">OEM</div>
        <div style="flex:1">
          <b>أحدث إصدار من دليل المصنع</b>
          <span>المقاسات وقطع الغيار (Part Numbers) وإجراءات الفك والتجميع والمعايرة. الأرقام في الموقع مختارة للتدريب وقد تختلف بين إصدارات المصنع.</span>
        </div>
      </div>
      <div class="file-card">
        <div class="ficon book">API</div>
        <div style="flex:1">
          <b>معايير API وISO ذات الصلة</b>
          <span>مراجع مواصفات الكيسنج والخيوط ومعدات الراوتر وتصنيفات التحميل. استخدم الإصدار المعتمد في شركتك لا نسخة متداولة قديمة.</span>
        </div>
      </div>
      <div class="file-card">
        <div class="ficon">LOG</div>
        <div style="flex:1">
          <b>Rig Dispatch Worksheet وسجلات الموقع</b>
          <span>ورقة إرسال المعدة وقائمة القطع، شهادات MPI وLoad Test، سجل الفحص والصيانة، وتقارير الوردية والحوادث. هذه ليست أرشيفًا — إنها دليل الجودة والجاهزية.</span>
        </div>
      </div>
    </div>

    <div class="callout info" style="margin-top:26px">
      <b>ملاحظة عن دقة الاستخراج</b>
      <p>اعتمدنا في الأرقام والجداول على النصوص التي أمكن استخراجها بثقة من أدلة DrawWorks AutoFill ودليل JSPM ونشرة McCoy. صفحات كتالوج Mud King المتاحة كانت معظمها صورًا، لذلك اقتصرنا منها على الأسماء والمقاسات المذكورة في الفهرس ووسوم الصور، ونبّهنا على ذلك في وحدتي S1 وS3. أي رقم غير مؤكد لم نضع له قيمة تقديرية.</p>
    </div>

    <div class="part-head" style="margin-top:42px">
      <div class="num">📌</div>
      <div><h2>كيف تستخدم هذه الصفحة؟</h2><p>المصادر للتفاصيل، والوحدات للمسار، والمرجع للمراجعة السريعة.</p></div>
    </div>

    <div class="grid grid-3">
      <article class="module-card"><div class="icon">🔍</div><h3>للتفاصيل</h3><p>ارجع إلى دليل المصنع عند الحاجة إلى رسومات أو أرقام قطع أو إجراء فك وتجميع محدد.</p></article>
      <article class="module-card"><div class="icon">🧭</div><h3>للتدريب</h3><p>اتبع ترتيب الوحدات من H1 إلى S3 واختباراتها؛ فهي تلخص ما تحتاجه للتطبيق العملي خطوة بخطوة.</p></article>
      <article class="module-card"><div class="icon">🏭</div><h3>للمعدة</h3><p>اعتمد مواصفات المعدة الفعلية ورقمها التسلسلي وشهادتها؛ الأرقام في الموقع إرشادية وتدريبية.</p></article>
    </div>

    <div class="summary-box">
      <h3 style="margin-top:0">جدول تدريبي مقترح</h3>
      <table>
        <thead><tr><th>الجلسة</th><th>الوحدات</th><th>التركيز</th><th>المدة التقريبية</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>H1 · H2 · H3</td><td>مدخل العائلات الأربعة، الـHand Slips والـMaster Bushing، والأدوات اليدوية المساعدة</td><td>3 ساعات و10 دقائق</td></tr>
          <tr><td>2</td><td>F1 · F2</td><td>مكوّنات الفيل-أب ووظائفه، وحدود التشغيل والضغط والجداول</td><td>ساعة و50 دقيقة</td></tr>
          <tr><td>3</td><td>F3 · F4</td><td>حسابات الـSpacer والتعبئة والتصرف، والتشغيل في الميدان</td><td>ساعتان و40 دقيقة</td></tr>
          <tr><td>4</td><td>F5 · F6</td><td>صيانة الفيل-أب وتغيير المقاس، والأعطال والتشخيص والسلامة</td><td>ساعتان و15 دقيقة</td></tr>
          <tr><td>5</td><td>M1 · M2 · M3</td><td>الفلاش: المفهوم والمواصفات، التشغيل والصيانة، والأعطال والسلامة</td><td>ساعتان و30 دقيقة</td></tr>
          <tr><td>6</td><td>S1 · S2</td><td>الاسبيدر التقليدي: المفهوم والأنواع، والتشغيل والصيانة والأعطال</td><td>ساعة و45 دقيقة</td></tr>
          <tr><td>7</td><td>S3 + الاختبار</td><td>المقارنة بين العائلات والسلامة الشاملة، ثم الاختبار النهائي</td><td>ساعة + الاختبار</td></tr>
        </tbody>
      </table>
    </div>

    <div class="callout warn" style="margin-top:24px">
      <b>ملاحظة مهمة</b>
      <p>هذا الموقع مادة تدريبية. عند النشر العام أو الاستخدام التشغيلي، تأكد من صلاحية استخدام أي مرجع تنقله، واعتمد أحدث جداول المصنع وإجراءات الشركة. لا تستخدم الموقع لاتخاذ قرار على بئر حقيقي دون التحقق من المشرف والمصادر المعتمدة.</p>
    </div>
  </div>
</section>`;

  return layout({
    title: `المصادر — ${BRAND}`,
    description: 'مصادر مسار معدات إنزال الكيسنج: أدلة DrawWorks AutoFill وJSPM وMcCoy وBJ Tubular وMud King، وإجراء الشركة والمعايير وسجلات الموقع.',
    page: 'resources',
    content
  });
}

/* ---------------- print book (print.html → PDF) ---------------- */
function printTocRow(anchor, code, name) {
  const page = TOC_PAGES[anchor] != null ? String(TOC_PAGES[anchor]) : '';
  return `<a class="toc-row" href="#${anchor}"><span class="toc-code">${code}</span><span class="toc-name">${name}</span><span class="toc-dots" aria-hidden="true"></span><span class="toc-page" data-toc-page="${anchor}">${page}</span></a>`;
}

function printQuiz(m, quiz) {
  return `<div class="mod-quiz">
    <h2>اختبار الوحدة — ${m.code}</h2>
    <p class="quiz-hint">${quiz.length} أسئلة قصيرة. اختر الإجابة بنفسك ثم راجع «إجابات الاختبارات الذاتية» في نهاية الكتاب.</p>
    <ol class="quiz-list">${quiz
      .map(
        (item) => `<li class="quiz-q">
        <p class="q-text">${rich(item.q)}</p>
        <div class="q-opts">${item.options
          .map((o, i) => `<div class="opt-row"><span class="opt-key">${OPTION_KEYS[i] || i + 1}</span><span>${rich(o)}</span></div>`)
          .join('')}</div>
      </li>`
      )
      .join('')}</ol>
  </div>`;
}

function buildPrint() {
  const year = new Date().getFullYear();
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  const coverFamilies = {
    handtools: 'Hand Slips · Master Bushing · Elevators · Power Tongs · Safety Clamps',
    fillup: 'AutoFill: المكوّنات · الحدود · الحسابات · التشغيل · الصيانة · الأعطال',
    flush: 'McCoy FMS 350-ton: المواصفات · العزم · التشغيل · الأعطال والسلامة',
    spider: 'Hinged Casing Spider · UC Slips · المقارنة والسلامة الشاملة'
  };

  const cover = `<section class="book-cover" id="cover">
  <div class="book-cover-inner">
    <div class="cv-top">
      <div class="cv-brand"><span class="cv-mark" aria-hidden="true">${BRAND_MARK}</span><div><b>${BRAND}</b><small>Casing &amp; Handling Equipment</small></div></div>
      <span class="cv-edition">نسخة PDF · ${year}</span>
    </div>
    <div class="cv-main">
      <span class="cv-kicker">4 عائلات معدات · ${totalModules} وحدة تدريبية · ${totalQuestions} سؤالًا</span>
      <h1>من <em>الراوتر</em> إلى <em>البئر</em></h1>
      <p class="cv-title">دورة معدات إنزال الكيسنج والتعامل مع المواسير</p>
      <p class="cv-lead">مرجع تدريبي عربي متكامل لفنيي معدات إنزال الكيسنج: الهاند تولز، الفيل-أب (AutoFill)، الفلاش (FMS)، والاسبيدر التقليدي — من أول دورة إنزال الوصلة، إلى الحسابات والحدود والتشغيل والصيانة والأعطال والسلامة.</p>
      <div class="cv-stats">
        <div><b>${totalModules}</b><span>وحدة تدريبية</span></div>
        <div><b>${totalQuestions}</b><span>سؤال اختبار</span></div>
        <div><b>4</b><span>عائلات معدات</span></div>
        <div><b>${hours}س ${mins}د</b><span>إجمالي مدة التدريب (${totalMinutes} دقيقة)</span></div>
      </div>
      <div class="cv-families">
        ${stageOrder
          .map((stage) => {
            const s = stageInfo[stage];
            const list = modules.filter((m) => m.stage === stage);
            return `<div class="cv-family"><span class="cv-fi" aria-hidden="true">${s.icon}</span><div><b>${s.label}</b><small>${list[0].code}–${list[list.length - 1].code} · ${coverFamilies[stage]}</small></div></div>`;
          })
          .join('\n        ')}
      </div>
      <div class="cv-actions">
        <a class="cv-btn" href="#toc">ابدأ القراءة — المحتويات</a>
        <a class="cv-btn ghost" href="#appendix-reference">المرجع الرقمي</a>
      </div>
    </div>
    <div class="cv-foot">
      <span class="cv-url" dir="ltr">${SITE_URL}</span>
      <span>${totalModules} وحدة · المرجع الرقمي · إجابات الاختبارات</span>
    </div>
  </div>
</section>`;

  const tocGroups = [
    ...stageOrder.map((stage) => {
      const s = stageInfo[stage];
      const list = modules.filter((m) => m.stage === stage);
      return `<div class="toc-group">
      <h2><span class="toc-gnum">${s.num}</span>${s.icon} ${s.label}</h2>
      ${list.map((m) => printTocRow(`mod-${m.id}`, m.code, esc(m.title))).join('\n      ')}
    </div>`;
    }),
    `<div class="toc-group">
      <h2><span class="toc-gnum">+</span>ملاحق الكتاب</h2>
      ${printTocRow('appendix-reference', 'REF', 'المرجع الرقمي: الحدود والضغط والعزم والمواصفات والتحويلات')}
      ${printTocRow('answers', 'KEY', `إجابات الاختبارات الذاتية (${totalQuestions} سؤالًا بالشرح)`)}
    </div>`
  ].join('\n    ');

  const toc = `<section class="book-toc" id="toc">
  <h1 class="toc-title">المحتويات</h1>
  <p class="toc-intro">${totalModules} وحدة تدريبية موزعة على أربع عائلات معدات، ثم ملحق مرجعي بالجداول والحدود، ثم إجابات الاختبارات الذاتية بالشرح. كل وحدة تبدأ في صفحة جديدة.</p>
  ${tocGroups}
</section>`;

  const moduleSections = modules
    .map((m) => {
      const dom = domainInfo[m.part];
      const st = stageInfo[m.stage];
      const md = fs.readFileSync(path.join(CONTENT, `${m.id}.md`), 'utf8').replace(/^#\s+.*\r?\n+/, '');
      const body = mdToHtml(md).replace(/\.\.\/assets\/img\//g, 'assets/img/');
      const quiz = quizById.get(m.id);
      return `<section class="book-module" id="mod-${m.id}">
  <header class="mod-head">
    <div class="mod-top">
      <span class="mod-stage">العائلة ${st.num} · ${st.icon} ${st.label}</span>
      <span class="mod-code">${m.code}</span>
    </div>
    <h1>${esc(m.title)}</h1>
    <p class="mod-sub">${esc(m.subtitle)}</p>
    <div class="mod-meta">
      <span class="badge ${dom.cls}">${dom.label}</span>
      <span class="badge stage-${m.stage}">${st.label}</span>
      <span>${fmtMinutes(m.minutes)}</span>
      <span>5 أسئلة</span>
    </div>
  </header>
  <div class="obj-box">
    <h3>أهداف الوحدة</h3>
    <ul>${m.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
  </div>
  <div class="mod-body">
${body}
  </div>
  ${practiceBlock(m)}
  ${printQuiz(m, quiz)}
</section>`;
    })
    .join('\n\n');

  const appendix = `<section class="book-appendix" id="appendix-reference">
  <header class="mod-head mod-head-alt">
    <div class="mod-top">
      <span class="mod-stage">ملحق مرجعي · مراجعة سريعة</span>
      <span class="mod-code">REF</span>
    </div>
    <h1>المرجع الرقمي لمعدات إنزال الكيسنج</h1>
    <p class="mod-sub">حدود AutoFill وضغط التدوير، جدول Spaceout، سعة الكيسنج ومعادلات المضخة، عزم الربط وفترات الفحص، مواصفات FMS 350-ton، الاسبيدر التقليدي، أعطال سريعة، حالات واقعية، وتحويلات الوحدات.</p>
  </header>
  ${referenceBody()}
</section>`;

  const answers = `<section class="book-answers" id="answers">
  <header class="mod-head mod-head-alt">
    <div class="mod-top">
      <span class="mod-stage">مراجعة · ${totalQuestions} سؤالًا</span>
      <span class="mod-code">KEY</span>
    </div>
    <h1>إجابات الاختبارات الذاتية</h1>
    <p class="mod-sub">الإجابة الصحيحة وشرح مختصر لكل سؤال من أسئلة الوحدات الخمس عشرة. راجع السؤال أولًا وحاول الإجابة قبل النظر هنا.</p>
  </header>
  ${modules
    .map((m) => {
      const quiz = quizById.get(m.id);
      return `<div class="ans-block">
    <h2><span class="ans-code">${m.code}</span>${esc(m.title)}</h2>
    <ol class="ans-list">${quiz
      .map((item) => {
        const key = OPTION_KEYS[item.answer] || item.answer + 1;
        return `<li>
        <div class="ans-correct"><span class="ans-label">الإجابة الصحيحة</span><span class="ans-key">${key}</span><span class="ans-text">${rich(item.options[item.answer])}</span></div>
        <p class="ans-explain">${rich(item.explain)}</p>
      </li>`;
      })
      .join('')}</ol>
  </div>`;
    })
    .join('\n  ')}
</section>`;

  const backCover = `<section class="book-back" id="back-cover">
  <div class="back-inner">
    <div>
      <div class="cv-brand"><span class="cv-mark" aria-hidden="true">${BRAND_MARK}</span><div><b>${BRAND}</b><small>Casing &amp; Handling Equipment — من الراوتر للبئر</small></div></div>
      <h2>خلصت النسخة… والمرجع معاك</h2>
      <p>هذه النسخة الكاملة من دورة معدات إنزال الكيسنج والتعامل مع المواسير: ${totalModules} وحدة تدريبية، ${totalQuestions} سؤالًا مع الإجابات والشرح، وملحق مرجعي بالجداول والحدود والتحويلات.</p>
      <ul class="back-list">
        <li><b>للمراجعة السريعة:</b> ارجع للملحق المرجعي في نهاية الكتاب.</li>
        <li><b>للاختبار:</b> جرّب الاختبار النهائي (20 سؤالًا عشوائيًا، 25 دقيقة، النجاح 70%) على الموقع.</li>
        <li><b>للنسخة التفاعلية:</b> الموقع فيه اختبارات قصيرة لكل وحدة وتتبّع للتقدم.</li>
      </ul>
    </div>
    <div class="back-foot">
      <div class="back-url" dir="ltr">${SITE_URL}</div>
      <p class="back-note">تنبيه: هذه المادة تدريبية. القيم العددية مختارة من أدلة المصنعين لأغراض التدريب والمراجعة، ويجب التحقق منها مقابل أحدث إصدارات أدلة المصنع وشهادات المعدة وإجراءات الشركة قبل أي استخدام تشغيلي.</p>
      <div class="back-copy">© ${year} ${BRAND} · نسخة PDF</div>
    </div>
  </div>
</section>`;

  const outline = {
    meta: {
      title: 'دورة معدات إنزال الكيسنج والتعامل مع المواسير — النسخة الكاملة',
      author: BRAND,
      subject: 'دورة تدريبية عربية في معدات إنزال الكيسنج: الهاند تولز، الفيل-أب (AutoFill)، الفلاش (FMS)، والاسبيدر التقليدي',
      keywords: 'casing handling, casing running, AutoFill, FMS, casing spider, hand slips, معدات الكيسنج, إنزال الكيسنج',
      creator: 'Casing & Handling Course (tools/site-build.mjs + tools/make-pdf.mjs)'
    },
    outline: [
      { level: 1, title: 'الغلاف', page: 1 },
      { level: 1, title: 'المحتويات', anchor: 'toc' },
      ...stageOrder.flatMap((stage) => {
        const s = stageInfo[stage];
        const list = modules.filter((m) => m.stage === stage);
        return [
          { level: 1, title: `${s.num} — ${s.label}`, anchor: `mod-${list[0].id}` },
          ...list.map((m) => ({ level: 2, title: `${m.code} — ${m.title}`, anchor: `mod-${m.id}` }))
        ];
      }),
      { level: 1, title: 'الملحق: المرجع الرقمي', anchor: 'appendix-reference' },
      { level: 1, title: 'إجابات الاختبارات الذاتية', anchor: 'answers' }
    ]
  };

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>دورة معدات إنزال الكيسنج — النسخة الكاملة PDF | ${BRAND}</title>
<meta name="description" content="النسخة الكاملة للطباعة والتحميل PDF من دورة معدات إنزال الكيسنج: ${totalModules} وحدة تدريبية، المرجع الرقمي، وإجابات الاختبارات الذاتية.">
<meta name="theme-color" content="#0b4f6c">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='20' fill='%230b4f6c'/><text x='50' y='70' font-size='46' text-anchor='middle' fill='%23ffd75e' font-family='Arial' font-weight='bold'>CH</text></svg>">
<link rel="stylesheet" href="assets/css/print.css">
</head>
<body class="book">
<div class="print-toolbar">
  <span>النسخة الكاملة للكتاب — ${totalModules} وحدة + المرجع + الإجابات</span>
  <a class="tb-btn" href="${PDF_HREF}" download="${PDF_DOWNLOAD}">⬇️ تحميل PDF</a>
  <button class="tb-btn alt" type="button" onclick="window.print()">🖨️ طباعة / حفظ PDF</button>
</div>
${cover}
${toc}
${moduleSections}
${appendix}
${answers}
${backCover}
<script type="application/json" id="pdf-outline">${jsonForScript(outline)}</script>
</body>
</html>`;
}

/* ---------------- write ---------------- */
fs.mkdirSync(MODULES_DIR, { recursive: true });
fs.mkdirSync(JS_DIR, { recursive: true });

fs.writeFileSync(path.join(ROOT, 'index.html'), buildHome(), 'utf8');
fs.writeFileSync(path.join(ROOT, 'roadmap.html'), buildRoadmap(), 'utf8');
fs.writeFileSync(path.join(ROOT, 'guide.html'), buildGuide(), 'utf8');
fs.writeFileSync(path.join(ROOT, 'reference.html'), buildReference(), 'utf8');
fs.writeFileSync(path.join(ROOT, 'exam.html'), buildExam(), 'utf8');
fs.writeFileSync(path.join(ROOT, 'resources.html'), buildResources(), 'utf8');
fs.writeFileSync(path.join(ROOT, 'print.html'), buildPrint(), 'utf8');

for (const m of modules) {
  fs.writeFileSync(path.join(MODULES_DIR, `${m.id}.html`), buildModule(m), 'utf8');
}

const bank = [];
for (const m of modules) {
  for (const item of quizById.get(m.id)) {
    bank.push({
      q: item.q,
      options: item.options,
      answer: item.answer,
      explain: item.explain,
      module: `${m.code} — ${m.title}`,
      stage: stageInfo[m.stage].label
    });
  }
}

const examJs = `/* Generated by tools/site-build.mjs — do not edit manually */\nwindow.EXAM_BANK = ${jsonForScript(bank)};\n`;
fs.writeFileSync(path.join(JS_DIR, 'exam-data.js'), examJs, 'utf8');

console.log('modules:', totalModules);
console.log('quiz questions in bank:', totalQuestions);
console.log('pages written:', 6 + totalModules, '(+ print.html)');


