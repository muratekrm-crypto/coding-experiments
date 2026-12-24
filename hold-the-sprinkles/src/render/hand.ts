// The tool in the hand, seen in first person. No arms: a chunky model with a
// short, snappy use animation. It lives in its own small scene, drawn after
// the world with a fixed field of view so the FOV setting never distorts it.
//
// Each tool reads by its outline and its one accent, the colour the tool table
// gives it (content/tools.ts), so the player knows what is in hand without
// reading (docs/SPEC.md, "In the hand"):
// - the plating tweezers (chrome): two steel blades open in a V, knurled grips,
//   held out to the reticle; a pluck reaches out along the eye's line until the tips lie on the sprinkle, closes on it,
//   brings it up off the glaze with it (fx.ts, pluckRise) and lets it go to the pouch on the way back;
// - the pastry brush (butter yellow): a wide flat head of yellow bristles on a
//   short handle with a yellow-dipped end; while it works it is held out over its ring, and a stroke dabs down in it,
//   sweeps and turns;
// - the bench scraper (aqua): its blade stands on the glaze where the rules clear
//   (bladeAhead in front of the feet), with an aqua rail along its top; the pole
//   runs up to an aqua D-grip low in the view, which shoves forward while it
//   pushes and stays leaned in while the blade is loaded;
// - the table-crumb vac (cherry): held low, its nozzle down the cone, a carry
//   loop on its back; it kicks back as it starts to pull, then hums with its
//   lamp lit;
// - the Fan Remote (neon pink): a dark remote with a pink button and a stubby
//   antenna with a pink ball, pointed ahead; a gust called clicks it forward and
//   lights the ball and the window;
// - the dowsing fork (counter mint, FORK_ACCENT): while it is held it replaces
//   them all, a dinner fork with a mint handle held out low, tines up, trembling
//   harder the warmer it is and dipping on each tick; with the needle it leans
//   toward what it feels.
// The models are in handtools.ts. Their steel is brushed (solid.ts): satin, with the
// room in it only as a blur, so no facet flashes white.
//
// At rest a tool only drifts with a slow breath. With reduced motion only what
// tells the player something moves: the tweezers' pinch, the brush's dab, the
// loaded scraper's lean, the vac's and the remote's lamps, the fork's lean; the
// breath, the bob, the shakes, the jabs and the kicks are gone, and a new tool
// is in hand at once.

import { Group, Matrix4, Mesh, PerspectiveCamera, Scene, Vector3, type IUniform } from 'three';
import { saw } from '../platform/sights.ts';
import type { MeshBuilder } from './build.ts';
import { PLUCK_GRAB, PLUCK_RISE, pluckRise } from './fx.ts';
import { ARM, ARM_OPEN, ARM_SHUT, VAC_LEN, bladeModel, brushModel, dGripModel, forkModel, poleModel, remoteLights, remoteModel, tweezerArm, tweezerHeel, vacLamp, vacModel } from './handtools.ts';
import { makeSolidMaterial } from './solid.ts';
import { growGrain } from './surface.ts';

/** What the hand shows while the fork is held (the tools are 0 to 5). */
const SHOWN_FORK = 9;

export interface HandMotion {
  /** Ground speed, metres per second. */
  speed: number;
  /** Look rates in radians per second, for a little lag behind the camera. */
  yawRate: number;
  pitchRate: number;
  /** 0 with full motion effects, 1 when reduced motion is on. */
  calm: number;
  /** The tool in hand (TOOL_TWEEZERS ... TOOL_FAN). */
  tool: number;
  /** World from the feet: x along the walking heading, z up the normal, origin on the glaze. */
  feet: Matrix4;
  /** The scraper: how far ahead of the feet the blade stands, its width, metres; 1 while it is loaded. */
  bladeAhead: number;
  bladeWidth: number;
  loaded: number;
  /** 1 while the scraper is pushed (its button held as the player walks). */
  pushing: number;
  /** Something is being placed: the tool rests, lowered out of view. */
  resting: boolean;
  /** 1: the tool is not in the hand yet, held below the view (a new shift's cold open); 0: in the hand. */
  away?: number;
  /** 1 while the vac pulls. */
  pulling: number;
  /** The dowsing fork: held (1) or not, its warmth 0..1, whether it ticked this frame, and where it leans (radians, + right). */
  fork: number;
  forkHeat: number;
  forkTick: boolean;
  forkLean: number;
  /** The tangent of half the main camera's upright field of view: what stands where in the view, for a tool that goes to it. */
  viewTan: number;
  /** Where the tool is aimed on the glaze, in the world, and whether it is aimed at any. */
  aim: Vector3;
  aimed: boolean;
}

