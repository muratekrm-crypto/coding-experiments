import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIR_OUTPUTS } from '../../src/audio/dsp/air.ts';
import { MACHINES } from '../../src/audio/dsp/air-machines.ts';
import { Rand } from '../../src/audio/dsp/core.ts';
import { SHOP_EVENTS, composeShop, tubeTries } from '../../src/audio/dsp/hit-shop.ts';
import type { ShopArgs, ShopEvent } from '../../src/audio/dsp/hit-shop.ts';
import { FLOWS, VESSELS, columnHz } from '../../src/audio/dsp/liquid-recipes.ts';
import type { FlowId } from '../../src/audio/dsp/liquid-recipes.ts';
import { Foley } from '../../src/audio/foley.ts';
import type { AudioGraph } from '../../src/audio/graph.ts';
import { Surroundings, arrive, indoors, placeOf, traffic } from '../../src/audio/room.ts';
import type { Around } from '../../src/audio/room.ts';
import { Street } from '../../src/audio/street.ts';
import type { Who } from '../../src/audio/street.ts';
import { HABITS, HOMES, bustle } from '../../src/audio/street-habits.ts';
import { VOICES } from '../../src/audio/worklet/voices.ts';
import type { VoiceKind, VoiceParams } from '../../src/audio/worklet/voices.ts';
import type { Voice } from '../../src/audio/dsp/core.ts';
import { band, centre, clicks, dB, spectrum } from '../../tools/audio/analyse.ts';
import { mono } from '../../tools/audio/gait.ts';
import { live, short } from '../../tools/audio/live.ts';
import { cost } from '../../tools/audio/perform.ts';
import { bands, clumps, loops, twins } from '../../tools/audio/repeats.ts';

const RATE = 48000;

/** One voice, told sixty times a second; all its outputs, or the first one alone. */
function hear<K extends VoiceKind>(kind: K, tell: (t: number) => Partial<VoiceParams[K]>, seconds: number): Float32Array[] {
  const voice = VOICES[kind].make(RATE) as Voice<object>;
  const length = Math.ceil((seconds * RATE) / 128) * 128;
  const out = voice.outputs.map(() => new Float32Array(length));
  let next = 0;
  for (let at = 0; at < length; at += 128) {
    if (at / RATE >= next) {
      voice.set(tell(next));
      next += 1 / 60;
    }
    voice.render(out.map((x) => x.subarray(at, at + 128)), 128);
  }
  return out;
}
const one = <K extends VoiceKind>(kind: K, tell: (t: number) => Partial<VoiceParams[K]>, seconds: number): Float32Array => hear(kind, tell, seconds)[0]!;

function play<E extends ShopEvent>(event: E, args: ShopArgs<E>, seed = 1, seconds = 1.5): Float32Array {
  const phrases = [{ id: 1, ...composeShop(event, new Rand(seed * 7919), ...args) }];
  return one('hit', () => ({ phrases }), seconds);
}

const rms = (x: Float32Array): number => dB(x.reduce((sum, v) => sum + v * v, 0) / x.length);
const peak = (x: Float32Array): number => x.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
const colour = (x: Float32Array): number => centre(spectrum(x, RATE, 4096));
const part = (x: Float32Array, from: number, to: number): Float32Array => x.subarray(Math.round(from * RATE), Math.round(to * RATE));
const fine = (x: Float32Array): boolean => x.every((v) => Number.isFinite(v) && Math.abs(v) < 1);

test('a bigger drop is louder and lower, and no drop is like the one before', () => {
  const drop = (size: number): Float32Array => one('liquid', () => ({ drops: Array.from({ length: 6 }, (_, k) => ({ id: k + 1, size, at: k * 0.5 })) }), 3);
  const [small, big] = [drop(2), drop(6)];
  assert.ok(rms(big) > rms(small) + 6, `${rms(small)} ${rms(big)}`);
  assert.ok(colour(big) < colour(small) * 0.8, `${colour(small)} ${colour(big)}`);
  const levels = [0, 1, 2, 3, 4, 5].map((k) => rms(part(big, k * 0.5, k * 0.5 + 0.4)).toFixed(3));
  assert.equal(new Set(levels).size, 6);
});

