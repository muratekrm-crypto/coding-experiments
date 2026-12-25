/**
 * What hands can do to a car. Every act either changes the car and says what happened, or changes
 * nothing and says what is in the way. Commands (`module.ts`) are the door everybody uses; this is
 * the room behind it.
 */
import { clamp, line, mix } from '../num.ts';
import { brim } from './machine/cooling.ts';
import { tempOf } from './places.ts';
import { bolt, grip, held, part, refresh, slotSpec } from './run.ts';
import type { CarRun } from './run.ts';
import type { BoltId, Fluid, KindId, MaterialId, PartState, PlaceKind, RegionId, SlotId, Stranger, ThingId, Who } from './types.ts';

export type Why =
  /** Something hides it. */
  | 'covered'
  /** Something has to come off first. */
  | 'behind'
  /** Bolts still hold it, or keep it from being moved. */
  | 'bolted'
  /** The engine is running. */
  | 'turning'
  /** It isn't on the car, or it is and shouldn't be. */
  | 'off' | 'on'
  /** It can't be done to this part at all. */
  | 'never'
  /** There is none: not in its place, not on the shelf, nothing left on the roll, no such tool on the wall. */
  | 'none';

export type Outcome =
  /** `feels`: tighter than it likes, it creaks. Tighter still, it begins to give, and the next pull strips it. */
  | { type: 'bolt.cracked' | 'bolt.turned' | 'bolt.stripped' | 'bolt.fitted'; bolt: BoltId; turn: number; feels?: 'creaks' | 'gives' }
  | { type: 'part.off'; slot: SlotId }
  | { type: 'part.on'; slot: SlotId }
  /** `thing`: which one from the shelf it is, where there is a shelf. */
  | { type: 'part.fitted'; slot: SlotId; old: PartState; thing?: number }
  /** It isn't the car's any more, whatever becomes of it. */
  | { type: 'part.taken'; slot: SlotId; old: PartState }
  | { type: 'part.swapped'; slot: SlotId; with: SlotId }
  | { type: 'part.cleaned' | 'part.adjusted'; slot: SlotId; to: number }
  | { type: 'patch.put'; slot: SlotId; material: MaterialId }
  | { type: 'patch.off'; slot: SlotId; material: MaterialId }
  /** What went in, and what ran over the edge. */
  | { type: 'fluid.poured'; fluid: Fluid; litres: number; over: number }
  | { type: 'fluid.drained'; fluid: Fluid; litres: number }
  /** `hot`: °C, for whoever had a hand in it. */
  | { type: 'fluid.spilled'; fluid: Fluid; litres: number; hot: number }
  | { type: 'fluid.stirred'; fluid: Fluid; material: MaterialId }
  | { type: 'region.wiped' | 'region.splashed'; region: RegionId }
  | { type: 'tool.laid' | 'tool.taken'; what: ThingId; where: RegionId; whose: Who | null }
  /** Nothing was done, and this is why. `stops` names what is in the way. */
  | { type: 'act.blocked'; on: string; why: Why; stops: string[] };

const blocked = (on: string, why: Why, stops: string[] = []): Outcome[] => [{ type: 'act.blocked', on, why, stops }];

/** Below this a bolt can be spun out by hand. */
const LOOSE = 0.15;

/** What hides a part right now. */
export function coveredBy(run: CarRun, slot: SlotId): SlotId[] {
  return slotSpec(run, slot).under.filter((one) => part(run, one).fitted);
}

/**
 * Where a thread is done for, and what a hand feels before that. It stops at each of them, however much
 * further it was told to go: whoever wants more after that has to ask for it again.
 */
const STRIPS = 1.4;
const FEELS = [['creaks', 1.2], ['gives', 1.3]] as const;

export function turnBolt(run: CarRun, id: BoltId, to: number): Outcome[] {
  const spec = run.spec.bolts[id];
  const own = bolt(run, id);
  const covers = coveredBy(run, spec!.slot);
  if (covers.length > 0) return blocked(id, 'covered', covers);
  if (own.missing) return blocked(id, 'off');
  const from = own.turn;
  const wants = clamp(to, 0, STRIPS);
  const [feels, at] = (own.stripped ? [] : FEELS).find(([, turn]) => turn > from && turn < wants) ?? [undefined, wants];
  own.turn = at;
  if (own.turn >= STRIPS && !own.stripped) {
    own.stripped = true;
    return [{ type: 'bolt.stripped', bolt: id, turn: own.turn }];
  }
  return [{ type: from > 0.6 && own.turn < from ? 'bolt.cracked' : 'bolt.turned', bolt: id, turn: own.turn, ...(feels === undefined ? {} : { feels }) }];
}

