// Busbots and the zipline, drawn from the simulation's state.
//
// A busbot is drawn where the rules have it: sweeping its block's lanes at the
// cell it has reached, or on its round trip to the nearest inlet (there, a
// pause to unload, and back), worked out from the trip's time left. Between
// lanes, and across finished tiles the rules skip at no cost, the drawn bot
// drives to where the work is at its travelling speed. A bot with no block
// waits beside the Pass. The zipline is two towers and a cable straight across
// the hole, from the day it is bought. Everything here reads state.

import { Group, Mesh, Vector3, type BufferGeometry, type IUniform, type Matrix4, type RawShaderMaterial } from 'three';
import { BOT_TUNING } from '../content/crew.ts';
import { SPAWN } from '../content/pass.ts';
import { wrapPi, wrapTau } from '../sim/dmath.ts';
import { BLOCKS_U, BLOCK_CELLS, blockCenterU, blockCenterV, botCellOf } from '../sim/crew.ts';
import { DU, DV, GU_SHIFT, R_MAJOR, R_TUBE, ROW_AREA, V_MAX, ringAt, surfDist, surfacePoint } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { zipAnchor } from '../sim/travel.ts';
import { CABLE_R, RIDE_AHEAD, ZipRide } from './zipride.ts';
import { saw } from '../platform/sights.ts';
import { MeshBuilder } from './build.ts';
import { CAST_BOT, CAST_TOWER, type Casts } from './castmap.ts';
import { BOT_BRUSH, botBrush, botModel, towerModel } from './crewmodel.ts';
import { Making } from './making.ts';
import { standAt } from './placed.ts';
import { makeSolidMaterial } from './solid.ts';

const SIDE = BOT_TUNING.blockTiles * 8;
const LANE_ROWS = BOT_TUNING.laneRows;
const LANE_CELLS = LANE_ROWS * SIDE;

/** Height of the zipline's cable above the glaze at its towers, metres. */
export const ZIP_TOP = 3.2;
/** The trolley stops this far from the middle of a tower's wheel, metres. */
const TOWER_CLEAR = 0.75;
/** The nearest busbot is shown in all its detail, its brush turning, from this near on, metres. */
const FULL_TO = 16;
/** A bot on its small wheels: how it rolls and nods as it goes (radians, and radians a metre). */
const WOBBLE = { roll: 0.035, nod: 0.022, rollRate: 8.3, nodRate: 6.1 } as const;

/** The three models of a busbot at one width: from near without its brush, that brush, and all of it from farther off. */
interface BotModels {
  body: BufferGeometry;
  brush: BufferGeometry;
  plain: BufferGeometry;
}

/** Rock a standing thing a little: to its left by `roll` and forward by `nod` (small angles, radians). */
function rock(m: Matrix4, roll: number, nod: number): void {
  const e = m.elements;
  for (let c = 0; c < 3; c++) {
    const x = e[c];
    const y = e[4 + c];
    const z = e[8 + c];
    e[c] = x - z * nod;
    e[4 + c] = y + z * roll;
    e[8 + c] = z + x * nod - y * roll;
  }
}

/** The brush in front of the bot that stands by `bot`, `a` radians round its own axle (which lies across). */
function spinInFront(bot: Matrix4, a: number, out: Matrix4): void {
  const e = bot.elements;
  const o = out.elements;
  const c = Math.cos(a);
  const s = Math.sin(a);
  for (let k = 0; k < 3; k++) {
    o[k] = c * e[k] - s * e[8 + k];
    o[4 + k] = e[4 + k];
    o[8 + k] = s * e[k] + c * e[8 + k];
    o[12 + k] = e[12 + k] + e[k] * BOT_BRUSH.x + e[8 + k] * BOT_BRUSH.z;
  }
  o[3] = o[7] = o[11] = 0;
  o[15] = 1;
}

interface BotDraw {
  u: number;
  v: number;
  yaw: number;
  /** The drawn bot has been placed at least once. */
  set: boolean;
  /** The block it was drawn working (-1: none, or its block done), for the feedback table's assign and botDone. */
  work: number;
  /** How far it has gone, metres (its wheels and brush turn, and it wobbles, by it). */
  gone: number;
}

/** Where the rules have the bot asked about last (where): its place, the heading it works or drives along, and the inlet it is unloading into (-1: none). */
const at = { u: 0, v: 0, yaw: 0, into: -1 };
const _a = new Float64Array(3);
const _b = new Float64Array(3);

