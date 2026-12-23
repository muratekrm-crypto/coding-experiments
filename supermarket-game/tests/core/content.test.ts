import { describe, expect, it } from 'vitest';
import { content, type Content } from '../../src/data/content';
import { brands, departments, furniture, groups, packages, palette, products, rooms } from '../../src/data/index';
import { createTable } from '../../src/data/table';
import { validate } from '../../src/data/validate';

/** What is done to a copy of the content, and what the validator has to say about it. */
const MISTAKES: [what: string, plant: (c: Content) => unknown, expected: string][] = [
  ['a colour that is none', (c) => (c.palette.tomato = 'red'), 'palette.tomato is "red"'],
  ['an unknown ink', (c) => Object.assign(c.materials.tin!, { ink: 'gold' }), 'materials.tin.ink names the ink "gold", which does not exist'],
  ['two materials with one number', (c) => (c.materials.brass!.number = 24), 'materials.tin has the same number as brass'],
  ['a missing field', (c) => Reflect.deleteProperty(c.materials.rubber!, 'coat'), 'materials.rubber has no coat'],
  ['a field nobody knows', (c) => Object.assign(c.packages.tub!, { colour: 'red' }), 'packages.tub has an unknown field colour'],
  ['a label higher than its package', (c) => (c.packages.pot!.label.to = 0.2), 'packages.pot.label does not lie between the bottom and the top'],
  ['a label wider than its face', (c) => (c.packages.bar!.label.around = 0.2), 'packages.bar.label.around is 0.2, but a label of this kind has only 0.150'],
  ['panels on something round', (c) => Object.assign(c.packages.canister!.label, { map: 'panels', around: 0.228 }), 'packages.canister.label covers panels, so it needs corners'],
  ['a stack of leaning bags', (c) => (c.packages.pillow_bag!.stack = 2), 'packages.pillow_bag leans and can therefore not be stacked'],
  ['an id with capitals', (c) => (c.packages.TeaPot = c.packages.tin!), 'packages.TeaPot is not a lower snake case id'],

  ['a room off the grid', (c) => (c.rooms.shed!.x = [15, 20.8]), 'rooms.shed.x[1] is 20.8, which is not a multiple of 0.5'],
  ['rooms that overlap', (c) => (c.rooms.cold!.z = [-21.5, -16.5]), 'rooms.loft overlaps rooms.cold'],
  ['a missing wall', (c) => delete c.walls.shop_left, 'rooms.shop has a gap in its walls at x -0.5'],
  ['a door beyond the end of its wall', (c) => (c.walls.back_left!.openings[0]!.to = -6), 'walls.back_left.stairs_door reaches beyond the end'],
  ['a window of the wrong room', (c) => (c.walls.front!.openings[0]!.joins = ['shed', 'street']), 'walls.front.shop_window does not lie on a side of the room shed'],

  ['a footprint off the grid', (c) => (c.furniture.shelving!.aisle_end!.w = 1.2), 'furniture.shelving.aisle_end.w is 1.2, which is not a multiple of 0.5'],
  ['a board above the top', (c) => (c.furniture.shelving!.wall_shelf!.levels![4]!.y = 1.9), 'furniture.shelving.wall_shelf.levels[4] reaches above the top'],
  ['a board in the way of another', (c) => (c.furniture.shelving!.low_aisle_shelf!.levels![1]!.y = 0.3), 'low_aisle_shelf.levels[0] runs into another level'],
  ['a board on a side nobody uses', (c) => (c.furniture.storage!.storage_rack!.levels![3]!.side = 2), 'storage_rack.levels[3] faces a side nobody can use'],
  ['a till with nowhere to stand', (c) => delete c.furniture.counters!.dots_counter!.points!.customer, 'counters.dots_counter.points has no customer, which a till needs'],
  ['a belt that is too long', (c) => (c.furniture.counters!.dots_counter!.till!.belt.length = 1.4), 'counters.dots_counter.till sticks out of the piece'],
  ['a clock without a height', (c) => delete c.furniture.comfort!.wall_clock!.bottom, 'comfort.wall_clock hangs on a wall and needs a bottom'],
  ['a bench that floats', (c) => (c.furniture.comfort!.bench!.bottom = 0.5), 'comfort.bench has a bottom, but does not hang on a wall'],
  ['a plant in the ceiling', (c) => (c.furniture.comfort!.big_plant!.bottom = 2), 'comfort.big_plant reaches above the ceiling'],
  ['a light outside its lamp', (c) => (c.furniture.light!.globe_lamp!.h = 0.5), 'light.globe_lamp.lamp.y lies outside the lamp'],

  ['an unknown brand', (c) => (c.products[0]!.brand = 'pesk'), 'products.vob_garden_peas.brand names the brand "pesk"'],
  ['a price of 82 cents', (c) => (c.products[0]!.price = 82), 'products.vob_garden_peas.price is 82, which is not a multiple of 5'],
  ['a gift', (c) => (c.products[1]!.cost = 84), 'products.vob_sweetcorn.cost leaves a margin of 1 %'],
  ['a product written down twice', (c) => c.products.push({ ...c.products[2]! }), 'products.vob_chopped_tomatoes exists twice'],
  ['a carton too big for every rack', (c) => (c.products[6]!.carton = 30), 'products.millrace_sugar.carton makes a carton of'],
  ['a line without products', (c) => c.lines.push({ id: 'tea_trolley', name: 'Tea trolley', department: 'groceries', fee: 0, from: 1 }), 'lines.tea_trolley has no products'],

  ['a shelf in front of the door', (c) => Object.assign(c.starts.day1!.furniture[5]!, { x: 6.5, z: -0.5 }), 'starts.day1.furniture[5] (low_aisle_shelf) blocks a door'],
  ['two lamps in one place', (c) => Object.assign(c.starts.day1!.furniture[8]!, { x: 1.75, z: -3.25 }), 'starts.day1.furniture[8] (pendant_lamp) overlaps starts.day1.furniture[7]'],
  ['a clock in a clock', (c) => c.starts.day1!.furniture.push({ kind: 'wall_clock', x: 4.75, z: -5.75 }, { kind: 'wall_clock', x: 4.75, z: -5.75 }), '(wall_clock) overlaps'],
  ['a wall shelf without a wall', (c) => (c.starts.day1!.furniture[4]!.x = 1.25), 'starts.day1.furniture[4] (wall_shelf) does not stand with its back to a wall'],
  ['more tins than fit', (c) => (c.starts.slice!.furniture[2]!.goods!['4:0']![1] = 41), 'starts.slice.furniture[2].goods.4:0 holds 41 and 0 gone, but has room for 40'],
  ['two cartons in one place', (c) => Object.assign(c.starts.slice!.cartons[2]!, { index: 0 }), 'starts.slice.cartons[2] lies where another carton lies'],
  ['a carton in the road of nowhere', (c) => Object.assign(c.starts.slice!.cartons[0]!, { x: 40 }), 'starts.slice.cartons[0] lies neither in a room nor on the pavement'],
];

