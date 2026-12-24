/**
 * What lies on the front of the car while somebody works on it, and has to go before the bonnet can
 * come down. Whoever shuts it takes the things along: the bottle with the left hand, the dish with
 * the right one, which takes the cloth with it on its way. Towards them and out of the picture.
 */
import { Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Act, Arm } from '../../../hands/elsewhere.ts';
import { soft } from '../../../hands/ease.ts';
import { BOTTLE, HOLLOW, PINCH, STRAP } from '../../../hands/holds.ts';
import type { Side } from '../../../hands/limb.ts';
import { NOSE } from './places.ts';

type Thing = 'dish' | 'bottle' | 'cloth';

/** Seconds until the hands are there, how long either of them is on its way out, and when on its way the right one has the cloth. */
const COMES = 0.24;
const [LEFT, RIGHT, SWEEPS] = [0.32, 0.44, 0.42];
const ALL = COMES + Math.max(LEFT, RIGHT);
/** Metres: over the edge a thing lies behind, towards whoever takes it, and down to where their hands are. */
const WAY = { over: 0.05, near: 0.66, down: 0.46 } as const;
/** How far to the right the dish goes, to the cloth. */
const ASIDE = -0.4;
/** Where the dish is held, from its middle: the rim on the side of that hand. */
const RIM = new Vector3(-0.058, 0.02, -0.044);
/** The way the back of a hand faces that has it, and of one that has the bottle. */
const [OVER, BESIDE] = [new Vector3(-0.35, 0.9, -0.2).normalize(), new Vector3(1, 0.05, -0.15).normalize()];
const SHOULDER = [0.32, -0.42, 0.42] as const;

const share = (t: number): number => Math.min(1, Math.max(0, t));

export class Clearing {
  readonly #things: Readonly<Record<Thing, { readonly object: Object3D; readonly home: Vector3 }>>;
  #time = 0;
  #gone = false;

  constructor(things: Readonly<Record<Thing, Object3D>>) {
    const [dish, bottle, cloth] = [things.dish, things.bottle, things.cloth].map((object) => ({ object, home: object.position.clone() })) as [never, never, never];
    this.#things = { dish, bottle, cloth };
  }

  /** Somebody has put them down elsewhere. */
  lies(): void {
    for (const { object, home } of Object.values(this.#things)) home.copy(object.position);
  }

  /** Seconds until all of it is out of the way. */
  get left(): number {
    return this.#gone ? Math.max(0, ALL - this.#time) : Infinity;
  }

  /** `atOnce` for what was like that before anybody looked. */
  go(gone: boolean, atOnce = false): void {
    this.#gone = gone;
    if (!atOnce) return;
    this.#time = gone ? ALL : 0;
    this.#place();
  }

  step(dt: number): void {
    const goal = this.#gone ? ALL : 0;
    if (this.#time === goal) return;
    this.#time = this.#gone ? Math.min(goal, this.#time + dt) : Math.max(0, this.#time - dt);
    this.#place();
  }

  #place(): void {
    const { dish, bottle, cloth } = this.#things;
    const [left, right] = [share((this.#time - COMES) / LEFT), share((this.#time - COMES) / RIGHT)];
    const swept = share((right - SWEEPS) / (1 - SWEEPS));
    this.#put('bottle', left, 0);
    this.#put('dish', swept, ASIDE * soft(right / 0.7), Math.sin(share(right / SWEEPS) * Math.PI) * 0.035);
    this.#put('cloth', swept, 0);
    dish.object.visible = cloth.object.visible = this.#time < COMES + RIGHT;
    bottle.object.visible = this.#time < COMES + LEFT;
    // Two fingers of the hand with the dish pull it together.
    cloth.object.scale.x = 1 - 0.6 * soft(swept * 2.5);
  }

  #put(name: Thing, t: number, aside: number, high = 0): void {
    const { object, home } = this.#things[name];
    object.position.copy(home);
    object.position.x += aside;
    object.position.y += high + WAY.over * Math.sin(Math.min(1, t * 1.7) * Math.PI) - WAY.down * t * t;
    object.position.z -= WAY.near * t ** 1.6;
  }

  /** The hand that does it, on this side. */
  taking(side: Side): Act {
    const { dish, bottle } = this.#things;
    const long = side === 'left' ? LEFT : RIGHT;
    return {
      side,
      stand: NOSE,
      step: (_: number, arm: Arm): boolean => {
        const closed = share((this.#time - COMES * 0.75) / (COMES * 0.25));
        if (side === 'left') arm.puts({ where: 'bottle', at: bottle.object.position.clone(), part: HOLLOW, back: BESIDE, hold: BOTTLE, closed, shoulder: SHOULDER, elbow: -40, quick: 0.45 });
        else arm.puts({ where: 'dish', at: dish.object.position.clone().add(RIM), part: PINCH, back: OVER, hold: STRAP, closed, shoulder: SHOULDER, elbow: -40, quick: 0.45 });
        return this.#gone && this.#time < COMES + long;
      },
    };
  }
}
