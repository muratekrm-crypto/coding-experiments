// The balance simulator: the model players (docs/SPEC.md, "Pacing and balance
// bands") play the real simulation core on several seeds, and the bands are
// measured on what they do.
//
//   node tools/balance/run.ts            the matrix: every model on every seed;
//                                        writes docs/BALANCE.md and docs/balance/*.csv
//   node tools/balance/run.ts --quick    the reference player on the house seed
//                                        (for npm run check); writes nothing
//
// Exit code 1 when a gated band is missed on any seed. Until the later systems
// exist the runs stop at HORIZON_MIN, and only the bands that can be measured
// that far are gated; the rest are reported (see docs/BALANCE.md).

import { MILESTONE_ROWS } from './unplan.ts';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BEATS } from '../../src/content/beats.ts';
import { CATALOG, CATALOG_INDEX, priceMc } from '../../src/content/catalog.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { beatGaps, fmtClock, median, paybacks, playerShareMin, purchaseGaps, steadyBands } from './bands.ts';
import type { PolicyId } from './models.ts';
import { runModel, type RunResult } from './sim-run.ts';

/**
 * How far the runs go while the game is built: to 2:00 once the rows of
 * milestone M3 are built (or unmarked with HTS_UNPLAN=m3), the first hour
 * before that (milestone M2).
 */
const M3_BUILT = MILESTONE_ROWS.m3.catalog.every((id) => !CATALOG[CATALOG_INDEX.get(id)!].planned);
export const HORIZON_MIN = M3_BUILT ? 122 : 62;
/** The seeds of the matrix; the house seed is the one every first shift uses. */
export const MATRIX_SEEDS = [HOUSE_SEED, 11, 22, 33, 44];
const MODELS_RUN: PolicyId[] = ['steady', 'expert', 'casual'];

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const docs = join(root, 'docs');
const outDir = join(docs, 'balance');

function seedName(seed: number): string {
  return seed === HOUSE_SEED ? 'house' : String(seed);
}

