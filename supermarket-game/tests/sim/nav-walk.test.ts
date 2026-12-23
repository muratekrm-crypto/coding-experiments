/** How people walk: smoothly, on the right, past each other, and politely. */
import { describe, expect, it } from 'vitest';
import type { StartPiece } from '../../src/data/types';
import { turnBetween } from '../../src/shared/heading';
import { hasArrived, walkingTime } from '../../src/sim/nav/ask';
import { startPreset } from '../../src/test/presets';
import { aisle, arrivals, bodyOf, deepest, play, put, send, shopWith } from './nav-helpers';
import { must } from './shop-helpers';

describe('somebody who is sent to a shelf', () => {
  it('walks there as people do, and looks at it', () => {
    const sim = startPreset('slice');
    const id = put(sim, 6.5, 2.2, { heading: Math.PI / 2, pace: 1.3 });
    const goal = { to: 'slot', slot: '3:1:0' } as const;
    const expected = walkingTime(sim, id, goal);
    send(sim, id, goal);
    let [heading, speed, x, z] = [Math.PI / 2, 0, 6.5, 2.2];
    const events = play(sim, 300, (all) => arrivals(all).length > 0, () => {
      const body = bodyOf(sim, id);
      // No jumps: 200 degrees in a second at most, and half a second to get going or to stop.
      expect(Math.abs(turnBetween(heading, body.heading))).toBeLessThan(0.36);
      expect(Math.abs(body.speed - speed)).toBeLessThan(0.3);
      expect(Math.hypot(body.x - x, body.z - z)).toBeCloseTo(body.speed / 10, 2);
      if (body.gait === 'walk') expect(Math.abs(turnBetween(body.heading, body.course))).toBeLessThan(0.3);
      ({ heading, speed, x, z } = body);
    });
    const seconds = events.at(-1)!.tick / 10;
    expect(seconds).toBeGreaterThan(expected * 0.85);
    expect(seconds).toBeLessThan(expected + 3.5);
    expect(hasArrived(sim, id)).toBe(true);
    // Shelf 3 is on the back wall, from x 1 to 2.
    expect(Math.abs(turnBetween(heading, Math.PI))).toBeLessThan(0.6);
    expect(z).toBeGreaterThan(-5.3);
    expect(z).toBeLessThan(-4.8);
    expect(x).toBeGreaterThan(1);
    expect(x).toBeLessThan(2);
  });

  it('stands beside those who are there already, and waits when there is no room left', () => {
    const sim = startPreset('slice');
    const ids = [0, 1, 2, 3].map((i) => put(sim, 4 + i * 0.7, -1.4));
    for (const id of ids) send(sim, id, { to: 'slot', slot: '3:1:0' });
    const events = play(sim, 400, (all) => all.some(({ type }) => type === 'walk.failed'), () => expect(deepest(sim)).toBeLessThan(0.1));
    expect(arrivals(events)).toHaveLength(3);
    const waits = events.filter(({ type }) => type === 'walk.blocked' || type === 'walk.failed');
    expect(waits.slice(-2)).toMatchObject([{ type: 'walk.blocked', reason: 'taken' }, { type: 'walk.failed', reason: 'taken' }]);
  });

  it('is told why it cannot get there', () => {
    const sim = startPreset('slice');
    const id = put(sim, 5, -1.5);
    const rack = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'storage_rack')!.id;
    const cases = [[{ to: 'side', piece: rack }, 'unreachable'], [{ to: 'slot', slot: '99:0:0' }, 'gone'], [{ to: 'queue', piece: 2 }, 'gone'], [{ to: 'body', body: 99 }, 'gone']] as const;
    for (const [goal, reason] of cases) {
      send(sim, id, goal);
      expect(play(sim, 10, (all) => all.length > 0)).toMatchObject([{ type: 'walk.failed', id, goal, reason }]);
      expect(hasArrived(sim, id)).toBe(false);
    }
    expect(sim.do({ type: 'body.walk', id: 99, goal: { to: 'away' } })).toMatchObject({ ok: false, reason: 'bad_value' });
    expect(sim.do({ type: 'body.walk', id, goal: { to: 'away' }, pace: 0 })).toMatchObject({ ok: false, reason: 'bad_value' });
  });

  it('stops and turns when asked to', () => {
    const sim = startPreset('slice');
    const id = put(sim, 5, 2.2);
    send(sim, id, { to: 'away' });
    play(sim, 30, () => bodyOf(sim, id).speed > 1);
    must(sim, { type: 'body.stop', id });
    const { x, z } = bodyOf(sim, id);
    play(sim, 30, () => bodyOf(sim, id).speed === 0);
    expect(Math.hypot(bodyOf(sim, id).x - x, bodyOf(sim, id).z - z)).toBeLessThan(0.8);
    must(sim, { type: 'body.turn', id, heading: 1 });
    play(sim, 30, () => Math.abs(bodyOf(sim, id).heading - 1) < 0.05 && bodyOf(sim, id).speed === 0);
  });

  it('finds somebody who walks on', () => {
    const sim = startPreset('slice');
    const [other, id] = [put(sim, 4, 1.2, { pace: 0.8 }), put(sim, 9, 1.2, { pace: 1.4 })];
    send(sim, id, { to: 'body', body: other });
    send(sim, other, { to: 'point', x: -4, z: 1.2 });
    play(sim, 200, (all) => arrivals(all).includes(id));
    expect(Math.hypot(bodyOf(sim, other).x - bodyOf(sim, id).x, bodyOf(sim, other).z - bodyOf(sim, id).z)).toBeLessThan(1.5);
  });
});

