// Two systems at once (docs/SPEC.md, "Known failures", "Systems that each work alone and break in combination":
// crew and saves, tube travel and ride-on, perks and refunds, fan and Last Call, away time and every crew, Second
// Helping and achievements; VER-058, job M7-13). Each system has its own tests; these play the pairs, and wherever a
// save is part of it the game that was loaded and the one that never stopped are compared by their hash.

import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { CATALOG, CERT_ITEM, catalogIndex, levelCount } from '../../src/content/catalog.ts';
import { FINDS, HAIR_INDEX } from '../../src/content/finds.ts';
import { PERKS, STAR_KEPT } from '../../src/content/perks.ts';
import { TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_TUNING, TOOL_VAC } from '../../src/content/tools.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { SPAWN } from '../../src/content/pass.ts';
import { blockCenterU, blockCenterV, crewWork } from '../../src/sim/crew.ts';
import { EYE_HEIGHT, GU_MASK, GU_SHIFT, R_MAJOR, R_TUBE, TILES, TOTAL_SPRINKLES, aimAngles, cellAt, ringAt, surfDist, tileCenterU, tileCenterV, tileOfCell } from '../../src/sim/geom.ts';
import {
  BTN_FORK,
  BTN_GUST,
  BTN_POUR,
  BTN_USE,
  FIND_TAKEN,
  MARK_NONE,
  MODE_FIRST,
  MODE_NO_CREW,
  MODE_SECONDS,
  REGIONS,
  SRC_ANTS,
  SRC_BOTS,
  SRC_FAN,
  SRC_FLIES_PARKED,
  SRC_POSTS,
  SRC_RIDE,
  SRC_TWEEZERS,
  TICK_HZ,
  applyCommand,
  attachSim,
  blockOfTile,
  blockWorkable,
  candySlot,
  colonyIdle,
  encodeRegion,
  findU,
  findV,
  flagIdle,
  hashState,
  isCandyCell,
  lastCallAt,
  lastSprinkleAt,
  makeHeader,
  neutralInput,
  refreshDerived,
  removeBits,
  restoreState,
  secondHelping,
  starsFree,
  step,
  sweepTile,
  syncBots,
  ticketSlots,
  tilesInRange,
  travelling,
  type InputFrame,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { tileOriginCell } from '../../src/sim/removal.ts';
import { aimAtNearest, assertConservation, assertHealthy, eventsOf, goodSpot, newSim, own, run, worldFor } from './helpers.ts';

const MIN = 60 * TICK_HZ;
const CREW = [SRC_ANTS, SRC_BOTS, SRC_POSTS, SRC_FLIES_PARKED] as const;

/** The game as a page that is closed and opened again finds it. */
function reload(sim: Sim): Sim {
  const w = sim.world;
  const regions: Uint8Array[] = [];
  for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(w, sim.s, r));
  const header = JSON.parse(JSON.stringify(makeHeader(sim.s))) as SaveHeader;
  const back = attachSim(w, restoreState(w, header, regions, sim.s.tileDone.slice()));
  refreshDerived(back);
  expect(hashState(back.s)).toBe(hashState(sim.s));
  return back;
}

/** Load a copy, play both on with the same hands for `ticks`, and ask for the same game. */
function goesOnTheSame(sim: Sim, ticks: number, inp?: Partial<InputFrame>, what = ''): void {
  const back = reload(sim);
  for (const x of [sim, back]) run(x, ticks, inp);
  expect(hashState(back.s), what).toBe(hashState(sim.s));
}

/** The catalog levels of a game with every kind of crew there is, short of the rows named. */
const CREWED = { [CERT_ITEM]: 5, 'crew.ants': 1, 'crew.colonies': 2, 'crew.bots': 1, 'crew.fleet': 1, 'crew.posts': 1, 'crew.flies': 1, 'crew.swarm': 2, 'crew.flag': 1 };

