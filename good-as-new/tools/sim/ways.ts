/**
 * Three ways out of every fault: the proper one, a cheap one that is right for somebody, and one that
 * is quick and comes back. Each is done with the same commands a player has, on a car that has just
 * come in, and then its owner drives until they notice something.
 */
import { cars } from '../../src/content/cars/index.ts';
import { drivers } from '../../src/content/people/drivers.ts';
import { prices } from '../../src/content/prices.ts';
import { createGame, fairPrice, runFor } from '../../src/sim/index.ts';
import type { Act, Action, CarContent, CarRun, CauseId, DriverId, Game, Grade, KindId, MaterialId, Notice, PlaceKind, SlotId, Trouble, Weather } from '../../src/sim/index.ts';
import { notice, still } from '../../src/sim/people/notice.ts';
import { fill, manage, renew, work } from './hands.ts';

export type Style = 'proper' | 'cheap' | 'quick';

type Bill = readonly (readonly [part: KindId, action: Action, grade?: Grade])[];

interface Way {
  /** What it is, for the table. */
  does: string;
  /** What it says on the bill. */
  bill: Bill | ((run: CarRun) => Bill);
  work: (game: Game) => void;
}

const kit: CarContent = { ...cars, drivers: { ...drivers, ...cars.drivers } };
/** To the bakery, up to the market, up the hill at night, and all day long. */
export const OWNERS: readonly DriverId[] = ['hayri', 'bayram', 'gulizar', 'fikret'];
/** Three dry days, and then it rains. */
const WEATHER: readonly Weather[] = [...Array.from({ length: 3 }, () => ({ day: 24, night: 14, rain: 0 })), { day: 18, night: 12, rain: 0.8 }];
/** Days after which somebody listens to it with care, and the last of them. */
const LOOKS = [1, 2, 3, 4, 5, 6, 7, 9, 11, 14, 18, 23, 30, 40, 50, 60, 75, 90, 120];
export const LONG = LOOKS.at(-1)!;

export const machine = (game: Game): CarRun => runFor(game.state.cars['car']!, kit);

/** The slot with the highest number among a few of a kind. */
const worst = (game: Game, slots: readonly SlotId[], what: 'damage' | 'dirt' | 'adjust' | 'wear'): SlotId => {
  const { parts } = machine(game).car;
  return slots.reduce((a, b) => (parts[b]![what] > parts[a]![what] ? b : a));
};
const numbered = (id: string, count: number): string[] => Array.from({ length: count }, (_, i) => `${id}_${i + 1}`);
const HOSES = ['hose_top', 'hose_bottom', 'hose_heater'];
const TRIMS = ['trim_fl', 'trim_fr', 'trim_rl', 'trim_rr'];
const split = (game: Game) => worst(game, HOSES, 'damage');
const cracked = (game: Game) => worst(game, numbered('lead', 4), 'damage');
const fouled = (game: Game) => worst(game, numbered('plug', 4), 'dirt');
const torn = (game: Game) => worst(game, numbered('hanger', 3), 'damage');
const wide = (game: Game) => worst(game, numbered('tappet', 8), 'adjust');
const furred = (game: Game) => worst(game, ['clamp_pos', 'clamp_neg'], 'dirt');

/** Does something and undoes what had to be done before it. */
const tend = (game: Game, act: Act, ...then: readonly Act[]): void => {
  const back = manage(game, act);
  work(game, ...then, ...back);
};

/** Levers the alternator to where such a belt is as tight as this. 1 is right. */
const lever = (game: Game, tight = 1): void => {
  const { spec: { belt }, car } = machine(game);
  tend(game, { type: 'part.adjust', slot: belt.arm, to: tight + 1.5 * car.parts[belt.slot]!.wear });
};

/** Whoever does it well wipes the place first. */
function patch(game: Game, slot: SlotId, material: MaterialId, place: PlaceKind, tie?: MaterialId): void {
  const { spec } = machine(game);
  const put: Act = { type: 'patch.put', slot, material, place, care: 0.95, ...(tie === undefined ? {} : { tie }) };
  work(game, { type: 'car.wipe', region: spec.slots[slot]!.region, care: 0.95 });
  tend(game, put);
}

