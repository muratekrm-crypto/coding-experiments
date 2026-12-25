/**
 * Work takes its minutes, and the rules count them. Whoever only sits there and looks uses none up, and it would
 * be morning for ever. So after a while the hands of the clock go on by themselves: whoever is expected comes,
 * whoever has waited enough goes home, and in the evening somebody pulls the shutter down.
 */
import type { Game, GameEvent } from '../../../../sim/index.ts';

/** Seconds in which nothing is done before that begins: looking at an engine for two minutes is work as well. */
const THINKS = 120;
/** From then on so many minutes go by at once, every so many seconds, and more of them once nobody seems to be there at all. */
const [EVERY, MINUTES, AWAY, MORE] = [12, 5, 300, 15] as const;
/** What a hand does, or a mouth. */
const DONE = /^(?:bolt|part|patch|fluid|region|tool|act|job)\.|^(?:car\.observed|echo\.answered|day\.greet)$/;

export class Hours {
  readonly #game: () => Game;
  #still = 0;
  #next = 0;

  constructor(game: () => Game) {
    this.#game = game;
  }

  hear({ type }: GameEvent): void {
    if (DONE.test(type)) this.#still = 0;
  }

  step(dt: number): void {
    const game = this.#game();
    if (game.state.days.stage !== 'open') this.#still = 0;
    this.#still += dt;
    if (this.#still < THINKS || (this.#next -= dt) > 0) return;
    this.#next = EVERY;
    game.dispatch({ type: 'clock.wait', minutes: this.#still < AWAY ? MINUTES : MORE });
  }
}
