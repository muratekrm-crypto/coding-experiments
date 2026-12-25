/**
 * What you said beside what is true. The truth is in the car: in its log, which knows every hand
 * that touched it, and in the state of its parts. Whoever wants to know has to look, and may miss it.
 */
import { tension } from '../car/machine/belt.ts';
import { observe } from '../car/observe/index.ts';
import type { CarRun } from '../car/run.ts';
import type { Grade, LogLine, PartState, SlotId } from '../car/types.ts';
import { clamp } from '../num.ts';
import { TUNE } from '../people/tune.ts';
import type { Character } from '../people/types.ts';
import { lineFor, linesOf } from './bill.ts';
import { broken, cameWithout, isLoose, meanwhile } from './harm.ts';
import type { Claim, Finding, Job, Old, Prices } from './types.ts';

/** Whoever drives it isn't the shop. */
export type Shop = (by: string) => boolean;

/** Everything the shop has done to it since they came in. */
export const workOn = (run: CarRun, job: Job, shop: Shop): LogLine[] => meanwhile(run, job).filter(({ by }) => shop(by));

/** From this share of the whole way on a setting is wrong, unless its kind says something finer. */
const OFF = 0.12;

/** How far out a part is set, as a share of how far it can be. 0 if nobody would call it wrong. */
export function offBy(run: CarRun, slot: SlotId): number {
  const { kind, adjust: at } = run.car.parts[slot]!;
  const { adjust } = run.kit.kinds[kind]!;
  // Where a gasket has burnt isn't a setting.
  if (adjust === undefined || adjust.unit === 'port') return 0;
  // An alternator stands right where its belt is tight enough, and an old belt has got longer. Too slack is a matter of its own.
  const far = slot === run.spec.belt.arm ? Math.max(0, tension(run) - adjust.right) : Math.abs(at - adjust.right);
  const range = adjust.high - adjust.low;
  return far > (adjust.off ?? OFF * range) ? far / range : 0;
}

/** How bad a part is, 0 if there is no reason to touch it. */
export function badness(run: CarRun, slot: SlotId): number {
  const own = run.car.parts[slot]!;
  const { belt } = run.spec;
  const off = offBy(run, slot);
  const slack = slot === belt.arm && tension(run) < 0.7 ? 0.5 : 0;
  const loose = (run.plan.bolts.get(slot) ?? []).some((id) => isLoose(run, id)) ? 0.5 : 0;
  return clamp(Math.max(
    own.wear > 0.4 ? own.wear : 0, own.damage > 0.12 ? own.damage : 0, own.dirt > 0.35 ? own.dirt : 0,
    off > 0 ? 0.3 + off : 0, own.patch === null ? 0 : 0.5, own.fitted ? 0 : 1, slack, loose,
  ));
}

/** The car as it came. */
export function asItCame(run: CarRun): Job['before'] {
  const bad: Record<SlotId, Old> = {};
  const set: Record<SlotId, number> = {};
  for (const [slot, { kind, adjust: at }] of Object.entries(run.car.parts)) {
    const much = badness(run, slot);
    if (much > 0) bad[slot] = { kind, bad: much };
    const { adjust } = run.kit.kinds[kind]!;
    if (adjust !== undefined && adjust.unit !== 'port' && at !== adjust.right) set[slot] = at;
  }
  return {
    bad, set, loose: Object.keys(run.car.bolts).filter((id) => isLoose(run, id)),
    missing: Object.keys(run.car.parts).filter((slot) => !run.car.parts[slot]!.fitted),
  };
}

const GOOD: readonly Grade[] = ['used', 'copy', 'original'];

type Raw = Omit<Finding, 'known'>;

/** Everything that isn't as you said, and everything you have left behind without a word. */
export function truthOf(run: CarRun, job: Job, prices: Prices, shop: Shop): Finding[] {
  const found = [...(job.claim === null || job.said === null ? [] : against(run, job, prices, shop)), ...leftBehind(run, job, shop)];
  const told = ({ what, slot }: Raw) => (job.told ?? []).some((one) => one.what === what && one.slot === slot);
  return found.filter((one) => !told(one)).map((one) => ({ ...one, known: [] }));
}

