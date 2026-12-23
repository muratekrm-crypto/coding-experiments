import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rand } from '../../src/audio/dsp/core.ts';
import { HIT_EVENTS, compose, crackLead } from '../../src/audio/dsp/hit-events.ts';
import type { HitArgs, HitEvent, SurfaceId } from '../../src/audio/dsp/hit-events.ts';
import { ring, tones } from '../../src/audio/dsp/hit-bodies.ts';
import type { Body, MaterialId } from '../../src/audio/dsp/hit-bodies.ts';
import { Hit } from '../../src/audio/dsp/hit.ts';
import { RUBS } from '../../src/audio/dsp/rub-recipes.ts';
import type { RubId } from '../../src/audio/dsp/rub-recipes.ts';
import { Rub } from '../../src/audio/dsp/rub.ts';
import type { RubParams } from '../../src/audio/dsp/rub.ts';
import { Foley } from '../../src/audio/foley.ts';
import type { AudioGraph, Spot } from '../../src/audio/graph.ts';
import { band, dB, fft, spectrum } from '../../tools/audio/analyse.ts';

const RATE = 48000;
const SIZES = [10, 13, 17, 19, 24];

/** One event, as it comes out for a given seed. */
function play<E extends HitEvent>(event: E, args: HitArgs<E>, seed = 1, seconds = 1.2): Float32Array {
  const voice = new Hit(RATE);
  voice.set({ phrases: [{ id: 1, ...compose(event, new Rand(seed * 7919), ...args) }] });
  const out = new Float32Array(Math.round(seconds * RATE));
  voice.render([out], out.length);
  return out;
}

/** One clean blow on one body. */
function strike(body: Body, seconds = 2): Float32Array {
  const voice = new Hit(RATE);
  voice.set({ phrases: [{ id: 1, bodies: [body], blows: [{ at: 0, body: 0, level: 0.2, width: 0.00015, place: 0.13 }] }] });
  const out = new Float32Array(seconds * RATE);
  voice.render([out], out.length);
  return out;
}

/** Something rubbed, told sixty times a second. */
function rub(tell: (t: number) => Partial<RubParams> | null, seconds: number): Float32Array {
  const voice = new Rub(RATE);
  const out = new Float32Array(Math.round(seconds * RATE));
  let next = 0;
  for (let at = 0; at < out.length; at += 128) {
    if (at / RATE >= next) {
      const params = tell(next);
      if (params) voice.set(params);
      next += 1 / 60;
    }
    const part = out.subarray(at, at + 128);
    voice.render([part], part.length);
  }
  return out;
}

const creaking = (torque: number): Float32Array =>
  rub(() => ({ kind: 'thread', size: 13, speed: 0.7, load: torque }), 2.25).subarray(RATE / 5);

const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length;
const spread = (list: readonly number[]): number => Math.sqrt(mean(list.map((v) => (v - mean(list)) ** 2)));
const rms = (x: Float32Array): number => dB(x.reduce((sum, v) => sum + v * v, 0) / x.length);
const peak = (x: Float32Array): number => 20 * Math.log10(x.reduce((top, v) => Math.max(top, Math.abs(v)), 1e-7));
const dc = (x: Float32Array): number => Math.abs(x.reduce((sum, v) => sum + v, 0) / x.length);
const many = <T>(count: number, make: (seed: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i + 1));

/** Where the sound sits on the keyboard: the middle of its energy, counted in octaves, in Hz. */
function pitch(x: Float32Array): number {
  const s = spectrum(x, RATE, 4096);
  let sum = 0;
  let octaves = 0;
  for (let i = 2; i < s.power.length; i++) {
    sum += s.power[i]!;
    octaves += s.power[i]! * Math.log2(i * s.step);
  }
  return 2 ** (octaves / sum);
}

/** Seconds until all but a ten-thousandth of the energy is over. */
function length(x: Float32Array): number {
  let left = x.reduce((sum, v) => sum + v * v, 0) * 1e-4;
  let i = x.length;
  while (i > 0 && left > 0) left -= x[--i]! ** 2;
  return i / RATE;
}

