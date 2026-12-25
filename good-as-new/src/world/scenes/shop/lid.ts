/**
 * The bonnet, and the hand that lifts it. Whoever clicks on it steps before the car and has their fingers under its
 * edge until it swings on by itself, and then leans in. Whoever shuts it takes dish and cloth away first, meets the
 * sheet where an arm gets that far, and lies a hand on it when it has fallen shut. Measured first in `onebolt/bonnet.ts`.
 *
 * Dish and cloth lie on the car as long as somebody can work there. Otherwise the dish stands on the trolley, with
 * all that is in it, and what lay on the cloth lies beside it.
 */
import { Object3D, Vector3 } from 'three';
import type { Act, Arm } from '../../../hands/elsewhere.ts';
import { FLAT, PALM, TIPS } from '../../../hands/holds.ts';
import type { Parts } from '../../../hands/verbs/pull.ts';
import type { Verbs } from '../../../hands/verbs/verbs.ts';
import type { Dock } from '../../camera/docks.ts';
import type { Player } from '../../camera/player.ts';
import type { CarView } from '../../car/view.ts';
import type { Trolley } from '../../shop/trolley.ts';
import { Clearing } from '../onebolt/clearing.ts';
import { NOSE as FIRST } from '../onebolt/places.ts';

/** Before the bonnet, whether it is up or down, for a car in the bay. The clearing knows it by its place. */
export const NOSE: Dock = { id: FIRST.id, at: FIRST.at, to: FIRST.to, fov: 48, limits: { yaw: 4, pitch: 3 }, reach: 3.2 };
/** Where one leans in after that. */
const FRONT = 'bay_front';

/** From here on one gets in under it. */
const UP = 0.9;
/** Metres from a place at which an arm there is one's own already. */
const NEAR = 0.35;
/** Seconds before the front of the car is clear at which the sheet begins to come: it has to be lifted off its stay first. */
const EARLY = 0.3;
/** Where the dish stands on the trolley, from the middle of its top. */
const ASIDE = new Vector3(-0.24, 0, 0.02);

/** Metres beside the middle of the edge, to the right of whoever stands before the car. */
const BESIDE = 0.17;
/** How far up the sheet is when the hand is on it, and when it lets go of one that goes up. The last hand's breadth it falls alone. */
const REACHED = 0.52;
const FALLS = 0.1;
/** No higher and no further away than this it waits for it: an arm has its length. */
const WAITS = { high: 1.37, far: -1.71 } as const;
/** Places on the sheet, which is bent down at its front, seen from its edge: metres behind it and above it. */
const [BENT, FLATTER, UNDER] = [[0.06, -0.046], [0.13, -0.026], [0.07, -0.088]] as const;
/** Somebody who bends forward for it. The shoulder stays below the picture. */
const SHOULDER = [0.36, -0.42, 0.42] as const;
/** Seconds it stays on it, when it is shut. */
const STAYS = 0.5;

class AtEdge implements Act {
  readonly side = 'right';
  readonly stand = NOSE;
  readonly #view: CarView;
  readonly #up: boolean;
  /** What that hand is still busy with. */
  #first: Act | null;
  /** The middle of its front edge, from below. */
  readonly #edge = new Object3D();
  #still = 0;

