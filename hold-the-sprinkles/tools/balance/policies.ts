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
//  An item that never pays for itself (no gain, or no estimate yet) is not the
//  best payback of anything: when nothing affordable pays back, the best-payback
//  rule buys nothing that time (D107).
//
// The rest of the matrix (models.ts):
//  - best: always the best payback among affordable items, certificates judged
//    as the expert judges them; it never saves.
//  - cheapest: the cheapest affordable item (the casual player's rule).
//  - random: any affordable item, each as likely.
//  - saver: while a new tool can be bought (its requirements met), it buys
//    nothing else and saves for it; otherwise the reference rule.
//  - rusher: the next certificate as soon as it is affordable; otherwise the
//    reference rule (and it works the newest zone).
//  - nocrew: the reference rule over everything but the crew branch.
//  - manager: the reference rule; from 1:00 only crew, certificates and
//    paperwork (and it puts its tools down).
//  - casual: the cheapest affordable item.
//  - completionist: the reference rule.
//
// Perks (Gold Stars) are taken at the Pass, in each player's own order of
// taste (PERK_TASTE): no perk has a payback a policy could read, since each
// changes a rule. The cheapest-first players take the cheapest perk offered,
// the random player any it can afford; the rest save for the first perk on
// their list that is offered and not yet held. None puts a perk back.

import { CATALOG, CERT_ITEM, catalogIndex, levelCount, priceMc } from '../../src/content/catalog.ts';
import { PERKS, perkIndex } from '../../src/content/perks.ts';
import type { StatKey } from '../../src/content/stats.ts';
import { ZONES } from '../../src/content/zones.ts';
import {
  G_COUNT,
  H_REM,
  H_VAL,
  PAYBACK_WINDOW,
  estimateGain,
  perkOffered,
  playWindow,
  requirementsMet,
  starsFree,
  topCertified,
  type Sim,
  type Window,
} from '../../src/sim/index.ts';
import { NEVER_SECS } from './design.ts';
import type { PolicyId } from './models.ts';

const CERT = catalogIndex(CERT_ITEM);

/**
 * MurmurHash3's 32-bit finaliser (fmix32): a standard integer mixer, a bijection on 32-bit integers in which every
 * input bit moves about half of the output bits. Seeds that differ by a few units come out unrelated.
 */
export function fmix32(h: number): number {
  h >>>= 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * A small deterministic generator for the policies' coin flips (not the simulation's): xorshift32, its state the seed
 * through `fmix32`. Seeded straight from the seed, as it was before LG-7, the nearby seeds of the matrix (11, 22, 33,
 * 44) and the draws of one seed started from nearby states, and an xorshift's first outputs from nearby states are
 * nearly equal: the five seeds' openings were nearly one run (D232). Mixed first, every seed and draw flips its own
 * coin from the first flip on.
 */
