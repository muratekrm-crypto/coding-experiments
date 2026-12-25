/** Visits from door to door: what people do when they find something, when they do not, and what they say about it. */
import { describe, expect, it } from 'vitest';
import { products } from '../../src/data/index';
import { kinds, type KindId } from '../../src/data/kinds';
import { luckOf } from '../../src/sim/mind/luck';
import type { Doing } from '../../src/sim/state/shoppers';
import type { Sim, SimEvent } from '../../src/sim/types';
import {
  BISCUITS, COFFEE, CORN, CRISPS, FISH, only, openShop, PASTA, PEAS, playUntil, refill, send, shopOf, SUGAR, TEA, visit, wants, type Piece, type Visit, type Who,
} from './minds-helpers';
import { busyShop } from './minds-lab';
import { must } from './shop-helpers';

const PEOPLE: Who[] = (['commuter', 'pensioner', 'parent'] as const).flatMap((kind) => [1, 2, 3, 4].map((luck) => ({ kind, luck })));

/** The first few people of a kind for whom chance has decided this way: people keep their nature in every shop. */
function peopleWho(kind: KindId, does: (who: { luck: number }) => boolean, many = 6): Who[] {
  return Array.from({ length: 400 }, (_, luck) => ({ kind, luck })).filter(does).slice(0, many);
}

const asks = (kind: KindId) => (who: { luck: number }) => luckOf(who, 'asks') < kinds.get(kind).asks;
const neverAsks = (kind: KindId) => (who: { luck: number }) => !asks(kind)(who);

/** All slots of one board, from left to right. */
const board = (level: number, product: string, count = 8, slots = 2): Record<string, [string, number]> =>
  Object.fromEntries(Array.from({ length: slots }, (_, i) => [`${level}:${i}`, [product, count]]));

const wall = (x: number, goods: Piece['goods'] = {}): Piece => ({ kind: 'wall_shelf', x, z: -5.75, goods });
const keysOf = ({ said }: Visit) => said.map(({ key }) => key);
/** So many times the fair price. */
const price = (sim: Sim, product: string, part: number) => must(sim, { type: 'price.set', product, price: Math.round((products.get(product).price * part) / 5) * 5 });

describe('tea on the floor of a dark corner, behind a tall shelf', () => {
  const lamps = [[3.75, -1.75], [3.75, -4.5], [6.25, -2.25]];
  const shop = () => openShop(shopOf([
    { kind: 'wall_shelf', x: 0.25, z: -4.5, rot: 1, goods: board(0, TEA) },
    { kind: 'wall_shelf', x: 1.75, z: -4.5, rot: 1 },
    wall(3.5, { ...board(2, PEAS), ...board(1, CORN) }),
    wall(4.5, { ...board(2, BISCUITS), ...board(1, SUGAR) }),
  ], lamps), { clerk: false });
  const moveIt = (sim: Sim) => must(sim, { type: 'slot.swap', a: '3:0:0', b: '5:3:0' });

  it('people leave without it and say so; after one move the next one buys it', () => {
    const sim = shop();
    const first = visit(sim, { kind: 'commuter', luck: 1, needs: wants('tea') });
    expect(first.held).not.toContain(TEA);
    expect(first.left.without).toEqual([{ group: 'tea', why: 'too_low' }]);
    expect(first.said).toContainEqual(expect.objectContaining({ key: 'not_found', product: TEA, reason: 'too_low', slot: '3:0:0' }));

    moveIt(sim);
    const next = visit(sim, { kind: 'commuter', luck: 51, needs: wants('tea') });
    expect(next.held).toContain(TEA);
    expect(keysOf(next)).not.toContain('not_found');
  });

  it('it is not up to who comes: hardly anybody finds it down there, and everybody does afterwards', () => {
    const [before, after] = [shop(), shop()];
    moveIt(after);
    const find = (sim: Sim, slot: string) => PEOPLE.filter((who) => {
      refill(sim, slot, 8);
      return visit(sim, { ...who, needs: wants('tea') }).held.includes(TEA);
    });
    expect(find(before, '3:0:0').length).toBeLessThanOrEqual(2);
    expect(find(after, '5:3:0')).toHaveLength(PEOPLE.length);
  });
});

