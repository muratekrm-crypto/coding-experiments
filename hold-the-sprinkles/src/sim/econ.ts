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
// levels state the share of time they save (`worth` in the catalog), of all the
// work or of the part they help (the vac's reach helps the vac's). Levels whose
// worth is the player's own time (friction, the hookup) are estimated the same
// way for the policies, and the card shows the seconds a minute they save
// instead of a payback (savedPerMinute, D198).

import { CATALOG, priceMc, worthOf } from '../content/catalog.ts';
import { TOOL_BRUSH, TOOL_COUNT, TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../content/tools.ts';
import type { Derived, StatKey } from '../content/stats.ts';
import { BOT_TUNING, FLY_TUNING } from '../content/crew.ts';
import { botCap, colonyCap, deriveStats, postCap, topCertified } from './catalog.ts';
import { blockCenterU, blockCenterV, colonyIdle, flagIdle, nearestInletDist } from './crew.ts';
import { flagShare, followShare } from './swarm.ts';
import { DENSITY } from './geom.ts';
import { playWindow, recent, type Window } from './history.ts';
import { pourSpeed } from './inlets.ts';
import { placedPosts } from './place.ts';
import { ACT_FULL, ACT_IDLE, ACT_POUR, ACT_WALK, G_ANTS, G_BOTS, G_COUNT, G_FLIES, G_HAND, G_POSTS, G_TOOLS, H_ACT, H_REM, H_TOOL, H_VAL, HIST_LEN, HIST_TICKS, type Sim } from './state.ts';
import { TOOL_TUNING } from '../content/tools.ts';

/** The payback window: the player's own last two minutes of play (history.ts playWindow, D137). */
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
    case TOOL_FAN:
      // a gust clears its swath, length x width x density, once a cooldown
      return d.fanUnlocked >= 1 ? (d.gustLength * d.gustWidth * DENSITY) / d.fanCooldown : 0;
    default:
      return 0;
  }
}

/**
 * What a tool clears a second while it works, at the same skill: its raw rate,
 * less the width lane tools lose to overlap between lanes. For comparing one
 * tool with another (a new tool against the one in use).
 */
export function workRate(tool: number, d: Derived): number {
  const r = rawRate(tool, d);
  return tool === TOOL_SCRAPER || tool === TOOL_RIDE ? r * (1 - TOOL_TUNING.laneOverlap) : r;
}

/** The tools used on foot, the tweezers to the vac (the Glazier is ridden). */
const ON_FOOT: readonly number[] = [TOOL_TWEEZERS, TOOL_BRUSH, TOOL_SCRAPER, TOOL_VAC];

const _w: Window = { secs: 0, c: new Float64Array(64) };
const _ring: Window = { secs: 0, c: new Float64Array(64) };
/** The whole ring: the share of the shift spent at play is read over the last ten minutes. */
const SHARE_SECS = ((HIST_LEN - 1) * HIST_TICKS) / 60;

/**
 * The share of the shift lately spent at play (working, walking, pouring, waiting
 * with a full pouch) rather than standing still, over the last ten minutes; 1
 * before there is any history. A gain per second of play times this is a gain
 * per second of the shift (D137).
 */
export function playShare(sim: Sim): number {
  const w = recent(sim, SHARE_SECS, _ring);
  if (w.secs <= 0) return 1;
  return Math.max(0, 1 - w.c[H_ACT + ACT_IDLE] / 60 / w.secs);
}
const _next = {} as Derived;

/** The tool with the most working time in a window's counters, and one tool's share of that time. */
function mostUsed(c: Float64Array): number {
  let m = TOOL_TWEEZERS;
  for (let j = 0; j < TOOL_COUNT; j++) if (c[H_TOOL + j] > c[H_TOOL + m]) m = j;
  return m;
}
function toolShare(c: Float64Array, k: number): number {
  let all = 0;
  for (let j = 0; j < TOOL_COUNT; j++) all += c[H_TOOL + j];
  return all > 0 ? c[H_TOOL + k] / all : 0;
}

