/** Room for two: where people stand who come to the same shelf, with elbows and baskets, and how they get past each other with them. */
import { describe, expect, it } from 'vitest';
import { fitTogether, goesAcross, takeMover, type Stand } from '../../src/sim/nav/mover';
import { openLine } from '../../src/sim/nav/queues';
import type { Scene } from '../../src/sim/nav/scene';
import type { Sim } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { aisle, arrivals, bodyOf, play, put, send, shopWith } from './nav-helpers';
import { lineOf, standsAt } from '../../src/sim/nav/ask';

const stand = (x: number, z: number, heading: number, laden = true, radius = 0.28): Stand => ({ x, z, heading, laden, radius });
const BACK = Math.PI;
const basket = { left: { kind: 'basket' as const, goods: [] }, right: null };

/** Whether these stand so that no elbow and no basket of one of them is in the other. */
function allFit(sim: Sim, ids: number[]): boolean {
  const stands = ids.map((id) => {
    const { x, z, heading, radius, hands } = bodyOf(sim, id);
    // They stand within two centimetres of the place they chose.
    return stand(x, z, heading, hands.left?.kind === 'basket', radius - 0.02);
  });
  return stands.every((a, i) => stands.slice(i + 1).every((b) => fitTogether(a, b)));
}

describe('two who stand beside each other', () => {
  it('need room for their shoulders, and more on the side where a basket hangs', () => {
    // Both look at a shelf in the direction of −z: the left arm is at +x... of the one, and beside the right one of the other.
    expect(fitTogether(stand(0, 0, BACK, false), stand(0.55, 0, BACK, false))).toBe(false);
    expect(fitTogether(stand(0, 0, BACK, false), stand(0.62, 0, BACK, false))).toBe(true);
    expect(fitTogether(stand(0, 0, BACK), stand(-0.62, 0, BACK, false))).toBe(false);
    expect(fitTogether(stand(0, 0, BACK), stand(0.62, 0, BACK, false))).toBe(true);
    // Two baskets between two people.
    expect(fitTogether(stand(0, 0, 0), stand(0.66, 0, BACK))).toBe(false);
    expect(fitTogether(stand(0, 0, 0), stand(-0.75, 0, BACK))).toBe(true);
  });

  it('do not know on which side a basket will be of somebody who has not turned yet', () => {
    expect(fitTogether(stand(0, 0, BACK), { ...stand(0.62, 0, 0), heading: null })).toBe(true);
  });

  it('do not reach past each other', () => {
    const me = { x: 0, z: 0 };
    expect(goesAcross(me, { x: 0.9, z: -0.4 }, { x: 0.5, z: -0.2, radius: 0.28 })).toBe(true);
    expect(goesAcross(me, { x: 0.9, z: -0.4 }, { x: 0.5, z: 0.4, radius: 0.28 })).toBe(false);
    // Behind their back.
    expect(goesAcross(me, { x: 0.9, z: -0.4 }, { x: -0.5, z: 0.2, radius: 0.28 })).toBe(false);
  });
});

describe('people with baskets', () => {
  it('who come to the same slot stand beside each other, and each of them can reach it', () => {
    const sim = shopWith([{ kind: 'wall_shelf', x: 2.5, z: -5.75 }, { kind: 'wall_shelf', x: 3.5, z: -5.75 }]);
    const ids = [put(sim, 2, -3.5, { hands: basket }), put(sim, 3.4, -3.5, { hands: basket })];
    for (const id of ids) send(sim, id, { to: 'slot', slot: '3:3:1' });
    play(sim, 150, (all) => ids.every((id) => arrivals(all).includes(id)));
    play(sim, 60, () => ids.every((id) => bodyOf(sim, id).speed === 0));
    expect(allFit(sim, ids)).toBe(true);
    for (const id of ids) expect(Math.hypot(bodyOf(sim, id).x - 2.75, bodyOf(sim, id).z + 5.5)).toBeLessThan(1.1);
  });

  it('who want to look along a shelf before which somebody stands look over their shoulder, or from beside them', () => {
    const sim = shopWith([{ kind: 'wall_shelf', x: 2.5, z: -5.75 }]);
    const place = { to: 'point', x: 2.5, z: -4.55, heading: BACK } as const;
    const ids = [put(sim, 2.5, -4.55, { heading: BACK, hands: basket }), put(sim, 2.5, -2, { hands: basket }), put(sim, 4.5, -3, { hands: basket })];
    send(sim, ids[0]!, place);
    play(sim, 20, (all) => arrivals(all).includes(ids[0]!));
    for (const id of ids.slice(1)) send(sim, id, place);
    play(sim, 200, (all) => ids.slice(1).every((id) => arrivals(all).includes(id)));
    play(sim, 60, () => ids.every((id) => bodyOf(sim, id).speed === 0));
    expect(allFit(sim, ids)).toBe(true);
    for (const id of ids) {
      const { x, z, heading } = bodyOf(sim, id);
      expect(Math.hypot(x - 2.5, z + 4.55)).toBeLessThan(1.25);
      expect(Math.cos(heading)).toBeLessThan(-0.95);
    }
  });

  it('get past each other in an aisle of a metre and a half, and leave each other some air', () => {
    const sim = shopWith(aisle(1.5));
    const [down, up] = [put(sim, 1.75, -0.5, { heading: BACK, hands: basket }), put(sim, 1.75, -5.4, { hands: basket })];
    send(sim, down, { to: 'point', x: 1.75, z: -5.4, pass: true });
    send(sim, up, { to: 'point', x: 1.75, z: -0.5, pass: true });
    let nearest = Infinity;
    play(sim, 120, (all) => [down, up].every((id) => arrivals(all).includes(id)), () => {
      nearest = Math.min(nearest, Math.hypot(bodyOf(sim, down).x - bodyOf(sim, up).x, bodyOf(sim, down).z - bodyOf(sim, up).z));
    });
    // Shoulder to shoulder they would be 0.56 m apart.
    expect(nearest).toBeGreaterThan(0.66);
  });
});

