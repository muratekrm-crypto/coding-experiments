import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Noise } from '../../src/audio/dsp/noise.ts';
import type { AirNote, NoiseVoiceKind } from '../../src/audio/dsp/noise.ts';
import { Rod, clear } from '../../src/audio/dsp/noise-rod.ts';
import type { RodNote } from '../../src/audio/dsp/noise-rod.ts';
import { InAir, Listener, Seats, engineOf } from '../../src/audio/machine.ts';
import { InIron } from '../../src/audio/rod.ts';
import { fork, signals } from '../../src/sim/index.ts';
import type { CarRun, NodeId, Noise as Heard, Signals } from '../../src/sim/index.ts';
import { live } from '../../src/sim/car/observe/trials.ts';
import { numbers, seams } from '../../tools/audio/analyse.ts';
import { sticksOut } from '../../tools/audio/ears.ts';
import { beats, heard, play } from '../../tools/audio/machine.ts';
import { rhythm } from '../../tools/audio/rhythm.ts';
import { brokenCar } from '../../tools/audio/scenes-noises.ts';
import { signature, spread } from '../../tools/audio/signature.ts';

const RATE = 48000;
const KINDS: readonly NoiseVoiceKind[] = ['tick', 'knock', 'squeal', 'growl', 'hiss', 'hum', 'whine', 'clunk', 'rattle', 'scrape', 'pop', 'miss'];

const note = (kind: NoiseVoiceKind, more: Partial<AirNote> = {}): AirNote => ({
  id: 1, kind, piece: { metal: 'iron', size: 0.3 }, at: NaN, hz: 12, beats: [{ late: 0, loud: 0.5 }],
  bright: 0.5, rough: 0.4, strike: 0, share: 1, ...more,
});

function inAir(one: AirNote, seconds = 1.5): Float32Array {
  const voice = new Noise(RATE);
  voice.set({ notes: [one] });
  const out = voice.outputs.map(() => new Float32Array(seconds * RATE));
  voice.render(out, out[0]!.length);
  return out[0]!;
}

function atBlade(one: RodNote | null, seconds = 1.5): Float32Array {
  const voice = new Rod(RATE);
  voice.set({ touch: 1, piece: { metal: 'iron', size: 0.3 }, notes: [one] });
  const out = new Float32Array(seconds * RATE);
  voice.render([out], out.length);
  // The blade landing is a sound of its own.
  return out.subarray(RATE / 4);
}

const rms = (x: Float32Array): number => numbers(x, RATE).rms;

test('every kind is heard, stays within bounds, and leaves nothing standing', () => {
  for (const kind of KINDS) {
    const x = inAir(note(kind));
    const { peak, dc } = numbers(x, RATE);
    assert.ok(x.every(Number.isFinite), kind);
    assert.ok(peak > -45 && peak < -2, `${kind} peaks at ${peak.toFixed(1)} dB`);
    assert.ok(Math.abs(dc) < 0.002, `${kind}: ${dc}`);
  }
});

test('nonsense in, silence or sound out, but never nonsense', () => {
  for (const kind of KINDS) {
    const bad = note(kind, { hz: NaN, bright: Infinity, rough: -3, share: NaN, at: Infinity, beats: [{ late: NaN, loud: NaN }], piece: { metal: 'iron', size: NaN } });
    assert.ok(inAir(bad, 0.3).every(Number.isFinite), kind);
    assert.ok(atBlade(bad, 0.5).every(Number.isFinite), `${kind} at the rod`);
  }
});

test('a rod in the air says nothing, and one on silent iron only what a hand does', () => {
  const voice = new Rod(RATE);
  voice.set({ touch: 0, notes: [note('growl')] });
  const out = new Float32Array(RATE);
  voice.render([out], RATE);
  assert.ok(out.subarray(RATE / 2).every((v) => v === 0));
  const hand = rms(atBlade(null));
  assert.ok(hand > -80 && hand < -45, `${hand.toFixed(1)} dB`);
});

/** Milliseconds between the first sound of each beat and the moment the crank asked for it. */
function errors(x: Float32Array, times: readonly number[]): number[] {
  return times.map((t) => {
    const from = Math.max(0, Math.round((t - 0.008) * RATE));
    const part = x.subarray(from, Math.round((t + 0.008) * RATE));
    const top = part.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
    return ((from + part.findIndex((v) => Math.abs(v) >= 0.25 * top)) / RATE - t) * 1000;
  });
}