describe('a thing on the list', () => {
  const shelf = (goods: Piece['goods'], more: Partial<Parameters<typeof openShop>[1]> = {}) => openShop(shopOf([wall(2.5, goods)]), { clerk: false, ...more });
  const [who] = peopleWho('commuter', neverAsks('commuter'));

  it('sold out: they take another one of the kind if it is near, or say that the shelf is empty and go without', () => {
    const SMOKED = 'fennimore_smoked_tea';
    const sim = shelf({ '3:0': [TEA, 1], '3:1': [SMOKED, 8] });
    must(sim, { type: 'slot.sweep', slot: '3:3:0' });
    expect(visit(sim, { ...who!, needs: wants('tea') }).held).toEqual([SMOKED]);
    const picky = visit(sim, { ...who!, luck: who!.luck! + 1, needs: [{ group: 'tea', product: TEA, units: 1 }] });
    expect(picky.held).toEqual([]);
    expect(picky.left.without).toEqual([{ group: 'tea', why: 'sold_out' }]);
    expect(picky.said).toContainEqual(expect.objectContaining({ key: 'empty', product: TEA }));
  });

  it('too dear: it goes back to where it stood, and they take a cheaper one or none', () => {
    const JAM = ['bramble_end_plum_jam', 'bramble_end_marmalade'] as const;
    const sim = shelf({ '3:0': [JAM[0], 20], '3:1': [JAM[1], 20] });
    price(sim, JAM[0], 1.9);
    const held = PEOPLE.flatMap((one) => visit(sim, { ...one, needs: wants('spreads') }).held);
    expect(new Set(held)).toEqual(new Set([JAM[1]]));
    // One in thirty has made up their mind to pay less than the fair price.
    expect(held.length).toBeGreaterThanOrEqual(PEOPLE.length - 1);

    price(sim, JAM[1], 1.9);
    const taken: number[] = [];
    for (const one of PEOPLE) {
      const now = visit(sim, { ...one, needs: wants('spreads') });
      expect(now.held).toEqual([]);
      expect(now.left.without).toEqual([{ group: 'spreads', why: 'dear' }]);
      expect(now.left.causes).toContain('dear');
      const back = only(now.events, 'slot.returned').length;
      expect(only(now.events, 'slot.taken')).toHaveLength(back);
      taken.push(back);
    }
    // Some only shake their heads, others take it into the hand first.
    expect(taken.filter((many) => many > 0).length).toBeGreaterThanOrEqual(PEOPLE.length / 3);
  });

  it('nobody buys what they cannot pay', () => {
    const sim = shelf(board(3, COFFEE));
    const poor = visit(sim, { ...who!, money: 200, needs: wants('coffee_and_cocoa') });
    expect(poor.held).toEqual([]);
    expect(poor.left.without).toEqual([{ group: 'coffee_and_cocoa', why: 'purse' }]);
  });

  it('a bargain pleases, and some take one more', () => {
    const many = (part: number) => {
      const sim = shelf(board(3, TEA, 20));
      if (part !== 1) price(sim, TEA, part);
      const visits = PEOPLE.map((one) => visit(sim, { ...one, needs: wants('tea') }));
      return { units: visits.flatMap(({ held }) => held).length, pleased: visits.filter(({ left }) => left.causes.includes('cheap')).length };
    };
    expect(many(1)).toEqual({ units: PEOPLE.length, pleased: 0 });
    const bargain = many(0.75);
    expect(bargain.pleased).toBe(PEOPLE.length);
    expect(bargain.units).toBeGreaterThan(PEOPLE.length);
  });

  it('whoever knows where it stood yesterday goes straight there, and says so if it has moved', () => {
    // Yesterday it stood on the floor by the side wall. Today it may stand at the back, where one does not see it from there.
    const shop = (isMoved: boolean) => openShop(shopOf([
      { kind: 'wall_shelf', x: 0.25, z: -1.25, rot: 1, goods: board(isMoved ? 3 : 0, isMoved ? PASTA : TEA) },
      { kind: 'wall_shelf', x: 2, z: -3.75, rot: 0 }, wall(1.25, isMoved ? board(3, TEA) : board(3, PASTA)),
    ]), { clerk: false });
    const known = [{ group: 'tea', units: 1, known: '3:0:0' }];
    const there = visit(shop(false), { ...who!, needs: known });
    expect(there.held).toEqual([TEA]);
    expect(only(there.events, 'slot.taken')[0]?.slot).toBe('3:0:0');

    const lost = visit(shop(true), { ...who!, needs: known });
    expect(lost.held).toEqual([TEA]);
    expect(lost.said).toContainEqual(expect.objectContaining({ key: 'moved', product: TEA, slot: '3:0:0' }));
  });

  it('they ask somebody who is near, are told where it is, and find it', () => {
    const askers = peopleWho('pensioner', asks('pensioner'), 3);
    for (const asker of askers) {
      const sim = openShop(shopOf([
        { kind: 'wall_shelf', x: 0.25, z: -4.5, rot: 1, goods: board(0, TEA) }, wall(2.5, { ...board(2, PEAS), ...board(1, CORN) }),
      ], [[3.75, -1.75], [6.25, -2.25]]), { clerk: false });
      must(sim, { type: 'player.pose', x: 2.6, z: -3.9, heading: 0, pitch: 0, crouched: false });
      const told = visit(sim, { ...asker, needs: wants('tea') });
      expect(only(told.events, 'shopper.asked')).toEqual([expect.objectContaining({ of: 0, group: 'tea' })]);
      expect(only(told.events, 'shopper.helped')).toEqual([expect.objectContaining({ by: 0, knows: true })]);
      expect(told.held).toEqual([TEA]);
    }
  });

  it('they do not walk up to a shelf that is for something else, and turn away from one if they see it only on the way', () => {
    // Soap on the way to the tea.
    const soap = { ...board(1, PEAS), ...board(2, CORN), ...board(3, FISH) };
    const sim = openShop(shopOf([{ kind: 'wall_shelf', x: 4, z: -4.25, rot: 0, goods: soap }, wall(1.25, { ...board(1, SUGAR), ...board(2, BISCUITS), ...board(3, COFFEE) })]), { clerk: false });
    const stops = PEOPLE.map((one) => {
      const all = new Set<number>();
      visit(sim, { ...one, needs: wants('tea') }, (id) => {
        const shopper = sim.state.shoppers[id];
        if (shopper?.doing === 'scans' && shopper.skipped.length + shopper.round.length < 3) all.add((shopper.round.at(-1) ?? 0) >> 2);
      });
      return [...all];
    });
    // Tea belongs to biscuits, sugar and coffee, not to tins.
    expect(stops.filter(([first]) => first === 4).length).toBeGreaterThan(PEOPLE.length * 0.7);
  });
});

