import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { AudioGraph } from '../../src/audio/graph.ts';
import { engineParams, squealParams } from '../../src/audio/dsp/engine-signals.ts';
import { distanceGain } from '../../src/audio/worklet/levels.ts';
import { Limiter, PLACES, Room } from '../../src/audio/worklet/room.ts';
import type { PlaceId } from '../../src/audio/worklet/room.ts';
import { VOICES } from '../../src/audio/worklet/voices.ts';
import type { VoiceKind } from '../../src/audio/worklet/voices.ts';
import { numbers, seams } from '../../tools/audio/analyse.ts';

const RATE = 48000;
const world = globalThis as { AudioContext?: unknown };

afterEach(() => { delete world.AudioContext; });

/** Everything a game does with sound, in the order nobody planned for. */
function useAll(graph: AudioGraph): void {
  const voice = graph.voice('engine', { spots: { exhaust: [0, 0, 3] } });
  voice.set({ rpm: 800 });
  voice.move('exhaust', [1, 0, 3]);
  voice.move('block', [0, 1, 0]);
  voice.move('no such output', [0, 0, 0]);
  voice.level(0.5);
  graph.listen([0, 1.6, 0], [0, 0, -1]);
  graph.place('cabin');
  graph.volume(0.4);
  graph.level('music', 0);
  graph.pause(true);
  graph.pause(false);
  assert.equal(graph.latency, 0);
  assert.equal(graph.tap, null);
  voice.stop();
}

test('without any sound on this machine everything still works, silently', async () => {
  const graph = new AudioGraph();
  assert.equal(graph.state, 'locked');
  useAll(graph);
  assert.equal(await graph.unlock(), false);
  assert.equal(graph.state, 'none');
  useAll(graph);
});

test('turning the engine down turns the rod down with it, and nothing else', () => {
  const graph = new AudioGraph();
  const three = ['engine', 'rod', 'street'] as const;
  const before = three.map((bus) => graph.loudness(bus));
  graph.level('engine', 0.25);
  assert.deepEqual(three.map((bus, i) => graph.loudness(bus) / before[i]!), [0.25, 0.25, 1]);
});

test('a browser that refuses is no reason to stop either', async () => {
  let closed = 0;
  // An AudioContext, but no AudioWorklet in it.
  world.AudioContext = class {
    state = 'suspended';
    resume(): Promise<void> { return Promise.reject(new Error('not allowed')); }
    close(): Promise<void> { closed++; return Promise.resolve(); }
  };
  const graph = new AudioGraph();
  assert.equal(await graph.unlock(), false);
  assert.equal(closed, 1);
  useAll(graph);
  world.AudioContext = class { constructor() { throw new Error('too many'); } };
  assert.equal(await graph.unlock(), false);
});

test('every registered voice does what it promises', () => {
  for (const kind of Object.keys(VOICES) as VoiceKind[]) {
    const { outputs, make } = VOICES[kind];
    const voice = make(RATE);
    assert.deepEqual([...voice.outputs], [...outputs], kind);
    const out = outputs.map(() => new Float32Array(256).fill(0.25));
    voice.render(out, 256);
    for (const x of out) assert.ok(x.every((v) => v === 0.25), `${kind} adds to the buffer, and nothing before it is told to`);
  }
});

test('the limiter lets quiet sound through and holds every peak', () => {
  const length = RATE;
  const quiet = Float32Array.from({ length }, (_, i) => 0.5 * Math.sin(i * 0.05));
  const [a, b] = [quiet.slice(), quiet.slice()];
  new Limiter(RATE).render(a, b, length);
  const late = Math.round(0.002 * RATE);
  for (let i = late; i < length; i += 97) assert.ok(Math.abs(a[i]! - quiet[i - late]!) < 1e-6);

  const loud = Float32Array.from({ length }, (_, i) => (i % 9000 < 400 ? 4 : 0.3) * Math.sin(i * 0.3));
  const [l, r] = [loud.slice(), loud.map((v) => -v)];
  new Limiter(RATE).render(l, r, length);
  assert.ok(Math.max(numbers(l, RATE).peak, numbers(r, RATE).peak) <= 20 * Math.log10(Limiter.CEILING) + 0.01);
});

test('rooms die away in their own time, and changing them is not heard as a click', () => {
  const tail = (place: PlaceId): number => {
    const room = new Room(RATE);
    room.set(place);
    const length = RATE * 2;
    const input = new Float32Array(length);
    const [left, right] = [new Float32Array(length), new Float32Array(length)];
    room.render(input, left, right, RATE / 2);
    input[0] = 1;
    room.render(input, left, right, length);
    const level = (x: Float32Array, t: number) => numbers(x.subarray(t * RATE, (t + 0.05) * RATE), RATE).rms;
    assert.ok(level(left, 1.9) < -80, `${place} ends`);
    return level(left, 0.15);
  };
  assert.ok(tail('shop') > tail('cabin') + 30);
  assert.deepEqual(Object.keys(PLACES), ['shop', 'cabin', 'outside']);

  const room = new Room(RATE);
  const length = RATE * 8;
  const input = Float32Array.from({ length }, (_, i) => 0.3 * Math.sin(i * 0.02));
  const [left, right] = [new Float32Array(length), new Float32Array(length)];
  const times: number[] = [];
  const places = Object.keys(PLACES) as PlaceId[];
  for (let at = 0; at < length; at += 128) {
    if (at % 24064 === 0 && at > 0) {
      room.set(places[times.length % 3]!);
      times.push(at / RATE);
    }
    const part = (x: Float32Array) => x.subarray(at, at + 128);
    room.render(part(input), part(left), part(right), 128);
  }
  // A pure tone hides nothing, so this is as strict as it gets.
  assert.ok(seams(left, RATE, times.slice(0, -1)) < 12);
});

test('far away is quieter, and never louder than close by', () => {
  assert.equal(distanceGain(0.2), 1);
  assert.ok(distanceGain(4) < distanceGain(2));
});

test('signals of the simulation become parameters', () => {
  const signals = {
    rpm: 1200, crank: 1.9, cyl: [{ push: 1 }, { push: 0 }, { push: 0.8 }, { push: 1 }], throttle: 0.2, load: -0.3,
    noises: [{ kind: 'tick', loud: 0.9, rough: 0.1 }, { kind: 'squeal', loud: 0.4, rough: 0.7 }, { kind: 'squeal', loud: 0.2, rough: 0 }],
  };
  const engine = engineParams(signals, { hole: 0.5 }, 0.05);
  assert.deepEqual(engine.push, [1, 0, 0.8, 1]);
  assert.ok(Math.abs(engine.crank! - 0.9) < 1e-9);
  assert.equal(engine.load, 0);
  assert.equal(engine.hole, 0.5);
  const belt = squealParams(signals, { wet: 0.3 });
  assert.deepEqual([belt.slip, belt.rough, belt.wet], [0.4, 0.7, 0.3]);
  assert.equal(squealParams({ ...signals, noises: [] }).slip, 0);
});
