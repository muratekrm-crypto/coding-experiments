// node tools/demo.mjs audio --do demo/audio.steps.mjs
// Presses every button of the page once, then renders the typical minute into shots/audio-minute.wav and prints its loudness and a spectrogram.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const out = path.resolve(import.meta.dirname, '../shots'), ff = (...a) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...a], { encoding: 'utf8' });

export default async (page, shot) => {
  await page.mouse.click(5, 5); await page.evaluate(() => window.audio.load());
  const buttons = await page.$$eval('button', all => { const b = all.filter(x => !/render/.test(x.textContent)); for (const x of b) x.click(); return b.length; }); console.log(`${buttons} buttons pressed`); await shot('audio.png', { fullPage: true });
  const t = Date.now(), { pcm, rate, captions } = await page.evaluate(() => window.minute()); console.log(`rendered in ${((Date.now() - t) / 1000).toFixed(1)} s`);
  fs.mkdirSync(out, { recursive: true }); const raw = path.join(out, 'audio-minute.raw'), wav = path.join(out, 'audio-minute.wav'), png = path.join(out, 'audio-minute.png'); fs.writeFileSync(raw, Buffer.from(pcm, 'base64')); ff('-f', 's16le', '-ar', String(rate), '-ac', '2', '-i', raw, wav); fs.rmSync(raw);
  const log = ff('-i', wav, '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-').stderr; console.log(log.slice(log.lastIndexOf('Summary:')).trim()); ff('-i', wav, '-lavfi', 'showspectrumpic=s=1800x700:legend=1:mode=combined:scale=log:drange=90:stop=12000', png);
  console.log('sound:', wav); console.log('spectrogram:', png); console.log('captions:\n  ' + captions.join('\n  '));
};
