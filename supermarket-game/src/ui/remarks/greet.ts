/** Says hello to somebody: we nod and hum, they look up and answer in passing. It costs nobody any time. */
import type { Ctx } from '../../app';
import type { Voices } from '../../audio/voice/module';
import type { Verb } from '../../game/interact/verbs';
import { progressOf } from '../../sim/state/people';
import { operatedBy } from '../../sim/state/tills';

/** Seconds until they answer, and for which they look at us. */
const [ANSWER, LOOKS] = [0.42, 1.7];
/** How far we nod: a centimetre, as if a full carton had left our hands. */
const NOD = 1;
/** Ticks in which they nod: docs/architecture.md 7.3. */
const NODS = 11;

export interface Greeting {
  frame(ctx: Ctx, dt: number): void;
  reset(ctx: Ctx): void;
}

/** `answer` is called when it is their turn to speak. */
export function createGreeting(ctx: Ctx, answer: (id: number, after: number) => void): Greeting {
  /** Who was greeted on this visit. */
  const greeted = new Set<number>();
  const looking = new Map<number, number>();
  let outlined: number | null = null;

  /** At a till the key is for stepping away, whoever one looks at, and everybody there has a word with us anyway. */
  const isServing = ({ sim: { state } }: Ctx) => operatedBy(state, 0) !== null;
  /** Nor whoever is on the way out: they have had their goodbye. */
  const isLeaving = ({ sim: { state } }: Ctx, id: number) => ['leaves', 'away'].includes(state.shoppers[id]?.doing ?? '');
  const canGreet = (now: Ctx, id: number) => now.sim.state.bodies[id] !== undefined && !greeted.has(id) && !isServing(now) && !isLeaving(now, id);
  const outline = (now: Ctx, id: number | null) => {
    if (id === outlined) return;
    if (outlined !== null) now.view?.people?.highlight(outlined, false);
    if (id !== null) now.view?.people?.highlight(id, true);
    outlined = id;
  };

  const verb: Verb<'person'> = {
    id: 'person.greet',
    on: 'person',
    by: 'use',
    says: 'Greet',
    when: (now, { body }) => canGreet(now, body),
    press(now, { body }) {
      greeted.add(body);
      looking.set(body, LOOKS);
      const { voices }: { voices: Voices } = now;
      voices.let(0, 'mhm', 'greets');
      now.player.dip(NOD);
      const eye = { ...now.player.eye };
      now.view?.people?.lookAt(body, eye);
      // They nod, too, unless their hands are full of something else.
      const { bodies, tick } = now.sim.state;
      const busy = bodies[body]?.gesture;
      if (!busy || (busy.duration !== null && progressOf(busy, tick) === 1)) now.do({ type: 'body.place', body: { id: body, gesture: { kind: 'nod', start: tick, duration: NODS, target: eye } } });
      answer(body, ANSWER);
    },
  };
  ctx.player.verbs.add(verb);

  return {
    frame(now, dt) {
      const target = now.player.aim?.target;
      outline(now, target?.kind === 'person' && canGreet(now, target.body) ? target.body : null);
      for (const [id, left] of looking) {
        if (left > dt) looking.set(id, left - dt);
        else {
          looking.delete(id);
          now.view?.people?.lookAt(id, null);
        }
      }
      if (now.sim.state.tick % 600 === 0) for (const id of greeted) if (!now.sim.state.bodies[id]) greeted.delete(id);
    },
    reset(now) {
      outline(now, null);
      for (const id of looking.keys()) now.view?.people?.lookAt(id, null);
      looking.clear();
      greeted.clear();
    },
  };
}