test('the note of a vessel climbs as it fills', () => {
  for (const into of ['glass', 'bucket', 'radiator'] as const) {
    assert.ok(columnHz(VESSELS[into], 0.9) > columnHz(VESSELS[into], 0.1) * 1.5, into);
  }
  const poured = one('liquid', (t) => ({ kind: 'pour' as const, flow: 0.4, fill: t / 5, into: 'glass' as const, thick: 0 }), 5);
  const [early, late] = [spectrum(part(poured, 0.3, 1.3), RATE), spectrum(part(poured, 3.9, 4.9), RATE)];
  const above = (s: typeof early): number => band(s, 2200, 3600) / band(s, 900, 1600);
  assert.ok(above(late) > above(early) * 1.5, `${above(early)} ${above(late)}`);
});

test('oil is slower and darker than water', () => {
  const pour = (thick: number): Float32Array => part(one('liquid', () => ({ kind: 'pour' as const, flow: 0.6, fill: 0.4, into: 'engine' as const, thick }), 2.5), 0.4, 2.5);
  assert.ok(colour(pour(1)) < colour(pour(0)) * 0.6);
});

test('air: a wider hole is lower, more pressure is louder', () => {
  const hiss = (force: number, size: number): Float32Array => part(one('air', () => ({ kind: 'hiss' as const, force, size }), 1.2), 0.3, 1.2);
  assert.ok(rms(hiss(0.8, 2)) > rms(hiss(0.2, 2)) + 6);
  assert.ok(colour(hiss(0.5, 8)) < colour(hiss(0.5, 1)) * 0.8, `${colour(hiss(0.5, 1))} ${colour(hiss(0.5, 8))}`);
});

test('the compressor sighs when it stops', () => {
  const x = one('motor', (t) => ({ kind: 'compressor' as const, on: t < 2.5, load: 0.8 }), 7);
  const treble = (from: number, to: number): number => dB(band(spectrum(part(x, from, to), RATE, 2048), 2500, 9000));
  assert.ok(treble(2.52, 2.65) > treble(2, 2.4) + 10);
  assert.ok(rms(part(x, 6, 7)) < -80);
});

test('what is told every frame ends by itself when nobody tells it any more', () => {
  const stop = <P>(params: P) => (t: number): Partial<P> => (t < 0.8 ? params : {});
  for (const kind of Object.keys(FLOWS) as FlowId[]) {
    const x = one('liquid', stop({ kind, flow: 0.7, fill: 0.5 }), 3);
    assert.ok(rms(part(x, 0.3, 0.8)) > -62, `${kind} is there: ${rms(part(x, 0.3, 0.8))}`);
    assert.ok(rms(part(x, 2.7, 3)) < -90, `${kind} is gone: ${rms(part(x, 2.7, 3))}`);
  }
  for (const kind of ['hiss', 'steam', 'gun', 'breath', 'fire'] as const) {
    const x = one('air', stop({ kind, force: 0.7, size: 3 }), 3);
    assert.ok(rms(part(x, 0.3, 0.8)) > -62, `${kind} is there`);
    assert.ok(rms(part(x, 2.7, 3)) < -90, `${kind} is gone`);
  }
});

test('no two of the same event are the same, and all of them end', () => {
  for (const event of SHOP_EVENTS) {
    const [a, b] = [1, 2].map((seed) => play(event, [] as never, seed, 9));
    assert.ok(fine(a!) && peak(a!) < 0.5, event);
    assert.ok(rms(part(a!, 0, 0.6)) > -75, `${event} can be heard: ${rms(part(a!, 0, 0.6))}`);
    assert.notDeepEqual(a!.subarray(0, RATE / 2), b!.subarray(0, RATE / 2), event);
    assert.ok(rms(part(a!, 8.6, 9)) < -80, `${event} ends: ${rms(part(a!, 8.6, 9))}`);
  }
});

