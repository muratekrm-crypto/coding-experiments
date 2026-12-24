/**
 * A hand that goes and gets something: what the fingers do on the way, and when.
 *
 * The rules are the ones a real hand keeps without knowing. It opens while it travels, wider than it
 * needs to. It is there before the fingers close. It lets go a moment before it leaves. Over something
 * hot it stops, a finger's width away, and thinks.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { armPose, reachBare } from './arm.ts';
import type { Closed } from './closing.ts';
import { Carried, clamp } from './ease.ts';
import { GRIPS } from './grips.ts';
import type { Grip } from './grips.ts';
import type { Eye, LivingHand } from './living.ts';

/** Seconds between opening the fingers and leaving. */
const LETS_GO = 0.13;
/** Seconds a way takes, and more for each metre. */
const WAY = { least: 0.32, metre: 0.75 };
/** Metres from its place where a hand begins to close: a little early would be too early. */
const THERE = 0.009;
/** Over something hot: how far off, in metres, and for how long. */
const DOUBT = { off: 0.034, time: 0.62 };

export interface Goal {
  /** Where the `grip:` of the thing is, in the world. May move. */
  readonly at: Matrix4;
  readonly grip: Grip;
  /** What `closeRound` found for the thing, or null to close on nothing. */
  readonly round: Closed | null;
  /** 0 cold, 0.5 too hot to grab without thinking, 1 burns. */
  readonly hot?: number;
  /** The way out from where the thing is; a hand comes in from there. */
  readonly clear?: Vector3;
}

type Stage = 'letting go' | 'on the way' | 'in doubt' | 'closing' | 'holding' | 'idle';

const [p, s] = [new Vector3(), new Vector3()];
const UP = new Vector3(0, 1, 0);

export class Errand {
  readonly hand: LivingHand;
  readonly carried = new Carried();
  readonly pose = armPose();
  readonly shoulder: Vector3;
  /** Which way the weight of the arm pulls the elbow. */
  readonly down: Vector3;
  stage: Stage = 'idle';
  #goal: Goal | null = null;
  #next: Goal | null = null;
  #time = 0;
  readonly #home = new Matrix4();
  readonly #wrist = new Matrix4();
  readonly #off = new Vector3();

  /** `home` is where the wrist rests when there is nothing to do. */
  constructor(hand: LivingHand, shoulder: Vector3, down: Vector3, home: Matrix4) {
    this.hand = hand;
    this.shoulder = shoulder;
    this.down = down;
    this.#home.copy(home);
    home.decompose(p, this.pose.hand, s);
    this.carried.put(p, this.pose.hand);
    this.hand.settle();
  }

  /** Sends it to a thing, or home. Whatever it holds is let go first. */
  send(goal: Goal | null): void {
    this.#next = goal;
    if (this.stage === 'holding' || this.stage === 'closing') {
      this.stage = 'letting go';
      this.#time = 0;
      this.hand.closed = 0;
      return;
    }
    this.#leave();
  }

  #leave(): void {
    const from = this.#goal?.clear;
    const goal = (this.#goal = this.#next);
    const grip = goal?.grip ?? GRIPS.rest;
    this.hand.hold(grip, goal?.round ?? null);
    this.hand.closed = goal === null ? 0.5 : 0;
    this.stage = 'on the way';
    this.#time = 0;
    this.#off.set(0, 0, 0);
    if ((goal?.hot ?? 0) > 0.3) this.#off.set(0, DOUBT.off, DOUBT.off * 0.4);
    const far = this.#place(p, new Quaternion()).distanceTo(this.carried.at);
    const settle = WAY.least + far * WAY.metre;
    const bow = clamp(far * 0.28, 0.015, 0.07);
    this.carried.send(settle, p.copy(from ?? UP).multiplyScalar(bow).clone(), s.copy(goal?.clear ?? UP).multiplyScalar(bow).clone(), settle * 0.85);
  }

  /** Where the wrist has to be now. */
  #place(at: Vector3, turned: Quaternion): Vector3 {
    if (this.#goal === null) this.#wrist.copy(this.#home);
    else this.hand.reachFor(this.#goal.at, this.#goal.grip, this.#wrist);
    this.#wrist.decompose(at, turned, s);
    return at.add(s.copy(this.#off).applyQuaternion(turned));
  }

  /** Whether the thing it was sent for is firmly in it. */
  get holds(): boolean {
    return this.stage === 'holding' && this.#goal !== null;
  }

  /** Where the `grip:` of what it holds is now. */
  carry(into: Matrix4): Matrix4 {
    return into.copy(this.hand.seat()).premultiply(this.hand.palm);
  }

  step(dt: number, eye: Eye | null = null): void {
    const { hand } = this;
    this.#time += dt;
    const hot = this.#goal?.hot ?? 0;
    if (this.stage === 'letting go' && this.#time >= LETS_GO) this.#leave();
    if (this.stage === 'on the way' && this.carried.left < THERE && this.#time > 0.05) {
      this.stage = this.#goal === null ? 'idle' : this.#off.lengthSq() > 0 ? 'in doubt' : 'closing';
      this.#time = 0;
      if (this.stage === 'closing') hand.closed = 1;
    }
    if (this.stage === 'in doubt' && this.#time > DOUBT.time * (0.6 + hot)) {
      this.#off.set(0, 0, 0);
      this.carried.send(0.3 + 0.35 * hot);
      this.stage = 'on the way';
      this.#time = 0;
    }
    if (this.stage === 'closing') {
      const touching = this.#goal!.grip.holds.filter((finger) => hand.curl(finger) > 0.93);
      if (hot > 0.75 && this.#time > 0.05) {
        // It has let go before anybody has said so.
        this.#next = null;
        hand.flinch(s.set(0, 1, 0.5).applyQuaternion(this.pose.hand), this.#goal!.grip.holds);
        this.#leave();
        hand.closed = 0;
      } else if (touching.length === this.#goal!.grip.holds.length) {
        this.stage = 'holding';
        this.#time = 0;
      }
    }
    if (this.stage === 'idle' && Math.max(...Object.values(hand.wear.hot)) > 0.85 && !hand.busy) hand.shake();
    const doubt = this.stage === 'in doubt' ? 1 : this.stage === 'on the way' && hot > 0.3 ? 0.75 : 0;
    hand.wary += (doubt - hand.wary) * Math.min(1, dt * 14);
    this.carried.step(dt, this.#place(p, this.pose.hand), this.pose.hand);
    // On the way the fingers open wider than they will need to, most of all in the middle of it.
    if (this.stage === 'on the way' && this.#goal !== null) hand.closed = -0.16 * Math.sin(Math.PI * clamp(1 - this.carried.share, 0, 1));
    hand.step(dt);
    reachBare(this.carried.at, this.carried.turned, this.shoulder, this.down, this.pose);
    hand.place(this.pose, eye);
  }
}
