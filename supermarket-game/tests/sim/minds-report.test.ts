/** What the glasses, the plan and the day sheet will tell the player: always one true reason, and always about the right shelf. */
import { describe, expect, it } from 'vitest';
import { products } from '../../src/data/index';
import {
  darkestCorner, dayInTalk, floorUse, inEyesOf, missedGoods, mostLookedAtNeverBought, reportOn, views, type Verdict,
} from '../../src/sim/look/report';
import { cellOf } from '../../src/sim/state/looks';
import type { Tally } from '../../src/sim/state/stats';
import type { Sim } from '../../src/sim/types';
import { BISCUITS, COFFEE, CORN, FISH, openShop, PASTA, PEAS, refill, shopOf, TEA, visit, wants, type Piece } from './minds-helpers';
import { must } from './shop-helpers';

const wall = (x: number, goods: Piece['goods'] = {}): Piece => ({ kind: 'wall_shelf', x, z: -5.75, goods });
const LAMPS = [[1.25, -4.5], [3.75, -4.5], [6.25, -2.25]];

interface Marks {
  visitors?: number;
  lamps?: number[][];
  isWalked?: (x: number, z: number) => boolean;
}

/** A shop on which people have left their marks: `did` says for each slot what they did with the goods in it. */
function afterVisitors(pieces: Piece[], did: Record<string, Partial<Tally>> = {}, { visitors = 20, lamps = LAMPS, isWalked = () => true }: Marks = {}): Sim {
  const sim = openShop(shopOf(pieces, lamps), { clerk: false });
  const { stats, looks, shop } = sim.state;
  stats.today.visitors = visitors;
  const none = (): Tally => ({ looks: 0, noticed: 0, taken: 0, returned: 0, sold: 0 });
  for (const [slot, tally] of Object.entries(did)) {
    const [piece = 0, level = 0, index = 0] = slot.split(':').map(Number);
    const product = shop.furniture[piece]?.slots[level]?.[index]?.product;
    if (!product) throw new Error(`Nothing stands in ${slot}`);
    Object.assign((stats.today.slots[slot] ??= none()), tally);
    const row = (stats.today.products[product] ??= { ...none(), taken: 0 } as (typeof stats.today.products)[string]);
    for (const [key, value] of Object.entries(tally)) row[key as keyof Tally] += value;
  }
  for (let x = 0.25; x < 7.5; x += 0.5) for (let z = -5.25; z < 0; z += 0.5) if (isWalked(x, z)) looks.today.walked[cellOf(x, z)] = 10;
  return sim;
}

