/** Everybody who can be seen. This file keeps them; how they move joins it here. */
import type { Loss } from '../state/money';
import type { Body } from '../state/people';
import { inHandsOf } from '../state/stats';
import { DONE, refuse, type SimContext, type SimSystem } from '../types';
import { putEverythingDown } from './cartons';
import { loseGoods } from './money';

declare module '../types' {
  interface WorldState {
    /** By number. The player is not among them. */
    bodies: Record<number, Body>;
  }
  interface CommandMap {
    /** Puts somebody somewhere, or changes who is there already. Only for tests, stages and pictures. */
    'body.place': { body: Partial<Body> };
    /** Only for tests, stages and pictures. Systems call removeBody(). */
    'body.remove': { id: number };
  }
  interface ResultMap {
    'body.place': { id: number };
  }
}

/** An adult of middle height who stands and waits. */
const SOMEBODY: Omit<Body, 'id'> = {
  role: 'shopper',
  person: null,
  look: 'somebody',
  x: 0,
  z: 0,
  heading: 0,
  speed: 0,
  gait: 'stand',
  course: 0,
  pace: 1.25,
  waitsFor: null,
  radius: 0.28,
  height: 1.7,
  eye: 1.58,
  gesture: null,
  hands: { left: null, right: null },
  mood: 0,
};

export function addBody(c: SimContext, body: Partial<Omit<Body, 'id'>>): Body {
  const added: Body = { ...SOMEBODY, hands: { ...SOMEBODY.hands }, ...body, id: c.newId() };
  c.state.bodies[added.id] = added;
  return added;
}

/**
 * Takes somebody out of the world. Cartons stay behind, on the floor beside where they stood; goods that were not paid
 * for are lost, and `why` says how. What is in a bag is theirs.
 */
export function removeBody(c: SimContext, id: number, why: Loss = 'stolen'): void {
  const body = c.state.bodies[id];
  if (!body) return;
  putEverythingDown(c, id);
  const unpaid = inHandsOf(body.hands);
  delete c.state.bodies[id];
  delete c.state.walking.walks[id];
  for (const product of new Set(unpaid)) loseGoods(c, product, unpaid.filter((one) => one === product).length, why, id);
}

export const bodies: SimSystem = {
  id: 'bodies',
  part: 'movement',

  init(c) {
    c.state.bodies = {};
  },

  commands: {
    'body.place'(c, { body }) {
      if (body.id === undefined) return { ok: true, id: addBody(c, body).id };
      const known = c.state.bodies[body.id];
      if (!known) return refuse('bad_value');
      Object.assign(known, body);
      // Somebody who was put somewhere has nowhere to go.
      if (body.x !== undefined || body.z !== undefined) delete c.state.walking.walks[known.id];
      return { ok: true, id: known.id };
    },
    'body.remove'(c, { id }) {
      if (!c.state.bodies[id]) return refuse('bad_value');
      removeBody(c, id);
      return DONE;
    },
  },
};
