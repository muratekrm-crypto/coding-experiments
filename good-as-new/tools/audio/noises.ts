/**
 * Lets you hear and measure what is wrong with a car:
 *
 *   node tools/audio/noises.ts kinds [tick knock ...]       each kind alone, over the engine and at the rod
 *   node tools/audio/noises.ts causes [tappet_loose ...]    broken cars, cold and warm: in the air and at three nodes
 *   node tools/audio/noises.ts levels [tappet_loose ...]    how loud at which node, against the simulation's `reach`
 *   node tools/audio/noises.ts apart                        what tells the look-alikes apart
 *   node tools/audio/noises.ts walk [tappet_loose ...]      the rod wanders over an engine, two seconds per place
 *   node tools/audio/noises.ts rhythm [tick knock ...]    milliseconds between the machine and the sound
 *   node tools/audio/noises.ts cost                         share of one core
 *
 * Sounds and pictures go to shots/noises.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Engine } from '../../src/audio/dsp/engine.ts';
import { NOISE_OUTPUTS, Noise } from '../../src/audio/dsp/noise.ts';
import type { Note } from '../../src/audio/dsp/noise.ts';
import { InAir, engineOf } from '../../src/audio/machine.ts';
import { InIron } from '../../src/audio/rod.ts';
import { Rod } from '../../src/audio/dsp/noise-rod.ts';
import { Limiter } from '../../src/audio/worklet/room.ts';
import { fork, signals } from '../../src/sim/index.ts';
import type { CarRun, NodeId, NoiseKind, Signals } from '../../src/sim/index.ts';
import { dB, numbers } from './analyse.ts';
import { sticksOut } from './ears.ts';
import { mono } from './gait.ts';
import { heard, play } from './machine.ts';
import type { PlayOptions } from './machine.ts';
import { spectrogram } from './picture.ts';
import { BROKEN, KINDS, brokenCar } from './scenes-noises.ts';
import { rhythm } from './rhythm.ts';
import { signature, spread } from './signature.ts';
import { writeWav } from './wav.ts';

const RATE = 48000;
const OUT = 'shots/noises';

function save(name: string, channels: readonly Float32Array[], title = name): void {
  mkdirSync(OUT, { recursive: true });
  const [left, right] = [channels[0]!.slice(), (channels[1] ?? channels[0]!).slice()];
  const { peak } = numbers(mono(channels), RATE);
  new Limiter(RATE).render(left, right, left.length);
  writeWav(join(OUT, `${name}.wav`), { rate: RATE, channels: [left, right] });
  spectrogram(join(OUT, `${name}.png`), mono(channels), RATE, title, { floor: -84 });
  const n = numbers(mono(channels), RATE);
  console.log(`${name.padEnd(34)} ${n.lufs.toFixed(1).padStart(6)} LUFS  peak ${peak.toFixed(1).padStart(6)}  centre ${n.centre.toFixed(0).padStart(5)} Hz  dc ${n.dc.toFixed(4)}`);
}

const [what, ...names] = process.argv.slice(2);
const some = (all: readonly string[]): readonly string[] => (names.length > 0 ? names : all);

function kinds(): void {
  for (const kind of some(Object.keys(KINDS)) as NoiseKind[]) {
    const { car, at, seconds = 5, ...options } = KINDS[kind];
    const keep = (note: Note): boolean => note.kind === kind;
    const alone = play(car(), seconds, { ...options, alone: true, keep });
    save(`${kind}-alone`, heard(alone, RATE));
    save(`${kind}-engine`, heard(play(car(), seconds, options), RATE));
    save(`${kind}-rod`, heard(play(car(), seconds, { ...options, rod: () => at }), RATE, true), `${kind}-rod at ${at}`);
  }
}

function causes(): void {
  for (const cause of some(Object.keys(BROKEN))) {
    const { nodes, seconds = 6 } = BROKEN[cause]!;
    for (const state of ['cold', 'warm'] as const) {
      const { run, options } = brokenCar(cause, state);
      save(`${cause}-${state}-air`, heard(play(fork(run), seconds, options), RATE));
      for (const node of nodes) save(`${cause}-${state}-rod-${node}`, heard(play(fork(run), seconds, { ...options, rod: () => node }), RATE, true));
    }
  }
}

/** Noises that a healthy car doesn't make, or not so loudly. */
function faulty(run: CarRun): (note: Note) => boolean {
  const kinds = new Set(signals(run).noises.filter(({ loud }) => loud > 0.12).map(({ kind }) => kind));
  return (note) => note.id >= 0 && kinds.has(note.kind as NoiseKind) && note.beats.some(({ loud }) => loud > 0.06);
}

function levels(): void {
  for (const cause of some(Object.keys(BROKEN).filter((key) => BROKEN[key]!.from !== undefined))) {
    const { from, nodes } = BROKEN[cause]!;
    const { run, options } = brokenCar(cause, BROKEN[cause]!.when ?? 'cold');
    const keep = faulty(run);
    const reach = run.plan.reach.get(from!)!;
    console.log(`\n${cause}: its noise starts at ${from}`);
    console.log('node         reach  30 log   heard   centre   over the rest of the machine there');
    const listen = (node: NodeId, which: (note: Note) => boolean, more: PlayOptions = {}): Float32Array =>
      play(fork(run), 3, { ...options, ...more, alone: true, rod: () => node, keep: which }).rod;
    let first = 0;
    const all = [from!, ...new Set([...nodes, 'rocker', 'head', 'block', 'sump', 'front', 'pump', 'alternator', 'manifold', 'plugs', 'floor'])];
    for (const node of [...new Set(all)].sort((a, b) => (reach.get(b) ?? 0) - (reach.get(a) ?? 0))) {
      const own = listen(node, keep);
      const { rms, centre } = numbers(own, RATE);
      // Your hand on the wood is always there. It is left out of the count.
      const hand = 10 ** (numbers(listen(node, () => false), RATE).rms / 10);
      const level = dB(Math.max(1e-9, 10 ** (rms / 10) - hand));
      if (node === from) first = level;
      const share = reach.get(node) ?? 0;
      const out = sticksOut(own, listen(node, (note) => !keep(note)), RATE);
      console.log(`${node.padEnd(12)} ${share.toFixed(2)}  ${(30 * Math.log10(share)).toFixed(1).padStart(6)}  ${(level - first).toFixed(1).padStart(6)}   ${centre.toFixed(0).padStart(5)}   ${out.toFixed(1).padStart(5)}`);
    }
  }
}

