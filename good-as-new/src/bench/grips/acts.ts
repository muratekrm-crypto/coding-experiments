/** Four little scenes of fingers: getting a spanner, giving it back, a burn, and a rag that cleans a hand. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { AHEAD, EYE, RIGHT } from '../../hands/bay.ts';
import { clamp, soft } from '../../hands/ease.ts';
import { Errand } from '../../hands/errand.ts';
import type { Goal } from '../../hands/errand.ts';
import { GRIPS } from '../../hands/grips.ts';
import { FINGERS } from '../../hands/pose.ts';
import type { Side } from '../../hands/pose.ts';
import { PLACES } from '../../hands/skin.ts';
import { LOOK, outwards, seen, shoulderOf, turnedTo } from './try.ts';
import type { Try } from './try.ts';

export const ACTS = ['reach', 'letgo', 'burnt', 'wiped'] as const;
export type ActName = (typeof ACTS)[number];

const NOSE = new Vector3(...EYE.at);
const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
/** Seconds between scenes going on. */
const THEN = 0.5;
const WIPE = 2.6;

/** Where the rack stands: level, across the front of the car. */
function rack(): Matrix4 {
  const at = NOSE.clone().addScaledVector(AHEAD, 0.60).addScaledVector(RIGHT, -0.03);
  const ahead = AHEAD.clone().setY(0).normalize();
  const turned = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(RIGHT, UP, ahead.negate()));
  return new Matrix4().compose(at, turned.multiply(new Quaternion().setFromAxisAngle(UP, 0.35)), ONE);
}

/** Where a wrist rests: below its own corner, the whole hand out of the picture. Half a finger at the edge is worse than none. */
function home(side: Side): Matrix4 {
  const at = NOSE.clone().add(seen([0.27, -0.36, 0.44], side));
  return new Matrix4().compose(at, turnedTo(seen([-0.45, 0.20, 0.87], side), seen([0.35, 0.90, -0.25], side)), ONE);
}

export class Acts {
  readonly #try: Try;
  #now: ActName | null = null;
  #time = 0;
  #errands: readonly Errand[] = [];
  readonly #rack = rack();
  /** Lying in the rack as a hand takes it: the palm comes from above. */
  readonly #lies = new Matrix4();
  /** Where it is now. */
  readonly #thing = new Matrix4();
  #took = Infinity;
  /** Seconds of wiping. It begins when the rag is there. */
  #wiped = 0;

  constructor(on: Try) {
    this.#try = on;
    // `grip:` has +y out of the palm, so downwards, and the thumb's side to the left, where the ring is.
    this.#lies.copy(this.#rack).multiply(new Matrix4().makeRotationZ(Math.PI)).setPosition(new Vector3(0, 0.022, 0).applyMatrix4(this.#rack));
  }

  get stages(): readonly string[] {
    return this.#errands.map(({ stage }) => stage);
  }

  #goal(thing: string, more: Partial<Goal> = {}): Goal {
    const hand = this.#try.hands[0];
    return { at: this.#thing, grip: GRIPS.spanner, round: this.#try.round(hand, thing, GRIPS.spanner), clear: UP, ...more };
  }