describe('prams', () => {
  /** The corner behind the low shelf: 1.5 m wide on one side of it, 1 m behind it, and a dead end for whoever stands in it. */
  const corner = [
    ...[0.5, 1.5, 2.5, 3.5].map((x) => ({ kind: 'wall_shelf' as const, x, z: -5.75 })),
    ...[-3.5, -2.5, -1.5].map((z) => ({ kind: 'wall_shelf' as const, x: 0.25, z, rot: 1 as const })),
    ...[-4, -3].map((z) => ({ kind: 'low_aisle_shelf' as const, x: 2.25, z, rot: 1 as const })),
  ];

  it('that meet in a corner, two on the way in and two on the way out, all get where they want to', () => {
    const sim = shopWith(corner);
    const ways = [
      [[0.45, -4.44], [1.45, -1.5]], [[1.18, -4.54], [3.5, -4.55]], [[1.33, -3.83], [0.5, -4.55]], [[1.82, -5.08], [1.38, -2.6]],
    ] as const;
    // Behind the last one others stand at the shelf, so that nobody can go back.
    for (const x of [2.6, 3.3]) put(sim, x, -4.95, { heading: BACK });
    const ids = ways.map(([[x, z]]) => put(sim, x, z, { radius: 0.5 }));
    ids.forEach((id, i) => send(sim, id, { to: 'point', x: ways[i]![1][0], z: ways[i]![1][1] }));
    play(sim, 200, (all) => ids.every((id) => arrivals(all).includes(id)));
  });

  it('that were tipped up to get to the counter find a place there for all their wheels', () => {
    for (const [from, x, wait] of [[5.4, 5.7, 40], [5.8, 5.7, 25], [6.2, 5.85, 40], [6.2, 6, 40]] as const) {
      const sim = startPreset('slice', { bot: true, seed: 1 });
      const pram = put(sim, from, -1.4, { radius: 0.5, heading: BACK });
      for (let i = 0; i < 70; i++) sim.tick();
      const other = put(sim, x, -2.7, { heading: BACK });
      for (let i = 0; i < 65; i++) sim.tick();
      send(sim, pram, { to: 'queue', piece: 1 });
      // Somebody stands so close to the front that there is no getting past them on all wheels, and goes then.
      play(sim, wait, () => sim.state.tick >= 135 + wait);
      send(sim, other, { to: 'away' });
      play(sim, 200, () => standsAt(sim, 1, 0) === pram);
    }
  });

  it('that are first in line step back once for those who want past, and then go to the till', () => {
    const sim = startPreset('slice', { bot: true, seed: 1 });
    // Somebody stands before the till who does not mean to go.
    put(sim, 6.13, -3, { heading: BACK });
    const pram = put(sim, 4.2, -2.6, { radius: 0.5 });
    send(sim, pram, { to: 'queue', piece: 1 });
    play(sim, 100, () => lineOf(sim, 1).includes(pram));
    const { state } = sim;
    const letOut = () => {
      const body = bodyOf(sim, pram);
      const mover = Object.assign(takeMover(0, pram, body.x, body.z, body.radius), { body, walk: state.walking.walks[pram], inLine: 0 });
      openLine({ walking: state.walking, tick: state.tick, state, floor: sim.derived.walkFloor } as Scene, mover);
      return state.walking.queues[1]?.line[0]?.far;
    };
    expect(letOut()).toBeGreaterThan(0.5);
    for (let i = 0; i < 100; i++) sim.tick();
    expect(letOut()).toBe(0);
  });

  it.each([1, 2, 3])('in a long line are in nobody\'s way: whoever has paid gets past all of them, %d', (seed) => {
    const sim = startPreset('slice', { bot: true, seed });
    const till = 1;
    const isWide = (i: number) => (i * 7 + seed * 3) % 5 < 2;
    const ids = Array.from({ length: 6 }, (_, i) => {
      const id = put(sim, 2.5, -4.2, isWide(i) ? { radius: 0.5 } : { hands: basket });
      send(sim, id, { to: 'queue', piece: till });
      play(sim, 150, () => lineOf(sim, till).includes(id) && Math.hypot(bodyOf(sim, id).x - 2.5, bodyOf(sim, id).z + 4.2) > 1);
      return id;
    });
    for (const id of ids) {
      play(sim, 200, () => standsAt(sim, till, 0) === id);
      send(sim, id, { to: 'away' });
      play(sim, 100, () => bodyOf(sim, id).z > 0.4);
    }
    expect(lineOf(sim, till)).toEqual([]);
  });
});
