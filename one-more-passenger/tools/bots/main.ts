import { fork } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { moodTable } from './moods.ts';
import { nightTable } from './night.ts';
import { payTable } from './pay.ts';
import { BOTS } from './roster.ts';
import { evening, runs as playThrough, type Run } from './run.ts';
import { asText, summarise } from './summary.ts';

// Bundled and started by report.mjs. The same file plays the games in other processes: one job a message.

interface Job {
  bot: string;
  seed: number;
  act: number;
  from: number;
  most: number;
}

const HELP = `node tools/bots/report.mjs [--act 4] [--from 4] [--seeds 6 (3 from Act III on)] [--bots average,expert] [--hours 3] [--json shots/bots.json] [--strict]
  --act      play from the start to the end of this act, and show each act on the way (default: all there are)
  --from     begin with this act instead, from saves of three evenings that got there: much quicker
  --plain    without the tricks of Act III
  --strict   exit code 1 if anything is outside the targets
  --moods all | rain,photo    instead: what a stop with a mood pays in this act (1 or 2), minded and ignored, against a plain one
  --nights 12                 instead: so many nights of the Night Shift for each player
  --pay all | campus,airport  instead: what each district pays, hammered, shoved on the breath, and by its rule`;

function work(): void {
  process.on('message', ({ bot, seed, act, from, most }: Job) => process.send!(playThrough(bot, seed, act, most, evening(from, seed))));
}

function playAll(jobs: Job[]): Promise<Run[]> {
  const runs: Run[] = [];
  const todo = [...jobs].reverse();
  const worker = (): Promise<void> =>
    new Promise((done, failed) => {
      const child = fork(fileURLToPath(import.meta.url), ['--work', ...(process.argv.includes('--plain') ? ['--plain'] : [])], { execArgv: ['--enable-source-maps'] });
      const next = (): void => {
        const job = todo.pop();
        if (job) child.send(job);
        else child.disconnect();
      };
      child.on('message', (r: Run[]) => (runs.push(...r), next()));
      child.on('exit', (code) => (code === 0 ? done() : failed(new Error(`A player gave up with code ${code}`))));
      next();
    });
  return Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, worker)).then(() => runs);
}

/** There are three evenings to begin with, and a game of the later acts takes long. */
const seedsOf = (asked: string | undefined, from: number): number => Number(asked ?? (from > 2 ? 3 : 6));

async function main(): Promise<void> {
  const { values: v } = parseArgs({
    options: {
      act: { type: 'string', default: '4' }, from: { type: 'string', default: '1' }, seeds: { type: 'string' }, bots: { type: 'string' }, hours: { type: 'string', default: '3' },
      json: { type: 'string', default: 'shots/bots.json' }, strict: { type: 'boolean' }, plain: { type: 'boolean' }, moods: { type: 'string' }, nights: { type: 'string' }, pay: { type: 'string' }, help: { type: 'boolean' },
    },
  });
  if (v.help) return console.log(HELP);
  if (v.moods) return console.log(moodTable(seedsOf(v.seeds, 1) * 10, Number(v.act), v.moods === 'all' ? undefined : v.moods.split(',')));
  if (v.pay) return console.log(payTable(seedsOf(v.seeds, 1), undefined, v.pay === 'all' ? undefined : v.pay.split(',')));
  if (v.nights) return console.log(nightTable(v.bots?.split(',') ?? ['careless', 'average', 'expert', 'stubborn', 'masher', 'gentle'], Number(v.nights)));
  const [act, from, seeds, most] = [Number(v.act), Number(v.from), seedsOf(v.seeds, Number(v.from)), Number(v.hours) * 3600];
  const bots = v.bots?.split(',') ?? Object.keys(BOTS);
  const wrong = bots.filter((b) => !(b in BOTS));
  if (wrong.length > 0 || !(act >= 1 && from >= 1 && from <= act) || !(seeds >= 1) || !(most > 0)) throw new Error(`${HELP}\n  bots: ${Object.keys(BOTS).join(', ')}`);
  const began = performance.now();
  const runs = await playAll(bots.flatMap((bot) => Array.from({ length: seeds }, (_, i) => ({ bot, seed: i + 1, act, from, most }))));
  const acts = Array.from({ length: act }, (_, i) => i + 1).map((n) => ({
    act: n, list: bots.map((bot) => ({ bot, its: runs.filter((r) => r.bot === bot && r.act === n).sort((a, b) => a.seed - b.seed) })).filter(({ its }) => its.length > 0).map(({ bot, its }) => summarise(bot, its, n)),
  }));
  const out = resolve(v.json);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify({ act, seeds, summaries: acts, runs }, null, 1));
  console.log(`${seeds} games each, medians. ${((performance.now() - began) / 1000).toFixed(0)} s. All numbers: ${v.json}`);
  for (const { act: n, list } of acts) if (list.length > 0) console.log(`\n===== Act ${n} =====\n\n${asText(list)}`);
  if (v.strict && acts.some(({ list }) => list.some((s) => s.warnings.length > 0))) process.exitCode = 1;
}

if (process.argv.includes('--work')) work();
else {
  main().catch((e: Error) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
