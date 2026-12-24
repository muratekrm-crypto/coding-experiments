/** The house as it is built from rooms.json: nothing in the way of furniture, nothing in the way of people, and what gives way to what. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { departments, finishes, floors, fronts, furniture as specs, lines as supply, products, rooms } from '../../src/data/index.ts';
import { buildHouse } from '../../src/render/building/building.ts';
import { fittingsOf, switchOf } from '../../src/render/building/fittings.ts';
import { gapsOf, sidesOf } from '../../src/render/building/house.ts';
import { MeshBuilder } from '../../src/render/building/mesh.ts';
import { nichesOf } from '../../src/render/building/niches.ts';
import { boxesOf } from '../../src/render/building/places.ts';
import { readPack } from '../../src/render/pack.ts';
import { departmentAround } from '../../src/render/signs.ts';
import { createAlphabet } from '../../src/render/writing/alphabet.ts';
import { describeOnce, SIM } from '../lib/once.mjs';

const packOf = (name) => readPack(new Blob([readFileSync(join(import.meta.dirname, '../../public/packs', `${name}.wasm`))]).stream());

let alphabet;
let models;
beforeAll(async () => {
  alphabet = createAlphabet(await packOf('letters'));
  models = await packOf('building');
});

const everything = rooms.all.map(({ id }) => id);
const atStart = ['shop', 'back'];
/** Each step of the way: one more room is ours. */
const steps = atStart.concat(everything.filter((id) => !atStart.includes(id))).map((_, i, all) => all.slice(0, i + 1)).slice(1);

function houseOf(ours) {
  return {
    rooms: ours.map((id) => ({ spec: rooms.get(id), floor: floors.get('old_boards'), wall: finishes.get(id === 'back' ? 'paint_paper' : 'paint_oat') })),
    owned: (id) => ours.includes(id), front: fronts.get('as_found'), doors: new Set(['shop_door', 'back_door', 'stairs_door']),
  };
}

/** Points as [x, y, z], and three numbers of them per triangle. */
function build(ours) {
  const shell = { solid: new MeshBuilder(), glass: new MeshBuilder(), casters: new MeshBuilder(), alphabet };
  buildHouse(shell, houseOf(ours));
  const geometry = shell.solid.build();
  const { array } = geometry.getAttribute('position');
  return {
    points: Array.from({ length: array.length / 3 }, (_, i) => [array[i * 3], array[i * 3 + 1], array[i * 3 + 2]]),
    corners: Array.from(geometry.getIndex().array),
  };
}

const within = (value, [from, to], by = 0) => value > from + by && value < to - by;

describe('the house', () => {
  it('leaves every room to furniture: nothing stands out of a wall below the picture rail', () => {
    for (const ours of [atStart, everything]) {
      const { points } = build(ours);
      for (const { x, z, use } of ours.map((id) => rooms.get(id))) {
        if (use === 'outside') continue;
        // The mat at the door and the heads of nails lie on the floor.
        const inTheWay = points.filter(([a, b, c]) => b > 0.02 && b < 2.65 && within(a, x, 0.001) && within(c, z, 0.001));
        expect(inTheWay).toEqual([]);
      }
    }
  });

  it('stays within its budget with everything that is screwed to it', () => {
    const { points, corners } = build(atStart);
    const count = { yard: 0, rooms: 0, front: 0 };
    const partOf = (z) => (z < -9.99 ? 'yard' : z < 0.1 ? 'rooms' : 'front');
    for (let i = 0; i < corners.length; i += 3) {
      const [x, , z] = points[corners[i]];
      if (x < 8.25) count[partOf(z)]++;
    }
    // What Dot left behind has a budget of its own: tests/render/keepsakes.test.mjs.
    for (const { shape, z } of fittingsOf(houseOf(atStart), [])) if (!shape.startsWith('keep_')) count[partOf(z)] += (models.meta.meshes[shape]?.lods[0]?.i[1] ?? 0) / 3;
    expect(count.rooms).toBeLessThan(50_000);
    expect(count.front).toBeLessThan(30_000);
    // Seen from the back room only, and gone when it is bought.
    expect(count.yard).toBeLessThan(26_000);
  });
});

