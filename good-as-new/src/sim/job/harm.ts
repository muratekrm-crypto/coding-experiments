/**
 * What your hands have done to a car besides mending it. It is all in the car: in its log, which knows
 * every hand and every mishap, and in what has become of its parts since it came.
 */
import type { CarRun } from '../car/run.ts';
import { refresh, slotSpec } from '../car/run.ts';
import type { BoltId, LogLine, SlotId } from '../car/types.ts';
import type { Shop } from './truth.ts';
import { DOOR } from './tune.ts';
import type { Job, Moment } from './types.ts';

const { broken: B } = DOOR;

/** What a machine does to itself when somebody goes too far. */
const MISHAPS = ['gasket.blown', 'hose.burst', 'belt.thrown', 'thing.struck'];
export const isLoose = (run: CarRun, id: BoltId): boolean => run.car.bolts[id]!.missing || run.car.bolts[id]!.turn < 0.5;

const before = (a: Moment, b: Moment): boolean => a.day < b.day || (a.day === b.day && a.minute < b.minute);

/** When they drove off, if they have. */
export const leftAt = ({ gone, said }: Pick<Job, 'gone' | 'said'>): Moment | null => gone ?? said;

/** Everything the log says about the time a car was with you. */
export function meanwhile(run: CarRun, job: Pick<Job, 'opened' | 'gone' | 'said'>): LogLine[] {
  const until = leftAt(job);
  return run.car.log.filter((line) => !before(line, job.opened) && (until === null || !before(until, line)));
}

/** Whether you have done anything to it besides looking. */
export const worked = (run: CarRun, job: Job, shop: Shop): boolean =>
  meanwhile(run, job).some(({ by, act }) => shop(by) && /^(part|bolt|patch|fluid)\./.test(act));

/** How far gone a part is by itself, whatever holds it, and whatever is wrapped round it. */
function gone(run: CarRun, slot: SlotId, fitted: boolean): number {
  const { kind, wear: worn, damage, dirt, adjust: at } = run.car.parts[slot]!;
  // One that has been in another car was worn before you had it in your hands.
  const wear = fitted ? 0 : worn;
  const { adjust } = run.kit.kinds[kind]!;
  // Where the alternator has to stand is up to the belt.
  const off = adjust === undefined || adjust.unit === 'port' || slot === run.spec.belt.arm ? 0 : Math.abs(at - adjust.right) / (adjust.high - adjust.low);
  return Math.max(wear > B.wear ? wear : 0, damage > B.damage ? damage : 0, dirt > B.dirt ? dirt : 0, off > B.off ? off : 0);
}

/** Parts you or your tests have broken, and whether each has been put right since. */
export function broken(run: CarRun, job: Job, shop: Shop): Map<SlotId, boolean> {
  const found = new Map<SlotId, boolean>();
  const lines = meanwhile(run, job);
  const slots = new Set(lines.filter(({ by, act }) => by === 'car' && MISHAPS.includes(act)).map(({ on }) => on!));
  for (const { by, act, on } of lines) if (act === 'bolt.stripped' && shop(by)) slots.add(run.spec.bolts[on!]!.slot);
  const worse = (slot: SlotId): boolean => {
    const was = job.before.bad[slot]?.bad ?? 0;
    const now = gone(run, slot, lines.some(({ by, act, on }) => act === 'part.fit' && on === slot && shop(by)));
    return now > 0 && now > was + (was > 0 ? B.more : 0);
  };
  const stripped = (slot: SlotId): boolean => (run.plan.bolts.get(slot) ?? []).some((id) => run.car.bolts[id]!.stripped);
  for (const slot of slots) found.set(slot, !worse(slot) && !stripped(slot));
  // Once it is out there the road has a hand in it as well, and then only the log can tell.
  if (job.stage !== 'done') for (const slot of Object.keys(run.car.parts)) if (!found.has(slot) && worse(slot)) found.set(slot, false);
  return found;
}

/** Whether it wasn't in the car when it came. An old save only knows how bad it was. */
export const cameWithout = ({ missing, bad }: Job['before'], slot: SlotId): boolean => missing?.includes(slot) ?? bad[slot]?.bad === 1;

export interface Pieces {
  missing: SlotId[];
  loose: BoltId[];
}

/**
 * What lies on your cloth and belongs into this car. Anybody can see that. What is only finger tight
 * nobody can, and what has fallen into the road on a test drive isn't on your cloth.
 */
export function pieces({ car }: CarRun, { before }: Job): Pieces {
  return {
    missing: Object.entries(car.parts).filter(([slot, { fitted }]) => !fitted && !cameWithout(before, slot)).map(([slot]) => slot),
    loose: Object.entries(car.bolts).filter(([id, { turn, missing }]) => !missing && turn < DOOR.out && !before.loose.includes(id)).map(([id]) => id),
  };
}

/** Everything of yours that somebody might wonder about: what is broken, what is loose or missing, where water or oil has got out. */
export function suspects(run: CarRun, job: Job, shop: Shop): SlotId[] {
  const lines = meanwhile(run, job);
  const hurt = [...broken(run, job, shop)].filter(([, mended]) => !mended).map(([slot]) => slot);
  const drained = new Set(lines.filter(({ act }) => act === 'fluid.drain').map(({ on }) => on));
  const fluids = Object.entries(run.spec.fluids).filter(([fluid]) => drained.has(fluid)
    || run.car.fluids[fluid as 'oil'].level < 0.5).map(([, { filler }]) => filler);
  const touched = lines.filter(({ by, on, act }) => shop(by) && on !== undefined && /^(part|bolt|patch)\./.test(act))
    .map(({ on }) => run.spec.bolts[on!]?.slot ?? on!);
  const off = Object.entries(run.car.bolts).filter(([id]) => isLoose(run, id) && !job.before.loose.includes(id)).map(([id]) => run.spec.bolts[id]!.slot);
  return [...new Set([...hurt, ...pieces(run, job).missing, ...off, ...fluids, ...touched.reverse()])];
}

/** The same car, if you had left this one part as it should be. */
export function without(copy: CarRun, slot: SlotId): CarRun {
  const own = copy.car.parts[slot]!;
  const { adjust } = copy.kit.kinds[own.kind]!;
  Object.assign(own, { wear: 0, damage: 0, dirt: 0, fitted: true, patch: null, ...(adjust === undefined ? {} : { adjust: adjust.unit === 'port' ? 0 : adjust.right }) });
  for (const id of slotSpec(copy, slot).frees ?? []) Object.assign(copy.car.bolts[id]!, { turn: 1, stripped: false, missing: false });
  for (const id of copy.plan.bolts.get(slot) ?? []) Object.assign(copy.car.bolts[id]!, { turn: 1, stripped: false, missing: false });
  // Whatever has run out would have stayed in.
  for (const [fluid, { filler }] of Object.entries(copy.spec.fluids)) {
    const own = copy.car.fluids[fluid as 'oil'];
    if (filler === slot || own.level < 0.5) own.level = 1;
  }
  refresh(copy);
  return copy;
}
