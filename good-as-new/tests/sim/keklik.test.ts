/**
 * The description of the car is a contract: modellers build from its names, hands work by what it says
 * is in the way. Everything it mentions has to exist, and everything it lets you take off has to go
 * back on.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import type { Job, Limit, SlotId } from '../../src/sim/index.ts';
import { stand } from './finite.ts';
import { takeOff, work } from '../../tools/sim/hands.ts';
import { arrive, coldIdle, machine } from '../../tools/sim/lab.ts';

const keklik = cars.cars['keklik']!;
const { slots, bolts, nodes, links, regions, engine, belt, cooling, electric, exhaust, road, fluids } = keklik;
const many = (id: string, to: number): SlotId[] => Array.from({ length: to }, (_, i) => `${id}_${i + 1}`);
const both = (...ids: string[]): SlotId[] => ids.flatMap((id) => [`${id}_l`, `${id}_r`]);

/** The list of docs/tasks/0.04.md, which the modellers have as well. */
const BAY = [
  'battery', 'clamp_pos', 'clamp_neg', 'earth_strap', 'air_lid', 'air_filter', 'air_box', 'carb', 'choke_cable', 'throttle_cable',
  'fuel_pump', 'fuel_filter', 'fuel_hose', 'dist_body', 'dist_cap', 'rotor', 'points', 'vac_pipe', 'coil', 'coil_lead',
  ...many('lead', 4), ...many('plug', 4), 'rocker_cover', 'rocker_gasket', ...many('tappet', 8), 'head', 'head_gasket', 'block',
  'intake', 'manifold', 'manifold_gasket', 'heat_shield', 'downpipe', 'radiator', 'rad_cap', 'hose_top', 'hose_bottom', 'hose_heater',
  'thermostat', 'thermostat_housing', 'water_pump', 'fan', 'belt', 'alternator', 'starter', 'oil_cap', 'dipstick', 'oil_filter',
  'sump', 'drain_plug', ...both('mount'), 'fuse_box', 'brake_master', 'washer_bottle', 'horn',
];
const UNDER = ['clutch', 'gearbox', 'propshaft', 'uj_front', 'uj_rear', 'diff', 'exhaust_mid', 'silencer', 'tailpipe', ...many('hanger', 3), 'tank'];
const WHEELS = ['fl', 'fr', 'rl', 'rr'].flatMap((at) => {
  const front = at.startsWith('f');
  const own = front ? ['disc', 'pads', 'caliper', 'ball_joint', 'track_rod'] : ['drum', 'shoes', 'cylinder'];
  return ['wheel', 'trim', 'brake_hose', 'bearing', 'damper', 'spring', ...own].map((id) => `${id}_${at}`);
});

test('has every slot the brief lists, and besides those only the valves nobody sees', () => {
  const missing = [...BAY, ...UNDER, ...WHEELS].filter((slot) => slots[slot] === undefined);
  assert.deepEqual(missing, []);
  const body = Object.keys(slots).filter((slot) => ![...BAY, ...UNDER, ...WHEELS].includes(slot)).sort();
  assert.deepEqual(body, [
    'bonnet', 'boot_lid', 'door_fl', 'door_fr', 'door_rl', 'door_rr', 'jack', 'lamp_fl', 'lamp_fr', 'lamp_rl', 'lamp_rr',
    'mat_driver', 'plate_front', 'plate_rear', 'seat_driver', 'seat_passenger', 'seat_rear', 'spare', ...many('valve', 8),
    'wiper_l', 'wiper_r',
  ]);
});

test('mentions nothing that is not there', () => {
  const lost: string[] = [];
  const need = (what: string, id: string, where: object) => {
    if (!Object.hasOwn(where, id)) lost.push(`${what}: ${id}`);
  };
  for (const [id, { kind, node, region, behind, under, frees = [] }] of Object.entries(slots)) {
    need(id, kind, cars.kinds);
    need(id, node, nodes);
    need(id, region, regions);
    for (const one of [...behind, ...under]) need(id, one, slots);
    for (const one of frees) need(id, one, bolts);
  }
  for (const [id, { slot, holds, size, head, nm }] of Object.entries(bolts)) {
    for (const one of holds) need(id, one, slots);
    if (holds[0] !== slot) lost.push(`${id} is seen on ${slot} but holds ${holds[0]} first`);
    // Some clips have a head for a spanner and some are sprung, a plug has one and an oil filter hasn't.
    const spanner = { bolt: true, nut: true, clip: size > 0, screw: false, hand: false, self: size > 0 }[head];
    if (nm <= 0 || size > 0 !== spanner) lost.push(`${id}: ${head} of ${size} mm, ${nm} Nm`);
  }
  for (const [id, { below }] of Object.entries(regions)) if (below !== null) need(id, below, regions);
  for (const [a, b, share] of links) {
    need('links', a, nodes);
    need('links', b, nodes);
    if (!(share > 0 && share < 1)) lost.push(`${a} to ${b}: ${share}`);
  }
  for (const { filler } of Object.values(fluids)) need('fluids', filler, slots);
  const { cylinders, sparkPath, fuelPath, carb, choke, throttle, filter, intake, vacuum, points, timing, block, head, headGasket, cover, sump } = engine;
  for (const { plug, lead, inlet, outlet, inletValve, outletValve, nuts } of cylinders) {
    for (const slot of [plug, lead, inlet, outlet, inletValve, outletValve]) need('cylinder', slot, slots);
    for (const nut of nuts) need('cylinder', nut, bolts);
  }
  for (const slot of [
    ...sparkPath, ...fuelPath, carb, choke, throttle, filter, intake, vacuum, points, timing, block, head, headGasket, cover, sump,
    belt.slot, belt.arm, ...belt.drives.map((one) => one.slot), cooling.cap, cooling.radiator, ...cooling.hoses, cooling.thermostat,
    cooling.housing, cooling.pump, cooling.fan.slot, electric.battery, ...electric.clamps, electric.strap, electric.starter,
    electric.alternator, exhaust.manifold, exhaust.gasket, exhaust.silencer, road.clutch,
  ]) need('systems', slot, slots);
  need('exhaust', exhaust.tail, nodes);
  assert.deepEqual(lost, []);
});

