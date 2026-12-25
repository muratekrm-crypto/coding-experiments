/**
 * What cars look like, made ahead of time. To make one takes much longer than a blink, so whoever has gone
 * leaves theirs behind for the next one who is dressed the same. This is the only place that makes any:
 *
 *     views.expect([['hayri'], []]);           // while nobody minds if it takes a second
 *     if (views.ready(['hayri'], run)) …       // now, or not yet: then one asks again in the next frame
 *     const view = views.take(['hayri']);      // now, whatever it takes
 *     views.back(view);                        // and nothing of whose it was is left on it
 *
 * All the rust and dirt of another owner at once would take longer than a blink, too. So each time somebody asks
 * whether it is `ready`, a few parts more look like those of the car that comes.
 */
import type { Object3D } from 'three';
import { signals } from '../../../sim/index.ts';
import type { CarRun, CarSpec, CarState } from '../../../sim/index.ts';
import type { Mould } from '../../render/model.ts';
import type { Stage } from '../../render/stage.ts';
import { CarView } from '../../car/view.ts';
import type { CarModels } from '../../car/view.ts';
import { Plates } from './plates.ts';

/** The names of what somebody has put on their car. */
export type Wears = readonly string[];

/** Metres under the street, where nobody sees a car. */
const DEEP = -60;
/** So many are there even if everybody is dressed the same: one drives out, and the next one drives in. */
const FEWEST = 2;
/** `CarView.update` looks at ten parts and paints two. After so many times it has painted all of them, and so many go into a frame. */
const ROUNDS = { all: 400, frame: 2 } as const;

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
  /** Whoever comes next, and how much of them is still to be painted. */
  #next: { readonly car: CarState; readonly view: CarView; left: number } | null = null;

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
      const there = [...this.#all.values()].filter((one) => one.wears === wears.join()).length;
      for (let i = there; i < much; i++) this.#make(wears);
    }
  }

  /** Asked once in every frame from the moment one knows that this car comes. */
  ready(wears: Wears, run: CarRun): boolean {
    if (this.#next?.car !== run.car) this.#next = { car: run.car, view: this.#spare(wears) ?? this.#make(wears), left: ROUNDS.all };
    const { view } = this.#next;
    view.detail = 'far';
    for (let i = 0; i < ROUNDS.frame && this.#next.left > 0; i++, this.#next.left--) view.update(run.car, signals(run), 1 / 60);
    return this.#next.left === 0;
  }

  take(wears: Wears): CarView {
    const next = this.#next?.view;
    const view = next !== undefined && this.#all.get(next)!.wears === wears.join() ? next : this.#spare(wears) ?? this.#make(wears);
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

  #make(wears: Wears): CarView {
    const view = new CarView(this.#stage, this.#spec, this.#models, { wears });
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
    for (const view of this.#drawn) if (this.#free.has(view)) view.root.visible = false;
    [this.#drawn, this.#fresh] = [this.#fresh, []];
  }
}
