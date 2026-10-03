// Aircraft agent helper (dev only): dump a model's generated atlas canvas to PNG.
//   node sandbox/aircraft.tools.mjs atlas <url> <out.png> [canvas|orm]
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const [cmd, url, out, which = 'canvas'] = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__model, null, { timeout: 120000 });
  if (cmd === 'atlas') {
    const data = await page.evaluate((w) => {
      const c = window.__model.atlas[w];
      const o = document.createElement('canvas');
      o.width = c.width / 2;
      o.height = c.height / 2;
      o.getContext('2d').drawImage(c, 0, 0, o.width, o.height);
      return o.toDataURL('image/png');
    }, which);
    writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
    console.log('saved', out);
  }
} finally {
  await browser.close();
}
