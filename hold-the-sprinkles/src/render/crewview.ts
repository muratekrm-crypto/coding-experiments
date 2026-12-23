// Busbots and the zipline, drawn from the simulation's state.
//
// A busbot is drawn where the rules have it: sweeping its block's lanes at the
// cell it has reached, or on its round trip to the nearest inlet (there, a
// pause to unload, and back), worked out from the trip's time left. Between
// lanes, and across finished tiles the rules skip at no cost, the drawn bot
// drives to where the work is at its travelling speed. A bot with no block
// waits beside the Pass. The zipline is two towers and a cable straight across
// the hole, from the day it is bought. Everything here reads state.

import { Group, Mesh, type BufferGeometry, type IUniform, type RawShaderMaterial } from 'three';
import { BOT_TUNING } from '../content/crew.ts';
import { SPAWN } from '../content/pass.ts';
import { wrapPi, wrapTau } from '../sim/dmath.ts';
import { BLOCKS_U, BLOCK_CELLS, blockCenterU, blockCenterV, botCellOf } from '../sim/crew.ts';
import { DU, DV, GU_SHIFT, R_MAJOR, R_TUBE, ROW_AREA, V_MAX, ringAt, surfDist, surfacePoint } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { zipAnchor } from '../sim/travel.ts';
import { saw } from '../platform/sights.ts';
import { MeshBuilder } from './build.ts';
import { standAt, type BlobList } from './placed.ts';
import { makeSolidMaterial } from './solid.ts';
import { tube } from './vehicles.ts';

const TUB = '#8E99A6';
const TUB_DARK = '#6D7884';
const BUTTER = '#FFD25A';
const RUBBER = '#2B2626';
const CHROME = '#C9CED6';
const AQUA = '#3FE0D0';
const CHOC = '#3B2218';
const CHERRY = '#D7263D';

const SIDE = BOT_TUNING.blockTiles * 8;
const LANE_ROWS = BOT_TUNING.laneRows;
const LANE_CELLS = LANE_ROWS * SIDE;

/** A busbot: a grey bus tub on four small wheels, a brush roller in front as wide as it sweeps, two dark eyes and an aqua lamp. */
function botModel(width: number): MeshBuilder {
  const b = new MeshBuilder();
  const w = Math.max(0.45, width);
  // the tub: wider at the top, like the real thing
  b.color(TUB, 0.35).box(-0.05, 0, 0.2, 0.62, 0.44, 0.22);
  b.color(TUB_DARK, 0.3).box(-0.05, 0, 0.32, 0.66, 0.48, 0.04);
  b.color(BUTTER, 0.4).box(-0.05, 0.221, 0.22, 0.5, 0.004, 0.04);
  b.color(BUTTER, 0.4).box(-0.05, -0.221, 0.22, 0.5, 0.004, 0.04);
  for (const [x, y] of [
    [0.16, 0.2],
    [0.16, -0.2],
    [-0.26, 0.2],
    [-0.26, -0.2],
  ]) {
    b.push().translate(x, y, 0.06).rotate(0, Math.PI / 2);
    b.color(RUBBER, 0.15).cyl(0, 0, -0.025, 0.025, 0.06, 10);
    b.pop();
  }
  // the roller across the front, as wide as the strip the bot sweeps
  b.push().translate(0.33, 0, 0.06).rotate(0, Math.PI / 2);
  b.color(BUTTER, 0.2).cyl(0, 0, -w / 2, w / 2, 0.06, 10);
  b.color(CHROME, 0.9).cyl(0, 0, -w / 2 - 0.02, -w / 2, 0.035, 8);
  b.color(CHROME, 0.9).cyl(0, 0, w / 2, w / 2 + 0.02, 0.035, 8);
  b.pop();
  b.color(CHROME, 0.9);
  tube(b, [0.22, 0.18, 0.16], [0.33, 0.18, 0.07], 0.015);
  tube(b, [0.22, -0.18, 0.16], [0.33, -0.18, 0.07], 0.015);
  // eyes on the front of the tub, and a lamp on a short stalk
  b.color(CHOC, 0.6).box(0.265, 0.08, 0.25, 0.01, 0.05, 0.05);
  b.color(CHOC, 0.6).box(0.265, -0.08, 0.25, 0.01, 0.05, 0.05);
  b.color(CHROME, 0.9).cyl(-0.25, 0.15, 0.34, 0.5, 0.012, 6);
  b.color(AQUA, 2.4).sphere(-0.25, 0.15, 0.52, 0.035, 8, 4);
  return b;
}

