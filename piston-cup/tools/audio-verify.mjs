// Audio verification runner: loads dev/audio.html in headless Chromium, runs the offline (OfflineAudioContext) test-suite through the
// real GameAudio graph, prints the numeric results, and writes the rendered clips (WAV) + spectrogram PNGs to an output directory.
//   node build.mjs src/dev/audio.js && node tools/audio-verify.mjs [--out DIR] [--only sweep,doppler] [--quiet]
import { chromium } from 'playwright-core';
import { startServer } from '../serve.mjs';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const DEFAULT_OUT = '/tmp/claude-0/-home-user-coding-experiments/e90cea41-3aa4-5bd4-ba6a-f1c50e0534f0/scratchpad';
const out = opt('out', fs.existsSync(DEFAULT_OUT) ? DEFAULT_OUT + '/audio-out' : path.resolve('audio-out'));
const only = opt('only', '');
fs.mkdirSync(out, { recursive: true });

const port = 8900 + Math.floor(Math.random() * 90);
const server = await startServer(port);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
});
let code = 1;
try {
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 900 } })).newPage();
  if (!args.includes('--quiet')) page.on('console', (m) => { const t = m.text(); if (!t.startsWith('PASS') && !t.startsWith('FAIL') && !t.startsWith('---')) console.log('[page]', t); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${port}/dev/audio.html`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready===true', null, { timeout: 30000 });
  const res = await page.evaluate((f) => window.__runAll(f), only);
  for (const r of res.results) console.log((r.pass ? 'PASS  ' : 'FAIL  ') + r.name + '\n        ' + r.detail);
  console.log('\nmetrics:', JSON.stringify(res.metrics, null, 1));
  const names = await page.evaluate(() => window.__clipNames());
  for (const n of names) {
    const b64 = await page.evaluate((n) => window.__wav(n), n);
    fs.writeFileSync(path.join(out, n + '.wav'), Buffer.from(b64, 'base64'));
  }
  const ids = await page.evaluate(() => window.__specIds());
  for (const id of ids) {
    const url = await page.evaluate((id) => window.__png(id), id);
    fs.writeFileSync(path.join(out, id + '.png'.replace(/\s+/g, '_')), Buffer.from(url.split(',')[1], 'base64'));
  }
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(res, null, 1));
  console.log(`\n${res.total - res.fails}/${res.total} checks passed. ${names.length} WAV clips + ${ids.length} spectrograms written to ${out}`);
  code = res.fails ? 1 : 0;
} finally {
  await browser.close();
  server.close();
}
process.exit(code);