const _rideRing: Window = { secs: 0, c: new Float64Array(64) };
/**
 * The last ten minutes, when the Glazier was the most used tool over them and the
 * window `c` holds a smaller share of it; else null. The Glazier's work comes in
 * lanes, trips to an inlet and a zone's last pockets finished on foot (D52,
 * D165), and two minutes hold one or the other: a window of pockets and a trip
 * read its levels, and the swarm's (which multiplies the player's own take), as
 * paying back in hours to a player about to drive on, three times over in as
 * many minutes. They are judged on the ten minutes then (D167). A window with
 * more of the Glazier in it than the ten minutes (it has just taken over from the
 * tools on foot) is read as it is.
 */
function rideRing(sim: Sim, c: Float64Array): Window | null {
  const r = recent(sim, SHARE_SECS, _rideRing);
  if (r.secs <= 0 || mostUsed(r.c) !== TOOL_RIDE) return null;
  return toolShare(c, TOOL_RIDE) < toolShare(r.c, TOOL_RIDE) ? r : null;
}

/** The tool each unlock opens. */
const UNLOCK_TOOL: Partial<Record<StatKey, number>> = {
  brushUnlocked: TOOL_BRUSH,
  scraperUnlocked: TOOL_SCRAPER,
  vacUnlocked: TOOL_VAC,
  rideUnlocked: TOOL_RIDE,
};

/** A bot's sweeping share of its time with stats x, `dist` metres from the nearest inlet (crew.ts, botDuty). */
function dutyAt(x: Derived, dist: number): number {
  const trip = (2 * dist) / (x.botSpeed * BOT_TUNING.travelMult) + BOT_TUNING.unloadSecs;
  return BOT_TUNING.hopperSecs / (BOT_TUNING.hopperSecs + trip);
}

/**
 * Sprinkles a second the bots with blocks would take from fresh glaze with
 * stats x (each at the duty its block's trip leaves it); with no bot at work,
 * one bot working where the player stands.
 */
function botsRate(sim: Sim, x: Derived): number {
  let r = 0;
  let n = 0;
  for (const b of sim.s.bots) {
    if (b.block < 0) continue;
    r += x.botWidth * x.botSpeed * DENSITY * dutyAt(x, nearestInletDist(sim, blockCenterU(b.block), blockCenterV(b.block)));
    n++;
  }
  if (n > 0) return r;
  const p = sim.s.p;
  return x.botWidth * x.botSpeed * DENSITY * dutyAt(x, nearestInletDist(sim, p.u, p.v));
}

/**
 * Seconds of the window's play a level that cuts the overhead around the work
 * would have saved (walking, carrying, pouring, unloading: kind friction and
 * the hookup), from the stats now (d) and after buying (n); null for any other
 * stat. Both the income estimate and the card's seconds a minute read it (D198).
 */
