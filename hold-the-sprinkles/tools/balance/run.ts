// The balance simulator: the model players (docs/SPEC.md, "Pacing and balance
// bands") play the real simulation core on several seeds, and the bands are
// measured on what they do.
//
//   node tools/balance/run.ts            the matrix: every model player and every policy
//                                        of the matrix on every seed (one worker thread a
//                                        core); writes docs/BALANCE.md and docs/balance/*.csv
//   node tools/balance/run.ts --quick    the reference player on the house seed
//                                        (for npm run check); writes nothing
//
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
import {
  CATALOG_LEVELS,
  GATED_TO_TWO_HOURS,
  OPEN_UNTIL_M5_EXIT,
  RISE_FALL,
  RISE_MAX,
  beatGaps,
  bestGapBand,
  finishBand,
  fmtClock,
  fmtHms,
  median,
  milestoneSpacingTable,
  paybackRiseBand,
  paybackRiseTable,
  paybacks,
  playerShareMin,
  purchaseGaps,
  removalRisingBand,
  removalRisingTable,
  shareAtSec,
  steadyBands,
} from './bands.ts';
import { MATRIX_POLICIES, MODELS, type PolicyId } from './models.ts';
import { HELP_DRAWS, helpingVerdict } from './helping.ts';
import { runAll, type Job } from './pool.ts';
import { runModel, type RunResult } from './sim-run.ts';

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
// OPEN_UNTIL_M5_EXIT and GATED_TO_TWO_HOURS, the bands open until the M5 exit (D160), live in bands.ts, where the yardstick tests read them too (D198)
/** The quick gate's first-two-hours horizon for the open bands: the runs' horizon before they reached the bell (D158). */
const TWO_HOURS_MIN = 122;

/** The seeds of the matrix; the house seed is the one every first shift uses. */
export const MATRIX_SEEDS = [HOUSE_SEED, 11, 22, 33, 44];
const MODELS_RUN: PolicyId[] = ['steady', 'expert', 'casual'];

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

