/**
 * The rod: a blade on the metal, the handle at the ear. The head comes down to it and tilts, the shop goes
 * away, and what is left is this one piece of iron. Along a housing it is another noise every few centimetres,
 * and the louder one is always closer to what makes it.
 */
import { Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { AudioGraph } from '../../audio/graph.ts';
import type { Metal } from '../../audio/machine.ts';
import { Rod } from '../../audio/rod.ts';
import type { PullReport } from '../../input/gestures/types.ts';
import type { NodeId, Signals, SlotId } from '../../sim/index.ts';
import type { Stage } from '../../world/render/stage.ts';
import { clamp } from '../ease.ts';
import type { Goal, Hint } from '../job.ts';
import type { Model } from '../model.ts';
import { RIGHT, STAND } from '../stand.ts';
import type { Work } from '../work.ts';
import type { Ask } from './feel/ask.ts';
import type { Head } from './feel/head.ts';
import { Held } from './feel/held.ts';
import { placeOn } from './feel/place.ts';
import type { Kit, Piece } from './feel/kit.ts';
import type { OnTop } from './feel/on-top.ts';
import { ROD } from './feel/poses.ts';
import { Shakes } from './feel/shakes.ts';
import type { Doing, Under, Verb } from './verb.ts';
import type { Verbs } from './verbs.ts';

const UP = new Vector3(0, 1, 0);
/** From the eye to the end of the rod, in metres. A little further to the side than an ear is, or one's own fist would be all there is to see. */
const EAR = { right: 0.15, up: -0.062, ahead: 0.02 } as const;
/** Radians the head is tilted for it. */
const TILT = 0.15;
/** Degrees: with a fist at one's ear the elbow hangs right below it. Any higher and the arm would come from above, like somebody else's. */
const HANGS_DOWN = -75;
/** Metres the tip hangs over the metal before somebody presses, and how fast it goes over it, in metres a second, at the most. */
const HANGS = 0.03;
const SLIDES = 0.55;
/** Seconds of listening that a short tap gets, too. */
const TAKES = 1.1;
/** Two noises lie side by side where their distances are the same, and a few centimetres on there is only one: that is this power. */
const SHARP = 3;
/** Metres round a place where nothing is nearer than anything else. */
const CORE = 0.02;
/** How much closer than any other place that of the very part one is on counts. */
const OWN = 0.45;
/** Metres before and behind the middle of a wheel, and out from its axis, where a blade is thrown out again. */
const [DEEP, WIDE] = [0.022, 0.062];
/** What no iron passes on. */
const FAINT = 1e-4;

/** Where in the iron the blade is: not on one of the places the rules know, but somewhere between them. */
class Between implements Metal {
  readonly spec: Metal['spec'];
  readonly plan: Metal['plan'];
  #weights: readonly (readonly [NodeId, number])[] = [];

  constructor(metal: Metal) {
    this.spec = metal.spec;
    const known = metal.plan.reach;
    // Loudness is felt in steps of the same size, so that is how it goes over from one place to the next.
    const at = (from: ReadonlyMap<NodeId, number>): ReadonlyMap<NodeId, number> => ({
      get: (node: NodeId) => (this.#weights.length === 0 ? from.get(node) : Math.exp(this.#weights.reduce((sum, [one, share]) => sum + share * Math.log(Math.max(FAINT, from.get(one) ?? 0)), 0))),
    }) as ReadonlyMap<NodeId, number>;
    const all = new Map([...known].map(([node, from]) => [node, at(from)]));
    this.plan = { reach: all };
  }

  /** `at` in the space of the car, on that part. */
  move(at: Vector3, own: NodeId | null): void {
    const near = Object.entries(this.spec.nodes).filter(([node]) => this.plan.reach.has(node)).map(([node, { at: [x, y, z] }]) => {
      const far = Math.hypot(at.x - x, at.y - y, at.z - z);
      return [node, 1 / (CORE + far * (node === own ? OWN : 1)) ** SHARP] as const;
    });
    const all = near.reduce((sum, [, share]) => sum + share, 0);
    this.#weights = near.map(([node, share]) => [node, share / all] as const).filter(([, share]) => share > 0.002);
  }

  /** How much of what sounds at `from` is left here. */
  share(from: NodeId): number {
    return this.plan.reach.get(from)?.get('') ?? 0;
  }
}

class Listens extends Held {
  readonly side = 'right';
  readonly tip: Vector3;
  readonly #verb: Listening;
  /** Where the hand would like the tip. */
  readonly #goal: Vector3;
  #slot: SlotId;
  #heard = 0;
  #told = new Set<SlotId>();
  #rests = 0;

  constructor(verb: Listening, work: Work, under: Under) {
    super(work);
    [this.#verb, this.#slot] = [verb, under.slot!];
    [this.tip, this.#goal] = [under.at.clone(), under.at.clone()];
  }

  override pulled(_report: PullReport): void {
    const under = this.#verb.under();
    // Off the edge it stays where the metal ends.
    if (under === null) return;
    this.#goal.copy(under.at);
    this.#slot = under.slot!;
  }

  protected near(into: Goal, back: boolean): void {
    this.#verb.hold(this.tip, back ? HANGS : 0, into, back ? 'lifts rod' : 'hold rod');
  }

  protected feel(dt: number, into: Goal): boolean {
    const { work } = this;
    if (this.#heard === 0) work.foley.knock('steel', 0.22, this.tip.toArray());
    this.#heard += dt;
    const way = this.#goal.clone().sub(this.tip);
    const far = way.length();
    if (far > 1e-4) this.tip.addScaledVector(way, Math.min(1, (SLIDES * dt) / far, 14 * dt));
    const speed = Math.min(SLIDES, far * 14);
    // The blade grates along the casting: with an ear at the other end one can't miss that.
    if (speed > 0.02) work.foley.scrape(clamp(speed * 1.1, 0, 0.5), 0.25, this.tip.toArray());
    this.#verb.hold(this.tip, 0, into, 'hold rod');
    this.#verb.touches(this.tip, this.#slot);
    // What shakes the iron shakes the rod, and the fist that holds it.
    const t = work.time * Math.PI * 2;
    into.at.addScaledVector(UP, 0.0011 * this.#verb.loud * Math.sin(t * 19.3));
    this.#rests = far < 0.004 ? this.#rests + dt : 0;
    if (this.#rests > 0.5 && !this.#told.has(this.#slot)) {
      this.#told.add(this.#slot);
      this.#verb.told(this.#slot);
    }
    return this.#heard > TAKES;
  }

  override leave(): void {
    this.#verb.lifts();
    if (this.#told.size === 0 && this.#heard > 0.3) this.#verb.told(this.#slot);
  }
}

export interface ListeningOptions {
  readonly verbs: Verbs;
  readonly ask: Ask;
  readonly kit: Kit;
  readonly head: Head;
  readonly stage: Stage;
  readonly tools: Model;
  readonly graph: AudioGraph;
  readonly top: OnTop;
}

export class Listening implements Verb {
  readonly id = 'listen';
  readonly tool = 'rod';
  readonly #verbs: Verbs;
  readonly #ask: Ask;
  readonly #kit: Kit;
  readonly #head: Head;
  readonly #graph: AudioGraph;
  readonly #top: OnTop;
  readonly #piece: Piece;
  readonly #tip: Vector3;
  readonly #ear: Vector3;
  /** What this car sounds like from inside, and the rod on it. */
  #on: { readonly iron: Between; readonly rod: Rod } | null = null;
  #held: Listens | null = null;
  #under: Under | null = null;
  /** Where the tip hangs while nobody presses. */
  readonly #hangs = new Vector3();

  constructor({ verbs, ask, kit, head, stage, tools, graph, top }: ListeningOptions) {
    [this.#verbs, this.#ask, this.#kit, this.#head, this.#graph, this.#top] = [verbs, ask, kit, head, graph, top];
    const { tip, ear, tall } = tools.props('take:rod') as { tip: number[]; ear: number[]; tall: number };
    [this.#tip, this.#ear] = [new Vector3(...tip), new Vector3(...ear)];
    this.#piece = kit.add({
      name: 'rod', hold: ROD, tall, wide: tall / 2, along: this.#tip.x - 0.01, sounds: 'steel',
      // In front it lies with its handle on the cloth.
      homes: { bay_front: [-0.235, -1.842, 0, 0.007], bay_left: [-0.728, -1.42, 90], bay_right: [0.715, -1.605, 90] },
    }, new Mesh(tools.geometry('take:rod'), stage.materials.set()));
  }

  /** How much there is to hear where the blade is, 0 to 1. */
  loud = 0;

  /** What metal the pointer is on, through a tilted eye. Null for what no blade can stay on. */
  under(): Under | null {
    const under = this.#verbs.under(this.#head.ray());
    return under.slot === null || this.#turns(under) ? null : under;
  }

  /** Fan, belt and all that goes round with it. */
  #turns({ slot, at }: Under): boolean {
    if (slot === null || !this.#ask.turns) return false;
    const { kind } = this.#ask.run.spec.slots[slot]!;
    if (kind === 'belt' || kind === 'fan') return true;
    const wheel = this.#top.wheel(slot);
    if (wheel === null) return false;
    const deep = at.clone().sub(wheel.at).dot(wheel.axis);
    return Math.abs(deep) < DEEP && at.distanceTo(wheel.at) < WIDE;
  }

  /** The hand that has the tip of the rod there, `away` metres off, and its end at the ear. */
  hold(tip: Vector3, away: number, into: Goal, where: string): void {
    const out = this.#way(tip, where === 'near rod');
    const middle = tip.clone().addScaledVector(out, away);
    // Local x runs from the ear to the tip.
    const x = out.clone().negate();
    const z = x.clone().cross(UP).normalize();
    const turned = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, z.clone().cross(x), z));
    const at = middle.sub(this.#tip.clone().applyQuaternion(turned));
    this.#piece.hand(this.#verbs.work.limbs.right, new Matrix4().compose(at, turned, new Vector3(1, 1, 1)), into, 1, where);
    into.elbow = HANGS_DOWN;
  }

  /** From the metal to the ear that comes down to it. While nobody listens it leans aside, so that one sees where its tip is. */
  #way(tip: Vector3, aside = false): Vector3 {
    // Down to it from above, past whatever stands on the front of the car.
    return new Vector3(...STAND.at).addScaledVector(RIGHT, aside ? 0.55 : 0.12).addScaledVector(UP, aside ? -0.2 : 0.4).sub(tip).normalize();
  }

  /** The head at the end of the rod. */
  #bends(tip: Vector3): void {
    const ear = tip.clone().addScaledVector(this.#way(tip), this.#tip.x - this.#ear.x);
    const ahead = tip.clone().sub(ear).normalize();
    const right = ahead.clone().cross(UP).normalize();
    const eye = ear.addScaledVector(right, -EAR.right).addScaledVector(right.clone().cross(ahead), -EAR.up).addScaledVector(ahead, -EAR.ahead);
    this.#head.wish({ to: tip, eye, tilt: TILT });
  }

  touches(tip: Vector3, slot: SlotId): void {
    const { node } = this.#ask.run.spec.slots[slot]!;
    const { iron, rod } = this.#on!;
    iron.move(this.#verbs.view.root.worldToLocal(tip.clone()), node);
    rod.touch(node);
    this.loud = clamp(this.#ask.now.noises.reduce((sum, { at, loud }) => sum + loud * iron.share(at), 0) * 1.5, 0, 1);
  }

  lifts(): void {
    this.#on?.rod.lift();
    this.loud = 0;
  }

  /** The clock and the book hear of it once for every part. */
  told(slot: SlotId): void {
    const { node } = this.#ask.run.spec.slots[slot]!;
    this.#ask.did({ kind: 'rod', at: node });
    this.#verbs.work.note('listened', slot);
  }

  grab(under: Under): Doing | null {
    // The rod goes back to its place, or something else is wanted.
    const other = this.#kit.grab(under);
    if (other !== null) return other;
    const { work } = this.#verbs;
    if (under.slot === null) {
      work.start(new Shakes((higher, into) => this.#floats(under, higher, into), () => work.foley.knock('steel', 0.14, this.#hangs.toArray())));
      return { click: { spec: {} } };
    }
    if (this.#turns(under)) {
      // It is out of there before the blade has gone round once.
      work.foley.knock('steel', 0.7, under.at.toArray());
      work.jolt(0.5);
      work.limbs.right.hand.flinch(under.ray.direction.clone().negate(), []);
      work.note('clatters', under.slot);
      return { click: { spec: { within: Infinity, slop: Infinity } } };
    }
    this.#held = new Listens(this, work, under);
    work.start(this.#held);
    return { pull: { spec: { at: under.at }, move: (report) => this.#held?.pulled(report) } };
  }

  hover(under: Under): Hint {
    this.#under = under;
    return (into) => this.#floats(this.#under!, 0, into);
  }

  /** Over whatever there is it hangs in the air, and never far from the body. */
  #floats({ at, far, ray }: Under, higher: number, into: Goal): void {
    this.#hangs.copy(far < 1.2 ? at : ray.at(0.9, new Vector3()));
    this.hold(this.#hangs, HANGS + higher, into, 'near rod');
  }

  /** `rod:water_pump` is a place on that part where the blade can stay. */
  point(name: string): Vector3 | null {
    return name.startsWith('rod:') ? placeOn(this.#verbs, name.slice(4), (under) => this.#kit.under(under.ray) === null && !this.#turns(under)) : null;
  }

  frame(): void {
    const held = this.#held;
    if (held === null) return;
    if (!this.#verbs.player.gestures.busy) held.down = false;
    if (this.#on!.rod.at === null && !held.down) this.#held = null;
    else this.#bends(held.tip);
  }

  putDown(): boolean {
    this.#held = null;
    this.lifts();
    return false;
  }

  leaves(): void {
    this.putDown();
    this.#under = null;
    this.#on?.rod.stop();
    this.#on = null;
  }

  recall(): void {
    this.leaves();
    const { run } = this.#ask;
    const iron = new Between(run);
    this.#on = { iron, rod: new Rod(this.#graph, iron) };
  }

  /** Every frame, in the air as well. */
  hear(signals: Signals): void {
    this.#on?.rod.hear(signals);
  }
}
