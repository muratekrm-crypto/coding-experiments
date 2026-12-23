/** The picture follows the state: furniture, lamps and rooms are where the simulation says. */
import { Scene, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { CEILING, furniture as specs, rooms } from '../../src/data/index';
import { createBuilding, type Building } from '../../src/render/building/building';
import { createFeet } from '../../src/render/feet';
import { createFurniture } from '../../src/render/furniture';
import { createLamps } from '../../src/render/lamps';
import { inkNumber } from '../../src/render/material/inks';
import type { RoomId } from '../../src/data/types';
import { startPreset } from '../../src/test/presets';
import { createWorkshop, materialsFor, pointAt, type Corner, type ThingSpec } from './workshop';

const block: ThingSpec = { box: [[-0.5, 0, -0.25], [0.5, 1.4, 0.25]] };

const hand: [Corner, Corner] = [[-0.01, 0, -0.01], [0.01, 0.1, 0.01]];

function furnish(isCalm = false, more: Record<string, ThingSpec> = {}) {
  const sim = startPreset('slice', { cash: 1_000_000 });
  const workshop = createWorkshop({ wall_shelf: block, low_aisle_shelf: block, pendant_lamp: { box: [[-0.2, 0, -0.2], [0.2, 0.3, 0.2]] }, ...more });
  const furniture = createFurniture(workshop.solids, createFeet(new Scene()), () => isCalm);
  const follow = (dt = 1 / 60) => furniture.follow(sim.state, sim.derived.layout, dt);
  const add = (x: number, z: number) => {
    const bought = sim.do({ type: 'furniture.buy', kind: 'low_aisle_shelf', x, z, rot: 0 });
    if (!bought.ok) throw new Error(bought.reason);
    return bought.piece;
  };
  const at = (piece: number) => pointAt(furniture.get(piece)!.matrix, 0, 0, 0);
  follow();
  return { sim, workshop, furniture, follow, add, at };
}

/** The shop with a clock on the wall at the right. */
function withClock() {
  const turning = { kind: 'turn' as const, pivot: [0, 0.2, 0] as Corner, axis: [0, 0, -1] as Corner, limits: [0, 2 * Math.PI] as [number, number], box: hand };
  const shop = furnish(true, { wall_clock: { box: [[-0.2, 0, -0.25], [0.2, 0.4, -0.15]], moving: { hour: turning, minute: turning, second: turning } } });
  const bought = shop.sim.do({ type: 'furniture.buy', kind: 'wall_clock', x: 7.75, z: -2.25, rot: 3 });
  if (!bought.ok) throw new Error(bought.reason);
  shop.follow();
  return { ...shop, clock: bought.piece };
}

describe('furniture', () => {
  it('stands at once where it was when the shop is opened, and says what has no model', () => {
    const { sim, furniture, at } = furnish();
    const pieces = Object.values(sim.state.shop.furniture);
    for (const { id, kind, x, z } of pieces.filter((piece) => furniture.get(piece.id))) expect([kind, ...at(id)]).toEqual([kind, x, kind === 'pendant_lamp' ? at(id)[1] : 0, z]);
    expect(pieces.filter(({ id }) => !furniture.get(id)).every(({ kind }) => furniture.missing.includes(kind))).toBe(true);
    expect(furniture.missing).toContain('dots_counter');
  });

  it('comes down when it is bought, moves, changes colour and goes when it is sold', () => {
    const { sim, workshop, furniture, follow, add, at } = furnish();
    const before = workshop.solids.count;
    const piece = add(2, -8);
    follow();
    expect(at(piece)[1]).toBeGreaterThan(0.05);
    for (let i = 0; i < 30; i++) follow();
    expect(at(piece)).toEqual([2, 0, -8]);
    sim.do({ type: 'furniture.move', piece, x: 4, z: -8, rot: 2 });
    for (let i = 0; i < 30; i++) follow();
    expect(at(piece)).toEqual([4, 0, -8]);
    expect(pointAt(furniture.get(piece)!.matrix, 0, 0, 1)).toEqual([4, 0, -9]);
    sim.do({ type: 'furniture.paint', piece, colours: ['mint', 'walnut'] });
    follow();
    const seen = workshop.look([4, 6, -7.5], [4, 0, -8]).filter(({ place }) => pointAt(place, 0, 0, 0)[0] === 4);
    expect(seen.map(({ inks }) => inks.slice(0, 2))).toContainEqual([inkNumber('mint'), inkNumber('walnut')]);
    sim.do({ type: 'furniture.sell', piece });
    follow();
    expect([furniture.get(piece), workshop.solids.count]).toEqual([null, before]);
  });

  it('hangs from the ceiling or on the wall at the height the tables say', () => {
    const { sim, at } = furnish(true);
    const lamp = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'pendant_lamp')!;
    expect(at(lamp.id)[1]).toBeCloseTo(CEILING - specs.get('pendant_lamp').h, 3);
    const { at: atClock, clock } = withClock();
    expect(atClock(clock)[1]).toBeCloseTo(specs.get('wall_clock').bottom!, 3);
  });

  it('shows the time of the shop on a clock', () => {
    const { sim, workshop, follow } = withClock();
    sim.state.clock.time = 14.5 * 3600;
    follow();
    const drawn = workshop.look([5, 2.4, -2.25], [7.75, 2.4, -2.25]);
    const tip = (name: string) => pointAt(drawn.find(({ shape }) => shape.endsWith(name))!.place, 0, 1, 0)[1] - specs.get('wall_clock').bottom! - 0.2;
    expect(tip('minute')).toBeCloseTo(-1, 2);
    expect(tip('hour')).toBeCloseTo(Math.cos((2.5 / 12) * 2 * Math.PI), 2);
  });

  it('deals out the copies of a kind, and each piece keeps its own', () => {
    const { sim, furniture } = furnish(true, { low_aisle_shelf_b: block });
    const pieces = Object.values(sim.state.shop.furniture).filter(({ kind }) => kind === 'low_aisle_shelf');
    const names = pieces.map(({ id }) => furniture.get(id)!.shape.name);
    expect(names).toEqual(pieces.map(({ id }) => (id % 2 ? 'low_aisle_shelf_b' : 'low_aisle_shelf')));
    expect(new Set(names).size).toBe(2);
  });

  it('has the radio on the counter with its knobs as the state says, and takes it along', () => {
    const socket: Corner = [0.5, 0.9, 0.3];
    const knob = { kind: 'turn' as const, pivot: [0, 0.1, 0] as Corner, axis: [0, 0, -1] as Corner, limits: [0, 4.72] as [number, number], box: hand };
    const { sim, furniture, follow } = furnish(true, {
      dots_counter: { ...block, sockets: { radio: { at: socket } } },
      radio: { box: [[-0.15, 0, -0.06], [0.15, 0.2, 0.06]], moving: { pointer: knob, tune: knob, volume: knob, keys_on: { ...knob, kind: 'slide', limits: [0, 0.004] } } },
    });
    const counter = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'dots_counter')!;
    const where = () => pointAt(furniture.radio!.matrix, 0, 0, 0);
    expect(where()).toEqual([counter.x + 0.5, 0.9, counter.z + 0.3]);
    counter.x -= 1;
    follow();
    expect(where()).toEqual([counter.x + 0.5, 0.9, counter.z + 0.3]);
    expect(furnish().furniture.radio).toBeNull();
  });

  it('is simply there for those who want little movement', () => {
    const { follow, add, at } = furnish(true);
    const piece = add(2, -8);
    follow();
    expect(at(piece)).toEqual([2, 0, -8]);
  });

  it('is replaced as a whole when another world begins', () => {
    const { sim, workshop, furniture, follow } = furnish();
    const [count, other] = [workshop.solids.count, startPreset('slice')];
    furniture.reset();
    furniture.follow(other.state, sim.derived.layout, 0);
    expect(workshop.solids.count).toBe(count);
    for (const { id } of Object.values(other.state.shop.furniture)) if (furniture.get(id)) expect(furniture.get(id)!.matrix.elements[13]).toBeLessThan(2.5);
    furniture.reset();
    follow();
    furniture.dispose();
    expect(workshop.solids.count).toBe(0);
  });
});

