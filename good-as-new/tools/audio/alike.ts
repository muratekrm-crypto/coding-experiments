/**
 * Whoever hears the mouth first: would they know the car afterwards?
 *
 *   node tools/audio/alike.ts [zeyno fikret ...]     the table, for all twenty or for some
 *
 * Every noise is beaten at the same rate by car and mouth, so that rhythm gives nothing away and only
 * the character counts. Six things are measured. No mouth is as bright as a belt or as dull as an
 * exhaust, so what counts is where a noise lies among the twelve cars, and where it lies among the
 * twelve things one mouth can do. The distance between the two is a root mean square over the six.
 */
import { pathToFileURL } from 'node:url';
import type { AirNote } from '../../src/audio/dsp/noise.ts';
import { Noise as Voice } from '../../src/audio/dsp/noise.ts';
import { KINDS, perform } from '../../src/audio/dsp/mouth-noises.ts';
import type { Kind, Noise } from '../../src/audio/dsp/mouth-noises.ts';
import { pieceAt } from '../../src/audio/machine.ts';
import { Engine } from '../../src/audio/dsp/engine.ts';
import { voices } from '../../src/content/voices.ts';
import type { VoiceId } from '../../src/content/voices.ts';
import type { NodeId } from '../../src/sim/index.ts';
import { fft } from './analyse.ts';
import { Original } from './cars.ts';
import { RATE, sound } from './crowd.ts';

const MEASURES = ['bright', 'wide', 'length', 'sharp', 'flutter', 'tones'] as const;
export type Character = Record<(typeof MEASURES)[number], number>;
type Set12 = Record<Kind, Character>;

/** Who takes which for which, as in `TAKEN_FOR` of `src/sim/people/tell.ts`: near and far. */
const TAKEN_FOR: Readonly<Record<Kind, readonly Kind[]>> = {
  tick: ['knock', 'rattle'], knock: ['clunk', 'pop'], squeal: ['whine', 'scrape'], growl: ['hum', 'rattle'],
  hiss: ['whine', 'hum'], hum: ['growl', 'whine'], whine: ['squeal', 'hiss'], clunk: ['knock', 'rattle'],
  rattle: ['tick', 'clunk'], scrape: ['growl', 'squeal'], pop: ['knock', 'clunk'], miss: ['knock', 'rattle'],
};
export const neighbours = (a: Kind, b: Kind): boolean => TAKEN_FOR[a].includes(b) || TAKEN_FOR[b].includes(a);

/** What the simulation gives each of them. Beats four times a second, unless it flutters or sings. */
const BEAT = 4;
const CARS: Readonly<Record<Exclude<Kind, 'miss'>, readonly [at: NodeId, bright: number, rough: number, loud: number, hz: number]>> = {
  tick: ['rocker', 0.8, 0.1, 0.6, BEAT], knock: ['sump', 0.2, 0.3, 0.56, BEAT], squeal: ['belt', 0.8, 0.33, 0.58, BEAT],
  growl: ['alternator', 0.29, 0.61, 0.5, 95], hiss: ['hoses', 0.75, 0.71, 0.5, 0], hum: ['hub_fl', 0.2, 0.6, 0.5, 20],
  whine: ['belt', 0.7, 0.05, 0.5, 113], clunk: ['gearbox', 0.3, 0.4, 0.7, BEAT], rattle: ['pipe', 0.65, 0.7, 0.6, 16],
  scrape: ['radiator', 0.6, 0.5, 0.5, BEAT], pop: ['tail', 0.4, 0.6, 0.75, BEAT],
};
const GAPS = 6.9;
const LONG: readonly Kind[] = ['hiss', 'growl', 'whine'];

function carSound(kind: Kind, seconds = 3): Float32Array {
  const lead = RATE;
  const length = seconds * RATE + lead;
  const frame = RATE / 60;
  if (kind === 'miss') {
    const engine = new Engine(RATE);
    const car = new Original(kind);
    const out = engine.outputs.map(() => new Float32Array(length));
    for (let i = 0; i < length; i += frame) {
      engine.set(car.next(1 / 60).engine!);
      engine.render(out.map((x) => x.subarray(i, i + frame)), frame);
    }
    return Float32Array.from({ length: length - lead }, (_, i) => out.reduce((sum, x) => sum + x[lead + i]!, 0));
  }
  const voice = new Voice(RATE);
  const out = voice.outputs.map(() => new Float32Array(length));
  const [at, bright, rough, loud, hz] = CARS[kind];
  const note: AirNote = { id: 1, kind, piece: pieceAt(at), at: NaN, hz, beats: [{ late: 0, loud }], bright, rough, strike: 0, share: 1 };
  const rpm = 850;
  for (let i = 0; i < length; i += frame) {
    if (kind === 'squeal') note.belt = { rpm, crank: ((rpm / 60) * (i / RATE)) % 2, load: 0.4, wet: 0 };
    voice.set({ notes: [note] });
    voice.render(out.map((x) => x.subarray(i, i + frame)), frame);
  }
  return out[0]!.slice(lead);
}

