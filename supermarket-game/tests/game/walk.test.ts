/** How walking feels, in numbers: soft at the start, gliding along furniture, nowhere through and nowhere stuck. */
import { describe, expect, it } from 'vitest';
import { furniture } from '../../src/data/index';
import { createBody } from '../../src/game/camera/body';
import { isFree, nearestFree, RADIUS, roomAround } from '../../src/game/move/solids';
import { createSteps, rest, step, strideAt } from '../../src/game/move/steps';
import { createWalker, SPEED, walk, type Someone, type Walker } from '../../src/game/move/walk';
import type { Point } from '../../src/shared/grid';
import type { Turn } from '../../src/shared/grid';
import type { Floor } from '../../src/sim/nav/floor';
import type { Sim } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';

interface Track {
  me: Walker;
  /** Metres per second in each picture. */
  speeds: number[];
  path: Point[];
}

function go(floor: Floor, from: Point, wish: Point | ((seconds: number) => Point), seconds: number, { fps = 60, people = [] as Someone[], me = createWalker(from.x, from.z) } = {}): Track {
  const track: Track = { me, speeds: [], path: [] };
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    walk(me, typeof wish === 'function' ? wish(i / fps) : wish, 1 / fps, floor, people);
    track.speeds.push(me.moved * fps);
    track.path.push({ x: me.x, z: me.z });
  }
  return track;
}

const towards = (degrees: number, speed: number = SPEED.walk): Point => ({ x: Math.sin((degrees * Math.PI) / 180) * speed, z: Math.cos((degrees * Math.PI) / 180) * speed });
const last = (list: number[]) => list.at(-1) ?? Number.NaN;
const slice = () => startPreset('slice').derived.walkFloor;

/** The aisle of the slice stands on x = 1.5 to 2.5, from z = −1 to −4.5, and nothing lies on its western side. */
const EDGE = 1.5;

describe('start and stop', () => {
  it('nine tenths of the speed within a fifth of a second, and standing as soon', () => {
    const { speeds } = go(slice(), { x: 5, z: -3.2 }, (t) => (t < 0.7 ? { x: -SPEED.walk, z: 0 } : { x: 0, z: 0 }), 1.2);
    expect(last(speeds.slice(0, 12))).toBeGreaterThan(SPEED.walk * 0.88);
    expect(speeds[0]).toBeLessThan(SPEED.walk * 0.3);
    expect(speeds[41]).toBeCloseTo(SPEED.walk, 2);
    expect(speeds[42 + 14]).toBeLessThan(0.2);
    expect(last(speeds)).toBe(0);
  });

  it('a heavy carton makes the first step slow, not the way; a light one is not noticed', () => {
    const speedAfter = (load: number, pictures: number) => {
      const me = createWalker(5, -3.2);
      for (let i = 0; i < pictures; i++) walk(me, { x: -SPEED.walk, z: 0 }, 1 / 60, slice(), [], load);
      return Math.abs(me.vx);
    };
    expect(speedAfter(1, 10)).toBeLessThan(speedAfter(0, 10) * 0.65);
    expect(speedAfter(0.2, 10)).toBeGreaterThan(speedAfter(0, 10) * 0.97);
    expect(speedAfter(1, 60)).toBeGreaterThan(SPEED.walk * 0.98);
  });

  it.each([24, 30, 144, 240])('at %i pictures a second one gets to the same place as at 60', (fps) => {
    const wish = (t: number) => (t < 0.6 ? towards(225) : t < 1.4 ? towards(180) : { x: 0, z: 0 });
    const end = (rate: number) => go(slice(), { x: 4, z: -1.2 }, wish, 2, { fps: rate }).me;
    const [one, other] = [end(fps), end(60)];
    expect(Math.hypot(one.x - other.x, one.z - other.z)).toBeLessThan(0.05);
  });
});