/** A quick move out and a slower return: 0 at rest, 1 at the peak (at `peak` of the way through), smoothed. */
function outBack(t: number, peak: number): number {
  if (t >= 1 || t <= 0) return 0;
  const x = t < peak ? t / peak : 1 - (t - peak) / (1 - peak);
  return x * x * (3 - 2 * x);
}

/** The tweezers have the piece until this share of a pluck has gone by: out, closed on it, and up with it (then back, empty). */
const HOLD_TILL = 0.42;
/** How far ahead of the eye the tips and the bristles are when they reach out to a place in the view, metres in the hand's own space. */
const REACH = 0.5;

/** How long the tool's dull jab lasts, seconds (the feedback table's "the tool gives a dull response"). */
export const DULL_SECS = 0.22;

export class Hand {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(52, 1, 0.01, 4);
  /** Counter for the feedback tests: use animations started. */
  jabs = 0;
  /** For tests: dull responses given (dull()). */
  dulls = 0;
  /** How far through its dull jab the tool is (1: not in one). */
  private dullT = 1;
  private readonly tool = new Group();
  private readonly brush = new Group();
  private readonly blade: Mesh;
  private readonly pole: Mesh;
  private readonly dgrip: Mesh;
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
  /** 0..1: how hard the vac is pulling, eased; and the kick back as it starts (1 at the start, easing to 0). */
  private hum = 0;
  private kick = 0;
  private wasPulling = false;
  /** 0..1: the scraper's shove while it is pushed, eased; and its lean while loaded. */
  private shove = 0;
  private load = 0;
  /** The parts of the tools whose turn to be made has not come yet (makeParts). */
  private readonly unmade: { shown: number; mesh: Mesh; model: () => MeshBuilder }[] = [];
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
  /** Seconds of display time: the slow breath at rest, the hum and the fork's tremble. */
  private clock = 0;
  private readonly grip = new Vector3();
  private readonly bladeAt = new Vector3();
  private walk = 0;
  private swayX = 0;
  private swayY = 0;
  private bobAmp = 0;
  /** The sprinkle the tweezers go to: where it lies in the world and which way is up there; none for a jab at nothing (press). */
  private readonly piece = new Vector3();
  private readonly pieceUp = new Vector3();
  private toPiece = false;
  /** 0..1: how far the brush is held out over its ring, eased; the seconds since its last stroke, and how long it stays out after one. */
  private over = 0;
  private sinceStroke = 1;
  private linger = 0;
  private readonly to = new Vector3();
  private readonly reachTo = new Vector3();
  private readonly hinge = new Vector3();
  private readonly tips = new Vector3();
  private readonly ax = new Vector3();
  private readonly ay = new Vector3();
  private readonly az = new Vector3();

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    const mat = makeSolidMaterial(shared, hdr, { doubleSide: true, noFog: true, under: shared.uUnderHand });
    const part = (shown: number, model: () => MeshBuilder): Mesh => {
      const mesh = new Mesh(undefined, mat);
      mesh.frustumCulled = false;
      this.unmade.push({ shown, mesh, model });
      return mesh;
    };
    this.bladeA = part(0, () => tweezerArm(1));
    this.bladeB = part(0, () => tweezerArm(-1));
    this.tool.add(this.bladeA, this.bladeB, part(0, tweezerHeel));
    this.tool.matrixAutoUpdate = false;
    this.scene.add(this.tool);
    this.brush.add(part(1, brushModel));
    this.brush.matrixAutoUpdate = false;
    this.brush.visible = false;
    this.scene.add(this.brush);
    this.lampOn = part(3, () => vacLamp(true));
    this.lampOff = part(3, () => vacLamp(false));
    this.vac.add(part(3, vacModel), this.lampOn, this.lampOff);
    this.vac.matrixAutoUpdate = false;
    this.vac.visible = false;
    this.scene.add(this.vac);
    this.irOn = part(5, () => remoteLights(true));
    this.irOff = part(5, () => remoteLights(false));
    this.remote.add(part(5, remoteModel), this.irOn, this.irOff);
    this.remote.matrixAutoUpdate = false;
    this.remote.visible = false;
    this.scene.add(this.remote);
    this.fork = part(SHOWN_FORK, forkModel);
    this.fork.matrixAutoUpdate = false;
    this.fork.visible = false;
    this.scene.add(this.fork);
    this.blade = part(2, bladeModel);
    this.pole = part(2, poleModel);
    this.dgrip = part(2, dGripModel);
    for (const m of [this.blade, this.pole, this.dgrip]) {
      m.matrixAutoUpdate = false;
      m.visible = false;
      this.scene.add(m);
    }
    this.camera.matrixAutoUpdate = false;
  }

  /**
   * Make what is not made yet: all of the tool that is shown, and of the others a part a frame, from the first frame
   * on, behind the title (after the detail of the surfaces, which is made the same way).
   */
  private makeParts(): void {
    let spare = growGrain() ? 0 : 1;
    for (let i = this.unmade.length - 1; i >= 0; i--) {
      const { shown, mesh, model } = this.unmade[i];
      if (shown !== this.shown && spare-- <= 0) continue;
      mesh.geometry = model().geometry();
      this.unmade.splice(i, 1);
    }
  }

  /** A brush stroke: a quick dab and sweep, shorter as strokes come faster. */
  stroke(ratePerSec: number): void {
    this.dab = 0;
    this.sinceStroke = 0;
    this.dabDur = Math.min(0.22, Math.max(0.09, 0.6 / Math.max(0.1, ratePerSec)));
    // strokes that follow one another quickly are drawn without lifting the hand away between them
    this.linger = ratePerSec > 2.5 ? 1.25 / ratePerSec : this.dabDur * 0.5;
    this.jabs++;
    saw('sweep');
  }

  /** A gust was called: the remote clicks forward and its window and antenna light for a moment. */
  click(): void {
    this.clickT = 0;
    this.jabs++;
    saw('remoteClick');
  }

  /**
   * The tool met a full pouch (or a full hopper, or anything else that blocks it): the feedback table's "the
   * tool gives a dull response". A short jab that stops dead and judders, as against something solid; a press
   * held against it restarts the one jab (merged). With reduced motion it does not move (the dull sound says it).
   */
  dull(): void {
    if (this.dullT < 0.5) return;
    this.dullT = 0;
    this.dulls++;
    saw('dullJab');
  }

  /** The service bell rung by hand: the tool held jabs down once, as a press on the bell (the bell row of the feedback table). */
  press(): void {
    this.jab = 0;
    this.toPiece = false;
    this.jabDur = 0.16;
    this.jabs++;
    saw('bellPress');
  }

  /**
   * A pluck happened: out to the piece at (x, y, z) in the world (`up`: straight up there), a pinch, up with it and back. The
   * animation shortens as the pluck rate rises. Returns the seconds the tips have the piece for (0 with reduced motion, `calm`: the
   * piece then leaves by itself).
   */
  pluck(ratePerSec: number, x: number, y: number, z: number, up: Vector3, calm: boolean): number {
    this.jab = 0;
    this.jabDur = Math.min(0.18, Math.max(0.07, 0.55 / ratePerSec));
    this.jabs++;
    this.toPiece = !calm;
    this.piece.set(x, y, z);
    this.pieceUp.copy(up);
    return calm ? 0 : HOLD_TILL * this.jabDur;
  }

  /** Another game on screen: its tool is in the hand already, held still. What the hand was doing in the last one is over. */
  reset(tool: number): void {
    this.shown = tool;
    this.swap = this.jab = this.dab = this.clickT = this.dullT = 1;
    this.twitch = this.lean = this.hum = this.kick = this.shove = this.load = 0;
    this.rest = this.bobAmp = this.swayX = this.swayY = 0;
    this.wasPulling = false;
    this.toPiece = false;
    this.over = 0;
    this.sinceStroke = 1;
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
    this.clock += dt;
    const want = motion.fork > 0 ? SHOWN_FORK : motion.tool;
    if (want !== this.shown) {
      // lower the old tool, then raise the new one
      if (this.swap >= 1) this.swap = 0;
      if (this.swap >= 0.5 || motion.calm > 0) {
        this.shown = want;
        saw('toolSwap');
      }
    }
    this.makeParts();
    if (this.swap < 1) this.swap = Math.min(1, this.swap + dt / (motion.calm > 0 ? 0.001 : 0.26));
    const restTo = motion.resting ? 1 : 0;
    this.rest = motion.calm > 0 ? restTo : this.rest + (restTo - this.rest) * Math.min(1, dt * 10);
    const away = motion.away ?? 0;
    const drop = (this.swap < 1 ? Math.sin(this.swap * Math.PI) * 0.09 : 0) + this.rest * 0.16 + away * 0.3;
    if (this.dab < 1) this.dab = Math.min(1, this.dab + dt / this.dabDur);
    if (this.jab < 1) this.jab = Math.min(1, this.jab + dt / this.jabDur);
    if (this.clickT < 1) this.clickT = Math.min(1, this.clickT + dt / 0.28);
    if (this.dullT < 1) this.dullT = Math.min(1, this.dullT + dt / DULL_SECS);

    const moving = Math.min(1, motion.speed / 5);
    this.bobAmp += (moving - this.bobAmp) * Math.min(1, dt * 8);
    if (moving > 0.02) this.walk += dt * (5.5 + motion.speed * 1.1);
    const k = Math.min(1, dt * 10);
    this.swayX += (Math.max(-1, Math.min(1, motion.yawRate * 0.12)) - this.swayX) * k;
    this.swayY += (Math.max(-1, Math.min(1, motion.pitchRate * 0.12)) - this.swayY) * k;
    // the walk's bob, and at rest a slow breath of a millimetre or two
    const still = 1 - this.bobAmp;
    const bobX = (Math.cos(this.walk * 0.5) * 0.004 * this.bobAmp + Math.cos(this.clock * 0.8) * 0.0008 * still) * live;
    const bobY = (-Math.abs(Math.sin(this.walk * 0.5)) * 0.005 * this.bobAmp + Math.sin(this.clock * 1.6) * 0.0012 * still) * live;
    // what every hand-held tool shares: the bob, a little lag behind the look, and the drop on a swap or rest
    // a dull jab: in, stopped dead, two small judders back (dull())
    const d = this.dullT;
    const thud = d >= 1 ? 0 : (d < 0.2 ? d / 0.2 : Math.exp(-(d - 0.2) * 5) * Math.cos((d - 0.2) * 38)) * (1 - d) * live;
    const hx = bobX + this.swayX * 0.012 * live + thud * 0.002;
    const hy = bobY - this.swayY * 0.01 * live - drop - thud * 0.007;

    this.tool.visible = this.shown === 0;
    this.brush.visible = this.shown === 1;
    this.blade.visible = this.shown === 2;
    this.pole.visible = this.shown === 2;
    this.dgrip.visible = this.shown === 2;
    this.vac.visible = this.shown === 3;
    this.remote.visible = this.shown === 5;
    this.fork.visible = this.shown === SHOWN_FORK;
    if (this.shown === SHOWN_FORK) {
      this.twitch = motion.forkTick && live > 0 ? 1 : Math.max(0, this.twitch - dt / 0.09);
      this.lean += (motion.forkLean - this.lean) * Math.min(1, dt * 6);
      this.poseFork(worldFromCamera, motion.forkHeat, hx, hy, live);
    } else if (this.shown === 2) {
      const push = motion.pushing > 0 ? 1 : 0;
      this.shove += (push - this.shove) * Math.min(1, dt * (push > this.shove ? 14 : 6));
      this.load += (motion.loaded - this.load) * Math.min(1, dt * 12);
      if (motion.calm > 0) this.load = motion.loaded;
      this.poseScraper(worldFromCamera, motion, bobX + thud * 0.002, bobY - drop - thud * 0.007, live);
    } else if (this.shown === 5) {
      this.poseRemote(worldFromCamera, hx, hy, live);
    } else if (this.shown === 3) {
      const pulling = motion.pulling > 0;
      if (pulling && !this.wasPulling) this.kick = 1;
      this.wasPulling = pulling;
      this.kick = Math.max(0, this.kick - dt / 0.16);
      this.hum += ((pulling ? 1 : 0) - this.hum) * Math.min(1, dt * 14);
      this.poseVac(worldFromCamera, hx, hy, live);
    } else if (this.shown === 1) {
      this.poseBrush(worldFromCamera, motion, hx, hy, live, dt);
    } else {
      this.poseTweezers(worldFromCamera, motion, hx, hy, live);
    }
    this.followCamera(worldFromCamera);
  }

  private followCamera(worldFromCamera: Matrix4): void {
    this.camera.matrix.copy(worldFromCamera);
    this.camera.matrixWorld.copy(worldFromCamera);
    this.camera.matrixWorldInverse.copy(this.tmp.copy(worldFromCamera).invert());
  }

  /**
   * The frame from the hinge (or grip end) toward the tips: x along the tool, y its "up" (`upX`, `upY`, `upZ`,
   * made square to x), z across. A model `modelLen` long along x is stretched to reach the tips (the
   * tweezers); without it the model keeps its own length. The tool's matrix is set from it.
   */
  private frame(target: Group | Mesh, worldFromCamera: Matrix4, upX: number, upY: number, upZ: number, modelLen = 0): void {
    const ax = this.ax.subVectors(this.tips, this.hinge);
    const len = ax.length();
    ax.multiplyScalar(1 / len);
    const sx = modelLen > 0 ? len / modelLen : 1;
    const ay = this.ay.set(upX, upY, upZ);
    ay.addScaledVector(ax, -ay.dot(ax)).normalize();
    const az = this.az.crossVectors(ax, ay);
    const g = this.hinge;
    this.local.set(ax.x * sx, ay.x, az.x, g.x, ax.y * sx, ay.y, az.y, g.y, ax.z * sx, ay.z, az.z, g.z, 0, 0, 0, 1);
    target.matrix.multiplyMatrices(worldFromCamera, this.local);
    target.matrixWorldNeedsUpdate = true;
  }

  /**
   * `to`: where in the hand camera's space, REACH ahead of the eye, the point w of the world is seen. (The two cameras stand in one
   * place, and only their fields of view differ.) False when it is not ahead of the eye.
   */
  private seenAt(worldFromCamera: Matrix4, w: Vector3, viewTan: number): boolean {
    const v = this.to.copy(w).applyMatrix4(this.tmp.copy(worldFromCamera).invert());
    if (v.z > -0.3) return false;
    const k = (REACH / -v.z) * (Math.tan((this.camera.fov * Math.PI) / 360) / viewTan);
    v.set(v.x * k, v.y * k, -REACH);
    // (never farther across the view than an arm would go)
    v.x = Math.max(-0.16, Math.min(0.2, v.x));
    v.y = Math.max(-0.2, Math.min(0.12, v.y));
    return true;
  }

  /**
   * The tweezers held out from the lower right, the tips just below and right of the reticle, the V open
   * toward the eye. A pluck: out until the tips lie on the sprinkle as the eye sees it, a pinch, up with it as it comes off the
   * glaze, and back empty as it goes on to the pouch. With reduced motion only the pinch.
   */
  private poseTweezers(worldFromCamera: Matrix4, motion: HandMotion, hx: number, hy: number, live: number): void {
    const j = this.jab;
    const grab = HOLD_TILL * PLUCK_GRAB;
    const pinch = j >= 1 ? 0 : j < grab ? (j / grab) * (j / grab) : j < HOLD_TILL + 0.05 ? 1 : Math.max(0, 1 - (j - HOLD_TILL - 0.05) / 0.3);
    // Camera space: x right, y up, -z ahead. The joined end at the lower right; the tips under the reticle.
    this.hinge.set(0.112 + hx, -0.088 + hy, -0.315);
    this.tips.set(0.036 + hx * 0.4, -0.052 + hy, -0.44);
    if (j < 1 && live > 0) {
      if (this.toPiece) {
        // up with the piece, as far as it has come (fx.ts lifts it by the same measure)
        const at = this.reachTo.copy(this.piece).addScaledVector(this.pieceUp, PLUCK_RISE * pluckRise(j, HOLD_TILL));
        if (this.seenAt(worldFromCamera, at, motion.viewTan)) {
          const s = j < grab ? j / grab : 1;
          const b = j < HOLD_TILL ? 0 : Math.min(1, (j - HOLD_TILL) / (0.94 - HOLD_TILL));
          const r = s * (2 - s) * (1 - b * b * (3 - 2 * b));
          const d = this.to.sub(this.tips).multiplyScalar(r);
          this.tips.add(d);
          this.hinge.addScaledVector(d, 0.82);
        }
      } else {
        // a press at what is before it: a short jab
        const punch = outBack(j, 0.3);
        this.hinge.set(this.hinge.x - punch * 0.004, this.hinge.y - punch * 0.003, this.hinge.z - punch * 0.018);
        this.tips.set(this.tips.x - punch * 0.004, this.tips.y - punch * 0.006, this.tips.z - punch * 0.024);
      }
    }
    // The blades open along a direction between "up" and "toward the eye", so both the V and a face show.
    this.frame(this.tool, worldFromCamera, 0, Math.cos(0.7), Math.sin(0.7), ARM);
    const half = ARM_OPEN + (ARM_SHUT - ARM_OPEN) * pinch;
    const angle = Math.atan(half / ARM);
    this.bladeA.rotation.z = angle;
    this.bladeB.rotation.z = -angle;
  }

  /**
   * The pastry brush held lower and steeper than the tweezers, its broad yellow head toward the eye. While it works it is held out
   * over its ring; a stroke: down into it, a sweep across, the head turning with it. With reduced motion only
   * the dab down.
   */
  private poseBrush(worldFromCamera: Matrix4, motion: HandMotion, hx: number, hy: number, live: number, dt: number): void {
    const d = this.dab;
    const dab = outBack(d, 0.35);
    const sweep = d >= 1 ? 0 : Math.sin(d * Math.PI * 2 - 0.6) * live;
    this.hinge.set(0.15 + hx, -0.17 + hy, -0.3);
    this.tips.set(0.055 + hx * 0.4, -0.075 + hy, -0.42);
    this.sinceStroke += dt;
    const out = live > 0 && motion.aimed && this.sinceStroke < this.linger ? 1 : 0;
    this.over += (out - this.over) * (1 - Math.exp(-dt * (out > 0 ? 32 : 40)));
    if (this.over > 0.002 && motion.aimed && this.seenAt(worldFromCamera, motion.aim, motion.viewTan)) {
      // (the bristles' ends spread a little below where the handle points; they land about the middle of the ring)
      const to = this.to.sub(this.tips).multiplyScalar(this.over);
      this.tips.add(to);
      this.hinge.addScaledVector(to, 0.8);
    }
    this.tips.x += sweep * 0.022;
    this.tips.y += (1 - dab) * 0.016 * this.over - dab * 0.02 * (1 - this.over);
    this.tips.z -= dab * 0.012;
    // the head's face toward the eye, turning a little with the sweep
    const turn = 0.7 + sweep * 0.3;
    this.frame(this.brush, worldFromCamera, Math.sin(sweep * 0.35), Math.cos(turn), Math.sin(turn));
  }

  /**
   * The vac held low and to the right, its nozzle pointing ahead and down at the
   * cone, the mouth low in the middle of the view. As it starts to pull it kicks
   * back a little; while it pulls it leans in and hums (a fine shake). With
   * reduced motion only its lamp.
   */
  private poseVac(worldFromCamera: Matrix4, hx: number, hy: number, live: number): void {
    const h = this.hum;
    const t = this.clock;
    const buzz = h * live * 0.0012;
    const kick = this.kick * this.kick * live;
    const lean = h * live;
    this.hinge.set(0.17 + hx + Math.sin(t * 91) * buzz, -0.17 + hy + Math.sin(t * 77 + 1) * buzz + kick * 0.006, -0.3 + kick * 0.018);
    this.tips.set(0.03 + hx * 0.5, -0.16 + hy - lean * 0.008 + kick * 0.01, -0.62 - lean * 0.012 + kick * 0.018);
    this.frame(this.vac, worldFromCamera, 0, 1, 0);
    this.mouth.copy(this.hinge).addScaledVector(this.ax, VAC_LEN);
    this.lampOn.visible = h > 0.5;
    this.lampOff.visible = h <= 0.5;
  }

  /**
   * The remote held out low and to the right, pointing ahead and up, its antenna
   * standing up toward the middle of the view. A click pushes it forward and tips
   * it up, quickly, and eases it back (with reduced motion only the window and the
   * antenna's ball light).
   */
  private poseRemote(worldFromCamera: Matrix4, hx: number, hy: number, live: number): void {
    const push = outBack(this.clickT, 0.25) * live;
    // the click: the whole remote thrust forward, its nose tipped up
    this.hinge.set(0.15 + hx, -0.19 + hy + push * 0.008, -0.3 - push * 0.03);
    this.tips.set(0.115 + hx * 0.5, -0.1 + hy + push * 0.03, -0.43 - push * 0.04);
    // the buttons turned up toward the eye, so the face and the antenna show
    this.frame(this.remote, worldFromCamera, 0, Math.cos(0.55), Math.sin(0.55));
    const lit = this.clickT < 0.6;
    this.irOn.visible = lit;
    this.irOff.visible = !lit;
  }

  /**
   * The fork held out from the bottom right corner, its tines up and in toward the
   * reticle and its face turned to the eye, so all four tines show above the gauge.
   * It trembles, faster and harder the warmer it is, and dips on each tick; with the
   * needle its tips swing toward what it feels.
   */
  private poseFork(worldFromCamera: Matrix4, heat: number, hx: number, hy: number, live: number): void {
    const h = Math.min(1, Math.max(0, heat));
    const t = this.clock;
    const amp = live * (0.0005 + 0.003 * h * h);
    const f = 9 + 22 * h;
    const shake = Math.sin(t * f * 2 * Math.PI) * amp;
    const shake2 = Math.sin(t * f * 1.7 * 2 * Math.PI + 1.3) * amp;
    const dip = this.twitch * this.twitch * 0.007;
    const lean = Math.max(-0.7, Math.min(0.7, this.lean));
    // On the 52 degree hand camera the tines land right of and below the reticle, clear of the
    // gauge's box under it even at the full lean, and the handle runs out past the bottom right corner.
    this.hinge.set(0.17 + hx, -0.135 + hy, -0.27);
    this.tips.set(0.07 + hx * 0.5 + Math.sin(lean) * 0.05 + shake, -0.03 + hy - dip + shake2, -0.44 + (1 - Math.cos(lean)) * 0.03);
    // the tines spread across the handle as it shows on screen: right and up
    this.frame(this.fork, worldFromCamera, Math.SQRT1_2, Math.SQRT1_2, 0);
  }

  /**
   * The blade on the glaze in the feet's frame; the pole from its bracket up to the D-grip low in the view.
   * While it is pushed the grip shoves forward; while the blade is loaded it stays leaned in and judders.
   * With reduced motion only the lean, which says the blade is loaded.
   */
  private poseScraper(worldFromCamera: Matrix4, motion: HandMotion, bobX: number, bobY: number, live: number): void {
    const shake = this.load * live * Math.sin(this.clock * 190) * 0.004;
    const f = motion.feet.elements;
    // blade: x along the heading, scaled to its width across
    const ahead = motion.bladeAhead + shake;
    const w = motion.bladeWidth;
    this.blade.matrix.set(f[0], f[4] * w, f[8], f[12] + f[0] * ahead, f[1], f[5] * w, f[9], f[13] + f[1] * ahead, f[2], f[6] * w, f[10], f[14] + f[2] * ahead, 0, 0, 0, 1);
    this.blade.matrixWorld.copy(this.blade.matrix);
    // bracket on top of the blade, a little behind its face
    this.bladeAt.set(f[12] + f[0] * (ahead - 0.01) + f[8] * 0.13, f[13] + f[1] * (ahead - 0.01) + f[9] * 0.13, f[14] + f[2] * (ahead - 0.01) + f[10] * 0.13);
    // held at chest height: low in the view when looking ahead, so the pole runs down out of the picture;
    // pushed, the grip goes forward and down; loaded, it stays leaned in
    const shove = this.shove * live;
    const lean = Math.max(this.load, shove);
    this.grip.set(0.15 + bobX, -0.125 + bobY - lean * 0.012, -0.4 - lean * 0.035).applyMatrix4(worldFromCamera);
    const ax = this.ax.subVectors(this.grip, this.bladeAt);
    const len = ax.length();
    ax.multiplyScalar(1 / Math.max(1e-6, len));
    const ay = this.ay.set(f[4], f[5], f[6]);
    ay.addScaledVector(ax, -ay.dot(ax)).normalize();
    const az = this.az.crossVectors(ax, ay);
    const b = this.bladeAt;
    this.pole.matrix.set(ax.x * len, ay.x, az.x, b.x, ax.y * len, ay.y, az.y, b.y, ax.z * len, ay.z, az.z, b.z, 0, 0, 0, 1);
    this.pole.matrixWorld.copy(this.pole.matrix);
    const g = this.grip;
    this.dgrip.matrix.set(ax.x, ay.x, az.x, g.x, ax.y, ay.y, az.y, g.y, ax.z, ay.z, az.z, g.z, 0, 0, 0, 1);
    this.dgrip.matrixWorld.copy(this.dgrip.matrix);
  }
}
