/**
 * A bottle in a fist: where it is when its mouth is over something, how far it has to be tipped until
 * anything comes, and what it says when it runs dry. What the stuff does where it lands is not its business.
 */
import { Group, Line3, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { SlotId } from '../../../sim/index.ts';
import type { Stage } from '../../../world/render/stage.ts';
import type { ColourName } from '../../../world/render/vertex.ts';
import { clamp } from '../../ease.ts';
import type { Goal, Hint, Job } from '../../job.ts';
import type { Hold } from '../../holds.ts';
import type { Model } from '../../model.ts';
import { AHEAD, RIGHT } from '../../stand.ts';
import type { Doing, Under, Verb } from '../verb.ts';
import type { Verbs } from '../verbs.ts';
import { GRAVITY, Jet } from './jet.ts';
import type { Landing } from './jet.ts';
import { lookOut, towards } from './kit.ts';
import type { Home, Kit, Piece, PieceSpec } from './kit.ts';
import { Level } from './level.ts';
import type { Inside } from './level.ts';
import { Shakes } from './shakes.ts';

type Triple = readonly [number, number, number];

export interface VesselSpec {
  /** Its name in the pack, and in the hand. */
  readonly name: string;
  readonly hold: Hold;
  readonly tall: number;
  readonly wide: number;
  readonly homes: Readonly<Record<string, Home>>;
  readonly sounds: PieceSpec['sounds'];
  /** Middle of the hole, the way out of it, and the way that looks away from the hand, all as the pack has them. */
  readonly mouth: Triple;
  readonly out: Triple;
  readonly faces: Triple;
  /** The room in it. */
  readonly inside: Inside;
  /** Seconds in which a full one runs out. */
  readonly lasts: number;
  /** How it leaves: metres a second at most, and by itself or because somebody squeezes. */
  readonly speed: number;
  readonly squeezed?: boolean;
  /** Radians from straight up that it points when it is squeezed at something, and from how many metres away. */
  readonly points?: number;
  readonly from?: number;
  /** So many times a second a thumb pushes its bottom in, and each time that much comes out. */
  readonly clicks?: number;
  /** 0 is water, 1 cold oil. */
  readonly thick: number;
  readonly colour: ColourName;
  readonly murk: number;
  readonly dye?: number;
  /** A dent in the glass, which has to be in what is in it as well. */
  readonly dent?: { readonly at: Triple; readonly wide: number; readonly deep: number };
}

/** What it looks like. `glass` for one that can be looked into, `stopper` for what is pulled out before anything comes. */
export interface Looks {
  readonly solid: BufferGeometry;
  readonly glass?: { readonly geometry: BufferGeometry; readonly tint: number; readonly clean: number };
  readonly stopper?: BufferGeometry;
  /** Where a hand takes it, seen from its foot. */
  readonly grip: Matrix4;
}

/** One from the pack `tools`. */
export function packed(tools: Model, kit: Kit, name: string): Looks {
  const glass = `${name}.glass`;
  return {
    solid: tools.geometry(`take:${name}`), grip: kit.gripOf(name),
    ...(tools.pack.nodes.some((node) => node.name === glass) ? { glass: { geometry: tools.geometry(glass), ...(tools.props(glass) as { tint: number; clean: number }) } } : {}),
  };
}

const UP = new Vector3(0, 1, 0);
/** Where the arm points that pours: into the car, and a little to the other side. */
const forward = (): Vector3 => AHEAD.clone().setY(0).normalize().addScaledVector(RIGHT, -0.3).normalize();
const ONE = new Vector3(1, 1, 1);
/** Metres between the mouth and what it is held over, and above that while nobody presses. */
const [OVER, HANGS] = [0.06, 0.05];
/** Metres a second the hand goes after the pointer, at the most. */
const FOLLOWS = 0.7;
/** Radians a second: tipping until something comes, minding how much, and back up again. */
const [TIPS, MINDS, RIGHTS] = [4.6, 1.3, 6.5];
/** The same for a jet, which nobody has to be careful with. */
const POINTING = 7.5;
/** Nobody can turn their wrist further, and like this it hangs over something. */
const MOST = 2.35;
/** Below this it is as good as upright. */
const LEANS = 0.35;
/** Metres round the place where it comes down that it runs over, how deep it drips there, and in how many places that is looked for. */
const RUNS = { wide: 0.009, deep: 0.02, places: 6 } as const;
/** Tipped so far it is pointed at the place: as flat as it can be, but over the leads and pipes that stand around there. In radians. */
const [POINTS, STEEPER] = [1.75, [1.95, 2.3, 2.65, 2.95]] as const;
/** Radians it comes round from the side to where the player stands, for what lies under something. */
const SWINGS = [0, -0.55, -1.1, -1.6] as const;
/** Metres short of the place that still count as having reached it. */
const SHORT = 0.012;
/** Metres of bottle behind its mouth that need room, from where on, and how far out. */
const BODY = { from: 0.04, long: 0.15, wide: 0.034 } as const;
/** Metres round the middle of it that a fist takes up, and with it whatever one wanted to see behind. */
const FIST = 0.062;
/** In metres that a jet stops short: something in the bottle, something before it, the fist before what one wants to see, and a wrist that has to turn further. */
const WORSE = { inside: 0.05, hidden: 0.04, covers: 0.045, turns: 0.004 } as const;
/** Metres from one place to the next after which another way in may be the better one. */
const ELSEWHERE = 0.03;
const REACHES = 0.11;
/** Metres of liquid above the lip that make a full flow. */
const HEAD = 0.014;
/** Share of a full flow that somebody aims for. */
const WANTS = 0.8;
/** Share of a click after which the bottom springs back. */
const CLACK = 0.45;
/** Metres from the eye to what one pours over. */
const FROM = 0.72;
/** Gulps a second of a narrow neck. */
const GULPS = 4.3;
/** Seconds of pouring that a tap on the button gets, too. */
const LEAST = 0.35;
/** And of a jet: whoever taps has squeezed it once, however long the hand takes to get it there. */
const SQUIRT = 0.12;

export class Vessel {
  readonly spec: VesselSpec;
  readonly piece: Piece;
  readonly level: Level;
  readonly jet: Jet;
  /** Radians from upright. */
  tilt = 0;
  readonly #verbs: Verbs;
  readonly #mouth: Vector3;
  readonly #out: Vector3;
  readonly #faces: Vector3;

  readonly #clear: boolean;
  readonly #rolls: boolean;
  readonly #stopper: Mesh | null;
  /** Radians at which it points at what is under it. */
  points = 0;
  /** Radians round the plumb line that it is turned towards the player, and is to be. */
  swing = 0;
  swings = 0;

  constructor(verbs: Verbs, kit: Kit, stage: Stage, spec: VesselSpec, { solid, glass, stopper, grip }: Looks) {
    [this.#verbs, this.spec, this.#clear] = [verbs, spec, glass !== undefined];
    const { name, dent, colour, murk, dye = 0, inside } = spec;
    [this.#mouth, this.#out, this.#faces] = [new Vector3(...spec.mouth), new Vector3(...spec.out).normalize(), new Vector3(...spec.faces)];
    this.#rolls = this.#out.y > 0.7;
    const { materials } = stage;
    const liquid = () => materials.liquid({ murk, stir: 0.05, dye });
    this.aims(spec.points ?? POINTS);
    this.level = new Level(inside, liquid(), {
      colour,
      warp: dent === undefined ? (at) => at : (at) => at.setX(at.x - dent.deep * clamp(1 - at.distanceTo(new Vector3(...dent.at)) / dent.wide, 0, 1)),
    });
    const object = new Group();
    object.name = name;
    object.add(new Mesh(solid, materials.set()));
    if (glass !== undefined) object.add(this.level.mesh, new Mesh(glass.geometry, materials.glass(glass)));
    this.#stopper = stopper === undefined ? null : new Mesh(stopper, materials.set());
    if (this.#stopper !== null) object.add(this.#stopper);
    this.piece = kit.add({ ...spec, faces: this.#faces }, object, grip);
    this.jet = new Jet(stage, () => verbs.bench.tris, liquid(), colour);
  }

  /** Where the whole thing is when its mouth is there and it is tipped so far. */
  #at(mouth: Vector3): Matrix4 {
    const turned = this.#turned(this.tilt, this.swing);
    return new Matrix4().compose(mouth.clone().sub(this.#mouth.clone().applyQuaternion(turned)), turned, ONE);
  }

  /** From now on it is pointed so many radians from straight up, and so many round to the player. */
  aims(points: number, swings = 0): void {
    this.points = points - Math.acos(this.#out.y);
    this.swings = swings;
  }

  /** The way out of it as it is held just now, or as it is to be. */
  leaves(aimed = false): Vector3 {
    return this.#out.clone().applyQuaternion(aimed ? this.#turned(this.points, this.swings) : this.#turned(this.tilt, this.swing));
  }

  /**
   * What comes out ahead is pointed, and the wrist nods. What comes out on top is poured the way everybody does it:
   * the arm lies still and rolls, and the bottle swings across it to the other side.
   */
  #turned(tilt: number, swing: number): Quaternion {
    const look = (this.#rolls ? forward() : lookOut()).applyAxisAngle(UP, swing);
    const tips = this.#rolls ? UP.clone().cross(look) : look;
    return new Quaternion().setFromAxisAngle(UP.clone().cross(tips).normalize(), tilt).multiply(towards(this.#faces, look));
  }

  hold(mouth: Vector3, into: Goal, where: string, leans = true): void {
    this.piece.hand(this.#verbs.work.limbs.right, this.#at(mouth), into, 1, where, leans);
    into.elbow = 20;
  }

  /** The mouth as it is in the world just now, and the way out of it. */
  mouth(): { at: Vector3; out: Vector3 } {
    const { matrix } = this.piece.object;
    return { at: this.#mouth.clone().applyMatrix4(matrix), out: this.#out.clone().transformDirection(matrix) };
  }

  /** Up, as the bottle sees it. */
  #up(): Vector3 {
    return UP.clone().transformDirection(new Matrix4().copy(this.piece.object.matrix).invert());
  }

  /** Metres of liquid over its lip. Less than nothing as long as none comes. */
  head(): number {
    const up = this.#up();
    return this.level.share <= 0.002 ? -1 : this.level.high(up) - this.#mouth.dot(up);
  }

  /** Full, upright and still: as it stands there for the next car. */
  fresh(): void {
    this.tilt = this.swing = this.swings = 0;
    this.jet.clear();
    this.level.fills();
  }

  show(dt: number): void {
    this.jet.show();
    // Whoever has the bottle has its cork in the other hand, or between their teeth.
    if (this.#stopper !== null) this.#stopper.visible = !this.piece.held;
    if (!this.#clear) return;
    this.level.show(dt, new Vector3().setFromMatrixPosition(this.piece.object.matrix), this.#up());
  }
}

/** Somebody pours, for as long as the button is down. */
class Pours implements Job {
  readonly side = 'right';
  down = true;
  readonly #verb: VesselVerb;
  readonly #goal: Vector3;
  readonly #at: Vector3;
  #time = 0;
  #flow = 0;
  /** Seconds something has been coming. */
  #ran = 0;
  #clicks = 0;
  /** How hard it is squeezed. */
  #pushed = 1;
  /** The place it last found a way to. */
  readonly #found: Vector3;

  constructor(verb: VesselVerb, at: Vector3) {
    [this.#verb, this.#goal, this.#at, this.#found] = [verb, at.clone(), at.clone(), at.clone()];
  }

  /** Where it goes just now. */
  get at(): Vector3 {
    return this.#at;
  }

  aim(at: Vector3): void {
    this.#goal.copy(at);
  }

  step(dt: number, into: Goal): boolean {
    const { vessel, work } = this.#verb;
    const { spec } = vessel;
    this.#time += dt;
    const way = this.#goal.clone().sub(this.#at);
    const far = way.length();
    if (far > 1e-5) this.#at.addScaledVector(way, Math.min(1, (FOLLOWS * dt) / far, 12 * dt));
    if (this.#at.distanceTo(this.#found) > ELSEWHERE) this.#verb.finds(this.#found.copy(this.#at));
    const squeezed = spec.squeezed === true;
    this.#ran += this.#flow > 0.3 ? dt : 0;
    const wants = this.down || this.#time < LEAST || (squeezed && this.#ran < SQUIRT && this.#time < 4 * LEAST && vessel.level.share > 0.002);
    // Squeezed it has to come out against the air, and stops when the hand does.
    const head = vessel.head();
    const goal = squeezed ? (vessel.tilt > vessel.points - 0.15 && work.there(0.03) && vessel.level.share > 0.002 ? 1 : 0) : clamp(head / HEAD, 0, 1) ** 0.7;
    if (spec.clicks !== undefined && goal > 0) this.#click(dt * spec.clicks);
    const gulps = squeezed ? this.#pushed : 1 - 0.3 * clamp(vessel.tilt - 1.3, 0, 1) * (0.5 + 0.5 * Math.sin(this.#time * GULPS * Math.PI * 2));
    this.#flow += ((wants || !squeezed ? goal * gulps : 0) - this.#flow) * (1 - Math.exp(-dt * 22));
    if (this.#flow < 0.01) this.#flow = 0;
    vessel.swing += clamp(vessel.swings - vessel.swing, -POINTING * dt, POINTING * dt);
    if (!wants) vessel.tilt = Math.max(0, vessel.tilt - RIGHTS * dt);
    else if (squeezed) vessel.tilt += clamp(vessel.points - vessel.tilt, -POINTING * dt, POINTING * dt);
    // In a hurry until the first of it comes, and then with care.
    else vessel.tilt = clamp(vessel.tilt + (this.#flow > WANTS ? -MINDS : head > -0.012 && vessel.level.share > 0.01 ? MINDS : TIPS) * dt, 0, MOST);
    this.#verb.flow = this.#flow;
    vessel.level.share = Math.max(0, vessel.level.share - (this.#flow * dt) / spec.lasts);
    vessel.hold(this.#verb.over(this.#at, this.#flow), into, 'hold pours');
    const t = work.time * Math.PI * 2;
    if (squeezed) into.at.y += 0.0012 * this.#flow * Math.sin(t * 11);
    const goes = wants || vessel.tilt > Math.min(LEANS, vessel.points) || this.#flow > 0.03;
    // The last drop. Without this an upright bottle would go on dripping for ever.
    if (!goes) this.#verb.flow = 0;
    return goes;
  }

  /** Click, and it squirts; clack, and it draws breath. */
  #click(more: number): void {
    const before = this.#clicks % 1;
    this.#clicks += more;
    const now = this.#clicks % 1;
    const at = this.#verb.vessel.mouth().at.toArray();
    if (now < before || this.#clicks === more) this.#verb.work.foley.knock('sheet', 0.3, at);
    if (before < CLACK && now >= CLACK) this.#verb.work.foley.knock('sheet', 0.18, at);
    this.#pushed = now < CLACK ? 1 - now / CLACK : 0;
  }

  leave(): void {
    this.#verb.flow = 0;
  }
}

/** What all bottles have in common. Each says itself what it does where it lands. */
export abstract class VesselVerb implements Verb {
  abstract readonly id: string;
  readonly tool: string;
  readonly vessel: Vessel;
  /** What leaves it just now, 0 to 1. */
  flow = 0;
  protected readonly verbs: Verbs;
  readonly #kit: Kit;
  #held: Pours | null = null;
  #under: Under | null = null;

  constructor(verbs: Verbs, kit: Kit, vessel: Vessel) {
    [this.verbs, this.#kit, this.vessel] = [verbs, kit, vessel];
    this.tool = vessel.spec.name;
  }

  get work(): Verbs['work'] {
    return this.verbs.work;
  }

  /** It has reached something: once for each bit of it, with every part it runs over there. */
  protected abstract lands(landing: Landing, on: ReadonlySet<SlotId>, dt: number): void;
  /** After every step. */
  protected after(_dt: number): void {}

  /** How fast it leaves with so much of it. */
  #pace(flow: number): number {
    return this.vessel.spec.speed * (0.45 + 0.55 * flow);
  }

  /** Where the mouth has to be for the stuff to come down there. */
  over(at: Vector3, flow = 1, aimed = false): Vector3 {
    const { vessel } = this;
    const { spec } = vessel;
    const leaves = vessel.leaves(aimed).multiplyScalar(this.#pace(flow));
    // Squeezed it goes a hand's breadth, tipped it falls as far as somebody holds it over the place.
    const t = spec.squeezed === true ? (spec.from ?? REACHES) / Math.max(0.1, leaves.length()) : (leaves.y + Math.sqrt(leaves.y ** 2 + 2 * GRAVITY * OVER)) / GRAVITY;
    return at.clone().addScaledVector(leaves, -t).setY(at.y - leaves.y * t + (GRAVITY / 2) * t * t);
  }

  /** Finds the way in: nobody squirts at a pipe through the leads in front of it, or holds a bottle where the air filter is. */
  finds(at: Vector3): void {
    const { vessel } = this;
    if (vessel.spec.squeezed !== true || vessel.spec.points !== undefined) return;
    let [best, least] = [[STEEPER[0], SWINGS[0]] as readonly [number, number], Infinity];
    for (const [i, points] of STEEPER.entries()) {
      for (const [k, swings] of SWINGS.entries()) {
        const turns = (i + k) * WORSE.turns;
        if (turns >= least) continue;
        vessel.aims(points, swings);
        const bad = turns + this.#blocked(at);
        if (bad < least) [best, least] = [[points, swings], bad];
      }
    }
    vessel.aims(...best);
  }

  /** How badly it can be done the way the bottle is aimed now, in metres. */
  #blocked(at: Vector3): number {
    const { verbs: { bench: { tris }, player }, vessel } = this;
    const mouth = this.over(at, 1, true);
    const way = at.clone().sub(mouth);
    const far = way.length();
    const short = far - (tris.cast(mouth, way.divideScalar(far), far) ?? far);
    const back = vessel.leaves(true).negate();
    const side = back.clone().cross(Math.abs(back.y) < 0.9 ? UP : lookOut()).normalize();
    let inside = 0;
    for (let i = 0; i < 4; i++) {
      const from = side.clone().applyAxisAngle(back, (i * Math.PI) / 2).multiplyScalar(BODY.wide).add(mouth).addScaledVector(back, BODY.from);
      if (tris.cast(from, back, BODY.long) !== null) inside++;
    }
    const seen = mouth.clone().addScaledVector(back, BODY.from).sub(player.rig.eye);
    const off = seen.length();
    const hidden = tris.cast(player.rig.eye, seen.divideScalar(off), off) !== null;
    // The nearest the hand comes to the line on which one sees where it lands.
    const sight = new Line3(player.rig.eye, at);
    let near = Infinity;
    for (let far = BODY.from; far <= BODY.long; far += 0.02) {
      const hand = mouth.clone().addScaledVector(back, far);
      near = Math.min(near, sight.closestPointToPoint(hand, true, new Vector3()).distanceTo(hand));
    }
    return (short > SHORT ? short : 0) + (inside / 4) * WORSE.inside + (hidden ? WORSE.hidden : 0) + Math.max(0, 1 - near / FIST) * WORSE.covers;
  }

  /** All it runs over where it comes down. A belt or a pipe is thinner than any hand is steady. */
  #reached({ at, way }: Landing): Set<SlotId> {
    const { tris } = this.verbs.bench;
    const side = way.clone().cross(Math.abs(way.y) < 0.9 ? UP : lookOut()).normalize();
    const reached = new Set<SlotId>();
    for (let i = 0; i <= RUNS.places; i++) {
      const from = at.clone().addScaledVector(way, -0.01);
      if (i > 0) from.addScaledVector(side.clone().applyAxisAngle(way, (i / RUNS.places) * Math.PI * 2), RUNS.wide);
      const slot = tris.whose(from, way, 0.01 + RUNS.deep);
      if (slot !== null) reached.add(slot);
    }
    return reached;
  }

  /** It is about to be tipped. */
  protected begins(): void {}

  grab(under: Under): Doing | null {
    const other = this.#kit.grab(under);
    if (other !== null) return other;
    if (under.far > 1.3) {
      this.work.start(new Shakes((higher, into) => this.#hangs(under, higher, into), () => this.#sloshes()));
      return { click: { spec: {} } };
    }
    this.finds(under.at);
    const job = new Pours(this, under.at);
    this.#held = job;
    this.begins();
    this.work.start(job);
    return { pull: { spec: { at: under.at }, move: () => {
      const next = this.verbs.under(this.#kit.head.ray());
      if (next.far < 1.3) job.aim(next.at);
    } } };
  }

  hover(under: Under): Hint {
    this.#under = under;
    return (into) => this.#hangs(this.#under!, 0, into);
  }

  #hangs({ at, far, ray }: Under, higher: number, into: Goal): void {
    const { vessel } = this;
    vessel.tilt *= 0.8;
    vessel.swing *= 0.8;
    // Beside the place and over it, so that one sees where it will go.
    const over = (far < 1.2 ? at.clone() : ray.at(0.85, new Vector3())).addScaledVector(lookOut(), -0.05);
    vessel.hold(over.setY(over.y + OVER + HANGS + higher), into, `near ${this.tool}`, false);
  }

  #sloshes(): void {
    const { vessel: { piece, spec, level: { share } }, work: { foley } } = this;
    const at = piece.object.getWorldPosition(new Vector3()).toArray();
    foley.knock(spec.sounds, 0.12, at);
    if (share > 0.02) foley.liquid.splash(0.03 + 0.12 * share, at);
  }

  frame(): void {
    if (this.#held === null) return;
    // One looks at where it lands, and the shoulders come along.
    if (this.verbs.player.gestures.busy) {
      const { head } = this.#kit;
      const { at } = this.#held;
      return head.wish({ ...head.closer(at, FROM), nods: true });
    }
    this.#held.down = false;
    this.#held = null;
  }

  step(dt: number): void {
    const { vessel, work: { foley } } = this;
    const { jet, spec } = vessel;
    if (!vessel.piece.held) this.flow = 0;
    if (this.flow > 0 || jet.flows) {
      const { at, out } = vessel.mouth();
      jet.step(dt, at, out.multiplyScalar(this.#pace(this.flow)), this.flow);
      for (const landing of jet.landed) {
        this.lands(landing, this.#reached(landing), dt);
      }
      if (this.flow > 0.02) {
        if (spec.clicks !== undefined) foley.liquid.pour(0.25 * this.flow, 0.4, 'engine', spec.thick, at.toArray());
        else if (spec.squeezed === true) foley.air.hiss(0.2 * this.flow, 2.2, at.toArray());
        else foley.liquid.pour(0.4 * this.flow, 0.6, 'engine', spec.thick, at.toArray());
      }
    } else jet.step(dt, new Vector3(), new Vector3(), 0);
    this.after(dt);
  }

  putDown(): boolean {
    this.#held = null;
    this.flow = 0;
    this.vessel.tilt = 0;
    return false;
  }

  leaves(): void {
    this.recall();
  }

  recall(): void {
    this.putDown();
    this.vessel.fresh();
  }

  /** Every frame, in a hand or not. */
  shows(dt: number): void {
    this.vessel.show(dt);
  }
}
