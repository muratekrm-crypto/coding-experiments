// The payback estimate: what a catalog level would add to income, judged from
// the player's own last two minutes of play. The catalog card shows it ("pays
// for itself in about 1 min 40 s") and the balance policies decide with it, so
// the reference player buys by the same numbers a person sees.
//
// The model: in the window the player spent time working with each tool,
// walking, pouring, waiting with a full pouch and idling, and earned V. A level
// that makes one of those faster does the same work in less time; the income
// gain is V/T' - V/T. Value levels scale the money directly. Crew levels add
// their own rate. Certificates are gates and have no payback; convenience
// levels state the share of time they save (`worth` in the catalog).

import { CATALOG, priceMc } from '../content/catalog.ts';
import { TOOL_BRUSH, TOOL_RIDE, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../content/tools.ts';
import type { Derived, StatKey } from '../content/stats.ts';
import { colonyCap, deriveStats, topCertified } from './catalog.ts';
import { DENSITY } from './geom.ts';
import { recent, type Window } from './history.ts';
import { pourSpeed } from './inlets.ts';
import { ACT_FULL, ACT_POUR, ACT_WALK, G_ANTS, G_BOTS, G_COUNT, G_FLIES, G_HAND, G_POSTS, G_TOOLS, H_ACT, H_REM, H_TOOL, H_VAL, type Sim } from './state.ts';
import { TOOL_TUNING } from '../content/tools.ts';

/** The payback window: the player's own last two minutes. */
export const PAYBACK_WINDOW = 120;
/** Below this much play there is not enough to judge from. */
export const PAYBACK_MIN_SECS = 10;
/** Brush discs overlap a little however they are placed; area tools are judged with it. */
const DISC_COVER = 0.85;

/** Expected sprinkles within radius r on untouched frosting. */
function expectedIn(r: number): number {
  return Math.PI * r * r * DENSITY;
}

/** Raw rate of a tool (sprinkles a second while it works) for a set of stats. */
export function rawRate(tool: number, d: Derived): number {
  switch (tool) {
    case TOOL_TWEEZERS: {
      const k = Math.max(1, Math.round(d.multiPluck));
      const catch_ = k > 1 ? d.snapRadius + TOOL_TUNING.multiPluckExtra : d.snapRadius;
      return d.pluckRate * Math.min(k, Math.max(1, expectedIn(catch_)));
    }
    case TOOL_BRUSH:
      return d.brushUnlocked >= 1 ? d.brushRate * expectedIn(d.brushRadius) * DISC_COVER : 0;
    case TOOL_SCRAPER:
      return d.scraperUnlocked >= 1 ? d.bladeWidth * d.pushSpeed * DENSITY : 0;
    case TOOL_VAC:
      // suction is the limit: swept at walking pace the cone takes in more than it can pull
      return d.vacUnlocked >= 1 ? d.vacSuction : 0;
    case TOOL_RIDE:
      // the deck clears what it drives over: width x speed x density
      return d.rideUnlocked >= 1 ? d.deckWidth * d.rideSpeed * DENSITY : 0;
    default:
      return 0;
  }
}

const _w: Window = { secs: 0, c: new Float64Array(64) };
const _next = {} as Derived;

/**
 * Income a level would add, in mc a second, judged from the window; null for
 * certificates and rows that are not built. Zero means "no change to what you
 * have been doing lately".
 */
export function estimateGain(sim: Sim, idx: number, w?: Window): number | null {
  const item = CATALOG[idx];
  if (item.planned || item.kind === 'cert' || !item.stat || !item.values) return null;
  const lv = sim.s.levels[idx];
  if (lv >= item.values.length) return null;
  const win = w ?? recent(sim, PAYBACK_WINDOW, _w);
  const T = win.secs;
  if (T < PAYBACK_MIN_SECS) return null;
  const c = win.c;
  const d = sim.d;
  // the stats after buying
  const levels = sim.s.levels.slice();
  levels[idx] = lv + 1;
  deriveStats(levels, _next);
  const n = _next;

  const vHand = c[H_VAL + G_HAND];
  const vYou = vHand + c[H_VAL + G_TOOLS];
  let vAll = 0;
  for (let g = 0; g < G_COUNT; g++) vAll += c[H_VAL + g];
  const vAnts = c[H_VAL + G_ANTS];
  const nAnts = c[H_REM + G_ANTS];
  const vCrew = vAnts + c[H_VAL + G_BOTS] + c[H_VAL + G_POSTS] + c[H_VAL + G_FLIES];
  const secs = (k: number): number => c[H_ACT + k] / 60;
  const tool = (k: number): number => c[H_TOOL + k] / 60;
  /** Income gained when the player's same work takes `saved` seconds less. */
  const timeGain = (saved: number): number => {
    if (saved <= 0 || vYou <= 0) return 0;
    const t2 = Math.max(T * 0.1, T - saved);
    return vYou / t2 - vYou / T;
  };
  const stat: StatKey = item.stat;
  const frontierValue = sim.valTool[topCertified(sim)];

  switch (stat) {
    case 'pluckRate':
    case 'multiPluck':
    case 'snapRadius': {
      if (item.kind === 'convenience') return (item.worth ?? 0) * (vHand / T);
      const r0 = rawRate(TOOL_TWEEZERS, d);
      const r1 = rawRate(TOOL_TWEEZERS, n);
      return timeGain(tool(TOOL_TWEEZERS) * (1 - r0 / r1));
    }
    case 'brushRadius':
    case 'brushRate':
      return timeGain(tool(TOOL_BRUSH) * (1 - rawRate(TOOL_BRUSH, d) / rawRate(TOOL_BRUSH, n)));
    case 'bladeWidth':
    case 'pushSpeed':
      return timeGain(tool(TOOL_SCRAPER) * (1 - rawRate(TOOL_SCRAPER, d) / rawRate(TOOL_SCRAPER, n)));
    case 'brushUnlocked':
    case 'scraperUnlocked': {
      // a new tool: judged against the tool used most in the window, at the same skill
      const t = stat === 'brushUnlocked' ? TOOL_BRUSH : TOOL_SCRAPER;
      let main = TOOL_TWEEZERS;
      for (let k = 0; k < 6; k++) if (tool(k) > tool(main)) main = k;
      const rMain = rawRate(main, d);
      const rNew = rawRate(t, n);
      if (rNew <= rMain) return 0;
      return timeGain(tool(main) * (1 - rMain / rNew));
    }
    case 'pouchCap': {
      const ratio = d.pouchCap / n.pouchCap;
      return timeGain((secs(ACT_WALK) + secs(ACT_FULL)) * (1 - ratio));
    }
    case 'pourRate':
    case 'inletIntake':
    case 'instantDeposit': {
      const s0 = pourSpeed(sim);
      const s1 = n.instantDeposit >= 1 ? Infinity : n.inletIntake > 0 ? Math.min(n.pourRate, n.inletIntake) : n.pourRate;
      if (s1 <= s0) return 0;
      return timeGain(secs(ACT_POUR) * (1 - (s1 === Infinity ? 0 : s0 / s1)));
    }
    case 'walkSpeed':
    case 'sprintMult': {
      const v0 = d.walkSpeed * d.sprintMult;
      const v1 = n.walkSpeed * n.sprintMult;
      return timeGain(secs(ACT_WALK) * (1 - v0 / v1));
    }
    case 'inletPermits':
      // an inlet near the work cuts the walk back; each further one cuts less
      return timeGain(secs(ACT_WALK) * (0.5 / (1 + 0.5 * d.inletPermits)));
    case 'raiseMult':
      return (vAll / T) * (n.raiseMult / d.raiseMult - 1);
    case 'handPremium':
      return (vHand / T) * (n.handPremium / d.handPremium - 1);
    case 'tileBonus':
      return (vAll / T) * ((n.tileBonus - d.tileBonus) / (1 + d.tileBonus));
    case 'zoneBonus':
      return (vAll / T) * (n.zoneBonus - d.zoneBonus) * 0.5;
    case 'antsUnlocked':
      return n.antRate * frontierValue;
    case 'antColonies': {
      const per = nAnts > 0 ? vAnts / nAnts : frontierValue;
      return (colonyCap(n) - colonyCap(d)) * n.antRate * per;
    }
    case 'antRate': {
      const placed = Math.max(1, sim.s.colonies.length);
      const per = nAnts > 0 ? vAnts / nAnts : frontierValue;
      const util = nAnts > 0 ? Math.min(1, nAnts / (placed * d.antRate * T)) : 1;
      return placed * (n.antRate - d.antRate) * per * util;
    }
    default:
      if (item.kind === 'convenience') return (item.worth ?? 0) * ((vYou + vCrew) / T);
      return 0;
  }
}

/** Seconds a level takes to pay for itself; Infinity with no gain, null for gates. */
export function paybackSeconds(sim: Sim, idx: number, w?: Window): number | null {
  const g = estimateGain(sim, idx, w);
  if (g === null) return null;
  const lv = sim.s.levels[idx];
  const price = priceMc(CATALOG[idx], lv + 1);
  return g > 0 ? price / g : Infinity;
}
