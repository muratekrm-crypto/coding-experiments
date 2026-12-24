/**
 * Every part of a Keklik: what it is, what hides it, and what its place does to it. The models use
 * the same names (`slot:<id>`). Order: engine bay, underneath, wheels, body.
 *
 * `behind` is what has to be off first, `under` the part of it that also hides the thing.
 */
import type { SlotSpec, Surroundings } from '../../../sim/car/types.ts';

type Extra = Partial<Omit<SlotSpec, 'name' | 'kind' | 'node' | 'region' | 'around'>>;

/** What a place does to a part. Numbers that are left out are zero. */
const at = (heat: Surroundings['heat'], rest: Partial<Omit<Surroundings, 'heat'>> = {}): Surroundings =>
  ({ heat, wet: 0, shake: 0, oil: 0, petrol: 0, ...rest });

const part = (
  name: string, kind: string, node: string, region: string, around: Surroundings, extra: Extra = {},
): SlotSpec => ({ name, kind, node, region, around, behind: [], under: [], places: [], ...extra });

/** The same part several times, numbered from 1. */
function row(count: number, id: string, make: (n: number) => SlotSpec): Record<string, SlotSpec> {
  return Object.fromEntries(Array.from({ length: count }, (_, i) => [`${id}_${i + 1}`, make(i + 1)]));
}

const lead = { heat: { engine: 0.35 }, wet: 0.5, shake: 0.22, oil: 0.1 };
const hose = { wet: 0.3, shake: 0.3, oil: 0.1, pressure: { of: 'coolant', share: 1 } } as const;

