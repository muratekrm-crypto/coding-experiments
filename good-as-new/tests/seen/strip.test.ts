import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { NoiseVoiceKind } from '../../src/audio/dsp/noise.ts';
import type { RodNote } from '../../src/audio/dsp/noise-rod.ts';
import type { CauseId, NodeId, Signals } from '../../src/sim/index.ts';
import { beats } from '../../tools/audio/machine.ts';
import { Beats } from '../../src/world/fx/beats.ts';
import { Needle, STOP } from '../../src/world/fx/needle.ts';
import { DOTS_AT, FINE, NEEDLE_AT, PACE, Roll, WIDE, inked, lineOf, packed, pictureOf } from '../../src/world/fx/strip.ts';
import type { Strip } from '../../src/world/fx/strip.ts';
import { idling, strip } from './lab.ts';
import type { Log } from './lab.ts';

const one = (s: Signals, id: string) => s.noises.find((noise) => noise.id === id);
const crank = (s: Signals): number => s.crank;
/** Where the needle stands furthest up within a few millimetres of a place. */
function peak(line: Float32Array, at: number, reach: number): { at: number; high: number } {
  let best = { at, high: -Infinity };
  for (let i = Math.max(0, Math.ceil((at - reach) * FINE)); i <= Math.min(line.length - 1, (at + reach) * FINE); i++) {
    if ((line[i] as number) > best.high) best = { at: i / FINE, high: line[i] as number };
  }
  return best;
}
const mean = (x: readonly number[]): number => x.reduce((a, b) => a + b, 0) / x.length;

test('a note is turned back into the moments at which it beat, whatever the frame rate', () => {
  const hz = 8.37;
  for (const fps of [144, 60, 24, 12]) {
    const all = new Beats();
    const times: number[] = [];
    for (let n = 0; n <= fps * 3; n++) {
      const t = n / fps;
      all.frame();
      const at = (t * hz + 0.2) % 1;
      for (const { ago } of all.of({ id: 5, at, hz, beats: [{ late: 0.1, loud: 1 }, { late: 0.6, loud: 1 }], strike: 0 }, 1 / fps)) times.push(t - ago);
    }
    const due = Array.from({ length: 50 }, (_, k) => (k * 0.5 + 0.1 + (k * 0.5 + 0.1 < 0.2 ? 0.5 * 50 : 0) - 0.2) / hz).filter((t) => t > 0 && t <= 3).sort((a, b) => a - b);
    assert.equal(times.length, due.length, `${fps} frames a second`);
    times.forEach((t, i) => assert.ok(Math.abs(t - (due[i] as number)) < 1e-6));
  }
});

test('something that happens once is one beat, and a note that was away begins anew', () => {
  const all = new Beats();
  const clunk = { id: 1, at: NaN, hz: 0, beats: [{ late: 0, loud: 0.7 }] };
  const see = (strike: number) => (all.frame(), all.of({ ...clunk, strike }, 1 / 60).length);
  assert.deepEqual([see(1), see(1), see(2), see(2)], [1, 0, 1, 0]);
  const tick = (at: number) => all.of({ id: 2, at, hz: 5, beats: [{ late: 0.5, loud: 1 }], strike: 0 }, 1 / 60).length;
  all.frame();
  tick(0.45);
  all.frame();
  all.frame();
  assert.equal(tick(0.55), 0, 'nobody listened in between');
});

/** Each noise that keeps time with the engine, at the place where it is loudest. */
const TICKS: readonly [CauseId, boolean, NodeId, string][] = [
  ['tappet_loose', false, 'rocker', 'tappet_1'], ['tappet_loose', true, 'rocker', 'tappet_1'],
  ['manifold_leak', false, 'manifold', 'blow_1'], ['lead_cracked', false, 'plugs', 'snap_1'],
];

