// The cold open in the picture (docs/SPEC.md, "Onboarding"; the timeline is content/coldopen.ts, the
// clock app/coldopen.ts). The order ticket prints on the rail at the Pass, in the place where it hangs
// for the rest of the shift: the paper comes down out of the rail's clip, its lines with it. The red
// stamp comes down onto it and lands. The camera stands in front of it, lifts to show the donut, and
// comes down to the player's eyes at the spawn, where control begins (with reduced motion it cuts
// between plain fades instead of flying). The tweezers are put in the hand by render/hand.ts.
//
// It reads the cold open's view and draws; it decides nothing.

import { CanvasTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, SRGBColorSpace, type BufferGeometry, type IUniform } from 'three';
import { COLD_SHOTS, coldEase as ease, type ColdTimeline } from '../content/coldopen.ts';
import { passProp, SPAWN } from '../content/pass.ts';
import { EYE_HEIGHT, R_MAJOR, R_TUBE, ringAt, surfaceFrame, surfacePoint, uvOfPoint } from '../sim/geom.ts';
import { getLocale, t } from '../i18n/index.ts';
import { MeshBuilder } from './build.ts';
import { RAIL_CHECK, checkCurl, orderCheck, railPlace, wrapOnto } from './pass.ts';
import { RAIL_MAX } from '../sim/tickets.ts';
import { checkStamp, STAMP_AT } from './signs.ts';
import { makeSolidMaterial } from './solid.ts';

/** What the picture shows of the cold open this frame (app/coldopen.ts keeps its time). */
export interface ColdView {
  /** Seconds since it began. */
  t: number;
  /** Reduced motion: cuts and plain fades, nothing flies. */
  reduced: boolean;
  /** How much of the ticket has printed, 0..1. */
  print: number;
  /** The stamp: 0 not yet, rising to 1 as it comes down and lands. */
  stamp: number;
  /** The paper lit by the stamp landing (0 with reduce flashing). */
  flash: number;
  /** The camera's jolt as the stamp lands, metres at a shake setting of 100% (0 with reduced motion); the renderer scales it (shake.ts). */
  jolt: number;
  /** The tweezers: 0 away, 1 in the hand. */
  hand: number;
}

/** The order's canvas, twice the sign atlas's size for it: the camera stands half a metre from it. */
const CW = 360;
const CH = 520;
/** The same, for tests/content/signfit.test.ts: the order and its stamp are lettered at this size too. */
export const COLD_CHECK_PX = { w: CW, h: CH } as const;

/** Where the order hangs: its place on the rail (the first), in the rail's frame. */
const RAIL = passProp('rail');
const PLACE = railPlace(0, 1 + RAIL_MAX);

const _q = new Float64Array(3);
const _f = new Float64Array(9);
const _uv = new Float64Array(2);

/** A point in the frame of the order's place on the rail (x out of its face, y across, z up), in the world. */
export function orderPoint(x: number, y: number, z: number, out: Float64Array): void {
  const c = Math.cos(PLACE.tilt);
  const s = Math.sin(PLACE.tilt);
  // turned on its hook, then hung at its place along the rail
  const lx = c * x - s * y;
  const ly = s * x + c * y + PLACE.y;
  const cf = Math.cos(RAIL.facing);
  const sf = Math.sin(RAIL.facing);
  const v0 = RAIL.y / R_TUBE;
  const u = RAIL.x / R_MAJOR + (cf * lx - sf * ly) / ringAt(v0);
  const v = v0 + (sf * lx + cf * ly) / R_TUBE;
  surfacePoint(u, v, z, out);
}

/** The camera of the cold open: where it stands, and its frame (forward, up, right), world coordinates. */
export interface ColdPose {
  pos: Float64Array;
  fwd: Float64Array;
  up: Float64Array;
  right: Float64Array;
}

export function newColdPose(): ColdPose {
  return { pos: new Float64Array(3), fwd: new Float64Array(3), up: new Float64Array(3), right: new Float64Array(3) };
}

interface Shot {
  pos: Float64Array;
  fwd: Float64Array;
}

function norm(a: Float64Array): void {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  a[0] /= l;
  a[1] /= l;
  a[2] /= l;
}

/** In front of the order, eye to eye with it, `back` metres out from its face. */
function ticketShot(back: number, out: Shot): void {
  orderPoint(RAIL_CHECK.x + back, 0, RAIL_CHECK.z, out.pos);
  orderPoint(RAIL_CHECK.x, 0, RAIL_CHECK.z, _q);
  for (let i = 0; i < 3; i++) out.fwd[i] = _q[i] - out.pos[i];
  norm(out.fwd);
}