describe('two who meet', () => {
  /** One comes from each end of an aisle. The first one may push a pram. */
  function meet(width: number, radius = 0.28) {
    const sim = shopWith(aisle(width));
    const middle = 1 + width / 2;
    const [down, up] = [put(sim, middle, -0.8, { heading: Math.PI, radius }), put(sim, middle, -5.2)];
    send(sim, down, { to: 'point', x: middle, z: -5.2 });
    send(sim, up, { to: 'point', x: middle, z: -0.8 });
    let squeezed = false;
    let side = 0;
    const events = play(sim, 200, (all) => arrivals(all).length === 2, () => {
      const [a, b] = [bodyOf(sim, down), bodyOf(sim, up)];
      squeezed ||= a.gait === 'squeeze' || b.gait === 'squeeze';
      if (Math.abs(a.z - b.z) < 0.1) side = a.x - b.x;
      expect(deepest(sim)).toBeLessThan(0.1);
    });
    return { squeezed, side, seconds: events.at(-1)!.tick / 10 };
  }

  it('each keep to the right in an aisle of a metre and a half', () => {
    // Whoever walks towards −z has the right hand at +x.
    const { squeezed, side, seconds } = meet(1.5);
    expect(squeezed).toBe(false);
    expect(side).toBeGreaterThan(0.5);
    expect(seconds).toBeLessThan(6.5);
  });

  it('turn their shoulders in an aisle of a metre', () => {
    const { squeezed, side, seconds } = meet(1);
    expect(squeezed).toBe(true);
    expect(side).toBeGreaterThan(0.35);
    expect(seconds).toBeLessThan(8);
  });

  it('get past somebody who stands there, one after the other', () => {
    // There is no other way to the back of the shop.
    const wall = [3.5, 4.5, 5.5, 6.5, 7.5].map((x): StartPiece => ({ kind: 'low_aisle_shelf', x, z: -2 }));
    const sim = shopWith([...aisle(1), ...wall]);
    put(sim, 1.3, -3, { heading: -Math.PI / 2 });
    const [down, up] = [put(sim, 1.5, -0.8, { heading: Math.PI }), put(sim, 1.5, -5.2)];
    send(sim, down, { to: 'point', x: 1.5, z: -5.2 });
    send(sim, up, { to: 'point', x: 1.5, z: -0.8 });
    let wasInside = false;
    const events = play(sim, 200, (all) => arrivals(all).length === 2, () => {
      expect(deepest(sim)).toBeLessThan(0.1);
      wasInside ||= bodyOf(sim, down).x < 2 && Math.abs(bodyOf(sim, down).z + 3) < 0.3;
    });
    expect(wasInside).toBe(true);
    // Alone it takes five seconds.
    expect(events.at(-1)!.tick).toBeLessThan(150);
  });

  it('do not both fit with a pram: one goes back', () => {
    expect(meet(1, 0.5).seconds).toBeLessThan(16);
  });
});

describe('the player in the way', () => {
  it('is asked to let people through, and they go on when that is possible', () => {
    // The other end of the aisle is closed.
    const sim = shopWith([...aisle(1), { kind: 'low_aisle_shelf', x: 1.5, z: -5 }], [], false);
    const stand = (x: number, z: number) => must(sim, { type: 'player.pose', x, z, heading: 0, pitch: 0, crouched: false });
    stand(1.5, -2.6);
    // Wheels cannot squeeze past.
    const id = put(sim, 1.5, -0.8, { heading: Math.PI, radius: 0.5 });
    send(sim, id, { to: 'point', x: 1.5, z: -3.5 });
    const events = play(sim, 80, (all) => all.some(({ type }) => type === 'walk.excused'), () => {
      const { x, z } = bodyOf(sim, id);
      expect(Math.hypot(x - 1.5, z + 2.6)).toBeGreaterThan(0.7);
    });
    expect(events.at(-1)).toMatchObject({ id, to: 0 });
    expect(bodyOf(sim, id).waitsFor).toBe(0);
    expect(bodyOf(sim, id).speed).toBeLessThan(0.05);
    stand(4.5, -5.4);
    play(sim, 200, (all) => arrivals(all).includes(id));
  });

  it('is walked round where there is room', () => {
    const sim = startPreset('slice', { bot: false });
    must(sim, { type: 'player.pose', x: 0, z: 1.5, heading: 0, pitch: 0, crouched: false });
    const id = put(sim, 4, 1.5, { heading: -Math.PI / 2 });
    send(sim, id, { to: 'point', x: -4, z: 1.5 });
    let nearest = 9;
    const events = play(sim, 120, (all) => arrivals(all).length > 0, () => {
      nearest = Math.min(nearest, Math.hypot(bodyOf(sim, id).x, bodyOf(sim, id).z - 1.5));
    });
    expect(nearest).toBeGreaterThan(0.5);
    expect(events.at(-1)!.tick).toBeLessThan(90);
  });
});