/** Loudness over time, a thousand values a second. */
function envelope(x: Float32Array): Float64Array {
  const step = RATE / 1000;
  return Float64Array.from({ length: Math.floor(x.length / step) }, (_, k) =>
    Math.sqrt(mean([...x.subarray(k * step, (k + 1) * step)].map((v) => v * v))));
}

/** How much the loudness shakes between two speeds, as a share of itself. An ear notices 0.05 to 0.1. */
function shaking(x: Float32Array, from: number, to: number): number {
  const e = envelope(x);
  const n = 2 ** Math.floor(Math.log2(Math.min(2048, e.length)));
  const level = mean([...e.subarray(0, n)]);
  const re = Float64Array.from({ length: n }, (_, i) => ((e[i] ?? 0) / level - 1) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)));
  const im = new Float64Array(n);
  fft(re, im);
  let power = 0;
  for (let k = Math.ceil((from * n) / 1000); k <= (to * n) / 1000; k++) power += (2 * (re[k]! ** 2 + im[k]! ** 2)) / (n * n * 0.375);
  return Math.sqrt(power);
}

/** Slips per second: the shortest time after which the loudness repeats itself. */
function grain(x: Float32Array): number {
  const step = 6;
  const e = Float64Array.from({ length: Math.floor(x.length / step) }, (_, k) => Math.max(...x.subarray(k * step, (k + 1) * step).map(Math.abs)));
  const level = mean([...e]);
  const like = (lag: number): number => {
    let sum = 0;
    for (let i = 0; i + lag < e.length; i++) sum += (e[i]! - level) * (e[i + lag]! - level);
    return sum / (e.length - lag);
  };
  const lags = Array.from({ length: 380 }, (_, i) => like(i + 18));
  const best = Math.max(...lags);
  const first = lags.findIndex((v, i) => v > 0.8 * best && v >= (lags[i + 1] ?? 0) && v >= (lags[i - 1] ?? 0));
  return RATE / step / (first + 18);
}

const BANDS = [200, 315, 500, 800, 1250, 2000, 3150, 5000, 8000, 12500];
const colours = (x: Float32Array): number[] => {
  const s = spectrum(x.subarray(0, 0.35 * RATE), RATE, 8192);
  return BANDS.map((hz) => dB(band(s, hz / 1.26, hz * 1.26) + 1e-9));
};
const apart = (a: readonly number[], b: readonly number[]): number => Math.sqrt(mean(a.map((v, i) => (v - b[i]!) ** 2)));

/** How its loudness runs, in slices as fine as an ear needs. */
const SLICES = [0, 0.02, 0.05, 0.1, 0.16, 0.25, 0.4];
const course = (x: Float32Array): number[] =>
  SLICES.slice(1).map((end, i) => dB(mean([...x.subarray(SLICES[i]! * RATE, end * RATE)].map((v) => v * v)) + 1e-7));

/** 1 for the same wave, also when one is late or louder. */
function alike(a: Float32Array, b: Float32Array): number {
  const n = 4096;
  const [from, reach] = [1500, 250];
  const energy = (x: Float32Array) => x.subarray(from, from + n).reduce((sum, v) => sum + v * v, 0);
  const scale = Math.sqrt(energy(a) * energy(b));
  let best = 0;
  for (let lag = -reach; lag <= reach; lag++) {
    let sum = 0;
    for (let i = from; i < from + n; i++) sum += a[i]! * b[i + lag]!;
    best = Math.max(best, Math.abs(sum) / scale);
  }
  return best;
}

test('every event begins at once', () => {
  for (const event of HIT_EVENTS) {
    for (const seed of [1, 2, 3]) {
      const x = play(event, [] as never, seed);
      assert.ok(peak(x.subarray(0, 128)) > -58, `${event} says something within its first block`);
      assert.ok(Math.max(...x.subarray(0, 480).map(Math.abs)) > 0.05 * Math.max(...x.map(Math.abs)), `${event} can be heard within 10 ms`);
    }
  }
  for (const kind of Object.keys(RUBS) as RubId[]) {
    const x = rub(() => (kind === 'spin' ? { kind, spin: { id: 1, turns: 5, seconds: 0.4 } } : { kind, speed: 0.6, load: 0.6 }), 0.2);
    assert.ok(peak(x.subarray(0, 128)) > -62, `${kind}: ${peak(x.subarray(0, 128)).toFixed(0)} dB in the first block`);
  }
});

