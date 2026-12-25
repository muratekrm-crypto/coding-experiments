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
import { t, wordsTurn } from '../i18n/index.ts';
import { COUNTER_Y } from './backdrop.ts';
import { MeshBuilder } from './build.ts';
import { FIGURE, SEAT } from './customer.ts';
import { RAIL_CHECK, checkCurl, orderCheck, railPlace, wrapOnto } from './pass.ts';
import { RAIL_MAX } from '../sim/tickets.ts';
import { COMPOSED, FAR_HAZE, frameUp, norm, type CamPose, type ViewShape } from './shots.ts';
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

/** The top of the customer's head over the donut's middle, metres. */
const HEAD = COUNTER_Y + FIGURE.head.c[2] + FIGURE.head.r[2];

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

interface Shot extends Pick<CamPose, 'pos' | 'fwd'> {
  /** Which way is up for whoever stands there. */
  up: Float64Array;
  haze: number;
}

const shot = (): Shot => ({ pos: new Float64Array(3), fwd: new Float64Array(3), up: new Float64Array(3), haze: 1 });

/** Up is the frosting's normal under the shot's camera. */
function standing(u: number, v: number, out: Shot): void {
  surfaceFrame(u, v, _f);
  for (let i = 0; i < 3; i++) out.up[i] = _f[6 + i];
  out.haze = 1;
}

/** In front of the order, eye to eye with it, `back` metres out from its face. */
function ticketShot(back: number, out: Shot): void {
  orderPoint(RAIL_CHECK.x + back, 0, RAIL_CHECK.z, out.pos);
  orderPoint(RAIL_CHECK.x, 0, RAIL_CHECK.z, _q);
  for (let i = 0; i < 3; i++) out.fwd[i] = _q[i] - out.pos[i];
  norm(out.fwd);
  uvOfPoint(out.pos[0], out.pos[1], out.pos[2], _uv);
  standing(_uv[0], _uv[1], out);
}

/** Out over the counter, across the donut from the customer: the whole donut on its plate. The narrower the view, the farther off, so that all of it stays in. */
function highShot(view: ViewShape, out: Shot): void {
  const S = COLD_SHOTS.high;
  const far = Math.min(1.7, Math.max(0.75, COMPOSED.tanV / view.tanV, (0.75 * COMPOSED.tanH) / view.tanH));
  const az = SEAT.az + Math.PI + S.side;
  out.pos[0] = Math.cos(az) * S.out * far;
  out.pos[1] = S.up * far;
  out.pos[2] = Math.sin(az) * S.out * far;
  const level = S.out * far;
  // a view that takes in less, up and down, looks down less: the customer keeps their head
  const head = Math.atan2(HEAD - out.pos[1], level + SEAT.dist * Math.cos(S.side));
  const down = Math.min(Math.atan2(out.pos[1] - S.look, level), Math.atan(S.head * view.tanV) - head);
  out.fwd[0] = -Math.cos(az) * Math.cos(down);
  out.fwd[1] = -Math.sin(down);
  out.fwd[2] = -Math.sin(az) * Math.cos(down);
  out.up[0] = 0;
  out.up[1] = 1;
  out.up[2] = 0;
  out.haze = FAR_HAZE;
}

/** The player's own eyes at the spawn, facing the Pass: the view control begins with (renderer.placeCamera). */
export function eyesShot(out: Shot): void {
  const u = SPAWN.x / R_MAJOR;
  const v = SPAWN.y / R_TUBE;
  surfacePoint(u, v, EYE_HEIGHT, out.pos);
  standing(u, v, out);
  const cy = Math.cos(SPAWN.yaw);
  const sy = Math.sin(SPAWN.yaw);
  const cp = Math.cos(SPAWN.pitch);
  const sp = Math.sin(SPAWN.pitch);
  for (let i = 0; i < 3; i++) out.fwd[i] = cp * (cy * _f[i] + sy * _f[3 + i]) + sp * _f[6 + i];
}