/** A new bolt or nut where one is missing or its thread is gone. Finger tight. */
export function fitBolt(run: CarRun, id: BoltId): Outcome[] {
  const covers = coveredBy(run, run.spec.bolts[id]!.slot);
  if (covers.length > 0) return blocked(id, 'covered', covers);
  Object.assign(bolt(run, id), { turn: LOOSE, stripped: false, missing: false });
  return [{ type: 'bolt.fitted', bolt: id, turn: LOOSE }];
}

/** Everything that keeps a part from being moved, or null. */
function stuck(run: CarRun, slot: SlotId): Outcome[] | null {
  const spec = slotSpec(run, slot);
  if (spec.fixed === true) return blocked(slot, 'never');
  if (spec.spins === true && run.live.rpm !== 0) return blocked(slot, 'turning');
  const front = spec.behind.filter((one) => part(run, one).fitted);
  return front.length > 0 ? blocked(slot, 'behind', front) : null;
}

export function takeOff(run: CarRun, slot: SlotId): Outcome[] {
  const own = part(run, slot);
  if (!own.fitted) return blocked(slot, 'off');
  const tight = (run.plan.bolts.get(slot) ?? []).filter((id) => grip(bolt(run, id)) > LOOSE);
  const stops = stuck(run, slot) ?? (tight.length > 0 ? blocked(slot, 'bolted', tight) : null);
  if (stops !== null) return stops;
  const hot = tempOf(run, slot);
  own.fitted = false;
  // A patch that bridged two things is gone with the first of them.
  if (own.patch !== null && own.patch.place !== 'tube' && own.patch.place !== 'hole') own.patch = null;
  refresh(run);
  return [{ type: 'part.off', slot }, ...spill(run, slot, hot)];
}

/** What runs out when a part comes off, and under pressure shoots out. */
function spill(run: CarRun, slot: SlotId, hot: number): Outcome[] {
  const { spills, region } = slotSpec(run, slot);
  if (spills === undefined) return [];
  const fluid = run.car.fluids[spills.fluid];
  const pressed = spills.fluid === 'coolant' ? run.live.water : 0;
  // An open neck holds what doesn't go over its edge. Whatever else comes off leaves a hole lower down.
  const edge = slot === run.spec.cooling.cap ? brim(run) : spills.to;
  const to = Math.max(0, edge - 0.35 * line(pressed, 0.1, 0.9));
  const lost = fluid.level - to;
  if (lost <= 0) return [];
  fluid.level = to;
  if (spills.fluid === 'coolant') run.live.water = 0;
  const at = run.car.grime[region]!;
  if (spills.fluid === 'oil') at.oil = clamp(at.oil + 0.3 * lost);
  else wets(run, slot, lost);
  return [{ type: 'fluid.spilled', fluid: spills.fluid, litres: lost * run.spec.fluids[spills.fluid].litres, hot }];
}

/** Such a share of all the water has gone over a part. */
function wets(run: CarRun, slot: SlotId, much: number): void {
  const at = run.car.grime[slotSpec(run, slot).region]!;
  at.wet = clamp(at.wet + 2 * much);
}

export function putOn(run: CarRun, slot: SlotId): Outcome[] {
  const own = part(run, slot);
  if (own.fitted) return blocked(slot, 'on');
  const stops = own.away === true ? blocked(slot, 'none') : stuck(run, slot);
  if (stops !== null) return stops;
  own.fitted = true;
  return [{ type: 'part.on', slot }];
}

/** The machine keeps hold of every part, so what one of them is changes in place. What only some of them have goes with the old one. */
function become(own: PartState, next: PartState): void {
  delete own.baked;
  delete own.soft;
  delete own.away;
  Object.assign(own, next);
}

/** Another part in place of the old one, which is handed back for the shelf or the bin. `thing`: its number, if it has one. */
export function fitPart(run: CarRun, slot: SlotId, make: (kind: KindId) => PartState, thing?: number): Outcome[] {
  const own = part(run, slot);
  if (own.fitted) return blocked(slot, 'on');
  const stops = stuck(run, slot);
  if (stops !== null) return stops;
  const old = { ...own };
  become(own, make(own.kind));
  refresh(run);
  return [{ type: 'part.fitted', slot, old, ...(thing === undefined ? {} : { thing }) }];
}

/** Off the cloth and away: to the lathe, or onto the shelf. Only another part can go into that place now. */
export function carryOff(run: CarRun, slot: SlotId): Outcome[] {
  const own = part(run, slot);
  if (own.fitted) return blocked(slot, 'on');
  if (own.away === true) return blocked(slot, 'none');
  const old = { ...own, patch: null };
  Object.assign(own, { away: true, patch: null });
  refresh(run);
  return [{ type: 'part.taken', slot, old }];
}