/** Every bolt that has come loose, done up again. */
function tighten(game: Game): void {
  for (const [bolt, { turn, missing }] of Object.entries(machine(game).car.bolts)) {
    if (turn >= 0.6 && !missing) continue;
    if (missing) tend(game, { type: 'bolt.fit', bolt });
    tend(game, { type: 'bolt.turn', bolt, to: 1 });
  }
}

/** Off, into the hand, and back on. */
function brush(game: Game, slot: SlotId, care = 0.95): void {
  tend(game, { type: 'part.off', slot }, { type: 'part.clean', slot, care }, { type: 'part.on', slot });
  tighten(game);
}

/** Why a plug has fouled: a choke cable that has rusted solid, a guide that lets oil past its valve, or nothing. */
export function reason({ car: { parts }, spec: { engine } }: CarRun): SlotId | null {
  if (parts[engine.choke]!.dirt > 0.6) return engine.choke;
  return engine.cylinders.find(({ inletValve }) => parts[inletValve]!.wear > 0.6)?.inletValve ?? null;
}

const lost = (game: Game) => machine(game).car.strangers[0]!;
const take = (game: Game): void => work(game, { type: 'tool.take', what: lost(game).what, where: lost(game).where });

/** What has shaken loose, or lost its clips. */
function rattles(game: Game): SlotId {
  const { car, spec } = machine(game);
  const trim = worst(game, TRIMS, 'damage');
  return car.parts[trim]!.damage > 0.5 ? trim : spec.bolts[Object.keys(car.bolts).find((id) => car.bolts[id]!.turn < 0.6)!]!.slot;
}

const LOOK: Bill = [['bottle', 'nothing']];
const MEND = (part: KindId): Bill => [[part, 'mend']];
const SET = (part: KindId): Bill => [[part, 'adjust']];
const NEW = (part: KindId, grade: Grade = 'original'): Bill => [[part, 'replace', grade]];