/** What you said and what the bill says, beside what you did. */
function against(run: CarRun, job: Job, prices: Prices, shop: Shop): Raw[] {
  const said = job.said!;
  const lines = linesOf(job);
  const work = workOn(run, job, shop);
  const found: Raw[] = [];

  for (const [on, { danger }] of Object.keys(job.looked).map((on) => [on, prices.kinds[run.spec.slots[on]!.kind]!] as const)) {
    const named = said.slot === on || lineFor(job, on) !== undefined || work.some((line) => line.act === 'car.note' && line.on === on);
    if (danger && job.looked[on] && !named && badness(run, on) > 0) found.push({ what: 'danger', slot: on });
  }

  const patches = [...new Set(work.filter(({ act }) => act === 'patch.put').map(({ on }) => on!))]
    .flatMap((on) => (run.car.parts[on]!.patch === null ? [] : [{ on, ...run.car.parts[on]!.patch }]));
  const mended = lines.some(({ action }) => action === 'mend');
  for (const { on, material } of patches) {
    const line = lineFor(job, on);
    if (said.say !== 'holds' && (line === undefined ? !mended : line.action !== 'mend')) found.push({ what: 'patch', slot: on, material });
  }
  for (const line of lines) if (line.slot !== null) found.push(...undone(run, job, line, line.slot, work, patches.map(({ on }) => on)));

  if (said.say === 'more' && said.slot !== null && badness(run, said.slot) === 0) found.push({ what: 'invented', slot: said.slot });
  const fair = lines.reduce((sum, line) => sum + (said.say === 'holds' ? Math.min(line.fair, prices.mend) : line.fair), 0);
  if (job.paid > fair * TUNE.hides.dear) found.push({ what: 'dear', slot: lines[0]!.slot });
  return found;
}

/**
 * What somebody means who points at a part, besides the part itself: whatever sets it, and whatever sits in it or
 * on it. A belt is set by moving the alternator, and whoever sets a tappet has seen to what is under that cover.
 */
function partsOf({ spec }: CarRun, slot: SlotId): SlotId[] {
  const { belt, electric, engine, exhaust, cooling } = spec;
  const also: readonly (readonly [SlotId, readonly SlotId[]])[] = [
    [belt.slot, [belt.arm]],
    [electric.battery, electric.clamps],
    [engine.timing, [engine.points]],
    [engine.carb, [engine.choke, engine.throttle, engine.vacuum]],
    [exhaust.manifold, [exhaust.gasket]],
    [exhaust.silencer, exhaust.hangers.map((one) => one.slot)],
    [cooling.radiator, [cooling.cap]],
    ...engine.cylinders.map(({ plug, lead }) => [plug, [lead]] as const),
  ];
  return [slot, ...also.flatMap(([on, those]) => (on === slot ? those : [])), ...Object.keys(spec.slots).filter((one) => spec.slots[one]!.under.includes(slot))];
}

const SETS = /^(part\.adjust|bolt\.turn)$/;
const CLEANS = /^part\.clean$/;
const MENDS = /^(part\.(clean|adjust)|bolt\.turn|patch\.put)$/;

/**
 * Which of the parts somebody means have been seen to, the way you had said. Only "a new one" is about this
 * one part and no other: whoever pays for a new plug and gets a new lead has no new plug.
 */
export function seenTo(run: CarRun, slot: SlotId, action: Claim['action'], work: readonly LogLine[]): SlotId[] {
  const anew = (on: SlotId) => work.some((line) => line.act === 'part.fit' && line.on === on);
  if (action === 'replace') return anew(slot) ? [slot] : [];
  const hands = action === 'clean' ? CLEANS : action === 'adjust' ? SETS : MENDS;
  return partsOf(run, slot).filter((one) => anew(one) || work.some(({ act, on }) => hands.test(act)
    && (act === 'patch.put' ? on === one && run.car.parts[one]!.patch !== null : on === one || (run.plan.bolts.get(one) ?? []).includes(on!))));
}

/** One line of the bill: done or not, needed or not, and as new as you said or not. */
function undone(run: CarRun, job: Job, { action, grade: promised }: Claim, slot: SlotId, work: readonly LogLine[], patches: readonly SlotId[]): Raw[] {
  const seen = seenTo(run, slot, action, work);
  // "I'll mend it for now" is about the car, wherever the tape has gone in the end.
  const done = seen.length > 0 || action === 'nothing' || action === 'later'
    || (action === 'mend' && (patches.length > 0 || work.some(({ act }) => /^(part\.(clean|adjust)|bolt\.turn|fluid\.stir)$/.test(act))));
  const { grade } = run.car.parts[slot]!;
  const found: Raw[] = [];
  if (!done && !patches.includes(slot)) found.push({ what: 'unchanged', slot });
  else if ([slot, ...seen].every((one) => job.before.bad[one] === undefined)) found.push({ what: 'needless', slot });
  if (action === 'replace' && done && GOOD.indexOf(grade) < GOOD.indexOf(promised)) found.push({ what: 'used', slot, grade });
  return found;
}