test('beats fall within two milliseconds of the crank, also while it races and slows', () => {
  for (const cause of ['tappet_loose', 'manifold_leak']) {
    const { run } = brokenCar(cause, 'cold');
    const take = play(fork(run), 5, {
      alone: true, rod: () => 'head', keep: ({ kind, beats: [first] }) => kind === 'tick' && first!.loud > 0.15,
      cue: (t, car) => { Object.assign(car.live.wheel, { wish: 'rev', aim: t < 1.5 ? 1100 : t < 3 ? 2600 : 1500 }); },
    });
    const { phase } = take.log[400]!.s.noises.find(({ kind, loud }) => kind === 'tick' && loud > 0.15)!;
    const times = beats(take.log, (s) => s.crank / 2, phase).filter((t) => t > 0.05 && t < 4.9);
    assert.ok(times.length > 50);
    const air = new Float32Array(take.rod.length);
    for (const { sound } of take.air) for (let i = 0; i < air.length; i++) air[i] = air[i]! + sound[i]!;
    for (const [where, x] of [['air', air], ['rod', take.rod]] as const) {
      const worst = Math.max(...errors(x, times).map(Math.abs));
      assert.ok(worst < 2, `${cause}, ${where}: ${worst.toFixed(2)} ms`);
    }
  }
});

test('whatever turns is heard turning: blows, balls, teeth and scrapes sit where the machine has them', () => {
  for (const kind of ['knock', 'rattle', 'miss', 'growl', 'hum', 'whine', 'scrape'] as const) {
    const { off } = rhythm(kind, RATE);
    assert.ok(Math.abs(off) < 2, `${kind}: ${off.toFixed(2)} ms`);
  }
});

test('three ticks and two bearings can be told apart in at least two ways, at their own metal', () => {
  const at = (cause: string, node: NodeId) => signature(cause, node, RATE);
  const ticks = [at('tappet_loose', 'rocker'), at('manifold_leak', 'manifold'), at('lead_cracked', 'plugs')] as const;
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) {
    const ways = spread(ticks[a], ticks[b]);
    assert.ok(ways.length >= 2, `${a}/${b}: ${ways.join(', ')}`);
  }
  const ways = spread(at('pump_bearing', 'pump'), at('alt_bearing', 'alternator'));
  assert.ok(ways.length >= 2, `bearings: ${ways.join(', ')}`);
});

test('at the rod it gets louder and clearer the more the metal hands on', () => {
  for (const cause of ['tappet_loose', 'alt_bearing', 'manifold_leak']) {
    const { run } = brokenCar(cause, 'cold');
    const loudest = signals(run).noises.reduce((a, b) => (b.loud > a.loud ? b : a));
    const reach = run.plan.reach.get(loudest.at)!;
    const places = [...reach].sort((a, b) => b[1] - a[1]).filter(([, share], i, all) => share > 0.25 && (i === 0 || share < all[i - 1]![1] - 0.05));
    assert.ok(places.length >= 4 && places[0]![0] === loudest.at);
    const found = places.map(([node]) => numbers(play(fork(run), 1.5, { alone: true, rod: () => node, keep: ({ kind, beats: [b] }) => kind === loudest.kind && b!.loud > 0.15 }).rod, RATE));
    for (let i = 1; i < found.length; i++) {
      assert.ok(found[i]!.rms < found[i - 1]!.rms - 0.5, `${cause}: ${places.map(([node], k) => `${node} ${found[k]!.rms.toFixed(0)}`).join(', ')}`);
    }
    assert.ok(found[0]!.rms - found[1]!.rms > 4, `${cause}: one step away is plainly less`);
    assert.ok(found[0]!.centre > found.at(-1)!.centre * 1.4, `${cause}: ${found.map(({ centre }) => centre.toFixed(0)).join(' ')} Hz`);
  }
  assert.ok(clear(1) > 8000 && clear(0.5) < 3000);
});

test('on the right spot the fault is all you hear, in the air it is only one thing among many', () => {
  for (const [cause, node] of [['tappet_loose', 'rocker'], ['alt_bearing', 'alternator'], ['manifold_leak', 'manifold']] as const) {
    const { run } = brokenCar(cause, 'cold');
    const loudest = signals(run).noises.reduce((a, b) => (b.loud > a.loud ? b : a));
    const own = (kind: string, loud: number): boolean => kind === loudest.kind && loud > 0.15;
    const mono = (sides: readonly Float32Array[]): Float32Array => sides[0]!.map((v, i) => (v + sides[1]![i]!) / 2);
    const margin = (withRod: boolean): number => {
      const rod = (): NodeId | null => (withRod ? node : null);
      const fault = play(fork(run), 2, { rod, alone: true, keep: ({ kind, beats: [b] }) => own(kind, b!.loud) });
      const rest = play(fork(run), 2, { rod, keep: ({ kind, beats: [b] }) => !own(kind, b!.loud) });
      return sticksOut(mono(heard(fault, RATE, withRod)), mono(heard(rest, RATE, withRod)), RATE);
    };
    const [air, iron] = [margin(false), margin(true)];
    assert.ok(air > 3, `${cause} in the air: ${air.toFixed(1)} dB`);
    assert.ok(iron > air + 6, `${cause}: ${air.toFixed(1)} dB in the air, ${iron.toFixed(1)} dB at the rod`);
  }
});

