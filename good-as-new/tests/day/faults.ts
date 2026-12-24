/** What is wrong with a car, to somebody who can see it. What to do about it is in `tests/people/shop.ts`, and the rest is here. */
import { badness } from '../../src/sim/job/truth.ts';
import { runFor } from '../../src/sim/index.ts';
import type { Action, CarRun, CauseId, Game, RegionId, SlotId } from '../../src/sim/index.ts';
import { fill, renew, takeOff, tighten, work } from '../../tools/sim/hands.ts';
import { FAULTS, patch, properly, putRight, snug } from '../people/shop.ts';
import type { Fault } from '../people/shop.ts';

/** A fault, and how somebody sees that it is one. Without `wrong` it is one if there is a reason to touch the part. */
interface Known extends Fault {
  wrong?: (run: CarRun, slot: SlotId) => boolean;
  /** What shows it where the lamp doesn't. */
  feel?: 'play' | 'twist';
}

const isWet = ({ dead, soaked }: CarRun['cylinders'][number]['now']): boolean => dead || soaked > 0.4;
const wettest = ({ cylinders }: CarRun): SlotId => cylinders.reduce((a, b) => (b.now.soaked > a.now.soaked ? b : a)).spec.plug;
const torn = (slots: readonly SlotId[]) => (game: Game): SlotId => {
  const { parts } = game.state.cars['car']!;
  return slots.reduce((a, b) => (parts[b]!.damage > parts[a]!.damage ? b : a));
};
const HANGERS = ['hanger_1', 'hanger_2', 'hanger_3'];
const TRIMS = ['trim_fl', 'trim_fr', 'trim_rl', 'trim_rr'];
/** The inlet valve whose guide is worn most. */
const wornGuide = ({ spec, car }: CarRun): SlotId =>
  spec.engine.cylinders.map(({ inletValve }) => inletValve).reduce((a, b) => (car.parts[b]!.wear > car.parts[a]!.wear ? b : a));
const isSooty = ({ car }: CarRun, slot: SlotId): boolean => car.parts[slot]!.dirt > 0.35;

/** From the dearest to have mended to what is done in passing. */
const ALL: Record<CauseId, Known> = {
  /** What a car has broken on the way because something else was. */
  head_gasket: { slot: () => 'head_gasket', action: 'replace', look: false, mend: putRight, botch: putRight },
  // A slack belt hangs on the alternator, and there is nothing wrong with that.
  alt_bearing: { ...FAULTS['alt_bearing']!, wrong: ({ car }, slot) => car.parts[slot]!.damage > 0.12 || car.parts[slot]!.patch !== null },
  pump_bearing: {
    slot: () => 'water_pump', action: 'replace', look: false, feel: 'play', botch: patch('honey', 'gap'),
    mend(game) { renew(game, 'water_pump'); fill(game, 'coolant'); tighten(game, 11); },
  },
  manifold_leak: FAULTS['manifold_leak']!,
  hose_split: FAULTS['hose_split']!,
  cap_weak: FAULTS['cap_weak']!,
  belt_slack: FAULTS['belt_slack']!,
  /** Turns and turns and won't catch, or has no strength. Whoever takes the cap off sees burnt faces, or hardly a gap. */
  points_worn: {
    slot: () => 'points', action: 'replace', look: false,
    wrong: ({ car }, slot) => car.parts[slot]!.wear > 0.55 || car.parts[slot]!.adjust < 0.33 || car.parts[slot]!.damage > 0.12,
    mend(game, slot) {
      const back = takeOff(game, slot);
      work(game, { type: 'part.fit', slot, grade: 'original' }, { type: 'part.adjust', slot, to: 0.4 }, ...back);
    },
    /** By the thickness of a matchbox. */
    botch: (game, slot) => properly(game, { type: 'part.adjust', slot, to: 0.38 }),
  },
  lead_cracked: FAULTS['lead_cracked']!,
  vacuum_leak: { slot: () => 'vac_pipe', action: 'replace', look: true, botch: patch('tape', 'tube'), mend: (game, slot) => renew(game, slot) },
  tappet_loose: { ...FAULTS['tappet_loose']!, feel: 'twist' },
  hanger_broken: {
    slot: torn(HANGERS), action: 'replace', look: true, botch: patch('tights', 'link'),
    wrong: ({ car }, slot) => car.parts[slot]!.damage > 0.3 || car.parts[slot]!.patch !== null,
    mend: (game, slot) => renew(game, slot),
  },
  trim_bent: {
    slot: torn(TRIMS), action: 'replace', look: true, botch: patch('tie', 'link'),
    wrong: ({ car }, slot) => car.parts[slot]!.damage > 0.3 || car.parts[slot]!.patch !== null,
    mend: (game, slot) => renew(game, slot),
  },
  /** As in the other shop, and somebody has tightened it since. */
  clamp_dirty: {
    ...FAULTS['clamp_dirty']!,
    mend(game, slot) {
      const nut = `${slot}_nut`;
      if (!game.state.cars['car']!.bolts[nut]!.missing) work(game, { type: 'bolt.turn', bolt: nut, to: 0.3 });
      FAULTS['clamp_dirty']!.mend(game, slot);
    },
  },
  /** One stumbles, and whoever has the brush in his hand looks at the other three. */
  plug_fouled: {
    ...FAULTS['plug_fouled']!,
    mend(game) {
      const run = runFor(game.state.cars['car']!, game.content);
      for (const { plug } of run.spec.engine.cylinders) if (isSooty(run, plug)) FAULTS['plug_fouled']!.mend(game, plug);
    },
  },
  /**
   * Why a plug is sooty, in half of all cases: a choke that has rusted fast, or a guide that lets oil past
   * its valve. Whoever only brushes the plug has the car back within weeks. Most of the street hasn't got
   * the price of a valve with them, so the brush is what goes on the bill.
   */
  choke_rusty: {
    slot: () => 'choke_cable', action: 'clean', look: true, botch: () => {}, wrong: ({ car }, slot) => car.parts[slot]!.dirt > 0.6,
    mend: (game, slot) => properly(game, { type: 'part.clean', slot, care: 1 }),
  },
  guide_worn: {
    slot: (game) => wornGuide(runFor(game.state.cars['car']!, game.content)), action: 'replace', look: false, botch: () => {},
    wrong: ({ car }, slot) => car.parts[slot]!.wear > 0.6,
    mend(game, slot) { renew(game, slot); fill(game, 'coolant'); },
  },
  /** Whatever killed its spark, by now it swims in petrol. */
  plug_wet: {
    slot: (game) => wettest(runFor(game.state.cars['car']!, game.content)), action: 'clean', look: false, botch: () => {},
    wrong: ({ cylinders }) => cylinders.some(({ now }) => isWet(now)),
    mend(game) {
      const run = runFor(game.state.cars['car']!, game.content);
      for (const { spec, now } of run.cylinders) if (isWet(now)) FAULTS['plug_fouled']!.mend(game, spec.plug);
    },
  },
  oil: { slot: () => 'oil_filter', action: 'replace', look: true, mend: (game, slot) => renew(game, slot), botch: () => {} },
};

