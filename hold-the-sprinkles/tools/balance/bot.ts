// A model player that plays the real simulation through the same doors as a
// person: an input frame every tick (move, look, use, pour) and the commands
// the interface sends (choose a tool, buy, place, pick up). It never touches
// the state directly. The model's numbers (docs/SPEC.md, models.ts) shape how
// well it plays:
//
//  - share of raw rate: actions are rationed to that share of the tool's
//    maximum while it works (moving between nearby patches included);
//  - overlap: brush strokes sit on a lattice and scraper lanes on a spacing
//    that lose that share of width (strokes can never lose less than the 17%
//    that discs need to cover a plane);
//  - extra distance: travel goes at 1 / (1 + extra) of the speed;
//  - catalog visits, reading pauses and idle blocks are spent standing still.
//
// Where it works: every tile sorted by distance from its "anchor" (the inlet it
// pours into), nearest unfinished certified tile first. It places a tube inlet
// at the work when the nearest one is far, and ant colonies just beyond it, and
// moves them when their area is done. Placing and picking up happen in the
// world, within reach, as the M2 interface allows.

import { CATALOG } from '../../src/content/catalog.ts';
import { passProp } from '../../src/content/pass.ts';
import { PLACE_TUNING } from '../../src/content/place.ts';
import { TOOL_BRUSH, TOOL_SCRAPER, TOOL_TUNING, TOOL_TWEEZERS } from '../../src/content/tools.ts';
import { PI, datan2, wrapPi, wrapTau } from '../../src/sim/dmath.ts';
import {
  CELL_H,
  DENSITY,
  DU,
  DV,
  EYE_HEIGHT,
  GU_MASK,
  GU_SHIFT,
  GV,
  R_MAJOR,
  R_TUBE,
  TILES,
  TU,
  TU_SHIFT,
  V_MAX,
  aimAngles,
  ringAt,
  slotHash,
  slotU,
  slotV,
  surfDist,
  tileCenterU,
  tileCenterV,
} from '../../src/sim/geom.ts';
import {
  BTN_POUR,
  BTN_SPRINT,
  BTN_USE,
  DT,
  applyCommand,
  colonyIdle,
  freeToPlace,
  inletInReach,
  rawRate,
  spotRefusal,
  tilesInRange,
  type Command,
  type InputFrame,
  type Sim,
  type SimEvent,
} from '../../src/sim/index.ts';
import { IDLE_PERIOD, type ModelPlayer } from './models.ts';
import { NAV_RADIUS, clearSpot, freeSpot, nextWaypoint } from './nav.ts';
import { Policy, type Choice } from './policies.ts';

/** Seconds of tool actions that may be banked while moving between patches. */
const BANK_SECS = 3;
/** Place a new inlet when the nearest one is farther than this from the work. */
const PLACE_DIST = 6;
/** An inlet with no workable tile this close is "stale" and may be moved. */
const STALE_DIST = 12;
/** Fetch a stale inlet only when the nearest one is this far from the work (a fetch costs a walk and two placements). */
const FETCH_DIST = 15;
/** Where the bot stands to pour into the Pass chute and to open the catalog (inside the chute's reach). */
const CHUTE_STAND = { x: -0.9, y: 0.35 };
if (Math.hypot(CHUTE_STAND.x - passProp('chute').x, CHUTE_STAND.y - passProp('chute').y) > passProp('chute').range - 0.2) throw new Error('chute stand point out of reach');
/** The movable band of v (the player stops short of the frosting's edge). */
const V_LIMIT = V_MAX - (TOOL_TUNING.edgeMargin + 0.35) / R_TUBE;
/** A purchase visit never buys more than this many levels. */
const MAX_BUYS = 40;

export interface Purchase {
  tick: number;
  item: string;
  level: number;
  mc: number;
  payback: number | null;
}

type Goal =
  | { k: 'work' }
  | { k: 'pour'; u: number; v: number; inlet: number; shop: boolean; poured: boolean }
  | { k: 'return' }
  | { k: 'errand'; steps: ErrandStep[]; since: number }
  | { k: 'wait' };

type ErrandStep =
  | { k: 'pickup'; what: 'inlet' | 'colony'; u: number; v: number }
  | { k: 'place'; what: 'inlet' | 'colony'; u: number; v: number };

interface ScrapePlan {
  tj: number;
  ti0: number;
  n: number; // tiles in the run
  lanes: number[]; // v of each lane centre
  lane: number;
  dir: number; // +1 east, -1 west
  phase: 'approach' | 'push';
  /** Feet position along the run (metres from its west end) to start or resume from. */
  x0: number;
}

const _aim = [0, 0];
const _a = [0, 0];
const _b = [0, 0];
const _wp = [0, 0];

function passXY(u: number, v: number, out: number[]): void {
  out[0] = wrapPi(u) * R_MAJOR;
  out[1] = v * R_TUBE;
}