test('the needle strikes where the machine did: every beat, at its place on the paper', () => {
  for (const [cause, hot, node, id] of TICKS) {
    const { strip: paper, log } = strip(idling(cause, hot), node, 3);
    const line = lineOf(paper);
    const noise = one((log[0] as Log[number]).s, id) as NonNullable<ReturnType<typeof one>>;
    const due = beats(log, (s) => s.crank / 2, noise.phase, noise.rate).filter((t) => t > 0.05 && t < 2.95);
    assert.ok(due.length >= 15, `${cause}: ${due.length} beats`);
    const off: number[] = [];
    for (const t of due) {
      const { at, high } = peak(line, t * PACE, 2);
      const between = peak(line, t * PACE + 6, 3).high;
      off.push(at - t * PACE);
      assert.ok(high > between + 0.7, `${cause} at ${t.toFixed(2)} s: ${high.toFixed(1)} mm, and ${between.toFixed(1)} mm beside it`);
    }
    // Half a millimetre is four milliseconds. The tip comes a moment after the blow, always by the same.
    assert.ok(off.every((mm) => mm >= -0.26 && mm < 1.3), `${cause}: ${Math.min(...off)} to ${Math.max(...off)} mm`);
    assert.ok(mean(off.map((mm) => Math.abs(mm - mean(off)))) < 0.3, `${cause} wavers`);
  }
});

test('a dot stands where the crank came round, and they are nine millimetres apart at idle', () => {
  const { strip: paper, log } = strip(idling(null, true), 'block', 3);
  const due = beats(log, crank, 0).map((t) => t * PACE);
  assert.equal(paper.dots.length, due.length);
  paper.dots.forEach((at, i) => assert.ok(Math.abs(at - (due[i] as number)) < 0.12, `${at} for ${due[i]}`));
  const apart = mean(paper.dots.slice(1).map((at, i) => at - (paper.dots[i] as number)));
  assert.ok(apart > 7.5 && apart < 10.5, `${apart.toFixed(1)} mm`);
});

test('three hills and a gap: a cylinder that is dead is missing on the paper, and at its place', () => {
  const run = idling('plug_fouled', true);
  const dead = run.spec.engine.cylinders[0] as { fires: number };
  for (const node of ['block', 'tail']) {
    const { strip: paper, log } = strip(idling('plug_fouled', true), node, 3);
    const line = lineOf(paper);
    const late = node === 'block' ? 0.03 : 0.55;
    const hills = run.spec.engine.cylinders.map(({ fires }) => mean(beats(log, (s) => s.crank / 2, ((fires + late) % 2) / 2)
      .filter((t) => t < 2.9).map((t) => peak(line, t * PACE + 1.8, 1).high)));
    const gone = hills[0] as number;
    assert.ok(hills.slice(1).every((high) => high > gone + 0.8), `${node}: ${hills.map((h) => h.toFixed(1)).join(' ')} mm, fires at ${dead.fires}`);
  }
});

/** What is said about a kind of noise in `needle.ts` can be measured on the strip. */
function manners(paper: Strip): { teeth: number; much: number } {
  const line = lineOf(paper);
  let teeth = 0;
  for (let i = 1; i < line.length - 1; i++) if (Math.abs((line[i] as number) - (line[i - 1] as number)) > 0.3 && ((line[i] as number) - (line[i - 1] as number)) * ((line[i + 1] as number) - (line[i] as number)) < 0) teeth++;
  const middle = mean([...line]);
  return { teeth: teeth / paper.long, much: Math.sqrt(mean([...line].map((mm) => (mm - middle) ** 2))) };
}

test('the needle knows metal, not causes: near is high, far is low, and a healthy engine is fine and even', () => {
  const at = (cause: CauseId | null, node: NodeId, hot = true) => manners(strip(idling(cause, hot), node).strip);
  assert.ok(at(null, 'block').much < 1.5);
  for (const [cause, here, there] of [['alt_bearing', 'alternator', 'pump'], ['pump_bearing', 'pump', 'alternator']] as const) {
    const [near, far] = [at(cause, here).much, at(cause, there).much];
    assert.ok(near > 1.7 * far, `${cause}: ${near.toFixed(1)} mm at the ${here}, ${far.toFixed(1)} mm at the ${there}`);
  }
  assert.ok(at('belt_slack', 'belt', false).teeth > 0.6, 'a squeal is all teeth');
  assert.ok(at('hose_split', 'hoses').teeth > 0.6, 'steam is fuzz');
});

test('the same strip at 30, 60 and 120 frames a second', () => {
  const [a, b, c] = [1 / 30, 1 / 60, 1 / 120].map((frame) => strip(idling('tappet_loose', true), 'rocker', 2, frame).strip) as [Strip, Strip, Strip];
  for (const other of [a, c]) {
    assert.equal(other.dots.length, b.dots.length);
    other.dots.forEach((at, i) => assert.ok(Math.abs(at - (b.dots[i] as number)) < 0.1));
    const [x, y] = [lineOf(other), lineOf(b)];
    assert.ok(mean([...x].map((mm, i) => Math.abs(mm - (y[i] ?? mm)))) < 0.35);
  }
});