test('bigger bolts sound lower and longer', () => {
  for (const event of ['bolt.crack', 'bolt.seat', 'bolt.strip', 'bolt.tray', 'spanner.fit', 'spanner.slip'] as const) {
    const heights = [10, 17, 24].map((mm) => mean(many(12, (seed) => pitch(play(event, [mm], seed)))));
    assert.ok(heights[0]! > heights[1]! * 1.06 && heights[1]! > heights[2]! * 1.06, `${event}: ${heights.map(Math.round).join(', ')} Hz`);
  }
  for (const event of ['bolt.crack', 'bolt.seat', 'spanner.fit'] as const) {
    const [small, big] = [10, 24].map((mm) => mean(many(12, (seed) => length(play(event, [mm], seed)))));
    assert.ok(big! > small! * 1.1, `${event}: ${small!.toFixed(3)} s and ${big!.toFixed(3)} s`);
  }
  const heights = [10, 17, 24].map((size) => pitch(rub(() => ({ kind: 'thread', size, speed: 0.7, load: 0.8 }), 1)));
  assert.ok(heights[0]! > heights[1]! * 1.1 && heights[1]! > heights[2]! * 1.1, `creak: ${heights.map(Math.round).join(', ')} Hz`);
});

test('a tighter bolt cracks louder and sharper, and says so just before', () => {
  let last = { loud: -99, high: 0 };
  for (const tight of [0.2, 0.6, 1, 1.4]) {
    const all = many(12, (seed) => play('bolt.crack', [13, tight], seed));
    const loud = mean(all.map((x) => rms(x.subarray(0, RATE / 5))));
    const high = mean(all.map(pitch));
    assert.ok(loud > last.loud + 1.5, `${tight}: ${loud.toFixed(1)} dB after ${last.loud.toFixed(1)}`);
    assert.ok(high > last.high * 1.05, `${tight}: ${high.toFixed(0)} Hz after ${last.high.toFixed(0)}`);
    last = { loud, high };
    const lead = Math.round(crackLead(tight) * RATE);
    const before = mean(all.map((x) => rms(x.subarray(0, lead))));
    const crack = mean(all.map((x) => rms(x.subarray(lead, lead + RATE / 50))));
    // Loud enough to be noticed, far too quiet to spoil it.
    assert.ok(crack - before > 8 && crack - before < 20, `${tight}: the first ticks are ${(crack - before).toFixed(1)} dB below the crack`);
  }
});

test('sheet metal and cast iron can not be mistaken', () => {
  const size = 0.3;
  const [sheet, iron] = [strike({ material: 'sheet', shape: 'plate', size }), strike({ material: 'iron', shape: 'block', size })];
  // Fading from 5 to 25 dB below the top, times three: how long an ear follows it.
  const fading = (x: Float32Array): number => {
    let left = x.reduce((sum, v) => sum + v * v, 0);
    const all = left;
    let [a, b] = [0, 0];
    for (let i = 0; i < x.length; i++) {
      left -= x[i]! ** 2;
      if (!a && left < all * 10 ** -0.5) a = i;
      if (!b && left < all * 10 ** -2.5) b = i;
    }
    return ((b - a) / RATE) * 3;
  };
  assert.ok(fading(sheet) > 4 * fading(iron), `${fading(sheet).toFixed(2)} s and ${fading(iron).toFixed(2)} s`);
  const lines = (body: Body, below: number): number => {
    const row = tones();
    ring(body, row);
    return row.hz.subarray(0, row.count).filter((hz) => hz < below).length;
  };
  assert.ok(lines({ material: 'sheet', shape: 'plate', size }, 2000) >= 3 * lines({ material: 'iron', shape: 'block', size }, 2000));
  assert.ok(apart(colours(sheet), colours(iron)) > 8);

  // Every material behind the knuckles has its own voice.
  const materials: MaterialId[] = ['iron', 'steel', 'aluminium', 'sheet', 'glass', 'plastic', 'wood', 'concrete', 'rubber'];
  const voices = materials.map((material) => {
    const all = many(8, (seed) => play('knock', [material, 0.6], seed));
    return [...BANDS.map((_, i) => mean(all.map((x) => colours(x)[i]!))), 40 * Math.log10(mean(all.map(length)))];
  });
  voices.forEach((a, i) => voices.slice(0, i).forEach((b, k) => {
    assert.ok(apart(a, b) > 2.5, `${materials[i]} and ${materials[k]}: ${apart(a, b).toFixed(1)}`);
  }));
});