/** One of everything at work: two colonies, a post, the swarm on its flag and every bot on a block with work. */
function everyCrew(levels: Record<string, number> = CREWED, sim = newSim()): Sim {
  own(sim, levels);
  syncBots(sim);
  for (const [kind, d] of [['colony', 8], ['colony', 18], ['post', 26], ['flag', 32]] as const) expect(applyCommand(sim, { t: 'place', kind, ...goodSpot(sim, kind, d) }), kind).toBe(true);
  // each bot a block of its own
  const seen = new Set<number>();
  for (let b = 0; b < sim.s.bots.length; b++) expect(applyCommand(sim, { t: 'assign', bot: b, block: blockAt(sim, 40, seen) })).toBe(true);
  sim.ev.length = 0;
  return sim;
}

/** A block `metres` along the ring from the Pass or further, with work left in a certified zone, that `seen` does not hold. */
function blockAt(sim: Sim, metres: number, seen: Set<number>): number {
  for (let k = 0; k < 40; k++) {
    const at = goodSpot(sim, 'flag', metres + k * 4, ['noPermit']);
    const b = blockOfTile(tileOfCell(cellAt(at.u, at.v)));
    if (seen.has(b) || !blockWorkable(sim, b)) continue;
    seen.add(b);
    return b;
  }
  throw new Error('no block');
}

const by = (sim: Sim): number[] => CREW.map((src) => sim.s.removedBy[src]);

/**
 * Sweep until fewer than `left` sprinkles remain, those furthest from every one of the points `near` first, so that
 * what is left lies round them. Popping candy the sweeping lit is put out: the count is the one asked for.
 */
function sweepDownTo(sim: Sim, left: number, near: readonly { u: number; v: number }[] = [{ u: 0, v: 0 }]): void {
  const far = new Float64Array(TILES).fill(Infinity);
  for (const q of near) for (let t = 0; t < TILES; t++) far[t] = Math.min(far[t], surfDist(q.u, q.v, tileCenterU(t), tileCenterV(t)));
  const order = Array.from({ length: TILES }, (_, t) => t).sort((a, b) => far[b] - far[a] || a - b);
  for (const t of order) {
    if (sim.s.remaining < left) break;
    if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_FAN);
  }
  sim.s.chains = [];
  sim.s.pops = [];
}

/** Every certificate, and whatever else is asked. */
function certified(levels: Record<string, number> = {}, sim = newSim()): Sim {
  own(sim, { ...levels, [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].zones!.length });
  return sim;
}

/** Enough stars for perk `id` on top of those there are, from the finds (as picking them up pays them). */
function starsFor(sim: Sim, id: string): void {
  const price = PERKS.find((p) => p.id === id)!.price;
  run(sim, 1);
  for (let k = 0; k < FINDS.length && starsFree(sim.s) < price; k++) {
    if (k === HAIR_INDEX || sim.s.finds[k] === FIND_TAKEN) continue;
    const cell = sim.world.finds[k].cell;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) removeBits(sim, (((cell >>> GU_SHIFT) + dj) << GU_SHIFT) | (((cell & GU_MASK) + di) & GU_MASK), 0xffff, SRC_TWEEZERS);
    sim.s.p.u = findU(sim, k);
    sim.s.p.v = findV(sim, k);
    expect(applyCommand(sim, { t: 'takeFind', find: k }), FINDS[k].id).toBe(true);
  }
  expect(starsFree(sim.s)).toBeGreaterThanOrEqual(price);
}

function toPass(sim: Sim): void {
  const p = sim.s.p;
  p.u = SPAWN.x / R_MAJOR;
  p.v = SPAWN.y / R_TUBE;
  p.ve = p.vs = 0;
}

function perk(sim: Sim, id: string, on: boolean): void {
  toPass(sim);
  expect(applyCommand(sim, { t: 'perk', id, on }), `${id} ${on ? 'taken' : 'put back'}`).toBe(true);
}

