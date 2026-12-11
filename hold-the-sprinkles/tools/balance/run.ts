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
// Exit code 1 when a gated band is missed on any seed. Until the later systems
// exist the runs stop at HORIZON_MIN, and only the bands that can be measured
// that far are gated; the rest are reported (see docs/BALANCE.md).

import { MILESTONE_ROWS } from './unplan.ts';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BEATS } from '../../src/content/beats.ts';
import { CATALOG, CATALOG_INDEX, priceMc } from '../../src/content/catalog.ts';
import { PERKS } from '../../src/content/perks.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { beatGaps, fmtClock, median, paybacks, playerShareMin, purchaseGaps, steadyBands } from './bands.ts';
import { MATRIX_POLICIES, MODELS, type PolicyId } from './models.ts';
import { runAll, type Job } from './pool.ts';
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
  };
}

/**
 * The finishing bands of the matrix, read early (reported until the whole game
 * exists, M5) as a pace: the time a player takes to reach the share the
 * reference had at 1:00 (or 2:00), over that time. A player whose pace held to
 * the end would finish in pace x the reference's time. Every policy with the
 * reference's hands finishes within twice it (pace at most 2); the expert in no
 * less than 75% of it (pace at 2:00 at least 0.75); the casual within 6:30,
 * which against a reference finish of 4:15 to 5:00 is a pace of at most 1.53 to
 * 1.3 (crew work does not depend on the hands, so a slow player's pace closes
 * up over the run and the early reading is the harsher one); the crew manager
 * takes at least twice as long once its hands are off at 1:00, read as removing
 * at most half of what the reference does from 1:00 to 2:00.
 */