test('fifty of the same are never the same, and always the same bolt', () => {
  const groups = (['bolt.crack', 'bolt.tray'] as const).flatMap((event) => [10, 13, 17, 24].map((mm, size) => {
    const all = many(50, (seed) => play(event, event === 'bolt.crack' ? [mm, 1] : [mm], seed, 0.6));
    const each = all.map((x) => [...colours(x), ...course(x)]);
    return { name: `${event} ${mm}`, event, size, all, each, usual: each[0]!.map((_, i) => mean(each.map((c) => c[i]!))) };
  }));
  for (const { name, event, size, all, each } of groups) {
    const loud = all.map((x) => rms(x.subarray(0, RATE / 2)));
    assert.ok(spread(loud) > 0.15 && spread(loud) < 1.5, `${name}: loudness within ${spread(loud).toFixed(2)} dB`);
    const taken = each.map((c) => groups.reduce((a, b) => (apart(c, b.usual) < apart(c, a.usual) ? b : a)));
    // The next size up or down may be mistaken now and then, as in life. Nothing else.
    const wrong = taken.filter((other) => other.event !== event || Math.abs(other.size - size) > 1);
    assert.equal(wrong.length, 0, `${name}: taken for ${wrong[0]?.name}`);
    assert.ok(taken.filter((other) => other.size === size).length >= 42, `${name}: the size can be heard`);
    for (let i = 1; i < 12; i++) {
      const same = alike(all[i]!, all[i - 1]!);
      assert.ok(same < 0.92, `${name}: two in a row are ${same.toFixed(2)} alike`);
    }
  }
});

test('the creak climbs with torque: louder, brighter, faster', () => {
  // Up to some thirty a second an ear hears single ticks, beyond that a pitch.
  const ticks = [0.1, 0.25, 0.4].map((torque) => {
    const e = envelope(creaking(torque));
    const level = mean([...e]);
    return e.filter((v, i) => v > level && v === Math.max(...e.subarray(Math.max(0, i - 5), i + 6))).length / (e.length / 1000);
  });
  assert.ok(ticks[0]! > 15 && ticks[1]! > ticks[0]! * 1.15 && ticks[2]! > ticks[1]! * 1.15, `${ticks.map(Math.round).join(', ')} ticks a second`);

  let last = { loud: -99, high: 0, fast: 0 };
  for (const torque of [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1]) {
    const x = creaking(torque);
    const now = { loud: rms(x), high: pitch(x), fast: torque < 0.75 ? 0 : grain(x) };
    assert.ok(now.loud > last.loud + 0.6, `${torque}: ${now.loud.toFixed(1)} dB after ${last.loud.toFixed(1)}`);
    assert.ok(now.high > last.high * 1.03, `${torque}: ${now.high.toFixed(0)} Hz after ${last.high.toFixed(0)}`);
    assert.ok(torque < 0.75 || now.fast > last.fast * 1.08, `${torque}: ${now.fast.toFixed(0)} slips a second after ${last.fast.toFixed(0)}`);
    last = now;
  }
});

test('before a thread strips it warns: the clean note begins to shake', () => {
  const [half, tight, early, late, end] = [0.8, 1, 1.12, 1.2, 1.35].map((torque) => {
    const x = creaking(torque);
    return { shake: shaking(x, 6, 28), rough: shaking(x, 28, 150), loud: rms(x) };
  }) as [Creak, Creak, Creak, Creak, Creak];
  interface Creak { shake: number; rough: number; loud: number }
  assert.ok(tight.shake < 0.08 && tight.rough < half.rough, 'it is at its cleanest where it is right');
  assert.ok(early.shake > 1.8 * tight.shake && early.shake > 0.1, `at 1.12 one can hear it: ${early.shake.toFixed(2)} after ${tight.shake.toFixed(2)}`);
  assert.ok(late.shake > 0.22 && late.rough > 2 * tight.rough, `at 1.2 nobody misses it: ${late.shake.toFixed(2)}, ${late.rough.toFixed(2)}`);
  assert.ok(end.shake > late.shake && end.loud > tight.loud - 1);

  // And the same in one real pull, from nothing to the end of the thread in a second and a half.
  const pull = rub((t) => ({ kind: 'thread', load: (1.4 * t) / 1.5 }), 1.5);
  const between = (a: number, b: number) => shaking(pull.subarray(Math.round((a / 1.4) * 1.5 * RATE), Math.round((b / 1.4) * 1.5 * RATE)), 6, 28);
  assert.ok(between(1.08, 1.38) > 2 * between(0.7, 1), `${between(0.7, 1).toFixed(2)} until it is tight, ${between(1.08, 1.38).toFixed(2)} after`);
});