test('force can be heard: doors, bonnet, shutter, steps', () => {
  const louder = <E extends ShopEvent>(event: E, soft: ShopArgs<E>, hard: ShopArgs<E>, by: number): void => {
    const level = (args: ShopArgs<E>): number => [1, 2, 3].reduce((sum, seed) => sum + rms(play(event, args, seed)) / 3, 0);
    assert.ok(level(hard) > level(soft) + by, `${event}: ${level(soft)} ${level(hard)}`);
  };
  louder('bonnet.drop', [0.05], [1], 8);
  louder('shutter.land', [0.1], [1], 4);
  louder('car.shut', [0.1, 0.5], [1, 0.5], 4);
  louder('door.shut', [0.1], [1], 4);
  louder('step', ['concrete', 0.1], ['concrete', 1], 3);
  assert.ok(tubeTries(1) > tubeTries(0));
});

test('a worn out car door rattles where a good one only thuds', () => {
  const rattle = (good: number): number => {
    const s = spectrum(play('car.shut', [0.6, good], 3), RATE);
    return dB(band(s, 700, 6000)) - dB(band(s, 40, 300));
  };
  assert.ok(rattle(0) > rattle(1) + 5, `${rattle(0)} ${rattle(1)}`);
});

test('every kind of ground sounds like itself', () => {
  const tint = (ground: ShopArgs<'step'>[0]): number => [1, 2, 3, 4].reduce((sum, seed) => sum + colour(play('step', [ground, 0.5], seed, 0.6)) / 4, 0);
  assert.ok(tint('grit') > tint('concrete'));
  assert.ok(tint('snow') > 1.3 * tint('metal') || tint('metal') > 1.3 * tint('snow'));
});

test('the shutter makes noise when it moves, and only then', () => {
  const x = one('shutter', (t) => ({ open: t < 1 ? 1 : t < 3 ? 1.5 - t / 2 : 0, worn: 0.7 }), 5);
  assert.ok(rms(part(x, 0, 0.9)) < -100);
  assert.ok(rms(part(x, 1.3, 2.8)) > -40);
  assert.ok(rms(part(x, 4.5, 5)) < -80);
  // Another one is looked at: nothing has moved.
  assert.ok(peak(one('shutter', (t) => ({ open: t < 0.5 ? 1 : 0 }), 1)) < 1e-6);
});

test('rain grows from single drops to a roar, and the eaves go on when it is over', () => {
  const roof = (rain: number): Float32Array => part(one('rain', () => ({ rain, wet: 1 }), 5), 3, 5);
  const [drizzle, steady, burst] = [0.04, 0.4, 1].map(roof);
  assert.ok(rms(steady!) > rms(drizzle!) + 8 && rms(burst!) > rms(steady!) + 6, [drizzle, steady, burst].map((x) => rms(x!)).join());
  const crest = (x: Float32Array): number => 20 * Math.log10(peak(x)) - rms(x);
  assert.ok(crest(drizzle!) > crest(burst!) + 8, 'drops can be counted at first');
  const after = hear('rain', (t) => ({ rain: t < 2 ? 0.5 : 0, ...(t < 0.1 && { wet: 1 }) }), 14);
  assert.ok(rms(part(after[0]!, 12, 14)) < -90);
  assert.ok(rms(part(after[4]!, 12, 14)) > -60);
});

test('nonsense breaks nothing', () => {
  const odd = [NaN, Infinity, -Infinity, -5, 1e9, undefined];
  let k = 0;
  const next = (): never => odd[k++ % odd.length] as never;
  const voices: { [K in VoiceKind]?: () => Partial<VoiceParams[K]> } = {
    liquid: () => ({ kind: 'pour', flow: next(), fill: next(), thick: next(), drops: [{ id: k + 1, size: next(), at: next(), much: next() }] }),
    air: () => ({ kind: 'steam', force: next(), size: next() }),
    motor: () => ({ kind: 'moped', on: true, speed: next(), load: next() }),
    shutter: () => ({ open: next(), worn: next() }),
    bed: () => ({ road: next(), wind: next(), leaves: next(), dry: next(), crickets: next(), open: next(), bright: next(), loud: next(), gap: next() }),
    rain: () => ({ rain: next(), roof: next(), tarp: next(), street: next(), bright: next(), wet: next() }),
    far: () => ({ machine: 'car', on: true, speed: next(), load: next(), bright: next(), loud: next(), echo: next(), songs: [{ id: k + 1, cries: [{ at: next(), level: next(), attack: next(), release: next(), line: [[0, next()], [0.2, next()]] }] }] }),
  };
  for (const [kind, tell] of Object.entries(voices) as [VoiceKind, () => object][]) {
    for (const x of hear(kind, tell, 1.5)) assert.ok(x.every((v) => Number.isFinite(v) && Math.abs(v) < 8), kind);
  }
  for (const event of SHOP_EVENTS) assert.ok(fine(play(event, [NaN, Infinity, -3] as never, 1, 0.5)), event);
});