function mouthSound(kind: Kind, who: VoiceId, seconds: number): Float32Array {
  const [rhythm, rate, loud]: [Noise['rhythm'], number, number] = kind === 'miss' ? ['gap', GAPS, 0.8]
    : [kind === 'hiss' || kind === 'whine' ? 'steady' : kind === 'growl' ? 'drifts' : 'even', CARS[kind][4], CARS[kind][3]];
  const { score, beats } = perform({ kind, rhythm, rate, loud, sure: 0.9 }, voices[who], 1, { seconds });
  const last = beats.at(-1)!;
  // From the first beat to the last, so that breathing in and out isn't taken for the noise.
  const end = last.at + (LONG.includes(kind) ? last.seconds - 0.1 : 0);
  return sound(voices[who], score).slice(Math.round((beats[0]!.at - 0.02) * RATE), Math.round(end * RATE));
}

/** Power as the ear weighs it, at one frequency. */
function weight(hz: number): number {
  const q = hz * hz;
  const a = (12194 ** 2 * q * q) / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2));
  return a * a;
}

const share = (sorted: readonly number[], part: number): number => sorted[Math.floor(part * sorted.length)]!;
const rising = (list: readonly number[]): number[] => [...list].sort((a, b) => a - b);

function smooth(list: readonly number[], reach: number): number[] {
  let sum = 0;
  const out: number[] = [];
  for (let i = -reach; i < list.length; i++) {
    sum += (list[i + reach] ?? 0) - (list[i - reach - 1] ?? 0);
    if (i >= 0) out.push(sum / (2 * reach + 1));
  }
  return out;
}

/** How bright and how wide, in octaves around 1 kHz, and how much of the time there is anything. */
function colour(x: Float32Array): Pick<Character, 'bright' | 'wide' | 'length'> {
  const n = 1024;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const sum = new Float64Array(n / 2);
  const loud: number[] = [];
  for (let at = 0; at + n <= x.length; at += 240) {
    im.fill(0);
    for (let i = 0; i < n; i++) re[i] = x[at + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    fft(re, im);
    let all = 0;
    for (let i = 1; i < n / 2; i++) {
      const power = (re[i]! ** 2 + im[i]! ** 2) * weight((i * RATE) / n);
      sum[i]! += power;
      all += power;
    }
    loud.push(all);
  }
  const octave = (i: number): number => Math.log2((i * RATE) / n / 1000);
  const total = sum.reduce((a, b) => a + b, 0);
  const bright = sum.reduce((all, power, i) => (i === 0 ? 0 : all + (octave(i) * power) / total), 0);
  const wide = Math.sqrt(sum.reduce((all, power, i) => (i === 0 ? 0 : all + ((octave(i) - bright) ** 2 * power) / total), 0));
  const top = share(rising(loud), 0.97);
  return { bright, wide, length: Math.log2(loud.filter((power) => power > top / 10).length / loud.length) };
}

/** How hard each blow begins, and how unevenly the noise goes on while it is there. */
function grain(x: Float32Array): Pick<Character, 'sharp' | 'flutter'> {
  const ms = RATE / 1000;
  const soft = 1 - Math.exp((-2 * Math.PI * 300) / RATE);
  const level: number[] = [];
  let low = 0;
  for (let at = 0; at + ms <= x.length; at += ms) {
    let power = 0;
    for (let i = at; i < at + ms; i++) {
      low += soft * (x[i]! - low);
      power += (x[i]! - low) ** 2;
    }
    level.push(Math.sqrt(power / ms));
  }
  const mean = Math.sqrt(level.reduce((sum, v) => sum + v * v, 0) / level.length);
  const quick = smooth(level, 3);
  const slow = smooth(level, 30);
  const floor = 0.3 * share(rising(slow), 0.97);
  let uneven = 0;
  let there = 1;
  for (let i = 0; i < level.length;) {
    let end = i;
    while (end < level.length && slow[end]! > floor) end++;
    // What is over sooner than this doesn't flutter. It is a beat.
    if (end - i > 140) for (let k = i + 35; k < end - 35; k++) uneven += (quick[k]! / slow[k]! - 1) ** 2;
    there += end - i;
    i = Math.max(end, i + 1);
  }
  return { sharp: 20 * Math.log10(share(rising(level), 0.995) / mean), flutter: Math.sqrt(uneven / there) };
}

/** How well each moment repeats the one a period before it: 1 is a pure note, also while it slides. */
function tones(x: Float32Array): number {
  const longest = 200;
  const y = Float64Array.from({ length: Math.floor(x.length / 3) }, (_, i) => x[3 * i]! + x[3 * i + 1]! + x[3 * i + 2]!);
  let sum = 0;
  let all = 0;
  for (let at = 0; at + 2 * longest + 10 < y.length; at += 160) {
    let power = 0;
    for (let i = at; i < at + 2 * longest; i++) power += y[i]! ** 2;
    if (power < 1e-9) continue;
    let best = 0;
    for (let lag = 6; lag <= longest; lag++) {
      const end = at + Math.max(80, lag);
      let ab = 0;
      let aa = 0;
      let bb = 0;
      for (let i = at; i < end; i++) {
        const a = y[i]!;
        const b = y[i + lag]!;
        ab += a * b;
        aa += a * a;
        bb += b * b;
      }
      best = Math.max(best, ab / Math.sqrt(aa * bb + 1e-18));
    }
    sum += power * best;
    all += power;
  }
  return sum / all;
}

export const character = (x: Float32Array): Character => ({ ...colour(x), ...grain(x), tones: tones(x) });

const twelve = <T>(make: (kind: Kind) => T): Record<Kind, T> => Object.fromEntries(KINDS.map((kind) => [kind, make(kind)])) as Record<Kind, T>;

/** Where each of the twelve lies among the twelve. */
function places(set: Set12): Record<Kind, number[]> {
  const out = twelve((): number[] => []);
  for (const measure of MEASURES) {
    const all = KINDS.map((kind) => set[kind][measure]);
    const mean = all.reduce((a, b) => a + b, 0) / all.length;
    const spread = Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / all.length);
    for (const kind of KINDS) out[kind].push((set[kind][measure] - mean) / spread);
  }
  return out;
}