describe('one word for every slot', () => {
  const full = (product: string, level = 3): Piece['goods'] => ({ [`${level}:0`]: [product, 12], [`${level}:1`]: [product, 12] });
  /** Something ordinary beside it, so that there is an average to compare with. */
  const beside = wall(3.5, full(PEAS));
  const usual = { looks: 10, noticed: 6, taken: 4, sold: 4 };
  const judge = (goods: Piece['goods'], did: Partial<Tally>, more: Parameters<typeof afterVisitors>[2] = {}, change: (sim: Sim) => void = () => {}, slot = '3:3:0'): Verdict | undefined => {
    const sim = afterVisitors([wall(2.5, goods), beside], { [slot]: did, '4:3:0': usual }, more);
    change(sim);
    return reportOn(sim, slot)?.verdict;
  };
  const seldom = { looks: 3, noticed: 1, taken: 0, sold: 0 };

  it('the weakest of the factors', () => {
    expect(judge(full(TEA, 0), seldom, {}, undefined, '3:0:0')).toBe('too_low');
    expect(judge(full(TEA, 4), seldom, {}, undefined, '3:4:0')).toBe('too_high');
    expect(judge(full(TEA), seldom, { lamps: [[6.25, -1]] })).toBe('dark');
    expect(judge({ '3:0': [TEA, 1] }, seldom)).toBe('few');
    expect(judge(full(TEA), seldom, {}, (sim) => {
      for (const { slot, pulled } of [{ slot: '3:3:0', pulled: 9 }, { slot: '3:3:1', pulled: 9 }]) {
        refill(sim, slot, 3);
        const [piece = 0, level = 0, index = 0] = slot.split(':').map(Number);
        sim.state.shop.furniture[piece]!.slots[level]![index]!.pulled = pulled;
      }
    })).toBe('untidy');
    const strangers = { ...full(CORN, 1), ...full(FISH, 2), '0:0': PASTA, '0:1': PASTA, ...full('ladle_and_co_tomato_soup', 4) };
    expect(judge({ ...strangers, ...full(TEA) }, seldom)).toBe('misplaced');
  });

  it('or what else keeps people from buying', () => {
    expect(judge(full(TEA), { looks: 12, noticed: 8, taken: 1, returned: 1, sold: 0 }, {}, (sim) => {
      must(sim, { type: 'price.set', product: TEA, price: Math.round((products.get(TEA).price * 1.4) / 5) * 5 });
    })).toBe('dear');
    expect(judge(full(TEA), seldom, { isWalked: (x, z) => x > 5 && z > -3 })).toBe('off_the_path');
    expect(judge(full(TEA), { looks: 12, noticed: 9, taken: 0, sold: 0 })).toBe('not_wanted');
    const door = afterVisitors([{ kind: 'low_aisle_shelf', x: 6.25, z: -1.25, goods: { '2:0': [TEA, 6], '2:1': [TEA, 6] } }, beside], { '3:2:0': seldom, '4:3:0': usual });
    expect(reportOn(door, '3:2:0')?.verdict).toBe('at_the_door');
  });

  it('or that nobody gets there, or nobody with a pram', () => {
    const behind = (gap: number) => {
      const row = [-3.5, -4.5, -5.5].map((z): Piece => ({ kind: 'wall_shelf', x: 0.75 + gap, z, rot: 1, goods: full(PEAS) }));
      return reportOn(afterVisitors([{ kind: 'wall_shelf', x: 0.25, z: -4.5, rot: 1, goods: full(TEA) }, ...row]), '3:3:0');
    };
    expect(behind(0.25)).toMatchObject({ verdict: 'narrow', hasRoomForPrams: false });
    expect(behind(0.75)).toMatchObject({ hasRoomForPrams: false });
    expect(behind(0.75)?.verdict).not.toBe('narrow');
    expect(behind(1)).toMatchObject({ hasRoomForPrams: true });
  });

  it('or that all is well, or that it is too early to tell', () => {
    expect(judge(full(TEA), { looks: 24, noticed: 18, taken: 14, sold: 14 })).toBe('sells_well');
    expect(judge(full(TEA), { looks: 9, noticed: 5, taken: 3, sold: 3 })).toBe('fine');
    expect(judge(full(TEA), {}, { visitors: 2 })).toBe('too_early');
  });

  it('goods side by side are judged as one, an empty slot is sold out, and one without a tag has no report', () => {
    const sim = afterVisitors([wall(2.5, { ...full(TEA), '1:0': [CORN, 1] }), beside], { '3:3:0': { looks: 4, noticed: 3, taken: 2, sold: 2 }, '3:3:1': { looks: 5, noticed: 2, taken: 1, sold: 1 } });
    for (const slot of ['3:3:0', '3:3:1']) expect(reportOn(sim, slot)?.tally).toEqual({ looks: 9, noticed: 5, taken: 3, returned: 0, sold: 3 });
    must(sim, { type: 'slot.sweep', slot: '3:1:0' });
    expect(reportOn(sim, '3:1:0')).toMatchObject({ product: CORN, verdict: 'sold_out', factors: null });
    expect(reportOn(sim, '3:4:0')).toBeNull();
    expect(reportOn(sim, '99:0:0')).toBeNull();
  });
});

