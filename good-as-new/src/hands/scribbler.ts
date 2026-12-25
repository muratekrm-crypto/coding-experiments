/**
 * Sabri's Scribbler: a box with a crank, a till roll and two pens. The rod stands on a piece of iron,
 * somebody turns the crank, and the paper says what the iron feels.
 *
 *   const box = new Scribbler(stage.materials, tools, run);     // tools: a copy of the pack `tools`
 *   box.root.position.set(…);                                   // it stands wherever one puts it
 *   box.rod = 'alternator';                                     // null: the rod is in the air
 *   box.hold(end, away);                                        // where the rod's tail is, for the cable
 *   box.cranking = 1;                                           // as fast as the hand turns, 0 lets go
 *   box.sparse = stage.quality === 'low';                       // every frame, too
 *   box.step(dt, signals(run), run.car.heat.engine);            // every frame
 *   const strip = box.tear(3);                                  // plain data, or null if there is none
 *   box.cues                                                    // what one hears of it in this step
 *
 * It is a character: it hops on its two feet with what it writes, takes a moment to get going, and
 * leaves a blot when it stops. What it knows is in `needle.ts`; here is only the wood.
 */
import { Object3D, Vector3 } from 'three';
import type { BufferGeometry, Mesh } from 'three';
import type { Metal } from '../audio/machine.ts';
import type { NodeId, Signals } from '../sim/index.ts';
import { Scribe } from '../world/fx/needle.ts';
import { Sparse } from '../world/fx/sparse.ts';
import { PACE } from '../world/fx/strip.ts';
import type { Strip } from '../world/fx/strip.ts';
import { luck } from '../world/looks/motion/twos.ts';
import type { Materials } from '../world/render/materials.ts';
import type { Model } from '../world/render/model.ts';
import { Cable } from './cable.ts';
import { Till } from './till.ts';

const FINGERS = ['crank', 'drum', 'roll', 'pen', 'dots', 'flag', 'switch'] as const;

/** Millimetres from the joint of the pen to its tip, along the paper. */
const ARM = 43;
/** Radii in millimetres of what the paper runs over, and of the two pulleys of the elastic. */
const DRUM = 18.6;
const FULL = 27;
const GEAR = 14.5 / 11.8;
const DEGREE = Math.PI / 180;
/** The counting pen waits above the paper, and is down for as long as a wink. */
const LIFTED = -6 * DEGREE;
const DOWN = 0.6 * DEGREE;
const WINK = 0.035;
/** Metres the flag of the till rises. */
const FLAG = 0.02;

/** Where the cable leaves the box: at the clip that holds the rod when nobody has it. */
const CLIP = new Vector3(0.182, 0.0085, 0.078);
const OUT = new Vector3(0.35, 0.25, 0.9).normalize();

/** What one hears of it. `word`: the pen flies against its stop. */
export type Cue = 'key' | 'stop' | 'tear' | 'bell' | 'word';

export interface ScribblerState {
  rod: NodeId | null;
  /** The paper on the machine, as if it were torn off. */
  paper: Strip;
  /** How many strips it has given, so that no two of them tear alike. */
  given: number;
}

/** Goes to its goal and swings on a little. */
class Spring {
  at = 0;
  speed = 0;
  readonly #stiff: number;
  readonly #drag: number;

  constructor(hz: number, drag: number) {
    this.#stiff = (2 * Math.PI * hz) ** 2;
    this.#drag = drag;
  }

  step(dt: number): void {
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 480) {
      const h = Math.min(left, 1 / 480);
      this.speed += (-this.#stiff * this.at - this.#drag * this.speed) * h;
      this.at += this.speed * h;
    }
  }
}

export class Scribbler {
  /** The box with everything on it, to be put anywhere. Its feet stand at 0. */
  readonly root: Object3D;
  /** Where the blade of the rod stands. The cable is long enough for all of the car. */
  rod: NodeId | null = null;
  /** How fast a hand turns the crank: 1 is Sabri, 0 nobody. */
  cranking = 0;
  readonly cues: Cue[] = [];
  readonly #fingers: Readonly<Record<(typeof FINGERS)[number], Object3D>>;
  /** All of the box, so that it can hop without whoever put it there noticing. */
  readonly #box = new Object3D();
  readonly #scribe: Scribe;
  readonly #till: Till;
  readonly #cable: Cable;
  readonly #hop = new Spring(11, 30);
  readonly #lean = new Spring(8, 22);
  readonly #flagUp: number;
  readonly #sparse: Sparse;
  #tail: { readonly at: Vector3; readonly away: Vector3 } | null = null;
  #given = 0;
  #speed = 0;
  #heat = 0;
  #rpm = 0;
  /** Millimetres the paper has run since the box was made. */
  #run = 0;
  #nod = Infinity;
  #pen = 0;

