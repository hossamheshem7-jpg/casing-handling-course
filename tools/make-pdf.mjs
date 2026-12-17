#!/usr/bin/env node
/**
 * Build the printable book (print.html) and render it to a single PDF with
 * headless Chrome / Edge.
 *
 *   npm run pdf
 *
 * Steps:
 *  1. Run tools/site-build.mjs (writes print.html and the site pages).
 *  2. Print print.html with headless Chrome -> raw PDF.
 *  3. Resolve the TOC page numbers from the PDF named destinations, store them
 *     in content/toc-pages.json, rebuild and re-print until they are stable.
 *  4. With Python + PyMuPDF available: stamp page numbers, add PDF bookmarks
 *     and metadata (tools/pdf-post.py) -> assets/pdf/casing-handling-course.pdf.
 *     Without Python the raw Chrome PDF is used as-is.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_SCRIPT = path.join(ROOT, 'tools', 'site-build.mjs');
const POST_SCRIPT = path.join(ROOT, 'tools', 'pdf-post.py');
const PRINT_HTML = path.join(ROOT, 'print.html');
const TOC_JSON = path.join(ROOT, 'content', 'toc-pages.json');
const OUT_PDF = path.join(ROOT, 'assets', 'pdf', 'casing-handling-course.pdf');
const PYTHON = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const MAX_PASSES = 4;

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge'
  ].filter(Boolean);
  for (const p of candidates) if (fs.existsSync(p)) return p;
  throw new Error('Chrome or Edge was not found. Set CHROME_PATH to the browser executable.');
}

function run(command, args, { capture = false } = {}) {
  return spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    maxBuffer: 32 * 1024 * 1024
  });
}

function buildSite() {
  const res = run(process.execPath, [BUILD_SCRIPT], { capture: true });
  if (res.status !== 0) {
    process.stderr.write(res.stdout || '');
    process.stderr.write(res.stderr || '');
    throw new Error('site-build failed');
  }
}

function printPdf(browser, outPdf, profileDir) {
  const url = pathToFileURL(PRINT_HTML).href;
  const args = [
    '--headless',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--hide-scrollbars',
    '--mute-audio',
    `--user-data-dir=${profileDir}`,
    '--no-pdf-header-footer',
    '--virtual-time-budget=15000',
    `--print-to-pdf=${outPdf}`,
    url
  ];
  if (fs.existsSync(outPdf)) fs.rmSync(outPdf);
  const res = run(browser, args, { capture: true });
  if (!fs.existsSync(outPdf)) {
    process.stderr.write(res.stdout || '');
    process.stderr.write(res.stderr || '');
    throw new Error(`headless print failed (exit ${res.status})`);
  }
}

function resolveNames(pdf) {
  const res = run(PYTHON, [POST_SCRIPT, 'names', pdf], { capture: true });
  if (res.status !== 0) return null;
  try {
    return JSON.parse(String(res.stdout || '').trim());
  } catch {
    return null;
  }
}

function readTocPages() {
  try {
    return JSON.parse(fs.readFileSync(TOC_JSON, 'utf8'));
  } catch {
    return {};
  }
}

function writeTocPages(pages) {
  fs.writeFileSync(TOC_JSON, JSON.stringify(pages, null, 2) + '\n', 'utf8');
}

function pickTocAnchors(names) {
  const keys = Object.keys(names)
    .filter((k) => k.startsWith('mod-') || k === 'appendix-reference' || k === 'answers')
    .sort();
  return Object.fromEntries(keys.map((k) => [k, names[k]]));
}

function main() {
  const started = Date.now();
  const browser = findBrowser();
  console.log(`browser: ${browser}`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chc-pdf-'));
  const profileDir = path.join(tmpDir, 'profile');
  const rawPdf = path.join(tmpDir, 'book-raw.pdf');
  let pythonOk = false;

  try {
    let pages = readTocPages();
    let names = null;
    let stable = false;

    for (let pass = 1; pass <= MAX_PASSES; pass++) {
      buildSite();
      printPdf(browser, rawPdf, profileDir);
      const found = resolveNames(rawPdf);
      if (!found) {
        console.warn('Python/PyMuPDF not available — skipping TOC page numbers, footers and bookmarks.');
        break;
      }
      pythonOk = true;
      names = found;
      const next = pickTocAnchors(found);
      const same = Object.keys(next).length > 0 && Object.keys(next).every((k) => pages[k] === next[k]);
      pages = next;
      writeTocPages(pages);
      console.log(`pass ${pass}: toc pages ${same ? 'stable' : 'updated'}`);
      if (same) {
        stable = true;
        break;
      }
    }

    if (pythonOk && !stable) {
      // Make sure print.html and the raw PDF match the stored TOC numbers.
      buildSite();
      printPdf(browser, rawPdf, profileDir);
      names = resolveNames(rawPdf) || names;
    }

    fs.mkdirSync(path.dirname(OUT_PDF), { recursive: true });
    let summary = null;
    if (pythonOk && names) {
      const namesFile = path.join(tmpDir, 'names.json');
      fs.writeFileSync(namesFile, JSON.stringify(names), 'utf8');
      const res = run(
        PYTHON,
        [POST_SCRIPT, 'finalize', rawPdf, OUT_PDF, '--print-html', PRINT_HTML, '--names', namesFile],
        { capture: true }
      );
      if (res.status === 0) {
        try {
          summary = JSON.parse(String(res.stdout || '').trim());
        } catch {
          summary = null;
        }
      } else {
        console.warn('pdf-post finalize failed; using the raw Chrome PDF.');
        console.warn(String(res.stderr || '').trim());
      }
    }
    if (!summary) fs.copyFileSync(rawPdf, OUT_PDF);

    const sizeMb = (fs.statSync(OUT_PDF).size / (1024 * 1024)).toFixed(2);
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    console.log(`PDF written: ${path.relative(ROOT, OUT_PDF)}`);
    console.log(`pages: ${summary?.pages ?? '?'} · bookmarks: ${summary?.bookmarks ?? 0} · size: ${sizeMb} MB · ${secs}s`);
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      /* ignore cleanup errors */
    }
  }
}

try {
  main();
} catch (err) {
  console.error(err.message || err);
  process.exit(1);
}
