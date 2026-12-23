// The balance simulator: the model players (docs/SPEC.md, "Pacing and balance
// bands") play the real simulation core on several seeds, and the bands are
// measured on what they do.
//
//   node tools/balance/run.ts            the matrix: every model player and every policy
//                                        of the matrix on every seed, draws 0, 1 and 2 of
//                                        every player that flips a coin (one worker thread
//                                        a core); writes docs/BALANCE.md and docs/balance/*.csv
//   node tools/balance/run.ts --quick    the reference player on the house seed, its three
//                                        draws side by side, and the best-payback policy
//                                        (for npm run check); writes nothing
//
// Two of three (D237): a band judged on one seed's run is met there when at least
// two of the seed's three runs meet it, and a band read on the seeds pooled is
// pooled at each draw and met when at least two of the three pools meet it.
// Exit code 1 when a gated band is missed on any seed. Every run goes to the
// bell (the whole game, M5), cut off at capMin if it has not rung it; the bands
// that are still reported say why (see docs/BALANCE.md).

import './unplan.ts';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { BEATS } from '../../src/content/beats.ts';
import { CATALOG, CATALOG_INDEX, priceMc, worthOf } from '../../src/content/catalog.ts';
import { PERKS } from '../../src/content/perks.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { MODE_FIRST, MODE_NO_CREW, MODE_SECONDS } from '../../src/sim/modes.ts';
import { machine, record, shown } from '../budgets.ts';
import { assumptions, tuning } from './assumptions.ts';
import {
  CATALOG_LEVELS,
  DRAWS,
  JUDGED_DRAWS,
  RISE_FALL,
  RISE_MAX,
  beatGaps,
  bestGapBand,
  drawnCell,
  finishBand,
  finishOnDraws,
  fmtClock,
  fmtHms,
  judgeOnDraws,
  median,
  metOnDraws,
  milestoneSpacingTable,
  paybackRiseBand,
  paybackRiseTable,
  paybacks,
  playerShareMin,
  pooledOnDraws,
  purchaseGaps,
  removalRisingBand,
  removalRisingTable,
  shareAtSec,
  steadyBands,
  type DrawReading,
  type FinishPair,
} from './bands.ts';
import { MATRIX_POLICIES, MODELS, type PolicyId } from './models.ts';
import { HELP_DRAWS, helpingVerdict } from './helping.ts';
import { COIN_PLAYERS } from './policies.ts';
import { runAll, type Job } from './pool.ts';
import { type RunResult } from './sim-run.ts';

/**
 * How far a run may go, in minutes: every run stops at the bell and is cut off
 * here if it has not rung it (D158). The reference and the expert get 5:30 (the
 * finish band ends at 5:00), the casual player 7:00 (its band ends at 6:30),
 * every policy of the matrix 10:00: twice the latest finish the reference may
 * have, as far as "within twice the reference time" and the crew manager's "at
 * least twice as long" can need.
 */
export function capMin(model: PolicyId): number {
  if (model === 'steady' || model === 'expert') return 330;
  if (model === 'casual') return 420;
  return 600;
}

/** The seeds of the matrix; the house seed is the one every first shift uses. */
export const MATRIX_SEEDS = [HOUSE_SEED, 11, 22, 33, 44];
const MODELS_RUN: PolicyId[] = ['steady', 'expert', 'casual'];

/** The draws of its coin a player plays on each seed (D237): 0, 1 and 2 when its run depends on the coin, else its one run. */
export function drawsOf(model: PolicyId): readonly number[] {
  return COIN_PLAYERS.has(model) ? DRAWS : [0];
}

/** A player that flips no coin plays one run for every draw (D237): it must not have flipped one. */
function checkCoins(runs: readonly RunResult[]): void {
  for (const r of runs) {
    if (!COIN_PLAYERS.has(r.model) && r.flips > 0) {
      throw new Error(`${r.model} flipped its coin ${r.flips} times on seed ${r.seed}: a player whose run depends on its coin plays three draws (policies.ts COIN_PLAYERS)`);
    }
  }
}

/** A reading that missed, in text that is not markdown (the console). */
const missedPlain = (v: string): string => `${v} (missed)`;

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const docs = join(root, 'docs');
const outDir = join(docs, 'balance');

function seedName(seed: number): string {
  return seed === HOUSE_SEED ? 'house' : String(seed);
}

function fmtMin(secs: number | null): string {
  return secs === null ? '-' : fmtClock(secs);
}

function usd(mc: number): string {
  const d = mc / 100_000;
  return d >= 100 ? `$${Math.round(d).toLocaleString('en-US')}` : `$${d.toFixed(2)}`;
}

/**
 * The plaques that ask for one deliberate act which no model player is written to do (D178): the Hair, which only
 * the fully upgraded fork finds, looked for on purpose, and a perk put back on the perk board. Every other plaque
 * must be earned by some player of the matrix by the bell; these two are earned by those acts in the rules tests
 * (tests/rules/achieve.test.ts).
 */
const PLAQUES_BY_CHOICE: ReadonlySet<string> = new Set(['theHair', 'refund']);

/** The plaques (not the Second Helping badges) with their index in the table. */
const PLAQUE_ROWS = ACHIEVEMENTS.map((a, i) => ({ id: a.id, i, badge: a.badge === true })).filter((x) => !x.badge);

/** A run's plaques by the bell: how many, and which are missing. */
function plaquesOf(r: RunResult): { n: number; missing: string[] } {
  const missing = PLAQUE_ROWS.filter((p) => r.plaques[p.i] < 0).map((p) => p.id);
  return { n: PLAQUE_ROWS.length - missing.length, missing };
}

