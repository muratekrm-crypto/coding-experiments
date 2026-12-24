// The feedback table's new sights in the world (src/content/feedback.ts; job M6-21), between the rules'
// events and the effects that draw them:
//   - a tile finished: its stragglers leap to whoever finished it (fx.ts leaps), and a gloss wipe crosses it
//     (sheen.ts);
//   - a zone finished: a gloss wipe rolls across the zone (sheen.ts) and confetti falls round the player (not
//     with reduced motion); a zone certified: a colour wave rolls across it (sheen.ts);
//   - the brush, the scraper and the Glazier's deck: what they take skitters a short way before lifting (the
//     vac's pieces skid into its nozzle already: renderer.ts pulls), and the glaze they cleaned is left wet
//     and glossy for a moment (trail.ts);
//   - pouring: the inlet's own counter spins (counters.ts).
// Every one is capped, and what is over a cap is merged into fewer, larger effects that stand for all of it
// (a puff of sugar dust as large as the square root of how many pieces it stands for), never dropped. It
// reads the rules' state and events and decides nothing about the game.

import type { IUniform } from 'three';
import { FEEDBACK_CAPS, FEEDBACK_TIMES } from '../content/feedback.ts';
import { saw } from '../platform/sights.ts';
import { wrapPi } from '../sim/dmath.ts';
import { popcount16 } from '../sim/hash.ts';
import { DU, DV, GU, GU_MASK, GU_SHIFT, GV, R_TUBE, TILES, TU, TU_SHIFT, V_MAX, ringAt, surfDist, surfacePoint, tileOfCell } from '../sim/geom.ts';
import { SRC_ANTS, SRC_BOTS, SRC_BRUSH, SRC_FAN, SRC_FLIES, SRC_FLIES_PARKED, SRC_POSTS, SRC_RIDE, SRC_SCRAPER, SRC_VAC, isPlayerSource, type Sim, type SimEvent } from '../sim/state.ts';
import { InletCounters } from './counters.ts';
import type { CrewView } from './crewview.ts';
import { LEAP_FLIGHT, LEAP_SLOTS, SKITTER_FLIGHT, type Effects } from './fx.ts';
import { pieceAsset } from './field.ts';
import { POST_MOUTH } from './placed.ts';
import { SHEEN_WAVE, SHEEN_ZONE, Sheens } from './sheen.ts';
import type { SwarmView } from './swarm.ts';
import { GlossTrail, WET_BLADE, WET_BRUSH, WET_VAC } from './trail.ts';

/** Confetti papers in one zone's burst, and how far ahead of the player and how wide it falls (metres). */
export const CONFETTI_BURST = 140;
const CONFETTI_AHEAD = 2.2;
const CONFETTI_SPREAD = 3.4;
/** No paper falls closer to the player than this (metres, along the glaze): one passing the eye is a smear across the view. */
const CONFETTI_CLEAR = 1.4;
/** How far a trail point's patch reaches past the spread of what was taken there, and its least and most (metres). */
const TRAIL_PAD = 0.2;
const TRAIL_MIN = 0.25;
const TRAIL_MAX = 1.8;
/**
 * A finished tile stays wet about its middle: this far (metres), so near the player, and this many of those finished in a frame. (No
 * farther: one circle bounds all that is wet, and a tile far off would have the glaze's shader look for wetness over the whole view.)
 */
const WET_TILE_R = 1.15;
const WET_RANGE = 5;
const WET_TILES = 2;
/** Where a tile's stragglers leap to: the mouth of a busbot, a colony's box and the swarm's cloud are this high (metres). */
const BOT_MOUTH = 0.35;
const COLONY_MOUTH = 0.12;
/** Frames of leaps and skitters remembered for the flyers' budget (more than a leap's flight at 60 frames a second). */
const ALOFT_FRAMES = 64;
/** Tiles a frame can queue for leaps: as many as the rules' particle hints hold cells (sim.fx). */
const TILE_QUEUE = 4096;
/** The blast-marks value for a piece that a leap took (renderer.ts blastOf: 0 is free, 1..254 a blast, 255 a far blast). */
export const LEAP_MARK = 254;

const _p = new Float64Array(3);