export const WAYS: Readonly<Record<CauseId, Readonly<Record<Style, Way>>>> = {
  belt_slack: {
    proper: { does: 'new belt, set right', bill: NEW('belt'), work: (game) => { renew(game, 'belt'); lever(game); } },
    cheap: { does: 'the old belt levered tight', bill: SET('belt'), work: (game) => lever(game) },
    quick: { does: 'soap on the belt', bill: MEND('belt'), work: (game) => patch(game, 'belt', 'soap', 'gap') },
  },
  alt_bearing: {
    proper: { does: 'new alternator', bill: NEW('alternator'), work: (game) => { renew(game, 'alternator'); lever(game); } },
    cheap: { does: 'one from the scrapyard', bill: NEW('alternator', 'used'), work: (game) => { renew(game, 'alternator', 'used'); lever(game); } },
    quick: { does: 'Molasses in the bearing', bill: MEND('alternator'), work: (game) => patch(game, 'alternator', 'honey', 'gap') },
  },
  pump_bearing: {
    proper: { does: 'new pump', bill: NEW('water_pump'), work: (game) => { renew(game, 'water_pump'); lever(game); fill(game, 'coolant'); } },
    cheap: { does: 'one from the scrapyard', bill: NEW('water_pump', 'used'), work: (game) => { renew(game, 'water_pump', 'used'); lever(game); fill(game, 'coolant'); } },
    quick: { does: 'Molasses in the bearing', bill: MEND('water_pump'), work: (game) => patch(game, 'water_pump', 'honey', 'gap') },
  },
  clamp_dirty: {
    proper: {
      does: 'both off, cleaned, tight', bill: SET('clamp'),
      work: (game) => { for (const slot of ['clamp_neg', 'clamp_pos']) brush(game, slot); },
    },
    cheap: { does: 'foil between, and tight', bill: MEND('clamp'), work: (game) => { patch(game, furred(game), 'foil', 'contact'); tighten(game); } },
    quick: { does: 'twisted until it bites', bill: LOOK, work: (game) => tend(game, { type: 'part.adjust', slot: furred(game), to: 1 }) },
  },
  plug_fouled: {
    proper: {
      does: 'brushed, and why it fouled put right',
      bill: (run) => { const why = reason(run); return why === null ? SET('plug') : why === run.spec.engine.choke ? [...SET('plug'), ...SET('cable')] : [...SET('plug'), ...NEW('valve')]; },
      work(game) {
        const run = machine(game);
        const why = reason(run);
        brush(game, fouled(game));
        if (why === run.spec.engine.choke) {
          for (const { plug } of run.spec.engine.cylinders) if (run.car.parts[plug]!.dirt > 0.3) brush(game, plug);
          tend(game, { type: 'part.clean', slot: why, care: 0.95 });
        } else if (why !== null) { renew(game, why); fill(game, 'coolant'); }
      },
    },
    cheap: { does: 'brushed', bill: SET('plug'), work: (game) => brush(game, fouled(game)) },
    quick: {
      does: 'wiped with a rag', bill: MEND('plug'), work: (game) => brush(game, fouled(game), 0.5),
    },
  },
  lead_cracked: {
    proper: { does: 'new lead', bill: NEW('lead'), work: (game) => renew(game, cracked(game)) },
    cheap: { does: 'inner tube over it', bill: MEND('lead'), work: (game) => patch(game, cracked(game), 'tube', 'tube') },
    quick: { does: 'tape round it', bill: MEND('lead'), work: (game) => patch(game, cracked(game), 'tape', 'tube') },
  },
  hose_split: {
    proper: { does: 'new hose', bill: NEW('hose'), work: (game) => { renew(game, split(game)); fill(game, 'coolant'); } },
    cheap: { does: 'inner tube, wired down', bill: MEND('hose'), work: (game) => { patch(game, split(game), 'tube', 'tube', 'wire'); fill(game, 'coolant'); } },
    quick: { does: 'gum in the split', bill: MEND('hose'), work: (game) => { patch(game, split(game), 'gum', 'tube'); fill(game, 'coolant'); } },
  },
  cap_weak: {
    proper: {
      does: 'new cap, and the tired hose', bill: [...NEW('rad_cap'), ...NEW('hose')],
      work: (game) => { renew(game, 'rad_cap'); renew(game, worst(game, HOSES, 'wear')); fill(game, 'coolant'); },
    },
    cheap: { does: 'a ring cut from inner tube', bill: MEND('rad_cap'), work: (game) => { patch(game, 'rad_cap', 'tube', 'joint'); fill(game, 'coolant'); } },
    quick: { does: 'new cap, not a word about the hoses', bill: NEW('rad_cap'), work: (game) => { renew(game, 'rad_cap'); fill(game, 'coolant'); } },
  },
  manifold_leak: {
    proper: { does: 'new gasket, new nut', bill: NEW('gasket'), work: (game) => { renew(game, 'manifold_gasket'); tighten(game); } },
    cheap: { does: 'tin cut to fit, and the nut', bill: MEND('gasket'), work: (game) => { patch(game, 'manifold_gasket', 'tin', 'joint'); tighten(game); } },
    quick: { does: 'foil pushed in, and the nut', bill: MEND('gasket'), work: (game) => { patch(game, 'manifold_gasket', 'foil', 'joint'); tighten(game); } },
  },
  points_worn: {
    proper: { does: 'new points, gap set', bill: NEW('points'), work: (game) => { renew(game, 'points'); tend(game, { type: 'part.adjust', slot: 'points', to: 0.4 }); } },
    cheap: {
      does: 'filed, gap set', bill: SET('points'),
      work: (game) => tend(game, { type: 'part.clean', slot: 'points', care: 0.95 }, ...manage(game, { type: 'part.adjust', slot: 'points', to: 0.4 })),
    },
    quick: { does: 'only the gap, with a matchbox', bill: SET('points'), work: (game) => tend(game, { type: 'part.adjust', slot: 'points', to: 0.4 }) },
  },
  vacuum_leak: {
    proper: { does: 'new pipe', bill: NEW('vac_pipe'), work: (game) => renew(game, 'vac_pipe') },
    cheap: { does: 'inner tube over it', bill: MEND('vac_pipe'), work: (game) => patch(game, 'vac_pipe', 'tube', 'tube') },
    quick: { does: 'gum in the split', bill: MEND('vac_pipe'), work: (game) => patch(game, 'vac_pipe', 'gum', 'tube') },
  },
  hanger_broken: {
    proper: { does: 'new hanger', bill: NEW('hanger'), work: (game) => renew(game, torn(game)) },
    cheap: { does: 'wire', bill: MEND('hanger'), work: (game) => patch(game, torn(game), 'wire', 'link') },
    quick: { does: 'tights', bill: MEND('hanger'), work: (game) => patch(game, torn(game), 'tights', 'link') },
  },
  boot_roller: {
    proper: { does: 'taken out', bill: LOOK, work: take },
    cheap: { does: 'a rag under it', bill: MEND('bottle'), work: (game) => work(game, { type: 'tool.lay', what: 'rag', where: lost(game).where }) },
    quick: {
      does: 'pushed under a seat', bill: LOOK,
      work: (game) => { const { what } = lost(game); take(game); work(game, { type: 'tool.lay', what, where: 'cabin' }); },
    },
  },
  loose_tin: {
    proper: {
      does: 'screws tight, or new clips', bill: SET('shield'),
      work: (game) => { const slot = rattles(game); if (TRIMS.includes(slot)) renew(game, slot); else tighten(game); },
    },
    cheap: { does: 'a cable tie', bill: MEND('shield'), work: (game) => patch(game, rattles(game), 'tie', 'gap') },
    quick: { does: 'gum behind it', bill: MEND('shield'), work: (game) => patch(game, rattles(game), 'gum', 'gap') },
  },
  tool_left: {
    proper: { does: 'taken out', bill: LOOK, work: take },
    cheap: { does: 'a rag under it', bill: MEND('bottle'), work: (game) => work(game, { type: 'tool.lay', what: 'rag', where: lost(game).where }) },
    quick: {
      does: 'pushed down beside the engine', bill: LOOK,
      work: (game) => { const { what } = lost(game); take(game); work(game, { type: 'tool.lay', what, where: 'left' }); },
    },
  },
  tappet_loose: {
    proper: {
      does: 'gap set, nut locked', bill: SET('tappet'),
      work(game) {
        const slot = wide(game);
        const back = manage(game, { type: 'part.adjust', slot, to: 0.3 });
        work(game, { type: 'bolt.turn', bolt: `${slot}_nut`, to: 1 }, ...back.filter((act) => act.type !== 'bolt.turn' || act.bolt !== `${slot}_nut`));
      },
    },
    cheap: { does: 'Molasses in the gap', bill: MEND('tappet'), work: (game) => patch(game, wide(game), 'honey', 'gap') },
    quick: { does: 'Molasses in the oil', bill: MEND('tappet'), work: (game) => tend(game, { type: 'fluid.stir', fluid: 'oil', material: 'honey' }) },
  },
};

