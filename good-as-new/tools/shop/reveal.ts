/**
 * What really was: `node tools/shop/reveal.ts <file>`. For whoever lets others play, never for who plays.
 * For each car: what was wrong with it, what was done and tested, what it cost and how it ended, and
 * which ways of testing part the fault from the ones that look like it.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { apart, CAUSES, gather, SPLITS, TRIALS } from '../sim/fair.ts';
import type { Evidence } from '../sim/fair.ts';
import type { CauseId, Test, Visit } from '../../src/sim/index.ts';
import { Shop } from './shop.ts';
import { list, many } from './vary.ts';

const NAMES = new Map(TRIALS.flatMap(({ name, tests }) => tests.map((test) => [key(test), name] as const)));

/** The same thing done at the same place, whatever else there is to say about it. */
function key(test: Test): string {
  const { kind, ...how } = test as Test & Record<string, unknown>;
  const place = how['slot'] ?? how['at'] ?? how['over'] ?? how['what'] ?? how['from'] ?? '';
  return `${kind} ${kind === 'listen' || kind === 'stand' ? '' : String(place)}`.trim();
}

const bad = ({ before }: Visit): string => Object.entries(before.bad).filter(([, one]) => one.bad > 0.3).sort(([, a], [, b]) => b.bad - a.bad)
  .slice(0, 8).map(([slot, one]) => `${slot} ${one.bad.toFixed(2)}`).join(', ');

/** Which look like it, and which tests the design counts on to tell them apart. */
const alike = (cause: CauseId): [CauseId, readonly string[]][] =>
  SPLITS.flatMap(([a, b, tests]) => (a === cause ? [[b, tests]] : b === cause ? [[a, tests]] : []) as [CauseId, readonly string[]][]);

export function reveal(shop: Shop): string {
  const { bench } = shop;
  const { state } = bench.game;
  const evidence = new Map<CauseId, Evidence>();
  const of = (cause: CauseId, trials: ReadonlySet<string>): Evidence => {
    const id = `${cause}/${[...trials].join()}`;
    if (!evidence.has(id)) evidence.set(id, gather(cause, undefined, TRIALS.filter(({ name }) => trials.has(name))));
    return evidence.get(id)!;
  };
  const out: string[] = [`Seed ${bench.book.deal.seed}, day ${state.clock.day}, ${state.money} lira in the tin.`];
  for (const { car, who, cause, day } of bench.book.came) {
    const jobs = state.jobs.filter((job) => job.car === car);
    out.push('', `${bench.person(who)}'s car, day ${day}: ${cause ?? 'nothing wrong with it'}`);
    for (const job of jobs) {
      out.push(
        `  ${job.back === null ? 'First visit' : 'Came back'}, day ${job.opened.day}. Worn or broken when it came: ${bad(job) || 'nothing much'}`,
        `    Said: ${job.claim === null ? 'nothing' : `${job.claim.slot ?? ''} ${job.claim.action}, ${job.claim.price} (fair: ${job.claim.fair})`}. Agreed: ${job.price ?? '-'}. Paid: ${job.paid}. `
          + `Given back with: ${job.said === null ? '-' : `${job.said.say}${job.said.slot === null ? '' : ` ${job.said.slot}`}`}`,
        `    What wasn't as said: ${job.truth.map(({ what, slot }) => `${what}${slot === null ? '' : ` (${slot})`}`).join(', ') || 'nothing'}. How it ended: ${job.stage === 'done' ? job.outcome : `still ${job.stage}`}.`,
      );
    }
    const log = state.cars[car]!.log.filter(({ by, act }) => by === 'you' && !/^car\.(test|wish|controls|note)$/.test(act));
    const done = new Map<string, number>();
    for (const { act, on, with: what } of log) {
      const it = [act, on, what].filter((one) => one !== undefined).join(' ');
      done.set(it, (done.get(it) ?? 0) + 1);
    }
    out.push(`  Done to it: ${[...done.keys()].join(', ') || 'nothing'}`);

    const tried = new Map<string, number>();
    for (const { car: which, test } of bench.book.tried) if (which === car) tried.set(key(test), (tried.get(key(test)) ?? 0) + 1);
    out.push(`  Tested, ${many([...tried.values()].reduce((sum, n) => sum + n, 0), 'time')}: ${[...tried].map(([one, n]) => (n > 1 ? `${one} ×${n}` : one)).join(', ') || 'nothing'}`);
    if (cause === null || !CAUSES.includes(cause)) continue;
    const did = new Set([...tried.keys()].flatMap((one) => NAMES.get(one) ?? []));
    for (const [other, named] of alike(cause)) {
      const trials = new Set([...did, ...named]);
      const parts = [...trials].filter((name) => TRIALS.some((one) => one.name === name))
        .map((name) => ({ name, steps: apart(of(cause, trials), of(other, trials), name).steps })).filter(({ steps }) => steps >= 1).sort((a, b) => b.steps - a.steps);
      const [yes, no] = [parts.filter(({ name }) => did.has(name)), parts.filter(({ name }) => !did.has(name))];
      const say = (some: typeof parts) => list(some.map(({ name }) => name)) || 'nothing';
      out.push(`  Not ${other}? Tested what tells: ${say(yes)}. Would also have told: ${say(no)}.`);
    }
  }
  return out.join('\n');
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file] = process.argv.slice(2);
  if (file === undefined) {
    console.error('node tools/shop/reveal.ts <file of tools/shop/play.ts>');
    process.exit(1);
  }
  console.log(reveal(Shop.load(readFileSync(file, 'utf8'))));
}