export class Bot {
  readonly sim: Sim;
  readonly m: ModelPlayer;
  readonly policy: Policy;
  readonly purchases: Purchase[] = [];
  /** Ticks spent on each goal, for the report. */
  readonly goalTicks: Record<string, number> = { work: 0, pour: 0, return: 0, errand: 0, wait: 0, dwell: 0 };
  /** Seconds spent standing still, by reason. */
  readonly standSecs: Record<string, number> = {};

  private readonly inp: InputFrame = { mf: 0, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: BTN_POUR };
  private goal: Goal = { k: 'work' };
  private dwell = 0;
  private idleDue = 0;
  private seen = new Set<string>();
  private lastVisit = -1e9;

  // where to work
  private anchorU = 0;
  private anchorV = 0;
  private order = new Int32Array(0);
  private ptr = 0;
  private tile = -1;
  private tileSince = 0;
  private tileRemAt = 0;
  private skip = new Set<number>();
  private noWorkUntil = 0;

  // tool plans
  private lattice: number[] = []; // u, v pairs
  private latticeKeys: number[] = [];
  private latticeA = 0;
  /** Lattice points already stroked (keys), so neighbouring tiles do not stroke them again. */
  private readonly stroked = new Set<number>();
  private li = 0;
  /** The lattice point last found worth a stroke (counted once, not every tick). */
  private litCounted = -1;
  private aimedLattice = -1;
  private scrape: ScrapePlan | null = null;
  private allow = 0;
  private done = 0;
  private remTool = -1;
  private remSeen = 0;
  private nextChecks = 0;

  constructor(sim: Sim, model: ModelPlayer, seed: number) {
    this.sim = sim;
    this.m = model;
    this.policy = new Policy(model.policy, seed);
    const chute = sim.s.inlets[0];
    this.setAnchor(chute.u, chute.v);
  }

  // --------------------------------------------------------------------------
  // the tick

  /** Decide this tick's input (and send any commands first). */
  tick(): InputFrame {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    const inp = this.inp;
    inp.mf = 0;
    inp.ms = 0;
    inp.yaw = p.yaw;
    inp.aimYaw = p.aimYaw;
    inp.aimPitch = p.aimPitch;
    inp.buttons = BTN_POUR;
    this.idleDue += this.m.idle * DT;

    if (this.dwell > 0) {
      this.dwell -= DT;
      this.goalTicks.dwell++;
      return inp;
    }
    this.goalTicks[this.goal.k]++;
    switch (this.goal.k) {
      case 'pour':
        this.doPour(this.goal);
        return inp;
      case 'return':
        this.doReturn();
        return inp;
      case 'errand':
        this.doErrand(this.goal);
        return inp;
      case 'wait':
        if (s.tick >= this.noWorkUntil) {
          this.goal = { k: 'work' };
          if (this.nextTile() < 0) this.visit();
        }
        return inp;
      default:
        this.doWork();
        return inp;
    }
  }

  /** Stand still for a while, for a reason (the report adds them up). */
  private stand(secs: number, why: string): void {
    if (secs <= 0) return;
    this.dwell += secs;
    this.standSecs[why] = (this.standSecs[why] ?? 0) + secs;
  }

