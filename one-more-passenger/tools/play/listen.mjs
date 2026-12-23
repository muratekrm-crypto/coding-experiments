// What the game sounds like while somebody plays it: the page gets a sound card that writes into memory, in step with the game clock.
// Writes shots/t17/play/listen-<mix>.wav and a picture, and prints the loudness of every part of a trip.
//   BOT=average  BEST=34  SECONDS=40  SEED=3  MIX="all music shots"  KNOBS=1,1 (music and effects, as in the menu; default 0.8,0.9)
// A mix is 'all', or what to hear, joined by '+': music, shots (all that does not last), crowd, motor, kettle, tremble, squeeze, pop …
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as esbuild from 'esbuild';
import { ROOT } from '../shot.mjs';
import { bring } from './bots.mjs';
import { expect, ready, reload } from './lib.mjs';

const RATE = 48000;
const FRAME = 1 / 60;

/** The ears of tools/audio, for this page. */
async function ears(h) {
  const { outputFiles } = await esbuild.build({
    stdin: { contents: "import { measure } from './analysis.ts'; import { draw } from './picture.ts'; window.__ears = { measure, draw };", resolveDir: join(ROOT, 'tools/audio'), loader: 'ts' },
    bundle: true, write: false, format: 'iife', target: 'es2022', logLevel: 'warning',
  });
  await h.eval(`${outputFiles[0].text};0`);
}

export default async (page, h) => {
  const { BOT = 'average', BEST = '34', SECONDS = '40', SEED = '3', MIX = 'all music shots', KNOBS = '' } = process.env;
  const seconds = Number(SECONDS);
  await page.addInitScript(([rate, length, knobs]) => {
    const [music, effects] = knobs.split(',').map(Number);
    if (knobs) localStorage.setItem('omp.settings', JSON.stringify({ music, effects }));
    // The game believes that this is an ordinary sound card, and that it is running.
    window.AudioContext = function AudioContext() {
      const ctx = new OfflineAudioContext(2, rate * length, rate);
      window.__card = { suspend: ctx.suspend.bind(ctx), resume: ctx.resume.bind(ctx), start: ctx.startRendering.bind(ctx) };
      Object.defineProperty(ctx, 'state', { get: () => 'running' });
      ctx.resume = ctx.suspend = ctx.close = () => Promise.resolve();
      return ctx;
    };
  }, [RATE, seconds, KNOBS]);
  for (const mix of MIX.split(' ')) {
    await reload(page, h);
    await ears(h);
    await h.do('reach', Number(BEST), Number(SEED));
    // All sounds are made little by little; here nobody listens until they are done.
    await h.step(12000);
    await ready(h, 15000);
    await h.mouse.click(1880, 420);
    if (mix !== 'all') await h.do('hear', mix.split('+'));
    await bring(h, BOT, Number(SEED));
    const out = await h.eval(async ([frames, dt, rate, mix]) => {
      const { __card: card, __omp: omp, __ears: ears } = window;
      const track = [];
      const heard = [];
      let count = omp.state().sound.count;
      for (let i = 1; i < frames; i++) {
        card.suspend(i * dt).then(() => {
          omp.step(dt * 1000, dt * 1000, false);
          const { game: g, sound } = omp.state();
          track.push([g.scream !== null ? 'scream' : g.phase, g.strain]);
          if (sound.count !== count) heard.push([+(i * dt).toFixed(2), sound.last, sound.count - count]);
          count = sound.count;
          card.resume();
        });
      }
      const buffer = await card.start();
      const ch = [buffer.getChannelData(0), buffer.getChannelData(1)];
      const cut = (a, b) => ears.measure(ch.map((c) => c.slice(a, b)), rate);
      const whole = ears.measure(ch, rate);
      // Stretches of one phase, one after another.
      const parts = [];
      for (let i = 0, from = 0; i <= track.length; i++) {
        if (i < track.length && track[i][0] === track[from][0]) continue;
        const r = cut(Math.round(from * dt * rate), Math.round(i * dt * rate));
        parts.push({ phase: track[from][0], from: from * dt, to: i * dt, lufs: r.lufs, loud: r.loud, peak: r.peak, strain: Math.max(...track.slice(from, i).map((t) => t[1])) });
        from = i;
      }
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [1900, 620];
      ears.draw(canvas.getContext('2d'), 0, 0, 1900, 620, ch, rate, `What one hears: ${mix}`, `peak ${whole.peak.toFixed(1)} dBFS, whole ${whole.lufs.toFixed(1)} LUFS, loudest 100 ms ${whole.loud.toFixed(1)}`, parts.map((p) => p.from));
      // WAV, 16 bit.
      const n = ch[0].length;
      const bytes = new DataView(new ArrayBuffer(44 + n * 4));
      const word = (at, s) => [...s].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
      word(0, 'RIFF'); word(8, 'WAVEfmt '); word(36, 'data');
      for (const [at, v] of [[4, 36 + n * 4], [16, 16], [24, rate], [28, rate * 4], [40, n * 4]]) bytes.setUint32(at, v, true);
      for (const [at, v] of [[20, 1], [22, 2], [32, 4], [34, 16]]) bytes.setUint16(at, v, true);
      for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) bytes.setInt16(44 + (i * 2 + c) * 2, Math.max(-1, Math.min(1, ch[c][i])) * 32767, true);
      let text = '';
      const raw = new Uint8Array(bytes.buffer);
      for (let i = 0; i < raw.length; i += 32768) text += String.fromCharCode(...raw.subarray(i, i + 32768));
      return { whole, parts, heard, wav: btoa(text), picture: canvas.toDataURL('image/jpeg', 0.9) };
    }, [Math.floor(seconds / FRAME), FRAME, RATE, mix]);
    const { whole, parts, heard } = out;
    writeFileSync(join(ROOT, `shots/t17/play/listen-${mix}.wav`), Buffer.from(out.wav, 'base64'));
    writeFileSync(join(ROOT, `shots/t17/play/listen-${mix}.jpg`), Buffer.from(out.picture.split(',')[1], 'base64'));
    console.log(`${mix}: peak ${whole.peak.toFixed(1)} dBFS, ${whole.lufs.toFixed(1)} LUFS, loudest 100 ms ${whole.loud.toFixed(1)}, above 5 kHz ${(whole.harsh * 100).toFixed(0)} %, ${heard.length} moments with a sound`);
    for (const p of parts) console.log(`   ${p.from.toFixed(1).padStart(5)}-${p.to.toFixed(1).padEnd(5)} ${p.phase.padEnd(8)} ${p.lufs.toFixed(1).padStart(6)} LUFS  loudest ${p.loud.toFixed(1).padStart(6)}  peak ${p.peak.toFixed(1).padStart(5)}  strain ${p.strain.toFixed(2)}`);
    if (process.env.HEARD) console.log(heard.map((x) => x.join(' ')).join(' | '));
    expect(whole.clipped === 0 && whole.bad === 0, `nothing is clipped (${whole.clipped})`);
    expect(whole.lufs > -40, 'there is something to hear');
  }
};
