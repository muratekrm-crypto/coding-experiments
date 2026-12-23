import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARACTERS, Engine } from '../../src/audio/dsp/engine.ts';
import type { CharacterId, EngineParams } from '../../src/audio/dsp/engine.ts';
import { gait, mono } from '../../tools/audio/gait.ts';
import type { Gait } from '../../tools/audio/gait.ts';
import { mixdown } from '../../tools/audio/mix.ts';
import type { EarId } from '../../tools/audio/mix.ts';
import { perform } from '../../tools/audio/perform.ts';
import { SCENES, steady } from '../../tools/audio/scenes.ts';

const RATE = 48000;

/** How an engine held at one speed walks, heard from somewhere around the car. */
function walk(rpm: number, params: Partial<EngineParams> = {}, ear: EarId = 'bonnet', seconds = 8): Gait {
  return gait(mono(mixdown(perform(steady('', '', rpm, params, seconds), RATE), RATE, { ear })), RATE, rpm);
}

/** Depths from low to high in words, for when a test fails. */
const say = ({ depths, hole }: Gait) =>
  `${depths.map(({ firing, limp: l }) => `${firing.toFixed(2)}/${l.toFixed(2)}`).join(' ')}, hole ${hole.toFixed(2)}`;

const DEAD = { push: [1, 1, 0, 1] };

test('a healthy idle putters evenly', () => {
  for (const rpm of [750, 800, 850, 900]) {
    // Every push differs a little, and in a short take that alone looks like a slight limp.
    const at = walk(rpm, {}, 'bonnet', 24);
    for (const { firing, limp: lame } of at.depths) {
      assert.ok(firing >= 0.5, `${rpm}: ${say(at)}`);
      assert.ok(lame <= 0.07, `${rpm}: ${say(at)}`);
    }
    // Even, but no sewing machine.
    assert.ok(at.hole > 0.01 && at.hole < 0.1, `${rpm}: ${say(at)}`);
  }
});

test('a dead cylinder leaves a hole anybody can hear, at the bonnet, from behind and from the seat', () => {
  // In small steps, each cylinder in turn: at some speeds the pipes fill the hole more than at others.
  for (let i = 0; i <= 15; i++) {
    const rpm = 750 + i * 10;
    const dead = i % 4;
    const front = walk(rpm, { push: [0, 1, 2, 3].map((k) => (k === dead ? 0 : 1)) });
    assert.ok(front.depths.every((d) => d.limp >= 0.22), `cylinder ${dead + 1}, ${rpm}: ${say(front)}`);
    assert.ok(front.hole >= 0.3, `cylinder ${dead + 1}, ${rpm}: ${say(front)}`);
  }
  for (const ear of ['behind', 'seat'] as const) {
    const at = walk(800, DEAD, ear);
    assert.ok(at.depths[0]!.limp >= 0.35, `${ear}: ${say(at)}`);
    assert.ok(at.hole >= 0.3, `${ear}: ${say(at)}`);
  }
});

test('it limps just as much on a car that is driven', () => {
  const driven = SCENES.find(({ name }) => name === 'dead-cylinder');
  assert.ok(driven);
  const sound = mono(mixdown(perform({ ...driven, seconds: 14 }, RATE), RATE)).subarray(5 * RATE);
  const at = gait(sound, RATE, 787);
  assert.ok(at.depths.every((d) => d.limp >= 0.22) && at.hole >= 0.3, say(at));
});

test('the limp is still clear at 1,500', () => {
  const [good, bad] = [walk(1500, { load: 0.3 }), walk(1500, { ...DEAD, load: 0.3 })];
  assert.ok(good.depths.every((d) => d.limp <= 0.07), say(good));
  assert.ok(bad.depths[0]!.limp >= 0.22 && bad.depths[1]!.limp >= 0.18, say(bad));
});

test('every character limps', () => {
  for (const character of Object.keys(CHARACTERS) as CharacterId[]) {
    const at = walk(800, { ...DEAD, character });
    assert.ok(at.depths[0]!.limp >= 0.22 && at.depths[1]!.limp >= 0.22, `${character}: ${say(at)}`);
  }
});

test('a blowing port and a loose tappet beat once per cycle, up where they belong', () => {
  const port = walk(850, { gap: [0, 0.7, 0, 0] });
  assert.ok(port.depths[2]!.limp >= 0.3, `port: ${say(port)}`);
  const tappet = walk(850, { lash: [0, 0, 0, 0.8, 0, 0, 0, 0] });
  assert.ok(tappet.depths[2]!.limp >= 0.3, `tappet: ${say(tappet)}`);
  assert.ok(tappet.depths[0]!.limp < 0.1, `a tappet doesn't rob the engine of its push: ${say(tappet)}`);
});

/** Times between one firing and the next, after cylinders 1, 3, 4 and 2, against their average. */
function spacing(push: readonly number[], swing: number): number[] {
  const engine = new Engine(RATE);
  const out = engine.outputs.map(() => new Float32Array(16));
  const fired: number[] = [];
  let sent = 0;
  let last = 0;
  for (let at = 0; at < RATE * 12; at += 16) {
    const rpm = 800 * (1 + swing * Math.sin(Math.PI * (sent - 0.7)));
    if (at % (RATE / 60) < 16) engine.set({ rpm, crank: sent, push });
    engine.render(out, 16);
    sent = (sent + (rpm / 60) * (16 / RATE)) % 2;
    if (Math.floor(engine.crank * 2) !== Math.floor(last * 2) && at > RATE * 4) {
      // Only whole cycles, beginning with cylinder 1.
      if (fired.length > 0 || engine.crank < 0.5) fired.push(at / RATE);
    }
    last = engine.crank;
  }
  const gaps = [0, 0, 0, 0];
  const cycles = Math.floor((fired.length - 1) / 4);
  for (let i = 0; i < cycles * 4; i++) gaps[i % 4] = gaps[i % 4]! + (fired[i + 1]! - fired[i]!) / cycles;
  const mean = gaps.reduce((a, b) => a + b, 0) / 4;
  return gaps.map((gap) => gap / mean);
}

test('the crank limps with a dead cylinder, and a limp in the simulation\'s crank does not add to it', () => {
  const uneven = (gaps: number[]) => Math.max(...gaps) - Math.min(...gaps);
  const healthy = uneven(spacing([1, 1, 1, 1], 0));
  assert.ok(healthy < 0.01, `healthy: ${healthy.toFixed(3)}`);
  const own = spacing(DEAD.push, 0);
  assert.ok(uneven(own) > 0.06 && uneven(own) < 0.16, `dead: ${own.map((g) => g.toFixed(3)).join(' ')}`);
  for (const swing of [0.1, -0.1]) {
    const both = spacing(DEAD.push, swing);
    assert.ok(both.every((gap, i) => Math.abs(gap - own[i]!) < 0.03), `${swing}: ${both.map((g) => g.toFixed(3)).join(' ')}`);
  }
});
