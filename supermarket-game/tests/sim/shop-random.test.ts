/** Thousands of commands without sense. Whatever happens, no can of peas and no cent may come from nowhere or get lost. */
import { describe, expect, it } from 'vitest';
import { furniture, lines, products, rooms } from '../../src/data/index';
import type { FurnitureKind, RoomId } from '../../src/data/types';
import { toTurn, type Point } from '../../src/shared/grid';
import { chance, createRng, int, pick, range, type Rng } from '../../src/shared/rng';
import { createSim, hashState, loadSim, replay } from '../../src/sim/kernel';
import { slotId } from '../../src/sim/state/shop';
import type { Command, Sim } from '../../src/sim/types';
import { audit } from '../../src/test/audit';
import { presets } from '../../src/test/presets';
import { letGoOff, withOutside } from './shop-helpers';

/** For each of three seeds. */
const COMMANDS = 4_000;
/** Milliseconds. It takes about one second, but not on a machine that is busy with something else. */
const PATIENCE = 30_000;

letGoOff('osk_garden_peas', 3);
letGoOff('kettleby_butter_biscuits', 5);
letGoOff('bramble_end_plum_jam', 9);
letGoOff('millrace_sugar', 6);

/** Something to do, sensible more often than not. */
function randomCommand(sim: Sim, dice: Rng): Command {
  const { shop, bodies, orders, player, clock } = sim.state;
  const people = Object.keys(bodies).map(Number);
  const pieces = Object.values(shop.furniture);
  const cartons = Object.values(shop.cartons);
  const some = <T>(list: readonly T[], other: T): T => (list.length > 0 && !chance(dice, 0.03) ? pick(dice, list) : other);
  const by = chance(dice, 0.3) ? some(people, 9999) : 0;
  const hands = by ? bodies[by]?.hands : player.hands;
  const product = () => some(products.all, { id: 'moon_cheese' } as (typeof products.all)[number]).id;
  const kind = () => some<string>(furniture.all.map(({ id }) => id), 'throne') as FurnitureKind;
  const place = (level: number, many: (piece: (typeof pieces)[number]) => number) => {
    const piece = some(pieces, undefined);
    return piece ? slotId(piece.id, level, int(dice, 0, Math.max(0, many(piece) - 1))) : '9999:0:0';
  };
  const slot = () => {
    const shelves = pieces.filter(({ slots }) => slots.some((level) => level.length > 0));
    const piece = some(shelves, undefined);
    if (!piece) return '0:0:0';
    const level = int(dice, 0, piece.slots.length - 1);
    return slotId(piece.id, level, int(dice, 0, 1));
  };
  /** One with the goods that are in the hands, or any. */
  const slotFor = (id: string | undefined) => {
    const own = pieces.flatMap((piece) => piece.slots.flatMap((level, l) => level.map((content, i) => ({ content, name: slotId(piece.id, l, i) }))));
    const fitting = own.filter(({ content }) => content.product === id || content.count === 0);
    return fitting.length > 0 && chance(dice, 0.7) ? pick(dice, fitting).name : slot();
  };
  const carton = () => some(cartons, undefined)?.id ?? 9999;
  const heldCarton = hands?.right?.kind === 'carton' ? shop.cartons[hands.right.carton] : undefined;
  const spot = (): Point => (chance(dice, 0.5) ? { x: range(dice, 0, 8), z: range(dice, -9.5, 3) } : { x: range(dice, 0, 21), z: range(dice, -21, 3.5) });
  const count = () => (chance(dice, 0.4) ? {} : { count: int(dice, chance(dice, 0.1) ? -1 : 1, 40) });
  const grid = (from: number, to: number) => int(dice, from * 4, to * 4) / 4;

  const makers: [weight: number, make: () => Command][] = [
    [14, () => ({ type: 'slot.pour', slot: slotFor(heldCarton?.product), by, ...count(), ...(chance(dice, 0.3) ? { carton: carton() } : {}) })],
    [6, () => ({ type: 'slot.sweep', slot: slot(), by, ...count() })],
    [12, () => ({ type: 'slot.take', slot: slot(), by, ...count(), into: chance(dice, 0.7) ? 'basket' : 'hand' })],
    [6, () => ({ type: 'slot.putBack', slot: slotFor(hands?.right?.kind === 'product' ? hands.right.product : undefined), by })],
    [3, () => ({ type: 'slot.face', slot: slot(), by })],
    [3, () => ({ type: 'slot.swap', a: slot(), b: slot(), by })],
    [2, () => ({ type: 'slot.reserve', slot: slot(), product: chance(dice, 0.3) ? null : product() })],
    [2, () => ({ type: 'goods.discard', by, what: chance(dice, 0.5) ? 'all' : 'spoiled', ...pick(dice, [{}, { slot: slot() }, { carton: carton() }]) })],
    [1, () => ({ type: 'slot.fill', slot: slot(), product: product(), count: int(dice, 0, 30), pulled: int(dice, 0, 3) })],
    [8, () => ({ type: 'carton.take', carton: carton(), by })],
    [heldCarton ? 14 : 2, () => ({ type: 'carton.put', ...(chance(dice, 0.4) && cartons.length > 0 ? nextTo(sim, dice) : spot()), heading: range(dice, 0, 6), by })],
    [heldCarton ? 5 : 1, () => ({ type: 'carton.store', place: place(int(dice, 0, 4), () => 2), by })],
    [heldCarton && !heldCarton.open ? 10 : 1, () => ({ type: 'carton.open', by, ...(chance(dice, 0.3) ? { carton: carton() } : {}) })],
    [heldCarton?.count === 0 ? 10 : 2, () => ({ type: 'carton.flatten', by, ...(chance(dice, 0.5) ? { carton: carton() } : {}) })],
    [hands?.left?.kind === 'cards' ? 4 : 1, () => ({ type: 'cards.drop', by })],
    [3, () => ({ type: 'furniture.buy', kind: kind(), x: grid(0, 21), z: grid(-21, 3), rot: toTurn(int(dice, 0, 3)) })],
    [2, () => ({ type: 'furniture.move', piece: some(pieces, undefined)?.id ?? 9999, x: grid(0, 8), z: grid(-9, 0), rot: toTurn(int(dice, 0, 3)) })],
    [0.5, () => ({ type: 'furniture.sell', piece: some(pieces, undefined)?.id ?? 9999 })],
    [0.3, () => ({ type: 'furniture.switch', piece: some(pieces, undefined)?.id ?? 9999, on: chance(dice, 0.5), by })],
    [0.5, () => ({ type: 'room.buy', room: pick(dice, rooms.all).id as RoomId })],
    [0.2, () => ({ type: 'room.use', room: pick(dice, rooms.all).id as RoomId, use: chance(dice, 0.5) ? 'sales' : 'storage' })],
    [0.5, () => ({ type: 'line.open', line: pick(dice, lines.all).id })],
    [6, () => ({ type: 'order.write', product: chance(dice, 0.8) ? pick(dice, products.all.filter(({ line }) => orders.open.includes(line))).id : product(), cartons: int(dice, 0, 4) })],
    [1.5, () => ({ type: 'order.send' })],
    [0.5, () => ({ type: 'order.repeat' })],
    [0.3, () => ({ type: 'order.clear' })],
    [1, () => ({ type: 'order.express', product: product() })],
    [1, () => ({ type: 'price.set', product: product(), price: chance(dice, 0.2) ? null : int(dice, 0, 60) * 5 })],
    [0.5, () => ({ type: 'price.rule', department: pick(dice, ['groceries', 'sweets', 'dairy']), rule: chance(dice, 0.2) ? null : { percent: int(dice, -60, 50), rounding: pick(dice, [5, 10, 95] as const) } })],
    [people.length < 5 ? 1 : 0, () => ({ type: 'body.place', body: { role: 'staff', ...spot() } })],
    [people.length < 6 ? 5 : 0, () => ({ type: 'test.enter', ...spot() })],
    [4, () => ({ type: 'test.checkout', customer: some(people, 9999) })],
    [clock.phase === 'closing' ? 20 : 1.5, () => ({ type: 'test.leave', body: some(people, 9999) })],
    [1, () => ({ type: 'test.rain', hours: range(dice, 0, 1.5) })],
    [clock.phase === 'morning' ? 5 : 0.5, () => ({ type: 'shop.open' })],
    [0.3, () => ({ type: 'shop.close' })],
    [clock.phase === 'evening' ? 20 : 0.5, () => ({ type: 'day.end' })],
  ];
  let point = range(dice, 0, makers.reduce((sum, [weight]) => sum + weight, 0));
  for (const [weight, make] of makers) if ((point -= weight) < 0) return make();
  return { type: 'day.end' };
}

