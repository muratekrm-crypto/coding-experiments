// The tool in the hand, seen in first person. No arms: a chunky model with a
// short, snappy use animation. It lives in its own small scene, drawn after
// the world with a fixed field of view so the FOV setting never distorts it.

import { Group, Matrix4, Mesh, PerspectiveCamera, Scene, Vector3, type IUniform } from 'three';
import { MeshBuilder } from './build.ts';
import { makeSolidMaterial } from './solid.ts';

const CHROME = '#D5DAE1';
const CHERRY = '#D7263D';

/** Blade length, strip width at the hinge and at the tip, and thickness, metres. */
const L = 0.22;
const W0 = 0.017;
const W1 = 0.0055;
const T = 0.0036;
/** Half-gap at the tips when open and when pinched, metres. */
const OPEN = 0.012;
const SHUT = 0.0005;
/** Length of the joined end behind the hinge. */
const BUTT = 0.022;

/**
 * One blade in the tool's frame: x from the hinge toward the tip, y the side
 * the blade sits on (the tweezers open along y), z across the strip.
 */
function blade(side: 1 | -1): MeshBuilder {
  const b = new MeshBuilder();
  const n = 12;
  const pts: { x: number; c: number; w: number; t: number; pad: boolean }[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const x = s * L;
    // the blades leave the joint with a kink, run straight, and the tips turn back in
    const kink = Math.min(1, s / 0.16);
    const bow = 0.0026 * kink * kink * (3 - 2 * kink) - (s > 0.84 ? ((s - 0.84) / 0.16) ** 2 * 0.0024 : 0);
    const pad = s > 0.3 && s < 0.6;
    const t = pad ? T * 1.55 : T;
    pts.push({ x, c: side * (T / 2 + bow), w: W0 + (W1 - W0) * s ** 1.6, t, pad });
  }
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const z = pts[i + 1];
    b.color(a.pad && z.pad ? CHERRY : CHROME, a.pad && z.pad ? 0.35 : 0.93);
    const ao = a.c + (side * a.t) / 2;
    const ai = a.c - (side * a.t) / 2;
    const zo = z.c + (side * z.t) / 2;
    const zi = z.c - (side * z.t) / 2;
    const aw = a.w / 2;
    const zw = z.w / 2;
    // outer face, inner face, and the two edges (winding flips with the side)
    const q = (p0: number[], p1: number[], p2: number[], p3: number[]): void => {
      if (side > 0) b.quad(p0, p1, p2, p3);
      else b.quad(p3, p2, p1, p0);
    };
    q([a.x, ao, aw], [z.x, zo, zw], [z.x, zo, -zw], [a.x, ao, -aw]);
    q([a.x, ai, -aw], [z.x, zi, -zw], [z.x, zi, zw], [a.x, ai, aw]);
    q([a.x, ai, aw], [z.x, zi, zw], [z.x, zo, zw], [a.x, ao, aw]);
    q([a.x, ao, -aw], [z.x, zo, -zw], [z.x, zi, -zw], [a.x, ai, -aw]);
  }
  const e = pts[n];
  b.color(CHROME, 0.93);
  const eo = e.c + (side * e.t) / 2;
  const ei = e.c - (side * e.t) / 2;
  const q2 = (p0: number[], p1: number[], p2: number[], p3: number[]): void => {
    if (side > 0) b.quad(p0, p1, p2, p3);
    else b.quad(p3, p2, p1, p0);
  };
  q2([e.x, eo, e.w / 2], [e.x, ei, e.w / 2], [e.x, ei, -e.w / 2], [e.x, eo, -e.w / 2]);
  return b;
}

export interface HandMotion {
  /** Ground speed, metres per second. */
  speed: number;
  /** Look rates in radians per second, for a little lag behind the camera. */
  yawRate: number;
  pitchRate: number;
  /** 0 with full motion effects, 1 when reduced motion is on. */
  calm: number;
}