test('a thread creaks while the torque changes, and not when the hand rests or is gone', () => {
  const pull = (t: number) => Math.min(0.9, t * 1.5);
  const resting = rub((t) => ({ kind: 'thread', load: pull(t) }), 1.6);
  assert.ok(rms(resting.subarray(0.4 * RATE, 0.6 * RATE)) > -42);
  assert.ok(rms(resting.subarray(1.1 * RATE)) < -75, 'resting');
  const slow = rub((t) => ({ kind: 'thread', load: 0.5 + t * 0.15 }), 1);
  assert.ok(rms(slow.subarray(RATE / 2)) > -52, 'a slow pull is quiet, not silent');
  for (const kind of Object.keys(RUBS) as RubId[]) {
    if (kind === 'spin') continue;
    const left = rub((t) => (t < 0.5 ? { kind, speed: 0.8, load: 0.8 } : null), 1.2);
    assert.ok(rms(left.subarray(0.2 * RATE, 0.5 * RATE)) > -48, `${kind} sounds`);
    assert.ok(rms(left.subarray(0.95 * RATE)) < -80, `${kind} stops when nobody rubs any more`);
  }
});

test('a faster hand is louder', () => {
  for (const kind of Object.keys(RUBS) as RubId[]) {
    if (kind === 'thread' || kind === 'spin') continue;
    const [slow, medium, fast] = [0.15, 0.5, 1].map((speed) => rms(rub(() => ({ kind, speed, load: 0.6 }), 1.2))) as [number, number, number];
    assert.ok(medium > slow + 3 && fast > medium + 1.5, `${kind}: ${[slow, medium, fast].map((v) => v.toFixed(0)).join(', ')} dB`);
  }
});

test('a bolt spins as long as it was told to', () => {
  const x = rub((t) => (t < 0.01 ? { kind: 'spin', size: 13, spin: { id: 1, turns: 6, seconds: 0.5 } } : null), 1);
  assert.ok(rms(x.subarray(0.35 * RATE, 0.48 * RATE)) > -50);
  assert.ok(rms(x.subarray(0.7 * RATE)) < -75);
});

test('nothing gets above -6 dB, nothing pushes the membrane aside, everything ends', () => {
  const surfaces: SurfaceId[] = ['cloth', 'bench', 'floor', 'tray', 'engine', 'car'];
  const loudest: [HitEvent, unknown[]][] = [
    ...HIT_EVENTS.map((event): [HitEvent, unknown[]] => [event, []]),
    ...SIZES.map((mm): [HitEvent, unknown[]] => ['bolt.crack', [mm, 1.4]]),
    ...SIZES.map((mm): [HitEvent, unknown[]] => ['bolt.tray', [mm, 1]]),
    ...surfaces.flatMap((on): [HitEvent, unknown[]][] => [['part.set', [on, 0.8, 'iron']], ['drop', ['steel', 0.6, on]], ['drop', ['sheet', 1, on]]]),
    ['part.pop', [1, 'iron']], ['knock', ['steel', 1]], ['cloth', [1]], ['ratchet.click', [1]],
  ];
  for (const [event, args] of loudest) {
    for (const seed of [1, 2, 3]) {
      const x = play(event, args as never, seed, 4);
      const name = `${event} ${args.join(' ')}`;
      assert.ok(peak(x) < -6.2, `${name}: ${peak(x).toFixed(1)} dB`);
      assert.ok(dc(x) < 1e-4, name);
      assert.ok(rms(x.subarray(3.8 * RATE)) < -80, `${name} ends`);
    }
  }
  for (const kind of Object.keys(RUBS) as RubId[]) {
    const x = rub(() => ({ kind, speed: 1.2, load: 1.4, spin: { id: 1, turns: 30, seconds: 1.4 } }), 1.5);
    assert.ok(peak(x) < -6.2 && dc(x) < 3e-4, `${kind}: ${peak(x).toFixed(1)} dB, ${dc(x)}`);
  }
  // All of them in the same instant.
  const voice = new Hit(RATE);
  const chance = new Rand(5);
  voice.set({ phrases: many(20, (id) => ({ id, ...compose('bolt.crack', chance, 24, 1.4) })) });
  const x = new Float32Array(RATE);
  voice.render([x], RATE);
  assert.ok(peak(x) < -6.2);
});