function overheadSaved(sim: Sim, stat: StatKey, c: Float64Array, d: Derived, n: Derived): number | null {
  const secs = (k: number): number => c[H_ACT + k] / 60;
  switch (stat) {
    case 'pouchCap': {
      const ratio = d.pouchCap / n.pouchCap;
      return (secs(ACT_WALK) + secs(ACT_FULL)) * (1 - ratio);
    }
    case 'hopperCap': {
      // the Glazier's own pouch: fewer trips to unload, for the share of the work it does
      let all = 0;
      for (let t = 0; t < 6; t++) all += c[H_TOOL + t] / 60;
      const share = all > 0 ? c[H_TOOL + TOOL_RIDE] / 60 / all : 0;
      return (secs(ACT_WALK) + secs(ACT_FULL)) * share * (1 - d.hopperCap / n.hopperCap);
    }
    case 'hookupUnlocked':
      // no more pouring: the time at inlets, waiting with a full pouch, and the walks to an
      // inlet and back (taken as half the walking)
      return secs(ACT_POUR) + secs(ACT_FULL) + 0.5 * secs(ACT_WALK);
    case 'pourRate':
    case 'inletIntake':
    case 'instantDeposit': {
      const s0 = pourSpeed(sim);
      const s1 = n.instantDeposit >= 1 ? Infinity : n.pourRate * n.inletIntake;
      if (s1 <= s0) return 0;
      return secs(ACT_POUR) * (1 - (s1 === Infinity ? 0 : s0 / s1));
    }
    case 'walkSpeed':
    case 'sprintMult': {
      const v0 = d.walkSpeed * d.sprintMult;
      const v1 = n.walkSpeed * n.sprintMult;
      return secs(ACT_WALK) * (1 - v0 / v1);
    }
    default:
      return null;
  }
}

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
  const win = w ?? playWindow(sim, PAYBACK_WINDOW, _w);
  const T = win.secs;
  if (T < PAYBACK_MIN_SECS) return null;
  const c = win.c;
  const d = sim.d;
  // the stats after buying
  const levels = sim.s.levels.slice();
  levels[idx] = lv + 1;
  deriveStats(levels, _next, sim.s.perks, sim.s.finds);
  const n = _next;

  const vHand = c[H_VAL + G_HAND];
  const vYou = vHand + c[H_VAL + G_TOOLS];
  let vAll = 0;
  for (let g = 0; g < G_COUNT; g++) vAll += c[H_VAL + g];
  const vAnts = c[H_VAL + G_ANTS];
  const nAnts = c[H_REM + G_ANTS];
  const vBots = c[H_VAL + G_BOTS];
  const nBots = c[H_REM + G_BOTS];
  const vPosts = c[H_VAL + G_POSTS];
  const nPosts = c[H_REM + G_POSTS];
  const vCrew = vAnts + vBots + vPosts + c[H_VAL + G_FLIES];
  const secs = (k: number): number => c[H_ACT + k] / 60;
  const tool = (k: number): number => c[H_TOOL + k] / 60;
  /** Share of the working time spent with tool k in hand. */
  const workShare = (k: number): number => {
    let all = 0;
    for (let t = 0; t < 6; t++) all += tool(t);
    return all > 0 ? tool(k) / all : 0;
  };
  /**
   * Seconds with tool k in hand, for judging its upgrades: the time k will get
   * once it is the best one (D108). The best tool on foot does all the work on
   * foot, so it is judged on the window's time with every tool on foot: a new
   * tool takes over the old one's work, and its own time passing the old one's
   * changes nothing (D147: that crossing halved a new brush's levels for a minute).
   * Any other tool on foot keeps only its own time. The Glazier takes fresh glaze
   * only, not the pockets left on foot: it is judged on the most used tool's time
   * while it is behind that tool (it was just unlocked), else on its own.
   */
  const toolTime = (k: number): number => {
    if (k === TOOL_RIDE) {
      let main = TOOL_TWEEZERS;
      for (let j = 0; j < 6; j++) if (tool(j) > tool(main)) main = j;
      if (main === k || workRate(k, d) <= workRate(main, d)) return tool(k);
      return Math.max(tool(k), tool(main));
    }
    let best = TOOL_TWEEZERS;
    for (const j of ON_FOOT) if (workRate(j, d) > workRate(best, d)) best = j;
    if (best !== k) return tool(k);
    let t = 0;
    for (const j of ON_FOOT) t += tool(j);
    return t;
  };
  // The player's work is read from the window's time at play (Tp), and the standing that goes
  // with it (the catalog, the map, reading, a pause) at the share of the last ten minutes spent
  // at play: the window's own standing comes in bursts (a reading pause, a long look at the
  // catalog), and read as the player's usual share it swung a level's estimate by up to three
  // times. Most of the standing is shopping, which grows with what the work earns, so a faster
  // tool shortens the whole loop of work and shopping alike (Tl), as before. The crew's income
  // is over the whole window (D137).
  const Tp = T - secs(ACT_IDLE);
  const share = playShare(sim);
  const Tl = share > 0 ? Tp / share : 0;
  /** The player's income per second of the shift, from `v` earned in the window's play. */
  const youRate = (v: number): number => (Tl > 0 ? v / Tl : 0);
  /** Everyone's income per second of the shift: the player's at play, the crew's and the rest over the window. */
  const allRate = youRate(vYou) + (vAll - vYou) / T;
  /** Income gained (a second of the shift) when the player's same work takes `saved` seconds of play less. */
  const timeGain = (saved: number): number => {
    if (saved <= 0 || vYou <= 0 || Tl <= 0) return 0;
    const t2 = Math.max(Tl * 0.1, Tl - saved);
    return vYou / t2 - vYou / Tl;
  };
  const stat: StatKey = item.stat;
  const frontierValue = sim.valTool[topCertified(sim)];

  switch (stat) {
    case 'pluckRate':
    case 'multiPluck':
    case 'snapRadius': {
      if (item.kind === 'convenience') return (item.worth ?? 0) * youRate(vHand);
      const r0 = rawRate(TOOL_TWEEZERS, d);
      const r1 = rawRate(TOOL_TWEEZERS, n);
      return timeGain(tool(TOOL_TWEEZERS) * (1 - r0 / r1));
    }
    case 'brushRadius':
    case 'brushRate':
      return timeGain(toolTime(TOOL_BRUSH) * (1 - rawRate(TOOL_BRUSH, d) / rawRate(TOOL_BRUSH, n)));
    case 'bladeWidth':
    case 'pushSpeed':
      return timeGain(toolTime(TOOL_SCRAPER) * (1 - rawRate(TOOL_SCRAPER, d) / rawRate(TOOL_SCRAPER, n)));
    case 'vacSuction':
      return timeGain(toolTime(TOOL_VAC) * (1 - rawRate(TOOL_VAC, d) / rawRate(TOOL_VAC, n)));
    case 'deckWidth':
    case 'rideSpeed': {
      const cut = 1 - rawRate(TOOL_RIDE, d) / rawRate(TOOL_RIDE, n);
      const r = rideRing(sim, c);
      if (r === null) return timeGain(toolTime(TOOL_RIDE) * cut);
      // judged on the ten minutes: the player's income over them, and the Glazier's time in them
      const vR = r.c[H_VAL + G_HAND] + r.c[H_VAL + G_TOOLS];
      const saved = (r.c[H_TOOL + TOOL_RIDE] / 60) * cut;
      if (saved <= 0 || vR <= 0) return 0;
      return vR / Math.max(r.secs * 0.1, r.secs - saved) - vR / r.secs;
    }
    case 'vacRange':
    case 'vacCone':
      // reach, not rate: edges and stragglers taken without a step; a stated share of what the vac earns
      return (item.worth ?? 0) * youRate(c[H_VAL + G_TOOLS]) * workShare(TOOL_VAC);
    case 'brushUnlocked':
    case 'scraperUnlocked':
    case 'vacUnlocked':
    case 'rideUnlocked': {
      // a new tool: judged against the tool used most in the window, at the same skill
      const t = UNLOCK_TOOL[stat]!;
      let main = TOOL_TWEEZERS;
      for (let k = 0; k < 6; k++) if (tool(k) > tool(main)) main = k;
      const rMain = workRate(main, d);
      const rNew = workRate(t, n);
      if (rNew <= rMain) return 0;
      return timeGain(tool(main) * (1 - rMain / rNew));
    }
    case 'pouchCap':
    case 'hopperCap':
    case 'hookupUnlocked':
    case 'pourRate':
    case 'inletIntake':
    case 'instantDeposit':
    case 'walkSpeed':
    case 'sprintMult':
      // the player's same work in less time: the overhead around it cut (D107, D198)
      return timeGain(overheadSaved(sim, stat, c, d, n)!);
    case 'hookupRange':
      // reach, not rate: inlets need moving less often; a stated share of the player's own work
      return (item.worth ?? 0) * youRate(vYou);
    case 'inletPermits': {
      // a stated worth (D107): an inlet near the work cuts the walk back by `worth`; each further one cuts less
      const w = item.worth ?? 0;
      return timeGain(secs(ACT_WALK) * (w / (1 + w * d.inletPermits)));
    }
    case 'raiseMult':
      return allRate * (n.raiseMult / d.raiseMult - 1);
    case 'seniorityMult':
      return allRate * (n.seniorityMult / d.seniorityMult - 1);
    case 'tipMult': {
      // a tip (an order's, the housefly's) is seconds of recent income, so tips keep the share of
      // income they have had over the shift so far, and the level raises that share; the dollars
      // a few finds pay are counted with them (s.tipsMc), a small part the level does not raise
      const s = sim.s;
      const base = s.earned - s.tipsMc;
      if (base <= 0 || s.tipsMc <= 0) return 0;
      return allRate * (s.tipsMc / base) * (n.tipMult / d.tipMult - 1);
    }
    case 'handPremium':
      return youRate(vHand) * (n.handPremium / d.handPremium - 1);
    case 'tileBonus':
      return allRate * ((n.tileBonus - d.tileBonus) / (1 + d.tileBonus));
    case 'zoneBonus':
      return allRate * (n.zoneBonus - d.zoneBonus) * 0.5;
    case 'antsUnlocked':
      return n.antRate * frontierValue;
    case 'antColonies': {
      const per = nAnts > 0 ? vAnts / nAnts : frontierValue;
      return (colonyCap(n) - colonyCap(d)) * n.antRate * per;
    }
    case 'antRate': {
      // a faster rate speeds the colonies that have work in reach now (the first one, before it is
      // placed); one that stands idle gains nothing until it is moved. Judged from now rather than
      // from the ants' take over the window, which counts a colony placed partway through it as idle
      // for the time before it was placed, and so read the first levels, bought soon after a new
      // colony, as up to a fifth worse than they are (D143)
      const per = nAnts > 0 ? vAnts / nAnts : frontierValue;
      const cols = sim.s.colonies.length;
      let working = cols === 0 ? 1 : 0;
      for (let i = 0; i < cols; i++) if (!colonyIdle(sim, i)) working++;
      return working * (n.antRate - d.antRate) * per;
    }
    case 'botsUnlocked':
      return botsRate(sim, n) * frontierValue;
    case 'botFleet': {
      // one more bot sweeps what the bots at work sweep each (or what one would where the player
      // works), at what a sprinkle the bots took lately earned, as for the ants: their income over
      // the window trails a fleet that has just grown, and comes in bursts between trips (D133)
      const working = sim.s.bots.filter((b) => b.block >= 0).length;
      const value = nBots > 0 ? vBots / nBots : frontierValue;
      const each = working > 0 ? botsRate(sim, d) / working : botsRate(sim, n);
      return (botCap(n) - botCap(d)) * each * value;
    }
    case 'botWidth':
    case 'botSpeed': {
      // the bots at work sweep more (speed shortens their trips too), at what a sprinkle the bots
      // took lately earned (D133)
      const value = nBots > 0 ? vBots / nBots : frontierValue;
      return (botsRate(sim, n) - botsRate(sim, d)) * value;
    }
    case 'postsUnlocked':
      return n.postPull * frontierValue;
    case 'postCount': {
      // a new post is set down on fresh glaze and pulls in full, as a new colony does, however
      // little the posts already placed have found lately (one finishing its circle; D109)
      const per = nPosts > 0 ? vPosts / nPosts : frontierValue;
      return (postCap(n) - postCap(d)) * n.postPull * per;
    }
    case 'postPull': {
      const placed = Math.max(1, placedPosts(sim));
      const per = nPosts > 0 ? vPosts / nPosts : frontierValue;
      const util = nPosts > 0 ? Math.min(1, nPosts / (placed * d.postPull * T)) : 1;
      return placed * (n.postPull - d.postPull) * per * util;
    }
    case 'fanUnlocked':
    case 'gustLength':
    case 'gustWidth':
    case 'fanCooldown':
      // a second source beside the tool in hand: a gust each cooldown while at play, the stated share
      // of each swath on fresh frosting, at the frontier's value
      return playShare(sim) * TOOL_TUNING.gustFresh * (rawRate(TOOL_FAN, n) - rawRate(TOOL_FAN, d)) * frontierValue;
    case 'fliesUnlocked':
    case 'flySwarm': {
      // following: the swarm takes its size more of what the tools take by their own action (the
      // window's take of the hands and tools, the swarm's own share taken out); parked: its rate on
      // the flag, while the flag has work in reach
      // (on the last ten minutes' take while a zone's last pockets are being finished on foot, D167)
      const m0 = d.fliesUnlocked >= 1 ? d.flySwarm * followShare(sim) : 0;
      const m1 = n.flySwarm * (d.fliesUnlocked >= 1 ? followShare(sim) : 1);
      const r = rideRing(sim, c);
      const take = r === null ? youRate(vYou) : (r.c[H_VAL + G_HAND] + r.c[H_VAL + G_TOOLS]) / r.secs;
      const follow = (take / (1 + m0)) * (m1 - m0);
      const parked = d.fliesUnlocked >= 1 && !flagIdle(sim) ? FLY_TUNING.parkRate * (n.flySwarm - d.flySwarm) * flagShare(sim) * frontierValue : 0;
      return follow + parked;
    }
    default:
      // a convenience, or an unlock whose benefit is not income (the flag: D185), at its stated worth
      if (item.kind === 'convenience' || item.worth !== undefined) return (item.worth ?? 0) * (youRate(vYou) + vCrew / T);
      return 0;
  }
}

