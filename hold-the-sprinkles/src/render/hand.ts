// The tool in the hand, seen in first person. No arms: a chunky model with a
// short, snappy use animation. It lives in its own small scene, drawn after
// the world with a fixed field of view so the FOV setting never distorts it.
// The tweezers and the pastry brush are held in view; the bench scraper's blade
// stands on the glaze where the rules clear (bladeAhead in front of the feet),
// and its pole runs up to the grip at the bottom of the view. The table-crumb
// vac is held low, its nozzle pointing down the cone; while it pulls it hums
// (a small shake) and its lamp is lit. The dowsing fork, while it is held,
// replaces them all: a dinner fork held out low with its tines ahead, trembling
// harder the warmer it is and dipping on each tick (none of that with reduced
// motion); with the needle it leans toward what it feels. The Fan Remote is a
// chunky cherry remote held out low and to the right, pointing ahead; a gust
// called clicks it forward and lights its window for a moment.

import { Group, Matrix4, Mesh, PerspectiveCamera, Scene, Vector3, type IUniform } from 'three';
import { MeshBuilder } from './build.ts';
import { makeSolidMaterial } from './solid.ts';

const CHROME = '#D5DAE1';
const CHERRY = '#D7263D';
const WOOD = '#B07A4A';
const BRISTLE = '#F3D9A4';
const TEAL = '#1F7A78';
const CHERRY_DARK = '#A51D2F';
const RUBBER = '#3A3F47';
const SMOKE = '#BCCDD8';
const LAMP = '#6FF0DD';
const PINK = '#FF4FA3';
const IR = '#FF6A5C';

/** What the hand shows while the fork is held (the tools are 0 to 5). */
const SHOWN_FORK = 9;

/** A tapered flat bar along x, from width w0 at x0 to w1 at x1, thickness t, centred on y = yc. */
function taper(b: MeshBuilder, x0: number, w0: number, x1: number, w1: number, t: number, yc = 0): void {
  const h = t / 2;
  const a0 = yc - w0 / 2;
  const a1 = yc + w0 / 2;
  const c0 = yc - w1 / 2;
  const c1 = yc + w1 / 2;
  b.quad([x0, a0, h], [x1, c0, h], [x1, c1, h], [x0, a1, h]);
  b.quad([x0, a1, -h], [x1, c1, -h], [x1, c0, -h], [x0, a0, -h]);
  b.quad([x0, a0, -h], [x1, c0, -h], [x1, c0, h], [x0, a0, h]);
  b.quad([x0, a1, h], [x1, c1, h], [x1, c1, -h], [x0, a1, -h]);
  b.quad([x0, a0, h], [x0, a1, h], [x0, a1, -h], [x0, a0, -h]);
  b.quad([x1, c1, h], [x1, c0, h], [x1, c0, -h], [x1, c1, -h]);
}

/** A dinner fork in its own frame: x from the end of the handle to the tips of the tines, y across, z through. */
function forkModel(): MeshBuilder {
  const b = new MeshBuilder();
  const t = 0.0026;
  b.color(CHROME, 0.95);
  taper(b, 0, 0.019, 0.05, 0.016, t);
  taper(b, 0.05, 0.016, 0.115, 0.008, t);
  taper(b, 0.115, 0.008, 0.135, 0.0075, t);
  taper(b, 0.135, 0.0075, 0.155, 0.024, t);
  // four tines, each a little narrower at the tip
  for (let i = 0; i < 4; i++) taper(b, 0.155, 0.0042, 0.203, 0.0026, t, (i - 1.5) * 0.0066);
  return b;
}

/** The vac's length from the grip end to its mouth, metres. */
const VAC_LEN = 0.36;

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

/** The pastry brush along +x from the grip end: handle, ferrule, flat bristles. */
function brushModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  b.color(WOOD, 0.35).cyl(0, 0, 0, 0.15, 0.0075, 10);
  b.color(CHERRY, 0.4).cyl(0, 0, 0.0, 0.02, 0.008, 10);
  b.color(CHROME, 0.93).cyl(0, 0, 0.15, 0.176, 0.0095, 12);
  b.pop();
  b.color(BRISTLE, 0.2).box(0.2, 0, 0, 0.05, 0.009, 0.034);
  b.color('#E9C98C', 0.15).box(0.229, 0, 0, 0.01, 0.007, 0.032);
  return b;
}