export class CrewView {
  readonly group = new Group();
  /** For tests: bots drawn, and how many are on a trip to an inlet. */
  botsDrawn = 0;
  botsOnTrip = 0;
  private readonly mat: RawShaderMaterial;
  private readonly making: Making;
  private bot: BotModels;
  /** The ones for a new width, while they are being made. */
  private next: BotModels | null = null;
  private botW = 0.6;
  private readonly brush: Mesh;
  private near = -1;
  private readonly towerGeo: BufferGeometry;
  private readonly bots: Mesh[] = [];
  private readonly draw: BotDraw[] = [];
  private readonly towers: Mesh[] = [];
  private readonly cable: Mesh;
  /** What the player rides on across it (zipride.ts), and where the cable runs from and to. */
  private readonly ride: ZipRide;
  private readonly cableA = new Vector3();
  private readonly cableB = new Vector3();

  constructor(shared: Record<string, IUniform>, hdr: boolean, making: Making = new Making(true)) {
    this.mat = makeSolidMaterial(shared, hdr);
    this.making = making;
    this.bot = this.models(this.botW);
    this.group.matrixAutoUpdate = false;
    this.brush = this.fixed(new Mesh(this.bot.brush, this.mat));
    this.brush.visible = false;
    this.towerGeo = making.geo(() => towerModel(ZIP_TOP));
    for (let k = 0; k < 2; k++) {
      const m = this.fixed(new Mesh(this.towerGeo, this.mat));
      const a = zipAnchor(k);
      standAt(a.u, a.v, 0, m.matrix);
      m.matrixWorld.copy(m.matrix);
      m.visible = false;
      this.towers.push(m);
    }
    // the cable: straight across the hole from the top of one tower to the other
    const a0 = zipAnchor(0);
    const a1 = zipAnchor(1);
    surfacePoint(a0.u, a0.v, ZIP_TOP, _a);
    surfacePoint(a1.u, a1.v, ZIP_TOP, _b);
    const cb = new MeshBuilder();
    cb.mat('steel', '#4A4F57', 0.85).tube([[_a[0], _a[1], _a[2]], [_b[0], _b[1], _b[2]]], CABLE_R, 6, { ends: 'open' });
    this.cableA.set(_a[0], _a[1], _a[2]);
    this.cableB.set(_b[0], _b[1], _b[2]);
    this.ride = new ZipRide(this.mat, making);
    this.group.add(this.ride.group);
    this.cable = this.fixed(new Mesh(cb.geometry(), this.mat));
    this.cable.matrix.identity();
    this.cable.matrixWorld.identity();
    this.cable.visible = false;
  }

  private models(width: number): BotModels {
    return { body: this.making.geo(() => botModel(width)), brush: this.making.geo(() => botBrush(width)), plain: this.making.geo(() => botModel(width, false)) };
  }

