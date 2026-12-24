/**
 * What people call things. The names come from the car itself, so a new part or another model is known
 * at once; this file only adds what else people say. A name can mean several parts: all of them
 * ("the hoses") or one of them ("the hose"), and then somebody has to say which.
 */
import type { CarSpec, MaterialId, NodeId, SlotId } from '../../src/sim/index.ts';
import { distance, plain } from './line.ts';
import type { Line } from './line.ts';

interface Meaning {
  slots: readonly SlotId[];
  /** All of them, or one of them. */
  all: boolean;
}

/** Somebody has to say which one. */
export class Which extends Error {
  readonly options: readonly string[];
  readonly word: string;
  readonly slots: readonly SlotId[];
  constructor(word: string, slots: readonly SlotId[], options: readonly string[]) {
    super(`Which ${word}?`);
    this.word = word;
    this.slots = slots;
    this.options = options;
  }
}

const four = (id: string, to = 4): SlotId[] => Array.from({ length: to }, (_, i) => `${id}_${i + 1}`);
const HOSES = ['hose_top', 'hose_bottom', 'hose_heater'];
const CLAMPS = ['clamp_pos', 'clamp_neg'];
const corners = (id: string, to: readonly string[] = ['fl', 'fr', 'rl', 'rr']) => to.map((at) => `${id}_${at}`);

/** Other names for one part. */
const ALSO: Record<SlotId, string> = {
  belt: 'belt, v belt, drive belt, alternator belt, pump belt, water pump belt, fanbelt',
  alternator: 'dynamo, generator, alternator arm, slotted arm, arm, bracket, alternator pulley, alternator bracket, alternator bearing, alternator housing',
  water_pump: 'pump, coolant pump, waterpump, pump pulley, pump shaft, pump bearing, water pump bearing',
  fan: 'fan blades, fan blade, cooling fan, propeller',
  rad_cap: 'radiator lid, rad cap, pressure cap, coolant cap, water cap, radiator filler cap, radiator cap ring',
  oil_cap: 'oil cap, oil lid, oil filler',
  radiator: 'rad, radiator core, cooler',
  hose_top: 'upper hose, top radiator hose, upper radiator hose, top water hose, radiator top hose',
  hose_bottom: 'lower hose, bottom radiator hose, lower radiator hose, bottom water hose',
  hose_heater: 'bulkhead, firewall, heater pipe, small hose, heating hose',
  clamp_pos: 'positive terminal, plus clamp, plus terminal, red clamp, positive battery clamp, positive pole, positive battery terminal, live clamp, plus pole, positive lead, positive cable',
  clamp_neg: 'negative terminal, minus clamp, minus terminal, black clamp, negative battery clamp, negative pole, negative battery terminal, minus pole, negative lead, negative cable',
  earth_strap: 'earth strap, earth lead, ground strap, earth cable, ground cable, engine strap, strap, braid',
  starter: 'starter, starting motor',
  coil: 'coil',
  coil_lead: 'king lead, coil wire, coil cable, middle lead, centre lead',
  dist_body: 'distributor body, dizzy, distributor base',
  dist_cap: 'dizzy cap, distributor lid, cap of distributor',
  rotor: 'rotor, distributor rotor',
  points: 'set of points, points, breaker points, contact breaker, contacts',
  air_lid: 'air cleaner lid, air filter cover, air box lid',
  air_filter: 'air cleaner, filter element',
  air_box: 'air box, airbox, air cleaner housing, air filter box',
  carb: 'carb, carburetor, carburator, carburettor body, idle screw',
  choke_cable: 'choke, choke flap',
  throttle_cable: 'throttle cable, throttle, accelerator linkage, gas cable',
  fuel_pump: 'petrol pump, gas pump',
  fuel_filter: 'petrol filter, gas filter',
  fuel_hose: 'petrol hose, petrol pipe, fuel pipe, fuel line, petrol line',
  vac_pipe: 'vacuum hose, vacuum line, vac hose',
  intake: 'inlet manifold, intake',
  rocker_cover: 'cover, valve cover, cam cover, tappet cover, rocker box, top cover, rocker lid',
  rocker_gasket: 'valve cover gasket, cover gasket, rocker gasket',
  head: 'head',
  head_gasket: 'cylinder head gasket',
  block: 'block, engine, motor',
  dipstick: 'oil stick, dip stick',
  sump: 'oil pan, oil sump',
  drain_plug: 'sump plug, oil drain plug',
  mount_l: 'left mount, engine mount left', mount_r: 'right mount, engine mount right',
  heat_shield: 'shield, manifold shield, tin shield, exhaust shield, heatshield',
  manifold: 'manifold, exhaust side, header, headers',
  manifold_gasket: 'exhaust manifold gasket, exhaust gasket, manifold joint, manifold seal, manifold flange',
  downpipe: 'down pipe, front pipe',
  thermostat_housing: 'thermostat cover',
  brake_master: 'brake cylinder, master cylinder, brake fluid reservoir',
  washer_bottle: 'washer tank, windscreen washer',
  propshaft: 'prop shaft, cardan shaft, drive shaft, driveshaft, prop',
  uj_front: 'front uj, front u joint', uj_rear: 'rear uj, rear u joint',
  diff: 'differential, back axle, diff',
  exhaust_mid: 'middle pipe, exhaust pipe, centre pipe',
  silencer: 'muffler, exhaust box, back box',
  tailpipe: 'tail pipe, exhaust tip',
  tank: 'petrol tank, gas tank',
  bonnet: 'hood', boot_lid: 'boot, trunk, trunk lid',
  mat_driver: 'floor mat, mat, carpet',
  seat_driver: 'drivers seat', seat_rear: 'back seat, rear seat',
  plate_front: 'front plate, front licence plate', plate_rear: 'rear plate, rear licence plate',
  spare: 'spare tyre, spare tire',
  fuse_box: 'fuses, fusebox',
  battery: 'accumulator',
};

