/**
 * Lets you see and measure a sound without a browser:
 *
 *   node tools/audio/render.ts                      lists the scenes
 *   node tools/audio/render.ts idle blip            sound, picture and numbers of these
 *   node tools/audio/render.ts --all                every scene
 *   node tools/audio/render.ts my-script.json       your own performance, see `Script`
 *   node tools/audio/render.ts some.wav             picture and numbers of any 16 bit file
 *   node tools/audio/render.ts --cost               what the voices cost
 *
 *   --compare        also compare.png: the spectra of everything named, on top of each other
 *   --stems          also every output of every voice alone
 *   --ear behind     listen from: bonnet, behind, seat
 *   --part 2:0.5     picture of half a second from second 2 on
 *   --out <folder>   default: shots/audio
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { VOICES } from '../../src/audio/worklet/voices.ts';
import type { VoiceKind } from '../../src/audio/worklet/voices.ts';
import { beat, limp, loudness, numbers, thirds } from './analyse.ts';
import { gait, mono } from './gait.ts';
import { EARS, mixdown } from './mix.ts';
import type { EarId } from './mix.ts';
import { cost, perform } from './perform.ts';
import { PENS, curves, spectrogram } from './picture.ts';
import type { Curve } from './picture.ts';
import { SCENES } from './scenes.ts';
import type { Scene } from './scenes.ts';
import { readWav, writeWav } from './wav.ts';

const RATE = 48000;

/**
 * A performance as JSON. Numbers glide from key to key, everything else jumps:
 *
 *   { "voice": "engine", "seconds": 6, "keys": [[0, { "rpm": 800 }], [4, { "rpm": 3000, "load": 0.6 }]] }
 */
interface Script {
  voice: VoiceKind;
  seconds: number;
  keys: [time: number, params: Record<string, unknown>][];
}

function fromScript(name: string, { voice, seconds, keys }: Script): Scene {
  if (!(voice in VOICES)) throw new Error(`${name}: there is no voice "${voice}", only ${Object.keys(VOICES).join(', ')}`);
  const sorted = [...keys].sort((a, b) => a[0] - b[0]);
  const names = new Set(sorted.flatMap(([, params]) => Object.keys(params)));
  const at = (key: string, t: number): unknown => {
    const uses = sorted.filter(([, params]) => key in params);
    const after = uses.find(([time]) => time > t);
    const before = uses.findLast(([time]) => time <= t);
    const a = before?.[1][key];
    const b = after?.[1][key];
    if (before && after && typeof a === 'number' && typeof b === 'number') {
      return a + ((b - a) * (t - before[0])) / (after[0] - before[0]);
    }
    return before ? a : b;
  };
  return {
    name,
    about: `${voice}, from a script`,
    seconds,
    start: () => (t) => ({ [voice]: Object.fromEntries([...names].map((key) => [key, at(key, t)])) }),
  };
}

function report(name: string, channels: readonly Float32Array[], rate = RATE): string {
  // The louder side decides about the peak.
  const n = channels.map((channel) => numbers(channel, rate)).reduce((a, b) => (b.peak > a.peak ? b : a));
  const cells = [
    name.padEnd(24),
    `${loudness(channels, rate).toFixed(1).padStart(6)} LUFS`,
    `peak ${n.peak.toFixed(1).padStart(6)} dB`,
    `crest ${n.crest.toFixed(1).padStart(4)}`,
    `centre ${n.centre.toFixed(0).padStart(5)} Hz`,
    `dc ${n.dc.toFixed(4)}`,
    `silent ${(n.silent * 100).toFixed(0).padStart(3)} %`,
    `clicks ${n.clicks}`,
  ];
  return cells.join('  ');
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    all: { type: 'boolean', default: false },
    compare: { type: 'boolean', default: false },
    cost: { type: 'boolean', default: false },
    stems: { type: 'boolean', default: false },
    ear: { type: 'string' },
    part: { type: 'string' },
    out: { type: 'string', default: 'shots/audio' },
  },
});

if (values.ear !== undefined && !(values.ear in EARS)) throw new Error(`--ear is one of ${Object.keys(EARS).join(', ')}`);

const files = positionals.filter((word) => word.endsWith('.wav'));
const scenes = values.all ? SCENES : positionals.filter((word) => !files.includes(word)).map((word) => {
  if (word.endsWith('.json')) return fromScript(basename(word, '.json'), JSON.parse(readFileSync(word, 'utf8')) as Script);
  const scene = SCENES.find(({ name }) => name === word);
  if (!scene) throw new Error(`There is no scene "${word}". Without arguments you get the list.`);
  return scene;
});

if (values.cost) {
  const engine = Math.max(...[800, 3000, 5500].map((rpm) => cost('engine', { rpm, load: rpm / 6000 }, RATE)));
  const squeal = cost('squeal', { rpm: 1500, slip: 0.8, load: 0.6 }, RATE);
  console.log(`engine ${engine.toFixed(1)} %, squeal ${squeal.toFixed(1)} %, together ${(engine + squeal).toFixed(1)} % of one core`);
} else if (scenes.length + files.length === 0) {
  for (const { name, about, seconds } of SCENES) console.log(`${name.padEnd(20)} ${String(seconds).padStart(3)} s  ${about}`);
}

if (scenes.length + files.length > 0) mkdirSync(values.out, { recursive: true });
const [from, length] = (values.part ?? '').split(':').map(Number);
const part = values.part === undefined ? {} : { from: from!, seconds: length ?? 1 };
const spectra: Curve[] = [];
const remember = (name: string, sound: Float32Array, rate: number): void => {
  spectra.push({ name, colour: PENS[spectra.length % PENS.length]!, points: thirds(sound, rate) });
};
for (const file of files) {
  const { rate, channels } = readWav(file);
  const name = basename(file, '.wav');
  spectrogram(join(values.out, `${name}.png`), channels[0]!, rate, name, part);
  console.log(report(name, channels, rate));
  remember(name, channels[0]!, rate);
}
for (const scene of scenes) {
  const stems = perform(scene, RATE);
  const ear = (values.ear as EarId | undefined) ?? scene.ear ?? 'bonnet';
  const both = mixdown(stems, RATE, { ear, limit: false });
  writeWav(join(values.out, `${scene.name}.wav`), { rate: RATE, channels: both });
  spectrogram(join(values.out, `${scene.name}.png`), both[0], RATE, `${scene.name} - ${ear}`, part);
  console.log(report(scene.name, both));
  remember(scene.name, both[0], RATE);
  if (scene.rpm !== undefined) {
    const found = beat(stems[0]!.sound, RATE, scene.rpm);
    console.log(`  firing ${found.firing.toFixed(1)} Hz, ${found.rpm.toFixed(0)} per minute, half orders ${limp(found).toFixed(1)} dB`);
    const { depths, hole } = gait(mono(both), RATE, scene.rpm);
    const cells = depths.map((d) => `${d.from}-${d.to} Hz ${d.firing.toFixed(2)} / ${d.limp.toFixed(2)}`);
    console.log(`  putter / limp: ${cells.join(', ')}, hole ${(hole * 100).toFixed(0)} %`);
  }
  if (!values.stems) continue;
  for (const { name, sound } of stems) {
    writeWav(join(values.out, `${scene.name}-${name}.wav`), { rate: RATE, channels: [sound] });
    spectrogram(join(values.out, `${scene.name}-${name}.png`), sound, RATE, `${scene.name} - ${name}`, part);
    console.log(report(`  ${name}`, [sound]));
  }
}
if (values.compare) curves(join(values.out, 'compare.png'), 'thirds of an octave, dB', spectra);