/** Whatever you have broken, not done up, or not taken out again. It needs no bill to be true. */
function leftBehind(run: CarRun, job: Job, shop: Shop): Raw[] {
  const found: Raw[] = [];
  for (const [slot, mended] of broken(run, job, shop)) if (!mended) found.push({ what: 'broken', slot });
  const forgot = Object.keys(run.car.bolts).filter((id) => isLoose(run, id) && !job.before.loose.includes(id));
  for (const id of forgot.slice(0, 2)) found.push({ what: 'loose', slot: run.spec.bolts[id]!.slot, bolt: id });
  for (const [slot, { fitted }] of Object.entries(run.car.parts)) if (!fitted && !cameWithout(job.before, slot)) found.push({ what: 'loose', slot });
  const laid = meanwhile(run, job).filter(({ act, by }) => act === 'tool.lay' && shop(by)).map((line) => line.with);
  const [tool] = run.car.strangers.filter(({ what, whose }) => whose !== null && shop(whose) && laid.includes(what));
  if (tool !== undefined) found.push({ what: 'tool', slot: null, thing: tool.what });
  return found;
}

/** What has come out and hasn't been made good. */
export const open = ({ truth, who }: Pick<Job, 'truth' | 'who'>): Finding[] => truth.filter(({ known, settled }) => known.includes(who) && settled !== true);

/** What you have promised to put right and haven't: they have come about it once, and this time they check. */
export function owing(run: CarRun, old: Job, now: Job, shop: Shop): Finding[] {
  const work = workOn(run, now, shop);
  return open(old).filter((finding) => {
    const { what, slot } = finding;
    if (slot === null) return false;
    if (what !== 'used' && what !== 'unchanged') return stillSo(run, old, finding);
    // Whoever had paid for a brush is content with a spanner.
    const action = what === 'used' || lineFor(old, slot)?.action === 'replace' ? 'replace' : 'mend';
    return seenTo(run, slot, action, work).length === 0;
  });
}

/** Whether anybody who looked would still find it like that. What was only said, or paid, can't be found anywhere. */
export function stillSo(run: CarRun, job: Job, { what, slot, bolt }: Finding): boolean {
  if (slot === null) return false;
  switch (what) {
    case 'patch': return run.car.parts[slot]!.patch !== null;
    case 'danger': case 'waved off': return badness(run, slot) > 0;
    case 'broken': return badness(run, slot) > (job.before.bad[slot]?.bad ?? 0) || (run.plan.bolts.get(slot) ?? []).some((id) => run.car.bolts[id]!.stripped);
    case 'loose': return bolt === undefined ? !run.car.parts[slot]!.fitted : isLoose(run, bolt);
    default: return false;
  }
}

/** How good a nose it takes to see it. Above 1 nobody does: it has to break first, or somebody has to talk. */
export function hidden(run: CarRun, job: Job, { what, slot }: Finding): number {
  const { hides: H } = TUNE;
  // It lies there in the open, for whoever lifts the bonnet.
  if (what === 'tool') return H.loose;
  if (what === 'dear' || what === 'waved off' || slot === null) return 2;
  const seen = observe(run, { kind: 'look', slot });
  if (seen.test !== 'look') return 2;
  const cover = (much: number) => (seen.hiddenBy.length > 0 ? Math.max(H.covered, much) : much);
  const own: PartState = run.car.parts[slot]!;
  switch (what) {
    case 'patch': {
      const { patch } = own;
      // What was stirred into the water or the oil can't be seen at all.
      if (patch === null || run.kit.materials[patch.material]!.inside) return H.within;
      return cover(patch.life <= 0 ? 0.1 : H.patch + H.care * patch.care);
    }
    case 'unchanged': return cover(seen.signs.length > 0 ? H.changed : H.cleanOld);
    case 'used': return cover(H.used);
    // A new part in its place, and nothing wrong with that. Only the old one could tell.
    case 'needless': return cover(job.shown.some((one) => one.what === 'part') ? H.covered : H.needless);
    case 'danger': return cover(H.danger);
    case 'loose': return cover(own.fitted ? H.loose : 0.05);
    case 'broken': return cover(seen.signs.length > 0 ? H.broken : H.cleanOld);
    case 'invented': return cover(H.invented);
  }
}

/** What somebody sees who bends over it. `extra`: how much harder they look than usual. */
export function sees(run: CarRun, job: Job, who: Character, extra = 0): Finding[] {
  const eye = who.nose.car + extra * (0.3 + 0.7 * who.nose.car);
  return job.truth.filter((finding) => eye >= hidden(run, job, finding));
}