function apart(): void {
  for (const [title, list] of [
    ['ticks, each at its own node', [['tappet_loose', 'rocker'], ['manifold_leak', 'manifold'], ['lead_cracked', 'plugs']]],
    ['ticks, in the air', [['tappet_loose', null], ['manifold_leak', null], ['lead_cracked', null]]],
    ['bearings, each at its own housing', [['pump_bearing', 'pump'], ['alt_bearing', 'alternator']]],
    ['bearings, in the air', [['pump_bearing', null], ['alt_bearing', null]]],
  ] as const) {
    console.log(`\n${title}`);
    const all = list.map(([cause, node]) => {
      const found = signature(cause, node, RATE);
      console.log(`${cause.padEnd(14)} ${Object.entries(found).map(([key, value]) => `${key} ${value.toFixed(key === 'late' ? 2 : 0)}`).join('  ')}`);
      return found;
    });
    for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
      console.log(`   ${list[i]![0]} / ${list[k]![0]}: ${spread(all[i]!, all[k]!).join(', ')}`);
    }
  }
}

function walk(): void {
  const places = ['floor', 'gearbox', 'sump', 'block', 'front', 'alternator', 'pump', 'head', 'plugs', 'rocker', 'manifold', 'rocker', 'alternator'];
  for (const cause of some(['tappet_loose', 'manifold_leak', 'alt_bearing', 'pump_bearing'])) {
    const { run, options } = brokenCar(cause, 'cold');
    const rod = (t: number): NodeId | null => (t % 2 > 1.85 ? null : places[Math.floor(t / 2)] ?? null);
    save(`walk-${cause}`, heard(play(run, places.length * 2, { ...options, rod }), RATE, true), `walk-${cause}: ${places.join(' ')}`);
  }
}

/** Everything a car with one, two or four things wrong gives off in one frame, played for a while, the rod on its block. */
function cost(): void {
  for (const wrecks of [['tappet_loose'], ['alt_bearing', 'manifold_leak'], ['tappet_loose', 'manifold_leak', 'alt_bearing', 'belt_slack']]) costOf(wrecks);
}

function costOf(causes: readonly string[]): void {
  const share = (render: () => void): number => {
    let best = Infinity;
    for (let round = 0; round < 8; round++) {
      const before = process.cpuUsage();
      for (let i = 0; i < (3 * RATE) / 128; i++) render();
      const { user, system } = process.cpuUsage(before);
      if (round > 0) best = Math.min(best, (user + system) / 1e4 / 3);
    }
    return best;
  };
  const wrecks = causes.map((cause) => brokenCar(cause, 'cold').run);
  const all = wrecks.map(signals);
  const ids = new Set<string>();
  const noises = all.flatMap((one) => one.noises).sort((a, b) => b.loud - a.loud).filter(({ id }) => !ids.has(id) && ids.add(id));
  const s: Signals = { ...all[0]!, noises };
  const engine = new Engine(RATE);
  const noise = new Noise(RATE);
  const rod = new Rod(RATE);
  engine.set(engineOf(s, { character: 'saloon' }, 0));
  noise.set({ notes: new InAir(wrecks[0]!).hear(s, [0.15, 1.62, -1.05], 0).map(({ note }) => note && { ...note, at: NaN }) });
  const { piece, notes } = new InIron(wrecks[0]!).hear(s, 'block', 0);
  rod.set({ touch: 1, piece, notes: notes.map((note) => note && { ...note, at: NaN }) });
  const four = [0, 1, 2, 3].map(() => new Float32Array(128));
  const six = NOISE_OUTPUTS.map(() => new Float32Array(128));
  const [e, n, r] = [share(() => engine.render(four, 128)), share(() => noise.render(six, 128)), share(() => rod.render([four[0]!], 128))];
  console.log(`${causes.join(', ')}: engine ${e.toFixed(1)} %, the air ${n.toFixed(1)} %, the rod ${r.toFixed(1)} %, together ${(e + n + r).toFixed(1)} % of one core`);
}

function beat(): void {
  for (const kind of some(['tick', 'knock', 'rattle', 'miss', 'growl', 'hum', 'whine', 'scrape']) as NoiseKind[]) {
    const { sync, perSecond, off } = rhythm(kind, RATE);
    console.log(`${kind.padEnd(8)} ${perSecond.toFixed(1).padStart(6)} a second, by the ${sync.padEnd(6)} ${off.toFixed(2).padStart(6)} ms`);
  }
}

const jobs: Record<string, () => void> = { rhythm: beat, kinds, causes, levels, apart, walk, cost };
const job = jobs[what ?? ''];
if (job) job();
else console.log(`Say one of: ${Object.keys(jobs).join(', ')}. The head of this file explains them.`);