/** Names for several. The first list means all of them, the second one of them. */
const ALL: Record<string, readonly SlotId[]> = {
  'hoses, water hoses, radiator hoses, coolant hoses, rubber hoses': HOSES,
  'clamps, battery clamps, terminals, battery terminals, battery poles, poles, battery connections, battery leads, battery cables': CLAMPS,
  'plugs, spark plugs, sparkplugs, sparking plugs': four('plug'),
  'leads, plug leads, spark plug leads, ht leads, spark leads, plug wires, spark plug wires, ignition leads, plug cables, ignition cables': four('lead'),
  'tappets, valves, valve gaps, valve clearances, rockers, rocker arms, tappet gaps, clearances': four('tappet', 8),
  'wheels, tyres, tires': corners('wheel'),
  'wheel trims, trims, hubcaps, hub caps, wheel covers': corners('trim'),
  'brakes, brake pads, pads': corners('pads', ['fl', 'fr']),
  'brake discs, discs': corners('disc', ['fl', 'fr']),
  'brake shoes, shoes': corners('shoes', ['rl', 'rr']),
  'dampers, shock absorbers, shocks': corners('damper'),
  'springs': corners('spring'),
  'wheel bearings': corners('bearing'),
  'brake hoses': corners('brake_hose'),
  'headlamps, headlights': ['lamp_fl', 'lamp_fr'],
  'tail lights, rear lamps, rear lights': ['lamp_rl', 'lamp_rr'],
  'exhaust, exhaust system': ['downpipe', 'exhaust_mid', 'silencer', 'tailpipe'],
  'hangers, exhaust hangers, exhaust rubbers': four('hanger', 3),
  'engine mounts, mounts, engine mountings': ['mount_l', 'mount_r'],
  'doors': corners('door'),
  'seats': ['seat_driver', 'seat_passenger', 'seat_rear'],
  'number plates, licence plates, plates': ['plate_front', 'plate_rear'],
  'wipers': ['wiper_l', 'wiper_r'],
  'pulleys, both pulleys': ['alternator', 'water_pump'],
  'battery and clamps': ['battery', ...CLAMPS],
  'universal joints, ujs': ['uj_front', 'uj_rear'],
};
const ONE: Record<string, readonly SlotId[]> = {
  'hose, water hose, radiator hose, coolant hose': HOSES,
  'clamp, battery clamp, terminal, battery terminal, pole, battery pole': CLAMPS,
  'plug, spark plug, sparkplug': four('plug'),
  'lead, plug lead, spark plug lead, plug wire, ht lead, ignition lead': four('lead'),
  'tappet, valve, rocker arm, valve gap, valve clearance': four('tappet', 8),
  'cap, lid, filler cap': ['rad_cap', 'oil_cap', 'dist_cap'],
  'gasket': ['manifold_gasket', 'rocker_gasket', 'head_gasket'],
  'pulley, bearing': ['alternator', 'water_pump'],
  'wheel, tyre, tire': corners('wheel'),
  'wheel trim, trim, hubcap, hub cap': corners('trim'),
  'filter': ['air_filter', 'oil_filter', 'fuel_filter'],
  'pipe': ['downpipe', 'exhaust_mid', 'tailpipe'],
  'cable': ['choke_cable', 'throttle_cable'],
  'engine mount, mount': ['mount_l', 'mount_r'],
  'hanger, exhaust hanger': four('hanger', 3),
  'number plate, licence plate, plate': ['plate_front', 'plate_rear'], 'wiper': ['wiper_l', 'wiper_r'],
  'headlamp, headlight': ['lamp_fl', 'lamp_fr'],
  'door': corners('door'), 'seat': ['seat_driver', 'seat_passenger', 'seat_rear'],
  'damper, shock absorber': corners('damper'), 'spring': corners('spring'),
  'wheel bearing': corners('bearing'), 'brake hose': corners('brake_hose'),
  'brake disc': corners('disc', ['fl', 'fr']), 'brake drum': corners('drum', ['rl', 'rr']),
};

