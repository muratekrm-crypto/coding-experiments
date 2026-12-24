/** Nobody stands about for ever: no place without a way out, no walk that contradicts itself, and a watch that helps when all else fails. */
import { describe, expect, it } from 'vitest';
import { createSim, loadSim } from '../../src/sim/kernel';
import { canGetTo, standsAt } from '../../src/sim/nav/ask';
import { footOf, roomAt, waysFor } from '../../src/sim/nav/floor';
import { exitPoint } from '../../src/sim/nav/places';
import { reasonOf } from '../../src/sim/nav/watch';
import { shutOffFromWheels } from '../../src/sim/nav/wheels';
import type { Exit, Goal } from '../../src/sim/state/walking';
import { systems } from '../../src/sim/systems/index';
import { walkTo } from '../../src/sim/systems/movement';
import { whyNotHere } from '../../src/sim/systems/placing';
import type { Sim, SimEvent, SimSystem } from '../../src/sim/types';
import { bareShop } from '../../src/test/fullshop';
import { startPreset } from '../../src/test/presets';
import { describeOnce, SIM } from '../lib/once.mjs';
import { only, openShop, send as sendShopper, shopOf, TEA, wants, type Piece } from './minds-helpers';
import { busyShop, playDay, startShop } from './minds-lab';
import { arrivals, bodyOf, drop, play, put, send, shopWith, walksOf } from './nav-helpers';
import { must } from './shop-helpers';
import { startCrowd } from './walk-lab';

/**
 * It leaves a gap beside the open leaf of the shop door into which a pram can squeeze, but through which no way leads.
 * A parent who made way for somebody got behind it and stood there for ever.
 */
const BESIDE_THE_DOOR = { kind: 'aisle_end' as const, x: 7, z: -2.25 };
const OUT: Goal = { to: 'door', door: 'shop_door', side: 'out' };

const helped = (events: SimEvent[]) => events.flatMap((event) => (event.type === 'walk.helped' ? [event.how] : []));

