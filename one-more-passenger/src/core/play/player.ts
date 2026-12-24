import type { Command, Refusal } from '../commands.ts';
import type { Game } from '../game.ts';

/** What a player can see: the game, without the means to change it. */
export type Sight = Pick<Game, 'state' | 'bus' | 'live' | 'strain' | 'breath' | 'moment' | 'charge' | 'risk' | 'tight' | 'worth' | 'mayPullAway' | 'mood' | 'belly' | 'inside' | 'city' | 'goal' | 'wall' | 'book'>;

/**
 * Somebody who plays: a bot or a test. Asked before every step, answers with one command or none. Whatever makes them human,
 * such as a slow hand or a poor ear, is theirs to simulate, with dice of their own.
 */
export interface Player {
  readonly name: string;
  think(see: Sight): Command | null;
  /** The command did nothing. */
  refused?(c: Command, why: Refusal): void;
}

export interface PlayOpts {
  /** Length of a step in seconds. The player thinks once in each. */
  dt?: number;
  /** Give up after this many seconds of game time. */
  most?: number;
  until?: (see: Sight) => boolean;
}

export interface Played {
  /** `until` was met. */
  done: boolean;
  /** Seconds of game time that it took. */
  seconds: number;
  commands: number;
  refused: number;
}

export function play(game: Game, player: Player, { dt = 1 / 60, most = 3600, until }: PlayOpts = {}): Played {
  const begin = game.state.time;
  let commands = 0;
  let refused = 0;
  for (;;) {
    const seconds = game.state.time - begin;
    const done = until?.(game) ?? false;
    if (done || seconds >= most) return { done, seconds, commands, refused };
    const c = player.think(game);
    if (c) {
      commands++;
      const why = game.do(c);
      if (why) {
        refused++;
        player.refused?.(c, why);
      }
    }
    game.step(dt);
  }
}
