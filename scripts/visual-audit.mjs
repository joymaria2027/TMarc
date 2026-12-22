#!/usr/bin/env node
/**
 * Real-browser UI audit: every configured route at every configured width.
 *
 * Checks per case:
 *  - horizontal overflow (WCAG 1.4.10 reflow)
 *  - text clipped by an ancestor's overflow (truncate/ellipsis is allowed)
 *  - WCAG AA contrast on rendered text (solid backgrounds only)
 *  - uncaught page errors (console errors are recorded, not fatal)
 *
 * Full-page screenshots and report.json land in artifacts/ui-audit/.
 *
 * Usage:
 *   BASE_URL=http://localhost:5173 npm run audit:ui     # against a running app
 *   npm run audit:ui                                    # builds must exist; starts vite preview
 *
 * Env: BASE_URL, AUDIT_ROUTES (comma list), AUDIT_WIDTHS (default 1440,390,320),
 *      AUDIT_OUT, PLAYWRIGHT_CHROMIUM_PATH (use a cached browser build).
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://localhost:4173';
const OUT = process.env.AUDIT_OUT || 'artifacts/ui-audit';
const WIDTHS = (process.env.AUDIT_WIDTHS || '1440,390,320').split(',').map(Number);
const ROUTES = (process.env.AUDIT_ROUTES ||
  '/,/shop,/auth,/welcome,/wholesale,/sell,/cart,/privacy,/definitely-not-a-page').split(',');
const EXEC = process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined;
const VIEWPORT_HEIGHT = 900;

fs.mkdirSync(OUT, { recursive: true });

let preview = null;
async function ensureServer() {
  if (process.env.BASE_URL) return;
  preview = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`vite preview did not answer at ${BASE}. Run "npm run build" first.`);
}

function stopServer() {
  if (preview) preview.kill('SIGTERM');
}

/** Text nodes rendered against a solid background, below WCAG AA. */
function contrastFindings() {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const blend = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  });
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const effBg = (el) => {
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    const chain = [];
    for (let n = el; n; n = n.parentElement) chain.push(n);
    chain.reverse();
    for (const n of chain) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) bg = blend(c, bg);
    }
    return bg;
  };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('[aria-hidden="true"]') || el.closest('svg')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
    const fg = parse(cs.color);
    const bg = effBg(el);
    if (!fg || !bg) continue;
    const cr = ratio(blend(fg, bg), bg);
    const size = parseFloat(cs.fontSize);
    const large = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight) >= 700);
    if (cr < (large ? 3 : 4.5)) {
      out.push({ text: (el.textContent || '').trim().slice(0, 60), contrast: +cr.toFixed(2), color: cs.color, el: el.tagName.toLowerCase() });
    }
  }
  return out.slice(0, 10);
}

/** Elements whose own text is cut off by an ancestor's overflow, without an ellipsis. */
function clippingFindings() {
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    // sr-only / visually-hidden is clipping on purpose.
    if (el.clientWidth <= 1 || el.clientHeight <= 1) continue;
    if (cs.clip !== 'auto' || cs.clipPath !== 'none') continue;
    if (cs.overflowX !== 'hidden' && cs.overflowX !== 'clip') continue;
    if (cs.textOverflow === 'ellipsis') continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (!hasText) continue;
    if (el.scrollWidth > el.clientWidth + 1) {
      out.push({ text: (el.textContent || '').trim().slice(0, 60), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, el: el.tagName.toLowerCase() });
    }
  }
  return out.slice(0, 10);
}

async function auditCase(browser, route, width) {
  const page = await browser.newPage({ viewport: { width, height: VIEWPORT_HEIGHT } });
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => pageErrors.push(e.message.slice(0, 200)));

  await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForTimeout(600);
  // Walk the page so scroll-triggered reveals settle before measuring.
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(400);

  const layout = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
  }));
  const [contrast, clipping] = await Promise.all([
    page.evaluate(contrastFindings),
    page.evaluate(clippingFindings),
  ]);

  const name = `${route === '/' ? 'root' : route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}-${width}`;
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
  await page.close();

  const failures = [];
  if (layout.overflow > 0) failures.push(`overflow ${layout.overflow}px`);
  if (pageErrors.length) failures.push(`${pageErrors.length} page error(s)`);
  if (contrast.length) failures.push(`${contrast.length} contrast`);
  if (clipping.length) failures.push(`${clipping.length} clipped`);
  return { route, width, name, ...layout, failures, contrast, clipping, pageErrors, consoleErrors: [...new Set(consoleErrors)].slice(0, 5) };
}

await ensureServer();
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const cases = [];
try {
  for (const route of ROUTES) {
    for (const width of WIDTHS) {
      const result = await auditCase(browser, route, width);
      cases.push(result);
      const mark = result.failures.length ? 'FAIL' : 'ok  ';
      console.log(`${mark} ${String(width).padStart(4)} ${route}${result.failures.length ? '  → ' + result.failures.join(', ') : ''}`);
    }
  }
} finally {
  await browser.close();
  stopServer();
}

const failed = cases.filter((c) => c.failures.length);
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ base: BASE, widths: WIDTHS, routes: ROUTES, failed: failed.length, cases }, null, 2));
console.log(`\n${cases.length - failed.length}/${cases.length} cases clean · report in ${OUT}/report.json`);
if (failed.length) {
  for (const c of failed) {
    if (c.contrast.length) console.log(`  ${c.width} ${c.route} contrast:`, c.contrast.map((f) => `${f.contrast} "${f.text}"`).join(' | '));
    if (c.clipping.length) console.log(`  ${c.width} ${c.route} clipped:`, c.clipping.map((f) => `"${f.text}"`).join(' | '));
    if (c.pageErrors.length) console.log(`  ${c.width} ${c.route} errors:`, c.pageErrors.join(' | '));
  }
  process.exitCode = 1;
}
