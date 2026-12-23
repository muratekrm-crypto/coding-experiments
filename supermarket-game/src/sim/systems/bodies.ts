/** Everybody who can be seen. This file keeps them; how they move joins it here. */
import type { Body } from '../state/people';
import { DONE, refuse, type SimContext, type SimSystem } from '../types';

declare module '../types' {
  interface WorldState {
    /** By number. The player is not among them. */
    bodies: Record<number, Body>;
  }
  interface CommandMap {
    /** Puts somebody somewhere, or changes who is there already. Only for tests, stages and pictures. */
    'body.place': { body: Partial<Body> };
    /** Only for tests, stages and pictures. */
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

export function removeBody(c: SimContext, id: number): void {
  delete c.state.bodies[id];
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
      return { ok: true, id: known.id };
    },
    'body.remove'(c, { id }) {
      if (!c.state.bodies[id]) return refuse('bad_value');
      removeBody(c, id);
      return DONE;
    },
  },
};
