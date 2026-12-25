/**
 * The game, with the director listening in. The shop in words sends its commands through here as if it
 * were alone. What people say and how they come and go it never hears of: that is played now, and not
 * told.
 */
import type { Command, Content, Game, GameEvent, GameState } from '../../src/sim/index.ts';

/** What scenes tell better. The shop has a sentence of its own for each of these. */
const PLAYED: ReadonlySet<GameEvent['type']> = new Set<GameEvent['type']>([
  'line.said', 'job.handed', 'job.left', 'day.arrives', 'day.gone', 'day.quiet', 'day.waits', 'day.across', 'day.overnight', 'day.stays', 'day.closed', 'gap.day', 'echo.thanks', 'echo.heard', 'street.morning', 'cylinder.back', 'fluid.runs',
]);

export class Overheard implements Game {
  readonly #game: Game;
  readonly #hears: (events: GameEvent[]) => void;
  readonly #spends: (command: Command) => void;
  #kept: GameEvent[] = [];

  constructor(game: Game, hears: (events: GameEvent[]) => void, spends: (command: Command) => void) {
    this.#game = game;
    this.#hears = hears;
    this.#spends = spends;
  }

  get state(): GameState { return this.#game.state; }
  get content(): Content { return this.#game.content; }
  save(): string { return this.#game.save(); }

  dispatch(command: Command): void {
    this.#game.dispatch(command);
    this.#listen();
    this.#spends(command);
  }

  tick(seconds: number): void {
    this.#game.tick(seconds);
    this.#listen();
  }

  drain(): GameEvent[] { return this.#kept.splice(0); }

  #listen(): void {
    const events = this.#game.drain();
    if (events.length === 0) return;
    this.#hears(events);
    this.#kept.push(...events.filter(({ type }) => !PLAYED.has(type)));
  }
}
