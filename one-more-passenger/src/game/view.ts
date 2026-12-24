import { emptyBus } from '../core/boarding.ts';
import type { Game } from '../core/index.ts';
import { KIT } from '../core/data/act3.ts';

type Live = ReturnType<Game['live']>;
type Bus = Game['bus'];

/** Such a small bus is there in the picture before the rules have one: as large as any other of its kind. */
const ROOM = [34, 34, 28] as const;

/**
 * The same game, looked at from the bus of one level: `bus`, and whatever is asked without one (`live()`, `strain()`, `worth`, `mood`,
 * `charge` …), means that one, wherever the hand is. 0 = the one in the street. So one and the same crowd, stage and hand play every level.
 *
 * Only for looking: commands go to the game itself, and to the bus under the hand.
 */
export function viewOf(game: Game, level: number): Game {
  const none: Bus = { ...emptyBus(level), phase: 'ride', since: 99 };
  const deck = (): Bus | null => (level === 0 ? game.state.bus : (game.inside?.buses[level - 1]?.bus ?? null));
  const view: Game = Object.create(game, {
    bus: { get: () => deck() ?? none },
    // These two are kept from one step to the next, by the game itself.
    inside: { get: () => game.inside },
    city: { get: () => game.city },
    belly: { get: () => (level === 0 ? game.belly : null) },
  }) as Game;
  if (level === 0) return view;
  // A small bus has the parts that it was built with, and not those of the wall.
  const kit = KIT.decks[level - 1]!.parts;
  const state = Object.create(game.state, { parts: { value: kit } }) as Game['state'];
  const { sheet } = game.live(game.state.bus);
  const stub: Live = { sheet: { ...sheet, room: ROOM[level]! }, openings: KIT.openings, people: 0, load: 0, fill: 0, packed: 0, dead: {}, unit: 1, tired: 9, crowd: 0, swing: 0, effects: [] };
  const live = (bus: Bus = view.bus): Live => (bus === none ? stub : game.live(bus));
  return Object.defineProperties(view, {
    state: { value: state },
    live: { value: live },
    strain: { value: (bus: Bus = view.bus) => (bus === none ? 0 : game.strain(bus)) },
  });
}