const _a = shot();
const _b = shot();

/** Still at one shot. */
function stand(a: Shot, out: CamPose): void {
  out.pos.set(a.pos);
  out.fwd.set(a.fwd);
  frameUp(out, a.up[0], a.up[1], a.up[2]);
  out.haze = a.haze;
}

/** The high shot is this many times as far from the glaze as the player's eyes are (its logarithm). */
const TIMES_OFF = Math.log(300);
/** How much later it goes out than up: its share of the way out is its share of the way up to this power. */
const AFTER = 1.7;

/**
 * Between a shot near the glaze and the high one, x of the way in time (0..1). A few steps off the glaze a metre is as
 * much as a hundred of them high over it, so it is the distance's logarithm that eases from the one to the other: the
 * glaze goes by at one pace all the way, slow to start and slow to stop. It goes up before it goes out, clear of
 * whatever stands on the Pass, and it turns evenly the while.
 */
function rise(near: Shot, high: Shot, x: number, out: CamPose): void {
  const turn = x * x * (3 - 2 * x);
  const up = (Math.exp(TIMES_OFF * turn) - 1) / (Math.exp(TIMES_OFF) - 1);
  const away = Math.exp(AFTER * Math.log(up + 1e-9));
  for (let i = 0; i < 3; i++) {
    out.pos[i] = near.pos[i] + (high.pos[i] - near.pos[i]) * (i === 1 ? up : away);
    out.fwd[i] = near.fwd[i] + (high.fwd[i] - near.fwd[i]) * turn;
    _q[i] = near.up[i] + (high.up[i] - near.up[i]) * turn;
  }
  norm(out.fwd);
  frameUp(out, _q[0], _q[1], _q[2]);
  out.haze = near.haze + (high.haze - near.haze) * turn;
}

/** How far t is through [a, b], 0..1. */
const through = (t: number, a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));

/**
 * Where the camera is at `t` seconds into the cold open, in a view of this shape. It flies with the motion on; with
 * reduced motion it holds each shot still and cuts in the middle of each fade. `jolt` lifts it, metres (the stamp).
 */
export function coldCamera(t: number, line: ColdTimeline, reduced: boolean, jolt: number, out: CamPose, view: ViewShape = COMPOSED): void {
  const [back0, back1] = COLD_SHOTS.ticketBack;
  if (reduced) {
    const cut1 = (line.lift[0] + line.lift[1]) / 2;
    const cut2 = (line.down[0] + line.down[1]) / 2;
    if (t < cut1) ticketShot(back1, _a);
    else if (t < cut2) highShot(view, _a);
    else eyesShot(_a);
    stand(_a, out);
  } else if (t < line.lift[0]) {
    ticketShot(back0 + (back1 - back0) * ease(t, line.print[0], line.print[1]), _a);
    stand(_a, out);
  } else {
    highShot(view, _b);
    if (t < line.down[0]) {
      ticketShot(back1, _a);
      rise(_a, _b, through(t, line.lift[0], line.lift[1]), out);
    } else {
      eyesShot(_a);
      rise(_a, _b, 1 - through(t, line.down[0], line.down[1]), out);
    }
  }
  for (let i = 0; i < 3; i++) out.pos[i] += out.up[i] * jolt;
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
  /** What the canvases hold: which words they were drawn in (i18n/index.ts, wordsTurn), and whether the paper is lit. */
  private drawnWords = -1;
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

  /** The canvases, drawn again when the words changed (the language, the plate) or the paper is lit or put out. */
  private draw(lit: boolean): void {
    const words = wordsTurn();
    if (words === this.drawnWords && lit === this.drawnLit) return;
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
    if (words !== this.drawnWords) {
      gs.clearRect(0, 0, CW, CH);
      checkStamp(() => t('ticket.order.stamp'))(gs, CW, CH);
      this.stampTex.needsUpdate = true;
    }
    this.paperTex.needsUpdate = true;
    this.drawnWords = words;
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