/** The table-crumb vac along +x from the grip end: rubber grip, cherry body, smoky bin, nozzle, dark mouth. */
function vacModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  b.color(CHERRY_DARK, 0.4).cyl(0, 0, 0, 0.1, 0.014, 12);
  b.color(RUBBER, 0.1).cyl(0, 0, 0.018, 0.076, 0.0152, 12);
  b.color(CHERRY, 0.5).lathe(
    [
      [0.014, 0.094],
      [0.025, 0.12],
      [0.036, 0.15],
      [0.038, 0.185],
      [0.036, 0.2],
    ],
    18,
    false,
  );
  b.color(SMOKE, 0.7).cyl(0, 0, 0.2, 0.255, 0.035, 18);
  b.color(CHROME, 0.92).cyl(0, 0, 0.255, 0.268, 0.03, 16);
  b.color('#9AA3AE', 0.85).lathe(
    [
      [0.025, 0.268],
      [0.018, 0.31],
      [0.013, 0.345],
      [0.012, VAC_LEN],
    ],
    14,
    false,
  );
  b.color('#1A1C20', 0.1).cyl(0, 0, VAC_LEN - 0.003, VAC_LEN, 0.011, 14);
  b.pop();
  // the switch on top of the body
  b.color(RUBBER, 0.2).box(0.12, 0.026, 0, 0.02, 0.01, 0.012);
  return b;
}

/** The remote's length from the grip end to its window, metres. */
const REMOTE_LEN = 0.17;

/**
 * The Fan Remote along +x from the grip end, buttons up (+y): a chunky cherry
 * bar with a dark window at the front, one big pink button and a few small ones.
 */
function remoteModel(): MeshBuilder {
  const b = new MeshBuilder();
  const L = REMOTE_LEN;
  b.color(CHERRY, 0.45).box(L / 2, 0.002, 0, L, 0.022, 0.05);
  b.color(CHERRY_DARK, 0.35).box(L / 2, -0.012, 0, L - 0.006, 0.008, 0.046);
  // the window at the front
  b.color('#1A1C20', 0.9).box(L - 0.001, 0.003, 0, 0.004, 0.012, 0.032);
  // the big button, and two rows of small ones nearer the grip
  b.color(PINK, 0.55).sphere(L * 0.66, 0.013, 0, 0.012, 12, 6);
  b.color(RUBBER, 0.2);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) b.box(L * (0.3 + r * 0.12), 0.0135, (c - 1) * 0.013, 0.008, 0.003, 0.008);
  b.color(CHROME, 0.9).box(L * 0.12, 0.0135, 0, 0.03, 0.002, 0.02);
  return b;
}

/** The remote's window: lit for a moment when a gust is called, or not. */
function remoteWindow(lit: boolean): MeshBuilder {
  const b = new MeshBuilder();
  b.color(lit ? IR : '#3A1A1C', lit ? 2.8 : 0.4).box(REMOTE_LEN + 0.0015, 0.003, 0, 0.002, 0.01, 0.028);
  return b;
}

/** The vac's lamp on top of the body: lit (glowing) or not. */
function vacLamp(lit: boolean): MeshBuilder {
  const b = new MeshBuilder();
  b.color(lit ? LAMP : '#2C5E59', lit ? 2.6 : 0.3).box(0.17, 0.038, 0, 0.014, 0.005, 0.008);
  return b;
}

/** The scraper's blade, one metre across (y) so its width can be set by scaling; it stands on z = 0. */
function bladeModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.color('#AEB6C1', 0.9).box(0, 0, 0.065, 0.012, 1, 0.1);
  b.color(TEAL, 0.3).box(0, 0, 0.009, 0.018, 1.0, 0.018);
  b.color(CHERRY, 0.45).box(-0.004, 0, 0.12, 0.03, 1.01, 0.022);
  return b;
}