function quick(): void {
  const r = runModel(HOUSE_SEED, 'steady', capMin('steady') * 60);
  const bands = steadyBands(r);
  let failed = 0;
  let open = 0;
  for (const b of bands) {
    if (!b.gate) continue;
    if (!b.pass && OPEN_UNTIL_M5_EXIT.has(b.id)) {
      open++;
      console.log(`open  ${b.text}: ${b.value} (to meet by the M5 exit, D160)`);
      continue;
    }
    if (!b.pass) failed++;
    console.log(`${b.pass ? 'pass' : 'FAIL'}  ${b.text}: ${b.value}`);
  }
  // one seed cannot pool: the house seed's own readings of the payback rise and the removal rate's rise are shown, not
  // gated (D216, D228; the matrix gates the five seeds pooled)
  for (const id of ['payback.rise.seed', 'removal.rising.seed']) {
    const own = bands.find((b) => b.id === id)!;
    console.log(`note  ${own.text}: ${own.value} (alone it would ${own.pass ? 'meet' : 'miss'} the band)`);
  }
  // the open bands that were gated before the runs reached the bell: still gated on the first two hours
  const early = runModel(HOUSE_SEED, 'steady', TWO_HOURS_MIN * 60);
  for (const b of steadyBands(early)) {
    if (!GATED_TO_TWO_HOURS.has(b.id)) continue;
    if (!b.pass) failed++;
    console.log(`${b.pass ? 'pass' : 'FAIL'}  ${b.text}, to ${TWO_HOURS_MIN} min: ${b.value}`);
  }
  // the brief's four-minute ceiling on the gap between purchases is for a policy that buys the best affordable
  // item: the best-payback policy, on the house seed to the bell (D186)
  const best = runModel(HOUSE_SEED, 'best', capMin('best') * 60);
  const gap = bestGapBand(best);
  if (!gap.pass && OPEN_UNTIL_M5_EXIT.has(gap.id)) {
    open++;
    console.log(`open  ${gap.text}: ${gap.value} (to meet by the M5 exit, D160)`);
  } else {
    if (!gap.pass) failed++;
    console.log(`${gap.pass ? 'pass' : 'FAIL'}  ${gap.text}: ${gap.value}`);
  }
  const pl = plaquesOf(r);
  console.log(`note  plaques by the bell: ${pl.n} of ${PLAQUE_ROWS.length}${pl.missing.length ? ` (not: ${pl.missing.join(', ')})` : ''}; the matrix gates them`);
  const ending = r.finish === null ? `no bell by ${fmtHms(r.secs)}` : `the bell at ${fmtHms(r.finish)}`;
  const opened = open ? `; ${open} band(s) open until the M5 exit` : '';
  console.log(`balance --quick: reference player, house seed, ${ending}, in ${((r.ms + early.ms + best.ms) / 1000).toFixed(1)} s (with the best-payback policy's run); ${failed ? failed + ' gated band(s) missed' : 'every gated band met'}${opened}`);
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

/** One policy on one seed against the reference player on the same seed. */
interface PolicyRow {
  model: PolicyId;
  seed: number;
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
  for (const model of players) for (const seed of MATRIX_SEEDS) jobs.push({ seed, model, secs: capMin(model) * 60 });
  // in the order of the jobs, whatever order the workers finished in (the CSV and the report are stable)
  const order = new Map(jobs.map((j, i) => [`${j.model}/${j.seed}`, i]));
  const all = (await runAll(jobs)).sort((a, b) => order.get(`${a.model}/${a.seed}`)! - order.get(`${b.model}/${b.seed}`)!);
  const runs = all.filter((r) => MODELS_RUN.includes(r.model));
  const steady = runs.filter((r) => r.model === 'steady');
  const refOf = (seed: number): RunResult => steady.find((r) => r.seed === seed)!;
  const policyRows = all.filter((r) => r.model !== 'steady').map((r) => policyRow(r, refOf(r.seed)));
  const bandsBySeed = steady.map((r) => steadyBands(r));
  const ids = bandsBySeed[0].map((b) => b.id);
  let failed = 0;
  for (const bs of bandsBySeed) for (const b of bs) if (b.gate && !b.pass) failed++;
  // the payback medians' rise, read on the reference's levels from every seed pooled by half hour (D216)
  const rise = paybackRiseBand(steady);
  if (!rise.pass) failed++;
  // the removal rate's rise, read on the reference's runs of every seed pooled by ten-minute window (D228)
  const removal = removalRisingBand(steady);
  if (!removal.pass) failed++;
  // the matrix: finishing bands by player; every level bought by the best-payback policy before 95% of the donut
  const finishBands = new Map<PolicyId, { text: string; pass: boolean }>();
  for (const model of players) {
    if (model === 'steady') continue;
    const fb = finishBand(
      model,
      policyRows.filter((x) => x.model === model).map((x) => ({ finish: x.finish, secs: x.secs, ref: refOf(x.seed).finish })),
    );
    finishBands.set(model, fb);
    if (!fb.pass) failed++;
  }
  const bestLate: string[] = [];
  for (const r of all.filter((x) => x.model === 'best')) {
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
  const bestGaps = all.filter((x) => x.model === 'best').map((x) => ({ seed: x.seed, band: bestGapBand(x) }));
  const bestGapMissed = bestGaps.filter((x) => !x.band.pass);
  if (bestGapMissed.length) failed++;
  // every built perk taken by at least one player of the matrix
  const takers = new Map<string, Set<string>>();
  for (const perk of PERKS) if (!perk.planned) takers.set(perk.id, new Set());
  for (const r of all) for (const p of r.perks) takers.get(p.id)?.add(MODELS[r.model].label);
  const untaken = [...takers].filter(([, who]) => who.size === 0).map(([id]) => id);
  if (untaken.length) failed++;
  // every plaque earned by at least one run of the matrix by the bell, but the two earned by choice (D178)
  const earners = PLAQUE_ROWS.map((p) => {
    const by = all.filter((r) => r.plaques[p.i] >= 0);
    return { id: p.id, runs: by.length, first: by.length ? Math.min(...by.map((r) => r.plaques[p.i])) : null, players: new Set(by.map((r) => r.model)).size };
  });
  const unearned = earners.filter((e) => e.runs === 0 && !PLAQUES_BY_CHOICE.has(e.id)).map((e) => e.id);
  if (unearned.length) failed++;
  // Second Helpings (D183, D200): from the reference's house shift, its perks kept and what it saw, on every other
  // matrix seed: the reference's is clearly faster than its first shift on the same donut ("a faster and different
  // run"; helping.ts: each shift played with HELP_DRAWS throws of the coin, every Second Helping draw before every
  // first-shift draw), and No Crew finishes within twice the reference's first shift there (the brief's band for a
  // player who buys no crew)
  const houseShift = steady.find((r) => r.seed === HOUSE_SEED)!;
  const helpSeeds = MATRIX_SEEDS.filter((x) => x !== HOUSE_SEED);
  const helpJobs: Job[] = [];
  const kept = (mode: number) => ({ mode, perks: houseShift.perksHeld, seen: houseShift.seen });
  for (const seed of helpSeeds) {
    // the first shift's draw 0 is the matrix's own run
    for (let draw = 1; draw < HELP_DRAWS; draw++) helpJobs.push({ seed, model: 'steady', secs: capMin('steady') * 60, draw });
    for (let draw = 0; draw < HELP_DRAWS; draw++) helpJobs.push({ seed, model: 'steady', secs: capMin('steady') * 60, from: kept(MODE_SECONDS), draw });
    helpJobs.push({ seed, model: 'nocrew', secs: capMin('nocrew') * 60, from: kept(MODE_NO_CREW) });
  }
  const helps = await runAll(helpJobs);
  const helpRows = helpSeeds.map((seed) => {
    const first = refOf(seed).finish;
    const firsts = [first, ...helps.filter((r) => r.seed === seed && r.model === 'steady' && r.mode === MODE_FIRST).map((r) => r.finish)];
    const agains = helps.filter((r) => r.seed === seed && r.model === 'steady' && r.mode === MODE_SECONDS).map((r) => r.finish);
    const solo = helps.find((r) => r.seed === seed && r.model === 'nocrew')!;
    const v = helpingVerdict(firsts, agains);
    return {
      seed,
      first,
      firsts,
      agains,
      v,
      solo: solo.finish,
      faster: v.faster,
      soloIn: first !== null && solo.finish !== null && solo.finish <= 2 * first,
    };
  });
  const helpMissed = helpRows.filter((x) => !x.faster || !x.soloIn);
  if (helpMissed.length) failed++;

  mkdirSync(outDir, { recursive: true });
  const summaryFile = join(outDir, 'summary.csv');
  const before = readSummary(summaryFile);
  if (existsSync(join(docs, 'BALANCE.md'))) copyFileSync(join(docs, 'BALANCE.md'), join(outDir, 'BALANCE.previous.md'));

  // ---- CSV
  const runRows: (string | number)[][] = [
    ['model', 'seed', 'first_pluck_s', 'first_sale_s', 'first_purchase_s', 'brush_s', 'first_tile_s', 'first_inlet_s', 'zone2_cert_s', 'first_crew_s', 'scraper_s', 'buys_10', 'buys_30', 'share_30', 'share_60', 'share_120', 'share_180', 'share_240', 'last_call_s', 'finish_s', 'run_s', 'player_share_min', 'ms'],
  ];
  const n = (v: number | null): string | number => (v === null ? '' : Number(v.toFixed(2)));
  for (const r of all) {
    const f = r.firsts;
    const b10 = r.purchases.filter((p) => p.tick < 600 * 60).length;
    const b30 = r.purchases.filter((p) => p.tick < 1800 * 60).length;
    const sh = (m: number): string => (r.share[m] ?? (r.finish !== null && r.finish <= m * 60 ? 1 : 0)).toFixed(6);
    runRows.push([r.model, seedName(r.seed), n(f.pluck), n(f.sale), n(f.purchase), n(f.brush), n(f.tile), n(f.inlet), n(f.cert2), n(f.crew), n(f.scraper), b10, b30, sh(30), sh(60), sh(120), sh(180), sh(240), n(r.lastCall), n(r.finish), n(r.secs), playerShareMin(r).min.toFixed(4), Math.round(r.ms)]);
  }
  writeFileSync(join(outDir, 'runs.csv'), csv(runRows));
  const buyRows: (string | number)[][] = [['model', 'seed', 'minute', 'item', 'level', 'price_usd', 'payback_s', 'saves_s_a_minute', 'why']];
  for (const r of all)
    for (const p of r.purchases)
      buyRows.push([r.model, seedName(r.seed), (p.tick / 3600).toFixed(2), p.item, p.level, (p.mc / 100_000).toFixed(2), p.payback === null || !Number.isFinite(p.payback) ? '' : p.payback.toFixed(0), p.saves === null ? '' : p.saves.toFixed(1), p.why]);
  writeFileSync(join(outDir, 'purchases.csv'), csv(buyRows));
  const sampleRows: (string | number)[][] = [['model', 'seed', 'minute', 'share', 'removed_player', 'removed_crew', 'removed_nobody', 'earned_usd', 'money_usd', 'tool', 'top_zone', 'colonies', 'inlets']];
  for (const r of all)
    for (const s of r.samples)
      sampleRows.push([r.model, seedName(r.seed), s.t / 60, ((TOTAL_SPRINKLES - s.remaining) / TOTAL_SPRINKLES).toFixed(6), s.removedPlayer, s.removedCrew, s.removedNobody, (s.earned / 100_000).toFixed(2), (s.money / 100_000).toFixed(2), s.tool, s.topZone, s.colonies, s.inlets]);
  writeFileSync(join(outDir, 'samples.csv'), csv(sampleRows));
  const mins = (m: number | null): string | number => (m === null ? '' : Number(m.toFixed(1)));
  const polRows: (string | number)[][] = [['model', 'seed', 'share_30', 'share_60', 'share_120', 'share_120_vs_reference', 'reach_reference_60_min', 'reach_reference_120_min', 'removed_60_120_vs_reference', 'finish_min', 'finish_vs_reference']];
  for (const x of policyRows) polRows.push([x.model, seedName(x.seed), x.s30.toFixed(6), x.s60.toFixed(6), x.s120.toFixed(6), x.vsRef.toFixed(3), mins(x.reach60), mins(x.reach120), x.after60.toFixed(3), mins(x.finish === null ? null : x.finish / 60), x.vsRefFinish === null ? '' : x.vsRefFinish.toFixed(3)]);
  writeFileSync(join(outDir, 'policies.csv'), csv(polRows));

  // ---- summary (what the next report compares against)
  const summary: Summary = {};
  for (let i = 0; i < steady.length; i++) for (const b of bandsBySeed[i]) summary[`steady ${seedName(steady[i].seed)} ${b.id}`] = b.value;
  summary['steady pooled payback.rise'] = rise.value;
  summary['steady pooled removal.rising'] = removal.value;
  for (const r of runs) {
    if (r.model === 'steady') continue;
    summary[`${r.model} ${seedName(r.seed)} share.0:30`] = `${((r.share[30] ?? 0) * 100).toFixed(3)}%`;
    summary[`${r.model} ${seedName(r.seed)} share.1:00`] = `${((r.share[60] ?? 0) * 100).toFixed(3)}%`;
  }
  for (const x of policyRows) {
    summary[`${x.model} ${seedName(x.seed)} finish`] = x.finish === null ? `not by ${fmtHms(x.secs)}` : fmtHms(x.finish);
    if (MODELS_RUN.includes(x.model)) continue;
    summary[`${x.model} ${seedName(x.seed)} share.2:00 vs reference`] = `${x.vsRef.toFixed(2)}x`;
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
  L.push(`- Gated bands: ${failed === 0 ? '**all met on every seed**' : `**${failed} missed**`}. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.`);
  L.push(`- CSV: \`docs/balance/runs.csv\` (one row per run), \`purchases.csv\` (with the reason for each), \`samples.csv\` (one row a minute), \`policies.csv\` (the matrix against the reference), \`summary.csv\`. The previous report is kept as \`docs/balance/BALANCE.previous.md\`.`, '');

  L.push('## Reference player (steady), every seed', '');
  L.push(`| Band | ${steady.map((r) => seedName(r.seed)).join(' | ')} | Result |`);
  L.push(`|---|${steady.map(() => '---').join('|')}|---|`);
  for (const id of ids) {
    const cells = bandsBySeed.map((bs) => bs.find((b) => b.id === id)!);
    const b0 = cells[0];
    const ok = cells.every((c) => c.pass);
    const result = ok ? 'met' : b0.gate ? (OPEN_UNTIL_M5_EXIT.has(b0.id) ? '**MISSED** (open until the M5 exit, D160)' : '**MISSED**') : 'not met (reported)';
    L.push(`| ${b0.text}${b0.gate ? '' : ' *(reported)*'} | ${cells.map((c) => c.value).join(' | ')} | ${result} |`);
  }
  L.push('');
  L.push('Why some bands are reported but not gated yet:', '');
  L.push('- Payback is gated (D93, D107, D108) for every level whose worth is income (rate and value levels, and the unlocks of tools and crew) bought with a payback in view, as the catalog card shows one (D198). Levels bought on the random fifth with no payback in view, which the card does not estimate either, are counted and shown (D136). Levels whose worth is the player\'s own time (friction, the hookup) are not judged by payback: their card shows the seconds a minute they save, and the band shows how many were bought, how they were chosen and what they saved, for the repricing (D198).');
  L.push('- A new tool about 1.5 times ahead (D212) is gated on the tools\' rates, the power budget\'s own unit: the new tool\'s work rate as it opens against the tool in use with the levels owned then (the fan, a second source, with the Glazier against the Glazier alone), at least 1.35; and in play it is never behind: what the new tool takes a second at work in its first five minutes against the old tool in the five before, at least 1. The player\'s own removal a second of the shift in those minutes (D36\'s reading) is shown, not gated: they also hold the shopping, the map, the reading pause and the first trips, and on the same donut another throw of the reference\'s coin moves it by a fifth either way.');
  L.push("- The removal rate's rise is gated on the five seeds pooled (D228, below): ten-minute windows that end before the earliest Last Call, a window that falls in bold; each seed's own windows are shown in the table above and not gated.");
  L.push("- The payback medians' rise is gated on the five seeds pooled (D216, below); each seed's own reading is shown in the table above and not gated.", '');

  // ---- the payback medians' rise: gated on the seeds pooled, each seed's own shown beside it (D216)
  L.push('## Payback by half hour, every seed and the seeds pooled', '');
  L.push(
    `The brief's "a median that rises smoothly from a minute or two at the start to no more than about 40 minutes in the last hour", read on the reference's levels whose payback is judged (D198), by half hour of the shift clock. The matrix gates it on the ${steady.length} seeds pooled (D216): in each half hour that every seed's run covers in full (D108), the median of all their levels together, none more than a fifth below the highest pooled median before it and none over ${fmtClock(RISE_MAX)} (D207). Each seed's own medians are shown and not gated: one seed's half hour holds 9 to 17 levels, and its median moves by about a fifth by chance. A cell is the median payback and, in brackets, the levels it holds; bold is more than a fifth (${(RISE_FALL * 100).toFixed(0)}%) below the highest before it in its column, or over the ceiling. Pooled: ${rise.pass ? '**met**' : '**MISSED**'}.`,
    '',
  );
  L.push(...paybackRiseTable(steady), '');

  // ---- the removal rate's rise: gated on the seeds pooled, each seed's own windows shown beside them (D228)
  L.push('## Removal rate by ten-minute window, every seed and the seeds pooled', '');
  L.push(
    `The brief's "averaged over ten-minute windows, the removal rate keeps rising until Last Call begins", read on the reference's runs, in sprinkles removed a second. The matrix gates it on the ${steady.length} seeds pooled (D228): in each ten-minute window of the shift clock that ends before Last Call in every seed's run (before the earliest of their Last Calls), the runs' removal together, shown as a run's average; no window below the one before it. Each seed's own windows, to its own Last Call, are shown and not gated: one run's rate grows about a sixth a window with a spread of about as much, so about one window in nine falls by chance (D227). Bold is below the window before it in its column. Pooled: ${removal.pass ? '**met**' : '**MISSED**'}.`,
    '',
  );
  L.push(...removalRisingTable(steady), '');

  L.push('## All three model players', '');
  L.push('| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Share 3:00 | Last Call | Finish | Player share (worst 30 min) |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of runs) {
    const f = r.firsts;
    const b10 = r.purchases.filter((p) => p.tick < 600 * 60).length;
    const b30 = r.purchases.filter((p) => p.tick < 1800 * 60).length;
    const s3 = r.share[180] ?? (r.finish !== null && r.finish <= 180 * 60 ? 1 : null);
    L.push(`| ${r.model} | ${seedName(r.seed)} | ${fmtMin(f.brush)} | ${fmtMin(f.tile)} | ${fmtMin(f.cert2)} | ${fmtMin(f.crew)} | ${fmtMin(f.scraper)} | ${b10} / ${b30} | ${((r.share[30] ?? 0) * 100).toFixed(3)}% | ${((r.share[60] ?? 0) * 100).toFixed(3)}% | ${s3 === null ? '-' : (s3 * 100).toFixed(1) + '%'} | ${r.lastCall === null ? '-' : fmtHms(r.lastCall)} | ${r.finish === null ? `not by ${fmtHms(r.secs)}` : fmtHms(r.finish)} | ${(playerShareMin(r).min * 100).toFixed(1)}% |`);
  }
  L.push('');

  L.push('## Policy matrix', '');
  L.push("Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. The finish is the bell; a run cut off at its cap shows how far it went. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time.", '');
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
  L.push(`Every catalog level is bought by the best-payback policy before 95% of the donut: ${bestLate.length === 0 ? '**met on every seed**' : `**MISSED**: ${bestLate.join('; ')}`}.`, '');
  L.push(
    `No gap between purchases longer than 4 minutes until the catalog is bought out, for the best-payback policy (the brief: "for a policy that buys the best affordable item"; the reference's own longest gap is in its table above, D186): ${bestGapMissed.length === 0 ? '**met on every seed**' : '**MISSED**'} (${bestGaps.map((x) => `${seedName(x.seed)} ${x.band.value}`).join(', ')}).`,
    '',
  );

  // ---- milestone spacing: gated for the reference on every seed (its bands above), shown for every other player (D199)
  L.push(...milestoneSpacingTable(all, players));

  // ---- perks: each built perk taken by at least one player (PACE-053), over the whole game (gated from M5)
  L.push('## Perks', '');
  L.push(`Every built perk is taken by at least one player of the matrix: a perk nobody takes is filler. ${untaken.length === 0 ? '**Every built perk was taken.**' : `**MISSED**: not taken by anyone: ${untaken.join(', ')}.`}`, '');
  L.push('| Perk | Stars | Taken by |');
  L.push('|---|---|---|');
  for (const [id, who] of takers) L.push(`| ${id} | ${PERKS.find((p) => p.id === id)!.price} | ${who.size === 0 ? '-' : [...who].join(', ')} |`);
  L.push('');

  // ---- Second Helping: clearly faster than the first shift; No Crew within twice the reference (D183, D200)
  L.push('## Second Helping', '');
  L.push(`A Second Helping starts from the reference's house shift, with the ${houseShift.perksHeld.filter((x) => x === 1).length} perks it held at the bell and the ${houseShift.seen.length} things it had seen and read (no first sight on a second shift: D200), on each other seed of the matrix. Each shift is played ${HELP_DRAWS} times on the same donut, with other throws of the reference's coin (draw 0 is the matrix's own run): one draw against one is a lottery, since the reference's bell spreads by minutes from draw to draw. The reference's Second Helping is clearly faster when every one of its draws rings the bell before every draw of its first shift there (by chance once in 70; the brief: "a faster and different run"); the change of the means is shown beside it. The no-crew policy's No Crew Second Helping must ring within twice the reference's first shift there (the brief's band for a player who buys no crew). ${helpMissed.length === 0 ? '**Met on every seed.**' : `**MISSED** on ${helpMissed.map((x) => seedName(x.seed)).join(', ')}.`}`, '');
  L.push(`| Seed | First shift (reference, ${HELP_DRAWS} draws) | Second Helping (reference, ${HELP_DRAWS} draws) | Mean, first shift | Mean, Second Helping | Change of the means | Fastest first shift less slowest Second Helping | No Crew (no-crew policy) | Twice the first shift |`);
  L.push('|---|---|---|---|---|---|---|---|---|');
  for (const x of helpRows) {
    const change = x.v.change === null ? '-' : `${(x.v.change * 100).toFixed(1)}%`;
    const gap = x.v.gap === null ? '-' : `${x.v.gap < 0 ? '-' : ''}${fmtMin(Math.abs(x.v.gap))}`;
    L.push(`| ${seedName(x.seed)} | ${x.firsts.map(fmtMin).join(', ')} | ${x.agains.map(fmtMin).join(', ')} | ${fmtMin(x.v.firstMean)} | ${fmtMin(x.v.againMean)} | ${change} | ${gap}${x.faster ? '' : ' **MISSED**'} | ${fmtMin(x.solo)}${x.soloIn ? '' : ' **MISSED**'} | ${x.first === null ? '-' : fmtMin(2 * x.first)} |`);
  }
  L.push('');

  // ---- plaques: each earned in a normal first playthrough (ACH-001), over the whole game
  const houseRef = houseShift;
  L.push('## Plaques', '');
  L.push(`Every plaque is earned by at least one run of the matrix by the bell, except the ${PLAQUES_BY_CHOICE.size} that ask for one deliberate act no model player is written to do (${[...PLAQUES_BY_CHOICE].join(', ')}; D178). ${unearned.length === 0 ? '**Every other plaque was earned.**' : `**MISSED**: earned by nobody: ${unearned.join(', ')}.`} The reference earns ${plaquesOf(houseRef).n} of ${PLAQUE_ROWS.length} on the house seed.`, '');
  L.push('| Plaque | Runs that earn it | Players | Earliest | Reference, house seed |');
  L.push('|---|---|---|---|---|');
  for (const e of earners) {
    const ref = houseRef.plaques[PLAQUE_ROWS.find((p) => p.id === e.id)!.i];
    L.push(`| ${e.id} | ${e.runs} of ${all.length}${e.runs === 0 && PLAQUES_BY_CHOICE.has(e.id) ? ' (by choice)' : ''} | ${e.players} of ${players.length} | ${fmtMin(e.first)} | ${ref < 0 ? '-' : fmtMin(ref)} |`);
  }
  L.push('');

  const house = steady.find((r) => r.seed === HOUSE_SEED)!;
  L.push('## Reference player on the house seed, minute by minute', '');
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
  L.push('## Beats on the house seed (reference player)', '');
  for (const b of house.beats) L.push(`- ${fmtMin(b.t)} ${b.what}`);
  L.push('', `Gaps: median ${fmtMin(median(beatGaps(house)))}, longest ${fmtMin(Math.max(...beatGaps(house)))}. A zone counts when its certificate opens it; a zone finished is a closed loop, counted in the loop bands, not something new (D199).`, '');

  const planGaps = BEATS.map((b, i) => b.at - (i ? BEATS[i - 1].at : 0));
  L.push('## Planned beats', '');
  L.push(`Something new for the reference player, with its target time (src/content/beats.ts: ${BEATS.length} beats; planned gaps ${fmtClock(median(planGaps) * 60)} median, ${fmtClock(Math.max(...planGaps) * 60)} at most). Times are h:mm:ss. The last column is what the house run above measured; a dash means the system is not built yet or lies past the horizon.`, '');
  L.push('| Target | Beat | Kind | Measured (house) |');
  L.push('|---|---|---|---|');
  for (const b of BEATS) {
    const seen = house.beats.find((x) => x.id === b.id);
    L.push(`| ${fmtHms(b.at * 60)} | ${b.id} | ${b.kind} | ${seen ? fmtHms(seen.t) : '-'} |`);
  }
  L.push('');

  L.push('## Purchases on the house seed (reference player)', '');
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

  for (let i = 0; i < steady.length; i++)
    for (const b of bandsBySeed[i]) if (b.gate && !b.pass) console.log(`MISSED  ${seedName(steady[i].seed)}: ${b.text}: ${b.value}`);
  if (!rise.pass) console.log(`MISSED  pooled: ${rise.text}: ${rise.value}`);
  if (!removal.pass) console.log(`MISSED  pooled: ${removal.text}: ${removal.value}`);
  for (const [model, fb] of finishBands) if (!fb.pass) console.log(`MISSED  ${model}: ${fb.text}`);
  if (bestLate.length) console.log(`MISSED  best: every level before 95% of the donut: ${bestLate.join('; ')}`);
  for (const x of bestGapMissed) console.log(`MISSED  ${seedName(x.seed)}: best-payback policy: ${x.band.text}: ${x.band.value}`);
  if (untaken.length) console.log(`MISSED  perks nobody takes: ${untaken.join(', ')}`);
  if (unearned.length) console.log(`MISSED  plaques nobody earns: ${unearned.join(', ')}`);
  for (const x of helpMissed) console.log(`MISSED  ${seedName(x.seed)}: Second Helping ${x.agains.map(fmtMin).join(', ')} against the first shift's ${x.firsts.map(fmtMin).join(', ')}; No Crew ${fmtMin(x.solo)}`);
  console.log(`balance: ${all.length} runs to the bell in ${((performance.now() - t0) / 1000).toFixed(1)} s; ${failed ? failed + ' gated band result(s) missed' : 'every gated band met on every seed'}; wrote docs/BALANCE.md and docs/balance/*.csv`);
  process.exit(failed ? 1 : 0);
}

if (process.argv.includes('--quick')) quick();
else await matrix();
