// Headless-Chromium screenshot / probe harness (software WebGL2 via SwiftShader — slow but deterministic).
//
//   node tools/shot.mjs <page.html> <out.png> [--w 1280] [--h 720] [--query "a=1&b=2"]
//        [--eval "js to run after ready"] [--eval-file f.js] [--ready "window.__ready===true"]
//        [--timeout 180000] [--dpr 1] [--log] [--json]
//
// Multi-shot spec (one browser launch, many frames):
//   node tools/shot.mjs <page.html> --spec spec.json
//   spec.json = { "w":1280, "h":720, "query":"…", "shots":[ {"out":"a.png","eval":"…","query":"…(reload)"} ] }
//
// Console output + page errors from the page are always printed (errors make the exit code 1).
// The page may expose window.__ready (truthy when the first frame is on screen) — we wait for it.
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const argv = process.argv.slice(2);
const pos = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--') && !['--log', '--json'].includes(argv[i - 1])));
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const flag = (n) => argv.includes(`--${n}`);

const page_ = resolve(pos[0] || 'dist/index.html');
let spec = null;
if (opt('spec')) spec = JSON.parse(readFileSync(resolve(opt('spec')), 'utf8'));
const W = +(spec?.w ?? opt('w', 1280)), H = +(spec?.h ?? opt('h', 720));
const DPR = +(spec?.dpr ?? opt('dpr', 1));
const baseQuery = spec?.query ?? opt('query', '');
const readyExpr = spec?.ready ?? opt('ready', 'window.__ready === true');
const timeout = +(spec?.timeout ?? opt('timeout', 180000));
const shots = spec?.shots ?? [{ out: pos[1] || '.scratch/shot.png', eval: opt('eval', null) ?? (opt('eval-file') ? readFileSync(opt('eval-file'), 'utf8') : null) }];

const exe = process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const browser = await chromium.launch({
  executablePath: exe, headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--force-color-profile=srgb', '--hide-scrollbars'],
});
let errors = 0;
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
const page = await ctx.newPage();
page.on('console', (m) => { const t = m.type(); if (t === 'error') errors++; if (flag('log') || spec?.log || t === 'error' || t === 'warning' || m.text().startsWith('[test]')) console.log(`[page:${t}] ${m.text()}`.slice(0, 1500)); });
page.on('pageerror', (e) => { errors++; console.log('[pageerror]', String(e.stack || e).slice(0, 2000)); });
page.on('requestfailed', (r) => console.log('[requestfailed]', r.url().slice(0, 200)));

let lastQuery = null;
for (const s of shots) {
  const q = s.query ?? baseQuery;
  if (q !== lastQuery) {
    const t0 = Date.now();
    await page.goto(`file://${page_}${q ? '?' + q : ''}`);
    try { await page.waitForFunction(readyExpr, null, { timeout, polling: 250 }); }
    catch (e) { console.log('[shot] TIMEOUT waiting for ready; continuing to capture whatever is on screen'); errors++; }
    console.log(`[shot] ready in ${((Date.now() - t0) / 1000).toFixed(1)}s (${q || 'no query'})`);
    lastQuery = q;
  }
  if (s.eval) {
    const t0 = Date.now();
    try { const r = await page.evaluate(`(async()=>{${s.eval}})()`); if (r !== undefined && r !== null) console.log('[eval]', typeof r === 'string' ? r : JSON.stringify(r)); }
    catch (e) { errors++; console.log('[eval-error]', String(e).slice(0, 1500)); }
    console.log(`[shot] eval took ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  if (s.out) {
    const outp = resolve(s.out); mkdirSync(dirname(outp), { recursive: true });
    await page.screenshot({ path: outp });
    console.log('[shot] wrote', outp);
  }
}
await browser.close();
process.exit(errors ? 1 : 0);