describe('along a shelf', () => {
  it.each([5, 10, 20, 30, 45, 60, 70])('with the shoulder at %i degrees one glides, evenly', (slant) => {
    // Along −z, and more and more against the shelf.
    const { speeds, path } = go(slice(), { x: EDGE - RADIUS - 0.02, z: -1.7 }, towards(180 - slant), 0.9);
    const steady = speeds.slice(26);
    const straight = Math.cos((slant * Math.PI) / 180) * SPEED.walk;
    // Never less than geometry leaves, and a little more: a shoulder glides.
    expect(Math.min(...steady)).toBeGreaterThan(straight * 0.98);
    expect(Math.max(...steady)).toBeLessThanOrEqual(SPEED.walk + 0.01);
    expect(Math.max(...steady) - Math.min(...steady)).toBeLessThan(0.02);
    for (const { x } of path) expect(x).toBeLessThan(EDGE - RADIUS + 0.001);
  });

  it.each([45, 60, 70])('from the very end of it at %i degrees as well: nothing pulls one back round the corner', (slant) => {
    // The wall shelf begins at x = 1, and one goes along it to +x.
    for (const x of [1, 1.05, 1.1]) {
      const { speeds, me } = go(slice(), { x, z: -5.22 }, towards(90 + slant), 0.5);
      expect(speeds[18]).toBeGreaterThan(Math.cos((slant * Math.PI) / 180) * SPEED.walk);
      expect(me.x).toBeGreaterThan(x + 0.3);
    }
  });

  it('straight against it one stands still and does not drift', () => {
    const { me } = go(slice(), { x: 1, z: -2.5 }, towards(90), 1);
    expect(me.z).toBeCloseTo(-2.5, 5);
    expect(me.x).toBeCloseTo(EDGE - RADIUS, 2);
  });

  it('past the joint between two shelves nothing is felt', () => {
    const { speeds } = go(slice(), { x: EDGE - RADIUS - 0.01, z: -1.8 }, towards(160), 0.9);
    const steady = speeds.slice(20);
    for (let i = 1; i < steady.length; i++) expect(Math.abs((steady[i] ?? 0) - (steady[i - 1] ?? 0))).toBeLessThan(0.02);
  });

  it('leaves it at once', () => {
    const floor = slice();
    const { me } = go(floor, { x: 1.1, z: -2 }, towards(130), 0.6);
    const { speeds } = go(floor, me, towards(270), 0.3, { me });
    expect(last(speeds)).toBeGreaterThan(SPEED.walk * 0.9);
  });
});

describe('round corners', () => {
  it.each([0.02, 0.08, 0.15, 0.22])('whoever runs into the end of a shelf by %f m is led round it', (over) => {
    const floor = slice();
    const { me, path, speeds } = go(floor, { x: EDGE - RADIUS + over, z: -0.36 }, towards(180), 1.3);
    expect(me.z).toBeLessThan(-1.5);
    expect(Math.min(...speeds.slice(12))).toBeGreaterThan(0.5);
    for (const { x, z } of path) expect(isFree(floor, x, z, RADIUS - 0.002)).toBe(true);
  });

  it('finds the front door when a hand beside it', () => {
    const floor = slice();
    for (const miss of [-0.2, -0.1, 0, 0.1, 0.2]) expect(go(floor, { x: 5.95 + miss, z: 1.6 }, towards(180), 1.6).me.z, `${miss}`).toBeLessThan(-0.5);
  });
});

/** The free places for the player on a fine grid, connected with this one. */
function reach(floor: Floor, from: Point, isEnough: (place: Point) => boolean): boolean {
  const STEP = 0.05;
  const start = nearestFree(floor, from);
  if (!start) return false;
  const seen = new Set<number>();
  const key = (i: number, j: number) => (i + 2000) * 4000 + j + 2000;
  const queue: [number, number][] = [[0, 0]];
  seen.add(key(0, 0));
  for (let place = queue.pop(); place; place = queue.pop()) {
    const [i, j] = place;
    const at = { x: start.x + i * STEP, z: start.z + j * STEP };
    if (isEnough(at)) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = key(i + di, j + dj);
      if (seen.has(next) || !isFree(floor, at.x + di * STEP, at.z + dj * STEP, RADIUS - 0.004)) continue;
      seen.add(next);
      queue.push([i + di, j + dj]);
    }
  }
  return false;
}

