/** The whole of it: a bay to work in, a hand to work with, and a way to steer it. */
import { Vector3 } from 'three';
import type { Ray } from 'three';
import { Bay, CLOTH, EYE, alongAt } from './bay.ts';
import type { Foley } from '../audio/foley.ts';
import type { Dock } from '../world/camera/docks.ts';
import type { Player } from '../world/camera/player.ts';
import type { Stage } from '../world/render/stage.ts';
import { Belting } from './belting.ts';
import { smudge } from './dirt.ts';
import { Elsewhere } from './elsewhere.ts';
import { Flecks } from './flecks.ts';
import type { CarMachine } from './machine.ts';
import { Limb } from './limb.ts';
import type { Side } from './limb.ts';
import { LivingHand } from './living.ts';
import type { Model } from './model.ts';
import { Presence } from './presence.ts';
import { Spanner } from './spanner.ts';
import { Touch, whatIs, whirl } from './touch.ts';
import type { Found } from './touch.ts';
import { NEAR_CROWDED, Ways } from './ways.ts';
import { Wiping } from './wiping.ts';
import { Work } from './work.ts';

export const DOCK: Dock = { id: 'bay_front', at: EYE.at, to: EYE.to, fov: EYE.fov, limits: { yaw: 2.4, pitch: 1.8 } };

export interface HandsOptions {
  readonly stage: Stage;
  readonly packs: { readonly bay: Model; readonly body: Model; readonly hands: Model; readonly things: Model };
  readonly player: Player;
  readonly foley: Foley;
  readonly machine: CarMachine;
  /** Parts of the body the scene draws itself, or not at all. */
  readonly leave?: ReadonlySet<string>;
  /** Doors that aren't open, as the pack calls them: `door:fr`. */
  readonly shut?: readonly string[];
  /** Doors the scene moves, and draws with everything on them. */
  readonly apart?: readonly string[];
}

export class Hands {
  readonly bay: Bay;
  readonly work: Work;
  readonly ways: Ways;
  readonly belting: Belting;
  /** For what one does without leaning over the engine. */
  readonly elsewhere: Elsewhere;
  readonly #player: Player;
  readonly #presence = new Presence();
  /** Notes of the work that have left something on a hand already. */
  #read = 0;

  constructor({ stage, packs, player, foley, machine, leave, shut, apart }: HandsOptions) {
    this.#player = player;
    this.bay = new Bay(stage, packs.bay, packs.body, leave, shut, apart);
    const metal = stage.materials.set();
    const limb = (side: Side, caught: (size: number) => void) => {
      const spanners = new Map([10, 13, 17].map((size) => [size, new Spanner(size, packs.things.geometry('spanner'), metal)]));
      return new Limb(side, new LivingHand(packs.hands, side === 'left' ? 'l' : 'r', stage.materials.set()), spanners, stage, this.bay.tris, foley, caught);
    };
    this.work = new Work(this.bay, limb, new Flecks(stage), foley, machine);
    this.elsewhere = new Elsewhere(this.work.limbs);
    this.belting = new Belting(stage, this.work, machine, player, packs.bay);
    // Whatever is nearer wins, and a bolt sits on top of what it holds.
    this.belting.free = ({ ray }) => this.work.here && this.ways.under(ray, NEAR_CROWDED) === null;
    this.ways = new Ways(player, this.work, (press) => !this.work.here || (this.belting.free(press) && this.belting.meant(press) !== null));
    this.recall();
  }

  /**
   * Reads everything anew from the rules: another game has begun or an old one was opened. A bolt
   * that is half loose is found half loose, and what is out lies in the dish.
   */
  recall(): void {
    this.work.recall();
    this.belting.recall();
    this.elsewhere.stop();
    this.#presence.hide();
    this.#show();
  }

