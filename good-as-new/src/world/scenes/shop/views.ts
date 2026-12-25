/**
 * What cars look like, made ahead of time. To make one takes much longer than a blink, so whoever has gone
 * leaves theirs behind for the next one who is dressed the same. This is the only place that makes any:
 *
 *     views.expect([['hayri'], []]);           // while nobody minds if it takes a second
 *     if (views.ready(['hayri'])) …            // now, or not yet: then one asks again in the next frame
 *     const view = views.take(['hayri']);      // now, whatever it takes
 *     views.back(view);                        // and nothing of whose it was is left on it
 */
import type { CarSpec } from '../../../sim/index.ts';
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

export class Views {
  readonly #stage: Stage;
  readonly #spec: CarSpec;
  readonly #models: CarModels;
  readonly #press: Mould;
  readonly #all = new Map<CarView, { readonly wears: string; readonly plates: Plates }>();
  readonly #free = new Set<CarView>();
  /** The graphics card is still to see these, or has seen them in the last picture. */
  #fresh: CarView[] = [];
  #drawn: CarView[] = [];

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

  ready(wears: Wears): boolean {
    if (this.#spare(wears) === undefined) this.#make(wears);
    return true;
  }

  take(wears: Wears): CarView {
    const view = this.#spare(wears) ?? this.#make(wears);
    this.#free.delete(view);
    view.root.visible = true;
    return view;
  }

  /** What is pressed on its number plates. */
  plate(view: CarView, words: string): void {
    this.#all.get(view)!.plates.words = words;
  }

  /** The rules say most of what one sees of a car, but not this. */
  back(view: CarView): void {
    for (const door of view.doors) view.open(door, 0, true);
    for (const lamp of ['brake', 'turn_l', 'turn_r', 'taxi'] as const) view.light(lamp, 0);
    view.detail = 'near';
    view.root.visible = false;
    this.#free.add(view);
  }

  #spare(wears: Wears): CarView | undefined {
    return [...this.#free].find((view) => this.#all.get(view)!.wears === wears.join());
  }

  #make(wears: Wears): CarView {
    const view = new CarView(this.#stage, this.#spec, this.#models, { wears });
    this.#all.set(view, { wears: wears.join(), plates: new Plates(this.#stage, this.#press, view) });
    this.#free.add(view);
    // For one picture it is drawn where nobody sees it. Then the graphics card knows it, too.
    view.root.position.y = DEEP;
    this.#fresh.push(view);
    return view;
  }

  /** Once for every picture, before it is drawn. */
  show(): void {
    for (const view of this.#drawn) if (this.#free.has(view)) view.root.visible = false;
    [this.#drawn, this.#fresh] = [this.#fresh, []];
  }
}