/** Two of a kind change places. Both have to be off. */
export function swapParts(run: CarRun, a: SlotId, b: SlotId): Outcome[] {
  const one = part(run, a);
  const other = part(run, b);
  if (one.kind !== other.kind) return blocked(a, 'never', [b]);
  const on = [a, b].filter((slot) => part(run, slot).fitted);
  if (on.length > 0) return blocked(a, 'on', on);
  const gone = [a, b].filter((slot) => part(run, slot).away === true);
  if (gone.length > 0) return blocked(gone[0]!, 'none');
  const was = { ...one };
  become(one, { ...other });
  become(other, was);
  refresh(run);
  return [{ type: 'part.swapped', slot: a, with: b }];
}

/** Whether hands and tools can get at a part to work on it. */
function reachable(run: CarRun, slot: SlotId): Outcome[] | null {
  const covers = coveredBy(run, slot);
  if (covers.length > 0) return blocked(slot, 'covered', covers);
  const own = part(run, slot);
  if (own.away === true) return blocked(slot, 'none');
  return run.kit.kinds[own.kind]!.bench === true && own.fitted ? blocked(slot, 'on') : null;
}

/** Up to where care only wipes, and from where on it brushes to the bottom. */
const WIPES = 0.5;
const BRUSHES = 0.85;

export function cleanPart(run: CarRun, slot: SlotId, care: number): Outcome[] {
  const stops = reachable(run, slot);
  if (stops !== null) return stops;
  const own = part(run, slot);
  own.dirt *= 1 - clamp(care);
  if (own.baked !== undefined) own.baked *= 1 - line(care, WIPES, BRUSHES);
  // A nail file takes the burnt skin off, and some of what is left under it.
  const { files = 1 } = run.kit.kinds[own.kind]!;
  own.wear = Math.min(own.wear, mix(own.wear, files, clamp(care)));
  run.live.cylinders.forEach((now, i) => {
    if (run.spec.engine.cylinders[i]!.plug === slot) now.soaked *= 1 - clamp(care);
  });
  return [{ type: 'part.cleaned', slot, to: own.dirt }];
}

export function adjustPart(run: CarRun, slot: SlotId, to: number): Outcome[] {
  const stops = reachable(run, slot);
  if (stops !== null) return stops;
  const own = part(run, slot);
  const { adjust } = run.kit.kinds[own.kind]!;
  if (adjust === undefined) return blocked(slot, 'never');
  const holds = (slotSpec(run, slot).frees ?? []).filter((id) => grip(bolt(run, id)) > 0.5);
  if (own.fitted && holds.length > 0) return blocked(slot, 'bolted', holds);
  // A clamp that is done up can't be twisted by hand.
  if (slotSpec(run, slot).frees === undefined && own.fitted && held(run, slot) > 0.6) {
    return blocked(slot, 'bolted', [...(run.plan.bolts.get(slot) ?? [])]);
  }
  own.adjust = clamp(to, adjust.low, adjust.high);
  return [{ type: 'part.adjusted', slot, to: own.adjust }];
}

/** How clean the place is that something is about to be stuck to. */
function cleanliness(run: CarRun, slot: SlotId): number {
  const at = run.car.grime[slotSpec(run, slot).region]!;
  return clamp(1 - 0.7 * at.oil - 0.35 * at.dust - 0.6 * part(run, slot).dirt - 0.5 * at.wet - 0.4 * at.crust);
}

export interface Patching {
  material: MaterialId;
  place?: PlaceKind;
  /** What holds it down. */
  tie?: MaterialId;
  /** 0 to 1: how well the hand did it. */
  care: number;
}

export function putPatch(run: CarRun, slot: SlotId, { material, place, tie, care }: Patching): Outcome[] {
  const covers = coveredBy(run, slot);
  if (covers.length > 0) return blocked(slot, 'covered', covers);
  if (part(run, slot).away === true) return blocked(slot, 'none');
  const { places } = slotSpec(run, slot);
  const at = place ?? places[0];
  if (at === undefined || !places.includes(at)) return blocked(slot, 'never');
  for (const id of [material, tie]) {
    if (id !== undefined && run.kit.materials[id] === undefined) throw new Error(`There is no material '${id}'`);
  }
  part(run, slot).patch = {
    material, place: at,
    tie: tie === undefined ? null : { material: tie, life: 1 },
    care: clamp(care), clean: cleanliness(run, slot),
    life: 1, hours: 0,
    spent: { heat: 0, pressure: 0, water: 0, petrol: 0, oil: 0, shaking: 0 },
  };
  refresh(run);
  return [{ type: 'patch.put', slot, material }];
}

