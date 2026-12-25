/**
 * Nobody is ever stuck. When a part has been promised and there isn't enough in the tin for a new one,
 * there is another way, and every one of them has a face. Which ones there are stands in the state, so
 * that somebody can mention it: over the knitting, or across a backgammon board.
 */
import type { Job } from '../job/types.ts';
import { creditOf, newFor } from './nurten.ts';
import { isOpen } from './legs.ts';
import { tradeOf } from './things.ts';
import type { Here } from './inside.ts';
import type { Stuck, WayOn } from './types.ts';

/** The part of a job that has been promised new, isn't on the shelf, and isn't in the car either. */
function wanted(game: Here, job: Job): Pick<Stuck, 'slot' | 'kind'> | null {
  const { cars } = game.state;
  const { things } = tradeOf(game);
  for (const line of [job.claim, ...(job.also ?? [])]) {
    if (line?.action !== 'replace' || line.slot === null) continue;
    const { slot } = line;
    const kind = cars[job.car]!.parts[slot]!.kind;
    const done = things.some((one) => one.at === 'car' && one.car!.id === job.car && one.car!.slot === slot && one.car!.day >= job.opened.day);
    if (!done && !things.some((one) => one.at === 'shelf' && one.kind === kind)) return { slot, kind };
  }
  return null;
}

export function waysFor(game: Here, job: Job, { slot, kind }: Pick<Stuck, 'slot' | 'kind'>): WayOn[] {
  const { state: { money, cars }, content } = game;
  const trade = tradeOf(game);
  const { stock, table } = content.trade;
  const [original, copy] = [newFor(content, kind, 'original'), newFor(content, kind, 'copy')];
  const ways: WayOn[] = [];
  if (isOpen(game, 'nurten') && creditOf(game) >= copy) ways.push({ how: 'book', who: 'nurten', costs: creditOf(game) >= original ? original : copy });
  const [used] = trade.things.filter((one) => one.at === 'riza' && one.kind === kind && one.offer!.ask <= money).sort((a, b) => a.offer!.ask - b.offer!.ask);
  if (used !== undefined) ways.push({ how: 'used', who: 'riza', costs: used.offer!.ask, thing: used.no });
  // Whether it can be saved only his thumb knows.
  const about = stock.mends[kind];
  if (about !== undefined && about.price <= money && cars[job.car]!.parts[slot]!.away !== true) ways.push({ how: 'mend', who: 'vahit', costs: about.price });
  if (!job.owed && job.ahead === undefined && (job.price ?? 0) > 0) ways.push({ how: 'ahead', who: job.who, costs: 0 });
  if (trade.things.some(({ at, kind: one }) => at === 'box' && table.kinds[one] !== undefined)) ways.push({ how: 'sell', who: 'riza', costs: 0 });
  const { places } = content.cars[cars[job.car]!.model]!.slots[slot]!;
  if (places.length > 0 && Object.values(trade.materials).some((left) => left > 0)) ways.push({ how: 'patch', who: 'sabri', costs: 0 });
  return ways;
}

/** Looks whether there is a part you have promised and can't pay for. */
export function look(game: Here): void {
  const trade = tradeOf(game);
  const { state: { jobs, money }, content } = game;
  let stuck: Stuck | null = null;
  for (const job of jobs) {
    if (job.stage !== 'work') continue;
    const part = wanted(game, job);
    if (part === null) continue;
    const needs = newFor(content, part.kind, 'copy');
    if (money < needs) {
      stuck = { job: job.id, ...part, needs, ways: waysFor(game, job, part) };
      break;
    }
  }
  const was = trade.stuck;
  trade.stuck = stuck;
  if (stuck !== null && (was?.job !== stuck.job || was.slot !== stuck.slot)) game.emit({ type: 'trade.stuck', ...stuck });
}