describe('a place in which somebody fits', () => {
  const doorways = [-1.5, -1.75, -2, -2.25].flatMap((z) => [0.28, 0.5].map((radius): [number, number] => [radius, z]));
  it.each(doorways)('has a way out, wherever it is: radius %d, and a shelf that stands %d behind the door', (radius, at) => {
    const sim = shopWith([{ ...BESIDE_THE_DOOR, z: at }]);
    let places = 0;
    for (let x = 4.45; x < 7.8; x += 0.25) {
      for (let z = -3.2; z < 0; z += 0.25) {
        if (roomAt(sim.derived.walkFloor, x, z) < radius - 0.08) continue;
        places++;
        const id = put(sim, x, z, { radius });
        send(sim, id, OUT);
        const events = play(sim, 120, (all) => arrivals(all).length > 0, () => expect(walksOf(sim)).toEqual([]));
        expect(events.map(({ type }) => type)).not.toContain('walk.failed');
        must(sim, { type: 'body.remove', id });
      }
    }
    expect(places).toBeGreaterThan(80);
    expect(sim.state.walking.helped).toBe(0);
  });

  it('is no floor if it does not hang together with the street', () => {
    const sim = shopWith([BESIDE_THE_DOOR]);
    const floor = sim.derived.walkFloor;
    const at = { x: 3, z: -2 };
    const foot = (radius: number) => footOf(floor, waysFor(floor, { radius, role: 'shopper' }), at, radius - 0.08);
    expect(foot(0.28)).toBeGreaterThan(0);
    expect(foot(0.5)).toBe(-1);
    const id = put(sim, 6.5, -0.8, { radius: 0.5 });
    send(sim, id, { to: 'point', ...at });
    expect(play(sim, 5, (all) => only(all, 'walk.failed').length > 0).at(-1)).toMatchObject({ reason: 'unreachable' });
  });

  it('is not to be reached if the only way there leads out by one door and in again by another', () => {
    const { state } = startPreset('full_shop', { bot: true });
    const { furniture, rooms } = state.shop;
    // The shop and the one at the corner, and between them room for people, but not for a pram.
    const shelf = Object.values(furniture).find(({ kind }) => kind === 'low_aisle_shelf')!;
    state.shop.furniture = Object.fromEntries([-3.9, -2.7].map((z, i) => [i + 1, { ...shelf, id: i + 1, x: 15.5, z, rot: 0 }]));
    state.shop.rooms = Object.fromEntries((['shop', 'tailor', 'corner'] as const).map((id) => [id, rooms[id]]));
    state.tills = {};
    const sim = loadSim(structuredClone(state));
    const [slim, wide] = [put(sim, 20, -5), put(sim, 20, -3, { radius: 0.5 })];
    const over: Goal = { to: 'point', x: 11, z: -2.75 };
    for (const id of [slim, wide]) send(sim, id, over);
    expect([slim, wide].map((id) => canGetTo(sim, id, over))).toEqual([true, false]);
    const events = play(sim, 200, (all) => arrivals(all).length > 0, () => expect(walksOf(sim)).toEqual([]));
    expect(arrivals(events)).toEqual([slim]);
    expect(only(events, 'walk.failed')).toMatchObject([{ id: wide, reason: 'unreachable' }]);
    expect(only(events, 'door.passed')).toEqual([]);
    // Out into the street there is a way for both.
    send(sim, wide, { to: 'door', door: 'corner_side_door', side: 'out' });
    play(sim, 200, (all) => arrivals(all).includes(wide));
  });

  it('is there at every end of the street, for people of any width', () => {
    const { derived } = startPreset('slice', { seed: 1 });
    for (const exit of ['left', 'right', 'far_left', 'far_right', 'side'] satisfies Exit[]) {
      for (const radius of [0.24, 0.28, 0.5]) {
        for (const role of ['shopper', 'pedestrian'] as const) {
          expect(footOf(derived.walkFloor, waysFor(derived.walkFloor, { radius, role }), exitPoint(exit), radius - 0.08), `${exit} ${radius}`).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});

describe('before a piece is placed', () => {
  it('one can ask what prams would not get to any more, although it may stand there', () => {
    const sim = startPreset('slice', { bot: true });
    const wish = { ...BESIDE_THE_DOOR, rot: 0 as const };
    expect(whyNotHere(sim.state, sim.derived, wish)).toBeNull();
    const pieces = Object.values(sim.state.shop.furniture);
    const spots = shutOffFromWheels(sim, wish);
    // The whole shop, the counter with it.
    expect(spots).toContainEqual({ piece: pieces.find(({ kind }) => kind === 'dots_counter')!.id, side: null });
    expect(spots.length).toBeGreaterThan(5);
    expect(shutOffFromWheels(sim, { ...wish, x: 4, z: -3.25 })).toEqual([]);
    expect(Object.values(sim.state.shop.furniture)).toEqual(pieces);
  });
});

describe('a shop that was saved while somebody stood behind the gap', () => {
  it('comes back to life: they walk out', () => {
    const shop = shopOf([BESIDE_THE_DOOR, { kind: 'wall_shelf', x: 2.5, z: -5.75, goods: { '3:0': [TEA, 12] } }]);
    const sim = openShop(shop, { clerk: false });
    const id = sendShopper(sim, { kind: 'parent' });
    sim.tick();
    Object.assign(sim.state.bodies[id]!, { x: 4.65, z: -0.55, role: 'shopper' });
    Object.assign(sim.state.shoppers[id]!, { doing: 'leaves', record: { ...sim.state.shoppers[id]!.record, entered: 1 } });
    // As it was saved before anybody watched.
    const saved = JSON.parse(JSON.stringify(sim.state));
    delete saved.walking.helped;
    for (const walk of Object.values<{ watch?: unknown }>(saved.walking.walks)) delete walk.watch;

    const loaded = loadSim(saved);
    let { x, z } = bodyOf(loaded, id);
    const events = play(loaded, 600, (all) => only(all, 'shopper.left').length > 0, () => {
      const body = bodyOf(loaded, id);
      expect(Math.hypot(body.x - x, body.z - z)).toBeLessThan(0.2);
      ({ x, z } = body);
    });
    expect(only(events, 'walk.rescued')).toHaveLength(1);
    expect(loaded.state.walking.helped).toBe(0);
  });
});

describe('a shop that is too narrow', () => {
  const TEA_AT_THE_BACK: Piece = { kind: 'wall_shelf', x: 2.5, z: -5.75, goods: { '3:0': [TEA, 12] } };

  it('tells its player at the door: whoever finds it full of cartons shrugs there, and walks on', () => {
    const cartons = [5.95, 6.35, 6.75, 7.05].map((x) => ({ product: TEA, x, z: 0.3 }));
    const sim = openShop({ ...shopOf([TEA_AT_THE_BACK]), cartons });
    const people = [sendShopper(sim, { kind: 'commuter' }), sendShopper(sim, { kind: 'parent' })];
    const events = play(sim, 600, (all) => only(all, 'shopper.turnedAway').length === people.length, () => {
      for (const id of people) if (sim.state.shoppers[id]?.doing === 'wonders') expect(Math.hypot(bodyOf(sim, id).x - 6.5, bodyOf(sim, id).z)).toBeLessThan(2);
    });
    // Out loud, but not each of them.
    expect(only(events, 'shopper.remarked').map(({ key }) => key)).toEqual(['narrow']);
    // Once from the end of the street, once at the door.
    expect(only(events, 'walk.failed').filter(({ goal }) => goal.to === 'door')).toHaveLength(4);
    play(sim, 600, () => Object.keys(sim.state.shoppers).length === 0);
    expect(sim.state.walking.helped).toBe(0);
  });

  it('gets its goods back from a parent who does not get to the counter', () => {
    const sim = openShop(shopOf([TEA_AT_THE_BACK, BESIDE_THE_DOOR, { kind: 'low_aisle_shelf', x: 5.5, z: -2.25 }]));
    const id = sendShopper(sim, { kind: 'parent', needs: wants('tea') });
    const events = play(sim, 1200, () => !(id in sim.state.shoppers));
    expect(only(events, 'slot.taken').length).toBeGreaterThan(0);
    expect(only(events, 'walk.failed').at(-1)).toMatchObject({ goal: { to: 'queue' }, reason: 'unreachable' });
    expect(only(events, 'shopper.left')).toMatchObject([{ bought: 0, causes: ['narrow'] }]);
    expect(only(events, 'goods.lost')).toEqual([]);
    // They think it over for a while: that is no case for the watch.
    expect(sim.state.walking.helped).toBe(0);
  });
});

describe('whoever waits for a way', () => {
  it('gets it in turn, even if others ask for one that does not exist in every tick', () => {
    const sim = shopWith([], [], true);
    const stubborn = Array.from({ length: 12 }, (_, i) => put(sim, 0.6 + (i % 6) * 0.7, -1 - Math.floor(i / 6) * 0.8));
    const last = put(sim, 6, -2);
    send(sim, last, OUT);
    play(sim, 100, (all) => arrivals(all).includes(last), () => {
      for (const id of stubborn) send(sim, id, { to: 'point', x: 2, z: -9 });
    });
  });

  it('follows its line when the counter is moved, round whatever is in between', () => {
    const sim = shopWith([{ kind: 'low_aisle_shelf', x: 4, z: -2, rot: 1 }, { kind: 'low_aisle_shelf', x: 4, z: -3, rot: 1 }]);
    const line = [0, 1].map((i) => put(sim, 6 - i * 0.7, -1.2));
    const isServed = () => standsAt(sim, 1, 0) !== null && standsAt(sim, 1, 1) !== null;
    for (const id of line) send(sim, id, { to: 'queue', piece: 1 });
    play(sim, 200, isServed);
    drop(sim, 1, 1.75, -4);
    sim.tick();
    expect(isServed()).toBe(false);
    play(sim, 200, isServed, () => expect(walksOf(sim)).toEqual([]));
    expect(line.every((id) => bodyOf(sim, id).x < 3.5)).toBe(true);
    expect(sim.state.walking.helped).toBe(0);
  });

  it.each([[9, 1], [16, 2]])('comes out from under a shelf also when %d others stand all round it, %d deep', (others, deep) => {
    const sim = startPreset('slice', { bot: true });
    const id = put(sim, 4, -2);
    for (let i = 0; i < others; i++) {
      const [turn, far] = [(i * deep * 2 * Math.PI) / others, 1.05 + 0.55 * (i % deep)];
      put(sim, 4 + Math.sin(turn) * far, -2 + Math.cos(turn) * far);
    }
    drop(sim, 5, 4, -2);
    play(sim, 100, () => sim.state.walking.walks[id]!.out === null && Math.hypot(bodyOf(sim, id).x - 4, bodyOf(sim, id).z + 2) > 0.5);
  });

  it('says excuse me to a player who stands in the only way out, and goes when there is room', () => {
    // They would step aside, but there is a wall.
    const shelves = [5, 6].map((x) => ({ kind: 'wall_shelf' as const, x, z: -5.75 }));
    const sim = shopWith([...shelves, { kind: 'dots_counter', x: 6.25, z: -4 }], [], false);
    const stand = (x: number, z: number) => must(sim, { type: 'player.pose', x, z, heading: 0, pitch: 0, crouched: false });
    stand(6.44, -5);
    const id = put(sim, 6.7, -5.51);
    send(sim, id, OUT);
    const events = play(sim, 250, () => sim.state.tick >= 250);
    expect(only(events, 'walk.excused').map(({ to }) => to)).toEqual([0, 0]);
    expect(reasonOf(sim.state, id)).toBe('people');
    expect(bodyOf(sim, id).waitsFor).toBe(0);
    stand(2, -2);
    send(sim, id, OUT);
    play(sim, 120, (all) => arrivals(all).includes(id));
  });
});

describe('a player at the door', () => {
  /** As in a shop on its first day: the leaf of the door stands open on the left, a stack of baskets on the right. */
  const doorway = (x: number, z: number) => {
    const sim = shopWith([{ kind: 'basket_stack', x: 7.75, z: -0.75, rot: 3 }], [], false);
    must(sim, { type: 'player.pose', x, z, heading: 0, pitch: 0, crouched: false });
    return sim;
  };
  const AT_THE_SIGN = [-1.4, -1.2, -1, -0.8, -0.6].flatMap((z) => [6.3, 6.45, 6.6, 6.75].map((x): [number, number] => [x, z]));

  it('who turns the sign is walked round within ten seconds, on the side where there is room', () => {
    for (const [x, z] of AT_THE_SIGN) {
      for (const from of [{ x: 5.99, z: -1.51 }, { x: 4, z: -3 }, { x: 7, z: -3 }]) {
        if (Math.hypot(from.x - x, from.z - z) < 0.6) continue;
        const sim = doorway(x, z);
        const id = put(sim, from.x, from.z);
        send(sim, id, OUT);
        play(sim, 100, (all) => arrivals(all).includes(id));
      }
    }
  });

  it.each([[6.6, -1], [6.6, -0.6], [6.45, 0.2]])('hears an excuse from a parent for whose pram there is no room, at %d, %d', (x, z) => {
    const sim = doorway(x, z);
    const id = put(sim, 4, -3, { radius: 0.5 });
    send(sim, id, OUT);
    const events = play(sim, 120, (all) => only(all, 'walk.excused').length > 0);
    expect(only(events, 'walk.excused')).toMatchObject([{ id, to: 0 }]);
    must(sim, { type: 'player.pose', x: 2, z: -2, heading: 0, pitch: 0, crouched: false });
    play(sim, 120, (all) => arrivals(all).includes(id));
  });
});

describe('the watch', () => {
  /** Wants to where no shopper gets, and never thinks of anything else. */
  const stubborn: SimSystem = {
    id: 'stubborn',
    part: 'minds',
    on: {
      'walk.failed'(c, { id, goal }) {
        walkTo(c, id, goal);
      },
    },
  };
  const NOWHERE: Goal = { to: 'point', x: 2, z: -9 };

  it('helps step by step whoever does not get on, and in the end leads them out into the street', () => {
    const shop = { ...bareShop, furniture: bareShop.furniture.slice(0, 2), cartons: [] };
    const sim = createSim({ seed: 1, bot: true, shop }, { systems: [...systems, stubborn] });
    const id = put(sim, 3, -3);
    send(sim, id, NOWHERE);
    let { x, z } = bodyOf(sim, id);
    const events = play(sim, 400, () => bodyOf(sim, id).z > 0.5, () => {
      const body = bodyOf(sim, id);
      expect(Math.hypot(body.x - x, body.z - z)).toBeLessThan(0.2);
      ({ x, z } = body);
    });
    expect(helped(events)).toEqual(['way', 'place', 'goal', 'out']);
    expect(sim.state.walking.helped).toBe(4);
    // Less than twenty seconds until then.
    expect(only(events, 'walk.helped').at(-1)!.tick).toBeLessThan(200);
  });

  it('does not take it for getting on if somebody walks to and fro between two attempts, but if they do something else', () => {
    const near: Goal = { to: 'point', x: 3, z: -3.6 };
    const nearer: Goal = { to: 'point', x: 3, z: -2.9 };
    const helpedAfter = (next: Goal[]) => {
      let turn = 0;
      const wanderer: SimSystem = {
        id: 'wanderer',
        part: 'minds',
        on: {
          'walk.failed': (c, { id }) => void walkTo(c, id, near),
          'walk.arrived': (c, { id }) => void walkTo(c, id, next[turn++ % next.length] as Goal),
        },
      };
      const shop = { ...bareShop, furniture: bareShop.furniture.slice(0, 2), cartons: [] };
      const sim = createSim({ seed: 1, bot: true, shop }, { systems: [...systems, wanderer] });
      send(sim, put(sim, 3, -3), NOWHERE);
      play(sim, 400, () => sim.state.tick >= 400);
      return sim.state.walking.helped;
    };
    expect(helpedAfter([NOWHERE])).toBeGreaterThan(0);
    expect(helpedAfter([nearer, near])).toBe(0);
  });

  it('has nothing to do with people who stand there, who wait in line, or whose hands are full', () => {
    const sim = shopWith();
    const [first, second, idle, busy] = [put(sim, 6, -1), put(sim, 5, -1), put(sim, 2, -2), put(sim, 2, -4)] as const;
    for (const id of [first, second]) send(sim, id, { to: 'queue', piece: 1 });
    play(sim, 700, () => sim.state.tick >= 600);
    expect(reasonOf(sim.state, first)).toBe('line');
    expect(reasonOf(sim.state, second)).toBe('line');
    bodyOf(sim, busy).gesture = { kind: 'reach', start: sim.state.tick, duration: 20 } as NonNullable<ReturnType<typeof bodyOf>['gesture']>;
    expect(reasonOf(sim.state, busy)).toBe('gesture');
    expect(sim.state.walking.walks[idle]).toMatchObject({ goal: null, there: true });
    expect(sim.state.walking.helped).toBe(0);
  });

  it('counts it as a reason to wait for somebody, but not if they wait for each other', () => {
    const sim = shopWith();
    const [a, b, d] = [put(sim, 2, -2), put(sim, 3, -2), put(sim, 4, -2)] as const;
    sim.tick();
    const waits = (one: number, other: number | null) => (bodyOf(sim, one).waitsFor = other);
    waits(a, b);
    waits(b, d);
    expect([a, b, d].map((id) => reasonOf(sim.state, id))).toEqual(['people', 'people', null]);
    waits(d, a);
    expect([a, b, d].map((id) => reasonOf(sim.state, id))).toEqual([null, null, null]);
  });
});

/** Looks at every walker in every tick. */
function look(sim: Sim, ticks: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let t = 0; t < ticks; t++) {
    sim.tick();
    events.push(...sim.drain());
    expect(walksOf(sim), `tick ${sim.state.tick}`).toEqual([]);
  }
  return events;
}

describeOnce('goal, place, route and arrival never contradict each other', [...SIM, 'tests/sim'], () => {
  it.each([
    ['with prams', { shoppers: 40, wide: 0.15 }, undefined],
    ['while shelves move', { shoppers: 30, wide: 0.15, rebuild: 60 }, undefined],
    ['in a full shop', { shoppers: 35, wide: 0.1, rebuild: 90 }, 'full_shop'],
  ])('in a crowd %s', (_, crowd, preset) => {
    const sim = startCrowd(crowd, 4, preset);
    look(sim, 700);
    expect(sim.state.walking.helped).toBe(0);
  });

  it('on a crowded day with real people, until the last one is out', () => {
    const sim = startShop(busyShop(), { seed: 3, day: 30 });
    const report = playDay(sim, 'average', () => expect(walksOf(sim), `tick ${sim.state.tick}`).toEqual([]));
    expect(report.visitors).toBeGreaterThan(20);
    expect(sim.state.walking.helped).toBe(0);
  });
});
