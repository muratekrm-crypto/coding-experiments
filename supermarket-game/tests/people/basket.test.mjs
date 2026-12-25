/** A basket on an arm hangs outside of whatever its owner wears, whoever that is and whatever they do. */
import { expect, it } from 'vitest';
import { describeOnce } from '../lib/once.mjs';
import { insideOf } from './baskets.mjs';
import { cast, rehearse } from './troupe.mjs';

const EVERYBODY = Object.keys(cast.people).filter((name) => name !== 'skeleton');
/** Metres that a corner of it may brush the cloth, for a moment and as a rule. The arms of small children are short, and their skirts wide. */
const BRUSHES = 0.08;
const TOUCHES = 0.02;

describeOnce('a basket on an arm', ['src/render/people', 'src/data/specs/people', 'public/packs/people.wasm', 'tests/people', 'tests/till/faces.mjs'], () => {
  // Boards of all heights, a walk in circles, and turns on the spot.
  it.each(EVERYBODY.flatMap((look) => [['shelf', 24], ['eight', 8], ['legs', 12]].map(([scene, seconds]) => [look, scene, seconds])))('of %s hangs outside the coat (%s)', (look, scene, seconds) => {
    const play = rehearse(scene, { look, carries: 'basket', speed: 1.2 }, { fps: 15 });
    let [worst, inside, pictures] = [0, 0, 0];
    play.advance(seconds, (actor, _, id) => {
      const { deepest } = insideOf(id);
      worst = Math.max(worst, deepest);
      pictures++;
      if (deepest > TOUCHES) inside++;
    });
    expect(worst).toBeLessThan(BRUSHES);
    expect(inside / pictures).toBeLessThan(look.startsWith('child') ? 0.2 : 0.12);
  });
});
