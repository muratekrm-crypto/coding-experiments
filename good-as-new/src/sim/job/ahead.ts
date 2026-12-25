/**
 * "Could you pay for the part first?" Nobody likes to be asked that, and nobody says no: their car lies
 * there in pieces. What they give is taken off the bill, and given back if nothing comes of it.
 */
import { costOf, linesOf } from './bill.ts';
import { jobOf, pay, trustOf } from './inside.ts';
import type { Here } from './inside.ts';
import type { Job } from './types.ts';

export function ahead(game: Here, { job: id }: { job: number }): void {
  const job = jobOf(game, id);
  if (job.stage !== 'work' || job.owed || job.ahead !== undefined) throw new Error('Nobody owes you anything yet');
  const parts = linesOf(job).reduce((sum, { part, action }) => sum + (costOf(game.content.prices, { part, action })?.original ?? 0), 0);
  const amount = Math.min(parts, job.price ?? 0);
  if (amount <= 0) throw new Error('There is no part to pay for');
  job.ahead = amount;
  pay(game, amount, 'ahead');
  game.emit({ type: 'job.ahead', job: id, who: job.who, amount, trusts: trustOf(game, job.who).word >= 0.5 });
}

/** Whatever they pay in the end, they have put some of it down already. If it was too much they get it back, as far as it is there. */
export function square(game: Here, { ahead: had = 0 }: Pick<Job, 'ahead'>, bill: number, what: string): void {
  pay(game, Math.max(-game.state.money, bill - had), what);
}