async function quick(): Promise<void> {
  const t0 = performance.now();
  // the reference's three draws (D237) and the best-payback policy's one run, side by side
  const jobs: Job[] = [...DRAWS.map((draw): Job => ({ seed: HOUSE_SEED, model: 'steady', secs: capMin('steady') * 60, draw })), { seed: HOUSE_SEED, model: 'best', secs: capMin('best') * 60 }];
  const done = await runAll(jobs);
  checkCoins(done);
  const refs = done.slice(0, JUDGED_DRAWS);
  const best = done[JUDGED_DRAWS];
  const bands = judgeOnDraws(refs.map((r) => steadyBands(r)));
  let failed = 0;
  for (const b of bands) {
    if (!b.gate) continue;
    if (!b.pass) failed++;
    console.log(`${b.pass ? 'pass' : 'FAIL'}  ${b.text}: ${drawnCell(b, missedPlain)}`);
  }
  // one seed cannot pool: the house seed's own readings of the payback rise and the removal rate's rise are shown, not
  // gated (D216, D228; the matrix gates the five seeds pooled at each draw)
  for (const id of ['payback.rise.seed', 'removal.rising.seed']) {
    const own = bands.find((b) => b.id === id)!;
    console.log(`note  ${own.text}: ${drawnCell(own, missedPlain)} (alone it would ${own.pass ? 'meet' : 'miss'} the band)`);
  }
  // the brief's four-minute ceiling on the gap between purchases is for a policy that buys the best affordable
  // item: the best-payback policy, on the house seed to the bell (D186); it flips no coin, so it plays one run
  const gap = bestGapBand(best);
  if (!gap.pass) failed++;
  console.log(`${gap.pass ? 'pass' : 'FAIL'}  ${gap.text}: ${gap.value}`);
  const pl = refs.map(plaquesOf);
  console.log(`note  plaques by the bell: ${pl.map((x) => x.n).join(' · ')} of ${PLAQUE_ROWS.length} (draws 0, 1 and 2); the matrix gates them`);
  const ending = refs.map((r) => (r.finish === null ? `no bell by ${fmtHms(r.secs)}` : fmtHms(r.finish))).join(', ');
  console.log(
    `balance --quick: reference player, house seed, draws 0, 1 and 2 judged two of three (D237), the bell at ${ending}; with the best-payback policy's run, ${((performance.now() - t0) / 1000).toFixed(1)} s side by side; ${failed ? failed + ' gated band(s) missed' : 'every gated band met'}`,
  );
  process.exit(failed ? 1 : 0);
}

interface Summary {
  [metric: string]: string;
}

function readSummary(file: string): Summary {
  const out: Summary = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, 'utf8').split('\n').slice(1)) {
    const i = line.indexOf(',');
    if (i <= 0) continue;
    // a value with a comma or a quote in it was written quoted (csv below): read it back as it was
    const raw = line.slice(i + 1);
    out[line.slice(0, i)] = raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"') ? raw.slice(1, -1).replace(/""/g, '"') : raw;
  }
  return out;
}

function csv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((c) => (typeof c === 'string' && /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : String(c))).join(',')).join('\n') + '\n';
}

/** Share of all sprinkles removed by the end of sample `i` (0: the start). */
function shareAt(r: RunResult, i: number): number {
  return i <= 0 ? 0 : (TOTAL_SPRINKLES - r.samples[i - 1].remaining) / TOTAL_SPRINKLES;
}

/** The minute at which a run first removed `share` of the donut (between samples, in a straight line), or null. */
function reachMin(r: RunResult, share: number): number | null {
  for (let i = 1; i <= r.samples.length; i++) {
    const b = shareAt(r, i);
    if (b < share) continue;
    const a = shareAt(r, i - 1);
    const t0 = i === 1 ? 0 : r.samples[i - 2].t;
    const t1 = r.samples[i - 1].t;
    return (t0 + ((share - a) / Math.max(1e-12, b - a)) * (t1 - t0)) / 60;
  }
  return null;
}

/** One policy on one seed against the reference player on the same seed and draw. */
interface PolicyRow {
  model: PolicyId;
  seed: number;
  /** The reference's draw it is set against: its own draw, or for a player that flips no coin its one run against each. */
  draw: number;
  s30: number;
  s60: number;
  s120: number;
  /** Its share at 2:00 over the reference's. */
  vsRef: number;
  /** Minutes to the share the reference had at 1:00 and at 2:00 (null: not within the horizon). */
  reach60: number | null;
  reach120: number | null;
  /** What it removed from 1:00 to 2:00 over what the reference removed. */
  after60: number;
  /** When it rang the bell (seconds; null: not within its cap) and how far its run went. */
  finish: number | null;
  secs: number;
  /** Its finish over the reference's on the same seed (null when either did not finish). */
  vsRefFinish: number | null;
}

function policyRow(r: RunResult, ref: RunResult): PolicyRow {
  const s = (r0: RunResult, m: number): number => r0.share[m] ?? 0;
  return {
    model: r.model,
    seed: r.seed,
    draw: ref.draw,
    s30: s(r, 30),
    s60: s(r, 60),
    s120: s(r, 120),
    vsRef: s(r, 120) / Math.max(1e-12, s(ref, 120)),
    reach60: reachMin(r, s(ref, 60)),
    reach120: reachMin(r, s(ref, 120)),
    after60: (s(r, 120) - s(r, 60)) / Math.max(1e-12, s(ref, 120) - s(ref, 60)),
    finish: r.finish,
    secs: r.secs,
    vsRefFinish: r.finish !== null && ref.finish !== null ? r.finish / ref.finish : null,
  };
}

function spread(xs: number[], f: (x: number) => string): string {
  if (xs.length === 0) return '-';
  const sorted = [...xs].sort((a, b) => a - b);
  return `${f(median(xs))} (${f(sorted[0])} to ${f(sorted[sorted.length - 1])})`;
}