it('whoever comes into a shop with many rooms does not overlook the shelves of the first one for those they see through the passage', () => {
  const sim = openShop(busyShop(), { clerk: false });
  const shelves = PEOPLE.slice(0, 8).map((who) => {
    // Tins stand along the walls of the first room, behind the counters.
    const id = send(sim, { ...who, needs: wants('tinned_vegetables') });
    playUntil(sim, () => (sim.state.shoppers[id]?.round.length ?? 0) > 0);
    return sim.state.shop.furniture[(sim.state.shoppers[id]?.round[0] ?? 0) >> 2]?.x ?? NaN;
  });
  // The nearest one in the next room is just as far away, and holds tins, too.
  expect(shelves.filter((x) => x < 8).length).toBeGreaterThanOrEqual(3);
});

describe('a narrow aisle', () => {
  /** Tea on the wall, and a row of shelves that stands `gap` metres in front of it. */
  const aisle = (gap: number, more: Piece[] = []) => openShop(shopOf([
    { kind: 'wall_shelf', x: 0.25, z: -4.5, rot: 1, goods: board(3, TEA) },
    ...[-3.5, -4.5, -5.5].map((z): Piece => ({ kind: 'wall_shelf', x: 0.75 + gap, z, rot: 1, goods: board(3, PEAS) })),
    ...more,
  ]), { clerk: false });
  const parent = (luck: number): Who => ({ kind: 'parent', luck, needs: wants('tea') });

  it('with a pram they come up to it, see that it is too narrow, say so, and go without', () => {
    for (const luck of [1, 2, 3]) {
      const { held, said, left } = visit(aisle(0.75), parent(luck));
      expect(held).toEqual([]);
      expect(left.without).toEqual([{ group: 'tea', why: 'narrow' }]);
      const [first] = said;
      expect(first?.key).toBe('narrow');
      // Where it begins, two steps from the tea.
      expect(Math.hypot((first?.point.x ?? 9) - 0.75, (first?.point.z ?? 9) + 3.4)).toBeLessThan(0.6);
      expect(visit(aisle(1), parent(luck)).held).toEqual([TEA]);
    }
    expect(visit(aisle(0.75), { ...parent(1), kind: 'commuter' }).held).toEqual([TEA]);
  });

  it('if the same thing stands somewhere else as well, they take it there', () => {
    const sims = [1, 2, 3].map((luck) => visit(aisle(0.75, [{ kind: 'wall_shelf', x: 4.5, z: -5.75, goods: board(3, TEA) }]), parent(luck)));
    for (const { held, left } of sims) {
      expect(held).toEqual([TEA]);
      expect(left.causes).not.toContain('not_found');
    }
  });
});

