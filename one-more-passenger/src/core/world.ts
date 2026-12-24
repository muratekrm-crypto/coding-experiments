import { Rng } from '../engine/rng.ts';
import type { Act } from './acts/act.ts';
import type { GameEvent } from './events.ts';
import { look, type Live } from './live.ts';
import type { Rulebook } from './rulebook.ts';
import type { Bus, GameState } from './state.ts';

/** What every rule gets: the state, the data, and a way to tell what happened. One for each running game. */
export class World {
  /** Events wait here until the step is over, so that listeners always see a finished state. */
  readonly outbox: GameEvent[] = [];
  /** The acts that have begun, oldest first. The last one is being played. */
  acts: readonly Act[] = [];
  private readonly lives: (Live | undefined)[] = [];

  constructor(
    readonly book: Rulebook,
    readonly state: GameState,
  ) {
    this.sync();
  }

  /** After the act has changed. */
  sync(): void {
    this.acts = this.book.acts.slice(0, this.book.acts.findIndex((a) => a.id === this.state.act) + 1);
    this.lives.length = 0;
  }

  get act(): Act {
    return this.acts[this.acts.length - 1]!;
  }

  layer<S extends object>(act: Act<S>): S {
    return this.state.layers[act.id] as S;
  }

  /** The numbers of a bus as they are now. */
  live(bus: Bus): Live {
    return (this.lives[bus.level] ??= look(this, bus));
  }

  /** Something that the numbers of this bus (or of every bus) hang on has changed. A bus inside it lives by its fares, and feels it as well. */
  touch(bus?: Bus): void {
    this.lives.length = Math.min(this.lives.length, bus?.level ?? 0);
  }

  /** The bus under the player's hand. */
  get focus(): Bus {
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const act = this.acts[i]!;
      const bus = act.focus?.(this.layer(act));
      if (bus) return bus;
    }
    return this.state.bus;
  }

  eachBus(fn: (bus: Bus) => void): void {
    fn(this.state.bus);
    for (const act of this.acts) {
      const there = (): readonly Bus[] => act.buses?.(this.layer(act)) ?? [];
      // One bus may take the next one with it when it bursts.
      for (const bus of [...there()]) if (there().includes(bus)) fn(bus);
    }
  }

  emit(e: GameEvent): void {
    this.outbox.push(e);
  }

  /** Dice for who comes along. Never for what happens to the bus. */
  random<T>(draw: (rng: Rng) => T): T {
    const rng = Rng.from(this.state.rng);
    const x = draw(rng);
    this.state.rng = rng.state;
    return x;
  }
}