  constructor(materials: Materials, tools: Model, metal: Metal) {
    this.root = tools.find('take:scribbler');
    this.#fingers = Object.fromEntries(FINGERS.map((name) => [name, tools.find(`turn:scribbler.${name}`)])) as Record<(typeof FINGERS)[number], Object3D>;
    this.#scribe = new Scribe(metal);
    this.#till = new Till(materials);
    this.#cable = new Cable(materials);
    this.#cable.visible = false;
    this.#box.add(...this.root.children);
    this.root.add(this.#box, this.#cable);
    // The model has a strip of its own, for whoever only looks at it.
    const still = tools.find('scribbler.paper');
    for (const child of still.children) child.visible = false;
    still.add(this.#till);
    this.#flagUp = this.#fingers.flag.position.y;
    this.#fingers.flag.position.y -= FLAG;
    this.#fingers.dots.rotation.z = LIFTED;
    this.#sparse = new Sparse(this.root, { off: 0.002, under: 0.0235, shadow: tools.meshOf('take:scribbler') as Mesh<BufferGeometry> });
  }

  /** For the simplest quality: a third of the triangles. To be said in every frame, or after the box was joined to a stage. */
  set sparse(on: boolean) {
    this.#sparse.on = on;
  }

  /** Metres of paper written since the last strip. */
  get written(): number {
    return this.#scribe.roll.long / 1000;
  }

  /** Metres from its feet down to where the paper comes to lie: 0 on a table, more if the box is clamped to a car. */
  set fall(fall: number) {
    this.#till.fall = fall;
  }

  /** Whether the paper runs just now, by itself or because somebody turns. */
  get running(): boolean {
    return this.#speed > 0;
  }

  /** The rod has left its clip: its tail is there, and points this way, both in the world. Null: it is back. */
  hold(tail: Vector3 | null, away: Vector3 = OUT): void {
    this.#tail = tail === null ? null : { at: tail.clone(), away: away.clone().normalize() };
    this.#cable.visible = tail !== null;
  }

  /** `heat` of the engine is written on every strip. Sabri has a thermometer for jam. */
  step(dt: number, signals: Signals, heat: number): void {
    this.cues.length = 0;
    this.#heat = heat;
    this.#rpm = signals.rpm;
    const ran = this.#speed > 0;
    // A hand gets it going at once, and the drum runs on for a moment when it lets go.
    const wish = Math.min(1.5, Math.max(0, this.cranking));
    this.#speed += (wish - this.#speed) * (1 - Math.exp(-dt / (wish > this.#speed ? 0.07 : 0.16)));
    if (wish === 0 && this.#speed < 0.03) this.#speed = 0;
    if (ran !== this.#speed > 0) this.cues.push(ran ? 'stop' : 'key');
    // Nobody turns quite evenly: it goes easier downwards. The dots tell, that is what they are for.
    const speed = this.#speed * (1 + 0.024 * Math.sin((this.#run / DRUM) * GEAR));
    const { roll } = this.#scribe;
    const dots = roll.dots.length;
    this.#scribe.step(dt, signals, this.rod, speed);
    this.#run += PACE * speed * dt;
    this.#nod = roll.dots.length > dots ? 0 : this.#nod + dt;
    this.#till.follow(roll);
    this.#move(dt);
    if (this.#speed === 0) this.#till.rest(this.#pen, dt);
    if (this.#tail === null) return;
    const [at, away] = [this.root.worldToLocal(this.#tail.at.clone()), this.root.worldToLocal(this.#tail.at.clone().add(this.#tail.away))];
    this.#cable.hang(dt, CLIP, OUT, at, away.sub(at).normalize());
  }

  #move(dt: number): void {
    const { crank, drum, roll, pen, dots, flag, switch: key } = this.#fingers;
    const turned = (this.#run / DRUM) % (2 * Math.PI * 118);
    drum.rotation.x = turned;
    crank.rotation.x = turned * GEAR;
    roll.rotation.x = this.#run / FULL;
    const was = this.#pen;
    // Where the line ends, there the pen stands.
    this.#pen = this.#scribe.roll.line.at(-1) ?? this.#pen;
    pen.rotation.y = -Math.atan(this.#pen / ARM);
    if (Math.abs(this.#pen) > 11 && Math.abs(was) <= 11) this.cues.push('word');
    dots.rotation.z += ((this.#nod < WINK ? DOWN : LIFTED) - dots.rotation.z) * (1 - Math.exp(-dt / 0.012));
    const on = this.#speed > 0 ? 1 : 0;
    flag.position.y += (this.#flagUp - FLAG * (1 - on) - flag.position.y) * (1 - Math.exp(-dt / 0.05));
    key.rotation.x += (on * 11 * DEGREE - key.rotation.x) * (1 - Math.exp(-dt / 0.03));
    // What the pen throws one way pushes the box the other way, and the crank rocks it on its two feet.
    const throws = this.#pen - was;
    this.#hop.speed += 0.0035 * Math.abs(throws);
    this.#lean.speed += 0.012 * throws + this.#speed * 0.5 * Math.sin(turned * GEAR) * dt;
    this.#hop.step(dt);
    this.#lean.step(dt);
    this.#box.position.y = Math.min(0.0025, Math.max(0, this.#hop.at));
    this.#box.rotation.z = Math.min(0.014, Math.max(-0.014, this.#lean.at));
  }

  /** Rings, pushes the last words past the edge as every till does, and is torn. Null if that isn't enough for two fingers. */
  tear(day = 0): Strip | null {
    const { roll } = this.#scribe;
    if (roll.long < 25) return null;
    const strip = roll.tear({ node: this.rod ?? '', heat: Math.round(this.#heat), rpm: Math.round(this.#rpm / 10) * 10, day }, luck(++this.#given, 21) * 6);
    this.#till.follow(roll);
    this.#lean.speed += 0.2;
    this.cues.push('bell', 'tear');
    return strip;
  }

  save(): ScribblerState {
    return { rod: this.rod, given: this.#given, paper: this.#scribe.roll.strip({ node: this.rod ?? '', heat: this.#heat, rpm: this.#rpm, day: 0 }, 0) };
  }

  load({ rod, paper, given }: ScribblerState): void {
    this.rod = rod;
    this.#given = given;
    this.#scribe.roll.begin(paper);
    this.#till.follow(this.#scribe.roll);
  }

  dispose(): void {
    this.#cable.dispose();
    this.#till.removeFromParent();
    this.#till.dispose();
  }
}