/** "2:20:17": hours, minutes and seconds. */
function fmtHms(secs: number): string {
  const t = Math.round(secs);
  return `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

function fmtMin(secs: number | null): string {
  return secs === null ? '-' : fmtClock(secs);
}

function usd(mc: number): string {
  const d = mc / 100_000;
  return d >= 100 ? `$${Math.round(d).toLocaleString('en-US')}` : `$${d.toFixed(2)}`;
}

function quick(): void {
  const r = runModel(HOUSE_SEED, 'steady', HORIZON_MIN * 60);
  const bands = steadyBands(r);
  let failed = 0;
  for (const b of bands) {
    if (!b.gate) continue;
    if (!b.pass) failed++;
    console.log(`${b.pass ? 'pass' : 'FAIL'}  ${b.text}: ${b.value}`);
  }
  console.log(`balance --quick: reference player, house seed, ${HORIZON_MIN} min in ${(r.ms / 1000).toFixed(1)} s; ${failed ? failed + ' gated band(s) missed' : 'every gated band met'}`);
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
    if (i > 0) out[line.slice(0, i)] = line.slice(i + 1);
  }
  return out;
}

function csv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((c) => (typeof c === 'string' && /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : String(c))).join(',')).join('\n') + '\n';
}

function matrix(): void {
  const t0 = performance.now();
  const runs: RunResult[] = [];
  for (const model of MODELS_RUN) for (const seed of MATRIX_SEEDS) runs.push(runModel(seed, model, HORIZON_MIN * 60));
  const steady = runs.filter((r) => r.model === 'steady');
  const bandsBySeed = steady.map((r) => steadyBands(r));
  const ids = bandsBySeed[0].map((b) => b.id);
  let failed = 0;
  for (const bs of bandsBySeed) for (const b of bs) if (b.gate && !b.pass) failed++;

  mkdirSync(outDir, { recursive: true });
  const summaryFile = join(outDir, 'summary.csv');
  const before = readSummary(summaryFile);
  if (existsSync(join(docs, 'BALANCE.md'))) copyFileSync(join(docs, 'BALANCE.md'), join(outDir, 'BALANCE.previous.md'));

  // ---- CSV
  const runRows: (string | number)[][] = [
    ['model', 'seed', 'first_pluck_s', 'first_sale_s', 'first_purchase_s', 'brush_s', 'first_tile_s', 'first_inlet_s', 'zone2_cert_s', 'first_crew_s', 'scraper_s', 'buys_10', 'buys_30', 'share_30', 'share_60', 'player_share_min', 'ms'],
  ];
  const n = (v: number | null): string | number => (v === null ? '' : Number(v.toFixed(2)));
  for (const r of runs) {
    const f = r.firsts;
    const b10 = r.purchases.filter((p) => p.tick < 600 * 60).length;
    const b30 = r.purchases.filter((p) => p.tick < 1800 * 60).length;
    runRows.push([r.model, seedName(r.seed), n(f.pluck), n(f.sale), n(f.purchase), n(f.brush), n(f.tile), n(f.inlet), n(f.cert2), n(f.crew), n(f.scraper), b10, b30, (r.share[30] ?? 0).toFixed(6), (r.share[60] ?? 0).toFixed(6), playerShareMin(r).min.toFixed(4), Math.round(r.ms)]);
  }
  writeFileSync(join(outDir, 'runs.csv'), csv(runRows));
  const buyRows: (string | number)[][] = [['model', 'seed', 'minute', 'item', 'level', 'price_usd', 'payback_s']];
  for (const r of runs)
    for (const p of r.purchases)
      buyRows.push([r.model, seedName(r.seed), (p.tick / 3600).toFixed(2), p.item, p.level, (p.mc / 100_000).toFixed(2), p.payback === null || !Number.isFinite(p.payback) ? '' : p.payback.toFixed(0)]);
  writeFileSync(join(outDir, 'purchases.csv'), csv(buyRows));
  const sampleRows: (string | number)[][] = [['model', 'seed', 'minute', 'share', 'removed_player', 'removed_crew', 'earned_usd', 'money_usd', 'tool', 'top_zone', 'colonies', 'inlets']];
  for (const r of runs)
    for (const s of r.samples)
      sampleRows.push([r.model, seedName(r.seed), s.t / 60, ((TOTAL_SPRINKLES - s.remaining) / TOTAL_SPRINKLES).toFixed(6), s.removedPlayer, s.removedCrew, (s.earned / 100_000).toFixed(2), (s.money / 100_000).toFixed(2), s.tool, s.topZone, s.colonies, s.inlets]);
  writeFileSync(join(outDir, 'samples.csv'), csv(sampleRows));

  // ---- summary (what the next report compares against)
  const summary: Summary = {};
  for (let i = 0; i < steady.length; i++) for (const b of bandsBySeed[i]) summary[`steady ${seedName(steady[i].seed)} ${b.id}`] = b.value;
  for (const r of runs) {
    if (r.model === 'steady') continue;
    summary[`${r.model} ${seedName(r.seed)} share.0:30`] = `${((r.share[30] ?? 0) * 100).toFixed(3)}%`;
    summary[`${r.model} ${seedName(r.seed)} share.1:00`] = `${((r.share[60] ?? 0) * 100).toFixed(3)}%`;
  }
  writeFileSync(summaryFile, csv([['metric', 'value'], ...Object.entries(summary).map(([k, v]) => [k, v])]));

  // ---- report
  const L: string[] = [];
  L.push('# Balance report', '');
  L.push(`Written by \`npm run balance\` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.`, '');
  L.push(`- Horizon: **${HORIZON_MIN} minutes** of play. Milestone M2 builds the systems of the first hour; the runs grow as the later systems are built.`);
  L.push(`- Seeds: ${MATRIX_SEEDS.map(seedName).join(', ')}. Models: ${MODELS_RUN.join(', ')}.`);
  L.push(`- Gated bands: ${failed === 0 ? '**all met on every seed**' : `**${failed} missed**`}. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.`);
  L.push(`- CSV: \`docs/balance/runs.csv\` (one row per run), \`purchases.csv\`, \`samples.csv\` (one row a minute), \`summary.csv\`. The previous report is kept as \`docs/balance/BALANCE.previous.md\`.`, '');

  L.push('## Reference player (steady), every seed', '');
  L.push(`| Band | ${steady.map((r) => seedName(r.seed)).join(' | ')} | Result |`);
  L.push(`|---|${steady.map(() => '---').join('|')}|---|`);
  for (const id of ids) {
    const cells = bandsBySeed.map((bs) => bs.find((b) => b.id === id)!);
    const b0 = cells[0];
    const ok = cells.every((c) => c.pass);
    const result = ok ? 'met' : b0.gate ? '**MISSED**' : 'not met (reported)';
    L.push(`| ${b0.text}${b0.gate ? '' : ' *(reported)*'} | ${cells.map((c) => c.value).join(' | ')} | ${result} |`);
  }
  L.push('');
  L.push('Why some bands are reported but not gated yet:', '');
  L.push('- Novelty: the beats from tickets, milestones and finds arrive in M4. (Purchase cadence is gated over the horizon of the run.)');
  L.push('- Payback: measured and shown; the tuning so far fitted purchase times. The early levels (tweezers past the brush, legs) are the known outliers; see docs/PROGRESS.md, open problems.');
  L.push('- Finish time, the expert and casual finish limits, the crew manager and the other policies need the whole game (M5).', '');

  L.push('## All three model players', '');
  L.push('| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Player share (worst 30 min) |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of runs) {
    const f = r.firsts;
    const b10 = r.purchases.filter((p) => p.tick < 600 * 60).length;
    const b30 = r.purchases.filter((p) => p.tick < 1800 * 60).length;
    L.push(`| ${r.model} | ${seedName(r.seed)} | ${fmtMin(f.brush)} | ${fmtMin(f.tile)} | ${fmtMin(f.cert2)} | ${fmtMin(f.crew)} | ${fmtMin(f.scraper)} | ${b10} / ${b30} | ${((r.share[30] ?? 0) * 100).toFixed(3)}% | ${((r.share[60] ?? 0) * 100).toFixed(3)}% | ${(playerShareMin(r).min * 100).toFixed(1)}% |`);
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
  L.push('', `Gaps: median ${fmtMin(median(beatGaps(house)))}, longest ${fmtMin(Math.max(...beatGaps(house)))}. The beat list grows with tickets, milestones and finds (M4).`, '');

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
  L.push('| Time | Item | Level | Price | Payback at purchase |');
  L.push('|---|---|---|---|---|');
  for (const p of house.purchases) {
    const item = CATALOG[CATALOG_INDEX.get(p.item)!];
    const pb = item.kind === 'cert' ? 'gate' : p.payback === null ? 'n/a' : Number.isFinite(p.payback) ? fmtMin(p.payback) : 'no gain measured';
    L.push(`| ${fmtMin(p.tick / 60)} | ${p.item} | ${p.level} | ${usd(priceMc(item, p.level))} | ${pb} |`);
  }
  L.push('');
  const pbAll = paybacks(house).filter((p) => Number.isFinite(p.s));
  L.push(`Median gap between purchases: ${median(purchaseGaps(house, 0, 1800)).toFixed(0)} s in the first 30 minutes, ${median(purchaseGaps(house, 1800, house.secs)).toFixed(0)} s after. Median payback of rate and value levels: ${fmtMin(median(pbAll.map((p) => p.s)))}.`, '');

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
  console.log(`balance: ${runs.length} runs of ${HORIZON_MIN} min in ${((performance.now() - t0) / 1000).toFixed(1)} s; ${failed ? failed + ' gated band result(s) missed' : 'every gated band met on every seed'}; wrote docs/BALANCE.md and docs/balance/*.csv`);
  process.exit(failed ? 1 : 0);
}

if (process.argv.includes('--quick')) quick();
else matrix();
