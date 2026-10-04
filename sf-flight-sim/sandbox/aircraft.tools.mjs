// Aircraft agent dev helper: evaluates an expression returning a data: URL in the aircraft sandbox
// and saves it as a PNG (e.g. to inspect generated atlases / cockpit shell cut-outs).
//   node sandbox/aircraft.tools.mjs "<sandbox url>" out.png "<expression returning a dataURL>"
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const [url, out, expr] = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__ready, null, { timeout: 200000 });
  const data = await page.evaluate(expr);
  writeFileSync(out, Buffer.from(String(data).split(',')[1], 'base64'));
  console.log('saved', out);
} finally {
  await browser.close();
}