describe('the day sheet', () => {
  it('names what most people looked at and nobody bought, and where', () => {
    const goods = [wall(2.5, { '3:0': [TEA, 8], '3:1': [COFFEE, 8] }), wall(3.5, { '3:0': [BISCUITS, 8] })];
    const sim = afterVisitors(goods, { '3:3:0': { looks: 9, noticed: 6 }, '3:3:1': { looks: 14, noticed: 9, taken: 1, sold: 1 }, '4:3:0': { looks: 4, noticed: 2 } });
    expect(mostLookedAtNeverBought(sim)).toMatchObject({ product: TEA, slot: '3:3:0', looks: 9 });
    expect(mostLookedAtNeverBought(afterVisitors(goods, { '3:3:1': { looks: 14, taken: 1, sold: 1 } }))).toBeNull();
  });

  it('names the darkest corner that has something in it', () => {
    // Behind a tall shelf that keeps the light away, and is empty itself.
    const corner: Piece[] = [{ kind: 'wall_shelf', x: 0.25, z: -4.5, rot: 1, goods: { '1:0': [PEAS, 8] } }, { kind: 'wall_shelf', x: 1.75, z: -4.5, rot: 1 }];
    const sim = afterVisitors([wall(3.5, { '3:0': [TEA, 8] }), ...corner], {}, { lamps: [[3.75, -4.5], [6.25, -2.25]] });
    expect(darkestCorner(sim)).toMatchObject({ piece: 4, products: [PEAS], isDark: true });
  });

  it('counts what people went without, and why', () => {
    const sim = openShop(shopOf([wall(2.5, { '3:0': [TEA, 8], '3:1': [TEA, 8] })]), { clerk: false });
    for (const luck of [1, 2, 3]) visit(sim, { kind: 'commuter', luck, needs: wants('soups') });
    expect(missedGoods(sim)).toEqual([{ group: 'soups', why: 'not_carried', count: 3 }]);
    expect(dayInTalk(sim).stats).toBe(sim.state.stats.today);
  });
});

describe('the glasses', () => {
  it('see where people walk, stand and look, and what is in their eyes', () => {
    const sim = openShop(shopOf([wall(2.5, { '3:0': [TEA, 8], '2:0': [PEAS, 8], '2:1': [CORN, 8] }), wall(6.5, { '3:0': [COFFEE, 8] })]), { clerk: false });
    let looked = 0;
    let wanted = 0;
    const { events } = visit(sim, { kind: 'pensioner', luck: 2, needs: wants('tea', 'coffee_and_cocoa') }, (id) => {
      const [view] = views(sim);
      const body = sim.state.bodies[id];
      if (!view || !body || body.role !== 'shopper') return;
      expect(view).toMatchObject({ id, from: { x: body.x, y: body.eye, z: body.z }, heading: body.heading });
      if (view.slot === null || !view.to) return;
      looked++;
      const seen = inEyesOf(sim, id);
      for (const [i, { draw }] of seen.entries()) if (i > 0) expect(draw).toBeLessThanOrEqual(seen[i - 1]!.draw);
      for (const { product, isWanted } of seen) if (isWanted) expect(view.wants).toContain(products.get(product).group);
      if (seen.some(({ isWanted }) => isWanted)) wanted++;
      // Nobody looks at what is behind them.
      if (seen.some(({ slot }) => slot === view.slot)) expect(Math.sin(view.heading) * (view.to.x - body.x) + Math.cos(view.heading) * (view.to.z - body.z)).toBeGreaterThan(-0.1);
    });
    expect(looked).toBeGreaterThan(20);
    expect(wanted).toBeGreaterThan(5);

    const { size, cells } = floorUse(sim);
    expect(size).toBe(0.5);
    const left = events.find((event) => event.type === 'shopper.left');
    const looks = cells.reduce((sum, { walked, stood }) => sum + walked + stood, 0);
    expect(Math.abs(looks - (left?.type === 'shopper.left' ? left.seconds * 2 : 0))).toBeLessThan(8);
    // They stood before the shelf with the tea, and walked there from the door.
    expect(cells.filter(({ x, z, stood }) => stood > 0 && Math.hypot(x - 2.25, z + 5) < 1.2).length).toBeGreaterThan(0);
    expect(cells.filter(({ x, z, walked }) => walked > 0 && Math.hypot(x - 6.5, z) < 1.5).length).toBeGreaterThan(0);
  });
});
