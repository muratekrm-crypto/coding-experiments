// Render every scene of one kit across films at given fractions of the scene.
// Usage: node tools/kit-shots.js <kit> <outdir> <fractions e.g. 0.4,0.85> [lang] [film ids...]
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [kit, outdir, fr, lang, ...only] = process.argv.slice(2);
  const fracs = fr.split(',').map(Number);
  fs.mkdirSync(outdir, { recursive: true });
  const ids = only.length ? only : fs.readdirSync('data/films').map((f) => f.replace('.json', ''));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 536 } });
  const logs = [];
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && logs.push('console: ' + m.text()));
  await page.goto('http://127.0.0.1:8765/dev/film-test.html?film=test-doc3d.json', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
  for (const id of ids) {
    const film = JSON.parse(fs.readFileSync(`data/films/${id}.json`, 'utf8'));
    if (!film.scenes.some((s) => s.kit === kit)) continue;
    await page.evaluate((u) => window.loadFilm(u), `../data/films/${id}.json`);
    const starts = await page.evaluate(() => window.sceneStarts);
    for (let i = 0; i < starts.length; i++) {
      if (starts[i].kit !== kit) continue;
      for (const f of fracs) {
        const T = starts[i].start + starts[i].dur * f;
        const t0 = Date.now();
        await page.evaluate(([T, lang]) => window.renderAt(T, lang), [T, lang || 'en']);
        const out = `${outdir}/${id}_s${i}_${String(Math.round(f * 100)).padStart(3, '0')}.png`;
        await page.locator('#wrap').screenshot({ path: out });
        console.log(out, Date.now() - t0 + 'ms');
      }
    }
  }
  if (logs.length) console.log(logs.slice(0, 20).join('\n'));
  await browser.close();
})();
