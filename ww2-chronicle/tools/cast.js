const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [url, outdir, ids] = process.argv.slice(2);
  fs.mkdirSync(outdir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 536 } });
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.ready === true);
  await page.evaluate(() => document.fonts.load('600 16px "Courier Prime"'));
  let i = 0;
  for (const spec of ids.split(',')) {
    const [id, face, color] = spec.split(':');
    await page.evaluate(([id, face, color]) => window.renderCast(id, +(face || 1), color || '#e8c89a'), [id, face, color ? '#' + color : null]);
    await page.locator('#wrap').screenshot({ path: `${outdir}/f_${String(i++).padStart(3, '0')}_${id}.png` });
  }
  if (logs.length) console.log(logs.slice(0, 20).join('\n'));
  await browser.close();
})();