export interface Alike {
  /** How far each mouth (first) is from each car (second). */
  far: Record<Kind, Record<Kind, number>>;
  /** The car each mouth is nearest to. */
  nearest: Record<Kind, Kind>;
}

function compare(mouths: Set12, cars: Set12): Alike {
  const [a, b] = [places(mouths), places(cars)];
  const far = twelve((mouth) => twelve((car) => Math.sqrt(a[mouth].reduce((sum, v, i) => sum + (v - b[car][i]!) ** 2, 0) / MEASURES.length)));
  return { far, nearest: twelve((mouth) => KINDS.reduce((best, car) => (far[mouth][car] < far[mouth][best] ? car : best))) };
}

/** All of them together, and each alone. */
export function alike(people: readonly VoiceId[], seconds = 2.4): { all: Alike; each: Alike[]; cars: Set12; mouths: Set12 } {
  const cars = twelve((kind) => character(carSound(kind)));
  const each = people.map((who) => twelve((kind) => character(mouthSound(kind, who, seconds))));
  const mouths = twelve((kind) => Object.fromEntries(MEASURES.map((measure) =>
    [measure, each.reduce((sum, set) => sum + set[kind][measure], 0) / each.length])) as Character);
  return { all: compare(mouths, cars), each: each.map((set) => compare(set, cars)), cars, mouths };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const asked = process.argv.slice(2) as VoiceId[];
  const people = asked.length > 0 ? asked : (Object.keys(voices) as VoiceId[]);
  const { all, each, cars, mouths } = alike(people);
  for (const [name, set] of [['car', cars], ['mouth', mouths]] as const) {
    console.log(name.padEnd(8) + MEASURES.map((measure) => measure.padStart(9)).join(''));
    for (const kind of KINDS) console.log(kind.padEnd(8) + MEASURES.map((measure) => set[kind][measure].toFixed(2).padStart(9)).join(''));
    console.log();
  }
  console.log('mouth, car' + KINDS.map((kind) => kind.padStart(7)).join(''));
  for (const kind of KINDS) {
    const best = all.nearest[kind];
    console.log(kind.padEnd(10) + KINDS.map((car) => (all.far[kind][car].toFixed(2) + (car === best ? '<' : ' ')).padStart(7)).join('')
      + (best === kind ? '' : `  taken for ${best}${neighbours(kind, best) ? ', its neighbour' : ''}`));
  }
  let own = 0;
  let near = 0;
  console.log();
  people.forEach((who, i) => {
    const wrong = KINDS.filter((kind) => each[i]!.nearest[kind] !== kind);
    own += KINDS.length - wrong.length;
    near += wrong.filter((kind) => neighbours(kind, each[i]!.nearest[kind])).length;
    console.log(`${who.padEnd(8)} ${KINDS.length - wrong.length} of ${KINDS.length}  ${wrong.map((kind) => `${kind}: ${each[i]!.nearest[kind]}`).join(', ')}`);
  });
  const count = people.length * KINDS.length;
  console.log(`\n${own} of ${count} nearest to their own car, ${near} more to a neighbour of it`);
}