const bay: Record<string, SlotSpec> = {
  // Current
  battery: part('Battery', 'battery', 'battery', 'battery', at({ engine: 0.12 }, { wet: 0.25, shake: 0.12 }),
    { behind: ['clamp_pos', 'clamp_neg'] }),
  clamp_pos: part('Positive clamp', 'clamp', 'battery', 'battery', at({ engine: 0.12 }, { wet: 0.25, shake: 0.15 }),
    { places: ['contact'] }),
  clamp_neg: part('Negative clamp', 'clamp', 'battery', 'battery', at({ engine: 0.12 }, { wet: 0.25, shake: 0.15 }),
    { places: ['contact'] }),
  earth_strap: part('Engine earth strap', 'strap', 'block', 'bulkhead',
    at({ engine: 0.4 }, { wet: 0.5, shake: 0.6, oil: 0.3, pull: 0.1 }), { places: ['link', 'contact'] }),
  alternator: part('Alternator', 'alternator', 'alternator', 'alternator',
    at({ engine: 0.35 }, { wet: 0.4, shake: 0.4, oil: 0.1 }),
    { behind: ['belt'], places: ['gap'], frees: ['alt_arm', 'alt_pivot'], spins: true }),
  starter: part('Starter motor', 'starter', 'starter', 'gearbox',
    at({ engine: 0.35, exhaust: 0.1 }, { wet: 0.4, shake: 0.4, oil: 0.4 }), { places: ['contact'] }),
  fuse_box: part('Fuse box', 'fuses', 'bulkhead', 'bulkhead', at({ engine: 0.1 }, { wet: 0.1, shake: 0.08 }),
    { places: ['contact'] }),
  horn: part('Horn', 'horn', 'radiator', 'radiator', at({}, { wet: 0.8, shake: 0.08 }), { places: ['contact'] }),

  // Spark
  coil: part('Ignition coil', 'coil', 'bulkhead', 'plugs', at({ engine: 0.25 }, { wet: 0.3, shake: 0.1 }),
    { places: ['tube', 'contact'] }),
  coil_lead: part('Coil lead', 'lead', 'dist', 'plugs', at(lead.heat, lead), { places: ['tube'] }),
  dist_body: part('Distributor', 'distributor', 'dist', 'plugs', at({ engine: 0.5 }, { wet: 0.4, shake: 0.4, oil: 0.3 }),
    { behind: ['dist_cap'], frees: ['dist_clamp'] }),
  dist_cap: part('Distributor cap', 'dist_cap', 'dist', 'plugs', at({ engine: 0.4 }, { wet: 0.4, shake: 0.35 }),
    { places: ['hole', 'contact'] }),
  rotor: part('Rotor arm', 'rotor', 'dist', 'plugs', at({ engine: 0.4 }, { wet: 0.05, shake: 0.35 }),
    { behind: ['dist_cap'], under: ['dist_cap'], spins: true }),
  points: part('Contact points', 'points', 'dist', 'plugs', at({ engine: 0.4 }, { wet: 0.05, shake: 0.35, oil: 0.1 }),
    { behind: ['dist_cap', 'rotor'], under: ['dist_cap'], places: ['gap', 'contact'], frees: ['points_screw'] }),
  ...row(4, 'lead', (n) => part(`Plug lead ${n}`, 'lead', 'plugs', 'plugs', at(lead.heat, lead), { places: ['tube'] })),
  ...row(4, 'plug', (n) => part(`Spark plug ${n}`, 'plug', 'plugs', 'plugs', at({ engine: 1 }, { wet: 0.3, shake: 0.6 }),
    { behind: [`lead_${n}`], under: [`lead_${n}`] })),

  // Air and petrol
  air_lid: part('Air filter lid', 'air_box', 'carb', 'carb', at({ engine: 0.25 }, { wet: 0.2, shake: 0.4 })),
  air_filter: part('Air filter', 'air_filter', 'carb', 'carb', at({ engine: 0.25 }, { shake: 0.3 }),
    { behind: ['air_lid'], under: ['air_lid'] }),
  air_box: part('Air filter housing', 'air_box', 'carb', 'carb', at({ engine: 0.25 }, { wet: 0.2, shake: 0.4 }),
    { behind: ['air_lid', 'air_filter'], under: ['air_filter'] }),
  carb: part('Carburettor', 'carburettor', 'carb', 'carb', at({ engine: 0.4 }, { wet: 0.2, shake: 0.5, petrol: 0.6 }),
    { behind: ['air_box', 'choke_cable', 'throttle_cable', 'fuel_hose'], places: ['hole', 'joint'] }),
  choke_cable: part('Choke cable', 'cable', 'carb', 'carb', at({ engine: 0.3 }, { wet: 0.2, shake: 0.4, pull: 0.15 }),
    { places: ['link'] }),
  throttle_cable: part('Accelerator cable', 'cable', 'carb', 'carb',
    at({ engine: 0.3 }, { wet: 0.2, shake: 0.4, pull: 0.4 }), { places: ['link'] }),
  fuel_pump: part('Fuel pump', 'fuel_pump', 'block', 'left', at({ engine: 0.5 }, { wet: 0.3, shake: 0.5, oil: 0.5, petrol: 0.8 }),
    { places: ['joint'] }),
  fuel_filter: part('Fuel filter', 'fuel_filter', 'carb', 'carb',
    at({ engine: 0.3 }, { wet: 0.2, shake: 0.3, petrol: 1, pressure: { of: 'fuel', share: 1 } }),
    { behind: ['fuel_hose'], places: ['tube'] }),
  fuel_hose: part('Fuel hose', 'fuel_hose', 'carb', 'carb',
    at({ engine: 0.35 }, { wet: 0.2, shake: 0.4, petrol: 1, pressure: { of: 'fuel', share: 1 } }),
    { places: ['tube'] }),
  vac_pipe: part('Vacuum pipe', 'vac_pipe', 'carb', 'carb',
    at({ engine: 0.3 }, { wet: 0.2, shake: 0.3, pressure: { of: 'intake', share: 1 } }), { places: ['tube'] }),
  intake: part('Intake manifold', 'intake', 'carb', 'carb', at({ engine: 0.6 }, { wet: 0.2, shake: 0.6, petrol: 0.3 }),
    { behind: ['carb', 'vac_pipe'], places: ['joint'] }),

  // Top end
  oil_cap: part('Oil filler cap', 'cap', 'rocker', 'rocker', at({ engine: 0.7 }, { wet: 0.2, shake: 0.6, oil: 1 }),
    { places: ['hole'] }),
  rocker_cover: part('Rocker cover', 'cover', 'rocker', 'rocker', at({ engine: 0.8 }, { wet: 0.2, shake: 0.7, oil: 1 })),
  rocker_gasket: part('Rocker cover gasket', 'gasket', 'rocker', 'rocker', at({ engine: 0.85 }, { shake: 0.6, oil: 1 }),
    { behind: ['rocker_cover'], under: ['rocker_cover'], places: ['joint'] }),
  ...row(8, 'tappet', (n) => part(`Tappet ${n}`, 'tappet', 'rocker', 'rocker', at({ engine: 0.95 }, { shake: 0.7, oil: 1 }),
    { behind: ['rocker_cover'], under: ['rocker_cover'], places: ['gap'], frees: [`tappet_${n}_nut`] })),
  ...row(8, 'valve', (n) => part(`Valve ${n}`, 'valve', 'head', 'rocker', at({ engine: 1 }, { shake: 0.6, oil: 0.4 }),
    { behind: ['head'], under: ['head'] })),
  head: part('Cylinder head', 'head', 'head', 'block', at({ engine: 1 }, { wet: 0.2, shake: 0.6, oil: 0.8 }),
    {
      behind: ['rocker_cover', 'intake', 'manifold', 'hose_top', 'hose_heater'], under: ['rocker_cover'],
      spills: { fluid: 'coolant', to: 0.35 },
    }),
  head_gasket: part('Head gasket', 'gasket', 'head', 'block',
    at({ engine: 1 }, { shake: 0.6, oil: 0.6, pressure: { of: 'coolant', share: 1 } }),
    { behind: ['head'], under: ['head'], places: ['joint'] }),
  block: part('Engine block', 'block', 'block', 'block', at({ engine: 1 }, { wet: 0.3, shake: 0.6, oil: 1 }),
    { fixed: true }),
  dipstick: part('Dipstick', 'dipstick', 'block', 'left', at({ engine: 0.6 }, { wet: 0.2, shake: 0.4, oil: 1 })),
  oil_filter: part('Oil filter', 'oil_filter', 'block', 'left',
    at({ engine: 0.8 }, { wet: 0.4, shake: 0.5, oil: 1, pressure: { of: 'oil', share: 1 } }),
    { places: ['joint'], spills: { fluid: 'oil', to: 0.85 } }),
  sump: part('Sump', 'sump', 'sump', 'sump', at({ engine: 0.8 }, { wet: 0.7, shake: 0.5, oil: 1 }),
    { places: ['hole', 'joint'], spills: { fluid: 'oil', to: 0 } }),
  drain_plug: part('Drain plug', 'drain_plug', 'sump', 'sump', at({ engine: 0.8 }, { wet: 0.7, shake: 0.5, oil: 1 }),
    { places: ['hole', 'joint'], spills: { fluid: 'oil', to: 0 } }),
  mount_l: part('Left engine mount', 'mount', 'block', 'block', at({ engine: 0.5 }, { wet: 0.4, shake: 0.9, oil: 0.3, pull: 0.6 }),
    { places: ['link', 'gap'] }),
  mount_r: part('Right engine mount', 'mount', 'block', 'block',
    at({ engine: 0.5, exhaust: 0.12 }, { wet: 0.4, shake: 0.9, oil: 0.3, pull: 0.6 }), { places: ['link', 'gap'] }),

  // Hot side
  heat_shield: part('Heat shield', 'shield', 'manifold', 'manifold', at({ engine: 0.4, exhaust: 0.45 }, { wet: 0.4, shake: 0.6 }),
    { places: ['gap'] }),
  manifold: part('Exhaust manifold', 'manifold', 'manifold', 'manifold',
    at({ exhaust: 1 }, { wet: 0.3, shake: 0.6, pressure: { of: 'exhaust', share: 1 } }),
    { behind: ['heat_shield', 'downpipe'], under: ['heat_shield'], places: ['hole'] }),
  manifold_gasket: part('Manifold gasket', 'gasket', 'manifold', 'manifold',
    at({ exhaust: 0.9 }, { shake: 0.5, pressure: { of: 'exhaust', share: 1 } }),
    { behind: ['manifold'], under: ['heat_shield'], places: ['joint'] }),
  downpipe: part('Downpipe', 'pipe', 'manifold', 'manifold',
    at({ exhaust: 0.8 }, { wet: 0.6, shake: 0.5, pressure: { of: 'exhaust', share: 0.8 } }),
    { places: ['tube', 'hole', 'joint'] }),

  // Water
  rad_cap: part('Radiator cap', 'rad_cap', 'radiator', 'filler',
    at({ rad: 1 }, { wet: 0.4, shake: 0.12, pressure: { of: 'coolant', share: 0.6 } }),
    { places: ['joint'], spills: { fluid: 'coolant', to: 0.98 } }),
  radiator: part('Radiator', 'radiator', 'radiator', 'radiator',
    at({ rad: 1 }, { wet: 0.8, shake: 0.12, pressure: { of: 'coolant', share: 1 } }),
    { behind: ['hose_top', 'hose_bottom'], places: ['hole'], spills: { fluid: 'coolant', to: 0.3 } }),
  hose_top: part('Top hose', 'hose', 'hoses', 'hose_top', at({ top: 1 }, hose),
    { places: ['tube'], spills: { fluid: 'coolant', to: 0.7 } }),
  hose_bottom: part('Bottom hose', 'hose', 'hoses', 'hose_bottom', at({ rad: 1 }, { ...hose, wet: 0.6 }),
    { places: ['tube'], spills: { fluid: 'coolant', to: 0.2 } }),
  hose_heater: part('Heater hose', 'hose', 'bulkhead', 'bulkhead', at({ engine: 0.9 }, { ...hose, wet: 0.2 }),
    { places: ['tube'], spills: { fluid: 'coolant', to: 0.55 } }),
  thermostat_housing: part('Thermostat housing', 'housing', 'head', 'hose_top',
    at({ engine: 1 }, { wet: 0.3, shake: 0.5, pressure: { of: 'coolant', share: 1 } }),
    { behind: ['hose_top'], places: ['joint'], spills: { fluid: 'coolant', to: 0.65 } }),
  thermostat: part('Thermostat', 'thermostat', 'head', 'hose_top', at({ engine: 1 }, { shake: 0.4 }),
    { behind: ['thermostat_housing'], under: ['thermostat_housing'] }),
  water_pump: part('Water pump', 'water_pump', 'pump', 'pump',
    at({ engine: 0.9 }, { wet: 0.5, shake: 0.5, pressure: { of: 'coolant', share: 1 } }),
    { behind: ['fan', 'belt', 'hose_bottom'], places: ['gap', 'joint'], spins: true, spills: { fluid: 'coolant', to: 0.3 } }),
  fan: part('Fan', 'fan', 'pump', 'pump', at({ engine: 0.2, rad: 0.4 }, { wet: 0.6, shake: 0.5 }), { spins: true }),
  belt: part('Fan belt', 'belt', 'belt', 'belt', at({ engine: 0.3 }, { wet: 0.45, shake: 0.5, oil: 0.1, pull: 1 }),
    { places: ['link', 'gap'], spins: true }),

  // On the bulkhead
  brake_master: part('Brake master cylinder', 'brake_master', 'bulkhead', 'bulkhead',
    at({ engine: 0.15 }, { wet: 0.2, shake: 0.08, pressure: { of: 'brake', share: 1 } }),
    { places: ['joint'], spills: { fluid: 'brake', to: 0 } }),
  washer_bottle: part('Washer bottle', 'bottle', 'bulkhead', 'bulkhead', at({ engine: 0.1 }, { wet: 0.3, shake: 0.1 }),
    { places: ['hole'] }),
};

