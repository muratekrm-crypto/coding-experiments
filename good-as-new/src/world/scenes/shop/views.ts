/**
 * What cars look like, made ahead of time. Whoever has gone leaves theirs behind for the next one who is
 * dressed the same. This is the only place that makes any:
 *
 *     views.expect([['hayri'], []]);           // makes what is missing, a little with every picture
 *     if (views.ready(['hayri'], run)) …       // now, or not yet: then one asks again in the next frame
 *     const view = views.take(['hayri']);      // now, whatever it takes
 *     views.back(view);                        // and nothing of whose it was is left on it
 *
 * All the rust and dirt of another owner at once would take longer than a blink. So each time somebody asks
 * whether it is `ready`, a few parts more look like those of the car that comes.
 */
import type { Object3D } from 'three';
import type { CarRun, CarSpec, CarState } from '../../../sim/index.ts';
import type { Mould } from '../../render/model.ts';
import type { Stage } from '../../render/stage.ts';
import { atOnce } from '../../car/steps.ts';
import type { Steps } from '../../car/steps.ts';
import { CarView } from '../../car/view.ts';
import type { CarModels } from '../../car/view.ts';
import { Plates } from './plates.ts';

/** The names of what somebody has put on their car. */
export type Wears = readonly string[];

/** Metres under the street, where nobody sees a car. */
const DEEP = -60;
/** So many are there even if everybody is dressed the same: one drives out, and the next one drives in. */
const FEWEST = 2;
/** So many parts are painted in a frame. */
const PAINTED = 4;

interface Body {
  readonly wears: string;
  readonly plates: Plates;
  /** All that it is made of, and what each of it hangs on. */
  readonly whole: ReadonlyMap<Object3D, Object3D | null>;
  /** What the parts under the bonnet throw their shadows with, and what is in the cabin. */
  readonly engine: readonly Object3D[];
  readonly cabin: readonly Object3D[];
}

export class Views {
  readonly #stage: Stage;
  readonly #spec: CarSpec;
  readonly #models: CarModels;
  readonly #press: Mould;
  readonly #all = new Map<CarView, Body>();
  readonly #free = new Set<CarView>();
  /** The graphics card is still to see these, or has seen them in the last picture. */
  #fresh: CarView[] = [];
  #drawn: CarView[] = [];
  /** Somebody needs these, the first one first. */
  #orders: { readonly wears: string; readonly work: Steps<CarView> }[] = [];
  /** Whoever comes next, and what is still to be painted for them. Null if that is nothing. */
  #next: { readonly car: CarState; readonly view: CarView; work: Steps<void> | null } | null = null;