/** Where a loose nut is the fault itself. */
const SETTING = /^(tappet|clamp)/;

export interface Found {
  id: CauseId;
  /** Null if it isn't a part of the car at all. */
  slot: SlotId | null;
  /** And then it lies about here. */
  where?: RegionId;
  action: Action;
  /** What there is to show for it. Null if nobody would see anything before it is in your hand. */
  shows: 'look' | 'play' | 'twist' | null;
  mend(): void;
  botch(): void;
}

const isLoose = ({ car, plan }: CarRun, slot: SlotId): boolean =>
  (plan.bolts.get(slot) ?? []).some((id) => car.bolts[id]!.missing || car.bolts[id]!.turn < 0.5);

/** Everything that is really broken. `hands` as `at()` makes them. What is only old stays, and nobody is sold a new one. */
export function lookOver(hands: Game): Found[] {
  const car = hands.state.cars['car']!;
  const run = runFor(car, hands.content);
  const isWrong = ({ action, wrong }: Known, slot: SlotId): boolean => {
    if (wrong !== undefined) return wrong(run, slot);
    const { wear, damage } = car.parts[slot]!;
    // Nobody buys a new pump because a nut on the old one is loose.
    const bad = action === 'replace' && isLoose(run, slot) ? Math.max(wear > 0.4 ? wear : 0, damage) : badness(run, slot);
    return damage > 0.12 || (bad > 0 && (bad !== wear || wear > 0.7 || slot === 'belt'));
  };
  const parts = Object.entries(ALL).flatMap(([id, fault]): Found[] => {
    const slot = fault.slot(hands);
    if (!isWrong(fault, slot)) return [];
    const shows = fault.look ? 'look' : fault.feel ?? null;
    return [{ id, slot, action: fault.action, shows, mend: () => fault.mend(hands, slot), botch: () => fault.botch(hands, slot) }];
  });
  // Whatever has to come off anyway is done up afterwards.
  const loose = Object.entries(run.spec.bolts).filter(([id, { slot, holds }]) => {
    const { missing, turn } = car.bolts[id]!;
    return (missing || turn < 0.5) && car.parts[slot]!.fitted && !holds.some((one) => SETTING.test(one) || parts.some((other) => other.slot === one));
  });
  // A forgotten nut rattles like something dear, and costs nothing.
  const nuts = [...new Set(loose.map(([, { slot }]) => slot))].map((slot): Found => {
    const tighter = () => snug(hands, slot);
    return { id: 'nut_loose', slot, action: 'adjust', shows: 'twist', mend: tighter, botch: tighter };
  });
  const things = car.strangers.map(({ what, where }): Found => {
    const out = () => work(hands, { type: 'tool.take', what, where });
    return { id: what, slot: null, where, action: 'nothing', shows: null, mend: out, botch: out };
  });
  return [...parts, ...nuts, ...things];
}
