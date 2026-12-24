import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIR } from '../data/act2.ts';
import type { Game } from '../game.ts';
import { doughScene, DT, layerOf, only, record, stepUntil } from '../testing.ts';
import { apart } from './air.ts';

const INHALE = 0.08;
const EXHALING = 0.74;
type Spot = readonly [number, number];

/** A hand on a mouse that tells sixty times a second where it is: straight from one place to another in so many seconds, and off again. */
function swipe(game: Game, from: Spot, to: Spot, seconds: number, { at = INHALE, every = 2 } = {}): void {
  stepUntil(game, () => game.breath.phase >= at && game.breath.phase < at + 0.03);
  const n = Math.max(1, Math.round(seconds / DT));
  for (let i = 0; i <= n; i++) {
    if (i % every === 0 || i === n) game.do({ type: 'knead', x: from[0] + ((to[0] - from[0]) * i) / n, y: from[1] + ((to[1] - from[1]) * i) / n });
    if (i < n) game.step(DT);
  }
  game.do({ type: 'lift' });
}
const wait = (game: Game, seconds: number): void => {
  for (let t = 0; t < seconds; t += DT) game.step(DT);
};
const pocketAt = (x: number, y: number, share: number, parts: Record<string, number> = {}): Game => doughScene({ aboard: { regular: 6 }, parts, pockets: [{ x, y, share }] });

test('a straight drag across a pocket takes it along, however quick or slow, however big it is, and from wherever it begins', () => {
  for (const seconds of [0.1, 0.15, 0.25, 0.4, 0.7, 1, 1.5, 3]) {
    for (const share of [0.015, 0.05, 0.1]) {
      for (const [from, to] of [[0.45, 0.8], [0.35, 0.7], [0.6, 0.85]] as const) {
        const game = pocketAt(0.6, 0.5, share);
        const events = record(game);
        swipe(game, [from, 0.5], [to, 0.5], seconds);
        wait(game, 0.8);
        const out = only(events, 'pfft')[0];
        const x = game.belly!.pockets[0]?.x ?? 1;
        const what = `${seconds} s, ${share}, from ${from} to ${to}: ${out ? 'out' : x}`;
        assert.ok(out?.vent === null || x > 0.6 + 0.1, what);
        if (seconds <= 1.5) assert.ok(out?.vent === null || x > to - 0.12, what);
        assert.ok(!out || out.mine);
      }
    }
  }
});

test('it also goes back towards the cab, up and down, and it does not matter how often the mouse tells where it is', () => {
  for (const [to, side] of [[[0.3, 0.5], 'x'], [[0.55, 0.95], 'y'], [[0.55, 0.05], '-y']] as const) {
    const game = pocketAt(0.55, 0.5, 0.03);
    swipe(game, [1.1 - to[0], Math.min(0.99, Math.max(0.01, 1 - to[1]))], to, 0.3);
    wait(game, 0.6);
    const p = game.belly!.pockets[0]!;
    assert.ok(side === 'x' ? p.x < 0.42 : side === 'y' ? p.y > 0.7 : p.y < 0.3, `${side}: ${p.x}, ${p.y}`);
  }
  const ends = [1, 2, 4, 8].map((every) => {
    const game = pocketAt(0.3, 0.5, 0.04);
    swipe(game, [0.15, 0.5], [0.45, 0.5], 0.3, { every });
    wait(game, 0.8);
    return game.belly!.pockets[0]?.x ?? 1;
  });
  assert.ok(Math.max(...ends) - Math.min(...ends) < 0.12, ends.join());
});

test('a swipe is told once for each pocket, with where it goes; on the way in it flies twice as far as on the way out, and only then it is free', () => {
  const sent = (at: number, parts: Record<string, number> = {}) => {
    const game = pocketAt(0.25, 0.5, 0.04, parts);
    const events = record(game);
    swipe(game, [0.12, 0.5], [0.4, 0.5], 0.2, { at });
    const shock = game.bus.shock['knead'] ?? 0;
    wait(game, 0.7);
    const flicks = only(events, 'flick');
    assert.equal(flicks.length, 1);
    return { e: flicks[0]!, way: (game.belly!.pockets[0]?.x ?? 1) - 0.25, shock };
  };
  const [good, bad] = [sent(INHALE), sent(EXHALING)];
  assert.ok(good.e.well && !bad.e.well);
  assert.ok(good.e.dx > 0.99 && Math.abs(good.e.dy) < 0.1 && good.e.hard > 0.15 && good.e.size > 0 && good.e.to === null);
  assert.ok(bad.way > 0.08 && good.way > 1.6 * bad.way, `${good.way}, ${bad.way}`);
  assert.ok(good.shock < 0.001 && bad.shock > 0.005 && bad.shock < 0.06, `${good.shock}, ${bad.shock}`);
  // With the oven glove one need not listen.
  const glove = sent(EXHALING, { glove: 1 });
  assert.ok(glove.e.well && glove.shock < 0.001 && glove.way > 1.3 * bad.way, `${glove.way}, ${glove.shock}`);
  // A hand that only presses, or misses, sends nothing.
  const game = pocketAt(0.25, 0.5, 0.04);
  const events = record(game);
  swipe(game, [0.6, 0.5], [0.9, 0.5], 0.2);
  swipe(game, [0.24, 0.45], [0.26, 0.45], 0.4);
  assert.equal(only(events, 'flick').length, 0);
});

test('aimed about at a vent it finds the vent, and says so', () => {
  const [vent] = AIR.vents;
  for (const aside of [-0.03, 0, 0.03]) {
    const game = pocketAt(vent - 0.1, 0.45, 0.04, { vent: 1 });
    const events = record(game);
    // From the lower left to the upper right, not quite the right way.
    swipe(game, [vent - 0.19 + aside, 0.02], [vent - 0.02 + aside, 0.85], 0.25);
    wait(game, 1);
    assert.equal(only(events, 'flick')[0]?.to, 0, `${aside}`);
    assert.equal(only(events, 'pfft')[0]?.vent, 0, `${aside}`);
  }
  const door = pocketAt(0.75, 0.4, 0.04);
  const events = record(door);
  swipe(door, [0.65, 0.4], [0.85, 0.4], 0.15);
  assert.equal(only(events, 'flick')[0]!.to, -1);
  wait(door, 1);
  assert.equal(only(events, 'pfft')[0]!.vent, null);
});

test('several on the way fly together, and whatever flies stays in the walls', () => {
  const game = doughScene({ aboard: { regular: 6 }, parts: { weld: 9 }, pockets: [{ x: 0.2, y: 0.5, share: 0.02 }, { x: 0.42, y: 0.52, share: 0.02 }] });
  const events = record(game);
  swipe(game, [0.1, 0.5], [0.55, 0.5], 0.2);
  assert.equal(only(events, 'flick').length, 2);
  for (let i = 0; i < 240; i++) {
    game.step(DT);
    for (const p of layerOf(game).pockets) assert.ok(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1 && apart(0, 0, p.vx, p.vy) < 12 && p.fly >= 0);
  }
  assert.ok(layerOf(game).pockets.every((p) => p.fly === 0 && Math.hypot(p.vx, p.vy) < 0.2), 'and comes to rest');
});
