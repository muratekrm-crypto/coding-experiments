/** What light does in rooms: it comes from somewhere, is stopped by something, and never finds its way through a wall. */
import { describe, expect, it } from 'vitest';
import { BOTTOM, LAYERS, UP, type Plan } from '../../src/render/light/scene';
import { createSolver } from '../../src/render/light/solver';
import { ball, closedRooms, evenSky, GREY, lightOn, meanAt, piece, planFor, shopOf, skyAt } from './lab';

const TOP = BOTTOM + LAYERS * UP;
const solver = createSolver();

/** Shop and back room without anything in them. */
const empty = () => ({ ...shopOf('slice'), furniture: {}, cartons: {} });

describe('a solution', () => {
  it('gives back exactly the light of an even sky, in every direction', () => {
    // A pillar of air in the open, two cells wide.
    const plan: Plan = {
      ...closedRooms([0, 4]), outside: [[-1, BOTTOM, -5, 5, 9, 1]],
      spaces: [{ box: [1, BOTTOM, -2.5, 1.5, TOP, -2], wall: GREY, floor: [0, 0, 0], roof: GREY }],
    };
    solver.enter(plan);
    // Indoors, daylight counts for more than it is; what comes out must be the same from all sides.
    const day = solver.day(evenSky(1), 'fine');
    const [ahead] = lightOn(day, plan, [1.1, 1.5, -2.1], 0, 1);
    for (const [axis, sign] of [[0, -1], [2, 1], [2, -1]] as const) expect(lightOn(day, plan, [1.1, 1.5, -2.1], axis, sign)[0] / ahead).toBeCloseTo(1, 1);
    expect(ahead).toBeGreaterThan(4);
  });

  it('is the same every time, whatever was worked out before', () => {
    const plan = planFor(shopOf('slice'));
    solver.enter(plan);
    const first = solver.day(skyAt(9), 'fine');
    solver.lamps([ball(4, 2.3, -3)], 'quick');
    solver.enter(closedRooms([0, 4]));
    solver.day(skyAt(21), 'quick');
    solver.enter(plan);
    expect(solver.day(skyAt(9), 'fine')).toEqual(first);
  });

  it('is nearly the same in a hurry', () => {
    const plan = planFor(shopOf('slice'));
    solver.enter(plan);
    for (const hour of [8, 13, 18]) {
      const [quick, fine] = [solver.day(skyAt(hour), 'quick'), solver.day(skyAt(hour), 'fine')];
      for (const place of [[3, 1.2, -1], [6, 1.5, -5.5], [0.5, 2.8, -3], [4, 0.1, -3]] as const) {
        expect(meanAt(quick, plan, place) / meanAt(fine, plan, place)).toBeGreaterThan(0.75);
        expect(meanAt(quick, plan, place) / meanAt(fine, plan, place)).toBeLessThan(1.33);
      }
    }
  });
});

