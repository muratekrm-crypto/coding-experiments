// Tuning aid: fit catalog prices to the plan's target purchase times.
// Not part of the check pipeline; it only prints suggestions.
//
// Each round plays the reference (steady) model player on a few seeds with the
// prices so far, sees when each level is really bought, and moves each price
// by how far its purchase landed from the target: income grows by about e
// every ten minutes in the first hour and more slowly later (tauAt), so a
// level bought D minutes late gets cheaper by about exp(-D/tau) (damped).
// Levels planned after the end of the shortest run (the horizon, or the
// finish: a run stops at the bell) are left alone unless they are bought
// early. The result is rounded to menu
// numbers and made to rise along every path, then played once more. The game
// is chaotic (a cheaper certificate moves every later purchase), so the steps
// shrink each round and the prices of the best round are kept, not the last.
//
// With HTS_FIT_MODE=payback, rate, value and capacity levels are fitted to a
// payback instead of a time (design.ts paybackTarget, D107). The reference
// player buys whatever it can afford, so a level is a poor buy whenever it is
// bought unless it is a fair one from the minute it opens: each level is moved
// toward the price at which it would pay for itself in HTS_FIT_KAPPA (1.5)
// times the target payback, judged on the best gain the payback estimate gives
// it in its first five minutes on offer (a level that opens with its tool has
// no use of the tool in the window yet). A level bought in the same minute it
// opened is moved by how far its payback at purchase was from the target
// instead. These steps are near full (PAY_DAMP): the target is measured, not
// inferred from timing. Gates
// (unlocks, certificates) and stated-worth rows keep their planned times. The
// late tweezers, the multi-pluck and the hand premium are fitted like any rate
// or value level: the band judges them too (D198).
//
//   node tools/balance/fit.ts [rounds] [minutes] [seeds,comma,separated]
//   (writes the fitted prices as JSON to the path in HTS_FIT_OUT if set;
//   HTS_FIT_FROM=<minute> leaves levels planned before that minute alone;
//   HTS_FIT_TIME_FROM=<minute> fits levels planned from that minute to their times)

import './override.ts';
import './unplan.ts';
import { writeFileSync } from 'node:fs';
import { CATALOG, CATALOG_INDEX, levelCount } from '../../src/content/catalog.ts';
import { estimateGain, requirementsMet } from '../../src/sim/index.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { PLAN, nice, paybackTarget } from './design.ts';
import { runModel } from './sim-run.ts';

const rounds = Number(process.argv[2] ?? 12);
const mins = Number(process.argv[3] ?? 62);
const seeds = (process.argv[4] ?? `${HOUSE_SEED},11,22`).split(',').map(Number);
const DAMP = 0.6;
/** Items whose price is held (their timing comes from a requirement, not their price). */
const FIXED = new Set((process.env.HTS_FIT_FIXED ?? '').split(',').filter(Boolean));
/**
 * Minutes in which the reference player's income grows by e around minute t:
 * about ten in the first hour (M2), about 15 at 2:00, 20 at 3:00 and 25 at
 * 4:00 on the whole-game runs (M5, D158).
 */
function tauAt(t: number): number {
  return Math.max(10, 10 + (t - 60) / 12);
}
/** Minutes at which each seed's last run ended (the horizon, or the bell). */
let ends: number[] = [];
/** Levels planned before this minute keep their prices (they are still reported). */
const FROM = Number(process.env.HTS_FIT_FROM ?? 0);
const BY_PAYBACK = process.env.HTS_FIT_MODE === 'payback';
/** How many target paybacks a level costs at its opening (above 1: not bought the instant it opens). */
const KAPPA = Number(process.env.HTS_FIT_KAPPA ?? 1.5);
/** Share of the way a payback level's price moves each round. */
const PAY_DAMP = 0.85;
/**
 * HTS_FIT_AT=buy: a payback level is moved by how far its payback at purchase was from KAPPA
 * times the target, wherever it was bought (a fixed point: fair at the minute it is bought),
 * instead of toward the price that is fair at its opening; a level not bought falls back on
 * the opening rule, then on its time.
 */
const AT_BUY = process.env.HTS_FIT_AT === 'buy';
/** Minutes on offer over which a level's gain is judged. */
const OPEN_MINUTES = 5;

/**
 * Levels planned at or after this minute are fitted to their planned time even in payback mode
 * (HTS_FIT_TIME_FROM). A payback level is priced to be fair the minute it opens, so it is bought
 * soon after: the late crew and ride levels, opened in the second hour, would all be bought by
 * then, and the last hour would have little left to buy (D159).
 */
const TIME_FROM = Number(process.env.HTS_FIT_TIME_FROM ?? Infinity);

/** Is this level fitted to a payback (rather than a time)? */
/** Items priced by payback whatever their planned times (HTS_FIT_PAY, comma-separated ids). */
const PAY_IDS = new Set((process.env.HTS_FIT_PAY ?? '').split(',').filter(Boolean));
function byPayback(kind: string, id: string, level: number): boolean {
  if (!BY_PAYBACK || (kind !== 'rate' && kind !== 'value')) return false;
  if (PAY_IDS.has(id)) return true;
  const t = target.get(id)?.[level - 1];
  return t === undefined || t < TIME_FROM;
}

