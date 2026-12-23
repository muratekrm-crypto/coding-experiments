import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARACTERS, Engine } from '../../src/audio/dsp/engine.ts';
import type { CharacterId, EngineParams } from '../../src/audio/dsp/engine.ts';
import { beat, limp, loudness, numbers, seams, thirds } from '../../tools/audio/analyse.ts';
import { mixdown } from '../../tools/audio/mix.ts';
import { cost, perform } from '../../tools/audio/perform.ts';
import { SCENES, steady } from '../../tools/audio/scenes.ts';

const RATE = 48000;

const scene = (name: string) => {
  const found = SCENES.find((s) => s.name === name);
  assert.ok(found, name);
  return found;
};

/** An engine that changes its mind every tenth of a second. Returns the outputs and the moments. */
function restless(always: Partial<EngineParams>, a: Partial<EngineParams>, b: Partial<EngineParams>, seconds = 6) {
  const engine = new Engine(RATE);
  engine.set({ ...always, ...a });
  const length = Math.round((seconds + 1) * RATE);
  const out = engine.outputs.map(() => new Float32Array(length));
  const times: number[] = [];
  let next = 1.07;
  for (let at = 0; at + 128 <= length; at += 128) {
    const t = at / RATE;
    if (t > next && t < seconds + 0.8) {
      engine.set(times.length % 2 === 0 ? b : a);
      times.push(t);
      // Never in step with the engine, or every jump would meet the same piston.
      next += 0.09 + 0.05 * ((times.length * 0.618) % 1);
    }
    engine.render(out.map((x) => x.subarray(at, at + 128)), 128);
  }
  return { out, times };
}

test('fires twice per turn, and a dead cylinder makes it limp', () => {
  for (const [healthy, dead, rpm] of [['idle-800', 'dead-800', 800], ['steady-3000', 'dead-3000', 3000]] as const) {
    const [good, bad] = [healthy, dead].map((name) => beat(perform(scene(name), RATE)[0]!.sound, RATE, rpm)) as [ReturnType<typeof beat>, ReturnType<typeof beat>];
    for (const found of [good, bad]) {
      assert.ok(Math.abs(found.firing / (rpm / 30) - 1) < 0.02, `${rpm}: fires at ${found.firing} Hz`);
    }
    // Twice the crank's speed leads, as in every four-cylinder engine.
    for (const order of ['0.5', '1', '1.5', '2.5', '3', '3.5']) assert.ok(good.orders[order]! < -9, `${rpm}: order ${order}`);
    const more = limp(bad) - limp(good);
    assert.ok(more >= 12, `${rpm}: half orders rise by ${more.toFixed(1)} dB`);
  }
});

test('every character fires at the right speed and sounds like nobody else', () => {
  const ids = Object.keys(CHARACTERS) as CharacterId[];
  assert.ok(ids.length >= 7);
  const spectra = ids.map((character) => {
    const stems = perform(steady(character, '', 2000, { character, load: 0.4 }, 4), RATE);
    const { firing } = beat(stems[0]!.sound, RATE, 2000);
    assert.ok(Math.abs(firing / (2000 / 30) - 1) < 0.02, `${character}: ${firing} Hz`);
    return thirds(mixdown(stems, RATE)[0], RATE).filter(({ hz }) => hz >= 50 && hz <= 8000).map(({ db }) => db);
  });
  for (let i = 0; i < ids.length; i++) {
    for (let k = 0; k < i; k++) {
      const [a, b] = [spectra[i]!, spectra[k]!];
      const apart = Math.sqrt(a.reduce((sum, db, n) => sum + (db - b[n]!) ** 2, 0) / a.length);
      assert.ok(apart > 1.5, `${ids[i]} and ${ids[k]} are only ${apart.toFixed(1)} dB apart`);
    }
  }
});

test('levels: idle at -24 LUFS or more, floored 6 to 8 dB above it, peaks under -3 dB before the limiter', () => {
  const idle = loudness(mixdown(perform(scene('idle-800'), RATE), RATE), RATE);
  assert.ok(idle > -24 && idle < -20, `${idle.toFixed(1)} LUFS`);
  for (const [name, more] of [['full-3000', 6], ['full-5000', 8], ['blip', 0], ['manifold', 0], ['tappet', 0], ['silencer-behind', 0]] as const) {
    const { ear } = scene(name);
    const both = mixdown(perform(scene(name), RATE), RATE, { ear, limit: false });
    for (const channel of both) {
      const { peak } = numbers(channel, RATE);
      assert.ok(peak < -3, `${name}: ${peak.toFixed(1)} dB`);
    }
    const over = loudness(both, RATE) - idle;
    assert.ok(over >= more, `${name} is ${over.toFixed(1)} dB above idling`);
  }
});