const under: Record<string, SlotSpec> = {
  clutch: part('Clutch', 'clutch', 'gearbox', 'gearbox', at({ engine: 0.5 }, { shake: 0.4, oil: 0.2 }),
    { behind: ['gearbox'], under: ['gearbox'], spins: true }),
  gearbox: part('Gearbox', 'gearbox', 'gearbox', 'gearbox', at({ engine: 0.4 }, { wet: 0.6, shake: 0.4, oil: 0.8 }),
    { behind: ['propshaft', 'starter'], places: ['hole', 'joint'] }),
  propshaft: part('Propshaft', 'propshaft', 'floor', 'prop', at({}, { wet: 0.7, shake: 0.2 }), { spins: true }),
  uj_front: part('Front universal joint', 'joint', 'gearbox', 'prop', at({ engine: 0.1 }, { wet: 0.6, shake: 0.3 }),
    { behind: ['propshaft'], under: ['propshaft'] }),
  uj_rear: part('Rear universal joint', 'joint', 'diff', 'prop', at({}, { wet: 0.8, shake: 0.2 }),
    { behind: ['propshaft'], under: ['propshaft'] }),
  diff: part('Rear axle', 'diff', 'diff', 'rear', at({}, { wet: 0.8, shake: 0.1, oil: 0.8 }),
    { behind: ['propshaft'], places: ['hole', 'joint'] }),
  exhaust_mid: part('Middle exhaust pipe', 'pipe', 'pipe', 'pipe',
    at({ exhaust: 0.5 }, { wet: 0.8, shake: 0.35, pressure: { of: 'exhaust', share: 0.5 } }),
    { places: ['tube', 'hole', 'joint'] }),
  silencer: part('Silencer', 'silencer', 'tail', 'tail',
    at({ exhaust: 0.35 }, { wet: 0.9, shake: 0.35, pressure: { of: 'exhaust', share: 0.4 } }),
    { places: ['tube', 'hole'] }),
  tailpipe: part('Tailpipe', 'pipe', 'tail', 'tail',
    at({ exhaust: 0.28 }, { wet: 0.9, shake: 0.4, pressure: { of: 'exhaust', share: 0.1 } }),
    { places: ['tube', 'hole'] }),
  hanger_1: part('Front exhaust hanger', 'hanger', 'pipe', 'pipe', at({ exhaust: 0.08 }, { wet: 0.8, shake: 0.3, pull: 0.35 }),
    { places: ['link'] }),
  hanger_2: part('Middle exhaust hanger', 'hanger', 'tail', 'tail', at({ exhaust: 0.07 }, { wet: 0.9, shake: 0.3, pull: 0.35 }),
    { places: ['link'] }),
  hanger_3: part('Rear exhaust hanger', 'hanger', 'tail', 'tail', at({ exhaust: 0.06 }, { wet: 0.9, shake: 0.33, pull: 0.3 }),
    { places: ['link'] }),
  tank: part('Fuel tank', 'tank', 'boot', 'tank', at({}, { wet: 0.7, shake: 0.08, petrol: 1, pressure: { of: 'fuel', share: 0.1 } }),
    { places: ['hole'], spills: { fluid: 'fuel', to: 0 } }),
};