describe('the content of the game', () => {
  it('is free of mistakes', () => {
    expect(validate(content)).toEqual([]);
  });

  it('is complete where the design counts it', () => {
    const counts = { inks: Object.keys(palette), rooms: rooms.all, packages: packages.all, departments: departments.all, groups: groups.all, brands: brands.all };
    expect(Object.values(counts).map((rows) => rows.length)).toEqual([34, 12, 26, 13, 50, 28]);
  });
});

describe('the validator', () => {
  it.each(MISTAKES)('finds %s', (_, plant, expected) => {
    const copy = structuredClone(content);
    plant(copy);
    expect(validate(copy).filter((problem) => problem.includes(expected))).toHaveLength(1);
  });

  it('reports all of them at once', () => {
    const copy = structuredClone(content);
    for (const [, plant] of MISTAKES) plant(copy);
    const problems = validate(copy);
    expect(MISTAKES.filter(([, , expected]) => !problems.some((problem) => problem.includes(expected))).map(([what]) => what)).toEqual([]);
  });

  it('survives data that is nothing like it should be', () => {
    expect(validate({ ...content, products: 'peas' } as unknown as Content)).toContain('products is "peas", but should be a list');
    expect(validate({ ...content, rooms: { shop: null } } as unknown as Content)).toContain('rooms.shop is null, but should have fields');
  });
});

describe('look-ups', () => {
  it('give rows with their id', () => {
    expect(products.get('vob_garden_peas')).toMatchObject({ id: 'vob_garden_peas', name: 'Garden Peas', package: 'tin' });
    expect(furniture.get('wall_shelf')).toMatchObject({ id: 'wall_shelf', group: 'shelving', w: 1 });
  });

  it('fail loudly', () => {
    expect(products.has('peas')).toBe(false);
    expect(() => products.get('peas')).toThrow('There is no product "peas"');
    expect(() => createTable('gull', [{ id: 'bert' }, { id: 'bert' }])).toThrow('Two entries for gull "bert"');
  });
});