test('no clicks where hands change their mind, or a voice runs out of room', () => {
  // The smooth end of a tone: anything sudden in it would be the voice's own fault.
  const jump = (x: Float32Array): number => {
    let top = 0;
    for (let i = 4; i < x.length; i++) top = Math.max(top, Math.abs(x[i]! - 4 * x[i - 1]! + 6 * x[i - 2]! - 4 * x[i - 3]! + x[i - 4]!));
    return top;
  };
  const low: Body = { material: 'steel', shape: 'bar', size: 0.6, thick: 0.004 };
  const voice = new Hit(RATE);
  const soft = (id: number, level: number) => ({ id, bodies: [low], blows: [{ at: 0, body: 0, level, width: 0.02 }] });
  voice.set({ phrases: [soft(1, 0.2)] });
  const x = new Float32Array(RATE);
  voice.render([x.subarray(0, 4800)], 4800);
  const before = jump(x.subarray(1200, 4800));
  // More bodies than there is room for: the first one has to go in the middle of its tone.
  voice.set({ phrases: many(24, (k) => soft(k + 1, 0)) });
  voice.render([x.subarray(4800)], RATE - 4800);
  assert.ok(jump(x.subarray(4700, 9600)) < Math.max(before * 4, 1e-3), `${jump(x.subarray(4700, 9600))} after ${before}`);

  // A greasy rag that stops, turns and becomes a hose, at every moment one can think of.
  const wild = rub((t) => ({ kind: Math.floor(t * 3) % 2 ? 'hose' : 'rag-grease', speed: Math.sin(t * 40) > 0 ? 1 : 0, load: Math.sin(t * 23) > 0 ? 1 : 0 }), 3);
  const calm = Math.max(...(['hose', 'rag-grease'] as const).map((kind) => jump(rub(() => ({ kind, speed: 1, load: 1 }), 3))));
  assert.ok(jump(wild) < 1.4 * calm, `${jump(wild).toFixed(4)} and ${calm.toFixed(4)}`);
});

test('nonsense does no harm, and the same is the same', () => {
  const chance = new Rand(3);
  const voice = new Hit(RATE);
  const odd = [NaN, Infinity, -5, 0, 1e9];
  let id = 0;
  for (const value of odd) {
    for (const event of ['bolt.crack', 'bolt.tray', 'bolt.seat', 'tea.spoon', 'cloth', 'ratchet.click'] as const) {
      voice.set({ phrases: [{ id: ++id, ...compose(event, chance, ...([value, value] as never)) }] });
    }
    voice.set({ phrases: [{ id: ++id, bodies: [{ material: 'cheese' as MaterialId, shape: 'bar', size: value }], blows: [{ at: value, body: 0, level: value, width: value }, { at: 0, body: 7, level: 1, width: 0 }] }] });
    voice.set({ phrases: [{ id: NaN, bodies: [], blows: [] }] });
  }
  const x = new Float32Array(RATE);
  // Pieces of any size.
  for (let at = 0, k = 0; at + 300 < x.length; k++) {
    const n = [128, 1, 77, 300, 64][k % 5]!;
    voice.render([x.subarray(at, at + n)], n);
    at += n;
  }
  assert.ok(x.every((v) => Math.abs(v) < 0.5));
  let k = 0;
  const y = rub(() => ({ kind: (k++ % 20 ? 'thread' : 'nothing') as RubId, speed: odd[k % 5]!, load: odd[(k + 2) % 5]!, size: odd[(k + 3) % 5]! }), 2);
  assert.ok(y.every((v) => Math.abs(v) < 0.5));
  assert.deepEqual(play('bolt.tray', [13], 4), play('bolt.tray', [13], 4));
});