describe('nowhere through, nowhere trapped', () => {
  const random = (seed: number) => () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    return (seed >>> 0) / 2 ** 32;
  };

  it.each(['day1', 'slice', 'week2', 'full_shop'])('%s: wandering about for two minutes without getting into anything', (preset) => {
    const { state, derived } = startPreset(preset);
    const floor = derived.walkFloor;
    const next = random(7);
    const start = nearestFree(floor, state.player) ?? state.player;
    const me = createWalker(start.x, start.z);
    let [heading, covered, stuck, longest] = [180, 0, 0, 0];
    for (let i = 0; i < 120 * 60; i++) {
      if (i % 50 === 0) heading = next() < 0.6 ? Math.floor(next() * 8) * 45 + (next() - 0.5) * 20 : heading + 180;
      walk(me, towards(heading, next() < 0.5 ? SPEED.walk : SPEED.hurry), 1 / 60, floor);
      covered += me.moved;
      stuck = me.moved < 0.001 ? stuck + 1 : 0;
      longest = Math.max(longest, stuck);
      if (roomAround(floor, me.x, me.z) < RADIUS - 0.002) throw new Error(`Inside something at ${me.x.toFixed(2)}, ${me.z.toFixed(2)}`);
    }
    // It only ever stands because it walks straight against something, and that ends with the next direction.
    expect(longest).toBeLessThan(160);
    expect(covered).toBeGreaterThan(100);
  });

  it('a very long picture leads through no wall', () => {
    const floor = slice();
    for (const dt of [0.1, 0.25, 0.5]) {
      const me = createWalker(1, -2.5);
      for (let i = 0; i < 6; i++) walk(me, towards(90, SPEED.hurry), dt, floor);
      expect(me.x).toBeLessThan(EDGE);
    }
  });

  it('after every change of the furniture one can walk to the street, and is moved off what was put there', () => {
    const sim: Sim = startPreset('week2', { cash: 5_000_000 });
    const next = random(3);
    const kinds = furniture.all.filter(({ stands }) => stands !== 'ceiling' && stands !== 'hung').map(({ id }) => id);
    const { player } = sim.state;
    let changes = 0;
    for (let i = 0; i < 900; i++) {
      const at = { x: Math.round(next() * 32) / 4, z: -Math.round(next() * 40) / 4, rot: Math.floor(next() * 4) as Turn };
      const pieces = Object.values(sim.state.shop.furniture);
      const piece = pieces[Math.floor(next() * pieces.length)];
      const kind = kinds[Math.floor(next() * kinds.length)];
      const isDone = piece && next() < 0.6 ? sim.do({ type: 'furniture.move', piece: piece.id, ...at }).ok : kind ? sim.do({ type: 'furniture.buy', kind, ...at }).ok : false;
      if (!isDone) continue;
      changes++;
      const floor = sim.derived.walkFloor;
      expect(reach(floor, player, ({ z }) => z > 1), `change ${changes} at ${JSON.stringify(at)}`).toBe(true);
      // And stands somewhere else for the next one.
      const free = nearestFree(floor, { x: next() * 8, z: -next() * 5.5 });
      if (free && reach(floor, free, ({ z }) => z > 1)) sim.do({ type: 'player.pose', x: free.x, z: free.z, heading: 0, pitch: 0, crouched: false });
    }
    expect(changes).toBeGreaterThan(25);
  });

  it('is pushed out, not thrown out, of a carton that lands on the toes', () => {
    const sim = startPreset('slice');
    const carton = Object.values(sim.state.shop.cartons).find(({ at }) => at.where === 'floor');
    if (carton?.at.where !== 'floor') throw new Error('No carton');
    const me = createWalker(carton.at.x + 0.1, carton.at.z + 0.05);
    const { speeds } = go(sim.derived.walkFloor, me, { x: 0, z: 0 }, 0.6, { me });
    expect(Math.max(...speeds)).toBeLessThan(2.5);
    expect(isFree(sim.derived.walkFloor, me.x, me.z, RADIUS - 0.002)).toBe(true);
    expect(last(speeds)).toBe(0);
  });
});