describe('a thing that is not on the list', () => {
  it('nobody buys it unnoticed: the head turns, the step slows, and only then they go there', () => {
    const sim = openShop(shopOf([wall(1, board(3, TEA)), wall(3.5, board(3, BISCUITS))]), { clerk: false });
    let noticed = 0;
    for (const who of PEOPLE) {
      const { events } = visit(sim, { ...who, needs: wants('tea') }, (id) => {
        const [shopper, body] = [sim.state.shoppers[id], sim.state.bodies[id]];
        if (shopper?.thought?.product !== BISCUITS || !body) return;
        noticed++;
        expect(body.gesture).toMatchObject({ kind: 'look' });
        expect(body.gesture!.target!.y).toBeGreaterThan(1);
        const walk = sim.state.walking.walks[id];
        if (walk?.goal) expect(walk.pace).toBeLessThan(body.pace * 0.7);
      });
      const taken = events.findIndex((event) => event.type === 'slot.taken' && event.product === BISCUITS);
      const seen = events.findIndex((event) => event.type === 'shopper.noticed' && event.product === BISCUITS);
      if (taken >= 0) expect(seen).toBeGreaterThanOrEqual(0);
      if (taken >= 0) expect(taken).toBeGreaterThan(seen);
    }
    expect(noticed).toBeGreaterThan(0);
  });

  it('goods that go together sell each other: biscuits beside the tea people came for, but not beside the coffee', () => {
    const people = [...PEOPLE, ...PEOPLE.map((who) => ({ ...who, luck: who.luck! + 20 }))];
    const visitsTo = (product: string, group: string) => {
      const sim = openShop(shopOf([wall(4.5, { '3:0': [product, 12], '3:1': [BISCUITS, 12] })]), { clerk: false });
      return people.map((who) => {
        for (const slot of ['3:3:0', '3:3:1']) refill(sim, slot, 12);
        return visit(sim, { ...who, needs: wants(group) });
      });
    };
    const [tea, coffee] = [visitsTo(TEA, 'tea'), visitsTo(COFFEE, 'coffee_and_cocoa')];
    const biscuits = (visits: Visit[]) => visits.filter(({ held }) => held.includes(BISCUITS));
    const pairedIn = (visits: Visit[]) => visits.flatMap(({ events }) => only(events, 'shopper.paired'));
    expect(biscuits(tea).length).toBeGreaterThan(biscuits(coffee).length * 1.2);
    expect(pairedIn(coffee)).toEqual([]);
    expect(pairedIn(tea).length).toBeGreaterThan(biscuits(tea).length / 2);
    for (const event of pairedIn(tea)) expect(event).toMatchObject({ product: BISCUITS, group: 'biscuits', with: 'tea', slot: '3:3:1' });
  });
});

