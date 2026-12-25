/** What becomes of things while somebody works on a car, and when it leaves. */
import type { CarEvent } from '../car/module.ts';
import type { CarId } from '../car/types.ts';
import type { JobEvent } from '../job/inside.ts';
import { add, gone, inCar, ownOf, tradeOf } from './things.ts';
import type { Here } from './inside.ts';
import type { Thing } from './types.ts';

type Fitted = Extract<CarEvent, { type: 'part.fitted' }>;
type Taken = Extract<CarEvent, { type: 'part.taken' }>;

/** Something has come out of a car and lies beside it. It may well be one you have had in your hands before. */
function comesOut(game: Here, { car, slot, old }: Fitted | Taken): void {
  const { day } = game.state.clock;
  const known = inCar(tradeOf(game), car, slot);
  if (known === undefined) {
    add(game, { kind: old.kind, grade: old.grade, at: 'cloth', own: ownOf(old), car: { id: car, slot, day }, from: game.state.cars[car]!.owner });
    return;
  }
  Object.assign(known, { at: 'cloth', own: ownOf(old), car: { id: car, slot, day } });
}

export function hearFitted(game: Here, event: Fitted): void {
  const trade = tradeOf(game);
  const { car, slot, old, thing: no } = event;
  // On the other side of the street, or on a Sunday. Yours goes into a bin nobody looks into.
  const elsewhere = game.state.clock.aside === true;
  const known = inCar(trade, car, slot);
  if (elsewhere) {
    if (known !== undefined) gone(game, known, 'scrap');
  } else if (old.away !== true) comesOut(game, event);
  if (no === undefined) return;
  const thing = trade.things.find((one) => one.no === no)!;
  Object.assign(thing, { at: 'car', own: null, car: { id: car, slot, day: game.state.clock.day } });
}

export function hearTaken(game: Here, event: Taken): void {
  if (game.state.clock.aside === true) return;
  comesOut(game, event);
}

export function hearSwapped(game: Here, { car, slot, with: other }: Extract<CarEvent, { type: 'part.swapped' }>): void {
  const trade = tradeOf(game);
  const [one, two] = [inCar(trade, car, slot), inCar(trade, car, other)];
  if (one !== undefined) one.car!.slot = other;
  if (two !== undefined) two.car!.slot = slot;
}

/** Something has been used up, and what ties it down with it. */
export function hearUsed(game: Here, event: Extract<CarEvent, { type: 'patch.put' | 'fluid.stirred' }>): void {
  if (game.state.clock.aside === true) return;
  const { materials } = tradeOf(game);
  const tie = event.type === 'patch.put' ? game.state.cars[event.car]!.parts[event.slot]!.patch?.tie?.material : undefined;
  for (const one of [event.material, ...(tie === undefined ? [] : [tie])]) materials[one] = Math.max(0, (materials[one] ?? 0) - 1);
}

/** The car has gone home, and what came out of it goes into the box. */
export function clearCloth(game: Here, car?: CarId): void {
  const { jobs } = game.state;
  const open = (id: CarId): boolean => jobs.some((job) => job.car === id && job.stage !== 'done');
  for (const thing of tradeOf(game).things) {
    if (thing.at === 'cloth' && (car === undefined ? !open(thing.car!.id) : thing.car!.id === car)) thing.at = 'box';
  }
}

/** Whoever has asked for the old one takes it home. */
export function hearOldPart(game: Here, { job: id, who, part, give }: Extract<JobEvent, { type: 'job.old_part' }>): void {
  const { things } = tradeOf(game);
  const job = game.state.jobs.find((one) => one.id === id)!;
  const real = (one: Thing): boolean => one.at === 'cloth' && one.car!.id === job.car && one.car!.slot === job.old!.slot;
  const thing = give === 'cloth' ? things.find(real)
    : give === 'box' ? things.find(({ at, kind }) => at === 'box' && kind === part) ?? things.find(({ at }) => at === 'box') : undefined;
  if (thing !== undefined) gone(game, thing, who);
}

/** A car that is never coming back takes its parts with it. */
export function hearLeft(game: Here, car: CarId): void {
  for (const thing of [...tradeOf(game).things]) if (thing.at === 'car' && thing.car!.id === car) gone(game, thing, 'away');
}
