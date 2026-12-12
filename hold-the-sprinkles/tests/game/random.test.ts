// Verification layer 6 (docs/SPEC.md; VER-035): the random-action test. Shifts are played for several
// simulated hours by a player who mostly plays as the reference player does (tools/balance/bot.ts), so
// that every part of the game is reached, and every so often does something at random: any command the
// game takes, with random arguments (buying anything, affordable or not; placing, picking up and moving
// inlets, posts, colonies and the flag anywhere; sending busbots anywhere; riding tubes and the zipline;
// taking and putting back perks; picking up finds; swapping tickets; the ride home; the bell; time away),
// then random hands for a few seconds (walking, turning, aiming and every button at once or not).
//
// At every tick the game must not be stuck: there is a removable sprinkle in a certified zone (or the
// protected one, once it is the only one left) and an inlet to be paid at, or a certificate on offer that
// opens a zone: paid for out of what the player holds, or issued on credit. Every sprinkle is accounted
// for and the state stays sound along the way. A shift is played to the bell, and then for ten minutes
// more of random play on the cleared donut, which must change none of the counts.
//
// HTS_RANDOM_HOURS caps the simulated hours per shift: npm run check plays half an hour of one shift;
// npm run verify plays three shifts to the bell, with a cap of eight hours that none of them should need
// (random play is slower than the reference player's 4:20: its time away is time the player is not
// working, and it picks up the crew the reference player placed, which that player does not put back).
// Time away counts in the hours. D193.

import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex, levelCount, priceMc } from '../../src/content/catalog.ts';
import { FINDS } from '../../src/content/finds.ts';
import { PERKS } from '../../src/content/perks.ts';
import { TOOLS } from '../../src/content/tools.ts';
import { HOUSE_SEED, ZONES } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { BLOCKS, TICK_HZ, applyCommand, requirementsMet, step, topCertified, type Command, type InputFrame, type PlaceKind, type Sim } from '../../src/sim/index.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { settleTick } from '../../tools/balance/sim-run.ts';
import { assertConservation, assertHealthy, newSim } from '../rules/helpers.ts';

const HOURS = Number(process.env.HTS_RANDOM_HOURS ?? 8);
/** The full run (npm run verify): every shift must reach the bell inside the cap. */
const TO_THE_BELL = !process.env.HTS_RANDOM_HOURS;
/** Random play after the bell, game seconds. */
const AFTER_BELL = 600;
const SEEDS = process.env.HTS_RANDOM_HOURS ? [HOUSE_SEED] : [HOUSE_SEED, 11, 33];
const CERT = catalogIndex(CERT_ITEM);
const KINDS: readonly PlaceKind[] = ['inlet', 'colony', 'post', 'flag'];
/** A burst of random play starts on average this often, game seconds. */
const BURST_EVERY = 40;
/** Conservation and the state's health are checked this often, game seconds. */
const AUDIT_EVERY = 600;

