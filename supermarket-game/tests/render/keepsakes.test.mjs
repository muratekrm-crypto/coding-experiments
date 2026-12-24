/** What Dot left behind: at walls, on irons, on the sill. Never where somebody walks, never in what a player puts up, and back when that goes. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { finishes, floors, fronts, rooms } from '../../src/data/index.ts';
import { day1, slice, week2 } from '../../src/data/starts.ts';
import { fittingsOf } from '../../src/render/building/fittings.ts';
import { SIZES } from '../../src/render/building/keepsakes.ts';
import { boxesOf, cuts } from '../../src/render/building/places.ts';
import { RADIUS } from '../../src/game/move/solids.ts';
import { readPack } from '../../src/render/pack.ts';

let meshes;
let positions;
let index;
beforeAll(async () => {
  const { meta, blocks } = await readPack(new Blob([readFileSync(join(import.meta.dirname, '../../public/packs/building.wasm'))]).stream());
  ({ meshes } = meta);
  positions = blocks.position;
  ({ index } = blocks);
});

const everything = rooms.all.map(({ id }) => id);
const houseOf = (ours) => ({
  rooms: ours.map((id) => ({ spec: rooms.get(id), floor: floors.get('old_boards'), wall: finishes.get(id === 'back' ? 'paint_paper' : 'paint_oat') })),
  owned: (id) => ours.includes(id), front: fronts.get('as_found'), doors: new Set(),
});
const first = houseOf(['shop', 'back']);
const all = houseOf(everything);

let next = 1;
const piece = (kind, x, z, rot = 0) => ({ id: next++, kind, x, z, rot, colours: [], on: true, slots: [] });
const isOurs = ({ shape }) => shape.startsWith('keep_');
const find = (house, pieces) => fittingsOf(house, pieces).filter(isOurs);
const shapes = (list) => list.map(({ shape }) => shape);

/** Where a fitting is, from the shape in the pack. */
function boxOf({ shape, x, y, z, heading, long = 1 }) {
  const { bounds: [low, high], moving = {} } = meshes[shape];
  const corners = [[low[0] * long, low[2]], [high[0] * long, low[2]], [low[0] * long, high[2]], [high[0] * long, high[2]]]
    .map(([a, b]) => [x + a * Math.cos(heading) + b * Math.sin(heading), z - a * Math.sin(heading) + b * Math.cos(heading)]);
  const span = (values) => [Math.min(...values), Math.max(...values)];
  return { x: span(corners.map(([a]) => a)), z: span(corners.map(([, b]) => b)), y: [y + low[1], y + high[1]], moving };
}
const meet = (a, b, by = 0.004) => ['x', 'y', 'z'].every((axis) => cuts([a[axis][0] + by, a[axis][1] - by], b[axis]));

/** The outline of a fitting from above, cut at this height: the hull of all points at which its triangles cross it. */
function outlineAt({ shape, x, y, z, heading }, height) {
  const { v: [first_], i: [from, count] } = meshes[shape].lods[0];
  const points = [];
  for (let i = from; i < from + count; i += 3) {
    const corners = [0, 1, 2].map((k) => positions.subarray((first_ + index[i + k]) * 3, (first_ + index[i + k]) * 3 + 3));
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]].map((pair) => pair.map((k) => corners[k]))) {
      const [low, high] = [a[1] + y - height, b[1] + y - height];
      if (low * high > 0 || low === high) continue;
      const [u, w] = [0, 2].map((k) => a[k] + ((b[k] - a[k]) * low) / (low - high));
      points.push([x + u * Math.cos(heading) + w * Math.sin(heading), z - u * Math.sin(heading) + w * Math.cos(heading)]);
    }
  }
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const hull = [];
    for (const point of list) {
      while (hull.length > 1 && (hull.at(-1)[0] - hull.at(-2)[0]) * (point[1] - hull.at(-2)[1]) - (hull.at(-1)[1] - hull.at(-2)[1]) * (point[0] - hull.at(-2)[0]) <= 0) hull.pop();
      hull.push(point);
    }
    return hull;
  };
  return [...half(points).slice(0, -1), ...half(points.toReversed()).slice(0, -1)];
}

/** Whether two fittings go into each other by more than 4 mm at any height. Things on the shelf lean against and stand behind each other, so their boxes say little. */
function meetInside(one, other) {
  const [a, b] = [boxOf(one), boxOf(other)];
  if (!meet(a, b)) return false;
  for (let height = Math.max(a.y[0], b.y[0]) + 0.012; height < Math.min(a.y[1], b.y[1]); height += 0.03) {
    const [p, q] = [outlineAt(one, height), outlineAt(other, height)];
    if (p.length < 3 || q.length < 3) continue;
    const isApart = [p, q].some((hull) => hull.some((from, i) => {
      const to = hull[(i + 1) % hull.length];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
      const [nx, nz] = [(to[1] - from[1]) / long, (from[0] - to[0]) / long];
      const along = (list) => list.map(([u, w]) => u * nx + w * nz);
      return Math.min(...along(hull === p ? q : p)) > Math.max(...along(hull)) - 0.004;
    }));
    if (!isApart) return true;
  }
  return false;
}

