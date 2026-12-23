/**
 * Takes the picture that is there while the shop loads: the first moment of the title, without its words, so that the
 * real one takes its place unnoticed. Again whenever the light, the street or the people have changed.
 *
 *   node tools/start-picture.mjs
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame } from './lib/browser.mjs';
import { ROOT } from './lib/paths.mjs';

const game = await openGame({ query: { test: 1, keep: 1, title: 1 }, width: 1600, height: 900 });
const { page, problems, close } = game;
try {
  await page.evaluate(() => window.__sc.advance(0.1, { fps: 10 }));
  await page.addStyleTag({ content: '.ui { visibility: hidden }' });
  const browser = await page.context().newCDPSession(page);
  const { data } = await browser.send('Page.captureScreenshot', { format: 'webp', quality: 72 });
  const file = join(ROOT, 'src/ui/screens/start.webp');
  const bytes = Buffer.from(data, 'base64');
  writeFileSync(file, bytes);
  console.log(`${file}: ${Math.round(bytes.length / 1024)} KB`);
} finally {
  await close();
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