/** High over the Pass, looking in across the frosting and the hole. */
function highShot(out: Shot): void {
  const a = COLD_SHOTS.high;
  const b = COLD_SHOTS.highLook;
  surfacePoint(a.u, a.v, a.h, out.pos);
  surfacePoint(b.u, b.v, b.h, _q);
  for (let i = 0; i < 3; i++) out.fwd[i] = _q[i] - out.pos[i];
  norm(out.fwd);
}

/** The player's own eyes at the spawn, facing the Pass: the view control begins with (renderer.placeCamera). */
export function eyesShot(out: Shot): void {
  const u = SPAWN.x / R_MAJOR;
  const v = SPAWN.y / R_TUBE;
  surfacePoint(u, v, EYE_HEIGHT, out.pos);
  surfaceFrame(u, v, _f);
  const cy = Math.cos(SPAWN.yaw);
  const sy = Math.sin(SPAWN.yaw);
  const cp = Math.cos(SPAWN.pitch);
  const sp = Math.sin(SPAWN.pitch);
  for (let i = 0; i < 3; i++) out.fwd[i] = cp * (cy * _f[i] + sy * _f[3 + i]) + sp * _f[6 + i];
}

const _a: Shot = { pos: new Float64Array(3), fwd: new Float64Array(3) };
const _b: Shot = { pos: new Float64Array(3), fwd: new Float64Array(3) };

/** Between two shots, k of the way (positions in a straight line, the heading turned through the shortest way). */
function blend(a: Shot, b: Shot, k: number, out: ColdPose): void {
  for (let i = 0; i < 3; i++) {
    out.pos[i] = a.pos[i] + (b.pos[i] - a.pos[i]) * k;
    out.fwd[i] = a.fwd[i] + (b.fwd[i] - a.fwd[i]) * k;
  }
  norm(out.fwd);
}

/**
 * Where the camera is at `t` seconds into the cold open. It flies with the motion on; with reduced
 * motion it holds each shot still and cuts in the middle of each fade. `jolt` lifts it, metres (the stamp).
 */
export function coldCamera(t: number, line: ColdTimeline, reduced: boolean, jolt: number, out: ColdPose): void {
  const [back0, back1] = COLD_SHOTS.ticketBack;
  if (reduced) {
    const cut1 = (line.lift[0] + line.lift[1]) / 2;
    const cut2 = (line.down[0] + line.down[1]) / 2;
    if (t < cut1) ticketShot(back1, _a);
    else if (t < cut2) highShot(_a);
    else eyesShot(_a);
    blend(_a, _a, 0, out);
  } else if (t < line.lift[0]) {
    ticketShot(back0 + (back1 - back0) * ease(t, line.print[0], line.print[1]), _a);
    blend(_a, _a, 0, out);
  } else if (t < line.lift[1]) {
    ticketShot(back1, _a);
    highShot(_b);
    blend(_a, _b, ease(t, line.lift[0], line.lift[1]), out);
  } else if (t < line.down[0]) {
    highShot(_a);
    blend(_a, _a, 0, out);
  } else {
    highShot(_a);
    eyesShot(_b);
    blend(_a, _b, ease(t, line.down[0], line.down[1]), out);
  }
  // up is the frosting's normal under the camera, made square to the heading
  uvOfPoint(out.pos[0], out.pos[1], out.pos[2], _uv);
  surfaceFrame(_uv[0], _uv[1], _f);
  const f = out.fwd;
  const r = out.right;
  r[0] = f[1] * _f[8] - f[2] * _f[7];
  r[1] = f[2] * _f[6] - f[0] * _f[8];
  r[2] = f[0] * _f[7] - f[1] * _f[6];
  norm(r);
  const u = out.up;
  u[0] = r[1] * f[2] - r[2] * f[1];
  u[1] = r[2] * f[0] - r[0] * f[2];
  u[2] = r[0] * f[1] - r[1] * f[0];
  for (let i = 0; i < 3; i++) out.pos[i] += u[i] * jolt;
}

/** The paper and the stamp: the order as it prints, and the stamp coming down onto it. */
export class ColdOpenView {
  readonly group = new Group();
  private readonly paper: Mesh;
  private readonly stamp: Mesh;
  private readonly paperCanvas: HTMLCanvasElement;
  private readonly stampCanvas: HTMLCanvasElement;
  private readonly paperTex: CanvasTexture;
  private readonly stampTex: CanvasTexture;
  /** What the canvases hold: the language they were drawn in, and whether the paper is lit. */
  private drawnLang = '';
  private drawnLit = false;
  /** The last print and stamp drawn (geometry rebuilt only when they change). */
  private shownPrint = -1;
  private shownStamp = -1;