test('walls dull, the door opens it up', () => {
  const beater = HOMES.panel;
  const open = { shutter: 1, dark: 0, back: 0, snow: 0 };
  const deep = arrive([0.3, 1.6, -5], beater, open);
  const door = arrive([0.3, 1.6, 4.6], beater, open);
  const out = arrive([0.3, 1.6, 8], beater, open);
  const shut = arrive([0.3, 1.6, 4.6], beater, { ...open, shutter: 0 });
  assert.ok(deep.bright < door.bright && door.bright < out.bright, [deep, door, out].map(({ bright }) => bright).join());
  assert.ok(deep.loud < door.loud && door.loud <= out.loud);
  assert.ok(shut.bright < 1200 && dB(shut.loud ** 2) < dB(door.loud ** 2) - 8, JSON.stringify(shut));
  assert.ok(deep.spot[2] > 0, 'it comes from the door and not through the wall');
  // One step through the door is no leap.
  let last = arrive([0.3, 1.6, 4.5], beater, open);
  for (let z = 4.55; z < 5.6; z += 0.05) {
    const now = arrive([0.3, 1.6, z], beater, open);
    assert.ok(Math.abs(dB(now.loud ** 2) - dB(last.loud ** 2)) < 2.5 && now.bright / last.bright < 1.9, `${z}: ${JSON.stringify([last, now])}`);
    last = now;
  }
  assert.ok(arrive([0, 1.6, 8], beater, { ...open, snow: 1 }).bright < 0.4 * out.bright, 'snow takes the treble');
  assert.ok(indoors([0, 1, 0]) && indoors([-4, 1, 1]) && !indoors([0, 1, 7]) && !indoors([12, 1, 4]) && !indoors([-4, 1, -5]));
  assert.equal(placeOf([0, 1, 7]), 'outside');
});

/** The street without a sound, as fast as it goes: who did what, over so many minutes. */
function town(around: Partial<Around>, minutes: number, { pace = 0, seed = 1 } = {}): { t: number; who: Who; what: string }[] {
  const deaf = { state: 'running', voice: () => ({ set() {}, move() {}, level() {}, stop() {} }) } as unknown as AudioGraph;
  const room = new Surroundings(deaf);
  room.set(around);
  const list: { t: number; who: Who; what: string }[] = [];
  let t = 0;
  const street = new Street(deaf, room, { seed, heard: (who, what) => list.push({ t, who, what }) });
  const from = room.now.hour;
  for (; t < minutes * 60; t += 1 / 30) {
    room.set({ hour: from + (t / 60) * pace });
    room.tick(1 / 30, [0.3, 1.6, 4]);
    street.tick(1 / 30);
  }
  return list;
}
const count = (list: { who: Who }[], ...who: Who[]): number => list.filter((one) => who.includes(one.who)).length;

