/**
 * Everything the hands find out with, put together: whoever has the hands on a car (`Verbs`) gives them these
 * as well, tells them what the engine sounds like, and lets them lay on the picture what they do to it.
 */
import type { AudioGraph } from '../../audio/graph.ts';
import type { Signals } from '../../sim/index.ts';
import type { Mould } from '../../world/render/model.ts';
import type { Stage } from '../../world/render/stage.ts';
import type { Model } from '../model.ts';
import { Ask } from './feel/ask.ts';
import { Head } from './feel/head.ts';
import { Kit } from './feel/kit.ts';
import * as made from './feel/made.ts';
import { Lines } from './feel/lines.ts';
import { OnTop } from './feel/on-top.ts';
import { pales } from './feel/strains.ts';
import { TeaOnCar } from './feel/tea.ts';
import { Vessel, packed } from './feel/vessel.ts';
import type { VesselSpec, VesselVerb } from './feel/vessel.ts';
import { Listening } from './listen.ts';
import { POURED, Pouring } from './pour.ts';
import { Cleaning, SQUEEZED, Soaping } from './spray.ts';
import { Revving } from './start.ts';
import { Touching } from './touch.ts';
import { Tuning } from './tune.ts';
import type { Verb } from './verb.ts';
import type { Verbs } from './verbs.ts';

export interface SensesOptions {
  readonly verbs: Verbs;
  readonly stage: Stage;
  /** The pack `tools`. */
  readonly tools: Model;
  /** The same pack as `Models.load` gives it, for what moves by itself. Wait for `sparing` (`src/world/fx/sparse.ts`) first. */
  readonly shelf: Mould;
  readonly graph: AudioGraph;
}

export class Senses implements Verb {
  readonly id = 'senses';
  readonly ask: Ask;
  readonly kit: Kit;
  readonly head: Head;
  readonly #verbs: Verbs;
  readonly #top: OnTop;
  readonly tea: TeaOnCar;
  readonly #listening: Listening;
  readonly #tuning: Tuning;
  readonly bottles: readonly VesselVerb[];
  /** Seconds this picture comes after the last one. */
  #dt = 0;

  constructor({ verbs, stage, tools, shelf, graph }: SensesOptions) {
    this.#verbs = verbs;
    this.ask = new Ask(verbs.rules);
    this.head = new Head(verbs.player, stage, verbs.work);
    // Whoever comes first is the last to have a turn: by then everybody has said where they want the head.
    verbs.add(this.head);
    this.#top = new OnTop(verbs);
    this.kit = new Kit(verbs, stage, tools, this.head);
    const { ask, kit, head } = this;
    this.#listening = new Listening({ verbs, ask, kit, head, stage, tools, graph, top: this.#top });
    const vessel = (spec: VesselSpec, looks = packed(tools, kit, spec.name)) => new Vessel(verbs, kit, stage, spec, looks);
    const like = kit.gripOf('soapy_water');
    const { water_bottle, oil_can, coolant, petrol } = POURED;
    const { soapy_water, cleaner } = SQUEEZED;
    this.bottles = [
      ...[vessel(water_bottle), vessel(oil_can), vessel(coolant, made.coolant(like)), vessel(petrol, made.petrol(like))].map((one) => new Pouring(verbs, kit, one, ask)),
      new Soaping(verbs, kit, vessel(soapy_water), ask, stage), new Cleaning(verbs, kit, vessel(cleaner, made.cleaner(like)), ask),
    ];
    for (const bottle of this.bottles) verbs.add(bottle);
    const lines = new Lines(verbs);
    verbs.add(new Touching(verbs, ask, this.kit, this.#top, head, lines));
    const setting = { verbs, ask, kit, top: this.#top, head, lines };
    this.#tuning = new Tuning(setting);
    verbs.add(this.#tuning);
    verbs.add(new Revving(setting));
    this.tea = new TeaOnCar(verbs, ask, stage, shelf);
    verbs.add(kit);
    verbs.add(this.#listening);
    // And this one is the first, so that nobody asks about a moment or a car that is over.
    verbs.add(this);
  }

  /** Nothing is done with all of them at once. */
  grab(): null {
    return null;
  }

  /** What each of them knows of a car it forgets by itself. */
  leaves(): void {
    this.tea.leaves();
  }

  /** Another car, or the same one from a save. The others have their turn after this one. */
  recall(): void {
    this.ask.recall();
    this.tea.recall();
  }

  frame(dt: number): void {
    this.#dt = dt;
  }

  step(): void {
    this.ask.step();
  }

  show(): void {
    const dt = this.#dt;
    this.#tuning.show();
    this.#top.show();
    pales(this.#verbs.work);
    this.kit.shows(dt);
    for (const bottle of this.bottles) bottle.shows(dt);
    this.tea.show(dt);
  }

  /** With the engine's own voice, every frame. */
  hear(signals: Signals): void {
    this.#listening.hear(signals);
  }
}