/** A zipline tower: a chrome mast up the normal, braced, with a pulley at the top. */
function towerModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(CHOC, 0.2).cyl(0, 0, -0.05, 0.12, 0.45, 16);
  b.color(CHROME, 0.92).cyl(0, 0, 0.1, ZIP_TOP + 0.25, 0.09, 12);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    tube(b, [Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.1], [0, 0, 1.6], 0.03, 6);
  }
  b.color(CHERRY, 0.5).cyl(0, 0, ZIP_TOP - 0.12, ZIP_TOP + 0.12, 0.2, 16);
  b.color(BUTTER, 0.45).cyl(0, 0, ZIP_TOP + 0.25, ZIP_TOP + 0.33, 0.14, 12);
  return b;
}

/** Height of the zipline's cable above the glaze at its towers, metres. */
const ZIP_TOP = 3.2;

interface BotDraw {
  u: number;
  v: number;
  yaw: number;
  /** The drawn bot has been placed at least once. */
  set: boolean;
  /** The block it was drawn working (-1: none, or its block done), for the feedback table's assign and botDone. */
  work: number;
}

/** Where the rules have the bot asked about last (where): its place and the heading it works or drives along. */
const at = { u: 0, v: 0, yaw: 0 };
const _a = new Float64Array(3);
const _b = new Float64Array(3);

export class CrewView {
  readonly group = new Group();
  /** For tests: bots drawn, and how many are on a trip to an inlet. */
  botsDrawn = 0;
  botsOnTrip = 0;
  private readonly mat: RawShaderMaterial;
  private botGeo: BufferGeometry;
  private botW = -1;
  private readonly bots: Mesh[] = [];
  private readonly draw: BotDraw[] = [];
  private readonly towers: Mesh[] = [];
  private readonly cable: Mesh;

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    this.mat = makeSolidMaterial(shared, hdr);
    this.botGeo = botModel(0.6).geometry();
    this.group.matrixAutoUpdate = false;
    const towerGeo = towerModel().geometry();
    for (let k = 0; k < 2; k++) {
      const m = this.fixed(new Mesh(towerGeo, this.mat));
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
    cb.color('#4A4F57', 0.85);
    tube(cb, [_a[0], _a[1], _a[2]], [_b[0], _b[1], _b[2]], 0.045, 6);
    this.cable = this.fixed(new Mesh(cb.geometry(), this.mat));
    this.cable.matrix.identity();
    this.cable.matrixWorld.identity();
    this.cable.visible = false;
  }

  private fixed(m: Mesh): Mesh {
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  /** Another game on screen: its busbots are drawn where it has them, not driving over from where the last one's were. */
  reset(): void {
    for (const d of this.draw) d.set = false;
  }

  update(sim: Sim, dt: number, blobs: BlobList): void {
    const zip = sim.d.zipline >= 1;
    for (const t of this.towers) t.visible = zip;
    this.cable.visible = zip;
    const s = sim.s;
    if (Math.abs(sim.d.botWidth - this.botW) > 1e-6) {
      this.botW = sim.d.botWidth;
      this.botGeo.dispose();
      this.botGeo = botModel(this.botW).geometry();
      for (const m of this.bots) m.geometry = this.botGeo;
    }
    while (this.bots.length < s.bots.length) {
      this.bots.push(this.fixed(new Mesh(this.botGeo, this.mat)));
      this.draw.push({ u: 0, v: 0, yaw: 0, set: false, work: -1 });
    }
    for (let i = 0; i < this.bots.length; i++) this.bots[i].visible = i < s.bots.length;
    blobs.n = 0;
    let trips = 0;
    // the drawn bot catches up with the rules at its travelling speed (and never falls far behind)
    const catchUp = sim.d.botSpeed * BOT_TUNING.travelMult * dt;
    for (let i = 0; i < s.bots.length; i++) {
      this.where(sim, i);
      const target = at;
      if (s.bots[i].trip > 0) trips++;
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
      m.matrixWorld.copy(m.matrix);
      blobs.add(d.u, d.v, 0.34);
    }
    this.botsDrawn = s.bots.length;
    this.botsOnTrip = trips;
  }

  /** Where the rules have bot i, into `at`. */
  private where(sim: Sim, i: number): void {
    const s = sim.s;
    const b = s.bots[i];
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
    this.botGeo.dispose();
    this.cable.geometry.dispose();
    this.towers[0]?.geometry.dispose();
  }
}
