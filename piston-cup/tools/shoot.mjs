// Headless QA harness: serves dist/, opens it in Chromium (SwiftShader WebGL2), runs optional
// JS steps against the window.__game debug API, saves a screenshot and prints a JSON report.
//
//   node tools/shoot.mjs --query "race=1&car=lightning-mcqueen&cam=chase&skip=20" --out qa/screens/race.png
//   node tools/shoot.mjs --query "" --eval "await __game.goto('garage')" --out qa/screens/garage.png
//   node tools/shoot.mjs --script qa/scenarios/tour.mjs      (module exporting default async ({page, shot, log}) => {})
//
// Options: --size 1280x720  --timeout 180000  --frames 3 (frames rendered before capture)
//          --no-build (skip rebuilding dist/index.html)  --dev (unminified build)
//          --entry src/dev/sandbox-cars.js   (build + load a module sandbox page instead of the game)
// Exit code 1 if the page threw uncaught errors or __game never became ready.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { build } from './build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const flag = (name) => argv.includes('--' + name);

const query = opt('query', '');
const out = opt('out', 'qa/screens/shot.png');
const [W, H] = opt('size', '1280x720').split('x').map(Number);
const timeout = Number(opt('timeout', '180000'));
const frames = Number(opt('frames', '3'));
const evalSrc = opt('eval', '');
const scriptPath = opt('script', '');

const entry = opt('entry', 'src/main.js');
const page_out = entry === 'src/main.js' ? 'dist/index.html' : 'dist/' + path.basename(entry, '.js') + '.html';
if (!flag('no-build')) await build({ dev: flag('dev'), entry, out: page_out });

const html = await readFile(path.join(root, page_out));
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
  res.end(html);
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
const report = { url: '', errors: [], consoleErrors: [], warnings: [], logs: [], ready: false, stats: null, shots: [] };
page.on('pageerror', (e) => report.errors.push(String(e.stack || e)));
page.on('console', (m) => {
  const t = m.type(), s = m.text();
  if (t === 'error') report.consoleErrors.push(s);
  else if (t === 'warning') report.warnings.push(s);
  else if (report.logs.length < 200) report.logs.push(s);
});

const url = `http://localhost:${port}/${query ? '?' + query : ''}`;
report.url = url;
const log = (...a) => console.error('[shoot]', ...a);
const shot = async (file, nFrames = frames) => {
  await page.evaluate(async (n) => { if (window.__game?.renderFrames) await window.__game.renderFrames(n); }, nFrames);
  const abs = path.resolve(root, file);
  await mkdir(path.dirname(abs), { recursive: true });
  await page.screenshot({ path: abs });
  report.shots.push(path.relative(root, abs));
  log('saved', path.relative(root, abs));
};

let code = 0;
try {
  await page.goto(url, { waitUntil: 'load', timeout });
  await page.waitForFunction(() => window.__game && window.__game.ready === true, null, { timeout, polling: 250 });
  report.ready = true;
  if (evalSrc) {
    await page.evaluate(`(async () => { ${evalSrc} })()`);
  }
  if (scriptPath) {
    const mod = await import(pathToFileURL(path.resolve(root, scriptPath)).href);
    await mod.default({ page, shot, log, root });
  } else {
    await shot(out);
  }
  report.stats = await page.evaluate(() => (window.__game?.getState ? window.__game.getState() : null)).catch(() => null);
} catch (e) {
  report.errors.push('HARNESS: ' + String(e.message || e));
  try { await page.screenshot({ path: path.resolve(root, out.replace(/\.png$/, '') + '.failure.png') }); } catch {}
}
if (report.errors.length || !report.ready) code = 1;
await browser.close();
server.close();
console.log(JSON.stringify(report, null, 2));
process.exit(code);