  /** Read what happened in the step (counts the tool's actions). */
  observe(ev: readonly SimEvent[]): void {
    const s = this.sim.s;
    const tool = s.p.tool;
    if (tool === TOOL_BRUSH || tool === TOOL_SCRAPER) {
      // area tools: count sprinkles taken (Clean Sweep's stragglers included)
      const n = s.removedBy[tool];
      if (this.remTool === tool) this.done += n - this.remSeen;
      this.remTool = tool;
      this.remSeen = n;
    } else this.remTool = -1;
    for (const e of ev) {
      if (e.t === 'pluck') {
        if (e.index === 0 && e.toPouch) this.done++;
      } else if (e.t === 'stroke') {
        // a stroke the pouch cut short is made again after pouring
        const full = this.sim.s.pouchN >= this.sim.d.pouchCap;
        if (!full && this.aimedLattice === this.li && this.li < this.latticeKeys.length) {
          this.stroked.add(this.latticeKeys[this.li]);
          this.li++;
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // moving

  /**
   * Head for (tu, tv): set the heading and the stick. Near the Pass the bot
   * walks around the furniture and enters from the open side. Returns the
   * distance left to the destination.
   */
  private walk(tu: number, tv: number, travel: boolean): number {
    const p = this.sim.s.p;
    const inp = this.inp;
    const dist = surfDist(p.u, p.v, tu, tv);
    let wu = tu;
    let wv = tv;
    if (surfDist(p.u, p.v, 0, 0) < NAV_RADIUS || surfDist(tu, tv, 0, 0) < NAV_RADIUS) {
      passXY(p.u, p.v, _a);
      passXY(tu, tv, _b);
      nextWaypoint(_a[0], _a[1], _b[0], _b[1], _wp);
      if (_wp[0] !== _b[0] || _wp[1] !== _b[1]) {
        wu = wrapTau(_wp[0] / R_MAJOR);
        wv = _wp[1] / R_TUBE;
      }
    }
    const ring = ringAt(0.5 * (p.v + wv));
    const de = wrapPi(wu - p.u) * ring;
    const ds = (wv - p.v) * R_TUBE;
    const leg = Math.sqrt(de * de + ds * ds);
    if (leg < 1e-6) return dist;
    inp.yaw = datan2(ds, de);
    let mf = travel ? 1 / (1 + this.m.extraWalk) : 1;
    if (wu === tu && wv === tv && leg < 0.6) mf = Math.min(mf, leg / 0.6);
    inp.mf = mf;
    if (travel && leg > 2.5) inp.buttons |= BTN_SPRINT;
    return dist;
  }

  // --------------------------------------------------------------------------
  // work

  private setAnchor(u: number, v: number): void {
    this.anchorU = u;
    this.anchorV = v;
    const dist = new Float64Array(TILES);
    for (let t = 0; t < TILES; t++) dist[t] = surfDist(u, v, tileCenterU(t), tileCenterV(t));
    const order = new Int32Array(TILES);
    for (let t = 0; t < TILES; t++) order[t] = t;
    order.sort((a, b) => dist[a] - dist[b] || a - b);
    this.order = order;
    this.ptr = 0;
  }

  private workable(t: number): boolean {
    const s = this.sim.s;
    return s.tileDone[t] === 0 && s.tileRem[t] > 0 && s.zoneCert[this.sim.world.tileZone[t]] === 1 && !this.skip.has(t);
  }

  /**
   * The next tile to work: the nearest workable tile of the oldest certified zone
   * that still has work (the reference player finishes a zone before moving on;
   * working the newest zone is the far-zone rusher's policy), else the nearest
   * workable tile of any zone.
   */
  private nextTile(): number {
    const s = this.sim.s;
    const zoneOf = this.sim.world.tileZone;
    const order = this.order;
    while (this.ptr < order.length && (s.tileDone[order[this.ptr]] !== 0 || s.tileRem[order[this.ptr]] === 0)) this.ptr++;
    let oldest = 0;
    for (let z = 1; z < s.zoneCert.length; z++) {
      if (s.zoneCert[z] === 1 && s.zoneRem[z] > 0) {
        oldest = z;
        break;
      }
    }
    let any = -1;
    for (let k = this.ptr; k < order.length; k++) {
      const t = order[k];
      if (!this.workable(t)) continue;
      if (zoneOf[t] === oldest) return t;
      if (any < 0) any = t;
    }
    return any;
  }

  private standPoint(t: number, out: number[]): void {
    let u = tileCenterU(t);
    let v = tileCenterV(t);
    if (v > V_LIMIT) v = V_LIMIT;
    else if (v < -V_LIMIT) v = -V_LIMIT;
    if (surfDist(u, v, 0, 0) < NAV_RADIUS) {
      passXY(u, v, _a);
      if (!clearSpot(_a[0], _a[1])) {
        freeSpot(_a[0], _a[1], _b);
        u = wrapTau(_b[0] / R_MAJOR);
        v = _b[1] / R_TUBE;
      }
    }
    out[0] = u;
    out[1] = v;
  }

  /** The best tool the player owns (by raw rate). */
  private bestTool(): number {
    const d = this.sim.d;
    let best = TOOL_TWEEZERS;
    let r = rawRate(TOOL_TWEEZERS, d);
    for (const t of [TOOL_BRUSH, TOOL_SCRAPER]) {
      const x = rawRate(t, d);
      if (x > r) {
        r = x;
        best = t;
      }
    }
    return best;
  }

  private send(cmd: Command): boolean {
    return applyCommand(this.sim, cmd);
  }

  private needPour(): boolean {
    const sim = this.sim;
    const d = sim.d;
    const room = d.pouchCap - sim.s.pouchN;
    switch (sim.s.p.tool) {
      case TOOL_BRUSH:
        return room < 0.4 * Math.PI * d.brushRadius * d.brushRadius * DENSITY;
      case TOOL_SCRAPER:
        return room < 0.5 * rawRate(TOOL_SCRAPER, d);
      default:
        return room < Math.max(1, Math.round(d.multiPluck));
    }
  }

  /**
   * Ration the tool to the model's share of its raw rate: `rate` is actions a
   * second for the tweezers, and sprinkles a second (raw rate less the model's
   * overlap) for the area tools, whose work is counted in sprinkles taken. The
   * area tools may therefore stroke or push more often to make up for patches
   * the bot covers less neatly than the model, but never beat the model.
   */
  private accrue(rate: number): void {
    this.allow += this.m.share * rate * DT;
    const cap = this.done + rate * BANK_SECS;
    if (this.allow > cap) this.allow = cap;
  }

  /** Sprinkles a second the model achieves with an area tool while it works, before the share. */
  private areaRate(tool: number): number {
    return rawRate(tool, this.sim.d) / (tool === TOOL_BRUSH ? 0.85 : 1) * (1 - this.m.overlap);
  }

  private doWork(): void {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    const tick = s.tick;

    // the pouch first
    if (this.needPour()) {
      this.startPour(false);
      return;
    }
    // an idle block, now and then
    const block = this.m.idle * IDLE_PERIOD;
    if (block > 0 && this.idleDue >= block) {
      this.idleDue -= block;
      this.stand(block, 'idle');
      return;
    }
    // the right tool in hand
    const tool = this.bestTool();
    if (p.tool !== tool) {
      this.send({ t: 'tool', tool });
      this.scrape = null;
      this.lattice = [];
      this.tile = -1;
      this.allow = 0;
      this.done = 0;
      return;
    }
    // now and then: shopping, inlets, colonies
    if (tick >= this.nextChecks) {
      this.nextChecks = tick + 60;
      if (this.housekeeping()) return;
    }
    // a tile to work
    if (this.tile < 0 || !this.workable(this.tile)) {
      this.scrape = null;
      this.lattice = [];
      this.tile = this.nextTile();
      this.tileSince = tick;
      this.tileRemAt = this.tile >= 0 ? s.tileRem[this.tile] : 0;
      if (this.tile < 0) {
        // nothing certified is left: off to the Pass (the next certificate is there)
        this.goal = { k: 'wait' };
        this.noWorkUntil = tick + 60;
        if (surfDist(p.u, p.v, 0, 0) > 4 || s.pouchN > 0) this.startPour(true);
        return;
      }
    }
    // a tile that will not finish is left behind (should not happen; counted in the report)
    if (tick - this.tileSince > 60 * 90) {
      if (s.tileRem[this.tile] === this.tileRemAt) {
        this.skip.add(this.tile);
        this.tile = -1;
        return;
      }
      this.tileSince = tick;
      this.tileRemAt = s.tileRem[this.tile];
    }
    switch (tool) {
      case TOOL_BRUSH:
        this.workBrush();
        break;
      case TOOL_SCRAPER:
        this.workScraper();
        break;
      default:
        this.workTweezers();
    }
  }

  /** The first sprinkle left in a tile (never the protected last one), as cell * 16 + slot; -1 if none. */
  private findSprinkle(t: number): number {
    const s = this.sim.s;
    const w = this.sim.world;
    const ti = t & (TU - 1);
    const tj = t >>> TU_SHIFT;
    for (let r = 0; r < 8; r++) {
      const base = ((tj * 8 + r) << GU_SHIFT) | (ti * 8);
      for (let q = 0; q < 8; q++) {
        const cell = base + q;
        let m = s.rem[cell];
        if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
        if (m !== 0) return cell * 16 + (31 - Math.clz32(m & -m));
      }
    }
    return -1;
  }

  private aimAt(tu: number, tv: number): void {
    const p = this.sim.s.p;
    aimAngles(p.u, p.v, EYE_HEIGHT + p.hop, tu, tv, _aim);
    this.inp.aimYaw = _aim[0];
    this.inp.aimPitch = _aim[1];
  }

  private readonly _sp = [0, 0];

  private workTweezers(): void {
    const sim = this.sim;
    const p = sim.s.p;
    const sp = this._sp;
    this.standPoint(this.tile, sp);
    const ds = surfDist(p.u, p.v, sp[0], sp[1]);
    if (ds > 1.0) {
      this.walk(sp[0], sp[1], ds > 6);
      if (ds < 4) this.accrue(sim.d.pluckRate);
      return;
    }
    const k = this.findSprinkle(this.tile);
    if (k < 0) {
      this.tile = -1;
      return;
    }
    const cell = Math.floor(k / 16);
    const slot = k & 15;
    const h = slotHash(cell, slot);
    const tu = slotU(cell, slot, h);
    const tv = slotV(cell, slot, h);
    this.accrue(sim.d.pluckRate);
    if (surfDist(p.u, p.v, tu, tv) > TOOL_TUNING.tweezersReach - 0.15) {
      this.walk(tu, tv, false);
      return;
    }
    this.aimAt(tu, tv);
    if (this.allow - this.done >= 0) this.inp.buttons |= BTN_USE;
  }

  /**
   * Stroke centres inside a tile, from one hex lattice laid over the whole
   * frosting (so neighbouring tiles' strokes mesh instead of overlapping), at
   * the spacing the model's overlap allows. Rows run along u; each row is
   * spaced in metres at its own ring radius.
   */
  private buildLattice(t: number): void {
    const d = this.sim.d;
    const r = d.brushRadius;
    const want = (2 * Math.PI * r * r * (1 - this.m.overlap)) / Math.sqrt(3);
    const a = Math.min(Math.sqrt(3) * r, Math.sqrt(want));
    const rowH = (Math.sqrt(3) / 2) * a;
    if (a !== this.latticeA) {
      // a new brush size: a new lattice
      this.latticeA = a;
      this.stroked.clear();
    }
    const ti = t & (TU - 1);
    const tj = t >>> TU_SHIFT;
    // every lattice point whose disc reaches into the tile and that has not been stroked yet
    const reach = r * 0.5;
    const v0 = -V_MAX + tj * 8 * DV - reach / R_TUBE;
    const v1 = -V_MAX + (tj + 1) * 8 * DV + reach / R_TUBE;
    const out: number[] = [];
    const keys: number[] = [];
    const j0 = Math.ceil(((v0 + V_MAX) * R_TUBE) / rowH - 0.5);
    for (let j = j0; ; j++) {
      const v = -V_MAX + ((j + 0.5) * rowH) / R_TUBE;
      if (v >= v1) break;
      if (v < v0 || v > V_LIMIT + 0.02 || v < -V_LIMIT - 0.02) continue;
      const ring = ringAt(v);
      const u0 = ti * 8 * DU - reach / ring;
      const u1 = (ti + 1) * 8 * DU + reach / ring;
      const shift = (j & 1) * 0.5;
      const i0 = Math.ceil((u0 * ring) / a - shift);
      const row: number[] = [];
      for (let i = i0; ; i++) {
        const u = ((i + shift) * a) / ring;
        if (u >= u1) break;
        const key = (j + 4096) * 65536 + ((i + 65536) & 65535);
        if (u >= u0 && !this.stroked.has(key)) row.push(u, key);
      }
      if (j & 1) {
        // boustrophedon
        for (let k = row.length - 2; k >= 0; k -= 2) {
          out.push(wrapTau(row[k]), v);
          keys.push(row[k + 1]);
        }
      } else
        for (let k = 0; k < row.length; k += 2) {
          out.push(wrapTau(row[k]), v);
          keys.push(row[k + 1]);
        }
    }
    this.lattice = out;
    this.latticeKeys = keys;
    this.li = 0;
    this.litCounted = -1;
  }

  /** Sprinkles left under a disc (the protected last one not counted), up to `stop`. */
  private countDisc(u: number, v: number, r: number, stop: number): number {
    const s = this.sim.s;
    const w = this.sim.world;
    const ring = ringAt(v);
    const ci = Math.floor(wrapTau(u) / DU);
    const cj = Math.floor((v + V_MAX) / DV);
    const ri = Math.ceil(r / (ring * DU)) + 1;
    const rj = Math.ceil(r / CELL_H) + 1;
    const r2 = r * r;
    let n = 0;
    for (let dj = -rj; dj <= rj; dj++) {
      const j = cj + dj;
      if (j < 0 || j >= GV) continue;
      for (let di = -ri; di <= ri; di++) {
        const cell = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
        let m = s.rem[cell];
        if (m === 0) continue;
        if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
        while (m !== 0) {
          const bit = m & -m;
          m ^= bit;
          const slot = 31 - Math.clz32(bit);
          const h = slotHash(cell, slot);
          const dx = wrapPi(slotU(cell, slot, h) - u) * ring;
          const dy = (slotV(cell, slot, h) - v) * R_TUBE;
          if (dx * dx + dy * dy <= r2 && ++n >= stop) return n;
        }
      }
    }
    return n;
  }

  private workBrush(): void {
    const sim = this.sim;
    const p = sim.s.p;
    const d = sim.d;
    const sp = this._sp;
    this.standPoint(this.tile, sp);
    const ds = surfDist(p.u, p.v, sp[0], sp[1]);
    if (ds > 0.8) {
      this.walk(sp[0], sp[1], ds > 6);
      if (ds < 4) this.accrue(this.areaRate(TOOL_BRUSH));
      return;
    }
    if (this.lattice.length === 0) this.buildLattice(this.tile);
    this.accrue(this.areaRate(TOOL_BRUSH));
    let tu = 0;
    let tv = 0;
    let found = false;
    // a stroke is worth making where at least a third of a full disc is left
    const worth = Math.max(1, Math.ceil((Math.PI * d.brushRadius * d.brushRadius * DENSITY) / 3));
    while (this.li * 2 < this.lattice.length) {
      tu = this.lattice[this.li * 2];
      tv = this.lattice[this.li * 2 + 1];
      if (this.li === this.litCounted || this.countDisc(tu, tv, d.brushRadius, worth) >= worth) {
        this.litCounted = this.li;
        found = true;
        break;
      }
      this.li++;
    }
    this.aimedLattice = -1;
    if (found) {
      this.aimedLattice = this.li;
    } else {
      // stragglers between strokes: aim at what is left until Clean Sweep takes the rest
      const k = this.findSprinkle(this.tile);
      if (k < 0) {
        this.tile = -1;
        return;
      }
      const cell = Math.floor(k / 16);
      const slot = k & 15;
      const h = slotHash(cell, slot);
      tu = slotU(cell, slot, h);
      tv = slotV(cell, slot, h);
    }
    if (surfDist(p.u, p.v, tu, tv) > TOOL_TUNING.brushReach - 0.15) {
      this.walk(tu, tv, false);
      return;
    }
    this.aimAt(tu, tv);
    if (this.allow - this.done >= 1) this.inp.buttons |= BTN_USE;
  }

  private buildScrape(t: number): ScrapePlan {
    const d = this.sim.d;
    const ti = t & (TU - 1);
    const tj = t >>> TU_SHIFT;
    let a = ti;
    let b = ti;
    const row = tj << TU_SHIFT;
    while (b - ti < 4 && this.workable(row | ((b + 1) & (TU - 1)))) b++;
    while (ti - a < 4 && this.workable(row | ((a - 1 + TU) & (TU - 1)))) a--;
    const v0 = -V_MAX + tj * 8 * DV;
    const height = 8 * CELL_H;
    const w = d.bladeWidth;
    const spacing = w * (1 - this.m.overlap);
    const lanes: number[] = [];
    if (w >= height) lanes.push(height / 2);
    else {
      for (let y = w / 2; y < height - w / 2; y += spacing) lanes.push(y);
      lanes.push(height - w / 2);
    }
    let lv = lanes.map((y) => v0 + y / R_TUBE);
    lv = lv.map((v) => (v > V_LIMIT ? V_LIMIT : v < -V_LIMIT ? -V_LIMIT : v));
    return { tj, ti0: (a + TU) & (TU - 1), n: b - a + 1, lanes: lv, lane: 0, dir: 1, phase: 'approach', x0: NaN };
  }

  private workScraper(): void {
    const sim = this.sim;
    const p = sim.s.p;
    if (!this.scrape) this.scrape = this.buildScrape(this.tile);
    const plan = this.scrape;
    if (plan.lane >= plan.lanes.length) {
      // the run is done; whatever is left in its tiles is picked by the next plan
      this.scrape = null;
      this.tile = -1;
      return;
    }
    const v = plan.lanes[plan.lane];
    const ring = ringAt(v);
    const uA = plan.ti0 * 8 * DU;
    const len = plan.n * 8 * DU * ring;
    const ahead = TOOL_TUNING.bladeAhead;
    const margin = 0.1;
    const xStart = plan.dir > 0 ? -margin - ahead : len + margin + ahead;
    const xEnd = plan.dir > 0 ? len + margin - ahead : -margin + ahead;
    const x = wrapPi(p.u - uA) * ring; // feet, metres from the west end of the run
    this.accrue(this.areaRate(TOOL_SCRAPER));
    if (plan.phase === 'approach') {
      const sx = plan.x0 === plan.x0 ? plan.x0 : xStart;
      const tu = uA + sx / ring;
      const left = surfDist(p.u, p.v, tu, v);
      if (left > 0.12) {
        this.walk(tu, v, left > 6);
        return;
      }
      plan.phase = 'push';
      plan.x0 = NaN;
    }
    // pushing along the lane
    this.inp.yaw = plan.dir > 0 ? 0 : PI;
    // stay on the lane: a small correction across it
    const off = (v - p.v) * R_TUBE;
    this.inp.ms = Math.max(-0.3, Math.min(0.3, -off * plan.dir * 2));
    if ((x - xEnd) * plan.dir >= 0) {
      plan.lane++;
      plan.dir = -plan.dir;
      plan.phase = 'approach';
      plan.x0 = NaN;
      this.inp.ms = 0;
      return;
    }
    if (this.allow - this.done >= 0) {
      this.inp.mf = 1;
      this.inp.buttons |= BTN_USE;
    } else {
      this.inp.ms = 0;
    }
  }

  // --------------------------------------------------------------------------
  // pouring and shopping

  private startPour(forceShop: boolean): void {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    // remember where a lane was left
    if (this.scrape && this.scrape.phase === 'push') {
      // resume a little behind where the blade stopped: the full pouch left the last strip
      const ring = ringAt(this.scrape.lanes[this.scrape.lane]);
      this.scrape.x0 = wrapPi(p.u - this.scrape.ti0 * 8 * DU) * ring - this.scrape.dir * 0.6;
      this.scrape.phase = 'approach';
    }
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < s.inlets.length; i++) {
      const inl = s.inlets[i];
      const dd = surfDist(p.u, p.v, inl.u, inl.v);
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    }
    let shop = forceShop || best === 0;
    if (!shop && this.shopDue()) shop = true;
    if (shop) best = 0;
    const inl = s.inlets[best];
    let u = inl.u;
    let v = inl.v;
    if (best === 0) {
      u = wrapTau(CHUTE_STAND.x / R_MAJOR);
      v = CHUTE_STAND.y / R_TUBE;
    }
    this.goal = { k: 'pour', u, v, inlet: best, shop, poured: false };
  }

  /** Worth a trip to the Pass: something to buy, and the trip is a small share of the time since the last one. */
  private shopDue(): boolean {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    const trip = (2 * surfDist(p.u, p.v, 0, 0)) / (sim.d.walkSpeed * sim.d.sprintMult);
    if ((s.tick - this.lastVisit) / 60 < trip / 0.15) return false;
    return this.policy.peek(sim, s.pouchMc);
  }

  private doPour(g: Extract<Goal, { k: 'pour' }>): void {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    if (!g.poured) {
      const at = inletInReach(sim);
      if (at !== g.inlet || surfDist(p.u, p.v, g.u, g.v) > 0.35) {
        if (at === g.inlet && s.pouchN > 0 && surfDist(p.u, p.v, g.u, g.v) < 1.0) return; // close enough: pour
        this.walk(g.u, g.v, true);
        return;
      }
      if (s.pouchN > 0) return; // standing at the inlet, pouring
      g.poured = true;
      if (g.shop) {
        this.visit();
        return;
      }
    }
    this.goal = { k: 'return' };
  }

  /** At the catalog: buy what the policy wants, then stand there for the visit's time. */
  private visit(): void {
    const sim = this.sim;
    const s = sim.s;
    this.lastVisit = s.tick;
    let n = 0;
    let read = 0;
    if (!this.seen.has('catalog')) {
      this.seen.add('catalog');
      read++;
    }
    const stuck = this.nextTile() < 0;
    for (let k = 0; k < MAX_BUYS; k++) {
      const c: Choice | null = this.policy.next(sim, 0, stuck);
      if (!c) break;
      const item = CATALOG[c.idx];
      const level = s.levels[c.idx] + 1;
      const before = s.money;
      if (!this.send({ t: 'buy', item: item.id })) break;
      this.purchases.push({ tick: s.tick, item: item.id, level, mc: before - s.money, payback: c.payback });
      n++;
      const thing = item.kind === 'unlock' ? item.id : item.kind === 'cert' ? 'certificates' : item.stat === 'inletPermits' ? 'inlets' : '';
      if (thing && !this.seen.has(thing)) {
        this.seen.add(thing);
        read++;
      }
    }
    this.stand(n > 0 ? this.m.visitBase + this.m.visitPer * n : 0, 'catalog');
    this.stand(this.m.readPause * read, 'reading');
  }

  private doReturn(): void {
    const sim = this.sim;
    const p = sim.s.p;
    let tu = this.anchorU;
    let tv = this.anchorV;
    if (this.tile >= 0) {
      if (this.scrape && this.scrape.lane < this.scrape.lanes.length) {
        const v = this.scrape.lanes[this.scrape.lane];
        const ring = ringAt(v);
        const x = this.scrape.x0 === this.scrape.x0 ? this.scrape.x0 : 0;
        tu = this.scrape.ti0 * 8 * DU + x / ring;
        tv = v;
      } else {
        this.standPoint(this.tile, this._sp);
        tu = this._sp[0];
        tv = this._sp[1];
      }
    } else {
      const t = this.nextTile();
      if (t >= 0) {
        this.standPoint(t, this._sp);
        tu = this._sp[0];
        tv = this._sp[1];
      }
    }
    if (surfDist(p.u, p.v, tu, tv) < 3) {
      this.goal = { k: 'work' };
      return;
    }
    this.walk(tu, tv, true);
  }

  // --------------------------------------------------------------------------
  // housekeeping: shopping trips, inlets, colonies

  /** Returns true when it started something that takes the bot away from the work. */
  private housekeeping(): boolean {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    // a shopping trip when the work is far from the Pass
    let nearest = Infinity;
    let nearestIdx = 0;
    for (let i = 0; i < s.inlets.length; i++) {
      const dd = surfDist(p.u, p.v, s.inlets[i].u, s.inlets[i].v);
      if (dd < nearest) {
        nearest = dd;
        nearestIdx = i;
      }
    }
    if (nearestIdx !== 0 && this.shopDue()) {
      this.startPour(true);
      return true;
    }
    // an inlet at the work
    if (this.tile >= 0 && nearest > PLACE_DIST) {
      if (freeToPlace(sim, 'inlet') > 0) {
        if (spotRefusal(sim, 'inlet', p.u, p.v) === null && this.send({ t: 'place', kind: 'inlet', u: p.u, v: p.v })) {
          this.stand(this.m.visitPer, 'placing');
          this.setAnchor(p.u, p.v);
          return true;
        }
      } else if (nearest > FETCH_DIST) {
        const stale = this.staleInlet();
        if (stale >= 0) {
          const inl = s.inlets[stale];
          this.goal = { k: 'errand', steps: [{ k: 'pickup', what: 'inlet', u: inl.u, v: inl.v }], since: s.tick };
          return true;
        }
      }
    }
    // ant colonies: place the free ones, move the idle ones
    if (freeToPlace(sim, 'colony') > 0) {
      const spot = this.colonySpot(-1);
      if (spot) {
        this.goal = { k: 'errand', steps: [{ k: 'place', what: 'colony', u: spot[0], v: spot[1] }], since: s.tick };
        return true;
      }
    } else {
      for (let i = 0; i < s.colonies.length; i++) {
        if (!colonyIdle(sim, i)) continue;
        const spot = this.colonySpot(i);
        if (!spot) break;
        const c = s.colonies[i];
        this.goal = {
          k: 'errand',
          steps: [
            { k: 'pickup', what: 'colony', u: c.u, v: c.v },
            { k: 'place', what: 'colony', u: spot[0], v: spot[1] },
          ],
          since: s.tick,
        };
        return true;
      }
    }
    return false;
  }

  /** A placed inlet with no work near it and far from the current work, or -1. */
  private staleInlet(): number {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    for (let i = 1; i < s.inlets.length; i++) {
      const inl = s.inlets[i];
      if (inl.kind !== 1) continue;
      if (surfDist(p.u, p.v, inl.u, inl.v) < STALE_DIST) continue;
      const tiles = tilesInRange(inl.u, inl.v, STALE_DIST);
      let busy = false;
      for (let k = 0; k < tiles.length && !busy; k++) busy = this.workable(tiles[k]);
      if (!busy) return i;
    }
    return -1;
  }

  /**
   * Where to put a colony: the nearest workable tile (from the anchor) that is
   * clear of the player's work by more than the colony's range and of the other
   * colonies by one and a half ranges. `moving` is the colony being moved.
   */
  private colonySpot(moving: number): [number, number] | null {
    const sim = this.sim;
    const s = sim.s;
    const range = sim.d.antRange;
    const sp = this._sp;
    let wu = s.p.u;
    let wv = s.p.v;
    if (this.tile >= 0) {
      this.standPoint(this.tile, sp);
      wu = sp[0];
      wv = sp[1];
    }
    const order = this.order;
    let tried = 0;
    for (let k = this.ptr; k < order.length && tried < 4000; k++) {
      const t = order[k];
      if (!this.workable(t)) continue;
      tried++;
      const u = tileCenterU(t);
      const v = tileCenterV(t);
      if (surfDist(u, v, wu, wv) < range + 2) continue;
      if (surfDist(u, v, s.p.u, s.p.v) > 45) continue;
      let ok = true;
      for (let i = 0; i < s.colonies.length && ok; i++) {
        if (i === moving) continue;
        if (surfDist(u, v, s.colonies[i].u, s.colonies[i].v) < 1.5 * range) ok = false;
      }
      if (!ok) continue;
      if (!this.colonySpotOk(u, v, moving)) continue;
      return [u, v];
    }
    return null;
  }

  /** The placement rules for a colony (sim/place.ts), with the colony being moved left out. */
  private colonySpotOk(u: number, v: number, moving: number): boolean {
    const s = this.sim.s;
    if (Math.abs(v) > V_MAX - PLACE_TUNING.edgeClear / R_TUBE) return false;
    if (surfDist(u, v, 0, 0) < PLACE_TUNING.padClear) return false;
    for (let i = 0; i < s.colonies.length; i++) {
      if (i !== moving && surfDist(u, v, s.colonies[i].u, s.colonies[i].v) < PLACE_TUNING.colonySpacing) return false;
    }
    return true;
  }

  private doErrand(g: Extract<Goal, { k: 'errand' }>): void {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    if (g.steps.length === 0 || s.tick - g.since > 60 * 90) {
      this.goal = { k: 'return' };
      return;
    }
    const step = g.steps[0];
    const left = surfDist(p.u, p.v, step.u, step.v);
    if (left > PLACE_TUNING.reach - 0.5) {
      this.walk(step.u, step.v, true);
      return;
    }
    if (step.k === 'pickup') {
      const list = step.what === 'inlet' ? s.inlets : s.colonies;
      let idx = -1;
      for (let i = 0; i < list.length; i++) if (Math.abs(wrapPi(list[i].u - step.u)) < 1e-9 && Math.abs(list[i].v - step.v) < 1e-9) idx = i;
      if (idx >= 0) this.send({ t: 'pickup', kind: step.what, index: idx });
    } else {
      this.send({ t: 'place', kind: step.what, u: step.u, v: step.v });
    }
    this.stand(this.m.visitPer, 'placing');
    g.steps.shift();
    if (g.steps.length === 0) this.goal = { k: 'return' };
  }
}