/** On or beside another carton. */
function nextTo(sim: Sim, dice: Rng): Point {
  const { at } = pick(dice, Object.values(sim.state.shop.cartons));
  return 'x' in at ? { x: at.x + range(dice, -0.3, 0.3), z: at.z + range(dice, -0.3, 0.3) } : { x: 3, z: 1.5 };
}

/** Walks to where the command is about to act, so that not everything is out of reach. */
function approach(sim: Sim, dice: Rng, command: Command): void {
  const { shop } = sim.state;
  const { slot, a, place, carton, by = 0, x, z } = command as { slot?: string; a?: string; place?: string; carton?: number; by?: number; x?: number; z?: number };
  const piece = shop.furniture[Number((slot ?? a ?? place ?? '').split(':')[0])];
  const at = carton === undefined ? undefined : shop.cartons[carton]?.at;
  const goal = piece ?? (at && 'x' in at ? at : at?.where === 'rack' ? shop.furniture[at.piece] : x !== undefined && z !== undefined ? { x, z } : undefined);
  if (!goal || command.type.startsWith('furniture')) return;
  const [angle, far] = [range(dice, 0, 6.28), range(dice, 0.7, 1.5)];
  const pose = { x: goal.x + far * Math.sin(angle), z: goal.z + far * Math.cos(angle) };
  if (by) sim.do({ type: 'body.place', body: { id: by, ...pose } });
  else sim.do({ type: 'player.pose', ...pose, heading: 0, pitch: 0, crouched: chance(dice, 0.3) });
}