  constructor(stage: Stage, spec: CarSpec, models: CarModels, press: Mould) {
    [this.#stage, this.#spec, this.#models, this.#press] = [stage, spec, models, press];
  }

  /** One for each way to be dressed among those who come, in their order, and never fewer than two in all. */
  expect(coming: readonly Wears[]): void {
    const wanted = new Map<string, { readonly wears: Wears; much: number }>();
    coming.forEach((wears, i) => {
      const one = wanted.get(wears.join()) ?? { wears, much: 0 };
      if (one.much === 0 || i < FEWEST) one.much++;
      wanted.set(wears.join(), one);
    });
    for (const { wears, much } of wanted.values()) {
      const there = [...this.#all.values(), ...this.#orders].filter((one) => one.wears === wears.join()).length;
      for (let i = there; i < much; i++) this.#order(wears);
    }
  }

  #order(wears: Wears): void {
    this.#orders.push({ wears: wears.join(), work: this.#make(wears) });
  }

  /** The next small thing about whatever is being made. */
  #goesOn(): void {
    if (this.#orders[0]?.work.next().done === true) this.#orders.shift();
  }

  /** Asked once in every frame from the moment one knows that this car comes. */
  ready(wears: Wears, run: CarRun): boolean {
    const { car } = run;
    if (this.#next?.car !== car) {
      const view = this.#spare(wears);
      if (view === undefined) {
        if (!this.#orders.some((one) => one.wears === wears.join())) this.#order(wears);
        this.#goesOn();
        return false;
      }
      this.#next = { car, view, work: view.becoming(car) };
    }
    const next = this.#next;
    for (let i = 0; i < PAINTED && next.work !== null; i++) if (next.work.next().done === true) next.work = null;
    return next.work === null;
  }

  take(wears: Wears): CarView {
    const next = this.#next?.view;
    const view = next !== undefined && this.#all.get(next)!.wears === wears.join() ? next : this.#spare(wears) ?? this.#now(wears);
    if (view === next) this.#next = null;
    this.#free.delete(view);
    view.root.visible = true;
    return view;
  }

  /** What is pressed on its number plates. */
  plate(view: CarView, words: string): void {
    this.#all.get(view)!.plates.words = words;
  }

  /**
   * The rules say most of what one sees of a car, but not this. Whatever somebody has hung onto it goes, be it
   * a driver or a string of beads, and what still lies on a cloth or in a hand is where it belongs again.
   */
  back(view: CarView): void {
    const { whole } = this.#all.get(view)!;
    for (const [piece, on] of whole) if (piece.parent !== on) view.put(piece.name.slice(piece.name.indexOf(':') + 1), piece);
    const others: Object3D[] = [];
    view.root.traverse((one) => { if (!whole.has(one) && whole.has(one.parent!)) others.push(one); });
    for (const one of others) one.removeFromParent();
    for (const door of view.doors) view.open(door, 0, true);
    view.move('key', 0);
    view.move('steering', 0.5);
    for (const lamp of ['brake', 'turn_l', 'turn_r', 'taxi', 'radio'] as const) view.light(lamp, 0);
    view.detail = 'near';
    view.root.visible = false;
    this.#free.add(view);
  }

  #spare(wears: Wears): CarView | undefined {
    return [...this.#free].find((view) => this.#all.get(view)!.wears === wears.join());
  }

  /** One that nobody has time to wait for, even if somebody is at it. */
  #now(wears: Wears): CarView {
    const order = this.#orders.find((one) => one.wears === wears.join());
    this.#orders = this.#orders.filter((one) => one !== order);
    return atOnce(order?.work ?? this.#make(wears));
  }

  *#make(wears: Wears): Steps<CarView> {
    const view = yield* CarView.inSteps(this.#stage, this.#spec, this.#models, { wears });
    yield;
    const plates = new Plates(this.#stage, this.#press, view);
    const whole = new Map<Object3D, Object3D | null>();
    view.root.traverse((one) => whole.set(one, one.parent));
    const { bay, cabin } = this.#models;
    const shades = (of: Mould | undefined) => view.root.children.filter(({ name, visible }) => visible && of !== undefined && name.startsWith(of.pack.name) && name.endsWith('shade'));
    this.#all.set(view, { wears: wears.join(), plates, whole, engine: shades(bay), cabin: shades(cabin) });
    this.#free.add(view);
    // For one picture it is drawn where nobody sees it. Then the graphics card knows it, too.
    view.root.position.y = DEEP;
    this.#fresh.push(view);
    return view;
  }

  /**
   * Once for every picture, before it is drawn. The shadows that the parts of an engine throw on each other cost
   * more than all the others of a car. Nobody misses them under a shut bonnet. The smallest computers do without
   * them, and without those in the cabin.
   */
  show(): void {
    for (const [view, { engine, cabin }] of this.#all) {
      const inside = view.detail === 'near' && this.#stage.quality !== 'low';
      for (const shade of engine) shade.visible = inside && view.isOpen('bonnet') > 0;
      for (const shade of cabin) shade.visible = inside;
    }
    this.#goesOn();
    for (const view of this.#drawn) if (this.#free.has(view)) view.root.visible = false;
    [this.#drawn, this.#fresh] = [this.#fresh, []];
  }
}