async function matrix(): Promise<void> {
  const t0 = performance.now();
  const players: PolicyId[] = [...MODELS_RUN, ...MATRIX_POLICIES];
  const jobs: Job[] = [];
  for (const model of players) for (const seed of MATRIX_SEEDS) for (const draw of drawsOf(model)) jobs.push({ seed, model, secs: capMin(model) * 60, draw });
  // in the order of the jobs, whatever order the workers finished in (the CSV and the report are stable)
  const key = (model: PolicyId, seed: number, draw: number): string => `${model}/${seed}/${draw}`;
  const order = new Map(jobs.map((j, i) => [key(j.model, j.seed, j.draw ?? 0), i]));
  const all = (await runAll(jobs)).sort((a, b) => order.get(key(a.model, a.seed, a.draw))! - order.get(key(b.model, b.seed, b.draw))!);
  checkCoins(all);
  const byKey = new Map(all.map((r) => [key(r.model, r.seed, r.draw), r]));
  /** A player's run on a seed at a draw: a player that flips no coin has one run, which is every draw of its own. */
  const runOf = (model: PolicyId, seed: number, draw: number): RunResult => byKey.get(key(model, seed, COIN_PLAYERS.has(model) ? draw : 0))!;
  /** The reference's runs of one draw, a seed each: the pools of D216 and D228 at that draw. */
  const steadyAt = (draw: number): RunResult[] => MATRIX_SEEDS.map((seed) => runOf('steady', seed, draw));
  /** The matrix at one draw: every player on every seed (a player that flips no coin, its one run). */
  const matrixAt = (draw: number): RunResult[] => players.flatMap((model) => MATRIX_SEEDS.map((seed) => runOf(model, seed, draw)));
  const runs = all.filter((r) => MODELS_RUN.includes(r.model));
  // every player against the reference on the same seed and draw
  const policyRows = players.filter((m) => m !== 'steady').flatMap((model) => MATRIX_SEEDS.flatMap((seed) => DRAWS.map((d) => policyRow(runOf(model, seed, d), runOf('steady', seed, d)))));
  // the reference's bands on each seed, its three draws judged two of three (D237)
  const judged = MATRIX_SEEDS.map((seed) => judgeOnDraws(DRAWS.map((d) => steadyBands(runOf('steady', seed, d)))));
  const ids = judged[0].map((b) => b.id);
  let failed = 0;
  for (const bs of judged) for (const b of bs) if (b.gate && !b.pass) failed++;
  // the payback medians' rise, read on the reference's levels from every seed pooled by half hour (D216), at each draw
  const rise = pooledOnDraws(DRAWS.map(steadyAt), paybackRiseBand);
  if (!rise.pass) failed++;
  // the removal rate's rise, read on the reference's runs of every seed pooled by ten-minute window (D228), at each draw
  const removal = pooledOnDraws(DRAWS.map(steadyAt), removalRisingBand);
  if (!removal.pass) failed++;
  // the matrix's finishing bands by player, on each seed: each draw against the reference's of the same draw
  const finishBands = new Map<PolicyId, { text: string; seeds: { seed: number; runs: DrawReading[]; pass: boolean }[]; pass: boolean }>();
  for (const model of players) {
    if (model === 'steady') continue;
    const seeds = MATRIX_SEEDS.map((seed) => {
      const pairs: FinishPair[] = DRAWS.map((d) => {
        const r = runOf(model, seed, d);
        return { finish: r.finish, secs: r.secs, ref: runOf('steady', seed, d).finish };
      });
      return { seed, ...finishOnDraws(model, pairs) };
    });
    const fb = { text: finishBand(model, []).text, seeds, pass: seeds.every((x) => x.pass) };
    finishBands.set(model, fb);
    if (!fb.pass) failed++;
  }
  // every level bought by the best-payback policy before 95% of the donut (it flips no coin: one run a seed)
  const bestRuns = MATRIX_SEEDS.map((seed) => runOf('best', seed, 0));
  const bestLate: string[] = [];
  for (const r of bestRuns) {
    const by = new Map<string, number>();
    for (const p of r.purchases) {
      const k = `${p.item}#${p.level}`;
      if (!by.has(k)) by.set(k, p.tick / 60);
    }
    const late = CATALOG_LEVELS.filter((k) => !by.has(k) || shareAtSec(r, by.get(k)!) >= 0.95);
    if (late.length) bestLate.push(`${seedName(r.seed)}: ${late.slice(0, 5).join(', ')}${late.length > 5 ? ` and ${late.length - 5} more` : ''}`);
  }
  if (bestLate.length) failed++;
  // the brief's four-minute ceiling on the gap between purchases, for the policy that buys the best affordable item (D186)
  const bestGaps = bestRuns.map((x) => ({ seed: x.seed, band: bestGapBand(x) }));
  const bestGapMissed = bestGaps.filter((x) => !x.band.pass);
  if (bestGapMissed.length) failed++;
  // every built perk taken by at least one player of the matrix: at each draw, met on two of three (D237)
  const perkIds = PERKS.filter((perk) => !perk.planned).map((perk) => perk.id);
  const takersAt = DRAWS.map((d) => {
    const takers = new Map<string, Set<string>>(perkIds.map((id) => [id, new Set<string>()]));
    for (const r of matrixAt(d)) for (const p of r.perks) takers.get(p.id)?.add(MODELS[r.model].label);
    return takers;
  });
  const untakenAt = takersAt.map((t) => perkIds.filter((id) => t.get(id)!.size === 0));
  const perksMet = metOnDraws(untakenAt.map((u) => u.length === 0));
  if (!perksMet) failed++;
  // every plaque earned by at least one run of the matrix by the bell, but the two earned by choice (D178): at each
  // draw, met on two of three (D237)
  const unearnedAt = DRAWS.map((d) => {
    const m = matrixAt(d);
    return PLAQUE_ROWS.filter((p) => !PLAQUES_BY_CHOICE.has(p.id) && !m.some((r) => r.plaques[p.i] >= 0)).map((p) => p.id);
  });
  const plaquesMet = metOnDraws(unearnedAt.map((u) => u.length === 0));
  if (!plaquesMet) failed++;
  const earners = PLAQUE_ROWS.map((p) => {
    const by = all.filter((r) => r.plaques[p.i] >= 0);
    return {
      id: p.id,
      runs: by.length,
      first: by.length ? Math.min(...by.map((r) => r.plaques[p.i])) : null,
      players: new Set(by.map((r) => r.model)).size,
      draws: DRAWS.filter((d) => matrixAt(d).some((r) => r.plaques[p.i] >= 0)),
    };
  });
  // Second Helpings (D183, D200): from the reference's house shift (draw 0), its perks kept and what it saw, on every
  // other matrix seed: the reference's is clearly faster than its first shift on the same donut ("a faster and
  // different run"; helping.ts: each shift played with HELP_DRAWS throws of the coin, every Second Helping draw before
  // every first-shift draw), and No Crew finishes within twice the reference's first shift there (the brief's band for
  // a player who buys no crew), the no-crew policy's draws 0, 1 and 2 each against the first shift of the same draw,
  // two of three (D237)
  const houseShift = runOf('steady', HOUSE_SEED, 0);
  const helpSeeds = MATRIX_SEEDS.filter((x) => x !== HOUSE_SEED);
  const helpJobs: Job[] = [];
  const kept = (mode: number) => ({ mode, perks: houseShift.perksHeld, seen: houseShift.seen });
  for (const seed of helpSeeds) {
    // the first shift's draws 0, 1 and 2 are the matrix's own runs
    for (let draw = JUDGED_DRAWS; draw < HELP_DRAWS; draw++) helpJobs.push({ seed, model: 'steady', secs: capMin('steady') * 60, draw });
    for (let draw = 0; draw < HELP_DRAWS; draw++) helpJobs.push({ seed, model: 'steady', secs: capMin('steady') * 60, from: kept(MODE_SECONDS), draw });
    for (const draw of drawsOf('nocrew')) helpJobs.push({ seed, model: 'nocrew', secs: capMin('nocrew') * 60, from: kept(MODE_NO_CREW), draw });
  }
  const helps = await runAll(helpJobs);
  checkCoins(helps);
  const helpRows = helpSeeds.map((seed) => {
    const firstRuns = [...DRAWS.map((d) => runOf('steady', seed, d)), ...helps.filter((r) => r.seed === seed && r.model === 'steady' && r.mode === MODE_FIRST)].sort((a, b) => a.draw - b.draw);
    const firsts = firstRuns.map((r) => r.finish);
    const agains = helps
      .filter((r) => r.seed === seed && r.model === 'steady' && r.mode === MODE_SECONDS)
      .sort((a, b) => a.draw - b.draw)
      .map((r) => r.finish);
    const solos = DRAWS.map((d) => helps.find((r) => r.seed === seed && r.model === 'nocrew' && r.draw === (COIN_PLAYERS.has('nocrew') ? d : 0))!);
    const v = helpingVerdict(firsts, agains);
    const solo = finishOnDraws(
      'nocrew',
      solos.map((r, d) => ({ finish: r.finish, secs: r.secs, ref: firsts[d] })),
    );
    return { seed, firsts, agains, v, solo, faster: v.faster, soloIn: solo.pass };
  });
  const helpMissed = helpRows.filter((x) => !x.faster || !x.soloIn);
  if (helpMissed.length) failed++;

  mkdirSync(outDir, { recursive: true });
  const summaryFile = join(outDir, 'summary.csv');
  const before = readSummary(summaryFile);
  if (existsSync(join(docs, 'BALANCE.md'))) copyFileSync(join(docs, 'BALANCE.md'), join(outDir, 'BALANCE.previous.md'));

  // ---- CSV
  const runRows: (string | number)[][] = [
    ['model', 'seed', 'draw', 'first_pluck_s', 'first_sale_s', 'first_purchase_s', 'brush_s', 'first_tile_s', 'first_inlet_s', 'zone2_cert_s', 'first_crew_s', 'scraper_s', 'buys_10', 'buys_30', 'share_30', 'share_60', 'share_120', 'share_180', 'share_240', 'last_call_s', 'finish_s', 'run_s', 'player_share_min', 'ms'],
  ];
  const n = (v: number | null): string | number => (v === null ? '' : Number(v.toFixed(2)));
  for (const r of all) {
    const f = r.firsts;
    const b10 = r.purchases.filter((p) => p.tick < 600 * 60).length;
    const b30 = r.purchases.filter((p) => p.tick < 1800 * 60).length;
    const sh = (m: number): string => (r.share[m] ?? (r.finish !== null && r.finish <= m * 60 ? 1 : 0)).toFixed(6);
    runRows.push([r.model, seedName(r.seed), r.draw, n(f.pluck), n(f.sale), n(f.purchase), n(f.brush), n(f.tile), n(f.inlet), n(f.cert2), n(f.crew), n(f.scraper), b10, b30, sh(30), sh(60), sh(120), sh(180), sh(240), n(r.lastCall), n(r.finish), n(r.secs), playerShareMin(r).min.toFixed(4), Math.round(r.ms)]);
  }
  writeFileSync(join(outDir, 'runs.csv'), csv(runRows));
  const buyRows: (string | number)[][] = [['model', 'seed', 'draw', 'minute', 'item', 'level', 'price_usd', 'payback_s', 'saves_s_a_minute', 'why']];
  for (const r of all)
    for (const p of r.purchases)
      buyRows.push([r.model, seedName(r.seed), r.draw, (p.tick / 3600).toFixed(2), p.item, p.level, (p.mc / 100_000).toFixed(2), p.payback === null || !Number.isFinite(p.payback) ? '' : p.payback.toFixed(0), p.saves === null ? '' : p.saves.toFixed(1), p.why]);
  writeFileSync(join(outDir, 'purchases.csv'), csv(buyRows));
  const sampleRows: (string | number)[][] = [['model', 'seed', 'draw', 'minute', 'share', 'removed_player', 'removed_crew', 'removed_nobody', 'earned_usd', 'money_usd', 'tool', 'top_zone', 'colonies', 'inlets']];
  for (const r of all)
    for (const s of r.samples)
      sampleRows.push([r.model, seedName(r.seed), r.draw, s.t / 60, ((TOTAL_SPRINKLES - s.remaining) / TOTAL_SPRINKLES).toFixed(6), s.removedPlayer, s.removedCrew, s.removedNobody, (s.earned / 100_000).toFixed(2), (s.money / 100_000).toFixed(2), s.tool, s.topZone, s.colonies, s.inlets]);
  writeFileSync(join(outDir, 'samples.csv'), csv(sampleRows));
  const mins = (m: number | null): string | number => (m === null ? '' : Number(m.toFixed(1)));
  const polRows: (string | number)[][] = [['model', 'seed', 'reference_draw', 'share_30', 'share_60', 'share_120', 'share_120_vs_reference', 'reach_reference_60_min', 'reach_reference_120_min', 'removed_60_120_vs_reference', 'finish_min', 'finish_vs_reference']];
  for (const x of policyRows) polRows.push([x.model, seedName(x.seed), x.draw, x.s30.toFixed(6), x.s60.toFixed(6), x.s120.toFixed(6), x.vsRef.toFixed(3), mins(x.reach60), mins(x.reach120), x.after60.toFixed(3), mins(x.finish === null ? null : x.finish / 60), x.vsRefFinish === null ? '' : x.vsRefFinish.toFixed(3)]);
  writeFileSync(join(outDir, 'policies.csv'), csv(polRows));

  // ---- summary (what the next report compares against)
  // a band judged on three draws holds the three readings in draw order and how many met it (D237)
  const summary: Summary = {};
  for (let i = 0; i < MATRIX_SEEDS.length; i++) for (const b of judged[i]) summary[`steady ${seedName(MATRIX_SEEDS[i])} ${b.id}`] = drawnCell(b);
  summary['steady pooled payback.rise'] = drawnCell(rise);
  summary['steady pooled removal.rising'] = drawnCell(removal);
  for (const r of runs) {
    if (r.model === 'steady') continue;
    summary[`${r.model} ${seedName(r.seed)} share.0:30`] = `${((r.share[30] ?? 0) * 100).toFixed(3)}%`;
    summary[`${r.model} ${seedName(r.seed)} share.1:00`] = `${((r.share[60] ?? 0) * 100).toFixed(3)}%`;
  }
  for (const model of players) {
    if (model === 'steady') continue;
    for (const seed of MATRIX_SEEDS) {
      const own = drawsOf(model).map((d) => runOf(model, seed, d));
      summary[`${model} ${seedName(seed)} finish`] = own.map((r) => (r.finish === null ? `not by ${fmtHms(r.secs)}` : fmtHms(r.finish))).join(' · ');
      if (MODELS_RUN.includes(model)) continue;
      summary[`${model} ${seedName(seed)} share.2:00 vs reference`] = policyRows
        .filter((x) => x.model === model && x.seed === seed)
        .map((x) => `${x.vsRef.toFixed(2)}x`)
        .join(' · ');
    }
  }
  writeFileSync(summaryFile, csv([['metric', 'value'], ...Object.entries(summary).map(([k, v]) => [k, v])]));

  // ---- report
  const L: string[] = [];
  L.push('# Balance report', '');
  L.push(`Written by \`npm run balance\` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.`, '');
  L.push(`- Horizon: **the whole game**. Every run goes to the bell; one that has not rung it is cut off at ${fmtHms(capMin('steady') * 60)} (the reference and the expert), ${fmtHms(capMin('casual') * 60)} (the casual player) or ${fmtHms(capMin('best') * 60)} (the policies of the matrix), past the latest finish its band allows (D158).`);
  const unplanned = (process.env.HTS_UNPLAN ?? '').split(',').filter(Boolean);
  if (unplanned.length) L.push(`- Played with the rows of ${unplanned.join(', ').toUpperCase()} as built (\`HTS_UNPLAN=${unplanned.join(',')}\`): their rules are done and their cards and screens are still being made, so the shipped tables still mark them planned.`);
  L.push(`- Seeds: ${MATRIX_SEEDS.map(seedName).join(', ')}. Model players: ${MODELS_RUN.join(', ')}. Policies of the matrix: ${MATRIX_POLICIES.join(', ')} (the completionist comes with tickets and finds, M4).`);
  L.push(
    `- Two of three (D237): every player whose run depends on its coin (${players.filter((m) => COIN_PLAYERS.has(m)).join(', ')}) plays draws ${DRAWS.join(', ')} of its coin on every seed, and a band judged on one seed's run is met there when at least two of that seed's three runs meet it; a band read on the seeds pooled is pooled at each draw and met when at least two of the three draws' pools meet it. The players that flip no coin (${players.filter((m) => !COIN_PLAYERS.has(m)).join(', ')}) play one run, which is every draw of theirs; a finishing band sets it against each of the reference's three runs.`,
  );
  L.push(`- Gated bands: ${failed === 0 ? '**all met on every seed**' : `**${failed} missed**`}. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.`);
  L.push(`- CSV: \`docs/balance/runs.csv\` (one row per run), \`purchases.csv\` (with the reason for each), \`samples.csv\` (one row a minute), \`policies.csv\` (the matrix against the reference), \`summary.csv\`. The previous report is kept as \`docs/balance/BALANCE.previous.md\`.`);
  L.push('- What the model players are taken to be able to do, and what was changed while tuning, are the two sections before the last.', '');

  L.push('## Reference player (steady), every seed', '');
  L.push(`Each cell holds the seed's three runs, draws ${DRAWS.join(', ')} in order: a run that missed the band is in bold, and the count is how many of the three met it. A band is met on a seed when two or three of its runs meet it (D237).`, '');
  L.push(`| Band | ${MATRIX_SEEDS.map(seedName).join(' | ')} | Result |`);
  L.push(`|---|${MATRIX_SEEDS.map(() => '---').join('|')}|---|`);
  for (const id of ids) {
    const cells = judged.map((bs) => bs.find((b) => b.id === id)!);
    const b0 = cells[0];
    const missedOn = MATRIX_SEEDS.filter((_, i) => !cells[i].pass).map(seedName);
    const result = missedOn.length === 0 ? 'met' : b0.gate ? `**MISSED** on ${missedOn.join(', ')}` : `not met on ${missedOn.join(', ')} (reported)`;
    L.push(`| ${b0.text}${b0.gate ? '' : ' *(reported)*'} | ${cells.map((c) => drawnCell(c)).join(' | ')} | ${result} |`);
  }
  L.push('');
  L.push('Why some bands are reported but not gated yet:', '');
  L.push('- Payback is gated (D93, D107, D108) for every level whose worth is income (rate and value levels, and the unlocks of tools and crew) bought with a payback in view, as the catalog card shows one (D198). Levels bought on the random fifth with no payback in view, which the card does not estimate either, are counted and shown (D136). Levels whose worth is the player\'s own time (friction, the hookup) are not judged by payback: their card shows the seconds a minute they save, and the band shows how many were bought, how they were chosen and what they saved, for the repricing (D198).');
  L.push('- A new tool about 1.5 times ahead (D212) is gated on the tools\' rates, the power budget\'s own unit: the new tool\'s work rate as it opens against the tool in use with the levels owned then (the fan, a second source, with the Glazier against the Glazier alone), at least 1.35; and in play it is never behind: what the new tool takes a second at work in its first five minutes against the old tool in the five before, at least 1. The player\'s own removal a second of the shift in those minutes (D36\'s reading) is shown, not gated: they also hold the shopping, the map, the reading pause and the first trips, and on the same donut another throw of the reference\'s coin moves it by a fifth either way.');
  L.push("- The removal rate's rise is gated on the five seeds pooled at each draw (D228, D237, below): ten-minute windows that end before the earliest Last Call, a window that falls in bold; each seed's own windows are shown in the table above and not gated.");
  L.push("- The payback medians' rise is gated on the five seeds pooled at each draw (D216, D237, below); each seed's own reading is shown in the table above and not gated.", '');

  // ---- the payback medians' rise: gated on the seeds pooled, each seed's own shown beside it (D216)
  L.push('## Payback by half hour, every seed and the seeds pooled', '');
  L.push(
    `The brief's "a median that rises smoothly from a minute or two at the start to no more than about 40 minutes in the last hour", read on the reference's levels whose payback is judged (D198), by half hour of the shift clock. The matrix gates it on the ${MATRIX_SEEDS.length} seeds pooled (D216): in each half hour that every seed's run covers in full (D108), the median of all their levels together, none more than a fifth below the highest pooled median before it and none over ${fmtClock(RISE_MAX)} (D207). It is pooled at each of the draws ${DRAWS.join(', ')} and met when two or three of the draws' pools meet it (D237). Each seed's own medians are shown and not gated: one seed's half hour holds 9 to 17 levels, and its median moves by about a fifth by chance. A cell is the median payback and, in brackets, the levels it holds; bold is more than a fifth (${(RISE_FALL * 100).toFixed(0)}%) below the highest before it in its column, or over the ceiling. Pooled, draw by draw: ${rise.runs.map((x, d) => `draw ${d} ${x.pass ? 'met' : 'missed'}`).join(', ')}: ${rise.pass ? '**met**' : '**MISSED**'}.`,
    '',
  );
  for (const d of DRAWS) L.push(`Draw ${d}:`, '', ...paybackRiseTable(steadyAt(d)), '');

  // ---- the removal rate's rise: gated on the seeds pooled, each seed's own windows shown beside them (D228)
  L.push('## Removal rate by ten-minute window, every seed and the seeds pooled', '');
  L.push(
    `The brief's "averaged over ten-minute windows, the removal rate keeps rising until Last Call begins", read on the reference's runs, in sprinkles removed a second. The matrix gates it on the ${MATRIX_SEEDS.length} seeds pooled (D228): in each ten-minute window of the shift clock that ends before Last Call in every seed's run (before the earliest of their Last Calls), the runs' removal together, shown as a run's average; no window below the one before it. It is pooled at each of the draws ${DRAWS.join(', ')} and met when two or three of the draws' pools meet it (D237). Each seed's own windows, to its own Last Call, are shown and not gated: one run's rate grows about a sixth a window with a spread of about as much, so about one window in nine falls by chance (D227). Bold is below the window before it in its column. Pooled, draw by draw: ${removal.runs.map((x, d) => `draw ${d} ${x.pass ? 'met' : 'missed'}`).join(', ')}: ${removal.pass ? '**met**' : '**MISSED**'}.`,
    '',
  );
  for (const d of DRAWS) L.push(`Draw ${d}:`, '', ...removalRisingTable(steadyAt(d)), '');

  L.push('## All three model players', '');
  L.push('| Model | Seed | Draw | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Share 3:00 | Last Call | Finish | Player share (worst 30 min) |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of runs) {
    const f = r.firsts;
    const b10 = r.purchases.filter((p) => p.tick < 600 * 60).length;
    const b30 = r.purchases.filter((p) => p.tick < 1800 * 60).length;
    const s3 = r.share[180] ?? (r.finish !== null && r.finish <= 180 * 60 ? 1 : null);
    L.push(`| ${r.model} | ${seedName(r.seed)} | ${COIN_PLAYERS.has(r.model) ? r.draw : 'one run'} | ${fmtMin(f.brush)} | ${fmtMin(f.tile)} | ${fmtMin(f.cert2)} | ${fmtMin(f.crew)} | ${fmtMin(f.scraper)} | ${b10} / ${b30} | ${((r.share[30] ?? 0) * 100).toFixed(3)}% | ${((r.share[60] ?? 0) * 100).toFixed(3)}% | ${s3 === null ? '-' : (s3 * 100).toFixed(1) + '%'} | ${r.lastCall === null ? '-' : fmtHms(r.lastCall)} | ${r.finish === null ? `not by ${fmtHms(r.secs)}` : fmtHms(r.finish)} | ${(playerShareMin(r).min * 100).toFixed(1)}% |`);
  }
  L.push('');

  L.push('## Policy matrix', '');
  L.push("Every player against the reference player on the same seed and draw (a player that flips no coin has one run, set against each of the reference's three): the median of the seeds' runs, with the lowest and highest. The finish is the bell; a run cut off at its cap shows how far it went. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time. The band is judged seed by seed, two of three (D237: the next table).", '');
  L.push('| Player | Finish | Against the reference\'s finish | Share at 2:00 | Against the reference at 2:00 | Pace at the reference\'s 1:00 share | Pace at its 2:00 share | Band | Result |');
  L.push('|---|---|---|---|---|---|---|---|---|');
  const pct3 = (x: number): string => `${(x * 100).toFixed(2)}%`;
  const times = (x: number): string => `${x.toFixed(2)}x`;
  for (const model of players) {
    if (model === 'steady') continue;
    const rows = policyRows.filter((x) => x.model === model);
    const r60 = rows.map((x) => x.reach60).filter((x): x is number => x !== null).map((x) => x / 60);
    const r120 = rows.map((x) => x.reach120).filter((x): x is number => x !== null).map((x) => x / 120);
    const miss60 = rows.length - r60.length;
    const miss120 = rows.length - r120.length;
    const fb = finishBands.get(model)!;
    const fins = rows.map((x) => x.finish).filter((x): x is number => x !== null);
    const cut = rows.length - fins.length;
    const vs = rows.map((x) => x.vsRefFinish).filter((x): x is number => x !== null);
    L.push(`| ${MODELS[model].label} | ${spread(fins, fmtHms)}${cut ? `; ${cut} cut off at ${fmtHms(capMin(model) * 60)}` : ''} | ${spread(vs, times)} | ${spread(rows.map((x) => x.s120), pct3)} | ${spread(rows.map((x) => x.vsRef), times)} | ${spread(r60, times)}${miss60 ? `; not reached on ${miss60}` : ''} | ${spread(r120, times)}${miss120 ? `; not reached on ${miss120}` : ''} | ${fb.text} | ${fb.pass ? 'met' : '**MISSED**'} |`);
  }
  L.push('');
  L.push('Each finishing band seed by seed: the player\'s finish against the reference\'s of the same draw, draws 0, 1 and 2 in order (the expert\'s bell and its ratio, the casual player\'s bell, the others\' ratio); a run that missed is in bold, and the band is met on a seed when two or three of its runs meet it (D237).', '');
  L.push(`| Player | Band | ${MATRIX_SEEDS.map(seedName).join(' | ')} | Result |`);
  L.push(`|---|---|${MATRIX_SEEDS.map(() => '---').join('|')}|---|`);
  for (const [model, fb] of finishBands) L.push(`| ${MODELS[model].label} | ${fb.text} | ${fb.seeds.map((x) => drawnCell(x)).join(' | ')} | ${fb.pass ? 'met' : `**MISSED** on ${fb.seeds.filter((x) => !x.pass).map((x) => seedName(x.seed)).join(', ')}`} |`);
  L.push('');
  L.push(`Every catalog level is bought by the best-payback policy before 95% of the donut: ${bestLate.length === 0 ? '**met on every seed**' : `**MISSED**: ${bestLate.join('; ')}`}.`, '');
  L.push(
    `No gap between purchases longer than 4 minutes until the catalog is bought out, for the best-payback policy (the brief: "for a policy that buys the best affordable item"; the reference's own longest gap is in its table above, D186): ${bestGapMissed.length === 0 ? '**met on every seed**' : '**MISSED**'} (${bestGaps.map((x) => `${seedName(x.seed)} ${x.band.value}`).join(', ')}).`,
    '',
  );

  // ---- milestone spacing: gated for the reference on every seed (its bands above), shown for every other player (D199)
  L.push(...milestoneSpacingTable(all, players));

  // ---- perks: each built perk taken by at least one player (PACE-053), over the whole game (gated from M5)
  L.push('## Perks', '');
  L.push(
    `Every built perk is taken by at least one player of the matrix: a perk nobody takes is filler. Read on the matrix at each draw, met when two or three of the draws meet it (D237): ${untakenAt.map((u, d) => `draw ${d} ${u.length === 0 ? 'met' : `missed (not taken: ${u.join(', ')})`}`).join(', ')}. ${perksMet ? '**Met.**' : '**MISSED.**'}`,
    '',
  );
  L.push('| Perk | Stars | Taken by (any draw) | Taken at draws |');
  L.push('|---|---|---|---|');
  for (const id of perkIds) {
    const who = new Set(takersAt.flatMap((t) => [...t.get(id)!]));
    const at = DRAWS.filter((d) => takersAt[d].get(id)!.size > 0);
    L.push(`| ${id} | ${PERKS.find((p) => p.id === id)!.price} | ${who.size === 0 ? '-' : [...who].join(', ')} | ${at.length === 0 ? '-' : at.join(', ')} |`);
  }
  L.push('');

  // ---- Second Helping: clearly faster than the first shift; No Crew within twice the reference (D183, D200)
  L.push('## Second Helping', '');
  L.push(`A Second Helping starts from the reference's house shift (draw 0), with the ${houseShift.perksHeld.filter((x) => x === 1).length} perks it held at the bell and the ${houseShift.seen.length} things it had seen and read (no first sight on a second shift: D200), on each other seed of the matrix. Each shift is played ${HELP_DRAWS} times on the same donut, with other throws of the reference's coin (draws 0 to ${JUDGED_DRAWS - 1} of the first shift are the matrix's own runs): one draw against one is a lottery, since the reference's bell spreads by minutes from draw to draw. The reference's Second Helping is clearly faster when every one of its draws rings the bell before every draw of its first shift there (by chance once in 70; the brief: "a faster and different run"); the change of the means is shown beside it. The no-crew policy's No Crew Second Helping must ring within twice the reference's first shift there (the brief's band for a player who buys no crew): its draws ${DRAWS.join(', ')}, each against the first shift of the same draw (the ratio shown; a run that missed in bold), met when two or three of them meet it (D237). ${helpMissed.length === 0 ? '**Met on every seed.**' : `**MISSED** on ${helpMissed.map((x) => seedName(x.seed)).join(', ')}.`}`, '');
  L.push(`| Seed | First shift (reference, ${HELP_DRAWS} draws) | Second Helping (reference, ${HELP_DRAWS} draws) | Mean, first shift | Mean, Second Helping | Change of the means | Fastest first shift less slowest Second Helping | No Crew (no-crew policy) against the first shift, within twice |`);
  L.push('|---|---|---|---|---|---|---|---|');
  for (const x of helpRows) {
    const change = x.v.change === null ? '-' : `${(x.v.change * 100).toFixed(1)}%`;
    const gap = x.v.gap === null ? '-' : `${x.v.gap < 0 ? '-' : ''}${fmtMin(Math.abs(x.v.gap))}`;
    L.push(`| ${seedName(x.seed)} | ${x.firsts.map(fmtMin).join(', ')} | ${x.agains.map(fmtMin).join(', ')} | ${fmtMin(x.v.firstMean)} | ${fmtMin(x.v.againMean)} | ${change} | ${gap}${x.faster ? '' : ' **MISSED**'} | ${drawnCell(x.solo)}${x.soloIn ? '' : ' **MISSED**'} |`);
  }
  L.push('');

  // ---- plaques: each earned in a normal first playthrough (ACH-001), over the whole game
  const houseRef = houseShift;
  L.push('## Plaques', '');
  L.push(
    `Every plaque is earned by at least one run of the matrix by the bell, except the ${PLAQUES_BY_CHOICE.size} that ask for one deliberate act no model player is written to do (${[...PLAQUES_BY_CHOICE].join(', ')}; D178). Read on the matrix at each draw, met when two or three of the draws meet it (D237): ${unearnedAt.map((u, d) => `draw ${d} ${u.length === 0 ? 'met' : `missed (earned by nobody: ${u.join(', ')})`}`).join(', ')}. ${plaquesMet ? '**Met.**' : '**MISSED.**'} The reference earns ${DRAWS.map((d) => plaquesOf(runOf('steady', HOUSE_SEED, d)).n).join(' · ')} of ${PLAQUE_ROWS.length} on the house seed (draws ${DRAWS.join(', ')}).`,
    '',
  );
  L.push('| Plaque | Runs that earn it | Players | Earliest | Earned at draws | Reference, house seed (draw 0) |');
  L.push('|---|---|---|---|---|---|');
  for (const e of earners) {
    const ref = houseRef.plaques[PLAQUE_ROWS.find((p) => p.id === e.id)!.i];
    L.push(`| ${e.id} | ${e.runs} of ${all.length}${e.runs === 0 && PLAQUES_BY_CHOICE.has(e.id) ? ' (by choice)' : ''} | ${e.players} of ${players.length} | ${fmtMin(e.first)} | ${e.draws.length === 0 ? '-' : e.draws.join(', ')} | ${ref < 0 ? '-' : fmtMin(ref)} |`);
  }
  L.push('');

  const house = houseShift;
  L.push('## Reference player on the house seed (draw 0), minute by minute', '');
  L.push('| Minute | Share | You /s | Crew /s | Income $/min | Earned | Tool | Pouch | Top zone | Inlets | Colonies |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|');
  let prev = { t: 0, p: 0, c: 0, e: 0 };
  for (const s of house.samples) {
    const m = s.t / 60;
    if (m % 5 !== 0 && m > 5) continue;
    const dt = s.t - prev.t;
    L.push(`| ${m} | ${(((TOTAL_SPRINKLES - s.remaining) / TOTAL_SPRINKLES) * 100).toFixed(3)}% | ${((s.removedPlayer - prev.p) / dt).toFixed(1)} | ${((s.removedCrew - prev.c) / dt).toFixed(1)} | ${(((s.earned - prev.e) / 100_000 / dt) * 60).toFixed(2)} | ${usd(s.earned)} | ${['tweezers', 'brush', 'scraper'][s.tool] ?? s.tool} | ${s.pouchCap} | ${s.topZone} | ${s.inlets} | ${s.colonies} |`);
    prev = { t: s.t, p: s.removedPlayer, c: s.removedCrew, e: s.earned };
  }
  L.push('');
  L.push('## Beats on the house seed (reference player, draw 0)', '');
  for (const b of house.beats) L.push(`- ${fmtMin(b.t)} ${b.what}`);
  L.push('', `Gaps: median ${fmtMin(median(beatGaps(house)))}, longest ${fmtMin(Math.max(...beatGaps(house)))}. A zone counts when its certificate opens it; a zone finished is a closed loop, counted in the loop bands, not something new (D199).`, '');

  const planGaps = BEATS.map((b, i) => b.at - (i ? BEATS[i - 1].at : 0));
  L.push('## Planned beats', '');
  L.push(`Something new for the reference player, with its target time (src/content/beats.ts: ${BEATS.length} beats; planned gaps ${fmtClock(median(planGaps) * 60)} median, ${fmtClock(Math.max(...planGaps) * 60)} at most). Times are h:mm:ss. The last column is what the house run above (draw 0) measured; a dash means the system is not built yet or lies past the horizon.`, '');
  L.push('| Target | Beat | Kind | Measured (house) |');
  L.push('|---|---|---|---|');
  for (const b of BEATS) {
    const seen = house.beats.find((x) => x.id === b.id);
    L.push(`| ${fmtHms(b.at * 60)} | ${b.id} | ${b.kind} | ${seen ? fmtHms(seen.t) : '-'} |`);
  }
  L.push('');

  L.push('## Purchases on the house seed (reference player, draw 0)', '');
  L.push('Why it was bought: *best*, the best payback on offer; *random*, the reference player\'s one purchase in five of anything affordable; *gate*, a certificate or a tool unlock it saved up for; *stuck*, the next certificate when no certified zone had work left.', '');
  L.push('| Time | Item | Kind | Level | Price | Payback (or time saved) at purchase | Why |');
  L.push('|---|---|---|---|---|---|---|');
  for (const p of house.purchases) {
    const item = CATALOG[CATALOG_INDEX.get(p.item)!];
    // a level whose worth is the player's own time shows what its card showed: the seconds a minute it saves (D198)
    const pb =
      item.kind === 'cert'
        ? 'gate'
        : worthOf(item) === 'time'
          ? p.saves === null ? 'n/a' : `saves ${p.saves.toFixed(1)} s a minute`
          : p.payback === null ? 'n/a' : Number.isFinite(p.payback) ? fmtMin(p.payback) : 'no gain measured';
    L.push(`| ${fmtMin(p.tick / 60)} | ${p.item} | ${item.kind} | ${p.level} | ${usd(priceMc(item, p.level))} | ${pb} | ${p.why} |`);
  }
  L.push('');
  const pbAll = paybacks(house).filter((p) => Number.isFinite(p.s));
  L.push(`Median gap between purchases: ${median(purchaseGaps(house, 0, 1800)).toFixed(0)} s in the first 30 minutes, ${median(purchaseGaps(house, 1800, house.secs)).toFixed(0)} s after. Median payback of the levels whose worth is income: ${fmtMin(median(pbAll.map((p) => p.s)))}.`, '');

  // what the players are taken to be able to do, and what was tuned (docs/SPEC.md, "Deliverables")
  L.push(...assumptions(), ...tuning());

  L.push('## Changes since the previous report', '');
  const changed = Object.keys(summary).filter((k) => before[k] !== undefined && before[k] !== summary[k]);
  const added = Object.keys(summary).filter((k) => before[k] === undefined);
  if (Object.keys(before).length === 0) L.push('No previous report: this is the first.');
  else if (changed.length === 0 && added.length === 0) L.push('Nothing measured changed.');
  else {
    L.push('| Measure | Before | Now |', '|---|---|---|');
    for (const k of changed) L.push(`| ${k} | ${before[k]} | ${summary[k]} |`);
    for (const k of added) L.push(`| ${k} | (new) | ${summary[k]} |`);
  }
  L.push('');
  writeFileSync(join(docs, 'BALANCE.md'), L.join('\n'));

  for (let i = 0; i < MATRIX_SEEDS.length; i++)
    for (const b of judged[i]) if (b.gate && !b.pass) console.log(`MISSED  ${seedName(MATRIX_SEEDS[i])}: ${b.text}: ${drawnCell(b, missedPlain)}`);
  if (!rise.pass) console.log(`MISSED  pooled: ${rise.text}: ${drawnCell(rise, missedPlain)}`);
  if (!removal.pass) console.log(`MISSED  pooled: ${removal.text}: ${drawnCell(removal, missedPlain)}`);
  for (const [model, fb] of finishBands) if (!fb.pass) console.log(`MISSED  ${model}: ${fb.text}: ${fb.seeds.map((x) => `${seedName(x.seed)} ${drawnCell(x, missedPlain)}`).join('; ')}`);
  if (bestLate.length) console.log(`MISSED  best: every level before 95% of the donut: ${bestLate.join('; ')}`);
  for (const x of bestGapMissed) console.log(`MISSED  ${seedName(x.seed)}: best-payback policy: ${x.band.text}: ${x.band.value}`);
  if (!perksMet) console.log(`MISSED  perks nobody takes: ${untakenAt.map((u, d) => `draw ${d}: ${u.join(', ') || 'none'}`).join('; ')}`);
  if (!plaquesMet) console.log(`MISSED  plaques nobody earns: ${unearnedAt.map((u, d) => `draw ${d}: ${u.join(', ') || 'none'}`).join('; ')}`);
  for (const x of helpMissed) console.log(`MISSED  ${seedName(x.seed)}: Second Helping ${x.agains.map(fmtMin).join(', ')} against the first shift's ${x.firsts.map(fmtMin).join(', ')}; No Crew ${drawnCell(x.solo, missedPlain)}`);
  // the matrix's own time is a row of the brief's budgets, taken here, as it is far too long to play twice (tools/budgets.ts)
  const took = record('matrix', [(performance.now() - t0) / 1000], { factor: machine().factor, note: `${all.length + helps.length} runs` });
  console.log(shown(took));
  console.log(
    `balance: ${all.length + helps.length} runs to the bell (draws ${DRAWS.join(', ')} of every player that flips a coin, judged two of three: D237) in ${((performance.now() - t0) / 1000).toFixed(1)} s; ${failed ? failed + ' gated band result(s) missed' : 'every gated band met on every seed'}; wrote docs/BALANCE.md and docs/balance/*.csv`,
  );
  process.exit(failed || took.figure > took.fails ? 1 : 0);
}

if (process.argv.includes('--quick')) await quick();
else await matrix();
