// Usage: node tools/shoot.js <url> <outdir> <T1,T2,...|auto> [lang]
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [url, outdir, times, lang] = process.argv.slice(2);
  fs.mkdirSync(outdir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 536 } });
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
  let Ts;
  if (!times || times === 'auto') {
    const starts = await page.evaluate(() => window.sceneStarts);
    Ts = [2.5];
    for (const s of starts) for (const f of [0.18, 0.42, 0.66, 0.88]) Ts.push(+(s.start + s.dur * f).toFixed(2));
  } else Ts = times.split(',').map(Number);
  const info = await page.evaluate(() => ({ webgl: window.webgl, dur: window.film.duration, scenes: window.sceneStarts }));
  console.log(JSON.stringify(info));
  for (const T of Ts) {
    const t0 = Date.now();
    const kind = await page.evaluate(([T, lang]) => window.renderAt(T, lang), [T, lang || 'en']);
    const ms = Date.now() - t0;
    const f = `${outdir}/f_${String(T.toFixed(2)).padStart(7, '0')}.png`;
    await page.locator('#wrap').screenshot({ path: f });
    console.log(f, kind, ms + 'ms');
  }
  if (logs.length) console.log(logs.slice(0, 30).join('\n'));
  await browser.close();
})();
