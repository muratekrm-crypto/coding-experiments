// Tuning aid: fit catalog prices to the plan's target purchase times.
// Not part of the check pipeline; it only prints suggestions.
//
// Each round plays the reference (steady) model player on a few seeds with the
// prices so far, sees when each level is really bought, and moves each price
// by how far its purchase landed from the target: income grows by about e
// every ten minutes in the first hour, so a level bought D minutes late gets
// cheaper by about exp(-D/10) (damped). Levels planned after the horizon are
// left alone unless they are bought early. The result is rounded to menu
// numbers and made to rise along every path, then played once more. The game
// is chaotic (a cheaper certificate moves every later purchase), so the steps
// shrink each round and the prices of the best round are kept, not the last.
//
//   node tools/balance/fit.ts [rounds] [minutes] [seeds,comma,separated]
//   (writes the fitted prices as JSON to the path in HTS_FIT_OUT if set;
//   HTS_FIT_FROM=<minute> leaves levels planned before that minute alone)

import './override.ts';
import './unplan.ts';
import { writeFileSync } from 'node:fs';
import { CATALOG, CATALOG_INDEX } from '../../src/content/catalog.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { PLAN, nice } from './design.ts';
import { runModel } from './sim-run.ts';

const rounds = Number(process.argv[2] ?? 12);
const mins = Number(process.argv[3] ?? 62);
const seeds = (process.argv[4] ?? `${HOUSE_SEED},11,22`).split(',').map(Number);
const DAMP = 0.6;
/** Items whose price is held (their timing comes from a requirement, not their price). */
const FIXED = new Set((process.env.HTS_FIT_FIXED ?? '').split(',').filter(Boolean));
const TAU = 10;
/** Levels planned before this minute keep their prices (they are still reported). */
const FROM = Number(process.env.HTS_FIT_FROM ?? 0);

const target = new Map<string, number[]>();
for (const r of PLAN) target.set(r.id, r.t);

function prices(id: string): number[] {
  return CATALOG[CATALOG_INDEX.get(id)!].price as number[];
}

interface Seen {
  t: number[];
}

function play(): Map<string, Seen> {
  const seen = new Map<string, Seen>();
  for (const seed of seeds) {
    const r = runModel(seed, 'steady', mins * 60);
    for (const p of r.purchases) {
      const key = `${p.item}#${p.level}`;
      let e = seen.get(key);
      if (!e) seen.set(key, (e = { t: [] }));
      e.t.push(p.tick / 3600);
    }
  }
  return seen;
}

function report(seen: Map<string, Seen>, label: string): number {
  let err = 0;
  let n = 0;
  const lines: string[] = [];
  for (const item of CATALOG) {
    if (item.planned) continue;
    const t = target.get(item.id);
    if (!t) continue;
    for (let k = 0; k < item.price.length; k++) {
      const want = t[k];
      if (want > mins) continue;
      const e = seen.get(`${item.id}#${k + 1}`);
      const got = e ? e.t.reduce((a, b) => a + b, 0) / e.t.length : null;
      const missing = e ? seeds.length - e.t.length : seeds.length;
      const d = got === null ? mins - want + 5 : got - want;
      err += d * d;
      n++;
      lines.push(`${(item.id + ' ' + (k + 1)).padEnd(20)} want ${String(want).padStart(5)} got ${got === null ? '  -  ' : got.toFixed(1).padStart(5)}${missing ? ` (missing ${missing})` : ''} $${item.price[k]}`);
    }
  }
  const rms = Math.sqrt(err / Math.max(1, n));
  console.log(`${label}: rms ${rms.toFixed(2)} min over ${n} levels`);
  if (label === 'tidied') console.log(lines.join('\n'));
  return rms;
}

function step(seen: Map<string, Seen>, damp: number): void {
  for (const item of CATALOG) {
    if (item.planned || FIXED.has(item.id)) continue;
    const t = target.get(item.id);
    if (!t) continue;
    const pr = prices(item.id);
    for (let k = 0; k < pr.length; k++) {
      const want = t[k];
      if (want < FROM) continue;
      const e = seen.get(`${item.id}#${k + 1}`);
      let d: number;
      if (e && e.t.length === seeds.length) d = e.t.reduce((a, b) => a + b, 0) / e.t.length - want;
      else if (want <= mins - 2) d = Math.max(3, mins - want);
      else if (e) d = e.t.reduce((a, b) => a + b, 0) / e.t.length - want; // early buy of a late level
      else continue;
      if (want > mins && d > 0) continue;
      const x = Math.max(-1, Math.min(1, d / TAU));
      pr[k] = Math.max(0.25, pr[k] * Math.exp(-damp * x));
    }
  }
}

/** Prices rise inside each item and from a required level to what it opens (and are menu numbers when rounding). */
function floors(round: boolean): void {
  for (let pass = 0; pass < 4; pass++) {
    for (const item of CATALOG) {
      const pr = item.price as number[];
      if (round) for (let k = 0; k < pr.length; k++) pr[k] = Math.max(0.25, nice(pr[k]));
      if (item.requires) {
        let floor = 0;
        for (const [id, lv] of item.requires) floor = Math.max(floor, prices(id)[lv - 1]);
        if (pr[0] < floor) pr[0] = floor;
      }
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
let bestSnap = snapshot();
for (let i = 1; i <= rounds; i++) {
  step(seen, DAMP * 0.9 ** (i - 1));
  floors(false);
  seen = play();
  const rms = report(seen, `round ${i}`);
  if (rms < best) {
    best = rms;
    bestSnap = snapshot();
  }
}
restore(bestSnap);
console.log(`keeping the best round: rms ${best.toFixed(2)}`);
floors(true);
seen = play();
report(seen, 'tidied');
const out: Record<string, number[]> = {};
for (const item of CATALOG) if (!item.planned) out[item.id] = [...item.price];
for (const [id, p] of Object.entries(out)) console.log(`${id.padEnd(18)} ${JSON.stringify(p)}`);
if (process.env.HTS_FIT_OUT) writeFileSync(process.env.HTS_FIT_OUT, JSON.stringify(out, null, 1));