export class Juice {
  readonly sheens: Sheens;
  readonly trail: GlossTrail;
  readonly counters: InletCounters;
  /** Reduced motion: no confetti. */
  reducedMotion = false;
  /**
   * For tests: the stragglers the rules swept (the tileDone events' counts), and of those drawn this frame the
   * pieces that leapt (or were blown, under the fan), that were in a tile's puff, and that were beyond view; tiles
   * whose stragglers leapt in view and beyond it, tiles past the frame's queue (their wipe only); the area tools'
   * pieces, those that skittered, those in a puff and the vac's (its skid: renderer.ts pulls); confetti bursts
   * (zones finished in one frame are one), and confetti papers merged into the fall past the pool's worth that
   * may wait for room; frames whose list of pieces from the rules came full (its room, 4,096 cells, all used:
   * the rules may have had more for that frame).
   */
  readonly seen = {
    stragglers: 0,
    leapt: 0,
    leapPuffed: 0,
    leapUnseen: 0,
    leapTiles: 0,
    leapFar: 0,
    leapOver: 0,
    areaPieces: 0,
    areaSkitter: 0,
    areaPuffed: 0,
    areaVac: 0,
    confettiBursts: 0,
    confettiHeld: 0,
    fxFull: 0,
  };
  private readonly fx: Effects;
  /**
   * Tiles finished since the last frame and who finished each, as many as the rules' particle hints can hold
   * cells (a tile past that has no stragglers in them to draw: it has its wipe); and, while a frame draws their
   * leaps, each one's index (plus one) by tile, where its stragglers go, whether it is in view, and its puff.
   */
  private readonly tiles = new Int32Array(TILE_QUEUE);
  private readonly srcs = new Uint8Array(TILE_QUEUE);
  private nTiles = 0;
  private readonly slotOf = new Uint16Array(TILES);
  private readonly mouths = new Int8Array(TILE_QUEUE);
  private readonly near = new Uint8Array(TILE_QUEUE);
  private readonly rest = new Int32Array(TILE_QUEUE);
  private readonly restId = new Int32Array(TILE_QUEUE);
  /** Whether a tile queued for leaps had any of its stragglers drawn this frame (leaping, blown or in its puff). */
  private readonly drew = new Uint8Array(TILE_QUEUE);
  /** Zones finished since the last frame (their confetti waits for the frame, to fall where the eye is). */
  private confettiZones = 0;
  /** Papers owed to the fall that the pool had no room for yet: thrown as papers land (at most a pool's worth waits). */
  private confettiOwed = 0;
  /** The leaps and skitters set off in recent frames (fx time each landed by, and how many): the flyers' budget. */
  private readonly aloftUntil = new Float64Array(ALOFT_FRAMES);
  private readonly aloftN = new Int32Array(ALOFT_FRAMES);
  private aloftK = 0;
  /** Each leap mouth's world position is held until its last piece has landed (fx time). */
  private readonly leapUntil = new Float64Array(LEAP_SLOTS);
  private lastFxTime = 0;
  private seed = 0x2545f491;
  /** Which way the brush was drawn last, 1 or -1. */
  private stroke = 1;

  /** `sheens` and `trail` are made first: their uniforms go into the shared set before the glaze's and the pieces' materials. */
  constructor(fx: Effects, sheens: Sheens, trail: GlossTrail, shared: Record<string, IUniform>, hdr: boolean) {
    this.fx = fx;
    this.sheens = sheens;
    this.trail = trail;
    this.counters = new InletCounters(shared, hdr);
  }

  /** The uniforms the glaze and the pieces read (added to the renderer's shared set before any material is made). */
  static uniforms(sheens: Sheens, trail: GlossTrail): Record<string, IUniform> {
    return {
      uSheen: sheens.uSheen,
      uSheenK: sheens.uSheenK,
      uSheenN: sheens.uSheenN,
      uSheenGloss: sheens.uSheenGloss,
      uSheenWave: sheens.uSheenWave,
      uTrail: trail.uTrail,
      uTrailWay: trail.uTrailWay,
      uTrailK: trail.uTrailK,
      uTrailB: trail.uTrailB,
    };
  }

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  set calm(on: boolean) {
    this.sheens.calm = on;
    this.trail.calm = on;
  }