const road = (extra: Partial<Surroundings> = {}) => at({}, { wet: 0.9, shake: 0.1, ...extra });

/** One corner. Discs in front, drums behind. */
function corner(at_: 'fl' | 'fr' | 'rl' | 'rr'): Record<string, SlotSpec> {
  const front = at_ === 'fl' || at_ === 'fr';
  const where = `${front ? 'front' : 'rear'} ${at_.endsWith('l') ? 'left' : 'right'}`;
  const node = `hub_${at_}`;
  const id = (name: string) => `${name}_${at_}`;
  /** The first of `behind` is also what hides it. */
  const one = (name: string, kind: string, behind: string[], extra: Extra = {}, around = road()) =>
    part(`${name}, ${where}`, kind, node, node, around, { behind: behind.map(id), under: behind.slice(0, 1).map(id), ...extra });
  return {
    [id('trim')]: one('Wheel trim', 'trim', [], { places: ['link', 'gap'] }),
    [id('wheel')]: one('Wheel', 'wheel', ['trim'], { places: ['hole'] }),
    ...(front ? {
      [id('pads')]: one('Brake pads', 'pads', ['wheel']),
      [id('caliper')]: one('Brake caliper', 'caliper', ['wheel', 'pads'], { spills: { fluid: 'brake', to: 0.2 } }),
      [id('disc')]: one('Brake disc', 'disc', ['wheel', 'caliper']),
    } : {
      [id('drum')]: one('Brake drum', 'drum', ['wheel']),
      [id('shoes')]: one('Brake shoes', 'shoes', ['drum', 'wheel']),
      [id('cylinder')]: one('Wheel cylinder', 'cylinder', ['drum', 'wheel', 'shoes'],
        { spills: { fluid: 'brake', to: 0.2 } }),
    }),
    [id('brake_hose')]: one('Brake hose', 'brake_hose', ['wheel'],
      { places: ['tube'], spills: { fluid: 'brake', to: 0.2 } }, road({ pressure: { of: 'brake', share: 1 } })),
    [id('bearing')]: one('Wheel bearing', 'bearing', front ? ['disc', 'wheel'] : ['drum', 'wheel', 'shoes']),
    [id('damper')]: one('Damper', 'damper', front ? ['wheel'] : []),
    [id('spring')]: one('Spring', 'spring', ['wheel', 'damper'], { places: ['link', 'gap'] }, road({ pull: 1 })),
    ...(front ? {
      [id('ball_joint')]: one('Ball joint', 'ball_joint', ['wheel'], { places: ['link', 'gap'] }, road({ pull: 1 })),
      [id('track_rod')]: one('Track rod', 'track_rod', ['wheel'], { places: ['link'] }, road({ pull: 0.7 })),
    } : {}),
  };
}