function rng(seed: number): () => number {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

/**
 * Why the game is stuck now, or null when it is not. Read after a tick: the credit is issued within a
 * tick (sim/catalog.ts checkCredit), so a shift with no certified work left must hold the price of the
 * next certificate (in wages, in the pouch or in the Glazier's hopper, which pour to wages).
 */
export function stuck(sim: Sim): string | null {
  const s = sim.s;
  // the shift is over, or the donut is clear and the bell is one press away
  if (s.endTick >= 0 || s.remaining === 0) return null;
  // a way to be paid: the chute at the Pass, which nothing moves or takes away
  if (s.inlets.length === 0 || s.inlets[0].kind !== 0) return 'no chute to pour at';
  // a removable sprinkle in a certified zone (the zones' counts leave the protected one out)...
  for (let z = 1; z <= ZONES.length; z++) if (s.zoneCert[z] === 1 && s.zoneRem[z] > 0) return null;
  // ...or the protected one, once it is the only one left
  if (s.remaining === 1) return s.lastOne >= 0 ? null : 'one left, and the end has not begun';
  // no work: the next certificate is on offer
  if (topCertified(sim) >= ZONES.length) return `every zone certified and done, with ${s.remaining} left`;
  const item = CATALOG[CERT];
  const level = s.levels[CERT] + 1;
  if (level > levelCount(item)) return 'no certificate left to offer';
  if (!requirementsMet(sim, item)) return 'the next certificate is locked';
  const mc = priceMc(item, level);
  if (s.money + s.pouchMc + s.hopperMc < mc) return 'no work, and the next certificate neither affordable nor given on credit';
  return null;
}

/** A random command, of every kind the game takes, with random arguments (most of them refused). */
function randomCommand(sim: Sim, r: () => number): Command {
  const s = sim.s;
  const p = s.p;
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
  // near the player more often than not, where a placement can be taken
  const spot = (): { u: number; v: number } =>
    r() < 0.7 ? { u: p.u + (r() - 0.5) * 0.4, v: p.v + (r() - 0.5) * 1.2 } : { u: r() * 2 * Math.PI, v: r() * 2 * Math.PI };
  const k = Math.floor(r() * 30);
  switch (k) {
    case 0:
      return { t: 'tool', tool: Math.floor(r() * (TOOLS.length + 1)) };
    case 1:
    case 2:
      return { t: 'buy', item: pick(CATALOG).id };
    case 3:
      return { t: 'place', kind: pick(KINDS), ...spot() };
    case 4:
      return { t: 'pickup', kind: pick(KINDS), index: Math.floor(r() * 10) };
    case 5:
      return { t: 'move', kind: pick(KINDS), index: Math.floor(r() * 10), ...spot() };
    case 6:
      return { t: 'assign', bot: Math.floor(r() * 12), block: Math.floor(r() * (BLOCKS + 1)) - 1 };
    case 7:
      return { t: 'tube', to: Math.floor(r() * (s.inlets.length + 1)) };
    case 8:
      return { t: 'zip' };
    case 9:
      return { t: 'perk', id: pick(PERKS).id, on: r() < 0.5 };
    case 10:
      return { t: 'takeFind', find: Math.floor(r() * FINDS.length) };
    case 11:
      return { t: 'swapTicket', slot: Math.floor(r() * 4) };
    case 12:
      return { t: 'home' };
    case 13:
      return { t: 'bell' };
    case 14:
      // time away, up to ten minutes (the crew work on)
      return { t: 'away', ticks: Math.floor(r() * 10 * 60 * TICK_HZ) };
    default:
      // most often: something from the Supply Locker, or a tool
      return r() < 0.7 ? { t: 'buy', item: pick(CATALOG).id } : { t: 'tool', tool: Math.floor(r() * (TOOLS.length + 1)) };
  }
}

/** Random hands for one tick: walking, turning, aiming and any buttons. */
function randomHands(r: () => number, out: InputFrame): InputFrame {
  out.mf = r() * 2 - 1;
  out.ms = r() * 2 - 1;
  out.yaw = r() * 2 * Math.PI;
  out.aimYaw = out.yaw + (r() - 0.5);
  out.aimPitch = -1.4 + r() * 1.9;
  out.buttons = Math.floor(r() * 64);
  return out;
}

interface Played {
  ticks: number;
  /** The bell's tick, -1 if not rung inside the cap. */
  endTick: number;
  removed: number;
  commands: number;
  taken: number;
  zones: number;
  /** Random commands taken after the bell. */
  takenAfter: number;
}

/** One shift of random play for `hours` simulated hours; fails at the first tick the game is stuck. */
function playRandom(seed: number, hours: number): Played {
  const sim = newSim(seed);
  const s = sim.s;
  const bot = new Bot(sim, MODELS.steady, seed);
  const r = rng(seed * 2654435761);
  const hands: InputFrame = { mf: 0, ms: 0, yaw: 0, aimYaw: 0, aimPitch: 0, buttons: 0 };
  const end = Math.round(hours * 3600 * TICK_HZ);
  let burst = 0;
  let commands = 0;
  let taken = 0;
  const removed = (): number => s.removedBy.reduce((a, b) => a + b, 0);
  while (s.tick < end && s.endTick < 0) {
    let input: InputFrame;
    if (burst > 0) {
      burst--;
      input = randomHands(r, hands);
    } else {
      if (r() < 1 / (BURST_EVERY * TICK_HZ)) {
        // a burst: a few random commands, then a few seconds of random hands
        const n = 1 + Math.floor(r() * 4);
        for (let i = 0; i < n; i++) {
          commands++;
          if (applyCommand(sim, randomCommand(sim, r))) taken++;
        }
        burst = Math.floor((1 + r() * 7) * TICK_HZ);
      }
      input = bot.tick();
    }
    step(sim, input);
    settleTick(sim, bot);
    const why = stuck(sim);
    if (why) throw new Error(`seed ${seed}, tick ${s.tick}: stuck: ${why}`);
    if (s.tick % (AUDIT_EVERY * TICK_HZ) === 0) {
      assertConservation(sim);
      assertHealthy(sim);
    }
  }
  assertConservation(sim);
  assertHealthy(sim);
  const endTick = s.endTick;
  let takenAfter = 0;
  if (endTick >= 0) {
    // after the bell: random commands and random hands on the cleared donut change none of the counts
    const kept = { removed: removed(), remaining: s.remaining, endTick: s.endTick };
    expect(kept.removed).toBe(TOTAL_SPRINKLES);
    for (let t = 0; t < AFTER_BELL * TICK_HZ; t++) {
      if (r() < 1 / (5 * TICK_HZ)) if (applyCommand(sim, randomCommand(sim, r))) takenAfter++;
      step(sim, randomHands(r, hands));
    }
    expect({ removed: removed(), remaining: s.remaining, endTick: s.endTick }).toEqual(kept);
    assertConservation(sim);
    assertHealthy(sim);
  }
  let zones = 0;
  for (let z = 1; z <= ZONES.length; z++) zones += s.zoneCert[z];
  return { ticks: endTick >= 0 ? endTick : s.tick, endTick, removed: removed(), commands, taken, zones, takenAfter };
}

describe('random actions never leave the game stuck', () => {
  for (const seed of SEEDS) {
    const what = TO_THE_BELL ? `to the bell (at most ${HOURS} simulated hours)` : `${HOURS} simulated hours`;
    it(`seed ${seed}: the reference player's play broken by random commands and random hands, ${what}; never stuck at any tick`, () => {
      const p = playRandom(seed, HOURS);
      const hours = p.ticks / TICK_HZ / 3600;
      console.log(
        `seed ${seed}: ${hours.toFixed(2)} h, ${p.removed} removed, ${p.zones} zones certified` +
          `${p.endTick >= 0 ? `, the bell rung (then ${p.takenAfter} random commands taken after it)` : ''}; ${p.commands} random commands, ${p.taken} taken`,
      );
      // the random play was played: many commands, some of them taken by the rules
      expect(p.commands).toBeGreaterThan(Math.min(hours, HOURS) * 60);
      expect(p.taken).toBeGreaterThan(0);
      // and the shift went on under it, to the end when the run is the full one
      expect(p.removed).toBeGreaterThan(0);
      if (TO_THE_BELL) expect(p.endTick, 'the bell inside the cap').toBeGreaterThanOrEqual(0);
    }, 1_800_000);
  }
});