  /** An event of the rules (renderer.onEvent). */
  event(sim: Sim, ev: SimEvent): void {
    switch (ev.t) {
      case 'tileDone':
        this.seen.stragglers += ev.n;
        this.sheens.tile(ev.tile);
        if (this.nTiles < TILE_QUEUE) {
          this.tiles[this.nTiles] = ev.tile;
          this.srcs[this.nTiles] = ev.src;
          this.nTiles++;
        } else this.seen.leapOver++;
        break;
      case 'zoneDone':
        this.sheens.roll(SHEEN_ZONE, ev.zone, sim.s.p.u, sim.s.p.v);
        if (!this.reducedMotion) this.confettiZones++;
        break;
      case 'cert':
        this.sheens.roll(SHEEN_WAVE, ev.zone, sim.s.p.u, sim.s.p.v);
        break;
      case 'pourStart':
      case 'unloadStart':
        this.counters.start(sim, ev.inlet);
        saw('counterSpin');
        break;
      case 'pourEnd':
      case 'unloadEnd':
        this.counters.end(sim, ev.inlet, ev.n);
        saw('counterHold');
        break;
      case 'pickup':
        // an inlet or a post taken out of the list: the counters after it move down a place with their inlets
        if (ev.kind === 'inlet' || ev.kind === 'post') this.counters.gone(sim, ev.index);
        break;
      default:
        break;
    }
  }

  /**
   * Another game on screen (renderer.setWorld): nothing carries over. The wipes and the waves, the wet glaze, the
   * tiles whose stragglers were to leap, the confetti owed, the pieces counted as in the air and the mouths held
   * for them all go. The inlets' counters know the game they belong to (counters.ts), and the rest is worked out
   * anew in each frame that reads it.
   */
  clear(): void {
    this.sheens.clear();
    this.trail.clear();
    this.nTiles = 0;
    this.confettiZones = 0;
    this.confettiOwed = 0;
    this.aloftUntil.fill(0);
    this.aloftN.fill(0);
    this.aloftK = 0;
    this.leapUntil.fill(0);
    this.lastFxTime = 0;
    this.stroke = 1;
  }

  /**
   * Once a display frame, after the candy's blasts have marked what they took (`mark`, renderer.ts blastOf)
   * and before the vac's, the posts' and the swarm's pulls: the leaps mark what they take, so that nothing is
   * drawn twice. `facing`: the player's heading (radians from +u toward +v), where the confetti falls ahead.
   */
  frame(sim: Sim, u: number, v: number, facing: number, dt: number, mark: Uint8Array, swarm: SwarmView, crew: CrewView): void {
    if (this.fx.time < this.lastFxTime) {
      this.leapUntil.fill(0);
      this.aloftN.fill(0);
    }
    this.lastFxTime = this.fx.time;
    if (sim.fx.n >= sim.fx.cells.length) this.seen.fxFull++;
    if (this.nTiles > 0) this.leaps(sim, u, v, mark, swarm, crew);
    this.areaTools(sim, u, v, mark);
    if (this.confettiZones > 0 || this.confettiOwed > 0) this.confetti(u, v, facing);
    this.sheens.update(dt, u, v, sim.world.tileZone);
    this.trail.update(dt);
    this.counters.update(sim, u, v, dt);
  }

  /** How many more leaping or skittering pieces may set off now (FEEDBACK_CAPS.flyersAloft less those still in the air). */
  private aloftRoom(): number {
    const now = this.fx.time;
    let up = 0;
    for (let k = 0; k < ALOFT_FRAMES; k++) if (this.aloftUntil[k] > now) up += this.aloftN[k];
    return Math.max(0, FEEDBACK_CAPS.flyersAloft - up);
  }

  /** `n` pieces set off now that are in the air for up to `secs`. */
  private aloft(n: number, secs: number): void {
    if (n <= 0) return;
    this.aloftUntil[this.aloftK] = this.fx.time + secs * 1.2 + 0.1;
    this.aloftN[this.aloftK] = n;
    this.aloftK = (this.aloftK + 1) % ALOFT_FRAMES;
  }

