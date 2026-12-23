// Renders everything the game can sound, without a sound card: files to hear, numbers and pictures to judge by.
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import * as esbuild from 'esbuild';
import { root, safeInline } from './build.mjs';
import { openPage } from './lib/browser.mjs';

const usage = `node tools/specimen-audio.mjs out-folder [options]
  --only frost,boot   only what begins with one of these words
  --no-files          no wav files, only numbers and pictures
Writes index.html (press every sound yourself), table.txt, wav/, pictures/.`;

/** The page with all its code in it, so that it runs from disk. */
export async function specimenPage(/** @type {string} */ out, report = {}) {
  const bundle = await esbuild.build({
    absWorkingDir: root, entryPoints: ['tools/specimen-audio.ts'], bundle: true, write: false, format: 'iife', target: 'es2022',
  });
  const html = await readFile(join(root, 'tools/specimen-audio.html'), 'utf8');
  const js = safeInline(`window.report = ${JSON.stringify(report)};\n${bundle.outputFiles[0].text}`);
  const file = join(out, 'index.html');
  await mkdir(out, { recursive: true });
  await writeFile(file, html.replace('<script src="specimen-audio.ts"></script>', () => `<script>\n${js}\n</script>`));
  return file;
}

const pad = (/** @type {unknown} */ v, /** @type {number} */ n) => String(v).padStart(n);

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { only: { type: 'string' }, 'no-files': { type: 'boolean' } } });
  if (positionals.length !== 1) {
    console.error(usage);
    process.exit(2);
  }
  const started = performance.now();
  const out = resolve(positionals[0]);
  const words = values.only?.split(',');
  const wanted = (/** @type {string} */ id) => !words || words.some((w) => id.startsWith(w));
  await mkdir(join(out, 'wav'), { recursive: true });
  await mkdir(join(out, 'pictures'), { recursive: true });
  const { page, close, errors } = await openPage({ file: await specimenPage(out) });
  /** @type {Record<string, string>} */
  const report = {};
  /** @type {string[]} */
  const lines = [];
  // Said at once: whoever waits wants to see that something happens.
  const say = (/** @type {string[]} */ ...text) => {
    lines.push(...text);
    console.log(text.join('\n'));
  };
  say('sound                  take  length    peak    LUFS  wanted  centre  attack   late  click in  click out  made in');
  const faults = [];
  const save = (/** @type {string} */ path, /** @type {string} */ data) => writeFile(join(out, path), Buffer.from(data, 'base64'));
  try {
    const { ids, scenes, levels } = await page.evaluate('({ ids: specimen.ids, scenes: specimen.scenes, levels: specimen.levels })');
    for (const [k, id] of ids.filter(wanted).entries()) {
      const { reports, wavs, picture } = await page.evaluate(
        (/** @type {string[]} */ [i, next]) => /** @type {any} */ (window).specimen.make(i, next), [id, ids.filter(wanted)[k + 1]]);
      await save(`pictures/${id}.png`, picture);
      for (const [i, r] of reports.entries()) {
        if (!values['no-files']) await save(`wav/${id}-${i + 1}.wav`, wavs[i]);
        say([
          id.padEnd(23), pad(i + 1, 3), pad(r.length.toFixed(2), 7), pad(r.peak.toFixed(1), 7), pad(r.loudness.toFixed(1), 7), pad(levels[id] ?? '', 7),
          pad(r.centre.toFixed(0), 7), pad(r.attack.toFixed(1), 7), pad(r.late.toFixed(1), 6), pad(r.clickIn.toFixed(0), 9), pad(r.clickOut.toFixed(0), 10), pad(r.making.toFixed(0), 6) + ' ms',
        ].join(' '));
        const fault = (/** @type {string} */ what) => faults.push(`${id} take ${i + 1}: ${what}`);
        if (r.bad) fault('not a number');
        if (r.peak > -1) fault(`peak ${r.peak.toFixed(1)} dB`);
        if (r.peak < -60) fault('silent');
        if (Math.abs(r.late) > 5 && !id.startsWith('room') && !id.startsWith('pen')) fault(`starts ${r.late.toFixed(1)} ms late`);
        if (levels[id] !== undefined && Math.abs(r.loudness - levels[id]) > 2.5) fault(`${r.loudness.toFixed(1)} LUFS, not ${levels[id]}`);
      }
      const mean = (/** @type {string} */ k) => reports.reduce((/** @type {number} */ s, /** @type {any} */ r) => s + r[k], 0) / reports.length;
      report[id] = `${mean('length').toFixed(2)} s, ${mean('loudness').toFixed(0)} LUFS, peak ${mean('peak').toFixed(0)} dB, centre ${mean('centre').toFixed(0)} Hz, attack ${mean('attack').toFixed(0)} ms`;
    }
    for (const id of scenes.filter(wanted)) {
      const s = await page.evaluate((/** @type {string} */ i) => /** @type {any} */ (window).specimen.scene(i, i !== 'session'), id);
      await save(`pictures/${id}.png`, s.picture);
      await save(`wav/${id}.wav`, s.wav);
      // The meter everyone else uses, as a second opinion on ours.
      const { stderr } = await promisify(execFile)('ffmpeg', ['-hide_banner', '-nostats', '-i', join(out, `wav/${id}.wav`), '-af', 'ebur128=peak=sample', '-f', 'null', '-']);
      const total = stderr.slice(stderr.lastIndexOf('Summary:')).match(/I:\s+(-?[\d.]+) LUFS[^]*LRA:\s+([\d.]+)[^]*Peak:\s+(-?[\d.]+)/);
      report[id] = `${total?.[1]} LUFS overall, range ${total?.[2]} LU, highest peak ${s.report.peak.toFixed(1)} dB, loudest moment ${s.report.loudness.toFixed(1)} LUFS`;
      say('', `${id}: ${report[id]}; ffmpeg's peak ${total?.[3]} dB; made in ${s.making.toFixed(0)} ms`);
      if (s.report.peak > -1) faults.push(`${id}: peak ${s.report.peak.toFixed(1)} dB`);
      if (s.report.bad) faults.push(`${id}: not a number`);
      if (s.rows.length) say('      at  sound             LUFS   above the rest, in its best band');
      for (const r of s.rows) say(`${pad(r.at.toFixed(2), 8)}  ${r.name.padEnd(15)} ${pad(r.loudness.toFixed(1), 6)}   ${pad(r.clear.toFixed(0), 3)} dB at ${r.band.toFixed(0)} Hz`);
      say('  long-term spectrum, thirds of an octave:', ...s.spectrum.map((/** @type {any} */ b) => `${pad(b.hertz, 8)} Hz ${pad(b.level.toFixed(1), 7)} dB  ${'#'.repeat(Math.max(0, Math.round(b.level + 90)))}`));
    }
  } finally {
    await close();
  }
  say('', faults.length ? `FAULTS\n${faults.join('\n')}` : 'no faults', `${((performance.now() - started) / 1000).toFixed(0)} s`);
  await writeFile(join(out, 'table.txt'), `${lines.join('\n')}\n`);
  await specimenPage(out, report);
  if (errors.length) console.error(errors.join('\n'));
  if (errors.length || faults.length) process.exitCode = 1;
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) await main();