describe('the crew and a save', () => {
  it('saved at any moment of their work, and loaded, they go on as if nobody had left', () => {
    const sim = everyCrew();
    let carrying = 0;
    let driving = 0;
    // a spread of moments that is no multiple of any of their clocks
    for (let k = 0; k < 24; k++) {
      run(sim, 211 + 37 * k);
      if (sim.s.bots.some((b) => b.fill > 0 && b.trip === 0)) carrying++;
      if (sim.s.bots.some((b) => b.trip > 0)) driving++;
      goesOnTheSame(sim, 97, undefined, `moment ${k}`);
    }
    // among them, a busbot with a part-filled hopper, and one on its way to the inlet
    expect(carrying).toBeGreaterThan(0);
    expect(driving).toBeGreaterThan(0);
    for (const src of CREW) expect(sim.s.removedBy[src], `source ${src}`).toBeGreaterThan(0);
    expect(sim.s.flag).not.toBeNull();
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('a colony and the swarm with nothing left in reach, saved before they move at Last Call and after', () => {
    const sim = certified({ ...CREWED });
    everyCrew({}, sim);
    // what is left lies out of reach of the colonies and the flag, so that all stand idle until their next look for ground
    sweepDownTo(sim, lastCallAt(sim), [{ u: 3, v: 0.3 }]);
    run(sim, 1);
    expect(sim.s.lastCall).toBeGreaterThanOrEqual(0);
    sim.ev.length = 0;
    let before = 0;
    for (let k = 0; k < 12; k++) {
      if (sim.s.colonies.some((_, i) => colonyIdle(sim, i)) && flagIdle(sim)) before++;
      goesOnTheSame(sim, 61, undefined, `moment ${k}`);
    }
    expect(before, 'saved while they stood idle').toBeGreaterThan(0);
    expect(eventsOf(sim, 'colonyMoved').length).toBeGreaterThan(0);
    expect(eventsOf(sim, 'flagMoved').length).toBeGreaterThan(0);
  });
});

describe('tube travel and the Glazier', () => {
  const inp = (buttons = 0, mf = 0): Partial<InputFrame> => ({ mf, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.4, buttons });

  /** `n` in the hopper, swept by the deck somewhere else. */
  function load(sim: Sim, n: number): void {
    for (let t = TILES - 1; t >= 0 && sim.s.removedBy[SRC_RIDE] < n; t--) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_RIDE);
    sim.s.pouchN = sim.s.pouchMc = 0;
    sim.s.hopperN = n;
    sim.s.hopperMc = n * 100;
  }

  /** On the Glazier beside the chute, `n` in its hopper, and an inlet to go to. */
  function rider(n: number, perks: readonly string[] = []): Sim {
    const sim = newSim();
    own(sim, { [CERT_ITEM]: 5, 'carry.apron': 4, 'legs.permits': 3, 'legs.tubePass': 1, 'legs.zipline': 1, 'vac.unlock': 1, 'ride.unlock': 1, 'fan.unlock': 1 });
    expect(applyCommand(sim, { t: 'place', kind: 'inlet', ...goodSpot(sim, 'inlet', 40) })).toBe(true);
    for (const id of perks) {
      starsFor(sim, id);
      perk(sim, id, true);
    }
    const chute = sim.s.inlets[0];
    sim.s.p.u = chute.u + 1 / ringAt(chute.v);
    sim.s.p.v = chute.v;
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    load(sim, n);
    sim.ev.length = 0;
    return sim;
  }

  it('a ride while the hopper is unloading pays what has gone down and carries the rest; saved on the way, it arrives the same', () => {
    const n = Math.floor(TOOL_TUNING.rideUnloadRate * 3);
    const sim = rider(n);
    run(sim, 30, inp());
    expect(sim.s.unloadInlet).toBe(0);
    const left = sim.s.hopperN;
    expect(left).toBeLessThan(n);
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(true);
    const end = eventsOf(sim, 'unloadEnd');
    expect(end).toHaveLength(1);
    expect(end[0].n + sim.s.hopperN).toBe(n);
    run(sim, 40, inp(BTN_USE, 1));
    expect(travelling(sim)).toBe(true);
    expect(sim.s.hopperN).toBe(left);
    goesOnTheSame(sim, TRAVEL.tubeTicks, inp(BTN_USE, 1));
    // it came out by the other inlet, and unloads there
    expect(travelling(sim)).toBe(false);
    expect(sim.s.p.tool).toBe(TOOL_RIDE);
    expect(sim.s.unloadInlet).toBe(1);
    assertConservation(sim);
  });

  it('with Ride-On Pour, the whole hopper goes down as the ride comes out, in one go', () => {
    const sim = rider(0, ['rideOnPour']);
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(true);
    load(sim, 5000);
    const money = sim.s.money;
    run(sim, TRAVEL.tubeTicks - 1, inp());
    expect(sim.s.hopperN, 'nothing goes down on the way').toBe(5000);
    run(sim, 2, inp());
    expect(sim.s.hopperN).toBe(0);
    expect(sim.s.money - money).toBeGreaterThanOrEqual(500_000);
  });

  it('a gust called just before boarding goes on without the player, and the trip is the same after a save', () => {
    const sim = rider(100);
    const p = sim.s.p;
    const out = [0, 0];
    aimAngles(p.u, p.v, TOOL_TUNING.seatEye, p.u, p.v + 8 / R_TUBE, out);
    run(sim, 1, { yaw: 0, aimYaw: out[0], aimPitch: out[1], buttons: BTN_GUST });
    expect(sim.s.gust).not.toBeNull();
    const took = sim.s.removedBy[SRC_FAN];
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(true);
    goesOnTheSame(sim, TRAVEL.tubeTicks, inp());
    expect(sim.s.gust).toBeNull();
    expect(sim.s.removedBy[SRC_FAN]).toBeGreaterThan(took);
    expect(eventsOf(sim, 'gustEnd')).toHaveLength(1);
    assertConservation(sim);
  });

  it('nobody boards, drives or changes tools twice: every command on the way is refused and changes nothing', () => {
    const sim = rider(1000);
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(true);
    run(sim, 10, inp());
    const h = hashState(sim.s);
    for (const cmd of [{ t: 'tube', to: 0 }, { t: 'zip' }, { t: 'tool', tool: TOOL_VAC }, { t: 'bell' }, { t: 'home' }] as const) expect(applyCommand(sim, cmd), cmd.t).toBe(false);
    expect(hashState(sim.s)).toBe(h);
  });
});

describe('perks taken and put back', () => {
  /** What every perk works on: every certificate, every tool, the crew, three slots on the rail; and a busy pair of hands. */
  function whole(): Sim {
    const levels: Record<string, number> = {};
    for (const c of CATALOG) levels[c.id] = c.id === 'crew.fleet' ? 2 : levelCount(c);
    const sim = newSim();
    own(sim, levels);
    everyCrew({}, sim);
    return sim;
  }
  const BUSY: Partial<InputFrame> = { mf: 1, yaw: 0.4, aimYaw: 0.4, aimPitch: -0.5, buttons: BTN_USE | BTN_POUR | BTN_GUST | BTN_FORK };

  for (const def of PERKS.filter((p) => !p.planned)) {
    it(`${def.id}: at work, saved, put back in the middle of it for all its stars, and the rules read as before`, () => {
      const sim = whole();
      starsFor(sim, def.id);
      toPass(sim);
      const d0 = structuredClone(sim.d);
      const at0 = sim.sweepAt.slice();
      const free0 = starsFree(sim.s);
      perk(sim, def.id, true);
      expect(starsFree(sim.s)).toBe(free0 - def.price);
      expect(sim.d, 'it changes something').not.toEqual(d0);
      expect(applyCommand(sim, { t: 'tool', tool: TOOL_SCRAPER })).toBe(true);
      run(sim, 90, BUSY);
      goesOnTheSame(sim, 90, BUSY, 'held');
      const earned = starsFree(sim.s) + def.price;
      // out of the Pass's reach it stays; there, it goes back whatever is under way
      sim.s.p.u = 1;
      expect(applyCommand(sim, { t: 'perk', id: def.id, on: false })).toBe(false);
      perk(sim, def.id, false);
      expect(starsFree(sim.s)).toBe(earned);
      expect(sim.d).toEqual(d0);
      expect(sim.sweepAt).toEqual(at0);
      goesOnTheSame(sim, 90, BUSY, 'put back');
      // and it can be taken again, as if for the first time
      perk(sim, def.id, true);
      expect(sim.s.perksTaken).toBe(2);
      assertConservation(sim);
      assertHealthy(sim);
    });
  }

  it('the third hand put back with a full rail: the ticket too many stays until it is done, and no new one prints in its place', () => {
    const sim = whole();
    starsFor(sim, 'thirdHand');
    // far enough for the rail's last slot
    sweepDownTo(sim, TOTAL_SPRINKLES * 0.4);
    sim.s.bought = 100;
    run(sim, 2 * MIN);
    const slots = ticketSlots(sim);
    expect(sim.s.rail.length).toBe(slots);
    perk(sim, 'thirdHand', true);
    run(sim, 61);
    expect(sim.s.rail.length).toBe(slots + 1);
    perk(sim, 'thirdHand', false);
    goesOnTheSame(sim, 121);
    expect(sim.s.rail.length).toBe(slots + 1);
    const last = sim.s.rail[slots];
    // whatever it asks for, it is done
    last.count = 1;
    last.got = 1;
    last.base = Math.min(last.base, 0);
    run(sim, 121);
    expect(sim.s.rail.length).toBe(slots);
    expect(sim.s.rail.some((t) => t.k === last.k)).toBe(false);
  });

  it('Last Call, begun early, is not taken back with the perk; the save loads, and it does not begin twice', () => {
    const sim = certified({ 'crew.ants': 1 });
    starsFor(sim, 'earlyLastCall');
    perk(sim, 'earlyLastCall', true);
    sweepDownTo(sim, lastCallAt(sim));
    run(sim, 1);
    const began = sim.s.lastCall;
    expect(began).toBeGreaterThanOrEqual(0);
    perk(sim, 'earlyLastCall', false);
    expect(sim.s.remaining).toBeGreaterThan(lastCallAt(sim));
    goesOnTheSame(sim, 61);
    sim.ev.length = 0;
    sweepDownTo(sim, lastCallAt(sim) - 1);
    run(sim, 2);
    expect(eventsOf(sim, 'lastCall')).toEqual([]);
    expect(sim.s.lastCall).toBe(began);
  });
});

describe('the fan and Last Call', () => {
  /** Every zone certified, the fan owned, and up to `over` more left than Last Call's line, all of it just ahead of the player. */
  function windy(over: number): Sim {
    const sim = certified({ 'vac.unlock': 1, 'ride.unlock': 1, 'fan.unlock': 1, 'fan.length': levelCount(CATALOG[catalogIndex('fan.length')]), 'fan.width': levelCount(CATALOG[catalogIndex('fan.width')]) });
    sweepDownTo(sim, lastCallAt(sim) + over, [{ u: 0.1 + 10 / R_MAJOR, v: 0 }]);
    run(sim, 1);
    expect(sim.s.lastCall).toBe(-1);
    sim.s.p.u = 0.1;
    sim.s.p.v = 0;
    sim.ev.length = 0;
    return sim;
  }

  /** The gust key pressed for a tick, pointed `along` metres ahead. */
  function gust(sim: Sim, along = 6): void {
    const p = sim.s.p;
    const out = [0, 0];
    aimAngles(p.u, p.v, EYE_HEIGHT, p.u + along / ringAt(p.v), p.v, out);
    run(sim, 1, { yaw: 0, aimYaw: out[0], aimPitch: out[1], buttons: BTN_GUST });
    expect(sim.s.gust).not.toBeNull();
  }

  it('a gust that takes the counter over the line begins it once, runs on to its end, and saves on the way', () => {
    const sim = windy(3000);
    gust(sim);
    for (let i = 0; i < 200 && sim.s.lastCall < 0; i++) run(sim, 1);
    expect(sim.s.gust, 'still blowing when Last Call began').not.toBeNull();
    const took = sim.s.gust!.n;
    goesOnTheSame(sim, 5 * TICK_HZ);
    expect(sim.s.gust).toBeNull();
    const end = eventsOf(sim, 'gustEnd');
    expect(end).toHaveLength(1);
    expect(end[0].why).toBe('done');
    expect(end[0].n).toBeGreaterThan(took);
    expect(eventsOf(sim, 'lastCall')).toHaveLength(1);
    for (let k = 0; k < FINDS.length; k++) if (k !== HAIR_INDEX && sim.s.finds[k] !== FIND_TAKEN) expect(sim.s.findMark[k], FINDS[k].id).not.toBe(MARK_NONE);
    assertConservation(sim);
  });

  it('during Last Call the remote cools and blows as ever, and a gust over the protected sprinkle leaves it', () => {
    const sim = windy(3000);
    sweepDownTo(sim, lastCallAt(sim));
    run(sim, 1);
    expect(sim.s.lastCall).toBeGreaterThanOrEqual(0);
    const l = lastSprinkleAt(sim.world);
    // from 8 m short of it, straight at it
    sim.s.p.u = l.u - 8 / ringAt(l.v);
    sim.s.p.v = l.v;
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_FAN })).toBe(true);
    gust(sim);
    run(sim, Math.ceil(sim.d.fanCooldown * TICK_HZ) + 1);
    expect(sim.s.lastAlive).toBe(1);
    expect(sim.s.fanCd).toBe(0);
    sim.s.p.u = l.u - 8 / ringAt(l.v);
    gust(sim);
    assertConservation(sim);
  });
});