test('hours, days and the weather decide who is there', () => {
  const work = town({ hour: 10.4 }, 25);
  for (const who of ['panel', 'tyres', 'lathe', 'cars', 'moped', 'tea', 'dice', 'birds', 'dogs', 'calls', 'walkers'] as const) assert.ok(count(work, who) > 0, who);
  assert.equal(count(work, 'broom', 'shutters', 'tin', 'crows', 'mosque.1'), 0);
  const sunday = town({ hour: 10.4, day: 6 }, 25);
  assert.equal(count(sunday, 'panel', 'tyres', 'lathe', 'minibus', 'calls'), 0);
  const night = town({ hour: 23, wind: 0.8 }, 25);
  assert.equal(count(night, 'panel', 'tyres', 'lathe', 'birds', 'calls', 'tea', 'dice'), 0);
  assert.ok(count(night, 'tin') > 5 && night.some(({ what }) => what === 'watchman') && count(night, 'dogs') > 0);
  const wet = town({ hour: 10.4, rain: 0.9 }, 25);
  assert.ok(count(wet, 'birds') === 0 && count(wet, 'panel') > 20, 'sparrows hide, hammers don\'t');
  assert.ok(count(town({ hour: 10.4, month: 1, celsius: -3, snow: 1 }, 25), 'crows') > 0);
  assert.ok(traffic({ hour: 3, day: 1 }) < 0.4 * traffic({ hour: 8.3, day: 1 }));
  assert.ok(bustle({ hour: 12.8, day: 4 }) < 0.7 * bustle({ hour: 12.8, day: 1 }), 'on Fridays they are away longer');
});

test('the panel beater works in groups, tires, and stops when the tea comes', () => {
  const list = town({ hour: 9.6 }, 60, { seed: 3 });
  const goes = list.filter(({ who, what }) => who === 'panel' && what.endsWith('blows'));
  const usual = goes.filter(({ what }) => /^[45] /.test(what)).length;
  assert.ok(usual > goes.length * 0.45, `${usual} of ${goes.length}`);
  const gaps = goes.slice(1).map(({ t }, k) => t - goes[k]!.t);
  assert.ok(gaps.filter((gap) => gap > 40).length >= 3, 'he rests');
  const trays = list.filter(({ who, what }) => who === 'tea' && what === 'full tray');
  assert.ok(trays.length > 0);
  // The way of the tray takes him some twenty seconds, and the glass a while longer.
  for (const { t } of trays) assert.ok(!goes.some((go) => go.t > t + 35 && go.t < t + 65), `at ${t}`);
});

test('in the morning the shutters go up one after the other, and in the evening they come down', () => {
  const morning = town({ hour: 7.6 }, 15, { pace: 0.1 }).filter(({ who }) => who === 'shutters');
  assert.equal(morning.length, 5);
  assert.ok(morning.every(({ what }) => what === 'goes up'));
  const evening = town({ hour: 18 }, 15, { pace: 0.1 }).filter(({ who }) => who === 'shutters');
  assert.equal(evening.length, 5);
  assert.ok(evening.every(({ what }) => what === 'comes down'));
  assert.equal(count(town({ hour: 12 }, 2), 'shutters'), 0, 'whoever comes at noon finds them open');
});

test('the far call to prayer comes at its hours, not every time, and stops the hammers', () => {
  let heard = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const list = town({ hour: 12.75, month: 9 }, 4, { pace: 0.05, seed });
    const first = list.find(({ who }) => who === 'mosque.1');
    if (!first) continue;
    heard++;
    const last = list.findLast(({ who }) => who.startsWith('mosque'))!;
    assert.ok(!list.some(({ t, who }) => t > first.t + 6 && t < Math.min(last.t, first.t + 75) && (who === 'panel' || who === 'dice' || who === 'calls')), `seed ${seed}`);
  }
  assert.ok(heard >= 4 && heard < 12, `${heard} of 12`);
  assert.equal(count(town({ hour: 14 }, 20, { pace: 0.02 }), 'mosque.1', 'mosque.2', 'mosque.3'), 0);
});

test('a bang sends the sparrows off', () => {
  const deaf = { state: 'running', voice: () => ({ set() {}, move() {}, level() {}, stop() {} }) } as unknown as AudioGraph;
  const room = new Surroundings(deaf);
  room.set({ hour: 7.3 });
  const chirps: number[] = [];
  let t = 0;
  const street = new Street(deaf, room, { heard: (who) => { if (who === 'birds') chirps.push(t); } });
  for (; t < 600; t += 1 / 30) {
    if (Math.abs(t - 300) < 1 / 60) street.startle();
    street.tick(1 / 30);
  }
  assert.ok(chirps.length > 20);
  assert.ok(!chirps.some((at) => at > 300 && at < 320));
});

