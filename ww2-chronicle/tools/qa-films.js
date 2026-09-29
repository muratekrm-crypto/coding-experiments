// Usage: node tools/qa-films.js <harnessUrl> <outdir> [film ids comma-separated | all | rev] [frac] [posterDir]
// Renders one frame per scene (at frac of the scene, default 0.5) for each film ('rev': all, last
// film first). With posterDir, also saves each film's poster frame (tools/poster-pick.js) as
// <posterDir>/<id>.jpg while that scene's set is built anyway.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const [url, outdir, which, fracArg, posterDir] = process.argv.slice(2);
  const { pick } = require('./poster-pick.js');
  if (posterDir) fs.mkdirSync(posterDir, { recursive: true });
  const frac = (fracArg || '0.5').split(',').map(Number);
  fs.mkdirSync(outdir, { recursive: true });
  let ids = !which || which === 'all' || which === 'rev'
    ? fs.readdirSync(path.join(__dirname, '..', 'data', 'films')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort()
    : which.split(',');
  if (which === 'rev') ids = ids.reverse();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let page = await browser.newPage({ viewport: { width: 1280, height: 536 } });
  const logs = [];
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && logs.push('console: ' + m.text()));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
  for (const id of ids) {
    const before = logs.length;
    let scenes;
    try {
      scenes = await page.evaluate((u) => window.loadFilm(u), `../data/films/${id}.json`);
    } catch (e) {
      console.log(id, 'LOAD FAIL', e.message);
      continue;
    }
    const [pi, pf] = pick(id, scenes);
    let i = 0;
    for (const s of scenes) {
      for (const f of frac) {
        const T = s.start + s.dur * f;
        let kind = '';
        try {
          kind = await Promise.race([
            page.evaluate(([T]) => window.renderAt(T, 'en'), [T]),
            new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT')), 240000)),
          ]);
        } catch (e) {
          logs.push(`${id} scene ${i} (${s.kit}) render error: ${e.message}`);
          if (e.message === 'TIMEOUT') {
            console.log('timeout, restarting page');
            await page.close().catch(() => {});
            page = await browser.newPage({ viewport: { width: 1280, height: 536 } });
            page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
            await page.goto(url, { waitUntil: 'networkidle' });
            await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
            await page.evaluate((u) => window.loadFilm(u), `../data/films/${id}.json`);
            continue;
          }
        }
        const name = `${outdir}/${id}_s${String(i).padStart(2, '0')}_${s.kit}${frac.length > 1 ? '_' + f : ''}.png`;
        await page.locator('#wrap').screenshot({ path: name });
      }
      if (posterDir && i === pi) {
        // the poster: the bare frame (no subtitles), cover-cropped to 960x402
        const T = s.start + s.dur * pf;
        const url2 = await page.evaluate(([T]) => {
          window.renderAt(T, 'en');
          const src = document.getElementById('out');
          const W = 960, H = 402, c = document.createElement('canvas');
          c.width = W;
          c.height = H;
          const g = c.getContext('2d');
          const sr = src.width / src.height, tr = W / H;
          let sw = src.width, sh = src.height, sx = 0, sy = 0;
          if (tr > sr) {
            sh = src.width / tr;
            sy = (src.height - sh) / 2;
          } else {
            sw = src.height * tr;
            sx = (src.width - sw) / 2;
          }
          g.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
          return c.toDataURL('image/jpeg', 0.8);
        }, [T]).catch((e) => (logs.push(`${id} poster error: ${e.message}`), null));
        if (url2) fs.writeFileSync(`${posterDir}/${id}.jpg`, Buffer.from(url2.split(',')[1], 'base64'));
      }
      i++;
    }
    const errs = logs.slice(before);
    console.log(id, scenes.length, 'scenes', errs.length ? 'ERRORS: ' + errs.join(' | ') : 'ok');
    // the exposure each radio/speech set measured on itself (tools/voice-expo.js ships them)
    const ex = await page.evaluate(() => (window.NF && window.NF.VOICE_EXPO_OUT) || {}).catch(() => ({}));
    const ef = path.join(outdir, 'voice_expo.json');
    const all = fs.existsSync(ef) ? JSON.parse(fs.readFileSync(ef, 'utf8')) : {};
    fs.writeFileSync(ef, JSON.stringify(Object.assign(all, ex)));
  }
  await browser.close();
})();
