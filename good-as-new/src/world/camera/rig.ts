/**
 * Where the eye is. It belongs to a person who stands somewhere, and for a while it may be somewhere
 * else, leaning in at a dock. Every way between two places begins with the movement there already
 * is, so it can be broken off at any moment without a jerk.
 */
import { Vector3 } from 'three';
import type { CubicBezierCurve3, PerspectiveCamera } from 'three';
import { atLeastAcross, verticalFov } from '../../input/settings.ts';
import type { ControlSettings } from '../../input/settings.ts';
import { forward } from '../../input/pointer.ts';
import type { View } from '../../input/pointer.ts';
import { aimAt, DOCK_FOV, DOCK_LIMITS, DOCK_SETTLE } from './docks.ts';
import type { Dock } from './docks.ts';
import { clamp, nearAngle, Reach, Spring } from './motion.ts';
import type { Space } from './space.ts';
import type { Walker } from './walker.ts';

const RAD = Math.PI / 180;
/** Seconds to lean in, for a way of about a metre and a half. */
const LEAN = 0.45;
const LONGEST = 0.95;
/** Looking further up or down than this, left and right lose their meaning. */
const STEEP = 84 * RAD;
/** Metres and radians the picture may move at the highest setting. */
const SHAKE = 0.03;
const NOD = 0.9 * RAD;
const DIP_TIME = 0.5;
/** A push of this speed dips by 1 at the deepest: e times the pace of the spring. */
const DIP = Math.E * (4.75 / DIP_TIME);

interface Pose {
  eye: Vector3;
  yaw: number;
  pitch: number;
  fov: number;
}

interface Glide {
  readonly curve: CubicBezierCurve3;
  /** From 0 to 1, as `placeOn` understands it. */
  readonly along: Reach;
  /** Whether it began at rest, which makes it a plain way with an even pace. */
  readonly even: boolean;
  readonly yaw: Reach;
  readonly pitch: Reach;
  readonly fov: Reach;
  /** What it was aimed at. If that moves meanwhile, everything moves along. */
  readonly goal: Pose;
  readonly time: number;
  now: number;
  settle: number;
}

/** Nothing in the middle of the picture, more and more towards its edge. */
function towardsEdge(share: number): number {
  const beyond = Math.max(0, Math.min(1, Math.abs(share)) - 0.3) / 0.7;
  return Math.sign(share) * beyond * beyond * (3 - 2 * beyond);
}

export class Rig implements View {
  readonly walker: Walker;
  space: Space;
  settings: ControlSettings;
  aspect = 16 / 9;
  /** The way the person looks who stands there. */
  readonly look = { yaw: 0, pitch: 0 };
  /** Other things may shake the camera with this, in metres. It never goes further than the player allows. */
  readonly shake = new Vector3();
  /** Something small may make the picture narrower for as long as one looks at it. 1 is as it was, a half shows it twice as large. */
  lens = 1;
  /** Somebody stretches their neck to see past something: metres `by` which the eye has gone, and what it keeps where it was in the picture. */
  readonly crane = { by: new Vector3(), to: new Vector3() };

  /** What the camera shows. */
  readonly eye = new Vector3();
  yaw = 0;
  pitch = 0;
  fov = 50;

  #dock: Dock | null = null;
  #glide: Glide | null = null;
  #base: Pose;
  #lastYaw: number;
  readonly #followYaw = new Spring(0, 0.55);
  readonly #followPitch = new Spring(0, 0.55);
  readonly #dip = new Spring(0, DIP_TIME);

  constructor(walker: Walker, space: Space, settings: ControlSettings, yaw = 0, pitch = 0) {
    this.walker = walker;
    this.space = space;
    this.settings = settings;
    Object.assign(this.look, { yaw, pitch });
    this.#lastYaw = yaw;
    this.#base = this.#goal();
    this.#show();
  }

  /** Where one is leaning in or on the way to, or null. */
  get dock(): Dock | null {
    return this.#dock;
  }

  /** 0 to 1 while the eye is on its way, otherwise null. */
  get way(): number | null {
    return this.#glide === null ? null : this.#glide.now / this.#glide.time;
  }