test('somebody who drives off content says so twice, however much is going on in the street', () => {
  const cries: { at: number; what: readonly { at: number }[] }[] = [];
  let t = 0;
  const graph = {
    state: 'running',
    voice: () => ({ set: ({ songs }: { songs?: readonly { cries: readonly { at: number }[] }[] }) => { const last = songs?.at(-1); if (last) cries.push({ at: t, what: last.cries }); }, move() {}, level() {}, stop() {} }),
  } as unknown as AudioGraph;
  for (const seed of [1, 2, 3, 4]) {
    const room = new Surroundings(graph);
    room.set({ hour: 8.2 });
    const said: string[] = [];
    const street = new Street(graph, room, { seed, heard: (who, what) => { if (who === 'customer') said.push(what); } });
    for (let k = 0; k < 40 * 30; k++, t += 1 / 30) street.tick(1 / 30);
    for (let k = 0; k < 6; k++) {
      cries.length = 0;
      street.toot([21, 0.6, 9]);
      assert.equal(cries.length, 1, `seed ${seed}, ${k}`);
      assert.equal(new Set(cries[0]!.what.map(({ at }) => at)).size, 2, 'two presses, no more and no less');
      for (let i = 0; i < 90; i++, t += 1 / 30) street.tick(1 / 30);
    }
    assert.deepEqual(said, Array(6).fill('toots'));
  }
});

test('the compressor of the shop starts when air was used, and never while somebody listens', () => {
  const told: boolean[] = [];
  const graph = { state: 'running', voice: (kind: string) => ({ set: (p: { kind?: string; on?: boolean }) => { if (kind === 'motor' && p.kind === 'compressor') told.push(p.on!); }, move() {}, level() {}, stop() {} }) } as unknown as AudioGraph;
  const room = new Surroundings(graph);
  const pass = (seconds: number): void => { for (let k = 0; k < seconds * 20; k++) room.tick(0.05, [0, 1.6, 0]); };
  room.set({ compressor: true, rod: true });
  room.use(60);
  pass(5);
  assert.ok(!room.pumping);
  room.set({ rod: false });
  pass(5);
  assert.ok(room.pumping);
  pass(200);
  assert.ok(!room.pumping, 'it is full');
  assert.deepEqual([told[0], told.at(-1)], [true, false]);
});

test('ten minutes of street: alive, no loop, quiet enough to talk over, no clicks', () => {
  // At a lower rate, or this would take all day. What matters here lies far below 8 kHz.
  const { channels, events, rate } = live({ seconds: 600, rate: 16000, around: { hour: 10.2 }, seed: 5, ear: 'door' });
  const sound = mono(channels);
  const rows = bands(sound, rate);
  const looped = rows.map((row) => row.map((_, i) => row[i % 1200]!));
  const { alike, after } = loops(rows);
  assert.ok(alike < 0.35, `like itself after ${after} s: ${alike}`);
  assert.ok(loops(looped).alike > 0.8, 'a loop would be found');
  const twin = twins(rows);
  assert.ok(twin.alike < 0.95 && twins(looped).alike > 0.98, JSON.stringify(twin));
  assert.ok(clumps(events.map(({ t }) => t), 600) > 1, 'things come in clusters');
  const times = events.map(({ t }) => t);
  assert.ok(Math.max(...times.slice(1).map((t, k) => t - times[k]!)) > 5, 'and there are gaps');
  const loud = short(channels, rate);
  const at = (p: number): number => loud[Math.floor(p * (loud.length - 1))]!;
  assert.ok(at(0.5) > -58 && at(0.5) < -40, `half the time below ${at(0.5)} LUFS`);
  assert.ok(at(0.95) - at(0.5) < 14 && at(1) < -28, `${at(0.95)} ${at(1)}`);
  assert.ok(peak(sound) < 0.35);
});

test('nothing tears at the full rate either', () => {
  const { channels, rate } = live({ seconds: 25, around: { hour: 10.4, tubes: 1, compressor: true, wind: 0.6 }, seed: 5, ear: 'shop' });
  // Sparks and single drops count as clicks, and are meant to; so there is no fire and no rain here.
  assert.deepEqual(clicks(mono(channels), rate), []);
});

