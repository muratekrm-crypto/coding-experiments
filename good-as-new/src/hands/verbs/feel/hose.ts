/** A fist round a hose: soft and it sinks in, hard with hot water and it doesn't, old and it is wood that crackles. */
import { Matrix4, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { PullReport } from '../../../input/gestures/types.ts';
import type { SlotId } from '../../../sim/index.ts';
import { Tube } from '../../../world/car/tube.ts';
import { clamp, soft } from '../../ease.ts';
import type { Goal } from '../../job.ts';
import type { Side } from '../../limb.ts';
import { AHEAD, RIGHT } from '../../stand.ts';
import type { Work } from '../../work.ts';
import { HOT, Hurt, bears } from '../hurt.ts';
import { Arm } from './arm.ts';
import type { Ask } from './ask.ts';
import { Held } from './held.ts';
import { roundHose, sunk } from './poses.ts';
import { strains } from './strains.ts';

/** From here on rubber is wood. */
const WOOD = [0.45, 0.85] as const;
/** So many times as hard against a fist is a hose under full pressure as one with none: rubber alone gives, a little water behind it doesn't. */
const STANDS = 6;
/** Seconds for a squeeze, and how long it stays at least. */
const SQUEEZES = 0.26;
const STAYS = 0.5;
/** Metres above it where an open hand waits. */
const WAITS = 0.035;
const UP = new Vector3(0, 1, 0);

/** Where a hose or a pipe runs, in the world. Found once, from nothing but its mesh. */
export class Line {
  readonly #tube: Tube;
  readonly #place: Matrix4;

  constructor(geometry: BufferGeometry, place: Matrix4) {
    this.#tube = Tube.of(geometry, new Vector3());
    this.#place = place.clone();
  }

  get radius(): number {
    return this.#tube.radius;
  }

  /** The point of its middle that is nearest to `near`, away from both ends, and the way it runs there. */
  at(near: Vector3): { at: Vector3; way: Vector3; t: number } {
    const own = near.clone().applyMatrix4(this.#place.clone().invert());
    const t = clamp(this.#tube.nearest(own).t, 0.2, 0.8);
    return { t, at: this.#tube.at(t, new Vector3()).applyMatrix4(this.#place), way: this.#tube.way(t, new Vector3()).transformDirection(this.#place) };
  }
}

/** The back of a hand that lies round something which runs `way`, on the player's side of it and from above. */
export function over(way: Vector3): Vector3 {
  const back = UP.clone().addScaledVector(AHEAD, -0.35);
  return back.addScaledVector(way, -back.dot(way)).normalize();
}

/** Thumb and first finger of a right hand lie to the left of the little one, whichever way the hose runs. */
const across = (way: Vector3): Vector3 => (way.dot(RIGHT) < 0 ? way.clone().negate() : way.clone());

export class OnHose extends Held {
  readonly side: Side;
  readonly #ask: Ask;
  readonly #slot: SlotId;
  readonly #at: Vector3;
  readonly #arm: Arm;
  readonly #fore: Vector3;
  readonly #shape: ReturnType<typeof roundHose>;
  #hose: ReturnType<Ask['hose']> | null = null;
  #sunk = 0;
  #more = 0;
  #crackled = 0;
  #done = false;

  constructor(work: Work, ask: Ask, slot: SlotId, line: Line, near: Vector3) {
    super(work);
    [this.#ask, this.#slot] = [ask, slot];
    const { at, way } = line.at(near);
    this.#at = at;
    this.#shape = roundHose(line.radius);
    this.#arm = Arm.either(work, at, this.#shape.hollow, over(way), way);
    this.side = this.#arm.side;
    // The fist lies across it, on whichever side the arm comes from.
    const level = across(way);
    const fore = level.clone().cross(this.#arm.back);
    this.#fore = fore.dot(this.#arm.fore) < 0 ? fore.negate() : fore;
  }

  override pulled({ offset }: PullReport): void {
    this.#more = clamp(offset.length() / 120, 0, 1);
  }

  #put(into: Goal, away: number, closed: number, much: number, where: string): void {
    const at = this.#at.clone().addScaledVector(this.#arm.back, away);
    this.#arm.put(into, at, { hold: sunk(this.#shape.hold, much), closed, where }, this.#arm.back, this.#fore);
  }

  waits(into: Goal): void {
    this.#put(into, WAITS, 0, 0, `hose ${this.#slot}`);
  }

  protected near(into: Goal, back: boolean): void {
    this.#put(into, back ? WAITS : 0, back ? 0 : 0.35, 0, back ? 'leaves hose' : 'hold hose');
  }

  protected feel(dt: number, into: Goal): boolean {
    const { work } = this;
    const { hand } = work.limbs[this.side];
    const at = this.#at.toArray();
    if (this.#hose === null) {
      this.#hose = this.#ask.hose(this.#slot);
      work.foley.knock('rubber', 0.16, at);
    }
    const { degrees, hard, perished } = this.#hose;
    if (this.on > bears(degrees) + 0.05) {
      // The finger tips have decided that by themselves.
      this.#tell();
      if (degrees >= HOT.burns) work.start(new Hurt(work, this.side, 'burnt', this.#arm.back, 'middle'));
      else this.draw();
      return true;
    }
    hand.wary = clamp((degrees - HOT.warm) / (HOT.burns - HOT.warm), 0, 1);
    // In rises, as one presses: a first squeeze, and more of it with the mouse.
    const t = this.on / SQUEEZES;
    const force = (t < 1 ? soft(t) : 0.86 + 0.14 * Math.cos((t - 1) * 2.4)) * (0.8 + 0.2 * this.#more);
    const wood = soft((perished - WOOD[0]) / (WOOD[1] - WOOD[0]));
    const gives = (1 / (1 + STANDS * clamp(hard, 0, 1))) * (1 - 0.9 * wood);
    const before = this.#sunk;
    this.#sunk = force * gives;
    const speed = Math.abs(this.#sunk - before) / Math.max(dt, 1e-6);
    if (speed > 0.25) work.foley.hose(clamp(speed * 0.12, 0, 0.6), clamp(0.2 + 0.8 * wood, 0, 1), at);
    // Old rubber breaks inside, a little with every squeeze.
    const cracks = Math.floor(force * 5 * wood);
    if (cracks > this.#crackled) {
      this.#crackled = cracks;
      work.foley.knock('plastic', 0.12 + 0.1 * wood, at);
      work.crumbs(this.#at.clone().addScaledVector(UP, -0.02), 2, 0.7);
    }
    const against = force * (1 - gives);
    strains(work, this.side, against);
    this.#put(into, 0, 1, this.#sunk, 'hold hose');
    const beat = work.time * Math.PI * 2;
    into.at.addScaledVector(this.#fore, 0.0009 * against * (Math.sin(beat * 9.7) + 0.5 * Math.sin(beat * 14.3)));
    if (this.on > STAYS) this.#tell();
    return this.on > STAYS;
  }

  #tell(): void {
    if (this.#done) return;
    this.#done = true;
    this.#ask.did({ kind: 'squeeze', slot: this.#slot });
    this.work.note('squeezed', this.#slot);
  }

  override leave(): void {
    this.work.limbs[this.side].hand.wary = 0;
    if (this.#hose !== null && this.#sunk > 0.2) this.work.foley.hose(0.3, 0.15, this.#at.toArray());
  }
}