export class Hand {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(52, 1, 0.01, 4);
  /** Counter for the feedback tests: use animations started. */
  jabs = 0;
  private readonly tool = new Group();
  private readonly bladeA: Mesh;
  private readonly bladeB: Mesh;
  private readonly local = new Matrix4();
  private readonly tmp = new Matrix4();
  private jab = 1;
  private jabDur = 0.16;
  private walk = 0;
  private swayX = 0;
  private swayY = 0;
  private bobAmp = 0;
  private readonly hinge = new Vector3();
  private readonly tips = new Vector3();
  private readonly ax = new Vector3();
  private readonly ay = new Vector3();
  private readonly az = new Vector3();

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    const mat = makeSolidMaterial(shared, hdr, { doubleSide: true, noFog: true });
    this.bladeA = new Mesh(blade(1).geometry(), mat);
    this.bladeB = new Mesh(blade(-1).geometry(), mat);
    // The joined end: both strips welded into one rounded butt.
    const joint = new MeshBuilder();
    joint.color(CHROME, 0.93).box(-BUTT / 2 + 0.002, 0, 0, BUTT, T * 2, W0);
    joint.cyl(-BUTT + 0.002, 0, -W0 / 2, W0 / 2, T, 14);
    const jointMesh = new Mesh(joint.geometry(), mat);
    for (const m of [this.bladeA, this.bladeB, jointMesh]) {
      m.frustumCulled = false;
      this.tool.add(m);
    }
    this.tool.matrixAutoUpdate = false;
    this.scene.add(this.tool);
    this.camera.matrixAutoUpdate = false;
  }

  /** A pluck happened: jab and pinch. The animation shortens as the pluck rate rises. */
  pluck(ratePerSec: number): void {
    this.jab = 0;
    this.jabDur = Math.min(0.2, Math.max(0.07, 0.62 / ratePerSec));
    this.jabs++;
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    // Keep the tool the same size on narrow screens: the vertical angle widens below 4:3.
    this.camera.fov = aspect < 1.2 ? 52 + (1.2 - aspect) * 30 : 52;
    this.camera.updateProjectionMatrix();
  }

  /** Follow the main camera. worldFromCamera is the main camera's matrixWorld. */
  update(dt: number, worldFromCamera: Matrix4, motion: HandMotion): void {
    const live = 1 - motion.calm;
    if (this.jab < 1) this.jab = Math.min(1, this.jab + dt / this.jabDur);
    // out fast, back slower; the pinch holds in the middle
    const j = this.jab;
    const out = j < 0.28 ? j / 0.28 : 1 - (j - 0.28) / 0.72;
    const punch = out * out * (3 - 2 * out);
    const pinch = j >= 1 ? 0 : j < 0.18 ? j / 0.18 : j < 0.55 ? 1 : 1 - (j - 0.55) / 0.45;

    const moving = Math.min(1, motion.speed / 5);
    this.bobAmp += (moving - this.bobAmp) * Math.min(1, dt * 8);
    if (moving > 0.02) this.walk += dt * (5.5 + motion.speed * 1.1);
    const k = Math.min(1, dt * 10);
    this.swayX += (Math.max(-1, Math.min(1, motion.yawRate * 0.12)) - this.swayX) * k;
    this.swayY += (Math.max(-1, Math.min(1, motion.pitchRate * 0.12)) - this.swayY) * k;
    const bobX = Math.cos(this.walk * 0.5) * 0.004 * this.bobAmp * live;
    const bobY = -Math.abs(Math.sin(this.walk * 0.5)) * 0.005 * this.bobAmp * live;

    // Camera space: x right, y up, -z ahead. The joined end shows at the bottom right; the tips sit under the reticle.
    this.hinge.set(0.136 + bobX + this.swayX * 0.012 * live, -0.097 + bobY - this.swayY * 0.01 * live, -0.27);
    this.tips.set(0.036, -0.05 - punch * 0.004, -0.44 - punch * 0.02);
    const ax = this.ax.subVectors(this.tips, this.hinge);
    const len = ax.length();
    ax.multiplyScalar(1 / len);
    // The blades open along a direction between "up" and "toward the eye", so both the V and a face show.
    const ay = this.ay.set(0, Math.cos(0.7), Math.sin(0.7));
    ay.addScaledVector(ax, -ay.dot(ax)).normalize();
    const az = this.az.crossVectors(ax, ay);
    const s = len / L;
    this.local.set(ax.x * s, ay.x, az.x, this.hinge.x, ax.y * s, ay.y, az.y, this.hinge.y, ax.z * s, ay.z, az.z, this.hinge.z, 0, 0, 0, 1);
    this.tool.matrix.multiplyMatrices(worldFromCamera, this.local);
    this.tool.matrixWorldNeedsUpdate = true;
    const half = OPEN + (SHUT - OPEN) * pinch;
    const angle = Math.atan(half / L);
    this.bladeA.rotation.z = angle;
    this.bladeB.rotation.z = -angle;

    this.camera.matrix.copy(worldFromCamera);
    this.camera.matrixWorld.copy(worldFromCamera);
    this.camera.matrixWorldInverse.copy(this.tmp.copy(worldFromCamera).invert());
  }
}