const outside = at({}, { wet: 1, shake: 0.05 });
const indoors = at({}, { shake: 0.05 });

const body: Record<string, SlotSpec> = {
  bonnet: part('Bonnet', 'panel', 'bulkhead', 'body', at({ engine: 0.15 }, { wet: 1, shake: 0.08 })),
  boot_lid: part('Boot lid', 'panel', 'boot', 'body', outside),
  door_fl: part('Door, front left', 'door', 'floor', 'body', outside),
  door_fr: part('Door, front right', 'door', 'floor', 'body', outside),
  door_rl: part('Door, rear left', 'door', 'floor', 'body', outside),
  door_rr: part('Door, rear right', 'door', 'floor', 'body', outside),
  seat_driver: part("Driver's seat", 'seat', 'floor', 'cabin', indoors),
  seat_passenger: part('Passenger seat', 'seat', 'floor', 'cabin', indoors),
  seat_rear: part('Rear bench', 'seat', 'floor', 'cabin', indoors),
  mat_driver: part("Driver's floor mat", 'mat', 'floor', 'cabin', indoors),
  plate_front: part('Front number plate', 'plate', 'radiator', 'body', outside, { places: ['gap', 'link'] }),
  plate_rear: part('Rear number plate', 'plate', 'boot', 'body', outside, { places: ['gap', 'link'] }),
  lamp_fl: part('Headlamp, left', 'lamp', 'radiator', 'body', outside, { places: ['contact'] }),
  lamp_fr: part('Headlamp, right', 'lamp', 'radiator', 'body', outside, { places: ['contact'] }),
  lamp_rl: part('Rear lamp, left', 'lamp', 'boot', 'body', outside, { places: ['contact'] }),
  lamp_rr: part('Rear lamp, right', 'lamp', 'boot', 'body', outside, { places: ['contact'] }),
  wiper_l: part('Wiper, left', 'wiper', 'bulkhead', 'body', outside),
  wiper_r: part('Wiper, right', 'wiper', 'bulkhead', 'body', outside),
  spare: part('Spare wheel', 'wheel', 'boot', 'boot', indoors),
  jack: part('Jack', 'jack', 'boot', 'boot', indoors),
};

export const slots: Record<string, SlotSpec> = {
  ...bay, ...under, ...corner('fl'), ...corner('fr'), ...corner('rl'), ...corner('rr'), ...body,
};