export function peelPatch(run: CarRun, slot: SlotId): Outcome[] {
  const own = part(run, slot);
  if (own.patch === null) return blocked(slot, 'off');
  const { material } = own.patch;
  own.patch = null;
  refresh(run);
  return [{ type: 'patch.off', slot, material }];
}

/** The lid over a filler, if it is still on. */
function lidOn(run: CarRun, fluid: Fluid): Outcome[] | null {
  const { filler } = run.spec.fluids[fluid];
  const { fitted, kind } = part(run, filler);
  return fitted && run.kit.kinds[kind]!.lid === true ? blocked(filler, 'on') : null;
}

/** `amount` is a share of what fits in. */
export function pour(run: CarRun, fluid: Fluid, amount: number): Outcome[] {
  const lid = lidOn(run, fluid);
  if (lid !== null) return lid;
  const own = run.car.fluids[fluid];
  const before = own.level;
  // Water runs over. Oil is patient, and takes more than is good for it.
  const holds = Math.max(before, fluid === 'oil' ? 1.5 : fluid === 'coolant' ? brim(run) : 1);
  own.level = clamp(before + amount, 0, holds);
  const share = (own.level - before) / Math.max(0.01, own.level);
  own.age *= 1 - share;
  own.foreign *= 1 - share;
  if (fluid === 'coolant') {
    const { heat } = run.car;
    // Cold water into a hot engine. Some heads don't forgive that.
    heat.engine = mix(heat.engine, heat.ambient, 0.45 * share);
  }
  const { litres } = run.spec.fluids[fluid];
  const went = own.level - before;
  if (fluid === 'coolant' && amount > went) wets(run, run.spec.cooling.cap, amount - went);
  return [{ type: 'fluid.poured', fluid, litres: went * litres, over: Math.max(0, amount - went) * litres }];
}

export function drain(run: CarRun, fluid: Fluid): Outcome[] {
  const own = run.car.fluids[fluid];
  const litres = own.level * run.spec.fluids[fluid].litres;
  Object.assign(own, { level: 0, foreign: 0, stirred: {} });
  return [{ type: 'fluid.drained', fluid, litres }];
}

/** One proper dose of something that doesn't belong there. */
export function stir(run: CarRun, fluid: Fluid, material: MaterialId): Outcome[] {
  if (run.kit.materials[material] === undefined) throw new Error(`There is no material '${material}'`);
  const lid = lidOn(run, fluid);
  if (lid !== null) return lid;
  const { stirred } = run.car.fluids[fluid];
  stirred[material] = Math.min(3, (stirred[material] ?? 0) + 1);
  return [{ type: 'fluid.stirred', fluid, material }];
}

export function wipe(run: CarRun, region: RegionId, care: number): Outcome[] {
  const at = run.car.grime[region];
  if (at === undefined) throw new Error(`A ${run.spec.name} has no region '${region}'`);
  for (const key of Object.keys(at) as (keyof typeof at)[]) at[key] *= 1 - clamp(care);
  return [{ type: 'region.wiped', region }];
}

export function splash(run: CarRun, region: RegionId, amount: number): Outcome[] {
  const at = run.car.grime[region];
  if (at === undefined) throw new Error(`A ${run.spec.name} has no region '${region}'`);
  at.wet = clamp(at.wet + amount);
  return [{ type: 'region.splashed', region }];
}

/** Hours of road that something stays in the corner where it has been pushed. */
const TUCKED = 8;

/** Puts something down in the car, out of the way if there is a corner for it. */
export function lay(run: CarRun, what: ThingId, where: RegionId, whose: Who): Outcome[] {
  const shelf = run.spec.regions[where]?.shelf;
  if (run.kit.things[what] === undefined || shelf === undefined) return blocked(what, 'never');
  run.car.strangers.push({ what, where, whose, at: [0, 0, 0], goes: [0, 0, 0], knock: 0, ...(shelf.nook === true ? { tucked: TUCKED } : {}) });
  return [{ type: 'tool.laid', what, where, whose }];
}

/** Takes something out that lies there. */
export function take(run: CarRun, what: ThingId, where: RegionId): Outcome[] {
  const { strangers } = run.car;
  const i = strangers.findIndex((one) => one.what === what && one.where === where);
  if (i < 0) return blocked(what, 'off');
  const [{ whose }] = strangers.splice(i, 1) as [Stranger];
  return [{ type: 'tool.taken', what, where, whose }];
}