const target = new Map<string, number[]>();
for (const r of PLAN) target.set(r.id, r.t);

function prices(id: string): number[] {
  return CATALOG[CATALOG_INDEX.get(id)!].price as number[];
}

interface Seen {
  t: number[];
  /** log(payback at purchase / target payback at that minute), finite paybacks only. */
  x: number[];
  /** The price in dollars that would be fair at its opening (KAPPA target paybacks of its gain then), per seed. */
  fair: number[];
}

function play(): Map<string, Seen> {
  const seen = new Map<string, Seen>();
  const get = (key: string): Seen => {
    let e = seen.get(key);
    if (!e) seen.set(key, (e = { t: [], x: [], fair: [] }));
    return e;
  };
  ends = [];
  for (const seed of seeds) {
    // each payback level's first minutes on offer: when it opened and the gains the estimate gave it
    const opened = new Map<string, { t: number; g: number[] }>();
    const r = runModel(seed, 'steady', mins * 60, (sim) => {
      if (!BY_PAYBACK) return;
      const minute = sim.s.tick / 3600;
      for (let i = 0; i < CATALOG.length; i++) {
        const item = CATALOG[i];
        if (item.planned) continue;
        const lv = sim.s.levels[i];
        if (lv >= levelCount(item) || !byPayback(item.kind, item.id, lv + 1) || !requirementsMet(sim, item)) continue;
        const key = `${item.id}#${lv + 1}`;
        let o = opened.get(key);
        if (!o) opened.set(key, (o = { t: minute, g: [] }));
        if (o.g.length < OPEN_MINUTES) {
          const g = estimateGain(sim, i);
          if (g !== null) o.g.push(g);
        }
      }
    });
    ends.push(r.secs / 60);
    for (const [key, o] of opened) {
      const g = o.g.length ? Math.max(...o.g) : 0;
      if (g > 0) get(key).fair.push((KAPPA * paybackTarget(o.t) * g) / 100_000);
    }
    for (const p of r.purchases) {
      const e = get(`${p.item}#${p.level}`);
      e.t.push(p.tick / 3600);
      if (p.payback !== null && Number.isFinite(p.payback) && p.payback > 0) e.x.push(Math.log(p.payback / paybackTarget(p.tick / 3600)));
    }
  }
  return seen;
}

function report(seen: Map<string, Seen>, label: string): number {
  const end = Math.min(...ends);
  let err = 0;
  let n = 0;
  let perr = 0;
  let pn = 0;
  let over = 0;
  const lines: string[] = [];
  for (const item of CATALOG) {
    if (item.planned) continue;
    const t = target.get(item.id);
    if (!t) continue;
    for (let k = 0; k < item.price.length; k++) {
      const want = t[k];
      if (byPayback(item.kind, item.id, k + 1)) {
        const e = seen.get(`${item.id}#${k + 1}`);
        if (!e || e.x.length === 0) continue;
        const x = e.x.reduce((a, b) => a + b, 0) / e.x.length;
        perr += x * x;
        pn++;
        for (const v of e.x) if (v > Math.log(3)) over++;
        const got = e.t.reduce((a, b) => a + b, 0) / e.t.length;
        lines.push(`${(item.id + ' ' + (k + 1)).padEnd(20)} payback x${Math.exp(x).toFixed(2).padStart(6)} of target at ${got.toFixed(1).padStart(5)} min $${item.price[k]}`);
        continue;
      }
      const e = seen.get(`${item.id}#${k + 1}`);
      if (want > end && !e) continue;
      const got = e ? e.t.reduce((a, b) => a + b, 0) / e.t.length : null;
      const missing = e ? seeds.length - e.t.length : seeds.length;
      const d = (got === null ? end - want + 5 : got - want) / (tauAt(want) / 10);
      err += d * d;
      n++;
      lines.push(`${(item.id + ' ' + (k + 1)).padEnd(20)} want ${String(want).padStart(5)} got ${got === null ? '  -  ' : got.toFixed(1).padStart(5)}${missing ? ` (missing ${missing})` : ''} $${item.price[k]}`);
    }
  }
  const rms = Math.sqrt(err / Math.max(1, n));
  const prms = Math.sqrt(perr / Math.max(1, pn));
  if (BY_PAYBACK) {
    console.log(`${label}: rms ${rms.toFixed(2)} min over ${n} timed levels; payback rms x${Math.exp(prms).toFixed(2)} over ${pn} levels, ${over} buys over 3x target; runs ended ${ends.map((x) => x.toFixed(0)).join(', ')} min`);
  } else console.log(`${label}: rms ${rms.toFixed(2)} min over ${n} levels; runs ended ${ends.map((x) => x.toFixed(0)).join(', ')} min`);
  if (label === 'tidied') console.log(lines.join('\n'));
  // one score: a level ten minutes off its time (more later: tauAt) weighs as much as a payback e times off its target
  return BY_PAYBACK ? rms / 10 + prms : rms;
}

