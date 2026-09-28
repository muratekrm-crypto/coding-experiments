// Rasterize the procedural hero illustrations (src/ui/hero.js) into placeholder loading-screen images
// src/ui/img/hero-{1,2,3}.jpg with headless Chromium (same renderer as the app).
//   node tools/H/render_heroes.mjs [--out dir] [--w 1920 --h 1080]
// Real screenshots dropped in place of these files are picked up automatically (see src/ui/loading.js).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { heroSVG } from '../../src/ui/hero.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const OUT = path.resolve(ROOT, opt('out', 'src/ui/img')), W = Number(opt('w', 1920)), H = Number(opt('h', 1080));
const CHROME = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const LOCK_DIR = '/tmp/sfsim-shot-locks';
fs.mkdirSync(LOCK_DIR, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function acquire() {
  for (;;) {
    for (let i = 0; i < 2; i++) {
      const f = path.join(LOCK_DIR, `slot${i}.lock`);
      try { const fd = fs.openSync(f, 'wx'); fs.writeSync(fd, String(process.pid)); fs.closeSync(fd); return f; }
      catch { try { const pid = Number(fs.readFileSync(f, 'utf8')); if (!pid || !alive(pid)) fs.rmSync(f, { force: true }); } catch { /**/ } }
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
}
const slot = await acquire();
process.on('exit', () => { try { if (fs.readFileSync(slot, 'utf8') === String(process.pid)) fs.rmSync(slot, { force: true }); } catch { /**/ } });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const variants = [['hero-1.jpg', 'golden'], ['hero-2.jpg', 'fog'], ['hero-3.jpg', 'night']];
  for (const [file, v] of variants) {
    await page.setContent(`<html><body style="margin:0;background:#000">${heroSVG(v).replace('<svg ', `<svg width="${W}" height="${H}" `)}</body></html>`);
    await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 84 });
    console.log(file, (fs.statSync(path.join(OUT, file)).size / 1024).toFixed(0), 'KB');
  }
} finally { await browser.close(); }