  private fixed(m: Mesh): Mesh {
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  /** Another game on screen: its busbots are drawn where it has them, not driving over from where the last one's were. */
  reset(): void {
    for (const d of this.draw) {
      d.set = false;
      d.gone = 0;
    }
  }

  /** The player rides the zipline: the eye at `eye` with `up` as its way up, looking toward the far tower (`from`: the anchor it left). Null: nobody does. */
  rideZip(eye: Vector3 | null, up: Vector3, from: number, time: number): void {
    if (!eye) return this.ride.hide();
    const a = from === 0 ? this.cableA : this.cableB;
    const b = from === 0 ? this.cableB : this.cableA;
    const len = a.distanceTo(b);
    const s = ((eye.x - a.x) * (b.x - a.x) + (eye.y - a.y) * (b.y - a.y) + (eye.z - a.z) * (b.z - a.z)) / len + RIDE_AHEAD;
    // (it waits at either tower, and does not run through its wheel)
    this.ride.show(a, b, up, Math.min(len - TOWER_CLEAR, Math.max(TOWER_CLEAR, s)), time);
  }

  /** `casts`: where their shadows go; `u`, `v`: where the player is; `calm`: reduced motion (nothing wobbles); `fed`: marked for each inlet a busbot is unloading into. */
  update(sim: Sim, dt: number, casts: Casts, u = 0, v = 0, calm = false, fed: Uint8Array | null = null): void {
    const zip = sim.d.zipline >= 1;
    if (zip) this.making.need(this.towerGeo);
    for (const t of this.towers) t.visible = zip;
    if (zip) for (let k = 0; k < 2; k++) casts.shape(zipAnchor(k).u, zipAnchor(k).v, 0, CAST_TOWER);
    this.cable.visible = zip;
    const s = sim.s;
    if (Math.abs(sim.d.botWidth - this.botW) > 1e-6) {
      // wider brushes: made in the next few frames, the old ones shown until they are there
      this.botW = sim.d.botWidth;
      if (this.next) this.drop(this.next);
      this.next = this.models(this.botW);
    }
    if (this.next && (s.bots.length === 0 || (this.next.body.index !== null && this.next.brush.index !== null && this.next.plain.index !== null))) {
      this.drop(this.bot);
      this.bot = this.next;
      this.next = null;
      this.brush.geometry = this.bot.brush;
      for (const m of this.bots) m.geometry = this.bot.plain;
    }
    fed?.fill(0);
    while (this.bots.length < s.bots.length) {
      this.bots.push(this.fixed(new Mesh(this.bot.plain, this.mat)));
      this.draw.push({ u: 0, v: 0, yaw: 0, set: false, work: -1, gone: 0 });
    }
    for (let i = 0; i < this.bots.length; i++) this.bots[i].visible = i < s.bots.length;
    let trips = 0;
    let near = -1;
    let nearD = FULL_TO;
    // the drawn bot catches up with the rules at its travelling speed (and never falls far behind)
    const catchUp = sim.d.botSpeed * BOT_TUNING.travelMult * dt;
    for (let i = 0; i < s.bots.length; i++) {
      this.where(sim, i);
      const target = at;
      if (s.bots[i].trip > 0) trips++;
      if (fed && at.into >= 0 && at.into < fed.length) fed[at.into] = 1;
      const d = this.draw[i];
      const b = s.bots[i];
      const work = b.block >= 0 && b.k < BLOCK_CELLS ? b.block : -1;
      if (d.set && work !== d.work) {
        // done with its block, it comes back to unload; given one, it heads for it
        if (d.work >= 0) saw('botBack');
        if (work >= 0) saw('botOut');
      }
      d.work = work;
      if (!d.set) {
        d.u = target.u;
        d.v = target.v;
        d.yaw = target.yaw;
        d.set = true;
      } else {
        const ring = ringAt(d.v);
        const dx = wrapPi(target.u - d.u) * ring;
        const dy = (target.v - d.v) * R_TUBE;
        const dist = Math.sqrt(dx * dx + dy * dy);
        d.gone = (d.gone + Math.min(dist, catchUp)) % 1000;
        if (dist > 25 || dist <= catchUp) {
          d.u = target.u;
          d.v = target.v;
        } else {
          d.u = wrapTau(d.u + ((dx / dist) * catchUp) / ring);
          d.v += ((dy / dist) * catchUp) / R_TUBE;
        }
        // turn toward the way the work goes, quickly
        const turn = wrapPi(target.yaw - d.yaw);
        d.yaw += turn * Math.min(1, dt * 8);
      }
      const m = this.bots[i];
      standAt(d.u, d.v, d.yaw, m.matrix);
      if (!calm) rock(m.matrix, WOBBLE.roll * Math.sin(d.gone * WOBBLE.rollRate), WOBBLE.nod * Math.sin(d.gone * WOBBLE.nodRate + i));
      m.matrixWorld.copy(m.matrix);
      const far = surfDist(u, v, d.u, d.v);
      if (far < nearD) {
        near = i;
        nearD = far;
      }
      casts.shape(d.u, d.v, d.yaw, CAST_BOT);
      casts.box(d.u, d.v, Math.cos(d.yaw), Math.sin(d.yaw), BOT_BRUSH.x, 0, BOT_BRUSH.r, this.botW / 2, 0.03, 0, BOT_BRUSH.r * 2, 1);
    }
    // the nearest in all its detail, its brush turning as it goes
    if (near !== this.near || (near >= 0 && this.bots[near].geometry !== this.bot.body)) {
      if (this.near >= 0 && this.near < this.bots.length) this.bots[this.near].geometry = this.bot.plain;
      if (near >= 0) this.bots[near].geometry = this.bot.body;
      this.near = near;
    }
    this.brush.visible = near >= 0;
    if (near >= 0) {
      this.making.need(this.bot.body);
      this.making.need(this.bot.brush);
      spinInFront(this.bots[near].matrix, this.draw[near].gone / BOT_BRUSH.r, this.brush.matrix);
      this.brush.matrixWorld.copy(this.brush.matrix);
    }
    if (s.bots.length > (near >= 0 ? 1 : 0)) this.making.need(this.bot.plain);
    this.botsDrawn = s.bots.length;
    this.botsOnTrip = trips;
  }

  private drop(m: BotModels): void {
    this.making.drop(m.body);
    this.making.drop(m.brush);
    this.making.drop(m.plain);
  }

  /** Where the rules have bot i, into `at`. */
  private where(sim: Sim, i: number): void {
    const s = sim.s;
    const b = s.bots[i];
    at.into = -1;
    if (b.block < 0) {
      // waiting for a block: parked in a row beside the Pass
      at.u = wrapTau(SPAWN.x / R_MAJOR + (-6 - i * 0.9) / ringAt(SPAWN.y / R_TUBE + 4.5 / R_TUBE));
      at.v = SPAWN.y / R_TUBE + 4.5 / R_TUBE;
      at.yaw = Math.PI / 2;
      return;
    }
    this.lanePoint(b.block, Math.min(b.k, BLOCK_CELLS - 1), b.k >= BLOCK_CELLS ? 0 : b.acc);
    if (b.trip <= 0 || b.tripLen <= 0) return;
    // on the trip: out to the nearest inlet, a pause to unload, and back to the lane
    const bu = blockCenterU(b.block);
    const bv = blockCenterV(b.block);
    let best = 0;
    let bestD = Infinity;
    for (let k = 0; k < s.inlets.length; k++) {
      const dd = surfDist(bu, bv, s.inlets[k].u, s.inlets[k].v);
      if (dd < bestD) {
        bestD = dd;
        best = k;
      }
    }
    const inl = s.inlets[best];
    const unload = Math.min(BOT_TUNING.unloadSecs, b.tripLen);
    const drive = (b.tripLen - unload) / 2;
    const gone = b.tripLen - b.trip;
    // stop a little short of the inlet, facing it
    const ring = ringAt(0.5 * (at.v + inl.v));
    const ex = wrapPi(inl.u - at.u) * ring;
    const ey = (inl.v - at.v) * R_TUBE;
    const len = Math.sqrt(ex * ex + ey * ey) || 1;
    const stop = Math.max(0, len - 0.7) / len;
    const out = Math.atan2(ey, ex);
    let f: number;
    if (gone < drive) {
      f = drive > 0 ? (gone / drive) * stop : stop;
      at.yaw = out;
    } else if (gone < drive + unload) {
      f = stop;
      at.into = best;
      at.yaw = out;
    } else {
      f = drive > 0 ? stop * (1 - (gone - drive - unload) / drive) : 0;
      at.yaw = out + Math.PI;
    }
    at.u = wrapTau(at.u + (ex * f) / ring);
    at.v += (ey * f) / R_TUBE;
  }

  /** The middle of the lane at cell k of block b, moved on by the carried work: where the bot's roller is; into `at`. */
  private lanePoint(block: number, k: number, acc: number): void {
    const bi = block % BLOCKS_U;
    const bj = Math.floor(block / BLOCKS_U);
    const lane = Math.floor(k / LANE_CELLS);
    const rest = k - lane * LANE_CELLS;
    const col = Math.floor(rest / LANE_ROWS);
    const r = rest - col * LANE_ROWS;
    const cell = botCellOf(block, k);
    const area = ROW_AREA[cell >>> GU_SHIFT] || 1;
    const x = col + Math.min(1, (r + Math.min(1, acc / area)) / LANE_ROWS);
    const even = (lane & 1) === 0;
    const u = (bi * SIDE + (even ? x : SIDE - x)) * DU;
    const v = -V_MAX + (bj * SIDE + lane * LANE_ROWS + LANE_ROWS / 2) * DV;
    // the roller leads: the bot's middle sits a little behind the cells being swept
    const back = 0.3 / ringAt(v);
    at.u = wrapTau(even ? u - back : u + back);
    at.v = v;
    at.yaw = even ? 0 : Math.PI;
  }

  /** Bot i's drawn position (for the map's "you are here" of each bot, and tests). */
  botAt(i: number): { u: number; v: number } | null {
    const d = this.draw[i];
    return d && d.set ? { u: d.u, v: d.v } : null;
  }

  dispose(): void {
    this.drop(this.bot);
    if (this.next) this.drop(this.next);
    this.cable.geometry.dispose();
    this.towerGeo.dispose();
  }
}