/** The same part several times, by its number. */
const ROWS: Record<string, readonly [id: string, to: number]> = {
  'spark plug, plug, sparkplug': ['plug', 4],
  'plug lead, lead, spark plug lead, ht lead, plug wire, wire, plug cable, cable, ignition lead': ['lead', 4],
  'tappet, valve, rocker, valve gap, gap, valve clearance, tappet gap': ['tappet', 8],
  'hanger, exhaust hanger': ['hanger', 3],
};

/** Pieces of metal people hold the rod against that aren't a part of their own, or are called something else. */
const METAL: Record<NodeId, string> = {
  front: 'timing cover, front cover, timing case, front of engine', bulkhead: 'bulkhead, firewall', floor: 'floor, floorpan',
  plugs: 'plugs, spark plugs', battery: 'battery tray', dist: 'distributor', gearbox: 'gearbox, transmission, bell housing',
  rocker: 'top of engine, valve gear', tail: 'silencer, exhaust box', pump: 'pump housing, pump body', alternator: 'alternator housing, alternator body, alternator casing',
  sump: 'bottom of engine', block: 'engine block, side of engine',
  hub_fl: 'front left hub', hub_fr: 'front right hub', hub_rl: 'rear left hub', hub_rr: 'rear right hub',
};

const STUFF: Record<MaterialId, string> = {
  tape: 'insulating tape, tape, electrical tape, insulation tape, duct tape, sticky tape',
  tube: 'inner tube, rubber, piece of rubber, rubber ring, bicycle tube, bike tube, tube, piece of tube, rubber tube, strip of rubber',
  wire: 'wire, piece of wire, binding wire, fence wire, steel wire',
  tie: 'cable tie, cable ties, zip tie, zip ties, tie wrap',
  tights: 'tights, stocking, stockings, nylons, pair of tights',
  rope: 'rope, string, piece of rope, cord, twine',
  soap: 'soap, bar of soap, soap bar',
  gum: 'chewing gum, gum, bubble gum',
  tin: 'tin can and clips, tin can, tin, can, beer can, sheet of tin, piece of tin',
  card: 'cardboard, card, matchbox, piece of cardboard, matchbox card, carton, paper',
  foil: 'kitchen foil, foil, tin foil, tinfoil, aluminium foil, aluminum foil, silver paper',
  egg: 'egg, eggs, raw egg, egg white',
  putty: '2-part putty, two-part putty, putty, 2 part putty, filler paste, epoxy, metal putty, steel putty',
  honey: 'engine molasses, molasses, motor pekmezi, pekmez, treacle, honey, engine honey, syrup, additive, motor honey',
};

export const lowerName = (name: string): string => `${name.charAt(0).toLowerCase()}${name.slice(1)}`;
/** Parts with a number go by it: 'plug lead 2', but 'the fan belt'. The points are the only one with a name in the plural: as a set they go with the same words as all the others. */
export const theName = (name: string): string => (name === 'Contact points' ? 'the set of points' : /\d$/.test(name) ? lowerName(name) : /^Driver/.test(name) ? `the ${lowerName(name)}` : `the ${lowerName(name).replace(/^(.+), ((?:front |rear )?(?:left|right))$/, '$2 $1')}`);