test('the rod goes from one place to the next without a click', () => {
  const { run } = brokenCar('alt_bearing', 'cold');
  const times = Array.from({ length: 16 }, (_, k) => 0.5 + k * 0.25);
  // A quarter of a second is nearly seven strokes of this engine, so one time in eight most changes fall on
  // a stroke, and that isn't a click. A click would be there wherever in its beat the engine is.
  const found = [0, 0.03, 0.06, 0.09, 0.12].map((later) => {
    const own = fork(run);
    live(own, later);
    const { rod } = play(own, 4.6, { alone: true, rod: (t) => (Math.floor(t / 0.25) % 2 === 0 ? 'pump' : 'alternator') });
    return seams(rod, RATE, times);
  }).sort((a, b) => a - b);
  // It lifts off first: the moment of the change is quieter than what is around it.
  assert.ok(found[2]! < 2.5, `${found.map((one) => one.toFixed(1)).join(' ')} dB`);
});

const one = (more: Partial<Heard>): Heard =>
  ({ id: 'x', kind: 'tick', at: 'rocker', sync: 'cam', phase: 0, rate: 1, hz: 8, loud: 0.5, bright: 0.5, rough: 0.2, ...more });
const sound = (run: CarRun, noises: Heard[]): Signals => ({ ...signals(run), noises });

test('one voice for one thing: four blowing ports are four beats, two bearings are two notes', () => {
  const { run } = brokenCar('tappet_loose', 'cold');
  const ports = [1, 2, 3, 4].map((n) => one({ id: `blow_${n}`, at: 'manifold', phase: n / 4 }));
  const bearings = ['alternator', 'water_pump'].map((slot) => one({ id: `bearing_${slot}`, kind: 'growl', sync: 'belt', at: slot === 'alternator' ? slot : 'pump', rate: 5 }));
  const groups = new Listener().gather(sound(run, [...ports, ...bearings]), 0);
  assert.deepEqual(groups.map(({ note: { beats: list } }) => list.length), [4, 1, 1]);
});

test('something that happens once strikes once, and again when it swells again', () => {
  const { run } = brokenCar('tappet_loose', 'cold');
  const listener = new Listener();
  const strikes = [0.6, 0.5, 0.4, 0.3, 0.6, 0.5].map((loud) =>
    listener.gather(sound(run, [one({ id: 'pop', kind: 'pop', sync: 'event', rate: 0, loud })]), 0)[0]!.note.strike);
  assert.deepEqual(strikes, [1, 1, 1, 1, 2, 2]);
});

test('a starter that chatters clicks as often as its magnet does', () => {
  const { run, options } = brokenCar('clamp_dirty', 'cold');
  const listener = new Listener();
  const { log } = play(run, 3, { ...options, alone: true });
  let [strikes, closes, before] = [0, 0, 0];
  log.forEach(({ s }, i) => {
    const hz = s.noises.find(({ id }) => id === 'magnet')?.hz;
    if (hz !== undefined) {
      if (hz > before + 0.3) closes++;
      before = hz;
    }
    if (i % 2 === 1) strikes = Math.max(strikes, ...listener.gather(s, 0).filter(({ note: n }) => n.kind === 'tick').map(({ note: n }) => n.strike));
  });
  assert.ok(closes > 12 && Math.abs(strikes - closes) <= 1, `${strikes} strikes, ${closes} times closed`);
});

test('seats go to the loudest, and are not fought over', () => {
  const seats = new Seats(2);
  const seat = (all: Record<string, number>) => [...seats.seat(Object.entries(all).map(([key, heard]) => ({ key, heard })))];
  assert.deepEqual(seat({ a: 0.5, b: 0.4, c: 0.3 }), ['a', 'b']);
  assert.deepEqual(seat({ a: 0.5, b: 0.4, c: 0.45 }), ['a', 'b'], 'a little louder is not enough');
  assert.deepEqual(seat({ a: 0.5, b: 0.4, c: 0.9 }), ['a', null], 'the seat is left to ring out');
  for (let i = 0; i < 15; i++) seat({ a: 0.5, b: 0.4, c: 0.9 });
  assert.deepEqual(seat({ a: 0.5, b: 0.4, c: 0.9 }), ['a', 'c']);
});

test('nothing sounds twice, and nothing names what is broken', () => {
  const { run } = brokenCar('manifold_leak', 'cold');
  const now = signals(run);
  const engine = engineOf(now, {}, 0);
  assert.ok(!engine.gap?.some((gap) => gap > 0) && !engine.lash?.some((lash) => lash > 0));
  const air = new InAir(run).hear(now, [0, 1.6, -1], 0);
  const iron = new InIron(run).hear(now, 'manifold', 0);
  assert.ok(air.some(({ note: n }) => n !== null) && iron.notes.some((n) => n !== null));
  for (const n of [...air.map(({ note: n }) => n), ...iron.notes]) {
    if (n) assert.ok(Object.values(n).every((value) => typeof value !== 'string' || (KINDS as readonly string[]).includes(value) || ['push', 'breath'].includes(value)));
  }
});