describe('lamps', () => {
  it('are listed as long as they are on, in another list after every change', () => {
    const sim = startPreset('slice', { cash: 1_000_000 });
    const lamps = createLamps();
    const follow = () => lamps.follow(sim.state.shop, sim.derived.layout);
    expect([follow(), follow()]).toEqual([true, false]);
    const all = lamps.on;
    expect(all.length).toBeGreaterThan(0);
    const { id, x, z } = Object.values(sim.state.shop.furniture).find(({ kind, on }) => kind === 'pendant_lamp' && on)!;
    expect(all.some((lamp) => lamp.x === x && lamp.z === z && lamp.y > 1.8 && lamp.reach > 2)).toBe(true);
    sim.do({ type: 'furniture.switch', piece: id, on: false });
    expect([follow(), lamps.on === all, lamps.on.length]).toEqual([true, false, all.length - 1]);
    // Other furniture changes nothing about the light of lamps.
    sim.do({ type: 'furniture.buy', kind: 'low_aisle_shelf', x: 2, z: -8.5, rot: 0 });
    expect(follow()).toBe(false);
  });
});

describe('the building', () => {
  /** Nine numbers per triangle of everything that one can see, those of glass at the end. */
  function trianglesOf(world: Scene): { corners: Float64Array; glassFrom: number } {
    const parts = (world.children as Mesh[]).toSorted((a, b) => Number(a.name === 'building glass') - Number(b.name === 'building glass'));
    const counts = parts.map(({ geometry }) => geometry.getIndex()!.count * 3);
    const total = counts.reduce((sum, count) => sum + count, 0);
    // Hundreds of thousands of them, so they go straight into their place.
    const corners = new Float64Array(total);
    let at = 0;
    for (const { geometry } of parts) {
      const [index, { array }] = [geometry.getIndex()!, geometry.getAttribute('position')];
      for (const i of index.array) {
        for (let k = 0; k < 3; k++) corners[at++] = array[i * 3 + k]!;
      }
    }
    return { corners, glassFrom: total - counts.at(-1)! };
  }

  /** The first thing one meets from here: whether one sees its right side, or that there is nothing. */
  function meet({ corners: c, glassFrom }: ReturnType<typeof trianglesOf>, [ox, oy, oz]: Corner, [dx, dy, dz]: Corner): 'right' | 'back' | 'hole' {
    let nearest = Infinity;
    let isRight = false;
    for (let i = 0; i < c.length; i += 9) {
      // Without lists: this runs some fifty million times.
      const ax = c[i]!, ay = c[i + 1]!, az = c[i + 2]!;
      const ux = c[i + 3]! - ax, uy = c[i + 4]! - ay, uz = c[i + 5]! - az;
      const vx = c[i + 6]! - ax, vy = c[i + 7]! - ay, vz = c[i + 8]! - az;
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx;
      const det = ux * px + uy * py + uz * pz;
      const tx = ox - ax, ty = oy - ay, tz = oz - az;
      const u = (tx * px + ty * py + tz * pz) / det;
      if (!(u >= -1e-9 && u <= 1 + 1e-9)) continue;
      const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux;
      const v = (dx * qx + dy * qy + dz * qz) / det;
      const far = (vx * qx + vy * qy + vz * qz) / det;
      if (v < -1e-9 || u + v > 1 + 1e-9 || far < 1e-6 || far > nearest) continue;
      nearest = far;
      isRight = det > 0 || i >= glassFrom;
    }
    return nearest === Infinity ? 'hole' : isRight ? 'right' : 'back';
  }

  function build(shop: Parameters<Building['follow']>[0]) {
    const world = new Scene();
    const building = createBuilding({ materials: materialsFor(), world, casters: new Scene() });
    building.follow(shop);
    return { world, building };
  }

  it('has no holes and shows no back of a wall, from any place in any room', () => {
    const sim = startPreset('slice');
    for (const { id, use } of rooms.all) if (use !== 'outside') sim.state.shop.rooms[id as RoomId] = { ...sim.state.shop.rooms.shop! };
    const { world } = build(sim.state.shop);
    const triangles = trianglesOf(world);
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const wrong: string[] = [];
    for (const { id, x, z, use } of rooms.all) {
      if (use === 'outside') continue;
      for (let i = 0; i < 20; i++) {
        const from: Corner = [x[0] + 0.1 + random() * (x[1] - x[0] - 0.2), 0.1 + random() * 2.8, z[0] + 0.1 + random() * (z[1] - z[0] - 0.2)];
        const [turn, up] = [random() * Math.PI * 2, random() * 2 - 1];
        const flat = Math.sqrt(1 - up * up);
        const met = meet(triangles, from, [Math.sin(turn) * flat, up, Math.cos(turn) * flat]);
        // Under a roof of glass, and up through a window, one may see the sky.
        if (met === 'back' || (met === 'hole' && up <= 0.02)) wrong.push(`${id} ${from.map((value) => value.toFixed(2)).join()} ${turn.toFixed(2)} ${up.toFixed(2)} ${met}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('is built again only when a room or a surface has changed', () => {
    const { state } = startPreset('slice');
    const { world, building } = build(state.shop);
    const house = building.house;
    expect([building.follow(state.shop), building.house === house]).toEqual([false, true]);
    state.shop.rooms.shop!.wall = 'paint_mint';
    expect([building.follow(state.shop), building.house === house]).toEqual([true, false]);
    state.shop.rooms.tailor = { ...state.shop.rooms.shop! };
    expect([building.follow(state.shop), building.house.rooms.length]).toEqual([true, 3]);
    expect(world.children).toHaveLength(4);
    building.dispose();
    expect(world.children).toHaveLength(0);
  });
});
