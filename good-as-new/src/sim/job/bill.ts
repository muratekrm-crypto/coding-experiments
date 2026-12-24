/** What is on the bill: what you came to an agreement about first, and whatever came on top of it. */
import type { CarRun } from '../car/run.ts';
import type { SlotId } from '../car/types.ts';
import type { Action, Sentence } from '../people/lines.ts';
import { meanwhile } from './harm.ts';
import type { Claim, Job, Prices } from './types.ts';

/** A customer hears "and while I'm in there" twice. The third time they reach for their key. */
export const MOST = 2;

export const linesOf = ({ claim, also = [] }: Pick<Job, 'claim' | 'also'>): Claim[] => (claim === null ? [] : [claim, ...also]);
export const lineFor = (job: Pick<Job, 'claim' | 'also'>, slot: SlotId | null): Claim | undefined =>
  slot === null ? undefined : linesOf(job).find((one) => one.slot === slot);

/** What they agreed to pay for one line. Where there is only one, that is the price. */
export const agreedFor = (job: Job, line: Claim): number => (linesOf(job).length === 1 ? job.price : line.agreed) ?? 0;

/** One hand is shaken on one sum, and everything on the bill gets its share of it. */
export function share(lines: readonly Claim[], price: number): void {
  const asked = lines.reduce((sum, line) => sum + line.price, 0);
  let left = price;
  for (const [i, line] of lines.entries()) {
    line.agreed = i === lines.length - 1 ? left : Math.round(asked === 0 ? 0 : (price * line.price) / asked);
    left -= line.agreed;
  }
}

/** What the part costs you, by how new it is. */
export const costOf = ({ kinds }: Prices, { part, action }: { part: string | null; action: Action }): Claim['cost'] =>
  (action === 'replace' && part !== null ? { ...kinds[part]!.part } : null);
/** What it costs you to do what you say you will. */
export const outlay = (lines: readonly Claim[]): number => lines.reduce((sum, { cost, grade }) => sum + (cost?.[grade] ?? 0), 0);

/** Whether you have put in what isn't new, and said so while the price was still open. */
const asKnown = (run: CarRun, job: Job, { action, grade, slot }: Claim): boolean => action === 'replace' && grade !== 'original' && slot !== null
  && run.car.parts[slot]!.grade === grade && meanwhile(run, job).some(({ act, on }) => act === 'part.fit' && on === slot);

/**
 * What they pay for a line. Whoever admits that it is only a patch gets paid for a patch: that is what
 * the truth costs. The rest of the bill has nothing to do with it, and of a used one that was called
 * a used one they knew that it isn't forever when they shook on it.
 */
export function paidFor(run: CarRun, job: Job, line: Claim, say: Sentence, { mend }: Prices): number {
  const agreed = agreedFor(job, line);
  if (say === 'free') return 0;
  if (say !== 'holds' || line.action === 'mend') return agreed;
  const patched = (slot: SlotId | null): boolean => slot !== null && run.car.parts[slot]!.patch !== null;
  if (!patched(line.slot) && asKnown(run, job, line)) return agreed;
  const others = linesOf(job).filter((one) => one !== line).some(({ slot }) => patched(slot));
  return patched(line.slot) || !others ? Math.min(agreed, mend) : agreed;
}