  /** A mouth for a leap to world point p: one already aimed there, or a free one; 0 when none is free (the pieces are a puff). */
  private mouthAt(x: number, y: number, z: number): number {
    const to = this.fx.uLeapTo.value;
    const now = this.fx.time;
    for (let k = 0; k < LEAP_SLOTS; k++) {
      const q = to[k];
      if (this.leapUntil[k] > now && (q.x - x) ** 2 + (q.y - y) ** 2 + (q.z - z) ** 2 < 0.25) {
        this.leapUntil[k] = now + LEAP_FLIGHT * 1.25;
        return k + 1;
      }
    }
    for (let k = 0; k < LEAP_SLOTS; k++) {
      if (this.leapUntil[k] <= now) {
        to[k].set(x, y, z);
        this.leapUntil[k] = now + LEAP_FLIGHT * 1.25;
        return k + 1;
      }
    }
    return -1;
  }

  /** Where tile `tile`'s stragglers go: 0 the pouch, 1.. a leap mouth, -1 nowhere to leap (a puff), -2 blown off (the fan). */
  private collector(sim: Sim, tile: number, src: number, swarm: SwarmView, crew: CrewView): number {
    if (src === SRC_FAN) return -2;
    if (src === SRC_FLIES || src === SRC_FLIES_PARKED) {
      const c = swarm.centre[src === SRC_FLIES ? 0 : 1];
      return this.mouthAt(c.x, c.y, c.z);
    }
    if (isPlayerSource(src)) return 0;
    const tu = ((tile & (TU - 1)) * 8 + 4) * DU;
    const tv = -V_MAX + ((tile >> TU_SHIFT) * 8 + 4) * DV;
    let bu = 0;
    let bv = 0;
    let lift = 0;
    let best = Infinity;
    if (src === SRC_POSTS) {
      for (const it of sim.s.inlets) {
        if (it.kind !== 2) continue;
        const d = surfDist(tu, tv, it.u, it.v);
        if (d < best) [best, bu, bv, lift] = [d, it.u, it.v, POST_MOUTH];
      }
    } else if (src === SRC_ANTS) {
      for (const c of sim.s.colonies) {
        const d = surfDist(tu, tv, c.u, c.v);
        if (d < best) [best, bu, bv, lift] = [d, c.u, c.v, COLONY_MOUTH];
      }
    } else if (src === SRC_BOTS) {
      for (let i = 0; i < sim.s.bots.length; i++) {
        const b = crew.botAt(i);
        if (!b) continue;
        const d = surfDist(tu, tv, b.u, b.v);
        if (d < best) [best, bu, bv, lift] = [d, b.u, b.v, BOT_MOUTH];
      }
    }
    if (best === Infinity) return -1;
    surfacePoint(bu, bv, lift, _p);
    return this.mouthAt(_p[0], _p[1], _p[2]);
  }