/** What a way costs whoever pays, and whoever does it. */
export interface Price { lira: number; minutes: number }

/** How long it held with somebody, and what they noticed then. Null when they never noticed anything. */
export interface Held { days: number; bye: string | null }

export const STYLES: readonly Style[] = ['proper', 'cheap', 'quick'];

/** A car that has just come in with this, and hasn't been driven since. */
export function arrive(seed: number, cause: CauseId | null): Game {
  const game = createGame(kit, seed);
  game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'somebody', odo: 40_000 + ((seed * 7919) % 50) * 1000 } });
  if (cause !== null) game.dispatch({ type: 'car.break', car: 'car', cause });
  game.dispatch({ type: 'car.world', car: 'car', ambient: 18 });
  game.drain();
  return game;
}

/** The first cars on which something has fouled a plug, or nothing has. */
export function seedsWith(cause: CauseId, has: boolean, count: number): number[] {
  const seeds: number[] = [];
  for (let seed = 1; seeds.length < count; seed++) if ((reason(machine(arrive(seed, cause))) !== null) === has) seeds.push(seed);
  return seeds;
}

const sees = (game: Game, owner: DriverId): Notice[] => notice(machine(game), kit.drivers[owner]!, []);
const minuteOf = ({ state: { clock } }: Game): number => clock.day * 24 * 60 + clock.minute;