test('a strip survives a save, and the roll keeps only what one can tear off', () => {
  const line = Array.from({ length: 200 }, (_, i) => Math.sin(i) * 12.6);
  lineOf({ line: packed(line) }).forEach((mm, i) => assert.ok(Math.abs(mm - (line[i] as number)) <= 0.0501));
  const roll = new Roll();
  for (let n = 0; n < 60 * 20; n++) roll.write(2, 1 / 60, () => 1, n % 5 === 0 ? [0] : []);
  const label = { node: 'block', heat: 80, rpm: 850, day: 3 };
  const long = roll.tear(label, 0.1);
  assert.ok(long.long <= Roll.LONGEST + 1 && long.long > Roll.LONGEST - 1, `${long.long}`);
  assert.equal(roll.long, 0);
  const again = JSON.parse(JSON.stringify(long)) as Strip;
  assert.deepEqual(again, long);
  assert.ok(Math.abs(lineOf(again).length - long.long * FINE) < 5);
  assert.ok(long.dots.every((at) => at >= 0 && at <= long.long));
});

test('ink is where the pens were', () => {
  const { strip: paper } = strip(idling('tappet_loose', true), 'rocker', 1);
  const ink = inked(paper, 8);
  const row = (mm: number) => ink.data.subarray(Math.round(mm * 8) * ink.wide, (Math.round(mm * 8) + 1) * ink.wide);
  const column = (across: number) => Math.round((across + WIDE / 2) * 8);
  for (const at of paper.dots.slice(1, -1)) assert.ok((row(at)[column(DOTS_AT)] as number) > 120);
  const line = lineOf(paper);
  for (let i = 40; i < line.length - 40; i += 7) {
    const near = row(i / FINE).subarray(column(NEEDLE_AT - (line[i] as number)) - 2, column(NEEDLE_AT - (line[i] as number)) + 3);
    assert.ok(Math.max(...near) > 60, `at ${i / FINE} mm`);
  }
  const { width, height, data } = pictureOf(paper, 4, { paper: [255, 255, 255], needle: [0, 0, 255], dots: [255, 0, 0] });
  assert.ok(width > height && data.length === width * height * 4);
  assert.ok(ink.data.filter((x) => x > 0).length < ink.data.length * 0.05, 'most of it is paper');
});

/** A needle that feels nothing but one noise, as strong as it gets, ten times a second. */
function alone(kind: NoiseVoiceKind, share = 1): Float32Array {
  const needle = new Needle();
  const roll = new Roll();
  for (let n = 0; n <= 120; n++) {
    const once = kind === 'clunk' || kind === 'pop';
    const note: RodNote = {
      id: 1, kind, piece: { metal: 'iron', size: 0.3 }, at: once ? NaN : (n / 6) % 1, hz: once ? 0 : 10, beats: [{ late: 0.25, loud: 0.8 }],
      bright: 0.6, rough: 0.4, strike: once ? 1 + Math.floor(n / 60) : 0, share,
    };
    needle.feel([note], 1 / 60);
    if (n > 0) roll.write(2, 1 / 60, (ago, step) => needle.at(ago, step), []);
  }
  return Float32Array.from(roll.line);
}

test('all twelve kinds but the gap write, stay on the paper, and grow with what arrives', () => {
  for (const kind of ['tick', 'knock', 'squeal', 'growl', 'hiss', 'hum', 'whine', 'clunk', 'rattle', 'scrape', 'pop', 'push'] as const) {
    const [loud, faint] = [alone(kind), alone(kind, 0.15)].map((line) => Math.max(...line) - Math.min(...line)) as [number, number];
    assert.ok(loud > 5 && loud < 2 * STOP, `${kind}: ${loud.toFixed(1)} mm`);
    assert.ok(faint < loud * 0.45 && faint > 0.3, `${kind} from far away: ${faint.toFixed(1)} mm`);
  }
  assert.ok(alone('miss').every((mm) => mm === 0), 'what is missing cannot be felt');
});