const words = (text: string): string[] => text.split(', ').map(plain);

export class Names {
  private readonly parts = new Map<string, Meaning>();
  private readonly metal = new Map<string, NodeId>();
  private readonly stuff = new Map<string, MaterialId>();
  private readonly longest: string[];
  private readonly spec: CarSpec;

  constructor(spec: CarSpec, materials: Readonly<Record<MaterialId, { name: string }>>) {
    this.spec = spec;
    const known = (slots: readonly SlotId[]) => slots.filter((slot) => spec.slots[slot] !== undefined);
    const add = (name: string, slots: readonly SlotId[], all: boolean) => {
      const there = known(slots);
      if (there.length > 0 && !this.parts.has(name)) this.parts.set(name, { slots: there, all: all || there.length === 1 });
    };
    for (const [slot, { name }] of Object.entries(spec.slots)) {
      if (/^valve_\d$/.test(slot)) continue;
      const [what, where] = name.split(', ');
      add(plain(name), [slot], true);
      if (where !== undefined) {
        for (const at of [where, where.replace(/(\w+) (\w+)/, '$2 $1')]) for (const call of this.calls(what!)) {
          add(plain(`${at} ${call}`), [slot], true);
          add(plain(`${call} ${at}`), [slot], true);
          add(plain(`${call} at ${at}`), [slot], true);
        }
      }
    }
    for (const [slot, also] of Object.entries(ALSO)) for (const name of words(also)) add(name, [slot], true);
    for (const [names, [id, to]] of Object.entries(ROWS)) {
      for (let n = 1; n <= to; n++) for (const name of words(names)) add(`${name} ${n}`, [`${id}_${n}`], true);
    }
    for (const [names, slots] of Object.entries(ALL)) for (const name of words(names)) add(name, slots, true);
    for (const [names, slots] of Object.entries(ONE)) for (const name of words(names)) add(name, slots, false);
    for (const [node, { name }] of Object.entries(spec.nodes)) for (const one of [name, ...(METAL[node] ?? '').split(', ')]) if (one !== '') this.metal.set(plain(one), node);
    for (const [id, { name }] of Object.entries(materials)) for (const one of [name, ...(STUFF[id] ?? '').split(', ')]) if (one !== '') this.stuff.set(plain(one), id);
    this.longest = [...new Set([...this.parts.keys()])].sort((a, b) => b.length - a.length);
  }

  private calls(what: string): string[] {
    const also: Record<string, string[]> = {
      wheel: ['tyre', 'tire'], 'wheel trim': ['trim', 'hubcap', 'hub cap'], damper: ['shock absorber', 'shock'], headlamp: ['headlight', 'lamp'],
      'brake pads': ['pads'], 'brake disc': ['disc'], 'brake drum': ['drum'], 'brake caliper': ['caliper'], 'wheel bearing': ['bearing'],
    };
    return [what, ...(also[what.toLowerCase()] ?? [])];
  }

  name(slot: SlotId): string { return this.spec.slots[slot]!.name; }
  the(slot: SlotId): string { return theName(this.name(slot)); }

  /** What was agreed on: that one is meant when several could be. */
  agreed: readonly SlotId[] = [];

  /** Eats the next part out of the line. Throws `Which` when it could be one of several and none of them is `near`. */
  part(line: Line, near: readonly SlotId[] = []): readonly SlotId[] | null {
    const found = this.first(line, this.longest);
    if (found === null) return null;
    line.take(new RegExp(`(?<![\\w-])${escape(found)}(?![\\w-])`));
    const { slots, all } = this.parts.get(found)!;
    if (all) return slots;
    // After plug 4, "the lead" is lead 4.
    const numbers = near.map((slot) => slot.match(/_\d$/)?.[0]).filter((one) => one !== undefined);
    const same = slots.filter((slot) => near.includes(slot));
    const meant = same.length > 0 || numbers.length !== 1 || !/_\d$/.test(slots[0]!) ? same : slots.filter((slot) => slot.endsWith(numbers[0]!));
    if (meant.length === 1) return meant;
    // "The clamp on the positive terminal" says itself which one it is.
    const said = this.first(line, this.longest);
    const own = said === null ? [] : this.parts.get(said)!.slots;
    // "The cap off the radiator."
    const named = said === null ? [] : slots.filter((slot) => lowerName(this.name(slot)).split(' ').includes(said));
    if (named.length === 1 && !own.includes(named[0]!)) {
      line.take(new RegExp(`(?<![\\w-])${escape(said!)}(?![\\w-])`));
      return named;
    }
    if (own.length === 1 && slots.includes(own[0]!)) {
      line.take(new RegExp(`(?<![\\w-])${escape(said!)}(?![\\w-])`));
      return own;
    }
    const agreed = slots.filter((slot) => this.agreed.includes(slot));
    if (agreed.length === 1) return agreed;
    throw new Which(found, slots, slots.map((slot) => this.the(slot)));
  }

