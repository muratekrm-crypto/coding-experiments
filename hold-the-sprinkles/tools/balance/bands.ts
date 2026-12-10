// The pacing and balance bands (docs/SPEC.md, "Pacing and balance bands"),
// measured on the runs of the model players. A band is either a gate (the
// balance run fails when it is missed) or reported (shown in the report with its
// result, not yet enforced because a system it depends on is not built).
//
// The bands are a fixed yardstick. Change a limit only to correct a plain error
// and record why in docs/DECISIONS.md.

import { CATALOG_INDEX, CATALOG } from '../../src/content/catalog.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { LATER_PURPOSE, laterPurpose } from './design.ts';
import type { RunResult } from './sim-run.ts';

export interface BandResult {
  id: string;
  /** What the band asks, in words. */
  text: string;
  /** Measured value, formatted. */
  value: string;
  pass: boolean;
  gate: boolean;
}

const MIN = 60;

function fmtSecs(s: number | null): string {
  if (s === null) return 'never';
  if (s < 120) return `${s.toFixed(1)} s`;
  return fmtClock(s);
}

/** Minutes and seconds, rounded to the second first (959.7 s is 16:00, not 15:60). */
export function fmtClock(secs: number): string {
  const t = Math.round(secs);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

function pct(x: number): string {
  return `${(x * 100).toFixed(3)}%`;
}

export function median(xs: number[]): number {
  if (xs.length === 0) return NaN;
  const a = [...xs].sort((p, q) => p - q);
  const h = a.length >> 1;
  return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2;
}

/** Purchases made in [from, to) seconds. */
function buysBetween(r: RunResult, from: number, to: number): number {
  let n = 0;
  for (const p of r.purchases) if (p.tick / 60 >= from && p.tick / 60 < to) n++;
  return n;
}

/** The lowest share of removal by the player's own tools over any 30-minute window (minute resolution). */
export function playerShareMin(r: RunResult): { min: number; at: number } {
  const player = [0];
  const total = [0];
  for (const s of r.samples) {
    player.push(s.removedPlayer);
    total.push(s.removedPlayer + s.removedCrew);
  }
  let min = 1;
  let at = 0;
  for (let a = 0; a + 30 < player.length; a++) {
    const dt = total[a + 30] - total[a];
    if (dt <= 0) continue;
    const share = (player[a + 30] - player[a]) / dt;
    if (share < min) {
      min = share;
      at = a;
    }
  }
  return { min, at };
}

/** Gaps between consecutive purchases, in seconds, grouped by when the earlier purchase was made. */
export function purchaseGaps(r: RunResult, from: number, to: number): number[] {
  const ts = r.purchases.map((p) => p.tick / 60).sort((a, b) => a - b);
  const out: number[] = [];
  for (let i = 1; i < ts.length; i++) if (ts[i - 1] >= from && ts[i - 1] < to) out.push(ts[i] - ts[i - 1]);
  return out;
}

/** Gaps between beats (something new), from the start of the shift. */
export function beatGaps(r: RunResult): number[] {
  const ts = [0, ...r.beats.map((b) => b.t)].sort((a, b) => a - b);
  const out: number[] = [];
  for (let i = 1; i < ts.length; i++) out.push(ts[i] - ts[i - 1]);
  out.push(r.secs - ts[ts.length - 1]);
  return out;
}

/** Paybacks (seconds) at purchase for levels that change a rate or a value (gates and convenience left out). */
export function paybacks(r: RunResult, later = false): { t: number; item: string; level: number; s: number }[] {
  const out: { t: number; item: string; level: number; s: number }[] = [];
  for (const p of r.purchases) {
    const item = CATALOG[CATALOG_INDEX.get(p.item)!];
    // the brief's band covers levels that change a rate or a value (friction levels save time: D107)
    if (item.kind !== 'rate' && item.kind !== 'value') continue;
    if (p.payback === null) continue;
    // levels whose purpose comes with a later milestone are judged then (D107)
    if (laterPurpose(p.item, p.level) !== later) continue;
    out.push({ t: p.tick / 60, item: p.item, level: p.level, s: p.payback });
  }
  return out;
}

/** The payback bands (D107): what the brief asks of the levels that change a rate or a value. */
export function paybackBands(r: RunResult): BandResult[] {
  const out: BandResult[] = [];
  const pb = paybacks(r);
  const lo = pb.length ? Math.min(...pb.map((p) => p.s)) : NaN;
  out.push({ id: 'payback.min', text: 'no payback under 20 s at purchase', value: fmtSecs(lo), pass: !(lo < 20), gate: true });
  // "a minute or two at the start": the first five minutes, while everything earned so far is
  // still only a few minutes of income (the brief's own arithmetic; D108)
  const start = median(pb.filter((p) => p.t < 5 * MIN).map((p) => p.s));
  out.push({ id: 'payback.start', text: 'median payback a minute or two at the start (first 5 minutes)', value: fmtSecs(start), pass: start <= 2 * MIN, gate: true });
  // half-hour medians: rising smoothly (never more than a fifth below the highest so far), at most about 40 minutes
  const halves: string[] = [];
  const meds: number[] = [];
  let outliers = 0;
  const worst: string[] = [];
  // half-hours the run covers in full (a run to 2:02 has four; the stub after them is no half hour)
  for (let h = 0; (h + 1) * 30 * MIN <= r.secs; h++) {
    const inHalf = pb.filter((p) => p.t >= h * 30 * MIN && p.t < (h + 1) * 30 * MIN);
    const med = median(inHalf.map((p) => p.s));
    if (!Number.isFinite(med)) continue;
    meds.push(med);
    halves.push(`${h * 30}-${(h + 1) * 30}: ${fmtClock(med)}`);
    for (const p of inHalf) {
      if (p.s <= 3 * med) continue;
      outliers++;
      worst.push(`${p.item} ${p.level} at ${fmtClock(p.t)} ${p.s === Infinity ? 'never' : (p.s / med).toFixed(1) + 'x'}`);
    }
  }
  let smooth = true;
  let high = 0;
  for (const m of meds) {
    if (m < 0.8 * high) smooth = false;
    high = Math.max(high, m);
  }
  out.push({ id: 'payback.rise', text: 'median payback rises smoothly by half hour, to no more than about 40 minutes', value: halves.join('; ') || 'n/a', pass: smooth && high <= 44 * MIN, gate: true });
  out.push({
    id: 'payback.outliers',
    text: 'no level over 3x the median payback of its half hour',
    value: `${outliers} of ${pb.length}${worst.length ? ': ' + worst.slice(0, 6).join(', ') + (worst.length > 6 ? ', ...' : '') : ''}`,
    pass: outliers === 0,
    gate: true,
  });
  const later = paybacks(r, true);
  const why = [...new Set(LATER_PURPOSE.map((x) => `${x.why}, ${x.until.toUpperCase()}`))].join('; ');
  out.push({ id: 'payback.later', text: `levels whose purpose comes later are not judged yet (${why})`, value: `${later.length} bought`, pass: true, gate: false });
  return out;
}

/** Every band for one run of the reference (steady) player. */
export function steadyBands(r: RunResult): BandResult[] {
  const f = r.firsts;
  const out: BandResult[] = [];
  const first = (id: string, text: string, key: string, limit: number, gate = true): void => {
    const v = f[key];
    out.push({ id, text, value: fmtSecs(v), pass: v !== null && v <= limit, gate });
  };
  first('first.pluck', 'first sprinkle plucked within 10 s', 'pluck', 10);
  first('first.sale', 'first sale within 60 s', 'sale', 60);
  first('first.purchase', 'first purchase within 2 min', 'purchase', 2 * MIN);
  first('first.brush', 'the brush within 5 min', 'brush', 5 * MIN);
  first('first.tile', 'first tile finished within 6 min', 'tile', 6 * MIN);
  const b10 = buysBetween(r, 0, 10 * MIN);
  out.push({ id: 'buys.10', text: 'at least 8 purchases by minute 10', value: String(b10), pass: b10 >= 8, gate: true });
  const b30 = buysBetween(r, 0, 30 * MIN);
  out.push({ id: 'buys.30', text: 'at least 25 purchases by minute 30', value: String(b30), pass: b30 >= 25, gate: true });
  // "by about minute 20": read as no later than 22:00 (D50)
  first('first.inlet', 'first tube inlet placed by about minute 20 (22:00)', 'inlet', 22 * MIN);
  first('first.cert2', 'zone 2 certificate by about minute 20 (22:00)', 'cert2', 22 * MIN);
  const crew = f.crew;
  out.push({ id: 'first.crew', text: 'first crew placed between minutes 18 and 30', value: fmtSecs(crew), pass: crew !== null && crew >= 18 * MIN && crew <= 30 * MIN, gate: true });
  const s30 = r.share[30];
  if (s30 !== undefined) out.push({ id: 'share.0:30', text: 'share removed at 0:30 between 0.1% and 0.3%', value: pct(s30), pass: s30 >= 0.001 && s30 <= 0.003, gate: true });
  const s60 = r.share[60];
  if (s60 !== undefined) out.push({ id: 'share.1:00', text: 'share removed at 1:00 between 0.6% and 1.6%', value: pct(s60), pass: s60 >= 0.006 && s60 <= 0.016, gate: true });
  const s120 = r.share[120];
  if (s120 !== undefined) out.push({ id: 'share.2:00', text: 'share removed at 2:00 between 4% and 10%', value: pct(s120), pass: s120 >= 0.04 && s120 <= 0.1, gate: true });
  const ps = playerShareMin(r);
  out.push({ id: 'player.share', text: "player's own work at least 40% of removal in every 30-minute window", value: `${(ps.min * 100).toFixed(1)}% (from ${ps.at} min)`, pass: ps.min >= 0.4, gate: true });

  // purchase cadence: gated over the horizon of the run (everything it measures exists)
  const g1 = purchaseGaps(r, 0, 30 * MIN);
  const m1 = median(g1);
  out.push({ id: 'cadence.0-30', text: 'median gap between purchases 60 s or less in the first 30 minutes', value: `${m1.toFixed(0)} s`, pass: m1 <= 60, gate: true });
  const g2 = purchaseGaps(r, 30 * MIN, r.secs);
  const m2 = median(g2);
  out.push({ id: 'cadence.30+', text: 'median gap between purchases 90 s or less from 0:30', value: `${m2.toFixed(0)} s`, pass: m2 <= 90, gate: true });
  const gmax = Math.max(...purchaseGaps(r, 0, r.secs));
  out.push({ id: 'cadence.max', text: 'no gap between purchases longer than 4 minutes', value: fmtSecs(gmax), pass: gmax <= 240, gate: true });
  // reported: novelty, tool jumps, rising removal
  const bg = beatGaps(r);
  const bm = median(bg);
  const bx = Math.max(...bg);
  out.push({ id: 'novelty.median', text: 'something new: median gap 8 minutes or less', value: fmtSecs(bm), pass: bm <= 8 * MIN, gate: false });
  out.push({ id: 'novelty.max', text: 'something new: no gap longer than 15 minutes', value: fmtSecs(bx), pass: bx <= 15 * MIN, gate: false });
  // payback: gated from M3 (D93, D107)
  out.push(...paybackBands(r));
  // a new tool opens ahead of the old one (D36): the player's own removal in the
  // five minutes before the unlock against five minutes starting two minutes after
  const player = [0, ...r.samples.map((s) => s.removedPlayer)];
  const rate = (a: number, b: number): number => (a < 0 || b >= player.length ? NaN : (player[b] - player[a]) / ((b - a) * 60));
  const ahead: string[] = [];
  let aheadOk = true;
  for (const [key, name] of [['brush', 'brush'], ['scraper', 'scraper'], ['vac', 'vac'], ['ride', 'Glazier']] as const) {
    const t = r.firsts[key];
    if (t === null) continue;
    const m = Math.floor(t / 60);
    const ratio = rate(m + 2, m + 7) / rate(Math.max(0, m - 5), m);
    if (!Number.isFinite(ratio)) continue;
    ahead.push(`${name} ${ratio.toFixed(2)}x`);
    if (ratio < 1.3) aheadOk = false;
  }
  out.push({ id: 'tool.ahead', text: 'a new tool opens about 1.5x ahead of the old one (delivered rate)', value: ahead.join(', ') || 'n/a', pass: aheadOk, gate: false });
  // removal rate over ten-minute windows keeps rising
  const removed = [0, ...r.samples.map((s) => TOTAL_SPRINKLES - s.remaining)];
  const rates: number[] = [];
  for (let a = 0; a + 10 < removed.length; a += 10) rates.push((removed[a + 10] - removed[a]) / 600);
  let rising = true;
  for (let i = 1; i < rates.length; i++) if (rates[i] < rates[i - 1]) rising = false;
  out.push({ id: 'removal.rising', text: 'removal rate rises from each ten-minute window to the next', value: rates.map((x) => x.toFixed(1)).join(' < ') + ' /s', pass: rising, gate: false });
  return out;
}