test('no jump of any parameter can be heard as a click', () => {
  const none = Array<number>(8).fill(0);
  const jumps: [Partial<EngineParams>, Partial<EngineParams>][] = [
    [{ rpm: 800 }, { rpm: 5000 }], [{ throttle: 0 }, { throttle: 1 }], [{ load: 0 }, { load: 1 }], [{ spark: 0 }, { spark: 35 }],
    [{ heat: 0 }, { heat: 1 }], [{ hole: 0 }, { hole: 1 }], [{ gap: [0, 0, 0, 0] }, { gap: [1, 1, 1, 1] }],
    [{ push: [1, 1, 1, 1] }, { push: [0, 0, 1, 0] }], [{ oil: 1 }, { oil: 0 }], [{ lash: none }, { lash: none.map(() => 1) }],
    [{ hood: 0 }, { hood: 1 }], [{ fan: 0 }, { fan: 1 }], [{ range: 0 }, { range: 1 }], [{ crank: 0.1 }, { crank: 1.3 }],
    [{ character: 'saloon' }, { character: 'american' }],
  ];
  for (const [a, b] of jumps) {
    const { out, times } = restless({ rpm: 2200, load: 0.5, pops: 0 }, a, b);
    // The starter doesn't turn here, and its clunk when it does is meant to be one.
    out.slice(0, 3).forEach((x, i) => {
      const sharp = seams(x, RATE, times);
      assert.ok(sharp < 3, `${Object.keys(a)[0]}, output ${i}: ${sharp.toFixed(1)} dB sharper than the engine itself`);
    });
  }
});

test('the ear for clicks hears one', () => {
  const { out: [x], times } = restless({ rpm: 800, pops: 0 }, {}, {});
  const step = 1.5 * 10 ** (numbers(x!, RATE).rms / 20);
  for (const t of times) for (let i = 0; i < 4000; i++) x![Math.round(t * RATE) + 20 + i]! += step * Math.exp(-i / 1000);
  assert.ok(seams(x!, RATE, times) > 4);
});

test('no steady pressure, no broken numbers, whatever it is told', () => {
  const engine = new Engine(RATE);
  const out = engine.outputs.map(() => new Float32Array(RATE * 6));
  const wild: Partial<EngineParams>[] = [
    { rpm: 6500, throttle: 1, load: 1 }, { rpm: NaN, crank: Infinity, push: [NaN, -3, 9, 1] }, { rpm: 0 }, { starter: 1, rpm: 200 },
    { rpm: 9000, spark: 1000, gap: [1, 1, 1, 1], hole: 1, oil: 0, lash: [1, 1, 1, 1, 1, 1, 1, 1] }, { character: 'nobody' as CharacterId, rpm: 700 },
    { rpm: 60, starter: 0, crank: 1.99 }, { rpm: 3000, crank: NaN, push: [] },
  ];
  // Pieces of any size, as nobody promises 128.
  let at = 0;
  for (let k = 0; at + 1000 < out[0]!.length; k++) {
    if (k % 60 === 0) engine.set(wild[(k / 60) % wild.length]!);
    const n = [128, 1, 77, 64, 200, 31][k % 6]!;
    engine.render(out.map((x) => x.subarray(at, at + n)), n);
    at += n;
  }
  for (const x of out) {
    assert.ok(x.every((v) => Math.abs(v) <= 1));
    assert.ok(Math.abs(numbers(x, RATE).dc) < 0.002);
  }
});

test('follows the crank of the simulation', () => {
  const engine = new Engine(RATE);
  const out = engine.outputs.map(() => new Float32Array(128));
  let crank = 1.2;
  let worst = 0;
  for (let at = 0; at < RATE * 4; at += 128) {
    if (at % (RATE / 60) < 128) engine.set({ rpm: 850, crank });
    engine.render(out, 128);
    crank = (crank + (850 / 60) * (128 / RATE)) % 2;
    const off = Math.abs(engine.crank - crank);
    if (at > RATE * 1.5) worst = Math.max(worst, Math.min(off, 2 - off));
  }
  // A tenth of a turn is seven thousandths of a second.
  assert.ok(worst < 0.1, `${worst.toFixed(3)} turns apart`);
});

test('standing still it is silent, and after stopping it becomes so', () => {
  const [quiet] = perform({ name: '', about: '', seconds: 1, start: () => () => ({ engine: { rpm: 0 } }) }, RATE);
  assert.equal(numbers(quiet!.sound, RATE).silent, 1);
  for (const { name, sound } of perform(scene('stop'), RATE)) {
    assert.ok(numbers(sound.subarray(RATE * 4), RATE).peak < -70, name);
  }
});

test('the same script gives the same sound', () => {
  const [a, b] = [0, 1].map(() => perform(steady('', '', 1500, {}, 1), RATE)[0]!.sound);
  assert.deepEqual(a, b);
});

test('engine and belt cost little', () => {
  const engine = cost('engine', { rpm: 5000, load: 1 }, RATE);
  const belt = cost('squeal', { rpm: 1500, slip: 0.8 }, RATE);
  console.log(`engine ${engine.toFixed(1)} %, belt ${belt.toFixed(1)} % of one core`);
  // The budget is 6 on a quiet machine. The rest is room for whatever else is running here.
  assert.ok(engine + belt < 9);
});