describe('time away and every crew', () => {
  it('each kind of crew alone, and all of them together, do away what they would have done with the player idle', () => {
    const kinds = { colony: SRC_ANTS, bots: SRC_BOTS, post: SRC_POSTS, flag: SRC_FLIES_PARKED } as const;
    for (const kind of [...Object.keys(kinds), 'all'] as (keyof typeof kinds | 'all')[]) {
      const make = (): Sim => {
        const sim = everyCrew();
        if (kind === 'all') return sim;
        if (kind !== 'colony') sim.s.colonies.length = 0;
        if (kind !== 'post') sim.s.inlets = sim.s.inlets.filter((i) => i.kind !== 2);
        if (kind !== 'flag') sim.s.flag = null;
        if (kind !== 'bots') for (const b of sim.s.bots) b.block = -1;
        return sim;
      };
      const away = make();
      const stay = make();
      expect(applyCommand(away, { t: 'away', ticks: 6 * MIN })).toBe(true);
      run(stay, 6 * MIN);
      CREW.forEach((src, i) => {
        const [a, b] = [by(away)[i], by(stay)[i]];
        if (kind !== 'all' && kinds[kind] !== src) expect([a, b], `${kind}: source ${src}`).toEqual([0, 0]);
        else {
          expect(b, `${kind}: source ${src}`).toBeGreaterThan(0);
          expect(Math.abs(a - b), `${kind}: source ${src}, away ${a}, idle ${b}`).toBeLessThanOrEqual(0.02 * b + 60);
        }
      });
      expect(eventsOf(away, 'away')[0].removed).toEqual(by(away));
      goesOnTheSame(away, 61, undefined, kind);
    }
  });

  /** Every crew at work on what is left round it, just over Last Call's line. */
  function nearTheLine(): Sim {
    const sim = certified({ ...CREWED });
    everyCrew({}, sim);
    const near = [...sim.s.colonies, ...sim.s.inlets.filter((i) => i.kind === 2), sim.s.flag!, ...sim.s.bots.map((b) => ({ u: blockCenterU(b.block), v: blockCenterV(b.block) }))];
    sweepDownTo(sim, lastCallAt(sim) + 2000, near);
    expect(sim.s.remaining).toBeGreaterThan(lastCallAt(sim));
    return sim;
  }

  it('an absence that takes the counter over the line begins Last Call on the way, and the crew find their own ground from then on', () => {
    const sim = nearTheLine();
    sim.ev.length = 0;
    const t0 = sim.s.tick;
    expect(applyCommand(sim, { t: 'away', ticks: 30 * MIN })).toBe(true);
    const r = eventsOf(sim, 'away')[0];
    expect(eventsOf(sim, 'lastCall')).toHaveLength(1);
    expect(sim.s.lastCall).toBeGreaterThan(t0);
    expect(sim.s.lastCall).toBeLessThan(t0 + r.ticks);
    // told on their own, as in play: every find still out there is on the map
    expect(eventsOf(sim, 'findMarked').length).toBeGreaterThan(0);
    // as idling would have gone
    const stay = nearTheLine();
    run(stay, r.ticks);
    const [a, b] = [sim, stay].map((x) => by(x).reduce((n, k) => n + k, 0));
    expect(Math.abs(a - b), `away ${a}, idle ${b}`).toBeLessThanOrEqual(0.03 * b + 60);
    goesOnTheSame(sim, 61);
  });

  it('an absence that ends the work leaves the protected sprinkle, stops there and pays what the player carried', () => {
    const sim = nearTheLine();
    // all but what the colony at the Pass has within its reach
    const c = sim.s.colonies[0];
    const near = new Set(tilesInRange(c.u, c.v, 5));
    for (let t = 0; t < TILES; t++) if (sim.s.tileDone[t] === 0 && !near.has(t)) sweepTile(sim, t, SRC_FAN);
    sim.s.pouchN = 50;
    sim.s.pouchMc = 50_000;
    const left = sim.s.remaining;
    expect(left).toBeGreaterThan(100);
    sim.ev.length = 0;
    const earned = sim.s.earned;
    let hours = 0;
    while (sim.s.remaining > 1 && hours++ < 40) applyCommand(sim, { t: 'away', ticks: 30 * MIN });
    expect(sim.s.remaining).toBe(1);
    expect(sim.s.lastAlive).toBe(1);
    expect(eventsOf(sim, 'lastOne')).toHaveLength(1);
    expect(sim.s.pouchN).toBe(0);
    expect(sim.s.earned - earned).toBeGreaterThanOrEqual(50_000);
    const last = eventsOf(sim, 'away').at(-1)!;
    expect(last.end).toBe('idle');
    // and nothing more is ever done, or charged for
    run(sim, 1);
    const tick = sim.s.tick;
    expect(applyCommand(sim, { t: 'away', ticks: 30 * MIN })).toBe(false);
    expect(sim.s.tick).toBe(tick);
    goesOnTheSame(sim, 61);
  });

  it('a chain left burning goes off on the first tick back, all of it, and a save made then loads', () => {
    const sim = everyCrew();
    const w = sim.world;
    const cells: number[] = [];
    for (let k = 0; k < w.zoneTileCount[3] && cells.length < 200; k++) {
      const c0 = tileOriginCell(w.tilesByZone[w.zoneTileOffset[3] + k]);
      for (let q = 0; q < 64; q++) if (isCandyCell(w, c0 + ((q >> 3) << GU_SHIFT) + (q & 7))) cells.push(c0 + ((q >> 3) << GU_SHIFT) + (q & 7));
    }
    // a vein of some length, still burning after a third of a second
    for (const cell of cells) {
      removeBits(sim, cell, 1 << candySlot(w, cell), SRC_TWEEZERS);
      if (sim.s.pops.length > 20) break;
    }
    run(sim, 1);
    expect(sim.s.pops.length).toBeGreaterThan(5);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'away', ticks: 5 * MIN })).toBe(true);
    // (the game applies a command at the start of a tick, so no save is ever made between the two: game.ts, tick)
    run(sim, 1);
    expect(sim.s.pops).toEqual([]);
    expect(sim.s.chains).toEqual([]);
    expect(eventsOf(sim, 'chain').length).toBeGreaterThan(0);
    goesOnTheSame(sim, 61);
    assertConservation(sim);
  });

  it('nobody works away on a No Crew shift, whatever perks for the crew came along', () => {
    const first = newSim();
    for (const id of ['nightShift', 'colonyMove', 'botFollow']) first.s.perks[PERKS.findIndex((p) => p.id === id)] = 1;
    first.s.endTick = 1;
    const sim = attachSim(worldFor(), secondHelping(first.s, worldFor(), MODE_NO_CREW));
    refreshDerived(sim);
    run(sim, 5);
    const h = hashState(sim.s);
    expect(applyCommand(sim, { t: 'away', ticks: 90 * MIN })).toBe(false);
    expect(hashState(sim.s)).toBe(h);
    expect(crewWork(sim, 1, true)).toBe(0);
  });
});

