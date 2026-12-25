/**
 * Gives every stranger a face, as soon as they are there. It is kept with the game, so that everybody still looks the same
 * when it is loaded in the middle of the day. What somebody wears is chosen where they are drawn: src/render/people/looks.ts.
 */
import type { KindId } from '../../data/kinds';
import { strangers } from '../../data/strangers';
import { random } from '../../shared/rng';
import { meet, type FacesState } from '../state/faces';
import type { SimSystem } from '../types';

declare module '../types' {
  interface WorldState {
    faces: FacesState;
  }
}

/** `pensioner-81235` is one of the pensioners. */
const kindOf = (look: string) => look.slice(0, Math.max(0, look.indexOf('-')));

export const faces: SimSystem = {
  id: 'faces',
  part: 'statistics',

  init(c) {
    c.state.faces = { of: {}, seen: [] };
  },

  tick(c) {
    const { bodies, faces: known } = c.state;
    for (const id in known.of) if (!(id in bodies)) delete known.of[id];
    for (const id in bodies) {
      const { person, look } = bodies[id] as (typeof bodies)[number];
      if (id in known.of || person !== null) continue;
      const among = strangers[kindOf(look) as KindId] as readonly string[] | undefined;
      if (among) meet(known, Number(id), among, () => random(c.rng()));
    }
  },
};
