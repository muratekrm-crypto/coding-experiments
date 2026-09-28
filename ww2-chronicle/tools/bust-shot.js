// Usage: node tools/bust-shot.js <url> <out.png> '<json list>'
const { chromium } = require('playwright');
(async () => {
  const [url, out, json] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 } });
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.ready === true || window.failed === true, null, { timeout: 60000 }).catch(() => {});
  const t0 = Date.now();
  await page.evaluate((l) => window.shot(JSON.parse(l)), json || '[{"who":"churchill"}]').catch((e) => logs.push('eval: ' + e.message));
  console.log('render ms', Date.now() - t0);
  await page.locator('#out').screenshot({ path: out });
  if (logs.length) console.log(logs.slice(0, 20).join('\n'));
  await browser.close();
})();