test('everything steps back for the engine', () => {
  const level = (around: Partial<Around>): number => {
    const { channels, rate } = live({ seconds: 12, rate: 16000, around: { hour: 10.4, rain: 0.3, ...around }, seed: 4, ear: 'shop' });
    return rms(mono(channels.map((x) => x.subarray(3 * rate))));
  };
  const [usual, engine] = [level({}), level({ engine: 0.8 })];
  assert.ok(engine < usual - 4, `${usual} ${engine}`);
});

test('the hands can ask for all of it', () => {
  const heard: string[] = [];
  const told = new Map<string, number>();
  const graph = { state: 'running', voice: (kind: string) => ({ set: () => told.set(kind, (told.get(kind) ?? 0) + 1), move() {}, level() {}, stop() {} }) } as unknown as AudioGraph;
  let now = 0;
  const foley = new Foley(graph, { heard: (event) => heard.push(event), clock: () => (now += 5) });
  foley.liquid.drip(4, 'water');
  foley.liquid.drip(4, 'tin');
  foley.liquid.splash(0.5);
  foley.liquid.pour(0.5, 0.2);
  foley.liquid.gurgle(0.5);
  foley.liquid.gush(0.8);
  foley.liquid.boil(1);
  foley.liquid.tap(0.5);
  foley.tea.pour(0.2, 0.5);
  for (let k = 0; k < 90; k++) foley.tea.stir(1);
  foley.air.hiss(2);
  foley.air.steam(1);
  foley.air.gun(1);
  foley.air.breath(0.5, true);
  foley.shutter.move(0.5);
  foley.shutter.land();
  foley.shutter.stop();
  foley.bonnet.latch();
  foley.bonnet.lift(0.4);
  foley.bonnet.stay();
  foley.bonnet.drop(1);
  foley.carDoor.open();
  foley.carDoor.shut();
  foley.door.open();
  foley.door.shut();
  foley.drawer.slide(0.5);
  foley.drawer.shut();
  foley.stove.door();
  foley.stove.log();
  assert.equal(foley.light.tube(1), tubeTries(1));
  foley.light.switch();
  foley.jack.pump();
  foley.jack.down();
  foley.chair(0.4);
  foley.chalk.draw(0.5);
  foley.chalk.tap();
  foley.paper.tear(0.6);
  foley.paper.snap();
  foley.step('wet');
  for (const kind of ['liquid', 'air', 'shutter', 'hit', 'rub']) assert.ok(told.has(kind), kind);
  assert.ok(heard.includes('part.pop') && heard.includes('tea.spoon'), 'the hose bangs, and the spoon meets the glass');
  // What only the street does isn't asked for by hands.
  const street = ['panel', 'tray', 'dice', 'broom', 'lid', 'clatter'];
  for (const event of SHOP_EVENTS) if (!street.includes(event)) assert.ok(heard.includes(event), event);
});

test('every habit goes on for as long as anybody listens', () => {
  assert.equal(Object.keys(HABITS).length, 20);
  assert.ok(town({ hour: 5, wind: 0.6 }, 90, { pace: 0.2 }).at(-1)!.t > 80 * 60);
  assert.equal(AIR_OUTPUTS.length, 1);
  assert.ok(Object.keys(MACHINES).length >= 7);
});

test('a day of rain with a busy street costs less than 6 % of a core', () => {
  // Three mouths at once is what the busiest hour comes to on average, see tools/audio/street.ts.
  const rain = cost('rain', { rain: 0.6, wet: 1 });
  const bed = cost('bed', { road: 0.7, wind: 0.5, leaves: 1 });
  const car = cost('far', { machine: 'car', on: true, speed: 0.5, load: 1 });
  const all = rain + bed + 3 * car;
  // Other work on the same machine makes everything look dearer; the engine tells by how much.
  const slow = Math.max(1, cost('engine', { rpm: 3000, load: 0.5 }) / 5);
  assert.ok(all / slow < 6, `rain ${rain}, bed ${bed}, a mouth ${car}, machine ${slow}`);
});