describe('a Second Helping, its perks and its plaques', () => {
  /** A finished first shift with these perks and every plaque a first shift can give but `less`; then the second. */
  function second(perks: readonly string[], less: readonly string[], mode = MODE_SECONDS): Sim {
    const first = newSim();
    expect(first.s.mode).toBe(MODE_FIRST);
    for (const id of perks) first.s.perks[PERKS.findIndex((p) => p.id === id)] = 1;
    ACHIEVEMENTS.forEach((a, i) => {
      if (a.badge !== true && !less.includes(a.id)) first.s.ach[i] = 1;
    });
    first.s.endTick = 1;
    const w = worldFor(HOUSE_SEED);
    const sim = attachSim(w, secondHelping(first.s, w, mode));
    refreshDerived(sim);
    return sim;
  }
  const plaques = (sim: Sim): string[] => eventsOf(sim, 'achievement').map((e) => ACHIEVEMENTS[e.index].id);

  it('earns only the plaques still missing, by the play of this shift, and keeps them through a save', () => {
    const sim = second([], ['firstPluck', 'refund', 'bigChain']);
    run(sim, 5);
    expect(plaques(sim), 'none for what the last shift did').toEqual([]);
    for (let i = 0; i < 600 && sim.s.plucked === 0; i++) step(sim, aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw));
    expect(sim.s.plucked).toBe(1);
    expect(plaques(sim)).toEqual(['firstPluck']);
    const back = reload(sim);
    back.ev.length = 0;
    run(back, 120);
    expect(plaques(back)).toEqual([]);
  });

  it('a kept perk for something not owned yet waits for it, can be put back for its stars, and is then offered only once it is there', () => {
    const sim = second(['fanBounce', 'sweepSpread'], []);
    const price = (id: string): number => PERKS.find((p) => p.id === id)!.price;
    expect(sim.s.starsBy[STAR_KEPT]).toBe(price('fanBounce') + price('sweepSpread'));
    expect(starsFree(sim.s)).toBe(0);
    goesOnTheSame(sim, 61);
    perk(sim, 'fanBounce', false);
    expect(starsFree(sim.s)).toBe(price('fanBounce'));
    expect(applyCommand(sim, { t: 'perk', id: 'fanBounce', on: true }), 'no fan yet').toBe(false);
    goesOnTheSame(sim, 61);
    own(sim, { 'fan.unlock': 1 });
    perk(sim, 'fanBounce', true);
    expect(starsFree(sim.s)).toBe(0);
    goesOnTheSame(sim, 61);
  });

  it('on a No Crew shift every plaque but those for the crew can still be earned, and its bell gives both badges', () => {
    const sim = second(['nightShift'], [], MODE_NO_CREW);
    expect(starsFree(sim.s)).toBe(0);
    // a crew perk is no use here: its stars are the player's again
    perk(sim, 'nightShift', false);
    expect(starsFree(sim.s)).toBeGreaterThan(0);
    expect(sim.s.perksBack).toBe(1);
    goesOnTheSame(sim, 61);
    sim.ev.length = 0;
    sim.s.endTick = sim.s.tick;
    run(sim, 1);
    expect(plaques(sim).sort()).toEqual(['noCrew', 'secondHelping']);
  });
});