  /**
   * Where something is that a script may point at: a bolt by its name, `alt_arm+0.1` ten centimetres
   * along the way that undoes it as the player sees it (`-` does it up), `alt_arm@30` on the circle of its handle; or `dish`, `cloth`, `alternator`, `belt`,
   * and where those two belong: `bracket`, `pulley`.
   */
  point(name: string): Vector3 | null {
    if (name === 'dish') return this.bay.dish.position.clone();
    if (name === 'cloth') return this.belting.alternator.rest.at.clone();
    if (name === 'alternator') return this.belting.alternator.flank;
    if (name === 'belt') return this.belting.spot;
    if (name === 'bracket') return this.belting.alternator.bracket;
    if (name === 'pulley') return this.belting.over;
    // Above its middle, on the side where no hose hangs in front of it: between two blades, or on one of them.
    if (name === 'fan') return this.bay.turning.get('slot:fan')!.getWorldPosition(new Vector3()).add(new Vector3(-0.05, 0.09, 0));
    const [, id = '', how, much = ''] = /^(\w+?)(?:([@+-])(-?[\d.]+))?$/.exec(name) ?? [];
    const bolt = this.work.bolts.find(({ spot }) => spot.id === id);
    if (bolt === undefined) return null;
    const [at, out] = [bolt.ring(0), bolt.out()];
    if (how === undefined) return at;
    if (how === '@') return at.addScaledVector(alongAt(out, Number(much)), 0.12);
    const ahead = at.clone().sub(this.#player.rig.eye).normalize();
    const way = out.cross(this.work.middle(bolt));
    return at.addScaledVector(way.addScaledVector(ahead, -way.dot(ahead)).normalize(), how === '+' ? Number(much) : -Number(much));
  }

  /** What is under the cursor where nothing can be worked on. */
  under(ray: Ray): Found {
    return whatIs(this.bay, ray);
  }

  /** Where a finger would get into something that goes round while the engine runs, or null. */
  whirl(ray: Ray): Vector3 | null {
    return whirl(this.bay, ray);
  }

  /** The cloth is there, and nothing lies on it. */
  wipes(ray: Ray): boolean {
    if (this.belting.alternator.place === 'cloth') return false;
    const { at, stuff } = this.under(ray);
    return this.#onCloth(at, stuff);
  }

  #onCloth(at: Vector3, stuff: Found['stuff']): boolean {
    const { x, z } = this.bay.cloth.worldToLocal(at.clone());
    return stuff === 'cloth' && Math.abs(x) < CLOTH.wide / 2 && Math.abs(z) < CLOTH.deep / 2;
  }

  /** Taps it with a finger, so that no press stays without an answer. Hands are wiped on the cloth. */
  touch(found: Found): void {
    const { work } = this;
    const wipes = this.belting.alternator.place !== 'cloth' && this.#onCloth(found.at, found.stuff);
    work.start(wipes ? new Wiping(work, found.at.clone().lerp(CLOTH.at.clone().setY(found.at.y), 0.5)) : new Touch(work, found));
  }

  /**
   * How many bolts of this kind these hands have done, which whoever keeps the game knows. It makes
   * them quicker, and from the third one on a pull may go on over other bolts. Counts on by itself.
   */
  get practice(): number {
    return this.work.done;
  }

  set practice(bolts: number) {
    this.work.done = bolts;
  }

  /** Right after `player.frame`, so the hand answers in the frame of the input. */
  frame(dt: number): void {
    const { rig } = this.#player;
    const { work } = this;
    const [here, out] = [rig.dock?.id === DOCK.id, work.out];
    if (work.here && !here) work.drop();
    work.here = here;
    this.#presence.frame(dt, rig, here);
    this.elsewhere.frame(rig);
    this.#show();
    if (out && !work.out) work.pocket();
    this.ways.frame(dt);
    this.belting.frame(dt);
  }

  #show(): void {
    const { shown, moved } = this.#presence;
    const { elsewhere, work } = this;
    // Back over the engine they are what they are there, and nothing else.
    if (shown && elsewhere.out) {
      elsewhere.stop();
      work.pocket();
    }
    work.out = shown;
    for (const limb of Object.values(work.limbs)) {
      const arm = elsewhere.arms[limb.side];
      if (arm.out) limb.show(true, arm.moved);
      else limb.show(shown, moved);
    }
  }

  step(dt: number): void {
    const { rig } = this.#player;
    this.belting.step(dt);
    this.work.step(dt);
    this.elsewhere.step(dt);
    const { notes, limb } = this.work;
    for (; this.#read < notes.length; this.#read++) smudge(limb.hand.wear, notes[this.#read]!.what);
    rig.shake.copy(this.work.push);
    if (this.work.blow > 0) rig.jolt(this.work.blow);
  }
}