  /** All parts a line speaks of. */
  all(line: Line, near: readonly SlotId[] = []): SlotId[] {
    const all: SlotId[] = [];
    for (let next = this.part(line, near); next !== null; next = this.part(line, near)) all.push(...next);
    return [...new Set(all)];
  }

  /** A piece of metal to hold something against. */
  node(line: Line, near: readonly SlotId[] = []): NodeId | null {
    const metal = this.first(line, [...this.metal.keys()].sort((a, b) => b.length - a.length));
    const part = this.first(line, this.longest);
    if (metal !== null && (part === null || metal.length >= part.length)) {
      line.take(new RegExp(`(?<![\\w-])${escape(metal)}(?![\\w-])`));
      return this.metal.get(metal)!;
    }
    const slots = this.part(line, near);
    return slots === null ? null : this.spec.slots[slots[0]!]!.node;
  }

  material(line: Line): MaterialId | null {
    const found = this.first(line, [...this.stuff.keys()].sort((a, b) => b.length - a.length));
    if (found === null) return null;
    line.take(new RegExp(`(?<![\\w-])${escape(found)}(?![\\w-])`));
    return this.stuff.get(found)!;
  }

  /** The name that comes first in the line, and of those that begin there the longest. */
  private first(line: Line, names: readonly string[]): string | null {
    let best: string | null = null;
    let at = Infinity;
    for (const name of names) {
      const found = line.at(new RegExp(`(?<![\\w-])${escape(name)}(?![\\w-])`));
      if (found >= 0 && found < at) [best, at] = [name, found];
    }
    return best;
  }

  /** What somebody may have meant by a word nobody knows. A slip of the finger, or part of a longer name. */
  nearest(text: string): string | null {
    if (text.length < 4) return null;
    let best: string | null = null;
    let least = Infinity;
    for (const [name, { slots }] of this.parts) {
      const far = distance(text, name) + (name.split(' ').some((word) => word.length > 3 && text.includes(word)) ? -1 : 0);
      if (far < least && far <= Math.max(1, Math.floor(Math.max(text.length, name.length) / 3))) [best, least] = [slots.length === 1 ? this.the(slots[0]!) : `the ${name}`, far];
    }
    return best;
  }

  /** Slips of the finger in single words: 'altenrator'. Only where there is no doubt. */
  mended(text: string, verbs: readonly string[]): string {
    const vocabulary = new Set([...this.longest, ...this.metal.keys(), ...this.stuff.keys()].flatMap((name) => name.split(' ')).concat(verbs));
    return text.split(' ').map((word) => {
      if (word.length < 5 || SOUND.has(word) || vocabulary.has(word) || /\d/.test(word)) return word;
      const near = [...vocabulary].filter((one) => one.length > 3 && one !== `${word}s` && word !== `${one}s` && `${one}ed` !== word && `${one}ing` !== word)
        .map((one) => [one, distance(one, word)] as const).filter(([, far]) => far <= (word.length > 7 ? 2 : 1)).sort(([, a], [, b]) => a - b);
      const [best, second] = near;
      return best !== undefined && best[0][0] === word[0] && best[1] !== second?.[1] ? best[0] : word;
    }).join(' ');
  }
}

/** Words that look like a slip of the finger beside a name, and are none. */
const SOUND = new Set('stuck stack stick black thick track trick block worse where there these those think thing seems loud cloud right light night might tight would could should whole white while broke smoke bring being sound round found bound seals steam steams stops'.split(' '));

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