/** The scraper's pole, one metre long along +x from the blade's bracket to the grip. */
function poleModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  b.color(CHROME, 0.9).cyl(0, 0, -0.02, 0.06, 0.022, 10);
  b.color(WOOD, 0.35).cyl(0, 0, 0.06, 0.86, 0.016, 10);
  b.color(TEAL, 0.3).cyl(0, 0, 0.86, 1.0, 0.02, 10);
  b.pop();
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
  /** The tool in hand (TOOL_TWEEZERS, TOOL_BRUSH, TOOL_SCRAPER). */
  tool: number;
  /** World from the feet: x along the walking heading, z up the normal, origin on the glaze. */
  feet: Matrix4;
  /** The scraper: how far ahead of the feet the blade stands, its width, metres; 1 while it is loaded. */
  bladeAhead: number;
  bladeWidth: number;
  loaded: number;
  /** Something is being placed: the tool rests, lowered out of view. */
  resting: boolean;
  /** 1 while the vac pulls. */
  pulling: number;
  /** The dowsing fork: held (1) or not, its warmth 0..1, whether it ticked this frame, and where it leans (radians, + right). */
  fork: number;
  forkHeat: number;
  forkTick: boolean;
  forkLean: number;
}

export class Hand {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(52, 1, 0.01, 4);
  /** Counter for the feedback tests: use animations started. */
  jabs = 0;
  private readonly tool = new Group();
  private readonly brush = new Group();
  private readonly blade: Mesh;
  private readonly pole: Mesh;
  private readonly vac = new Group();
  private readonly fork: Mesh;
  /** The fork's dip on a tick, 1 at the tick and easing back to 0. */
  private twitch = 0;
  private lean = 0;
  private readonly lampOn: Mesh;
  private readonly lampOff: Mesh;
  private readonly remote = new Group();
  private readonly irOn: Mesh;
  private readonly irOff: Mesh;
  /** 0..1 through the click of a gust called (1 when still). */
  private clickT = 1;
  /** The vac's mouth in the hand camera's space (x right, y up, -z ahead), for pulled pieces to fly into. */
  readonly mouth = new Vector3(0.03, -0.16, -0.64);
  /** 0..1: how hard the vac is pulling, eased. */
  private hum = 0;
  private readonly bladeA: Mesh;
  private readonly bladeB: Mesh;
  private readonly local = new Matrix4();
  private readonly tmp = new Matrix4();
  private jab = 1;
  private jabDur = 0.16;
  /** Brush strokes: 0..1 through the current dab. */
  private dab = 1;
  private dabDur = 0.2;
  /** 0..1: lowering out of view and back up when the tool changes. */
  private swap = 1;
  private shown = 0;
  /** 0..1: how far the tool is lowered to rest. */
  private rest = 0;
  private readonly grip = new Vector3();
  private readonly bladeAt = new Vector3();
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
    const brushMesh = new Mesh(brushModel().geometry(), mat);
    brushMesh.frustumCulled = false;
    this.brush.add(brushMesh);
    this.brush.matrixAutoUpdate = false;
    this.brush.visible = false;
    this.scene.add(this.brush);
    this.lampOn = new Mesh(vacLamp(true).geometry(), mat);
    this.lampOff = new Mesh(vacLamp(false).geometry(), mat);
    for (const m of [new Mesh(vacModel().geometry(), mat), this.lampOn, this.lampOff]) {
      m.frustumCulled = false;
      this.vac.add(m);
    }
    this.vac.matrixAutoUpdate = false;
    this.vac.visible = false;
    this.scene.add(this.vac);
    this.irOn = new Mesh(remoteWindow(true).geometry(), mat);
    this.irOff = new Mesh(remoteWindow(false).geometry(), mat);
    for (const m of [new Mesh(remoteModel().geometry(), mat), this.irOn, this.irOff]) {
      m.frustumCulled = false;
      this.remote.add(m);
    }
    this.remote.matrixAutoUpdate = false;
    this.remote.visible = false;
    this.scene.add(this.remote);
    this.fork = new Mesh(forkModel().geometry(), mat);
    this.fork.frustumCulled = false;
    this.fork.matrixAutoUpdate = false;
    this.fork.visible = false;
    this.scene.add(this.fork);
    this.blade = new Mesh(bladeModel().geometry(), mat);
    this.pole = new Mesh(poleModel().geometry(), mat);
    for (const m of [this.blade, this.pole]) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.visible = false;
      this.scene.add(m);
    }
    this.camera.matrixAutoUpdate = false;
  }

  /** A brush stroke: a quick dab and sweep, shorter as strokes come faster. */
  stroke(ratePerSec: number): void {
    this.dab = 0;
    this.dabDur = Math.min(0.24, Math.max(0.09, 0.7 / Math.max(0.1, ratePerSec)));
    this.jabs++;
  }

  /** A gust was called: the remote clicks forward and its window lights for a moment. */
  click(): void {
    this.clickT = 0;
    this.jabs++;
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
    const want = motion.fork > 0 ? SHOWN_FORK : motion.tool;
    if (want !== this.shown) {
      // lower the old tool, then raise the new one
      if (this.swap >= 1) this.swap = 0;
      if (this.swap >= 0.5 || motion.calm > 0) this.shown = want;
    }
    if (this.swap < 1) this.swap = Math.min(1, this.swap + dt / (motion.calm > 0 ? 0.001 : 0.26));
    const restTo = motion.resting ? 1 : 0;
    this.rest = motion.calm > 0 ? restTo : this.rest + (restTo - this.rest) * Math.min(1, dt * 10);
    const drop = (this.swap < 1 ? Math.sin(this.swap * Math.PI) * 0.09 : 0) + this.rest * 0.16;
    if (this.dab < 1) this.dab = Math.min(1, this.dab + dt / this.dabDur);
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

    this.tool.visible = this.shown === 0;
    this.brush.visible = this.shown === 1;
    this.blade.visible = this.shown === 2;
    this.pole.visible = this.shown === 2;
    this.vac.visible = this.shown === 3;
    this.remote.visible = this.shown === 5;
    this.fork.visible = this.shown === SHOWN_FORK;
    if (this.clickT < 1) this.clickT = Math.min(1, this.clickT + dt / 0.28);
    if (this.shown === SHOWN_FORK) {
      this.twitch = motion.forkTick && live > 0 ? 1 : Math.max(0, this.twitch - dt / 0.09);
      this.lean += (motion.forkLean - this.lean) * Math.min(1, dt * 6);
      this.poseFork(worldFromCamera, motion.forkHeat, bobX + this.swayX * 0.012 * live, bobY - this.swayY * 0.01 * live - drop, live);
      this.followCamera(worldFromCamera);
      return;
    }
    if (this.shown === 2) {
      this.poseScraper(worldFromCamera, motion, bobX, bobY - drop, live);
      this.followCamera(worldFromCamera);
      return;
    }
    if (this.shown === 5) {
      this.poseRemote(worldFromCamera, bobX + this.swayX * 0.012 * live, bobY - this.swayY * 0.01 * live - drop, live);
      this.followCamera(worldFromCamera);
      return;
    }
    if (this.shown === 3) {
      this.hum += ((motion.pulling > 0 ? 1 : 0) - this.hum) * Math.min(1, dt * 14);
      this.poseVac(worldFromCamera, bobX + this.swayX * 0.012 * live, bobY - this.swayY * 0.01 * live - drop, live);
      this.followCamera(worldFromCamera);
      return;
    }
    const brushing = this.shown === 1;
    // the dab: down onto the glaze, then a short sweep across
    const d = this.dab;
    const down = d >= 1 ? 0 : d < 0.35 ? d / 0.35 : 1 - (d - 0.35) / 0.65;
    const dab = down * down * (3 - 2 * down);
    const sweep = d >= 1 ? 0 : Math.sin(d * Math.PI);
    // Camera space: x right, y up, -z ahead. The joined end shows at the bottom right; the tips sit under the reticle.
    this.hinge.set(0.136 + bobX + this.swayX * 0.012 * live, -0.097 + bobY - this.swayY * 0.01 * live - drop, -0.27);
    if (brushing) this.tips.set(0.03 + sweep * 0.014, -0.062 - dab * 0.016 - drop, -0.43 - dab * 0.012);
    else this.tips.set(0.036, -0.05 - punch * 0.004 - drop, -0.44 - punch * 0.02);
    const ax = this.ax.subVectors(this.tips, this.hinge);
    const len = ax.length();
    ax.multiplyScalar(1 / len);
    // The blades open along a direction between "up" and "toward the eye", so both the V and a face show.
    const ay = this.ay.set(0, Math.cos(0.7), Math.sin(0.7));
    ay.addScaledVector(ax, -ay.dot(ax)).normalize();
    const az = this.az.crossVectors(ax, ay);
    const s = len / L;
    if (brushing) {
      // the brush keeps its own length: the tips point the way, the scale stays 1
      this.local.set(ax.x, ay.x, az.x, this.hinge.x, ax.y, ay.y, az.y, this.hinge.y, ax.z, ay.z, az.z, this.hinge.z, 0, 0, 0, 1);
      this.brush.matrix.multiplyMatrices(worldFromCamera, this.local);
      this.brush.matrixWorldNeedsUpdate = true;
    } else {
      this.local.set(ax.x * s, ay.x, az.x, this.hinge.x, ax.y * s, ay.y, az.y, this.hinge.y, ax.z * s, ay.z, az.z, this.hinge.z, 0, 0, 0, 1);
      this.tool.matrix.multiplyMatrices(worldFromCamera, this.local);
      this.tool.matrixWorldNeedsUpdate = true;
      const half = OPEN + (SHUT - OPEN) * pinch;
      const angle = Math.atan(half / L);
      this.bladeA.rotation.z = angle;
      this.bladeB.rotation.z = -angle;
    }
    this.followCamera(worldFromCamera);
  }

  private followCamera(worldFromCamera: Matrix4): void {
    this.camera.matrix.copy(worldFromCamera);
    this.camera.matrixWorld.copy(worldFromCamera);
    this.camera.matrixWorldInverse.copy(this.tmp.copy(worldFromCamera).invert());
  }

  /**
   * The vac held low and to the right, its nozzle pointing ahead and down at the
   * cone, the mouth low in the middle of the view. While it pulls it leans in a
   * little and hums (a fine shake, none with reduced motion).
   */
  private poseVac(worldFromCamera: Matrix4, bobX: number, bobY: number, live: number): void {
    const h = this.hum;
    const t = performance.now() * 0.001;
    const buzz = h * live * 0.0012;
    this.hinge.set(0.17 + bobX + Math.sin(t * 91) * buzz, -0.17 + bobY + Math.sin(t * 77 + 1) * buzz, -0.3);
    this.tips.set(0.03 + bobX * 0.5, -0.16 + bobY - h * 0.008, -0.64 - h * 0.012);
    const ax = this.ax.subVectors(this.tips, this.hinge).normalize();
    const ay = this.ay.set(0, 1, 0);
    ay.addScaledVector(ax, -ay.dot(ax)).normalize();
    const az = this.az.crossVectors(ax, ay);
    const g = this.hinge;
    this.local.set(ax.x, ay.x, az.x, g.x, ax.y, ay.y, az.y, g.y, ax.z, ay.z, az.z, g.z, 0, 0, 0, 1);
    this.vac.matrix.multiplyMatrices(worldFromCamera, this.local);
    this.vac.matrixWorldNeedsUpdate = true;
    this.mouth.copy(g).addScaledVector(ax, VAC_LEN);
    this.lampOn.visible = h > 0.5;
    this.lampOff.visible = h <= 0.5;
  }

  /**
   * The remote held out low and to the right, pointing ahead and a little up,
   * its window toward the middle of the view. A click pushes it forward and
   * tips it up, quickly, and eases it back (only the window lights with reduced
   * motion).
   */
  private poseRemote(worldFromCamera: Matrix4, bobX: number, bobY: number, live: number): void {
    const c = this.clickT;
    const out = c >= 1 ? 0 : c < 0.25 ? c / 0.25 : 1 - (c - 0.25) / 0.75;
    const push = out * out * (3 - 2 * out) * live;
    this.hinge.set(0.16 + bobX, -0.16 + bobY, -0.29);
    this.tips.set(0.07 + bobX * 0.5, -0.115 + bobY + push * 0.02, -0.45 - push * 0.03);
    const ax = this.ax.subVectors(this.tips, this.hinge).normalize();
    const ay = this.ay.set(0, 1, 0);
    ay.addScaledVector(ax, -ay.dot(ax)).normalize();
    const az = this.az.crossVectors(ax, ay);
    const g = this.hinge;
    this.local.set(ax.x, ay.x, az.x, g.x, ax.y, ay.y, az.y, g.y, ax.z, ay.z, az.z, g.z, 0, 0, 0, 1);
    this.remote.matrix.multiplyMatrices(worldFromCamera, this.local);
    this.remote.matrixWorldNeedsUpdate = true;
    const lit = c < 0.6;
    this.irOn.visible = lit;
    this.irOff.visible = !lit;
  }

  /**
   * The fork held out from the bottom right corner, its tines up and in toward the
   * reticle and its face turned to the eye, so all four tines show above the gauge.
   * It trembles, faster and harder the warmer it is, and dips on each tick; with the
   * needle its tips swing toward what it feels.
   */
  private poseFork(worldFromCamera: Matrix4, heat: number, bobX: number, bobY: number, live: number): void {
    const h = Math.min(1, Math.max(0, heat));
    const t = performance.now() * 0.001;
    const amp = live * (0.0005 + 0.003 * h * h);
    const f = 9 + 22 * h;
    const shake = Math.sin(t * f * 2 * Math.PI) * amp;
    const shake2 = Math.sin(t * f * 1.7 * 2 * Math.PI + 1.3) * amp;
    const dip = this.twitch * this.twitch * 0.007;
    const lean = Math.max(-0.7, Math.min(0.7, this.lean));
    // On the 52 degree hand camera the tines land right of and below the reticle, clear of the
    // gauge's box under it even at the full lean, and the handle runs out past the bottom right corner.
    this.hinge.set(0.17 + bobX, -0.135 + bobY, -0.27);
    this.tips.set(0.07 + bobX * 0.5 + Math.sin(lean) * 0.05 + shake, -0.03 + bobY - dip + shake2, -0.44 + (1 - Math.cos(lean)) * 0.03);
    const ax = this.ax.subVectors(this.tips, this.hinge).normalize();
    // the tines spread across the handle as it shows on screen: right and up
    const ay = this.ay.set(Math.SQRT1_2, Math.SQRT1_2, 0);
    ay.addScaledVector(ax, -ay.dot(ax)).normalize();
    const az = this.az.crossVectors(ax, ay);
    const g = this.hinge;
    this.local.set(ax.x, ay.x, az.x, g.x, ax.y, ay.y, az.y, g.y, ax.z, ay.z, az.z, g.z, 0, 0, 0, 1);
    this.fork.matrix.multiplyMatrices(worldFromCamera, this.local);
    this.fork.matrixWorldNeedsUpdate = true;
  }

  /** The blade on the glaze in the feet's frame; the pole from its bracket up to a grip low in the view. */
  private poseScraper(worldFromCamera: Matrix4, motion: HandMotion, bobX: number, bobY: number, live: number): void {
    const shake = motion.loaded * live * Math.sin(performance.now() * 0.19) * 0.004;
    const f = motion.feet.elements;
    // blade: x along the heading, scaled to its width across
    const ahead = motion.bladeAhead + shake;
    const w = motion.bladeWidth;
    this.blade.matrix.set(f[0], f[4] * w, f[8], f[12] + f[0] * ahead, f[1], f[5] * w, f[9], f[13] + f[1] * ahead, f[2], f[6] * w, f[10], f[14] + f[2] * ahead, 0, 0, 0, 1);
    this.blade.matrixWorld.copy(this.blade.matrix);
    // bracket on top of the blade, a little behind its face
    this.bladeAt.set(f[12] + f[0] * (ahead - 0.01) + f[8] * 0.13, f[13] + f[1] * (ahead - 0.01) + f[9] * 0.13, f[14] + f[2] * (ahead - 0.01) + f[10] * 0.13);
    // held at chest height: low in the view when looking ahead, so the pole runs down out of the picture
    this.grip.set(0.16 + bobX, -0.13 + bobY, -0.34).applyMatrix4(worldFromCamera);
    const ax = this.ax.subVectors(this.grip, this.bladeAt);
    const len = ax.length();
    ax.multiplyScalar(1 / Math.max(1e-6, len));
    const ay = this.ay.set(f[4], f[5], f[6]);
    ay.addScaledVector(ax, -ay.dot(ax)).normalize();
    const az = this.az.crossVectors(ax, ay);
    const b = this.bladeAt;
    this.pole.matrix.set(ax.x * len, ay.x, az.x, b.x, ax.y * len, ay.y, az.y, b.y, ax.z * len, ay.z, az.z, b.z, 0, 0, 0, 1);
    this.pole.matrixWorld.copy(this.pole.matrix);
  }
}
