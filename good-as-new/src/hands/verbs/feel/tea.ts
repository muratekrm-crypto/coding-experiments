/**
 * A glass of tea that somebody has put down on the car: there is one on whichever side one leans in. It shows
 * what the engine does to everything it hangs in, and nobody has to know why. How tea moves is in
 * `src/world/fx/tea.ts`.
 */
import { Vector3 } from 'three';
import { Tea } from '../../../world/fx/tea.ts';
import type { Mould } from '../../../world/render/model.ts';
import type { Stage } from '../../../world/render/stage.ts';
import type { Verbs } from '../verbs.ts';
import type { Ask } from './ask.ts';
import { ABOVE } from './kit.ts';
import { leansAt } from './place.ts';

/** Along x and z of the car: beside the dish, or on whichever wing one works over. No place there is flat enough for a saucer. */
const STANDS: Readonly<Record<string, readonly [x: number, z: number]>> = { bay_front: [0.215, -1.79], bay_left: [-0.62, -1.2], bay_right: [0.625, -0.915] };
/** Millimetres above which the glass begins to sing on the metal, and how loud for each of them. */
const [SINGS, LOUD] = [1.1, 0.02];
/** Seconds a wave is remembered. */
const FADES = 0.6;

export class TeaOnCar {
  readonly #verbs: Verbs;
  readonly #ask: Ask;
  readonly #stage: Stage;
  readonly #shelf: Mould;
  #tea: Tea | null = null;
  /** The engine it was put down for. */
  #for: ConstructorParameters<typeof Tea>[2] | null = null;
  #dock: string | null | undefined = undefined;
  #round = 0;
  /** Millimetres its skin has gone up and down just now. */
  high = 0;

  constructor(verbs: Verbs, ask: Ask, stage: Stage, shelf: Mould) {
    [this.#verbs, this.#ask, this.#stage, this.#shelf] = [verbs, ask, stage, shelf];
  }

  /** The next car with an engine like that gets the same glass, with fresh tea in it. */
  #poured(): Tea {
    const { cylinders } = this.#ask.run.spec.engine;
    if (this.#tea !== null && this.#for === cylinders) return this.#tea;
    this.#tea?.root.removeFromParent();
    this.#tea?.dispose();
    const tea = new Tea(this.#stage.materials, this.#shelf.make(), cylinders);
    tea.root.traverse((one) => { one.raycast = () => {}; });
    tea.root.name = 'tea on the car';
    tea.root.visible = false;
    this.#stage.join(tea.root, { casts: true });
    [this.#tea, this.#for] = [tea, cylinders];
    return tea;
  }

  #stands({ root }: Tea, dock: string | null): void {
    const { bench, view } = this.#verbs;
    this.#dock = dock;
    const place = STANDS[dock ?? ''];
    root.visible = place !== undefined;
    if (place === undefined) return;
    const from = new Vector3(place[0], ABOVE, place[1]).applyMatrix4(view.root.matrixWorld);
    root.position.copy(from).y -= bench.tris.cast(from, new Vector3(0, -1, 0), 1.2) ?? 0.44;
    root.updateMatrixWorld(true);
  }

  /** Where its foot is, or null when nobody leans in anywhere. */
  get at(): Vector3 | null {
    return this.#tea?.root.visible === true ? this.#tea.root.position.clone() : null;
  }

  /** It stood on the car. */
  leaves(): void {
    if (this.#tea !== null) this.#tea.root.visible = false;
  }

  /** A fresh glass, on another car. */
  recall(): void {
    this.#dock = undefined;
    this.#round = this.high = 0;
    this.#poured().level = 1;
  }

  /** Once a frame. */
  show(dt: number): void {
    const tea = this.#tea;
    if (tea === null) return;
    const dock = leansAt(this.#verbs);
    if (dock !== this.#dock) this.#stands(tea, dock);
    if (!tea.root.visible) return;
    const { now } = this.#ask;
    tea.sparse = this.#stage.quality === 'low';
    tea.step(dt, now);
    this.high = Math.max(tea.unrest, this.high * Math.exp(-dt / FADES));
    const round = Math.floor(now.crank / 2);
    if (round !== this.#round && this.high > SINGS) this.#verbs.work.foley.knock('glass', Math.min(0.08, LOUD * this.high), tea.root.position.toArray());
    this.#round = round;
  }
}