function step(seen: Map<string, Seen>, damp: number): void {
  const end = Math.min(...ends);
  for (const item of CATALOG) {
    if (item.planned || FIXED.has(item.id)) continue;
    const t = target.get(item.id);
    if (!t) continue;
    const pr = prices(item.id);
    for (let k = 0; k < pr.length; k++) {
      const want = t[k];
      if (want < FROM) continue;
      const e = seen.get(`${item.id}#${k + 1}`);
      if (AT_BUY && byPayback(item.kind, item.id, k + 1) && e && e.x.length > 0) {
        // fair at the minute it is bought: KAPPA target paybacks at purchase
        const x = Math.max(-3, Math.min(3, e.x.reduce((a, b) => a + b, 0) / e.x.length - Math.log(KAPPA)));
        pr[k] = Math.max(0.01, pr[k] * Math.exp(-PAY_DAMP * x));
        continue;
      }
      if (byPayback(item.kind, item.id, k + 1) && e && e.fair.length > 0) {
        // toward the price that is fair from the minute it opens (geometric mean over the seeds)
        const fair = Math.exp(e.fair.reduce((a, b) => a + Math.log(b), 0) / e.fair.length);
        const step = Math.max(-3, Math.min(3, Math.log(fair / pr[k])));
        pr[k] = Math.max(0.01, pr[k] * Math.exp(PAY_DAMP * step));
        continue;
      }
      if (byPayback(item.kind, item.id, k + 1) && e && e.x.length > 0) {
        // bought the minute it opened: move the price by how far its payback was from the target
        const x = Math.max(-3, Math.min(3, e.x.reduce((a, b) => a + b, 0) / e.x.length));
        pr[k] = Math.max(0.01, pr[k] * Math.exp(-PAY_DAMP * x));
        continue;
      }
      let d: number;
      if (e && e.t.length === seeds.length) d = e.t.reduce((a, b) => a + b, 0) / e.t.length - want;
      else if (want <= end - 2) d = Math.max(3, end - want);
      else if (e) d = e.t.reduce((a, b) => a + b, 0) / e.t.length - want; // early buy of a late level
      else continue;
      if (want > end && d > 0) continue;
      const x = Math.max(-1, Math.min(1, d / tauAt(want)));
      pr[k] = Math.max(BY_PAYBACK ? 0.01 : 0.25, pr[k] * Math.exp(-damp * x));
    }
  }
}

/** Prices rise inside each item and from a required level to what it opens (and are menu numbers when rounding). */
function floors(round: boolean): void {
  for (let pass = 0; pass < 4; pass++) {
    for (const item of CATALOG) {
      const pr = item.price as number[];
      if (round) for (let k = 0; k < pr.length; k++) pr[k] = Math.max(BY_PAYBACK ? 0.01 : 0.25, nice(pr[k]));
      if (item.requires) {
        let floor = 0;
        for (const [id, lv] of item.requires) floor = Math.max(floor, prices(id)[lv - 1]);
        if (pr[0] < floor) pr[0] = floor;
      }
      for (const [from, [id, lv]] of item.needsFrom ?? []) pr[from - 1] = Math.max(pr[from - 1], prices(id)[lv - 1]);
      for (let k = 1; k < pr.length; k++) if (pr[k] <= pr[k - 1]) pr[k] = round ? nextNice(pr[k - 1]) : pr[k - 1] * 1.05;
    }
  }
}

function nextNice(p: number): number {
  let x = p;
  for (let f = 1.05; x <= p; f += 0.05) x = nice(p * f);
  return x;
}

function snapshot(): number[][] {
  return CATALOG.map((item) => [...item.price]);
}
function restore(snap: number[][]): void {
  CATALOG.forEach((item, i) => {
    const pr = item.price as number[];
    for (let k = 0; k < pr.length; k++) pr[k] = snap[i][k];
  });
}

let seen = play();
let best = report(seen, 'start');
console.log(`(scores: ${BY_PAYBACK ? 'timed rms / 10 + payback log rms' : 'timed rms'}; lower is better)`);
let bestSnap = snapshot();
for (let i = 1; i <= rounds; i++) {
  step(seen, DAMP * 0.9 ** (i - 1));
  floors(false);
  seen = play();
  const score = report(seen, `round ${i}`);
  if (score < best) {
    best = score;
    bestSnap = snapshot();
  }
}
restore(bestSnap);
console.log(`keeping the best round: score ${best.toFixed(2)}`);
floors(true);
seen = play();
report(seen, 'tidied');
const out: Record<string, number[]> = {};
for (const item of CATALOG) if (!item.planned) out[item.id] = [...item.price];
for (const [id, p] of Object.entries(out)) console.log(`${id.padEnd(18)} ${JSON.stringify(p)}`);
if (process.env.HTS_FIT_OUT) writeFileSync(process.env.HTS_FIT_OUT, JSON.stringify(out, null, 1));