test('twenty events at once cost less than a twentieth of a core', () => {
  const chance = new Rand(9);
  const out = [new Float32Array(128)];
  const rubs = (['thread', 'rag-paint', 'tape'] as const).map((kind) => ({ kind, voice: new Rub(RATE) }));
  const voices = many(4, () => new Hit(RATE));
  let id = 0;
  let worst = 0;
  let best = Infinity;
  for (let round = 0; round < 8; round++) {
    const before = process.cpuUsage();
    // Twenty in the same instant every second, the loud and long ones among them, and three things rubbing.
    for (let k = 0; k < 20; k++) {
      const event = (['bolt.crack', 'bolt.tray', 'drop', 'spanner.slip', 'part.pop'] as const)[k % 5]!;
      voices[k % 4]!.set({ phrases: [{ id: ++id, ...compose(event, chance, ...([] as never)) }] });
    }
    for (let at = 0; at < RATE; at += 128) {
      if (at % 768 === 0) for (const { kind, voice } of rubs) voice.set({ kind, speed: 0.7, load: 0.9 });
      for (const voice of voices) voice.render(out, 128);
      for (const { voice } of rubs) voice.render(out, 128);
    }
    const { user, system } = process.cpuUsage(before);
    const percent = (user + system) / 1e4;
    if (round > 1) {
      best = Math.min(best, percent);
      worst = Math.max(worst, percent);
    }
  }
  console.log(`twenty events and three things rubbing: ${best.toFixed(1)} to ${worst.toFixed(1)} % of one core`);
  assert.ok(best < 5);
});

/** A graph that writes down what it is told. */
function deaf(state: AudioGraph['state']) {
  const told: { voice: number; kind: string; params: Record<string, unknown> }[] = [];
  const moved: { voice: number; spot: Spot }[] = [];
  let count = 0;
  const graph = {
    state,
    voice(kind: string) {
      const voice = count++;
      return {
        set: (params: Record<string, unknown>) => { told.push({ voice, kind, params }); },
        move: (output: string, spot: Spot) => {
          assert.equal(output, kind);
          moved.push({ voice, spot });
        },
        level() {},
        stop() {},
      };
    },
  };
  return { graph: graph as unknown as AudioGraph, told, moved };
}

test('the hands reach their voices in the same call, one voice for each of several at once', () => {
  const { graph, told, moved } = deaf('running');
  const events: string[] = [];
  const foley = new Foley(graph, { heard: (event) => events.push(event) });
  foley.at([0, 1, 0]);
  foley.bolt.crack(13, 1);
  assert.equal(told.length, 1);
  foley.spanner.fit(17);
  foley.bolt.tray(13, 0, [1, 1, 0]);
  assert.equal(new Set(told.map(({ voice }) => voice)).size, 3, 'none has to wait for another');
  assert.deepEqual(moved.at(-1)!.spot, [1, 1, 0]);
  const ids = told.flatMap(({ params }) => (params.phrases as { id: number }[]).map(({ id }) => id));
  assert.equal(new Set(ids).size, 3);

  foley.bolt.creak(0.5);
  foley.bolt.creak(0.6);
  foley.wipe(0.5, 'glass');
  const [a, b, c] = told.slice(-3) as [(typeof told)[0], (typeof told)[0], (typeof told)[0]];
  assert.equal(a.voice, b.voice);
  assert.notEqual(b.voice, c.voice);
  assert.equal(c.params.kind, 'rag-glass');
  assert.ok(foley.bolt.spin(13, 6) > 0.2);
  assert.deepEqual(events, ['bolt.crack', 'spanner.fit', 'bolt.tray', 'bolt.creak', 'bolt.creak', 'wipe', 'bolt.spin']);
});

test('what happens before there is sound does not pour out later', () => {
  const { graph, told } = deaf('locked');
  let heard = 0;
  const foley = new Foley(graph, { heard: () => heard++ });
  foley.bolt.crack(13, 1);
  foley.bolt.creak(0.7);
  assert.equal(told.length, 0);
  assert.equal(heard, 2);
});