test('every two parts hear each other through the metal, neighbours best', () => {
  const { plan } = machine(arrive(1));
  for (const from of Object.keys(nodes)) assert.equal(plan.reach.get(from)!.size, Object.keys(nodes).length, `${from} is cut off`);
  const { reach } = plan;
  // What the rod has to be good for: the bracket carries a growl over, but not all of it.
  const across = reach.get('pump')!.get('alternator')!;
  assert.ok(across > 0.4 && across < 0.65, `${across}`);
  assert.ok(reach.get('rocker')!.get('sump')! < 0.4);
});

test('hands get every part off and back on, and the car runs as before', () => {
  const failed: string[] = [];
  for (const slot of Object.keys(slots)) {
    if (slots[slot]!.fixed === true) continue;
    const game = arrive(1);
    try {
      const undo = takeOff(game, slot);
      assert.equal(machine(game).car.parts[slot]!.fitted, false);
      work(game, { type: 'part.on', slot }, ...undo);
      const { parts, bolts: now } = machine(game).car;
      const off = Object.keys(parts).filter((one) => !parts[one]!.fitted);
      const loose = Object.keys(now).filter((one) => now[one]!.turn < 0.9 || now[one]!.stripped);
      if (off.length + loose.length > 0) failed.push(`${slot}: left off ${off.join(' ')}, left loose ${loose.join(' ')}`);
    } catch (error) {
      failed.push(`${slot}: ${(error as Error).message}`);
    }
  }
  assert.deepEqual(failed, []);
});

test('the deepest job of all leaves an engine that starts, once everything is filled up again', () => {
  const game = arrive(1);
  const undo = takeOff(game, 'head_gasket');
  assert.ok(undo.length > 40, `${undo.length} steps to put it back`);
  assert.ok(!coldIdle(machine(game)).live.running, 'an engine without a head');
  work(game, { type: 'part.fit', slot: 'head_gasket', grade: 'original' }, ...undo);
  for (const fluid of ['coolant', 'oil'] as const) game.dispatch({ type: 'fluid.pour', car: 'car', by: 'me', fluid, amount: 1 });
  assert.ok(coldIdle(machine(game)).live.running);
});

test('materials are rated as the design rates them', () => {
  const design = readFileSync(new URL('../../docs/design/faults.md', import.meta.url), 'utf8');
  const rows = design.split('\n').filter((row) => row.startsWith('| ')).map((row) => row.split('|').slice(1, -1).map((cell) => cell.trim()));
  const head = rows.findIndex(([first]) => first === 'Material');
  const names = ['tape', 'tube', 'wire', 'tie', 'tights', 'rope', 'soap', 'gum', 'tin', 'card', 'foil', 'egg', 'putty', 'honey'];
  assert.deepEqual(Object.keys(cars.materials).sort(), [...names].sort());
  const jobs: Job[] = ['seal', 'bind', 'tension', 'conduct', 'fill', 'hush'];
  const limits: Limit[] = ['heat', 'pressure', 'water', 'petrol', 'oil', 'shaking'];
  names.forEach((id, i) => {
    const cells = rows[head + 1 + i]!;
    const { does, stands, tied, brittle } = cars.materials[id]!;
    jobs.forEach((job, at) => assert.equal(does[job], Number.parseFloat(cells[1 + at]!), `${id}: ${job}`));
    limits.forEach((limit, at) => {
      const cell = cells[7 + at]!;
      // A dash means it never comes up.
      if (cell === '-') return;
      // Two of them have a condition: a tube holds so much only with wire round it, putty so little only where it is bent.
      if (cell.includes('flexes')) assert.ok(brittle === true && stands[limit] > Number.parseFloat(cell), `${id}: ${limit}`);
      else assert.equal(cell.includes('with') ? tied?.[limit] : stands[limit], Number.parseFloat(cell), `${id}: ${limit}`);
    });
  });
});

test('every cause breaks a car in its own way each time, by damage to parts or by leaving something lying about', () => {
  for (const cause of Object.keys(cars.causes)) {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4]) {
      const game = arrive(seed);
      const before = structuredClone(machine(game).car);
      game.dispatch({ type: 'car.break', car: 'car', cause });
      const after = machine(game).car;
      stand(after, cause);
      const { parts, bolts, grime: _, strangers, ...rest } = after;
      const { parts: was, bolts: held, grime: __, strangers: none, ...left } = before;
      assert.equal(none.length, 0);
      assert.deepEqual(rest, left, `${cause} touches more than parts, bolts, dirt and things`);
      const changed = <T>(now: Record<string, T>, then: Record<string, T>) => Object.entries(now).filter(([id, one]) => JSON.stringify(one) !== JSON.stringify(then[id]));
      seen.add(JSON.stringify([strangers, changed(parts, was), changed(bolts, held)]));
    }
    assert.equal(seen.size, 4, `${cause} is always the same`);
  }
});