describe('daylight', () => {
  it('does not get into a closed room', () => {
    const [withWindow, plan] = [planFor(empty()), closedRooms([0, 6])];
    solver.enter(withWindow);
    const open = meanAt(solver.day(skyAt(12), 'fine'), withWindow, [3, 1.5, -2]);
    solver.enter(plan);
    expect(meanAt(solver.day(skyAt(12), 'fine'), plan, [3, 1.5, -2])).toBeLessThan(open / 7);
  });

  it('is strongest behind the window, falls on the floor there before it gets to the far wall, and is weakest in the back room', () => {
    const plan = planFor(empty());
    solver.enter(plan);
    for (const hour of [8, 12, 17]) {
      const day = solver.day(skyAt(hour), 'fine');
      const [floor, farWall] = [lightOn(day, plan, [3, 0.05, -1.2], 1, 1)[1], lightOn(day, plan, [3, 1.5, -5.9], 2, 1)[1]];
      expect(floor).toBeGreaterThan(1.5 * farWall);
      expect(meanAt(day, plan, [3, 1.5, -5.5])).toBeGreaterThan(2 * meanAt(day, plan, [2, 1.5, -8]));
    }
  });

  it('is cooler far inside on a clear noon than on the floor where the sun lies', () => {
    const plan = planFor(empty());
    solver.enter(plan);
    const morning = solver.day(skyAt(8), 'fine');
    const warmth = ([red, , blue]: readonly [number, number, number]) => red / blue;
    // What looks down sees the floor in the sun, what looks to the window sees the sky.
    expect(warmth(lightOn(morning, plan, [2, 0.6, -2], 1, -1))).toBeGreaterThan(1.15 * warmth(lightOn(morning, plan, [2, 0.6, -2], 2, 1)));
  });

  it('is kept away by a shelf that is put in front of the window, and less by one without goods', () => {
    const shop = empty();
    const behind = (furniture: typeof shop.furniture) => {
      const plan = planFor({ ...shop, furniture });
      solver.enter(plan);
      return meanAt(solver.day(skyAt(12), 'fine'), plan, [2.5, 1, -1.9]);
    };
    const shelf = piece('low_aisle_shelf', 2.5, -1);
    const full = structuredClone(shelf);
    for (const level of full.slots) for (const slot of level) Object.assign(slot, { product: 'vob_garden_peas', count: 40 });
    const [open, half, closed] = [behind({}), behind({ 1: shelf }), behind({ 1: full })];
    expect(half).toBeLessThan(0.8 * open);
    expect(closed).toBeLessThan(half);
  });

  it('gets weaker from the top of a full shelf to its bottom, and from its front to its back', () => {
    const shelf = piece('wall_shelf', 4, -5.75);
    for (const level of shelf.slots) for (const slot of level) Object.assign(slot, { product: 'vob_garden_peas', count: 40 });
    const plan = planFor({ ...empty(), furniture: { 1: shelf } });
    solver.enter(plan);
    for (const light of [solver.day(skyAt(12), 'fine'), solver.lamps([ball(4, 2.35, -4.5)], 'fine')]) {
      const front = [0.33, 0.7, 1.09, 1.47].map((y) => lightOn(light, plan, [4.1, y, -5.4], 2, 1)[1]);
      expect(front).toEqual(front.toSorted((a, b) => a - b));
      expect(front[0]).toBeLessThan(0.92 * (front[3] ?? 0));
      for (const y of [0.2, 1, 1.4]) expect(meanAt(light, plan, [4.1, y, -5.9])).toBeLessThan(0.7 * meanAt(light, plan, [4.1, y, -5.6]));
    }
  });
});

describe('lamps', () => {
  it('light a room only as long as they are on, and two as much as both of them alone', () => {
    const plan = closedRooms([0, 8]);
    solver.enter(plan);
    const [one, other] = [ball(2, 2.3, -2), ball(6, 2.3, -2)];
    const [none, first, second, both] = [solver.lamps([], 'fine'), solver.lamps([one], 'fine'), solver.lamps([other], 'fine'), solver.lamps([one, other], 'fine')];
    const at = [3, 1, -2] as const;
    expect(meanAt(none, plan, at)).toBe(0);
    expect(meanAt(first, plan, at)).toBeGreaterThan(0.05);
    expect(meanAt(both, plan, at)).toBeCloseTo(meanAt(first, plan, at) + meanAt(second, plan, at), 2);
  });

  it('do not shine through a wall, not even next to it', () => {
    const plan = closedRooms([0, 4], [4.5, 8.5]);
    solver.enter(plan);
    const lamps = solver.lamps([ball(3.8, 1.5, -2, 5)], 'fine');
    for (const y of [0.1, 1.5, 3]) {
      for (const z of [-3.9, -2, -0.1]) {
        // The wall belongs with each half to the room in front of it.
        for (const x of [4.3, 4.6, 6, 8.4]) expect(meanAt(lamps, plan, [x, y, z])).toBe(0);
        expect(meanAt(lamps, plan, [4.1, y, z])).toBeGreaterThan(0.02);
      }
    }
  });

  it('that are a line of light throw a pool that is longer than wide', () => {
    const plan = closedRooms([0, 8]);
    solver.enter(plan);
    const length = (from: number, to: number) => {
      const light = solver.lamps([{ ...ball(4, 2.6, -2), from: [from, 1.2, -2], to: [to, 1.2, -2] }], 'fine');
      const floor = (x: number, z: number) => lightOn(light, plan, [x, 0.05, z], 1, 1)[1];
      return floor(5.6, -2) / floor(4.1, -0.4);
    };
    expect(length(2.5, 5.5)).toBeGreaterThan(1.2 * length(4, 4));
  });

  it('light the pavement in front of the window at night', () => {
    const plan = planFor(empty());
    solver.enter(plan);
    const lamps = solver.lamps([ball(3, 2.3, -1.5, 2)], 'fine');
    const pavement = (x: number, z: number) => lightOn(lamps, plan, [x, 0.05, z], 1, 1)[1];
    expect(pavement(3, 1.2)).toBeGreaterThan(0.05);
    // Nothing is left where the volume ends.
    expect(pavement(3, 2.95)).toBeLessThan(0.01);
  });
});