export class Coin {
  private x: number;
  /** How many times it has been flipped: a player that flips no coin plays one run for every draw (D237). */
  flips = 0;
  constructor(seed: number) {
    this.x = fmix32(seed) || 1;
  }
  next(): number {
    this.flips++;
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

/** The coin a player of the matrix flips on a seed (`coinSeed` in sim-run.ts gives the seed of each draw). */
export function coinFor(id: PolicyId, seed: number): Coin {
  return new Coin(seed * 31 + id.length);
}

/**
 * The players whose run depends on their coin (D237), as `decide` and `perkChoice` below flip it: the reference rule's
 * random fifth (the reference, and the policies of the matrix that fall back on it: the saver when no tool unlock is
 * ahead, the rusher when no certificate is affordable, no-crew, the crew manager and the completionist) and every pick
 * of the random policy. They play every seed's draws 0, 1 and 2 and are judged two of three. The fast expert, the
 * casual player and the best-payback and cheapest policies flip no coin: their one run is every draw of theirs (the
 * matrix checks that they flipped none).
 */
export const COIN_PLAYERS: ReadonlySet<PolicyId> = new Set<PolicyId>(['steady', 'random', 'saver', 'rusher', 'nocrew', 'manager', 'completionist']);

/** Why a policy chose what it bought: a gate it saves for, its best payback, its random pick, the cheapest item, or a certificate it needs to go on. */
export type Why = 'gate' | 'best' | 'random' | 'cheapest' | 'stuck';

export interface Choice {
  idx: number;
  /** Payback in seconds as estimated when it was bought (null for gates and unknowns). */
  payback: number | null;
  why: Why;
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

/**
 * Seconds a cost takes to pay for itself at a gain of g mc a second: never
 * (Infinity) with no gain, or when it would take longer than a whole game
 * (NEVER_SECS).
 */
function payIn(cost: number, g: number): number {
  if (!(g > 0)) return Infinity;
  const s = cost / g;
  return s > NEVER_SECS ? Infinity : s;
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

/** What raises the tweezers' pay: how fast they pluck, how many at a time, and the premium on what they pluck. */
const TWEEZERS_PAY: ReadonlySet<StatKey> = new Set<StatKey>(['pluckRate', 'multiPluck', 'handPremium']);
/** Is this one of the levels whose worth is all in the tweezers' pay? */
export const paysPlucking = (stat: StatKey | undefined): boolean => stat !== undefined && TWEEZERS_PAY.has(stat);
/**
 * What the tweezers pay (mc a second) in the hands of a player who plucks without a pause in the best paid zone they
 * are certified for. It is what these levels are judged by (bands.ts, payback.plucking): once there is a brush the
 * model players pluck for orders alone, so the card has no payback to show them.
 */
export function pluckingPay(sim: Sim): number {
  let best = 0;
  for (let z = 1; z <= ZONES.length; z++) if (sim.s.zoneCert[z] === 1 && sim.valHand[z] > best) best = sim.valHand[z];
  return sim.d.pluckRate * Math.max(1, Math.round(sim.d.multiPluck)) * best;
}

/**
 * The order in which each player takes perks. The reference takes what speeds
 * up all of its work first (tiles that finish sooner, shorter walks to pour,
 * crew that find their own work), then what makes tickets and finds easier,
 * then the rest; the expert puts the crew and the Glazier first; the crew
 * manager its crew; the completionist what helps with tickets and finds. The
 * fork that feels candy comes late (its needle then points at candy as well as
 * finds), then a perk for being away: none of them leaves. Last come the two
 * that show a person where to go, the ticket radar and the straggler glow: a
 * bot already knows where every ticket's place and every straggler is, so for
 * it they change nothing (D144).
 */
const REFERENCE_TASTE = [
  'earlySweep',
  'sweepSpread',
  'wideChute',
  'colonyMove',
  'thirdHand',
  'glintRange',
  'crewReports',
  'chainSweep',
  'candyJump',
  'luckyMug',
  'botFollow',
  'swapAnytime',
  'glazeSkate',
  'rideOnPour',
  'postCandy',
  'colourChain',
  'handChains',
  'forkCandy',
  'nightShift',
  'ticketRadar',
  'stragglerGlow',
  // the late perks: offered only once the fan, the flies' flag or the last stretch is near
  'fanBounce',
  'swarmSplit',
  'earlyLastCall',
] as const;
export const PERK_TASTE: Readonly<Record<'reference' | 'expert' | 'manager' | 'completionist', readonly string[]>> = {
  reference: REFERENCE_TASTE,
  expert: ['earlySweep', 'colonyMove', 'botFollow', 'rideOnPour', 'sweepSpread', 'chainSweep', 'candyJump', 'postCandy', 'wideChute', 'glazeSkate', 'luckyMug', 'thirdHand', 'swapAnytime', 'glintRange', 'crewReports', 'forkCandy', 'colourChain', 'handChains', 'nightShift', 'ticketRadar', 'stragglerGlow', 'fanBounce', 'swarmSplit', 'earlyLastCall'],
  manager: ['colonyMove', 'botFollow', 'postCandy', 'crewReports', ...REFERENCE_TASTE.filter((id) => !['colonyMove', 'botFollow', 'postCandy', 'crewReports'].includes(id))],
  completionist: ['thirdHand', 'swapAnytime', 'glintRange', 'crewReports', ...REFERENCE_TASTE.filter((id) => !['thirdHand', 'swapAnytime', 'glintRange', 'crewReports'].includes(id))],
};

/** A perk the player could take: built, offered, not held. */
function perkWanted(sim: Sim, idx: number): boolean {
  return !PERKS[idx].planned && sim.s.perks[idx] === 0 && perkOffered(sim, idx);
}

/** Unlocks of tools that take sprinkles off: what the saver hoards for. */
const TOOL_UNLOCKS: ReadonlySet<StatKey> = new Set<StatKey>(['brushUnlocked', 'scraperUnlocked', 'vacUnlocked', 'rideUnlocked', 'fanUnlocked']);

export class Policy {
  readonly id: PolicyId;
  private readonly coin: Coin;
  /** The crew manager's minute from which it buys only crew, certificates and paperwork. */
  private readonly handsUntil: number;
  constructor(id: PolicyId, seed: number, handsUntil = Infinity) {
    this.id = id;
    this.coin = coinFor(id, seed);
    this.handsUntil = handsUntil;
  }

  /** How many times this player has flipped its coin so far. */
  get flips(): number {
    return this.coin.flips;
  }

  /** May this player buy the item at all (now)? */
  private allowed(sim: Sim, idx: number): boolean {
    const item = CATALOG[idx];
    if (this.id === 'nocrew') return item.branch !== 'crew';
    if (this.id === 'manager' && sim.s.tick >= this.handsUntil * 3600) return item.branch === 'crew' || item.branch === 'paperwork';
    return true;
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

  /**
   * The perk this player takes next (a PERKS index), or -1: nothing it wants is
   * within the stars it has free. Taken at the Pass, one at a time.
   */
  nextPerk(sim: Sim): number {
    return this.perkChoice(sim, () => this.coin.next());
  }

  /** Would this player take a perk now, if it stood at the Pass? (No coin is flipped.) */
  wantsPerk(sim: Sim): boolean {
    return this.perkChoice(sim, () => 0) >= 0;
  }

  private perkChoice(sim: Sim, flip: () => number): number {
    const free = starsFree(sim.s);
    if (this.id === 'casual' || this.id === 'cheapest' || this.id === 'random') {
      const open: number[] = [];
      for (let i = 0; i < PERKS.length; i++) if (perkWanted(sim, i) && PERKS[i].price <= free) open.push(i);
      if (open.length === 0) return -1;
      if (this.id === 'random') return open[Math.floor(flip() * open.length)];
      let best = open[0];
      for (const i of open) if (PERKS[i].price < PERKS[best].price) best = i;
      return best;
    }
    // the first perk on its list that is offered and not held, once it can afford it
    const taste = this.id === 'expert' || this.id === 'manager' || this.id === 'completionist' ? PERK_TASTE[this.id] : PERK_TASTE.reference;
    for (const id of taste) {
      const i = perkIndex(id);
      if (perkWanted(sim, i)) return PERKS[i].price <= free ? i : -1;
    }
    return -1;
  }

  /** Would this player buy something now if the pouch were already poured? (No coin is flipped.) */
  peek(sim: Sim, extra = 0): boolean {
    return this.decide(sim, sim.s.money + extra, 0, false, () => 0) !== null;
  }

  private decide(sim: Sim, money: number, extra: number, stuck: boolean, flip: () => number): Choice | null {
    const w = playWindow(sim, PAYBACK_WINDOW, _w);
    const items: number[] = [];
    for (let i = 0; i < CATALOG.length; i++) if (open(sim, i) && this.allowed(sim, i)) items.push(i);
    if (items.length === 0) return null;
    const affordable = items.filter((i) => price(sim, i) <= money);
    const pb = (i: number): number | null => {
      const g = gainOf(sim, i, w);
      if (g === null) return null;
      return payIn(price(sim, i), g);
    };
    const choice = (i: number, why: Why): Choice => ({ idx: i, payback: i === CERT ? null : pb(i), why });
    if (stuck && affordable.includes(CERT)) return choice(CERT, 'stuck');

    if (this.id === 'casual' || this.id === 'cheapest') {
      if (affordable.length === 0) return null;
      let best = affordable[0];
      for (const i of affordable) if (price(sim, i) < price(sim, best)) best = i;
      return choice(best, 'cheapest');
    }
    if (this.id === 'random') {
      if (affordable.length === 0) return null;
      return choice(affordable[Math.floor(flip() * affordable.length)], 'random');
    }
    if (this.id === 'best') {
      const best = bestPayback(affordable, (i) => (i === CERT ? certPayback(sim, w) : pb(i)), sim);
      return best >= 0 ? choice(best, 'best') : null;
    }
    if (this.id === 'saver') {
      const tool = items.find((i) => CATALOG[i].kind === 'unlock' && TOOL_UNLOCKS.has(CATALOG[i].stat!));
      if (tool !== undefined) return price(sim, tool) <= money ? choice(tool, 'gate') : null;
    }
    if (this.id === 'rusher' && affordable.includes(CERT)) return choice(CERT, 'gate');

    const income = incomeRate(w);
    if (this.id !== 'expert') {
      // the reference rule (steady, and the matrix policies that fall back on it)
      const gates = items.filter((i) => CATALOG[i].kind === 'unlock' || CATALOG[i].kind === 'cert');
      const gateNow = gates.filter((i) => price(sim, i) <= money);
      if (gateNow.length > 0) {
        let best = gateNow[0];
        for (const i of gateNow) if (price(sim, i) < price(sim, best)) best = i;
        return choice(best, 'gate');
      }
      for (const i of gates) if (price(sim, i) <= money + extra + income * 90) return null;
      const rest = affordable.filter((i) => CATALOG[i].kind !== 'unlock' && CATALOG[i].kind !== 'cert');
      if (rest.length === 0) return null;
      if (flip() < 0.8) {
        const best = bestPayback(rest, pb, sim);
        return best >= 0 ? choice(best, 'best') : null;
      }
      return choice(rest[Math.floor(flip() * rest.length)], 'random');
    }

    // expert: the best payback among everything within three minutes of income
    const reach = money + extra + income * 180;
    const within = items.filter((i) => price(sim, i) <= reach);
    if (within.length === 0) return null;
    const best = bestPayback(within, (i) => (i === CERT ? certPayback(sim, w) : pb(i)), sim);
    if (best >= 0 && price(sim, best) <= money) return choice(best, 'best');
    return null;
  }
}

function certPayback(sim: Sim, w: Window): number | null {
  const g = gainOf(sim, CERT, w);
  if (g === null) return null;
  return payIn(price(sim, CERT), g);
}

/**
 * The payback in seconds the policies judge an item by (certificates as the
 * expert judges them), for the tests that pin the buying rules to the brief.
 */
export function policyPayback(sim: Sim, idx: number, w: Window): number | null {
  if (idx === CERT) return certPayback(sim, w);
  const g = gainOf(sim, idx, w);
  if (g === null) return null;
  return payIn(price(sim, idx), g);
}

/** Catalog items the policies may consider now or later: built, not maxed, requirements met. */
export function openItems(sim: Sim): number[] {
  const out: number[] = [];
  for (let i = 0; i < CATALOG.length; i++) if (open(sim, i)) out.push(i);
  return out;
}

/**
 * Lowest payback, ties to the cheaper item; -1 when nothing pays for itself at
 * all (no gain, or no estimate): an item that never pays back is not the best
 * payback of anything (D107).
 */
function bestPayback(items: number[], pb: (i: number) => number | null, sim: Sim): number {
  let best = -1;
  let bestPb = Infinity;
  let bestPrice = Infinity;
  for (const i of items) {
    const p = pb(i) ?? Infinity;
    if (!Number.isFinite(p)) continue;
    const c = price(sim, i);
    if (p < bestPb || (p === bestPb && c < bestPrice)) {
      best = i;
      bestPb = p;
      bestPrice = c;
    }
  }
  return best;
}
