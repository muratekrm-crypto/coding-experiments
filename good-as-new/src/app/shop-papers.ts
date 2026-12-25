/** What the shop wants from the frame beyond its papers: the slice has an end, and after it the shutter with the name on it. */
import { LAST } from '../content/words/you.ts';
import type { Shop } from '../world/scenes/shop.ts';
import type { Visiting } from '../world/scenes/shop/visit/visiting.ts';
import type { App } from './app.ts';
import type { Errands } from './scene.ts';

/** Seconds after the last shutter: the street goes dark, somebody clears his throat outside, and that was it. */
const [SAYS, ENDS] = [11, 18] as const;

export class ShopPapers implements Errands {
  readonly #app: App;
  #over = 0;
  readonly away = false;

  constructor(app: App) {
    this.#app = app;
  }

  play(): void {
    this.#over = 0;
  }

  step(dt: number): void {
    const visit = (this.#app.picture!.scene as Shop).part('visit') as Visiting | undefined;
    if (visit?.evening?.over !== true || this.#over > ENDS) return;
    const before = this.#over;
    this.#over += dt;
    if (before <= SAYS && this.#over > SAYS) this.#app.ui.subtitles.say({ who: 'street', name: '', text: LAST, seconds: ENDS - SAYS });
    if (this.#over > ENDS) void this.#ends();
  }

  behind(): void {}

  /** Whoever goes on from here goes on with the last evening, and not with a dark shop in which nothing happens any more. */
  async #ends(): Promise<void> {
    await this.#app.rest(false);
    await this.#app.ui.title(true);
  }
}