  begin(name: ActName): void {
    this.#now = name;
    this.#time = 0;
    this.#took = Infinity;
    this.#wiped = 0;
    this.#thing.copy(this.#lies);
    const [right, left] = this.#try.hands;
    this.#errands = (name === 'wiped' ? [right, left] : [right]).map((hand) => {
      hand.mesh.visible = true;
      hand.closed = 0.5;
      hand.hold(GRIPS.rest);
      return new Errand(hand, shoulderOf(hand.side), outwards(hand.side), home(hand.side));
    });
    const [first, second] = this.#errands;
    if (name === 'wiped') {
      // The left palm lies open in front of one, the right one has the rag.
      const palm = NOSE.clone().add(seen([-0.07, -0.13, 0.52]));
      const open = new Matrix4().compose(palm, turnedTo(seen([0.62, 0.12, 0.77]), seen([-0.35, -0.90, 0.30])), ONE);
      left.closed = 0.35;
      second!.send({ at: open.multiply(left.seat(GRIPS.warmth)), grip: GRIPS.warmth, round: null });
      // There has to be something to wipe off.
      for (const place of PLACES) [left.wear.oil[place], left.wear.soot[place]] = [0.95, 0.8];
      right.hold(GRIPS.rag, this.#try.round(right, 'rag', GRIPS.rag));
      right.closed = 1;
      right.settle();
      return;
    }
    this.#try.put('rack', this.#rack);
    const thing = name === 'burnt' ? 'hose' : 'spanner';
    this.#try.put(thing, this.#thing);
    if (name === 'letgo') {
      first!.send(this.#goal(thing));
      // Skip to where it has it.
      for (let t = 0; t < 1.6; t += 1 / 60) first!.step(1 / 60, LOOK);
    }
  }

  readonly #place = new Vector3();
  readonly #carried = new Matrix4();

  /** False when nothing is being played. */
  step(dt: number): boolean {
    const name = this.#now;
    if (name === null) return false;
    const before = this.#time;
    this.#time += dt;
    const passes = (t: number) => before < t && this.#time >= t;
    const [first, second] = this.#errands;
    if (name === 'reach' && passes(THEN * 0.3)) first!.send(this.#goal('spanner'));
    if (name === 'letgo' && passes(THEN * 0.3)) first!.send(null);
    if (name === 'burnt' && passes(THEN * 0.3)) first!.send(this.#goal('hose', { grip: GRIPS.hose, round: this.#try.round(first!.hand, 'hose', GRIPS.hose), hot: 1 }));
    if (name === 'reach' && first!.holds) {
      // Up with it, to show that it is held.
      this.#took = Math.min(this.#took, this.#time);
      const lifted = soft((this.#time - this.#took - 0.12) / 0.8) * 0.06;
      this.#thing.copy(this.#lies).setPosition(this.#place.setFromMatrixPosition(this.#lies).addScaledVector(UP, lifted).addScaledVector(RIGHT, lifted * 0.6));
      this.#try.put('spanner', this.#thing);
    }
    if (name === 'wiped') {
      if (first!.holds) this.#wiped += dt;
      this.#wipe(first!, second!);
    }
    for (const errand of this.#errands) errand.step(dt, LOOK);
    if (name === 'wiped') this.#try.put('rag', first!.hand.seat().premultiply(first!.hand.palm));
    return true;
  }

  /** The rag goes over the palm and out along one finger after the other. */
  #wipe(right: Errand, left: Errand): void {
    const t = this.#wiped / WIPE;
    const across = [-0.032, -0.012, 0.010, 0.030];
    const stroke = clamp(t, 0, 0.999) * across.length;
    const lane = Math.floor(stroke);
    const along = 0.5 - 0.5 * Math.cos((stroke - lane) * Math.PI * 2);
    const at = new Vector3(across[lane]!, -0.034, -0.055 - 0.11 * along);
    const face = left.hand.palm;
    if (left.stage !== 'on the way') {
      const p = at.applyMatrix4(face);
      const q = new Quaternion().setFromRotationMatrix(face);
      const down = new Vector3(0, 1, 0).applyQuaternion(q);
      // It wipes across: its own fingers point the way its own arm does.
      const heel = seen([0.62, -0.15, -0.77]);
      heel.addScaledVector(down, -heel.dot(down)).normalize();
      const frame = new Matrix4().makeBasis(new Vector3().crossVectors(down, heel), down, heel).setPosition(p);
      // Then off it goes, and lets one see.
      frame.setPosition(p.addScaledVector(seen([0.42, -0.34, -0.06]), soft((t - 1.05) / 0.3)));
      this.#carried.copy(frame);
      if (right.stage === 'idle') right.send({ at: this.#carried, grip: GRIPS.rag, round: this.#try.round(right.hand, 'rag', GRIPS.rag) });
    }
    const { wear } = left.hand;
    const done = clamp(t * 1.15, 0, 1);
    PLACES.forEach((place) => {
      const i = FINGERS.indexOf(place as (typeof FINGERS)[number]);
      const share = i < 0 ? done : clamp(done * across.length - Math.max(0, i - 1), 0, 1);
      wear.oil[place] = Math.min(wear.oil[place], 1 - 0.92 * share);
      wear.soot[place] = Math.min(wear.soot[place], 1 - 0.85 * share);
    });
  }
}