  /** Turns the head. Leaning in, the head stays where it is. */
  turn(yaw: number, pitch: number): void {
    if (this.#dock !== null) return;
    const { look } = this;
    const before = look.pitch;
    look.yaw += yaw;
    look.pitch = clamp(before + pitch, -STEEP, STEEP);
    // Seen at once: whoever clicks in the same frame means what is in the middle now.
    this.#base.yaw += yaw;
    this.#base.pitch += look.pitch - before;
    this.yaw += yaw;
    this.pitch += look.pitch - before;
  }

  /** Leans in, or goes on to another dock. False when there is no way there. */
  lean(dock: Dock): boolean {
    if (dock.id === this.#dock?.id) return true;
    const before = this.#dock;
    this.#dock = dock;
    if (this.#go(dock.settle ?? DOCK_SETTLE)) return true;
    this.#dock = before;
    return false;
  }

  /** Back to where the person stands. */
  leave(): void {
    if (this.#dock === null) return;
    this.#dock = null;
    // Without a way back a cut is better than being stuck.
    if (!this.#go(0)) this.#cut();
  }

  #goal(): Pose {
    const { settings, aspect, look } = this;
    if (this.#dock !== null) {
      const { at, to, fov = DOCK_FOV } = this.#dock;
      return { eye: new Vector3(...at), ...aimAt(at, to), fov: atLeastAcross(fov, aspect) };
    }
    return { eye: this.walker.eye(look.yaw), yaw: look.yaw, pitch: look.pitch, fov: verticalFov(settings.fov, aspect) };
  }

  #cut(): void {
    this.#glide = null;
    this.#base = this.#goal();
    // The view has jumped anyway, so nothing should still be swinging.
    for (const spring of [this.#followYaw, this.#followPitch, this.#dip]) spring.set(0);
  }

  #go(settle: number): boolean {
    const goal = this.#goal();
    const from = this.#base;
    if (this.settings.cuts) {
      this.#cut();
      return true;
    }
    const old = this.#glide;
    const velocity = new Vector3();
    if (old !== null) {
      velocity.copy(velocityOf(old));
    } else if (this.#dock !== null) {
      velocity.set(this.walker.body.vx, 0, this.walker.body.vz);
      if (from.eye.distanceTo(this.walker.eye(this.look.yaw)) > 1e-3) velocity.set(0, 0, 0);
    }

    goal.yaw = nearAngle(goal.yaw, from.yaw);
    // Far ways and big turns take longer, but less than in proportion, as with a head on a neck.
    const angle = forward(from.yaw, from.pitch).angleTo(forward(goal.yaw, goal.pitch));
    // Turning round in full flight takes longer too, or it would feel like hitting a wall.
    const timeFor = (length: number) =>
      Math.min(LONGEST, LEAN * Math.max(1, (length / 1.3) ** 0.6, angle ** 0.8) + 0.05 * velocity.length());
    const guess = timeFor(from.eye.distanceTo(goal.eye));
    const curve = this.space.route(from.eye, goal.eye, velocity.clone().multiplyScalar(guess));
    if (curve === null) return false;
    const time = timeFor(curve.getLength());
    const even = velocity.lengthSq() < 1e-6;
    const lead = curve.v0.distanceTo(curve.v1) * 3;
    const turned = (reach: Reach | undefined): [number, number] =>
      (reach === undefined || old === null ? [0, 0] : [reach.velocity(old.now), reach.acceleration(old.now)]);
    this.#glide = {
      curve, even, time, goal, settle, now: 0,
      along: new Reach(0, 1, time, even ? 0 : velocity.length() / lead),
      yaw: new Reach(from.yaw, goal.yaw, time, ...turned(old?.yaw)),
      pitch: new Reach(from.pitch, goal.pitch, time, ...turned(old?.pitch)),
      fov: new Reach(from.fov, goal.fov, time, ...turned(old?.fov)),
    };
    return true;
  }

  /**
   * One frame. `ahead` and `right` walk, `cursor` is where the hand is (−1 to 1 both ways), and
   * `steady` keeps the view from following it while the hand works.
   */
  step(dt: number, { ahead = 0, right = 0, cursor = { x: 0, y: 0 }, steady = false } = {}): void {
    const { walker, look, settings } = this;
    const standing = this.#dock !== null;
    walker.step(dt, standing ? 0 : ahead, standing ? 0 : right, this.#lastYaw, look.yaw, settings.headBob);
    this.#lastYaw = look.yaw;

    const goal = this.#goal();
    const glide = this.#glide;
    let landing: number | null = null;
    if (glide === null) this.#base = goal;
    else {
      const before = glide.now;
      glide.now += dt;
      // The body settles just before the eye arrives.
      const soft = glide.time * 0.8;
      if (glide.settle > 0 && before < soft && glide.now >= soft) landing = glide.now - soft;
      this.#base = {
        eye: placeOf(glide).add(goal.eye).sub(glide.goal.eye),
        yaw: glide.yaw.at(glide.now) + nearAngle(goal.yaw - glide.goal.yaw, 0),
        pitch: glide.pitch.at(glide.now) + goal.pitch - glide.goal.pitch,
        fov: glide.fov.at(glide.now) + goal.fov - glide.goal.fov,
      };
      if (glide.now >= glide.time) this.#glide = null;
    }
    if (landing === null) this.#dip.step(dt, 0);
    else {
      this.#dip.step(dt - landing, 0);
      this.#dip.velocity -= glide!.settle * DIP;
      this.#dip.step(landing, 0);
    }

    if (steady) {
      this.#followYaw.brake(dt);
      this.#followPitch.brake(dt);
    } else {
      const { yaw, pitch } = this.#dock?.limits ?? DOCK_LIMITS;
      const share = standing ? settings.follow * RAD : 0;
      this.#followYaw.step(dt, -towardsEdge(cursor.x) * yaw * share);
      this.#followPitch.step(dt, towardsEdge(cursor.y) * pitch * share);
    }
    this.#show();
  }

  /** A sudden small movement of the body, 0 to 1. */
  jolt(strength: number): void {
    this.#dip.velocity -= clamp(strength, 0, 1) * DIP;
  }

  #show(): void {
    const { settings } = this;
    const most = SHAKE * settings.shake;
    const dip = clamp(this.#dip.value, -1, 1);
    const moved = this.shake.clone().add(new Vector3(0, dip * most, 0)).clampLength(0, most);
    const { by, to } = this.crane;
    this.eye.copy(this.#base.eye).add(moved).add(by);
    let [yaw, pitch] = [this.#base.yaw + this.#followYaw.value, this.#base.pitch + this.#followPitch.value];
    if (by.lengthSq() > 0) {
      const [here, there] = [this.#base.eye, this.#base.eye.clone().add(by)].map((from) => aimAt([from.x, from.y, from.z], [to.x, to.y, to.z])) as [ReturnType<typeof aimAt>, ReturnType<typeof aimAt>];
      yaw += nearAngle(there.yaw - here.yaw, 0);
      pitch += there.pitch - here.pitch;
    }
    this.yaw = yaw;
    this.pitch = clamp(pitch + dip * NOD * settings.shake, -Math.PI / 2, Math.PI / 2);
    this.fov = this.lens === 1 ? this.#base.fov : (2 * Math.atan(Math.tan((this.#base.fov * RAD) / 2) * this.lens)) / RAD;
  }

  apply(camera: PerspectiveCamera): void {
    camera.position.copy(this.eye);
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    camera.aspect = this.aspect;
    camera.fov = this.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}

/**
 * An even glide goes by the length of the curve. One that takes over a movement goes by the
 * parameter instead, which slows down by itself where the curve turns back sharply.
 */
function placeOf({ curve, along, now, even }: Glide): Vector3 {
  const share = clamp(along.at(now), 0, 1);
  return even ? curve.getPointAt(share) : curve.getPoint(share);
}

/** Where a glide is heading right now, in metres per second. */
function velocityOf({ curve, along, now, even }: Glide): Vector3 {
  const t = clamp(along.at(now), 0, 1);
  if (even) return curve.getTangentAt(t).multiplyScalar(along.velocity(now) * curve.getLength());
  const { v0, v1, v2, v3 } = curve;
  const s = 1 - t;
  return v1.clone().sub(v0).multiplyScalar(3 * s * s)
    .addScaledVector(v2.clone().sub(v1), 6 * s * t).addScaledVector(v3.clone().sub(v2), 3 * t * t)
    .multiplyScalar(along.velocity(now));
}