describe.each([
  { seed: 1, preset: 'day1', bot: false },
  { seed: 2, preset: 'slice', bot: true },
  { seed: 3, preset: 'week2', bot: false },
] as const)('$preset, seed $seed', ({ seed, preset, bot }) => {
  it(`is still in order after ${COMMANDS.toLocaleString('en')} commands without sense, and comes out the same again`, () => {
    const dice = createRng(seed, 'monkey');
    const sim = createSim({ seed, ...presets[preset].game, bot, cash: 200_000 }, { systems: withOutside, record: true });
    sim.do({ type: 'clock.pace', pace: 60 });
    const answers = new Map<string, number>();
    const done = new Set<string>();

    for (let i = 0; i < COMMANDS; i++) {
      if (i % 10 === 0) for (let ticks = int(dice, 0, 40); ticks > 0; ticks--) sim.tick();
      const command = randomCommand(sim, dice);
      if (chance(dice, 0.85)) approach(sim, dice, command);
      const before = i % 25 === 0 ? JSON.stringify(sim.state) : null;
      const result = sim.do(command);
      const answer = result.ok ? 'ok' : result.reason;
      answers.set(answer, (answers.get(answer) ?? 0) + 1);
      if (result.ok) done.add(command.type);
      else if (before) expect(JSON.stringify(sim.state) === before, `${JSON.stringify(command)} was refused, but changed something`).toBe(true);
      if (i % 100 === 99) expect(audit(sim), `after command ${i}, ${JSON.stringify(command)}`).toEqual([]);
      // What is kept while cartons move is still what a loaded game works out.
      if (i % 100 === 99) expect({ ...sim.derived }).toEqual({ ...loadSim(JSON.parse(JSON.stringify(sim.state)), { systems: withOutside }).derived });
      if (i % 1000 === 999) sim.drain();
    }

    expect(answers.get('internal_error') ?? 0).toBe(0);
    expect(answers.get('unknown_command') ?? 0).toBe(0);
    expect(answers.get('ok')).toBeGreaterThan(COMMANDS / 6);
    // It did not only walk about.
    const sold = Object.values(sim.state.stats.ever).reduce((sum, row) => sum + row.sold, 0);
    expect(sold).toBeGreaterThan(20);
    expect(done.size).toBeGreaterThan(30);

    const fingerprint = hashState(sim.state);
    expect(hashState(replay(sim.recording!, { systems: withOutside }).state)).toBe(fingerprint);
    expect(hashState(loadSim(JSON.parse(JSON.stringify(sim.state)), { systems: withOutside }).state)).toBe(fingerprint);
  }, PATIENCE);
});