describeOnce('the ways through the house', [...SIM, 'public/packs', 'src/render', 'tests/render/building.test.mjs'], () => {
  it('cuts panels, rails and skirting where one walks through, whatever is bought first', () => {
    for (const ours of steps) {
      const { points, corners } = build(ours);
      const ways = gapsOf((id) => ours.includes(id)).filter(({ opening: { kind } }) => kind === 'passage');
      for (const { through, span, wall, opening: { id, top } } of ways) {
        const blocking = [];
        for (let i = 0; i < corners.length; i += 3) {
          const three = [0, 1, 2].map((k) => points[corners[i + k]]);
          const middle = [0, 1, 2].map((axis) => three.reduce((sum, point) => sum + point[axis], 0) / 3);
          const [along, across] = through === 2 ? [middle[0], middle[2]] : [middle[2], middle[0]];
          if (middle[1] > 0.05 && middle[1] < top - 0.05 && within(along, span, 0.05) && within(across, [wall[0] - 0.1, wall[1] + 0.1])) blocking.push(middle);
        }
        expect({ id, blocking }).toEqual({ id, blocking: [] });
      }
    }
  }, 120_000);
});

describe('niches', () => {
  it('stay where they are when rooms are bought, and clear of every opening there will ever be', () => {
    for (const { spec } of houseOf(everything).rooms) {
      const niches = nichesOf(spec);
      for (const side of sidesOf(spec, gapsOf(() => true))) {
        for (const { along, top, side: { axis, sign } } of niches) {
          if (axis !== side.axis || sign !== side.sign) continue;
          expect(along[0]).toBeGreaterThan(side.span[0]);
          expect(along[1]).toBeLessThan(side.span[1]);
          for (const { span, opening: { sill } } of side.gaps) expect(sill >= top || span[1] < along[0] || span[0] > along[1]).toBe(true);
        }
      }
    }
  });
});

describe('fittings', () => {
  let next = 1;
  const piece = (kind, x, z, rot = 0) => ({ id: next++, kind, x, z, rot, colours: [], on: true, slots: [] });
  const shapes = (list) => list.map(({ shape }) => shape);
  const start = houseOf(atStart);

  it('are all there in an empty shop, each of them a piece of the pack', () => {
    const found = fittingsOf(start, []);
    for (const shape of ['radiator', 'scullery', 'light_switch', 'wall_calendar', 'roof_hatch', 'coat_hooks', 'notice_board', 'wall_ladder', 'opening_photo', 'boot_scraper', 'flower_box']) {
      expect(shapes(found)).toContain(shape);
    }
    for (const shape of shapes(found)) expect(models.meta.meshes).toHaveProperty([shape]);
  });

  it('move aside for furniture, or go, and come back', () => {
    const empty = fittingsOf(start, []).find(({ shape }) => shape === 'wall_calendar');
    const shelf = piece('wall_shelf', empty.x, -6 + specs.get('wall_shelf').d / 2);
    const moved = fittingsOf(start, [shelf]).find(({ shape }) => shape === 'wall_calendar');
    expect(Math.abs(moved.x - empty.x)).toBeGreaterThan(0.4);
    // Shelves along the whole wall leave no room for it.
    const row = Array.from({ length: 16 }, (_, i) => piece('wall_shelf', 0.25 + i * 0.5, -6 + specs.get('wall_shelf').d / 2));
    expect(shapes(fittingsOf(start, row))).not.toContain('wall_calendar');
    expect(shapes(fittingsOf(start, []))).toContain('wall_calendar');
  });

  it('hang the photograph on another nail when a shelf stands before the first', () => {
    const photo = (pieces) => fittingsOf(start, pieces).find(({ shape }) => shape === 'opening_photo');
    const first = photo([]);
    expect(first.x).toBeLessThan(0.1);
    const depth = specs.get('wall_shelf').d / 2;
    const left = piece('wall_shelf', depth, Math.round(first.z * 4) / 4, 1);
    const second = photo([left]);
    expect(second.x).toBeGreaterThan(7.9);
    expect(photo([left, piece('wall_shelf', 8 - depth, Math.round(second.z * 4) / 4, 3)])).toBeUndefined();
  });

  it('put a switch beside the first door of every room, where furniture leaves a place', () => {
    for (const { spec } of start.rooms) {
      const { along, y, side } = switchOf(spec, []);
      const shown = fittingsOf(start, []).find(({ shape, room }) => shape === 'light_switch' && room === spec.id);
      expect(shown).toMatchObject({ y, [side.axis === 2 ? 'x' : 'z']: along });
    }
  });

  it('never share a place with furniture', () => {
    const wall = -6.5;
    const depth = specs.get('wall_shelf').d / 2;
    for (let i = 0; i < 13; i++) {
      const shelf = piece('wall_shelf', 0.75 + i * 0.5, wall - depth, 2);
      const [box] = boxesOf([shelf]);
      for (const { shape, x, z, y } of fittingsOf(start, [shelf])) {
        if (shape === 'cable_run' || shape === 'cable_holder') continue;
        const isInside = within(x, box.x) && within(y, box.y) && within(z, [box.z[0], wall + 0.1]);
        expect({ shape, i, isInside }).toEqual({ shape, i, isInside: false });
      }
    }
  });

  it('give every lamp its rose, and every hanging sign its batten', () => {
    const found = fittingsOf(start, [piece('pendant_lamp', 2, -2), piece('department_sign', 4, -3)]);
    expect(found.filter(({ shape }) => shape === 'lamp_rose')).toMatchObject([{ x: 2, z: -2 }]);
    expect(found.filter(({ shape }) => shape === 'sign_batten')).toMatchObject([{ x: 4, z: -3 }]);
  });
});