/**
 * Seconds a minute a level whose worth is the player's own time (kind friction,
 * the hookup: `worthOf` in the catalog) would save, judged from the same window
 * and with the same arithmetic as its income estimate: the seconds of play it
 * would have saved over the loop of play and the standing that goes with it,
 * scaled to a minute, and never more than the nine tenths of the loop the
 * estimate allows. The catalog card shows it instead of a payback (D198). Zero
 * means "no change to what you have been doing lately"; null for any other
 * level, a maxed or unbuilt one, or too little play to judge from.
 */
export function savedPerMinute(sim: Sim, idx: number, w?: Window): number | null {
  const item = CATALOG[idx];
  if (item.planned || worthOf(item) !== 'time' || !item.stat || !item.values) return null;
  const lv = sim.s.levels[idx];
  if (lv >= item.values.length) return null;
  const win = w ?? playWindow(sim, PAYBACK_WINDOW, _w);
  const T = win.secs;
  if (T < PAYBACK_MIN_SECS) return null;
  const c = win.c;
  const levels = sim.s.levels.slice();
  levels[idx] = lv + 1;
  deriveStats(levels, _next, sim.s.perks, sim.s.finds);
  const saved = overheadSaved(sim, item.stat, c, sim.d, _next);
  if (saved === null) return null;
  // the loop, as estimateGain reads it: the window's time at play over the share of the last ten minutes at play
  const Tp = T - c[H_ACT + ACT_IDLE] / 60;
  const share = playShare(sim);
  const Tl = share > 0 ? Tp / share : 0;
  if (Tl <= 0) return null;
  if (saved <= 0) return 0;
  return (60 * Math.min(saved, Tl * 0.9)) / Tl;
}

/** Seconds a level takes to pay for itself; Infinity with no gain, null for gates. */
export function paybackSeconds(sim: Sim, idx: number, w?: Window): number | null {
  const g = estimateGain(sim, idx, w);
  if (g === null) return null;
  const lv = sim.s.levels[idx];
  const price = priceMc(CATALOG[idx], lv + 1);
  return g > 0 ? price / g : Infinity;
}
