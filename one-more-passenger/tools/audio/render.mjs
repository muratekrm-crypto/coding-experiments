// Renders sounds offline, through the game's own engine, to WAV + picture + numbers. See tools/README.md for the other tools.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { launch, ROOT, STRICT_CSP } from '../shot.mjs';

const HELP = `node tools/audio/render.mjs [sound ...] [param=value ...] [options]
  pop streak=3 grade=good    one or more sounds, with parameters; holds and states are swept through their range
  --all                      every sound of the catalogue
  --takes [name ...]         the raw takes, before engine and mixer (first 4 of each; name:7 for one)
  --pieces [name ...]        the band's own takes, raw
  --scenario shift           a scripted scene: shift, worst, hammer; for the band: evening, band, form, tempo ...
  --solo lute,reed           only these players of the band (lute reed bass pad drum jingle hands voices)
  --list                     the catalogue as JSON
  --sheet name               also one image with all of them
  --cols 4  --tile 440x270   its layout
  --out dir                  default shots/audio
  --muffle                   sounds as heard from inside the bus
  --depth 1                  Act III: with the ear at 0, 1 or 2; default: where the sound is
  --wide                     a wider picture
  --seconds 2  --seed 1  --quiet (numbers only, no files)
Prints: peak dBFS, loudest 100 ms and gated whole in LUFS, length, ms from call to first sample above -60 dBFS,
samples at full scale, DC, jump at the edges, energy above 5 kHz. Fails on NaN, silence, clipping, DC or a click.`;

/** Opens the render page: { render(job, opts), sheet(cols, w, h), page, close() }. */
export async function openAudio({ browser: shared } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'omp-audio-'));
  const r = await esbuild.build({
    absWorkingDir: ROOT, entryPoints: [join(ROOT, 'tools/audio/page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8', logLevel: 'warning',
  });
  const js = r.outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1');
  writeFileSync(join(dir, 'p.html'), `<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${STRICT_CSP}"><script>\n${js}</script>`);
  const browser = shared ?? (await launch());
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  await page.goto(pathToFileURL(join(dir, 'p.html')).href);
  const call = async (fn, ...args) => {
    const out = await page.evaluate(([f, a]) => window.__audio[f](...a), [fn, args]);
    if (errors.length) throw new Error(errors.join('\n'));
    return out;
  };
  return {
    page, call, render: (job, o) => call('render', job, o), sheet: (...a) => call('sheet', ...a),
    close: async () => {
      await page.close();
      if (!shared) await browser.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** What is wrong with a render, as text; empty if nothing is. */
export function problems({ report: r }) {
  const p = [];
  if (r.bad) p.push(`${r.bad} samples are not numbers`);
  if (!(r.duration > 0)) p.push('silent');
  if (r.clipped) p.push(`${r.clipped} samples clipped`);
  if (Math.abs(r.dc) > 0.004) p.push(`DC ${r.dc.toFixed(4)}`);
  if (r.click > 0.12) p.push(`click at an edge (${r.click.toFixed(2)})`);
  return p;
}

const pad = (x, n) => String(x).padStart(n);
export const HEAD = `${'sound'.padEnd(34)}   peak  loudest  whole    s     first  clip      dc  edge    hf`;
export const row = (name, { report: r }) =>
  `${name.slice(0, 34).padEnd(34)} ${pad(r.peak.toFixed(1), 6)} ${pad(r.loud.toFixed(1), 8)} ${pad(r.lufs.toFixed(1), 6)} ${pad(r.duration.toFixed(2), 5)} ` +
  `${pad(r.first.toFixed(1), 6)} ms ${pad(r.clipped, 4)} ${pad(r.dc.toFixed(4), 7)} ${pad(r.click.toFixed(2), 5)} ${pad((r.harsh * 100).toFixed(1), 5)}%`;

const value = (v) => (v === 'true' ? true : v === 'false' ? false : v !== '' && !Number.isNaN(Number(v)) ? Number(v) : v);

async function cli(argv) {
  const o = { cols: '4', tile: '440x270', out: 'shots/audio', seed: '1' };
  const names = [];
  const params = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (['--all', '--takes', '--pieces', '--wide', '--list', '--quiet', '--help', '--muffle'].includes(a)) o[a.slice(2)] = true;
    else if (['--scenario', '--solo', '--name', '--sheet', '--cols', '--tile', '--out', '--seconds', '--seed', '--depth'].includes(a)) o[a.slice(2)] = argv[++i];
    else if (a.startsWith('--')) throw new Error(`Unknown option ${a}\n\n${HELP}`);
    else if (a.includes('=')) params[a.slice(0, a.indexOf('='))] = value(a.slice(a.indexOf('=') + 1));
    else names.push(a);
  }
  if (o.help || (!names.length && !o.all && !o.takes && !o.pieces && !o.scenario && !o.list)) return console.log(HELP);
  const audio = await openAudio();
  try {
    if (o.list) return console.log(JSON.stringify(await audio.call('sounds'), null, 1));
    const jobs = [];
    if (o.scenario) jobs.push([o.name ?? (o.solo ? `${o.scenario}-${o.solo.replaceAll(',', '-')}` : o.scenario), { scenario: o.scenario, ...(o.solo && { solo: o.solo.split(',') }) }]);
    else if (o.takes || o.pieces) {
      const key = o.pieces ? 'piece' : 'take';
      for (const { name, n } of await audio.call(o.pieces ? 'pieces' : 'takes')) {
        const want = names.filter((x) => x.split(':')[0] === name);
        if (names.length && !want.length) continue;
        const one = want.find((x) => x.includes(':'));
        if (one) jobs.push([one.replace(':', '-'), { [key]: name, i: Number(one.split(':')[1]) }]);
        else for (let i = 0; i < Math.min(n, 4); i++) jobs.push([`${name}-${i}`, { [key]: name, i }]);
      }
    } else for (const id of o.all ? (await audio.call('sounds')).map((s) => s.id) : names) jobs.push([id, { sound: id, params, seconds: o.seconds && Number(o.seconds), muffle: Boolean(o.muffle), ...(o.depth && { depth: Number(o.depth) }) }]);
    if (!jobs.length) throw new Error('Nothing of that name; see --list');
    const dir = resolve(ROOT, o.out);
    mkdirSync(dir, { recursive: true });
    console.log(HEAD);
    for (const [name, job] of jobs) {
      const d = await audio.render(job, { seed: Number(o.seed), full: !o.quiet, keep: Boolean(o.sheet), wide: Boolean(o.wide) });
      const p = problems(d);
      if (p.length) process.exitCode = 1;
      console.log(row(name, d) + (p.length ? `   FAIL ${p.join(', ')}` : ''));
      if (job.scenario) console.log(`  most at once: ${d.load.voices} voices, ${d.load.nodes} nodes (${d.load.halves.join(' and ')} in each half); at the end ${d.load.left}, of an idle engine ${d.load.idle}; ${d.load.cost.toFixed(0)} ms of work per second of sound`);
      if (!o.quiet) {
        writeFileSync(join(dir, `${name}.wav`), Buffer.from(d.wav, 'base64'));
        writeFileSync(join(dir, `${name}.png`), Buffer.from(d.picture.slice(d.picture.indexOf(',') + 1), 'base64'));
      }
    }
    if (o.sheet) {
      const [w, h] = o.tile.split('x').map(Number);
      const s = await audio.sheet(Number(o.cols), w, h);
      const path = join(dir, `${o.sheet}.png`);
      writeFileSync(path, Buffer.from(s.slice(s.indexOf(',') + 1), 'base64'));
      console.log(path);
    }
  } finally {
    await audio.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  cli(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
