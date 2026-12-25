/**
 * Every sort of part, whatever car it sits in. `shows` says which of its numbers a careful eye can
 * read off it, and in what way. A number that isn't listed can't be seen: a dry bearing or a wide
 * valve gap has to be heard or felt.
 *
 * What the numbers mean where it isn't obvious:
 *   alternator    wear: brushes · damage: bearing · adjust: how far out it is levered
 *   water_pump    wear: seal · damage: bearing
 *   clamp         dirt: fur · adjust: how good the spot is on which it happens to sit
 *   plug          wear: electrodes · dirt: soot · adjust: gap
 *   belt          wear: stretched and polished · damage: frayed edge
 *   rad_cap       damage: its rubber ring is gone
 *   thermostat    damage: stuck · adjust: where it sticks, 0 shut, 1 open
 *   gaskets       damage: burnt or blown · adjust: at which port or cylinder, counted from 1
 */
import type { KindSpec } from '../../sim/car/types.ts';

const mm = (right: number, high: number, off: number) => ({ right, low: 0, high, unit: 'mm', off });

export const kinds: Record<string, KindSpec> = {
  // Electrics
  battery: { name: 'battery', shows: { wear: 'bulged', damage: 'cracked', dirt: 'corroded' }, life: 60_000 },
  clamp: {
    name: 'battery clamp', shows: { damage: 'cracked', dirt: 'furred' }, life: 400_000,
    adjust: { right: 1, low: 0, high: 1, unit: 'spot' },
  },
  strap: { name: 'earth strap', shows: { damage: 'frayed', dirt: 'corroded' }, life: 300_000, bends: true },
  alternator: {
    name: 'alternator', shows: { dirt: 'greasy' }, life: 120_000,
    adjust: { right: 1, low: 0, high: 2.6, unit: 'lever' }, rocks: 1.5,
  },
  starter: { name: 'starter motor', shows: { dirt: 'greasy' }, life: 150_000 },
  fuses: { name: 'fuse box', shows: { damage: 'burnt', dirt: 'corroded' }, life: 400_000 },
  horn: { name: 'horn', shows: { damage: 'cracked', dirt: 'rusty' }, life: 300_000 },
  lamp: { name: 'lamp', shows: { damage: 'cracked', dirt: 'corroded' }, life: 200_000 },

  // Spark
  distributor: {
    name: 'distributor', shows: { wear: 'worn', dirt: 'greasy' }, life: 200_000,
    adjust: { right: 0, low: -20, high: 25, unit: '° late' },
  },
  dist_cap: { name: 'distributor cap', shows: { damage: 'cracked', dirt: 'corroded' }, life: 60_000 },
  rotor: { name: 'rotor arm', shows: { wear: 'burnt', damage: 'cracked' }, life: 50_000 },
  points: { name: 'contact points', shows: { wear: 'burnt', dirt: 'greasy' }, life: 18_000, adjust: mm(0.4, 1, 0.06), files: 0.5 },
  coil: { name: 'ignition coil', shows: { dirt: 'greasy' }, life: 160_000 },
  lead: { name: 'plug lead', shows: { wear: 'perished', damage: 'cracked' }, life: 70_000, bends: true },
  plug: {
    name: 'spark plug', shows: { wear: 'worn', damage: 'cracked', dirt: 'sooty' }, life: 25_000,
    adjust: { right: 0.7, low: 0.2, high: 1.6, unit: 'mm' }, bench: true,
  },

  // Fuel and air
  air_filter: { name: 'air filter', shows: { damage: 'torn', dirt: 'clogged' }, life: 40_000, bench: true },
  air_box: { name: 'air filter housing', shows: { damage: 'cracked' }, life: 500_000 },
  carburettor: {
    name: 'carburettor', shows: { dirt: 'greasy' }, life: 200_000,
    adjust: { right: 1, low: 0, high: 2, unit: 'idle screw', off: 0.08 },
  },
  cable: { name: 'cable', shows: { damage: 'frayed', dirt: 'rusty' }, life: 150_000, bends: true },
  fuel_pump: { name: 'fuel pump', shows: { dirt: 'greasy' }, life: 120_000 },
  fuel_filter: { name: 'fuel filter', shows: { damage: 'cracked', dirt: 'clogged' }, life: 40_000, bench: true },
  fuel_hose: { name: 'fuel hose', shows: { wear: 'perished', damage: 'split' }, life: 90_000, bends: true },
  vac_pipe: { name: 'vacuum pipe', shows: { wear: 'perished', damage: 'split' }, life: 80_000, bends: true },
  intake: { name: 'intake manifold', shows: { damage: 'cracked' }, life: 900_000 },
  tank: { name: 'fuel tank', shows: { damage: 'holed', dirt: 'rusty' }, life: 400_000 },

  // Engine
  // Its bearings are deep inside: nobody sees them, everybody hears them.
  block: { name: 'engine block', shows: {}, life: 260_000 },
  head: { name: 'cylinder head', shows: { damage: 'cracked' }, life: 300_000 },
  cover: { name: 'cover', shows: { damage: 'bent' }, life: 900_000 },
  gasket: {
    name: 'gasket', shows: { wear: 'perished', damage: 'burnt' }, life: 160_000,
    adjust: { right: 0, low: 0, high: 8, unit: 'port' },
  },
  // All eight wear at the same pace, and eight that are a hair too wide tick together.
  tappet: { name: 'tappet', shows: { wear: 'worn' }, life: 250_000, adjust: mm(0.3, 1.2, 0.015) },
  valve: { name: 'valve', shows: { damage: 'burnt', dirt: 'sooty' }, life: 220_000 },
  cap: { name: 'cap', shows: { damage: 'gone', dirt: 'greasy' }, life: 300_000, lid: true },
  dipstick: { name: 'dipstick', shows: { damage: 'bent' }, life: 900_000 },
  oil_filter: { name: 'oil filter', shows: { damage: 'holed', dirt: 'greasy' }, life: 15_000 },
  sump: { name: 'sump', shows: { damage: 'holed', dirt: 'greasy' }, life: 900_000 },
  drain_plug: { name: 'drain plug', shows: { wear: 'worn', dirt: 'greasy' }, life: 400_000 },
  mount: { name: 'engine mount', shows: { wear: 'perished', damage: 'torn' }, life: 130_000, bends: true },

  // Belt and water
  belt: { name: 'fan belt', shows: { wear: 'glazed', damage: 'frayed' }, life: 45_000, bends: true },
  fan: { name: 'fan', shows: { damage: 'bent' }, life: 500_000 },
  water_pump: { name: 'water pump', shows: {}, life: 110_000, rocks: 6 },
  radiator: { name: 'radiator', shows: { damage: 'holed', dirt: 'clogged' }, life: 180_000, bench: true },
  rad_cap: { name: 'radiator cap', shows: { wear: 'perished', damage: 'gone' }, life: 90_000, lid: true },
  hose: { name: 'water hose', shows: { wear: 'perished', damage: 'split' }, life: 110_000, bends: true },
  thermostat: {
    name: 'thermostat', shows: { damage: 'corroded' }, life: 120_000,
    adjust: { right: 0, low: 0, high: 1, unit: 'open' },
  },
  housing: { name: 'thermostat housing', shows: { damage: 'cracked', dirt: 'corroded' }, life: 400_000 },
  bottle: { name: 'washer bottle', shows: { damage: 'cracked' }, life: 300_000 },

  // Exhaust
  manifold: { name: 'exhaust manifold', shows: { damage: 'cracked', dirt: 'rusty' }, life: 400_000 },
  shield: { name: 'heat shield', shows: { damage: 'cracked', dirt: 'rusty' }, life: 200_000 },
  pipe: { name: 'exhaust pipe', shows: { damage: 'holed', dirt: 'rusty' }, life: 90_000 },
  silencer: { name: 'silencer', shows: { damage: 'holed', dirt: 'rusty' }, life: 70_000 },
  hanger: { name: 'exhaust hanger', shows: { wear: 'perished', damage: 'torn' }, life: 80_000, bends: true },

  // Driveline
  clutch: { name: 'clutch', shows: { wear: 'worn', dirt: 'greasy' }, life: 90_000 },
  gearbox: { name: 'gearbox', shows: { damage: 'cracked', dirt: 'greasy' }, life: 260_000 },
  propshaft: { name: 'propshaft', shows: { damage: 'bent' }, life: 500_000 },
  joint: { name: 'universal joint', shows: { wear: 'rusty' }, life: 110_000, bends: true, rocks: 8 },
  diff: { name: 'rear axle', shows: { damage: 'cracked', dirt: 'greasy' }, life: 260_000 },

  // Wheels, brakes, steering
  wheel: {
    name: 'wheel', shows: { wear: 'worn', damage: 'cracked' }, life: 45_000,
    adjust: { right: 1.8, low: 0, high: 4, unit: 'bar' },
  },
  trim: { name: 'wheel trim', shows: { damage: 'bent' }, life: 300_000 },
  disc: { name: 'brake disc', shows: { wear: 'worn', damage: 'cracked', dirt: 'rusty' }, life: 100_000 },
  drum: { name: 'brake drum', shows: { wear: 'worn', damage: 'cracked', dirt: 'rusty' }, life: 160_000 },
  pads: { name: 'brake pads', shows: { wear: 'worn', dirt: 'greasy' }, life: 35_000 },
  shoes: { name: 'brake shoes', shows: { wear: 'worn', dirt: 'greasy' }, life: 60_000 },
  caliper: { name: 'brake caliper', shows: { dirt: 'rusty' }, life: 150_000 },
  cylinder: { name: 'wheel cylinder', shows: { dirt: 'rusty' }, life: 110_000 },
  brake_hose: { name: 'brake hose', shows: { wear: 'perished', damage: 'split' }, life: 110_000, bends: true },
  brake_master: { name: 'brake cylinder', shows: { dirt: 'corroded' }, life: 160_000 },
  bearing: { name: 'wheel bearing', shows: {}, life: 130_000, rocks: 0.8 },
  damper: { name: 'damper', shows: { damage: 'greasy', dirt: 'rusty' }, life: 80_000, bends: true },
  spring: { name: 'spring', shows: { damage: 'cracked', dirt: 'rusty' }, life: 250_000, bends: true },
  ball_joint: { name: 'ball joint', shows: { damage: 'torn' }, life: 100_000, bends: true, rocks: 6 },
  track_rod: { name: 'track rod', shows: { damage: 'torn' }, life: 100_000, bends: true, rocks: 5 },

  // Body
  panel: { name: 'panel', shows: { damage: 'bent', dirt: 'rusty' }, life: 900_000 },
  door: { name: 'door', shows: { damage: 'bent', dirt: 'rusty' }, life: 900_000 },
  seat: { name: 'seat', shows: { wear: 'worn', damage: 'torn' }, life: 300_000, comfort: true },
  mat: { name: 'floor mat', shows: { wear: 'worn', damage: 'torn' }, life: 200_000, comfort: true },
  plate: { name: 'number plate', shows: { damage: 'bent' }, life: 900_000 },
  wiper: { name: 'wiper', shows: { wear: 'perished' }, life: 30_000 },
  jack: { name: 'jack', shows: { dirt: 'rusty' }, life: 900_000 },
};