export function priceOf(cause: CauseId, style: Style, seed: number): Price {
  const { bill, work: does } = WAYS[cause]![style];
  const game = arrive(seed, cause);
  const from = minuteOf(game);
  const lines = typeof bill === 'function' ? bill(machine(game)) : bill;
  does(game);
  return {
    lira: lines.reduce((sum, [part, action, grade]) => sum + fairPrice(prices, part, action, grade), 0),
    minutes: minuteOf(game) - from,
  };
}

/** How a sign is called in the table. */
function called({ what, noise, smell, key }: Notice): string {
  if (noise !== undefined) return noise.kind === 'miss' ? 'a beat is missing' : `a ${noise.kind}`;
  return smell !== undefined ? `smells of ${smell}` : key !== undefined ? 'it won\'t start' : what === 'limp' ? 'it shakes' : what === 'flat' ? 'no strength' : what;
}

const TOLD: Partial<Record<Trouble['what']['type'], string>> = {
  'start.failed': 'it won\'t start', 'engine.boiled': 'it boils', 'hose.burst': 'a hose bursts', 'belt.thrown': 'the belt flies off',
  'gasket.blown': 'the head gasket goes', 'cylinder.dead': 'a beat is missing', 'engine.died': 'it dies on the road',
  'thing.struck': 'something gets into the fan', 'thing.lost': 'something falls out under the bonnet',
};

function story({ what }: Trouble): string {
  return what.type === 'patch.failed' ? `the ${kit.materials[what.material]!.name} ${kit.materials[what.material]!.dies[what.why]}` : TOLD[what.type] ?? what.type;
}

/**
 * Drives until the owner notices something: what they came with, a new thing that is as hard to miss,
 * or a breakdown. The rest of the car is looked after meanwhile, so that it isn't what they notice.
 */
export function heldWith(cause: CauseId, style: Style, owner: DriverId, seed: number): Held {
  const well = arrive(seed, null);
  const sound = sees(well, owner);
  const game = arrive(seed, cause);
  const [came] = sees(game, owner).filter((sign) => !still(sign, sound));
  const broken = structuredClone(machine(game).car.parts);
  WAYS[cause]![style].work(game);
  const { parts } = machine(game).car;
  const was = machine(well).car.parts;
  const same = Object.keys(parts).filter((slot) => [broken, parts].every((now) => JSON.stringify(now[slot]) === JSON.stringify(was[slot])));
  const first = sees(game, owner);
  if (came !== undefined && still(came, first)) return { days: 0, bye: `${called(came)}, still` };
  let day = 0;
  for (const next of LOOKS) {
    game.drain();
    game.dispatch({ type: 'car.age', car: 'car', days: next - day, driver: owner, weather: Array.from({ length: next - day }, (_, i) => WEATHER[(day + i) % WEATHER.length]!) });
    const troubles = game.drain().flatMap((event) => (event.type === 'car.aged' ? event.troubles : [])).filter(({ what }) => what.type !== 'fluid.topped');
    if (troubles.length > 0) return { days: day + troubles[0]!.day, bye: story(troubles[0]!) };
    day = next;
    const now = sees(game, owner);
    if (came !== undefined && still(came, now)) return { days: day, bye: `${called(came)} again` };
    const fresh = now.find((sign) => sign.strength > 0.45 && !still(sign, sound) && !still(sign, first));
    if (fresh !== undefined) return { days: day, bye: called(fresh) };
    for (const slot of same) Object.assign(parts[slot]!, { wear: was[slot]!.wear, adjust: was[slot]!.adjust });
  }
  return { days: LONG, bye: null };
}