  /** Each finished tile's stragglers (this frame's removals in it) leap to its collector, up to the frame's cap; the rest are a puff at the tile. */
  private leaps(sim: Sim, u: number, v: number, mark: Uint8Array, swarm: SwarmView, crew: CrewView): void {
    const f = sim.fx;
    const w = sim.world;
    const cap = Math.min(FEEDBACK_CAPS.leapsPerFrame, this.aloftRoom());
    const nt = this.nTiles;
    let wetted = 0;
    for (let k = 0; k < nt; k++) {
      const tile = this.tiles[k];
      const tu = ((tile & (TU - 1)) * 8 + 4) * DU;
      const tv = -V_MAX + ((tile >> TU_SHIFT) * 8 + 4) * DV;
      const near = surfDist(u, v, tu, tv) <= FEEDBACK_CAPS.sheenRange;
      this.slotOf[tile] = k + 1;
      this.near[k] = near ? 1 : 0;
      this.mouths[k] = near ? this.collector(sim, tile, this.srcs[k], swarm, crew) : -1;
      this.rest[k] = 0;
      this.drew[k] = 0;
      if (near && wetted < WET_TILES && surfDist(u, v, tu, tv) <= WET_RANGE) {
        this.trail.tile(tu, tv, WET_TILE_R, FEEDBACK_TIMES.tileWipe * 0.6);
        wetted++;
      }
      if (near) this.seen.leapTiles++;
      else this.seen.leapFar++;
    }
    let drawn = 0;
    for (let i = 0; i < f.n; i++) {
      if (mark[i] !== 0) continue;
      const cell = f.cells[i];
      const k = this.slotOf[tileOfCell(cell)] - 1;
      if (k < 0) continue;
      mark[i] = LEAP_MARK;
      if (this.near[k] === 0) {
        this.seen.leapUnseen += popcount16(f.masks[i]);
        continue;
      }
      const mouth = this.mouths[k];
      this.drew[k] = 1;
      let m = f.masks[i];
      while (m !== 0) {
        const bit = m & -m;
        m ^= bit;
        const slot = 31 - Math.clz32(bit);
        const id = (cell << 4) | slot;
        if (drawn < cap && mouth >= 0) {
          this.fx.leap(pieceAsset(w, cell, slot), id, mouth, (drawn / cap) * 0.06);
          drawn++;
        } else if (drawn < cap && mouth === -2 && this.fx.gusted(pieceAsset(w, cell, slot), id, (sim.s.gust ? sim.s.gust.yaw : 0) + (this.rnd() - 0.5) * 0.5, (drawn / cap) * 0.06)) {
          // blown off by the gust that finished the tile (into the spray's pool: when that is full, into the puff)
          drawn++;
        } else {
          this.rest[k]++;
          this.restId[k] = id;
        }
      }
    }
    for (let k = 0; k < nt; k++) {
      this.slotOf[this.tiles[k]] = 0;
      if (this.rest[k] > 0) this.fx.puff(this.restId[k], this.rest[k]);
      if (this.drew[k] !== 0) saw('leap');
      this.seen.leapPuffed += this.rest[k];
    }
    this.seen.leapt += drawn;
    this.aloft(drawn, LEAP_FLIGHT);
    this.nTiles = 0;
  }

  /**
   * The brush's, the scraper's and the deck's pieces skitter along the stroke before they lift, a few a frame,
   * the rest one puff a frame; and the patch all the area tools (the vac's too) took from is laid on the trail.
   */
  private areaTools(sim: Sim, u: number, v: number, mark: Uint8Array): void {
    const f = sim.fx;
    let by = 0;
    const w = sim.world;
    const p = sim.s.p;
    const cap = Math.min(FEEDBACK_CAPS.skitterPerFrame, this.aloftRoom());
    let n = 0;
    let su = 0;
    let sv = 0;
    let suu = 0;
    let svv = 0;
    let drawn = 0;
    let rest = 0;
    let restId = -1;
    const ring = ringAt(v);
    for (let i = 0; i < f.n; i++) {
      const src = f.src[i];
      if (src !== SRC_BRUSH && src !== SRC_SCRAPER && src !== SRC_RIDE && src !== SRC_VAC) continue;
      if (mark[i] !== 0) continue;
      const cell = f.cells[i];
      const cu = ((cell & GU_MASK) + 0.5) * DU;
      const cv = -V_MAX + ((cell >>> GU_SHIFT) + 0.5) * DV;
      const du = wrapPi(cu - u) * ring;
      const dv = (cv - v) * R_TUBE;
      by = src;
      n++;
      su += du;
      sv += dv;
      suu += du * du;
      svv += dv * dv;
      const pieces = popcount16(f.masks[i]);
      this.seen.areaPieces += pieces;
      if (src === SRC_VAC) {
        this.seen.areaVac += pieces;
        continue;
      }
      // the brush pushes them away from the player; the scraper's blade and the deck, along their heading
      const az = src === SRC_BRUSH ? Math.atan2(dv, du) : src === SRC_RIDE ? p.rideYaw : p.yaw;
      let m = f.masks[i];
      while (m !== 0) {
        const bit = m & -m;
        m ^= bit;
        const slot = 31 - Math.clz32(bit);
        const id = (cell << 4) | slot;
        if (drawn < cap) {
          if (src === SRC_BRUSH) this.fx.skitter(pieceAsset(w, cell, slot), id, az + (this.rnd() - 0.5) * 0.7, (drawn / cap) * 0.016);
          else this.fx.shove(pieceAsset(w, cell, slot), id, az + (this.rnd() - 0.5) * 0.3, src === SRC_RIDE ? p.rideV : Math.sqrt(p.ve * p.ve + p.vs * p.vs), (drawn / cap) * 0.016);
          drawn++;
        } else {
          rest++;
          restId = id;
        }
      }
    }
    if (rest > 0) this.fx.puff(restId, rest);
    if (drawn + rest > 0) saw('skitter');
    this.seen.areaSkitter += drawn;
    this.seen.areaPuffed += rest;
    this.aloft(drawn, SKITTER_FLIGHT);
    if (n === 0) return;
    const mu = su / n;
    const mv = sv / n;
    const spread = Math.sqrt(Math.max(0, suu / n - mu * mu + svv / n - mv * mv));
    // a blade wets the glaze as wide as it is; the brush and the vac as far as what they took lay apart. The brush is drawn across the
    // view, one stroke this way, the next that way, never quite alike
    const blade = by === SRC_SCRAPER ? sim.d.bladeWidth : by === SRC_RIDE ? sim.d.deckWidth : 0;
    const r = blade > 0 ? blade * 0.5 + 0.03 : Math.min(TRAIL_MAX, Math.max(TRAIL_MIN, spread * 1.3 + TRAIL_PAD));
    this.stroke = -this.stroke;
    const way = by === SRC_BRUSH ? Math.atan2(mv, mu) + this.stroke * (0.9 + 0.5 * this.rnd()) : by === SRC_RIDE ? p.rideYaw : p.yaw;
    this.trail.add(u + mu / ring, v + mv / R_TUBE, r, way, blade > 0 ? WET_BLADE : by === SRC_BRUSH ? WET_BRUSH : WET_VAC);
    saw('trail');
  }

