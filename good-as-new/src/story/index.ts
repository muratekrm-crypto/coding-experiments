/**
 * Plays scenes. The data is in `src/content/story`, the page on how to write one is docs/story.md.
 *
 *     const director = new Director(game, slice, told);
 *     director.hear(game.drain());                      // and what you do besides: `you.*`
 *     director.tick(dt, signals);                       // as often as you like
 *     for (const one of director.people) …              // who does what, where, and says what
 *     for (const order of director.orders()) …          // commandsOf(order, game.state)
 */
export { BEAT, Director } from './director.ts';
export type { Beat, Intent } from './director.ts';
export type { Speech, Story } from './state.ts';
export { commandOf } from './orders.ts';