  constructor(shared: Record<string, IUniform>) {
    const made = (): [HTMLCanvasElement, CanvasTexture] => {
      const c = document.createElement('canvas');
      c.width = CW;
      c.height = CH;
      const tex = new CanvasTexture(c);
      tex.colorSpace = SRGBColorSpace;
      tex.magFilter = LinearFilter;
      tex.minFilter = LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      return [c, tex];
    };
    [this.paperCanvas, this.paperTex] = made();
    [this.stampCanvas, this.stampTex] = made();
    this.paper = new Mesh(quad(1, 1, 0), makeSolidMaterial(shared, false, { map: this.paperTex, doubleSide: true }));
    this.stamp = new Mesh(quad(1, 1, 0), makeSolidMaterial(shared, false, { map: this.stampTex, doubleSide: true }));
    for (const m of [this.paper, this.stamp]) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.renderOrder = 3;
      m.visible = false;
      this.group.add(m);
    }
    this.group.matrixAutoUpdate = false;
  }

  /** Draw the cold open as `v` has it, or nothing (null: it is not playing). */
  update(v: ColdView | null): void {
    if (!v) {
      this.paper.visible = false;
      this.stamp.visible = false;
      this.shownPrint = -1;
      this.shownStamp = -1;
      return;
    }
    this.draw(v.flash > 0);
    this.paper.visible = v.print > 0;
    if (v.print > 0 && v.print !== this.shownPrint) {
      this.shownPrint = v.print;
      setGeometry(this.paper, quad(v.print, 1, 0));
    }
    this.stamp.visible = v.stamp > 0;
    if (v.stamp > 0 && v.stamp !== this.shownStamp) {
      this.shownStamp = v.stamp;
      // it comes down from a hand's height in front of the paper and lands flat on it
      const k = (1 - v.stamp) * (1 - v.stamp);
      setGeometry(this.stamp, quad(1, 1 + 0.8 * k, 0.003 + 0.16 * k));
    }
  }

  /** The canvases, drawn again when the language changed or the paper is lit or put out. */
  private draw(lit: boolean): void {
    const lang = getLocale();
    if (lang === this.drawnLang && lit === this.drawnLit) return;
    const g = this.paperCanvas.getContext('2d');
    const gs = this.stampCanvas.getContext('2d');
    if (!g || !gs) return;
    g.clearRect(0, 0, CW, CH);
    orderCheck(false)(g, CW, CH);
    if (lit) {
      // the stamp's knock: the paper lit for a moment (never with reduce flashing)
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.fillRect(0, 0, CW, CH);
      g.globalCompositeOperation = 'source-over';
    }
    if (lang !== this.drawnLang) {
      gs.clearRect(0, 0, CW, CH);
      checkStamp(() => t('ticket.order.stamp'))(gs, CW, CH);
      this.stampTex.needsUpdate = true;
    }
    this.paperTex.needsUpdate = true;
    this.drawnLang = lang;
    this.drawnLit = lit;
  }

  /** For tests: how much of the order is drawn printed (0: none), and whether the stamp is drawn. */
  probe(): { paper: number; stamp: number } {
    return { paper: this.paper.visible ? this.shownPrint : 0, stamp: this.stamp.visible ? this.shownStamp : 0 };
  }

  dispose(): void {
    for (const m of [this.paper, this.stamp]) {
      m.geometry.dispose();
      (m.material as { dispose(): void }).dispose();
    }
    this.paperTex.dispose();
    this.stampTex.dispose();
  }
}

function setGeometry(m: Mesh, g: BufferGeometry): void {
  m.geometry.dispose();
  m.geometry = g;
}

/**
 * The order's quad at its place on the rail: the top `share` of the paper (it prints from the top down,
 * out of the clip), drawn `scale` times its size about the stamp's centre and `out` metres further out
 * from its face.
 */
function quad(share: number, scale: number, out: number): BufferGeometry {
  const b = new MeshBuilder();
  const { w, h, x, z } = RAIL_CHECK;
  const top = z + h / 2;
  const zc = top - h * STAMP_AT;
  const zs = (q: number): number => zc + (q - zc) * scale;
  const bottom = top - h * share;
  const lie = (up: number): number => checkCurl(up) + x + out;
  b.mat('paper', '#FFFFFF').push().translate(0, PLACE.y, 0).rotate(2, PLACE.tilt);
  // it hangs with the curl of every check on the rail (passprops.ts)
  b.sheet(1, 6, (p, q) => [lie(1 - share + share * q), (p - 0.5) * w * scale, zs(bottom + (top - bottom) * q)], { size: [w, h * share], uv: (p, q) => [p, 1 - share + share * q] });
  b.pop();
  wrapOnto(b, RAIL.x / R_MAJOR, RAIL.y / R_TUBE, RAIL.facing);
  return b.geometry();
}