function policyPreview(model: PolicyId, rows: PolicyRow[]): { text: string; pass: boolean } {
  if (model === 'expert') {
    return { text: 'pace at 2:00 at least 0.75 (finishes in no less than 75% of the reference time)', pass: rows.every((x) => x.reach120 === null || x.reach120 / 120 >= 0.75) };
  }
  if (model === 'manager') {
    return { text: 'removes at most half of what the reference does from 1:00 to 2:00 (takes at least twice as long)', pass: rows.every((x) => x.after60 <= 0.5) };
  }
  if (model === 'casual') {
    return { text: 'pace at 1:00 at most 1.53 (finishes within 6:30 against a reference finish of 4:15; 1.3 against 5:00)', pass: rows.every((x) => x.reach60 !== null && x.reach60 / 60 <= 1.53) };
  }
  return { text: 'pace at 1:00 at most 2 (finishes within twice the reference time)', pass: rows.every((x) => x.reach60 !== null && x.reach60 / 60 <= 2) };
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
  for (const model of players) for (const seed of MATRIX_SEEDS) jobs.push({ seed, model, secs: HORIZON_MIN * 60 });
  const all = await runAll(jobs);
  const runs = all.filter((r) => MODELS_RUN.includes(r.model));
  const steady = runs.filter((r) => r.model === 'steady');
  const refOf = (seed: number): RunResult => steady.find((r) => r.seed === seed)!;
  const policyRows = all.filter((r) => r.model !== 'steady').map((r) => policyRow(r, refOf(r.seed)));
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
  for (const r of all) {
    const f = r.firsts;
    const b10 = r.purchases.filter((p) => p.tick < 600 * 60).length;
    const b30 = r.purchases.filter((p) => p.tick < 1800 * 60).length;
    runRows.push([r.model, seedName(r.seed), n(f.pluck), n(f.sale), n(f.purchase), n(f.brush), n(f.tile), n(f.inlet), n(f.cert2), n(f.crew), n(f.scraper), b10, b30, (r.share[30] ?? 0).toFixed(6), (r.share[60] ?? 0).toFixed(6), playerShareMin(r).min.toFixed(4), Math.round(r.ms)]);
  }
  writeFileSync(join(outDir, 'runs.csv'), csv(runRows));
  const buyRows: (string | number)[][] = [['model', 'seed', 'minute', 'item', 'level', 'price_usd', 'payback_s', 'why']];
  for (const r of all)
    for (const p of r.purchases)
      buyRows.push([r.model, seedName(r.seed), (p.tick / 3600).toFixed(2), p.item, p.level, (p.mc / 100_000).toFixed(2), p.payback === null || !Number.isFinite(p.payback) ? '' : p.payback.toFixed(0), p.why]);
  writeFileSync(join(outDir, 'purchases.csv'), csv(buyRows));
  const sampleRows: (string | number)[][] = [['model', 'seed', 'minute', 'share', 'removed_player', 'removed_crew', 'removed_nobody', 'earned_usd', 'money_usd', 'tool', 'top_zone', 'colonies', 'inlets']];
  for (const r of all)
    for (const s of r.samples)
      sampleRows.push([r.model, seedName(r.seed), s.t / 60, ((TOTAL_SPRINKLES - s.remaining) / TOTAL_SPRINKLES).toFixed(6), s.removedPlayer, s.removedCrew, s.removedNobody, (s.earned / 100_000).toFixed(2), (s.money / 100_000).toFixed(2), s.tool, s.topZone, s.colonies, s.inlets]);
  writeFileSync(join(outDir, 'samples.csv'), csv(sampleRows));
  const mins = (m: number | null): string | number => (m === null ? '' : Number(m.toFixed(1)));
  const polRows: (string | number)[][] = [['model', 'seed', 'share_30', 'share_60', 'share_120', 'share_120_vs_reference', 'reach_reference_60_min', 'reach_reference_120_min', 'removed_60_120_vs_reference']];
  for (const x of policyRows) polRows.push([x.model, seedName(x.seed), x.s30.toFixed(6), x.s60.toFixed(6), x.s120.toFixed(6), x.vsRef.toFixed(3), mins(x.reach60), mins(x.reach120), x.after60.toFixed(3)]);
  writeFileSync(join(outDir, 'policies.csv'), csv(polRows));

  // ---- summary (what the next report compares against)
  const summary: Summary = {};
  for (let i = 0; i < steady.length; i++) for (const b of bandsBySeed[i]) summary[`steady ${seedName(steady[i].seed)} ${b.id}`] = b.value;
  for (const r of runs) {
    if (r.model === 'steady') continue;
    summary[`${r.model} ${seedName(r.seed)} share.0:30`] = `${((r.share[30] ?? 0) * 100).toFixed(3)}%`;
    summary[`${r.model} ${seedName(r.seed)} share.1:00`] = `${((r.share[60] ?? 0) * 100).toFixed(3)}%`;
  }
  for (const x of policyRows) {
    if (MODELS_RUN.includes(x.model)) continue;
    summary[`${x.model} ${seedName(x.seed)} share.2:00 vs reference`] = `${x.vsRef.toFixed(2)}x`;
  }
  writeFileSync(summaryFile, csv([['metric', 'value'], ...Object.entries(summary).map(([k, v]) => [k, v])]));

  // ---- report
  const L: string[] = [];
  L.push('# Balance report', '');
  L.push(`Written by \`npm run balance\` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.`, '');
  L.push(`- Horizon: **${HORIZON_MIN} minutes** of play. Each milestone's runs reach as far as the systems built so far: the first hour with M2, two hours with M3.`);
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
    const result = ok ? 'met' : b0.gate ? '**MISSED**' : 'not met (reported)';
    L.push(`| ${b0.text}${b0.gate ? '' : ' *(reported)*'} | ${cells.map((c) => c.value).join(' | ')} | ${result} |`);
  }
  L.push('');
  L.push('Why some bands are reported but not gated yet:', '');
  L.push('- Payback is gated (D93, D107, D108) except for levels whose worth is not income (the late tweezers and the hand premium, for the hand orders and the last sprinkle: tools/balance/design.ts, `LATER_PURPOSE`, D136) and levels bought on the random fifth with no payback in view, which the catalog card does not estimate either (D136); both are counted and shown.');
  L.push('- A new tool about 1.5 times ahead is read on the delivered rate (D36): five minutes of the player\'s own removal before the unlock against five minutes from two minutes after. It is shown, not gated: those minutes also hold whatever else the player was doing (D109).');
  L.push('- Finish time, the expert and casual finish limits and the finishing bands of the policy matrix need the whole game (M5); the matrix below reads them early.', '');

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

  L.push('## Policy matrix (to 2:00)', '');
  L.push("Every player against the reference player on the same seed: the median of the seeds, with the lowest and highest. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time: a player whose pace held to the end would finish in pace times the reference's time. The finishing bands need the whole game (M5), so they are read early from the pace and reported, not gated. The crew manager's hands are off from 1:00, so it is read from what it removes from 1:00 to 2:00.", '');
  L.push('| Player | Share at 2:00 | Against the reference at 2:00 | Pace at the reference\'s 1:00 share | Pace at its 2:00 share | Removed 1:00 to 2:00, against the reference | Read early | Result |');
  L.push('|---|---|---|---|---|---|---|---|');
  const pct3 = (x: number): string => `${(x * 100).toFixed(2)}%`;
  const times = (x: number): string => `${x.toFixed(2)}x`;
  for (const model of players) {
    if (model === 'steady') continue;
    const rows = policyRows.filter((x) => x.model === model);
    const r60 = rows.map((x) => x.reach60).filter((x): x is number => x !== null).map((x) => x / 60);
    const r120 = rows.map((x) => x.reach120).filter((x): x is number => x !== null).map((x) => x / 120);
    const miss60 = rows.length - r60.length;
    const miss120 = rows.length - r120.length;
    const pv = policyPreview(model, rows);
    L.push(`| ${MODELS[model].label} | ${spread(rows.map((x) => x.s120), pct3)} | ${spread(rows.map((x) => x.vsRef), times)} | ${spread(r60, times)}${miss60 ? `; over ${(HORIZON_MIN / 60).toFixed(2)}x on ${miss60}` : ''} | ${spread(r120, times)}${miss120 ? `; over ${(HORIZON_MIN / 120).toFixed(2)}x on ${miss120}` : ''} | ${spread(rows.map((x) => x.after60), times)} | ${pv.text} | ${pv.pass ? 'met' : 'not met (reported)'} |`);
  }
  L.push('');

  // ---- perks: each built perk taken by at least one player (PACE-053); the whole game decides, so reported until M5
  const takers = new Map<string, Set<string>>();
  for (const perk of PERKS) if (!perk.planned) takers.set(perk.id, new Set());
  for (const r of all) for (const p of r.perks) takers.get(p.id)?.add(MODELS[r.model].label);
  const untaken = [...takers].filter(([, who]) => who.size === 0).map(([id]) => id);
  L.push('## Perks (to 2:00)', '');
  L.push(`Every built perk should be taken by at least one player of the matrix: a perk nobody takes is filler. Read over the whole game (M5), so reported, not gated: ${untaken.length === 0 ? '**every built perk was taken**' : `not taken by anyone yet: ${untaken.join(', ')}`}.`, '');
  L.push('| Perk | Stars | Taken by |');
  L.push('|---|---|---|');
  for (const [id, who] of takers) L.push(`| ${id} | ${PERKS.find((p) => p.id === id)!.price} | ${who.size === 0 ? '-' : [...who].join(', ')} |`);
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
  L.push('Why it was bought: *best*, the best payback on offer; *random*, the reference player\'s one purchase in five of anything affordable; *gate*, a certificate or a tool unlock it saved up for; *stuck*, the next certificate when no certified zone had work left.', '');
  L.push('| Time | Item | Kind | Level | Price | Payback at purchase | Why |');
  L.push('|---|---|---|---|---|---|---|');
  for (const p of house.purchases) {
    const item = CATALOG[CATALOG_INDEX.get(p.item)!];
    const pb = item.kind === 'cert' ? 'gate' : p.payback === null ? 'n/a' : Number.isFinite(p.payback) ? fmtMin(p.payback) : 'no gain measured';
    L.push(`| ${fmtMin(p.tick / 60)} | ${p.item} | ${item.kind} | ${p.level} | ${usd(priceMc(item, p.level))} | ${pb} | ${p.why} |`);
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
  console.log(`balance: ${all.length} runs of ${HORIZON_MIN} min in ${((performance.now() - t0) / 1000).toFixed(1)} s; ${failed ? failed + ' gated band result(s) missed' : 'every gated band met on every seed'}; wrote docs/BALANCE.md and docs/balance/*.csv`);
  process.exit(failed ? 1 : 0);
}

if (process.argv.includes('--quick')) quick();
else await matrix();