  /**
   * Confetti over a finished zone: papers thrown up ahead of the player, fluttering down onto the glaze. A zone
   * finished while papers fall adds to the same fall (FEEDBACK_CAPS.confetti): its papers take the room the pool
   * has, and the rest wait for papers to land and come down after them, so that the fall goes on longer; a paper
   * still falling or lying is never written over. At most a pool's worth waits; papers past that are merged into
   * the fall, which stands for every zone in it (counted in `confettiHeld`).
   */
  private confetti(u: number, v: number, facing: number): void {
    const zones = this.confettiZones;
    this.confettiZones = 0;
    if (this.reducedMotion) {
      this.confettiOwed = 0;
      return;
    }
    if (zones > 0) {
      // zones finished together are one burst
      this.confettiOwed += CONFETTI_BURST * zones;
      this.seen.confettiBursts++;
      saw('confetti');
    }
    let n = Math.min(this.confettiOwed, this.fx.confettiRoom());
    this.confettiOwed -= n;
    if (this.confettiOwed > FEEDBACK_CAPS.confetti) {
      this.seen.confettiHeld += this.confettiOwed - FEEDBACK_CAPS.confetti;
      this.confettiOwed = FEEDBACK_CAPS.confetti;
    }
    const ring = ringAt(v);
    const c = Math.cos(facing);
    const s = Math.sin(facing);
    for (; n > 0; n--) {
      const a = this.rnd() * Math.PI * 2;
      const r = CONFETTI_SPREAD * Math.sqrt(this.rnd());
      let along = CONFETTI_AHEAD + r * Math.cos(a);
      let across = r * Math.sin(a);
      const d = Math.hypot(along, across);
      if (d < CONFETTI_CLEAR) {
        // pushed out from the player to the clear ring (straight ahead if it fell on the player)
        const k = d > 1e-3 ? CONFETTI_CLEAR / d : 0;
        along = d > 1e-3 ? along * k : CONFETTI_CLEAR;
        across *= k;
      }
      const pu = u + (c * along - s * across) / ring;
      const pv = v + (s * along + c * across) / R_TUBE;
      if (pv <= -V_MAX || pv >= V_MAX) continue;
      const cx = ((Math.floor(pu / DU) % GU) + GU) % GU;
      const cy = Math.min(GV - 1, Math.floor((pv + V_MAX) / DV));
      const id = (((cy << GU_SHIFT) | cx) << 4) | Math.floor(this.rnd() * 16);
      if (!this.fx.confetti(id >>> 0, 1.5 + 1.6 * this.rnd(), this.rnd() * 0.18)) {
        // (the room was counted this frame, so this does not happen; if it did, the papers would wait)
        this.confettiOwed += n;
        break;
      }
    }
  }
}