  constructor(view: CarView, up: boolean, first: Act | null = null) {
    [this.#view, this.#up, this.#first] = [view, up, first];
    this.#edge.position.set(0, 0, -1.2);
    view.root.getObjectByName('door:bonnet')!.add(this.#edge);
  }

  step(dt: number, arm: Arm): boolean {
    if (this.#first !== null && !this.#first.step(dt, arm)) this.#first = null;
    const goes = this.#first !== null || (this.#up ? this.#lifts(arm) : this.#lowers(dt, arm));
    if (!goes) this.#edge.removeFromParent();
    return goes;
  }

  #spot([back, high]: readonly [number, number]): { at: Vector3; up: Vector3 } {
    this.#edge.updateWorldMatrix(true, false);
    const at = this.#edge.localToWorld(new Vector3(0, high, back));
    at.x -= BESIDE;
    return { at, up: new Vector3(0, 1, 0).transformDirection(this.#edge.matrixWorld) };
  }

  #lifts(arm: Arm): boolean {
    if (this.#view.isOpen('bonnet') > REACHED) return false;
    const { at, up } = this.#spot(UNDER);
    arm.puts({ where: 'lifts', at, part: TIPS, back: up.negate().add(new Vector3(0, 0, -0.12)).normalize(), hold: FLAT, closed: 0.6, shoulder: SHOULDER, elbow: -40 });
    return true;
  }

  #lowers(dt: number, arm: Arm): boolean {
    const sheet = this.#view.isOpen('bonnet');
    if (sheet > REACHED) {
      const { at } = this.#spot(BENT);
      // Below it and before it, ready to take it.
      at.y = Math.min(at.y - 0.05, WAITS.high);
      at.z = Math.min(at.z - 0.09, WAITS.far);
      arm.puts({ where: 'waits', at, part: PALM, back: new Vector3(0, 0.55, -0.85), hold: FLAT, closed: 0.1, shoulder: SHOULDER, elbow: -40 });
      return true;
    }
    if (sheet === 0) this.#still += dt;
    const lies = sheet < FALLS;
    const { at, up } = this.#spot(lies ? FLATTER : BENT);
    arm.puts({ where: lies ? 'lies' : 'brings', at, part: PALM, back: up.multiplyScalar(lies ? 1 : 0.8).add(new Vector3(0, 0, lies ? 0 : -0.3)).normalize(), hold: FLAT, closed: lies ? 0 : 0.25, shoulder: SHOULDER, elbow: -40 });
    return this.#still < STAYS;
  }
}

export class Lid {
  readonly #verbs: Verbs;
  readonly #parts: Parts;
  readonly #player: Player;
  readonly #trolley: Trolley;
  #view: CarView | null = null;
  #clearing!: Clearing;
  /** What somebody is on their way to do with it. Whoever walks off again leaves it as it is. */
  #wants: 'up' | 'down' | null = null;
  /** The front of the car is being cleared, or has been. */
  #clears = false;
  /** All of that is on the trolley. */
  #away = true;
  /** The sheet is on its way down. */
  #shuts = false;
  /** Where somebody has leaned in last: there dish and cloth are. */
  #stood = FRONT;

  constructor(verbs: Verbs, parts: Parts, trolley: Trolley) {
    [this.#verbs, this.#parts, this.#player, this.#trolley] = [verbs, parts, verbs.player, trolley];
  }

  /** Up, and nobody is about to shut it. */
  get open(): boolean {
    return this.#view !== null && this.#wants !== 'down' && !this.#clears && this.#view.isOpen('bonnet') > UP;
  }

  /** Another car, or none, as it stands there. The hands know it already. */
  meets(view: CarView | null): void {
    const { bench: { dish, cloth }, elsewhere } = this.#verbs;
    elsewhere.stop();
    this.#view = view;
    this.#wants = null;
    this.#shuts = false;
    this.#stood = FRONT;
    this.#clearing = new Clearing({ dish, cloth, bottle: new Object3D() });
    this.#clears = this.#away = view === null || view.isOpen('bonnet') <= UP;
    // Also where they lie already: whoever took them off the last car has gathered up the cloth.
    this.#clearing.go(this.#away, true);
    if (this.#away) this.#puts();
  }

  /** Somebody wants it up, or shut. */
  go(up: boolean): void {
    if (this.#view === null || this.#wants !== null || this.#shuts || up === this.open || this.#clears !== this.#away) return;
    this.#wants = up ? 'up' : 'down';
    // What lies on a wing comes along to the front, and what still lies there somebody is reminded of.
    if (up) this.#goes(NOSE.id);
    else if (this.#stood !== FRONT || this.#lies) this.#goes(FRONT);
    else this.#goes(NOSE.id);
  }

  #goes(id: string): void {
    const { docks } = this.#verbs;
    this.#player.docks = [...docks, NOSE];
    if (!this.#player.goTo(id)) this.#wants = null;
  }

  get #lies(): boolean {
    return this.#parts.layout.all.length > 0 || this.#verbs.work.bolts.some(({ where }) => where === 'loose');
  }

  /** Close enough to it for an arm to be one's own. */
  #isAt(id: string): boolean {
    const { dock, way, eye } = this.#player.rig;
    return dock?.id === id && (way === null || eye.distanceTo(new Vector3(...dock.at)) < NEAR);
  }

  step(dt: number): void {
    if (this.#away) this.#verbs.bench.dish.position.copy(this.#trolley.onTop(ASIDE.clone()));
    const [view, player, clearing, { elsewhere, work }] = [this.#view, this.#player, this.#clearing, this.#verbs];
    if (view === null) return;
    const { dock } = player.rig;
    if (dock !== null && dock.id !== NOSE.id) this.#stood = dock.id;
    if (dock === null) this.#wants = null;
    if (this.#wants === 'up' && this.#isAt(NOSE.id)) {
      this.#wants = null;
      view.open('bonnet', 1);
      elsewhere.start(new AtEdge(view, true));
    } else if (this.#wants === 'down' && dock?.id === FRONT && player.rig.way === null && work.here) {
      if (this.#parts.remind()) this.#wants = null;
      else this.#goes(NOSE.id);
    } else if (this.#wants === 'down' && this.#isAt(NOSE.id) && !work.out) {
      this.#wants = null;
      this.#clears = true;
      clearing.lies();
      clearing.go(true);
      elsewhere.start(clearing.taking('right'));
    }
    clearing.step(dt);
    if (this.#clears && !this.#away) this.#clear(view);
    else if (this.#away && !this.#shuts && this.#wants === null && view.isOpen('bonnet') > UP) this.#lays();
    if (this.#shuts && view.isOpen('bonnet') === 0 && !elsewhere.arms.right.out) {
      this.#shuts = false;
      if (dock?.id === NOSE.id) player.leave();
    }
  }

  /** Dish and cloth go, and then the sheet comes. */
  #clear(view: CarView): void {
    const { left } = this.#clearing;
    if (left < EARLY && !this.#shuts) {
      this.#shuts = true;
      view.open('bonnet', 0);
      const { elsewhere } = this.#verbs;
      if (this.#player.rig.dock?.id === NOSE.id) elsewhere.start(new AtEdge(view, false, elsewhere.arms.right.act));
    }
    if (left > 0) return;
    this.#away = true;
    this.#puts();
  }

  /** They come back to where they were, and whoever has lifted it leans in. */
  #lays(): void {
    this.#clears = this.#away = false;
    this.#clearing.go(false);
    if (this.#player.rig.dock?.id === NOSE.id) this.#goes(FRONT);
  }

  /** Onto the trolley. */
  #puts(): void {
    const { layout } = this.#parts;
    for (const { what, spin, wide, deep, soft } of layout.all.filter(({ on }) => on === 'cloth')) {
      layout.place(what, Math.abs(spin) > 0.8 ? [deep, wide] : [wide, deep], { big: true, hangs: soft });
    }
    if (this.#view !== null) this.#parts.moved();
    this.#verbs.bench.dish.visible = true;
  }
}