describe('signs over the aisles', () => {
  const shelf = (x, goods) => ({
    x, z: -3, slots: [goods.map((product) => ({ product, count: 4, pulled: 0 }))],
  });

  it('name the department most of the goods around them belong to, the near ones first', () => {
    expect(departmentAround({ x: 3, z: -3 }, [])).toBeNull();
    expect(departmentAround({ x: 3, z: -3 }, [shelf(3, []), shelf(12, ['vob_garden_peas'])])).toBeNull();
    const departmentOf = (id) => supply.get(products.get(id).line).department;
    const other = products.all.find(({ id }) => departmentOf(id) !== departmentOf('vob_garden_peas')).id;
    const pieces = [shelf(1, ['vob_garden_peas', 'vob_garden_peas']), shelf(6, [other, other])];
    expect([1.5, 5.5].map((x) => departmentAround({ x, z: -3 }, pieces))).toEqual([departmentOf('vob_garden_peas'), departmentOf(other)]);
  });

  it('have words short enough to be read', () => {
    for (const { sign } of departments.all) expect(alphabet.set({ text: sign, face: 'caprasimo', height: 0.088, most: 0.72, track: 0.02 }).height).toBeGreaterThan(0.06);
  });
});

describe('writing', () => {
  const line = { face: 'caprasimo', height: 0.1 };

  it('sets a line around its place, and smaller where it would not fit', () => {
    const { width, height, letters } = alphabet.set({ ...line, text: 'Tins & Dry' });
    expect(letters).toHaveLength(8);
    expect(letters[0].x).toBeCloseTo(-width / 2, 6);
    expect(height).toBe(0.1);
    const tight = alphabet.set({ ...line, text: 'Tins & Dry', most: width / 2 });
    expect([tight.width, tight.height]).toEqual([expect.closeTo(width / 2, 6), expect.closeTo(0.05, 6)]);
  });

  it('writes letters the typeface lacks without their accent, and nothing for the rest', () => {
    expect(alphabet.set({ ...line, text: 'Ż' }).letters.map(({ char }) => char)).toEqual(['Z']);
    expect(alphabet.set({ ...line, text: '漢' }).letters).toEqual([]);
  });

  it('bends an arched line down at its ends, the same on both sides', () => {
    const { letters } = alphabet.set({ ...line, text: 'OOOOO', rise: 0.05 });
    const turns = letters.map(({ turn }) => turn);
    expect(turns[0]).toBeGreaterThan(0);
    expect(turns[2]).toBeCloseTo(0, 6);
    expect(turns[4]).toBeCloseTo(-turns[0], 6);
    expect(letters[2].y).toBeGreaterThan(letters[0].y);
  });
});