describe('people', () => {
  const somebody: Someone = { x: 4.5, z: -2.6, radius: 0.24 };

  it('one gets past somebody who stands there, slower and at the side', () => {
    for (const off of [-0.1, 0, 0.1]) {
      const { me, path } = go(slice(), { x: 4.5 + off, z: -1 }, towards(180), 2.4, { people: [somebody] });
      expect(me.z, `${off}`).toBeLessThan(-3.2);
      expect(Math.min(...path.map(({ x, z }) => Math.hypot(x - somebody.x, z - somebody.z)))).toBeGreaterThan(0.24);
    }
  });

  it('however fast one walks into somebody, no face comes before the eye', () => {
    for (const speed of [SPEED.walk, SPEED.hurry]) {
      for (const fps of [30, 60, 144]) {
        const { path } = go(slice(), { x: 4.5, z: -1 }, towards(180, speed), 1.4, { people: [somebody], fps });
        expect(Math.min(...path.map(({ x, z }) => Math.hypot(x - somebody.x, z - somebody.z))), `${speed} ${fps}`).toBeGreaterThan(0.35);
      }
    }
  });

  it('nobody can lock one in: with pressure one gets through a narrow aisle', () => {
    const floor = slice();
    const wall: Someone[] = [{ x: 0.5, z: -3, radius: 0.25 }, { x: 1, z: -3, radius: 0.25 }];
    const { me } = go(floor, { x: 0.75, z: -2 }, towards(180), 4, { people: wall });
    expect(me.z).toBeLessThan(-3.3);
  });
});

describe('the body under the camera', () => {
  it('a foot comes down in time with the lowest point, about twice a second at a walk', () => {
    const [steps, body] = [createSteps(), createBody()];
    const [heights, feet]: [number[], number[]] = [[], []];
    for (let i = 0; i < 240; i++) {
      if (step(steps, SPEED.walk / 60, SPEED.walk) > 0) feet.push(i);
      body.frame(1 / 60, { x: 4, z: -1 }, SPEED.walk, steps, false, true);
      heights.push(body.offset.up);
    }
    expect(feet.length / 4).toBeCloseTo(SPEED.walk / strideAt(SPEED.walk), 0);
    const foot = feet.at(-2) ?? 0;
    const around = heights.slice(foot - 8, foot + 9);
    expect(Math.abs(around.indexOf(Math.min(...around)) - 8)).toBeLessThanOrEqual(1);
    // Barely visible: under two and a half centimetres from top to bottom.
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.025);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.01);
  });

  it('knees bend within a third of a second, without going too far', () => {
    const [body, steps] = [createBody(), createSteps()];
    rest(steps);
    const heights = Array.from({ length: 40 }, () => (body.frame(1 / 60, { x: 4, z: -1 }, 0, steps, true, true), body.height));
    expect(heights[20]).toBeLessThan(1.07);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(1.05 - 1e-6);
    for (let i = 1; i < heights.length; i++) expect((heights[i - 1] ?? 0) - (heights[i] ?? 0)).toBeLessThan(0.08);
  });

  it('dips by the weight of what was put down, by centimetres, and not at all for those who switched it off', () => {
    const lowest = (weight: number, isSwaying: boolean) => {
      const [body, steps] = [createBody(), createSteps()];
      body.dip(weight);
      return Math.min(...Array.from({ length: 40 }, () => (body.frame(1 / 60, { x: 4, z: -1 }, 0, steps, false, isSwaying), body.offset.up + 0)));
    };
    expect(lowest(1, true)).toBeLessThan(-0.007);
    expect(lowest(1, true)).toBeGreaterThan(-0.02);
    expect(lowest(0.2, true)).toBeGreaterThan(lowest(1, true) / 3);
    expect(lowest(1, false)).toBeCloseTo(0);
  });
});
