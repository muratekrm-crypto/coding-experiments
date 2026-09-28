const { chromium } = require('playwright');
(async () => {
  const [url, out, json, army, t] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 700 } });
  const logs = [];
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
  const res = await page.evaluate(([j, a, tt]) => window.shot(JSON.parse(j), a, tt), [json, army || 'de', +(t || 0.3)]).catch((e) => logs.push(e.message));
  console.log('result', res);
  await page.locator('#out').screenshot({ path: out });
  if (logs.length) console.log(logs.join('\n'));
  await browser.close();
})();