const ghosts = [
  { x: [0, 0.05], z: [-0.8, -0.52], y: [1.78, 2.14] },
  { x: [7.95, 8], z: [-5.18, -4.78], y: [1.56, 1.86] },
];

describe('keepsakes', () => {
  it('are as large as their rules believe, and all there in an empty shop', () => {
    for (const [shape, { wide, up, deep }] of Object.entries(SIZES)) {
      const [low, high] = meshes[shape].bounds;
      expect({ shape, wide: high[0] - low[0] <= wide + 0.012, deep: high[2] - low[2] <= deep + 0.012, low: low[1] >= up[0] - 0.012, high: high[1] <= up[1] + 0.012 }).toEqual({ shape, wide: true, deep: true, low: true, high: true });
    }
    expect(new Set(shapes(find(first, [])))).toEqual(new Set(['keep_plank', ...Object.keys(SIZES).filter((shape) => shape !== 'keep_twine')]));
    // Twine is for a counter.
    expect(shapes(find(first, [piece('dots_counter', 6.25, -4)]))).toContain('keep_twine');
  });

  it('stand on a board with their whole foot: one looks up at them, and most have no underside', () => {
    const found = find(first, []);
    const planks = found.filter(({ shape }) => shape === 'keep_plank').map(boxOf);
    let count = 0;
    for (const { shape, x, y, z, heading } of found) {
      const under = planks.filter((plank) => Math.abs(plank.y[1] - y) < 1e-6 && x > plank.x[0] && x < plank.x[1] && z > plank.z[0] && z < plank.z[1]);
      if (under.length === 0) continue;
      count++;
      const [from, length] = meshes[shape].lods[0].v;
      const on = planks.filter((plank) => plank.y[1] === under[0].y[1]);
      const beside = [];
      for (let i = from; i < from + length; i++) {
        const [a, up, b] = positions.subarray(i * 3, i * 3 + 3);
        if (Math.abs(up) > 0.002) continue;
        const [px, pz] = [x + a * Math.cos(heading) + b * Math.sin(heading), z - a * Math.sin(heading) + b * Math.cos(heading)];
        // Two boards end 3 mm from each other.
        if (!on.some((plank) => px > plank.x[0] - 0.003 && px < plank.x[1] + 0.003 && pz > plank.z[0] - 0.003 && pz < plank.z[1] + 0.003)) beside.push([px, pz]);
      }
      expect({ shape, beside }).toEqual({ shape, beside: [] });
    }
    expect(count).toBeGreaterThan(12);
  });

  it('stay in the rooms that were hers', () => {
    const places = (house) => find(house, []).filter(({ shape }) => !['keep_sign', 'keep_chart', 'keep_screws'].includes(shape)).map(({ shape, x, z }) => `${shape} ${x} ${z}`);
    expect(places(all)).toEqual(places(first));
    for (const { shape, x, z } of find(all, [])) expect({ shape, isHers: x > -0.1 && x < 8.1 && z > -9.7 && z < 0.5 }).toEqual({ shape, isHers: true });
  });

  it('never meet furniture, lamps, signs, openings or each other', () => {
    const wallsFull = [0.5, 1.5, 2.5, 3.5, 4.5].flatMap((at) => [piece('wall_shelf', at, -5.75), piece('wall_shelf', 0.25, -at, 1), piece('wall_shelf', 7.75, -at, 3)]);
    const hung = [piece('wall_clock', 2.25, -5.75), piece('pendant_lamp', 0.25, -4.25), piece('department_sign', 4, -5.75), piece('wall_clock', 0.25, -8.25, 1), piece('dots_counter', 6.25, -4)];
    const start = ({ furniture }) => furniture.map(({ kind, x, z, rot }) => piece(kind, x, z, rot));
    for (const pieces of [[], start(day1), start(slice), start(week2), wallsFull, hung]) {
      for (const house of [first, all]) {
        const solid = boxesOf(pieces);
        const found = find(house, pieces).map((one) => ({ ...one, box: boxOf(one) }));
        const others = fittingsOf(house, pieces).filter((one) => !isOurs(one) && !['cable_run', 'cable_holder', 'scullery', 'radiator'].includes(one.shape)).map((one) => ({ ...one, box: boxOf(one) }));
        for (const [i, one] of found.entries()) {
          const { shape, box } = one;
          // The end of the twine lies on the counter.
          expect({ shape, meets: solid.filter((other, k) => !(shape === 'keep_twine' && pieces[k].kind === 'dots_counter') && meet(box, other)) }).toEqual({ shape, meets: [] });
          const hangsDown = (name) => name === 'keep_jug' || name === 'keep_bunting';
          const near = [...others, ...found.slice(i + 1)].filter((other) => !(hangsDown(shape) && other.shape === 'keep_plank') && !(hangsDown(other.shape) && shape === 'keep_plank'));
          expect({ shape, meets: near.filter((other) => meetInside(one, other)).map((other) => other.shape) }).toEqual({ shape, meets: [] });
          // Two of the pale places on the walls stay empty.
          expect({ shape, covers: ghosts.some((ghost) => meet(box, { ...ghost, x: ghost.x[0] < 1 ? [-0.1, 0.3] : [7.7, 8.1] }, 0)) }).toEqual({ shape, covers: false });
        }
      }
    }
  });

  it('give way to what is put up in their place, and come back', () => {
    const before = find(first, []);
    const clock = piece('wall_clock', 3.25, -5.75);
    const cut = find(first, [clock]);
    expect(shapes(cut)).not.toContain('keep_vob');
    expect(cut).toContainEqual(before.find(({ shape }) => shape === 'keep_jug'));
    const shelf = piece('wall_shelf', 7.75, -5.5, 3);
    const without = shapes(find(first, [shelf]));
    for (const shape of ['keep_phone', 'keep_pad', 'keep_numbers', 'keep_crate']) expect(without).not.toContain(shape);
    expect(find(first, [])).toEqual(before);
  });

  it('keep the crate where no foot reaches it, and the twine over the edge of the counter', () => {
    const counter = piece('dots_counter', 6.25, -4);
    const found = find(first, [counter]);
    const crate = boxOf(found.find(({ shape }) => shape === 'keep_crate'));
    const [{ x: ours, z: deep }] = boxesOf([counter]);
    // Whoever is as wide as the player and stands at the corner of the counter and at the wall gets no nearer than this.
    const at = 8 - RADIUS;
    const reach = (edge, way) => edge - way * Math.sqrt(RADIUS ** 2 - (at - ours[1]) ** 2) + way * RADIUS;
    expect(crate.x[0]).toBeGreaterThan(ours[1]);
    expect(crate.z[0]).toBeGreaterThan(reach(deep[0], 1));
    expect(crate.z[1]).toBeLessThan(reach(deep[1], -1));
    // Broken through there, it goes back into the corner; so it does without a counter.
    for (const other of [find(all, [counter]), find(first, [])]) expect(boxOf(other.find(({ shape }) => shape === 'keep_crate')).z[1]).toBeLessThan(-5.4);
    const twine = boxOf(found.find(({ shape }) => shape === 'keep_twine'));
    expect(twine.z[0]).toBeCloseTo(deep[0] - 0.0035, 2);
    expect(twine.y[0]).toBeGreaterThan(0.7);
    expect(twine.y[0]).toBeLessThan(0.9);
    // Never before the eyes of the one at the till, and not where the edge runs across the beam.
    expect(shapes(find(first, [piece('dots_counter', 5.25, -4)]))).not.toContain('keep_twine');
    expect(shapes(find(first, [piece('dots_counter', 5.5, -3.25, 1)]))).not.toContain('keep_twine');
  });

  it('leave the passages free when they are broken through', () => {
    expect(shapes(find(houseOf(['shop', 'back', 'tailor']), []))).not.toContain('keep_chart');
    const sign = (house) => find(house, []).find(({ shape }) => shape === 'keep_sign');
    expect(sign(first).x).toBeGreaterThan(7.8);
    const after = sign(houseOf(['shop', 'back', 'tailor', 'workroom']));
    if (after) expect(boxOf(after).x[1]).toBeLessThan(7.9);
  });

  it('stand where nobody walks: close to a wall, over the counter, or higher than people are', () => {
    const counter = piece('dots_counter', 6.25, -4);
    for (const one of find(first, [counter])) {
      // One walks under the twine, and on the rug.
      if (one.shape === 'keep_twine' || one.shape === 'keep_rug') continue;
      const { x, z, y } = boxOf(one);
      const fromWall = Math.min(x[1], 8 - x[0], Math.abs(z[1] + 6), Math.abs(z[0]), Math.abs(z[1] + 9.5), Math.abs(z[0] + 6.5));
      if (z[1] > 0) continue;
      expect({ shape: one.shape, isAside: y[0] > 2.1 || fromWall < 0.36 }).toEqual({ shape: one.shape, isAside: true });
    }
  });

  // 25,000 were agreed for the first of them. The photographs and what stands in the back room came later, and the walls gave up far more for it.
  it('cost no more than what was agreed, wherever one stands', () => {
    const found = find(first, slice.furniture.map(({ kind, x, z, rot }) => piece(kind, x, z, rot)));
    const count = (lods) => (lods?.i[1] ?? 0) / 3;
    const cost = (eye) => found.reduce((sum, { shape, x, y, z }) => {
      const { bounds: [low, high], lods, moving = {} } = meshes[shape];
      const radius = Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / 2;
      const level = Math.hypot(eye[0] - x, eye[1] - y, eye[2] - z) > Math.max(2.2, 8 * radius) ? 1 : 0;
      return sum + [{ lods }, ...Object.values(moving)].reduce((parts, part) => parts + count(part.lods[level]), 0);
    }, 0);
    for (let x = 0.5; x < 8; x += 0.5) for (let z = -9; z < 0; z += 0.5) expect(cost([x, 1.62, z])).toBeLessThan(28_000);
  });
});