describe('hands and time', () => {
  /** What somebody did with their hands, one entry for each new gesture, and how far they moved meanwhile. */
  function gesturesOf(sim: Sim, who: Who) {
    const all: { doing: Doing; kind: string; seconds: number; y: number | null; metres: number }[] = [];
    let last: object | null = null;
    let from = { x: 0, z: 0 };
    visit(sim, who, (id) => {
      const [shopper, body] = [sim.state.shoppers[id], sim.state.bodies[id]];
      if (!shopper || !body?.gesture) return;
      if (body.gesture !== last) {
        all.push({ doing: shopper.doing, kind: body.gesture.kind, seconds: (body.gesture.duration ?? 0) / 10, y: body.gesture.target?.y ?? null, metres: 0 });
        from = { x: body.x, z: body.z };
      } else if (sim.state.tick <= body.gesture.start + (body.gesture.duration ?? 0)) {
        all.at(-1)!.metres = Math.hypot(body.x - from.x, body.z - from.z);
      }
      last = body.gesture;
    });
    return all.filter(({ doing }) => doing === 'reaches' || doing === 'stows');
  }

  it('reaching takes as long as the height asks for, and nobody walks on before the thing is in the basket', () => {
    const onBoard = (level: number) => {
      const sim = openShop(shopOf([wall(2.5, board(level, TEA))]), { clerk: false });
      return gesturesOf(sim, { kind: 'pensioner', luck: 3, needs: [{ group: 'tea', units: 2, known: `3:${level}:0` }] });
    };
    for (const [level, reach, stow] of [[0, 1.2, 1], [2, 0.7, 0.6], [4, 0.9, 0.6]] as const) {
      const hands = onBoard(level);
      expect(hands.map(({ kind, seconds }) => [kind, seconds])).toEqual([['reach', reach], ['put', stow], ['reach', reach], ['put', 0.4]]);
      for (const { kind, y, metres } of hands) {
        if (kind === 'put') expect(y).toBeNull();
        expect(metres).toBeLessThan(0.1);
      }
    }
  });

  it('whoever asks looks the other one in the face', () => {
    const [asker] = peopleWho('pensioner', asks('pensioner'), 1);
    const sim = openShop(shopOf([wall(2.5, { ...board(2, PEAS), ...board(1, CORN) })]), { clerk: false });
    must(sim, { type: 'player.pose', x: 2.6, z: -3.9, heading: 0, pitch: 0, crouched: false });
    const targets: unknown[] = [];
    visit(sim, { ...asker!, needs: wants('tea') }, (id) => {
      const { gesture } = sim.state.bodies[id]!;
      if (gesture?.kind === 'talk') targets.push(gesture.target);
    });
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) expect(target).toEqual({ x: 2.6, y: 1.6, z: -3.9 });
  });
});

describe('waiting', () => {
  it('nobody serves: they look at the watch, fold their arms, sigh, and in the end leave everything on the counter', () => {
    const sim = openShop(shopOf([wall(2.5, board(3, TEA, 20))]), { clerk: false });
    const people = [1, 2, 3, 4, 5, 6, 7].map((luck) => send(sim, { kind: 'commuter', luck, needs: wants('tea') }));
    const signs: Record<number, string[]> = {};
    const isOver = (events: SimEvent[]) => only(events, 'shopper.left').length === people.length;
    const events = playUntil(sim, isOver, 3000, () => {
      for (const id of people) {
        const gesture = sim.state.bodies[id]?.gesture?.kind;
        if (gesture && sim.state.shoppers[id]?.doing === 'queues' && signs[id]?.at(-1) !== gesture) (signs[id] ??= []).push(gesture);
      }
    });
    // Whoever is at the counter shows it in the way of the till: see till.waited.
    const inLine = Object.values(signs).filter((all) => all.includes('sigh'));
    expect(inLine.length).toBeGreaterThan(1);
    for (const all of inLine) expect(all.slice(all.indexOf('watch'))).toEqual(['watch', 'fold', 'sigh']);
    for (const left of only(events, 'shopper.left')) {
      expect(left).toMatchObject({ bought: 0, cents: 0, without: [{ group: 'tea', why: 'waited' }], score: { waiting: 0, found: 0 } });
      expect(left.causes).toContain('waiting');
      expect(sim.state.bodies[left.id]?.hands ?? { left: null, right: null }).toEqual({ left: null, right: null });
    }
    expect(only(events, 'till.leftBehind').length).toBeGreaterThan(0);
  });
});

describe('talk', () => {
  it('nobody says more than three things, the same thing twice, or anything the shop has not done to them', () => {
    // A dark shop with an empty shelf and high prices: there is a lot to complain about.
    const sim = openShop(shopOf([
      wall(1, { ...board(3, TEA), ...board(0, CRISPS) }), wall(3.5, { ...board(1, PEAS), '3:0': [COFFEE, 1] }),
    ], [[6.25, -2.25]]), { clerk: false });
    must(sim, { type: 'slot.sweep', slot: '4:3:0' });
    price(sim, TEA, 1.8);
    for (const who of PEOPLE) {
      const { said, left } = visit(sim, { ...who, needs: wants('tea', 'coffee_and_cocoa', 'soups', 'tinned_vegetables') });
      expect(said.length).toBeLessThanOrEqual(3);
      expect(said.length).toBeGreaterThan(0);
      expect(new Set(said.map(({ key, product, group }) => `${key} ${product ?? group}`)).size).toBe(said.length);
      for (const { key } of said) if (key !== 'asks' && key !== 'thanks' && key !== 'found') expect(left.causes).toContain(key);
    }
  });
});
