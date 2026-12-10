// What the model players buy. All three read the same numbers a person sees on
// the catalog cards (the payback estimate in src/sim/econ.ts); only the rule
// that turns them into a choice differs.
//
//  - steady: an affordable unlock or certificate first (that is what it saves
//    for); otherwise saves while one is under 90 s of income away; otherwise
//    the best payback among affordable items four times in five, and any
//    affordable item the fifth time.
//  - expert: always the best payback, saving up to 3 minutes of income for a
//    better buy. Certificates are judged by what the next zone's sprinkles add
//    at the current removal rate.
//  - casual: the cheapest affordable item.

import { CATALOG, CERT_ITEM, catalogIndex, levelCount, priceMc } from '../../src/content/catalog.ts';
import { ZONES } from '../../src/content/zones.ts';
import {
  G_COUNT,
  H_REM,
  H_VAL,
  PAYBACK_WINDOW,
  estimateGain,
  recent,
  requirementsMet,
  topCertified,
  type Sim,
  type Window,
} from '../../src/sim/index.ts';
import type { PolicyId } from './models.ts';

const CERT = catalogIndex(CERT_ITEM);

/** A small deterministic generator for the policies' coin flips (not the simulation's). */
export class Coin {
  private x: number;
  constructor(seed: number) {
    this.x = (seed ^ 0x2545f491) >>> 0 || 1;
  }
  next(): number {
    let x = this.x;
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    this.x = x;
    return x / 4294967296;
  }
}

export interface Choice {
  idx: number;
  /** Payback in seconds as estimated when it was bought (null for gates and unknowns). */
  payback: number | null;
}

/** Income over the window, mc a second (value of everything removed). */
export function incomeRate(w: Window): number {
  if (w.secs < 1) return 0;
  let v = 0;
  for (let g = 0; g < G_COUNT; g++) v += w.c[H_VAL + g];
  return v / w.secs;
}

function removalRate(w: Window): number {
  if (w.secs < 1) return 0;
  let n = 0;
  for (let g = 0; g < G_COUNT; g++) n += w.c[H_REM + g];
  return n / w.secs;
}

/** Items that can be bought now or later: built, not maxed, requirements met. */
function open(sim: Sim, idx: number): boolean {
  const item = CATALOG[idx];
  if (item.planned) return false;
  if (sim.s.levels[idx] >= levelCount(item)) return false;
  return requirementsMet(sim, item);
}

function price(sim: Sim, idx: number): number {
  return priceMc(CATALOG[idx], sim.s.levels[idx] + 1);
}

/** Gain in mc a second the policies credit an item with (certificates included). */
function gainOf(sim: Sim, idx: number, w: Window): number | null {
  if (idx === CERT) {
    const top = topCertified(sim);
    if (top >= ZONES.length) return null;
    return removalRate(w) * (sim.valTool[top + 1] - sim.valTool[top]);
  }
  return estimateGain(sim, idx, w);
}

const _w: Window = { secs: 0, c: new Float64Array(64) };

export class Policy {
  readonly id: PolicyId;
  private readonly coin: Coin;
  constructor(id: PolicyId, seed: number) {
    this.id = id;
    this.coin = new Coin(seed * 31 + id.length);
  }

  /**
   * The next purchase this player makes now, or null to stop (nothing it
   * wants is affordable, or it is saving). `extra` is money about to arrive
   * (the pouch being poured during this visit). `stuck` means no certified
   * zone has work left: the next certificate comes first.
   */
  next(sim: Sim, extra = 0, stuck = false): Choice | null {
    return this.decide(sim, sim.s.money, extra, stuck, () => this.coin.next());
  }

  /** Would this player buy something now if the pouch were already poured? (No coin is flipped.) */
  peek(sim: Sim, extra = 0): boolean {
    return this.decide(sim, sim.s.money + extra, 0, false, () => 0) !== null;
  }

  private decide(sim: Sim, money: number, extra: number, stuck: boolean, flip: () => number): Choice | null {
    const w = recent(sim, PAYBACK_WINDOW, _w);
    const items: number[] = [];
    for (let i = 0; i < CATALOG.length; i++) if (open(sim, i)) items.push(i);
    if (items.length === 0) return null;
    const affordable = items.filter((i) => price(sim, i) <= money);
    const pb = (i: number): number | null => {
      const g = gainOf(sim, i, w);
      if (g === null) return null;
      return g > 0 ? price(sim, i) / g : Infinity;
    };
    const choice = (i: number): Choice => ({ idx: i, payback: i === CERT ? null : pb(i) });
    if (stuck && affordable.includes(CERT)) return choice(CERT);

    if (this.id === 'casual') {
      if (affordable.length === 0) return null;
      let best = affordable[0];
      for (const i of affordable) if (price(sim, i) < price(sim, best)) best = i;
      return choice(best);
    }

    const income = incomeRate(w);
    if (this.id === 'steady') {
      const gates = items.filter((i) => CATALOG[i].kind === 'unlock' || CATALOG[i].kind === 'cert');
      const gateNow = gates.filter((i) => price(sim, i) <= money);
      if (gateNow.length > 0) {
        let best = gateNow[0];
        for (const i of gateNow) if (price(sim, i) < price(sim, best)) best = i;
        return choice(best);
      }
      for (const i of gates) if (price(sim, i) <= money + extra + income * 90) return null;
      const rest = affordable.filter((i) => CATALOG[i].kind !== 'unlock' && CATALOG[i].kind !== 'cert');
      if (rest.length === 0) return null;
      if (flip() < 0.8) return choice(bestPayback(rest, pb, sim));
      return choice(rest[Math.floor(flip() * rest.length)]);
    }

    // expert: the best payback among everything within three minutes of income
    const reach = money + extra + income * 180;
    const within = items.filter((i) => price(sim, i) <= reach);
    if (within.length === 0) return null;
    const best = bestPayback(within, (i) => (i === CERT ? certPayback(sim, w) : pb(i)), sim);
    if (price(sim, best) <= money) return choice(best);
    return null;
  }
}

function certPayback(sim: Sim, w: Window): number | null {
  const g = gainOf(sim, CERT, w);
  if (g === null) return null;
  return g > 0 ? price(sim, CERT) / g : Infinity;
}

/**
 * The payback in seconds the policies judge an item by (certificates as the
 * expert judges them), for the tests that pin the buying rules to the brief.
 */
export function policyPayback(sim: Sim, idx: number, w: Window): number | null {
  if (idx === CERT) return certPayback(sim, w);
  const g = gainOf(sim, idx, w);
  if (g === null) return null;
  return g > 0 ? price(sim, idx) / g : Infinity;
}

/** Catalog items the policies may consider now or later: built, not maxed, requirements met. */
export function openItems(sim: Sim): number[] {
  const out: number[] = [];
  for (let i = 0; i < CATALOG.length; i++) if (open(sim, i)) out.push(i);
  return out;
}

/** Lowest payback; unknown estimates count as no gain; ties go to the cheaper item. */
function bestPayback(items: number[], pb: (i: number) => number | null, sim: Sim): number {
  let best = items[0];
  let bestPb = Infinity;
  let bestPrice = Infinity;
  for (const i of items) {
    const p = pb(i) ?? Infinity;
    const c = price(sim, i);
    if (p < bestPb || (p === bestPb && c < bestPrice)) {
      best = i;
      bestPb = p;
      bestPrice = c;
    }
  }
  return best;
}
