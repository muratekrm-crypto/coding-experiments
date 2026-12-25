/**
 * Talking and listening. `act.ts` puts the shapes of the voice into the face; this is everything
 * round the mouth. Heads and hands are a little ahead of the word they belong to: whoever nods with
 * it is late.
 */
import { clip } from './actor.ts';
import type { Actor, Clip, Script } from './actor.ts';
import { other, to } from './basics.ts';
import type { SpotName } from './spots.ts';

/** Poses that a movement is seen before the syllable is heard. */
const AHEAD = 1.6;
/** A syllable that counts. */
const STRONG = 0.55;

/** What a free hand says while the mouth talks. Which one: it depends on whoever speaks, and then on chance. */
const TALKING: Readonly<Record<string, readonly SpotName[]>> = {
  sabri: ['before_belly', 'flat'], hayri: ['bunch', 'finger_up', 'before_belly'], fikret: ['show', 'wide_open', 'bunch', 'thumb_back', 'show'],
};
const ANY: readonly SpotName[] = ['show', 'before_belly', 'bunch', 'finger_up'];

/** Goes along with whatever is being said, for as long as it lasts. */
const talks: Clip = clip([], function* (a) {
  a.strict = true;
  const { voice } = a.stage;
  const line = voice?.now ?? null;
  if (voice === null || line === null) return;
  const { hands, nods, size } = a.manner;
  const lies = a.stage.feels === 'lying';
  const beats = line.beats.filter(({ stress }) => stress > 0.25);
  const most = Math.max(0.01, ...beats.map(({ stress }) => stress));
  // Whoever is about to lie is still for a moment: he checks whether it holds.
  if (lies) yield 2;
  const side = a.right;
  let next = 0;
  let up: SpotName | null = null;
  let strong = 0;
  a.look(line.seconds > 1.6 && a.odds(0.7) ? a.pick(['nothing', 'left', 'floor']) : 'you');
  if (!lies) a.bend({ chest: [2.5, 0, 0], neck: [-2, 0, 0], head: [2, 0, to(side) * -3] }, { over: 4 });
  while (voice.now === line && a.on) {
    const t = voice.clock * 12;
    while (next < beats.length && (beats[next] as { at: number }).at * 12 - AHEAD <= t + 0.5) {
      const { stress, at } = beats[next] as (typeof beats)[number];
      const much = stress / most;
      next++;
      const last = next === beats.length;
      if (much < STRONG && !last) {
        a.hit({ head: [-2.4 * nods * much, 0, 0] }, { long: 0.8 });
        continue;
      }
      strong++;
      a.look('you');
      // A nod that goes down before the word and comes up with it; every other one leans to a side.
      const lean = a.pick([0, 0, 4, -4]);
      a.hit({ head: [-7.5 * nods * much, lean, lean * 0.7], neck: [-3 * nods * much, 0, 0], brows: [0.5 * much, 0.6 * much], chest: [-1.5 * nods * much, 0, 0] }, { long: 1.3 });
      if (lies || !a.free(side)) {
        // Hands that hold something talk with it.
        if (!lies) a.hit(side === 'r' ? { hand_r: [0, -2.5 * hands, 2 * hands, 0, 6, 0] } : { hand_l: [0, -2.5 * hands, 2 * hands, 0, 6, 0] }, { long: 1.2 });
        continue;
      }
      const left = line.seconds * 12 - at * 12;
      if (up === null && left > 8 && a.odds(hands)) {
        up = a.pick(TALKING[a.stage.name] ?? ANY);
        a.hand(side, up, { over: 4.5, how: 'wind' });
        if (hands * size > 0.95 && a.odds(0.45) && a.free(other(side))) a.hand(other(side), up === 'show' ? 'show' : 'before_belly', { over: 5.5, how: 'wind', at: 1 });
        a.bend({ shoulders: side === 'r' ? [0.8, 0, 0] : [0, 0.8, 0], chest: [2, to(side) * a.between(2, 6), to(side) * -2] }, { over: 5 });
      } else if (up !== null && a.odds(0.35 * hands) && left > 10) {
        up = a.pick(TALKING[a.stage.name] ?? ANY);
        a.hand(side, up, { over: 4 });
      } else if (up !== null) {
        const beat = [1.5, -4.5 * much * hands, 2.5 * hands, 0, 9 * much, 0] as const;
        a.hit(side === 'r' ? { hand_r: beat } : { hand_l: beat }, { long: 1.2 });
      }
      if (strong % 3 === 2 && a.odds(0.5)) a.glance(a.pick(['nothing', 'car.bonnet', 'floor']), 5);
    }
    yield 1;
  }
  // The last word stays in the face for a moment, and he looks whether it has arrived.
  a.look('you');
  if (lies) {
    a.hit({ head: [-4, 0, 0] });
    yield 5;
    a.hit({ head: [-4, 0, 0] });
    a.glance('floor', 6);
  } else a.bend({ head: [2, 0, a.pick([-4, 4])], neck: [0, 0, 0], chest: [0, 0, 0] }, { over: 5 });
  yield* a.hold(9);
});

/** Somebody else is talking. It is as much work as talking: a head that is lent, and small signs that it goes in. */
const listens: Clip = clip(['body', 'eyes', 'face'], function* (a, { at = 'you' }) {
  const { name } = a.stage;
  a.look(at);
  a.feel('listening', 7);
  const aside = a.pick([1, -1]);
  a.weight(aside > 0 ? 'r' : 'l');
  a.bend({ hips: [-3, 0, 0], waist: [-4, 0, aside * 2], chest: [-3, aside * 4, 0], head: [-1, aside * -4, aside * 5] }, { over: 8, lead: 'head' });
  yield* a.hold(a.between(10, 22));
  while (a.on) yield* (LISTENING[name] ?? goes_along)(a, aside);
});

/** He agrees early, often, and with his whole neck: whoever listens like this has nobody at home who talks. */
function* hayri(a: Actor, aside: number): Script {
  const what = a.luck();
  if (what < 0.5) {
    for (let i = 0; i < a.pick([2, 3, 3]); i++) {
      const less = 1 / (1 + i * 0.3);
      a.hit({ head: [-16 * less, 0, 0], neck: [-9 * less, 0, 0], chest: [-3 * less, 0, 0] }, { long: 1.5 });
      yield 4.5;
    }
  } else if (what < 0.75) {
    // Forms the word with you.
    a.mien({ brows: [0.4, 0.45], knit: [-0.3, -0.3] }, { over: 3 });
    for (const shape of ['small', 'open', 'small', 'closed'] as const) {
      a.mouth(shape);
      yield 2;
    }
    a.mouth(null);
    a.mien({ brows: [0, 0], knit: [0, 0] }, { over: 6 });
  } else {
    a.bend({ waist: [-13, 0, aside * 3], chest: [-9, aside * 6, 0], neck: [-5, 0, 0], head: [9, 0, -aside * 13] }, { over: 7, lead: 'head' });
    yield* a.hold(a.between(12, 20));
    a.bend({ waist: [-4, 0, aside * 2], chest: [-3, aside * 4, 0], neck: [0, 0, 0], head: [-1, 0, aside * 5] }, { over: 10 });
  }
  yield* a.hold(a.between(16, 46));
}

/** He has heard this one before, and waits for the place where it gets expensive. */
function* fikret(a: Actor, aside: number): Script {
  const what = a.luck();
  if (what < 0.3) {
    // The chin goes up slowly: go on, go on.
    a.bend({ chest: [3, aside * -8, 0], neck: [4, 0, 0], head: [8, aside * 10, aside * -6] }, { over: 8 });
    a.mien({ lids: [-0.35, -0.2], brows: [-0.2, 0.5] }, { over: 6 });
    yield* a.hold(a.between(16, 30));
    a.bend({ chest: [-2, aside * 3, 0], neck: [0, 0, 0], head: [0, 0, aside * 5] }, { over: 8 });
    a.mien({ lids: [0, 0], brows: [0, 0] }, { over: 6 });
  } else if (what < 0.55) {
    a.glance('car.bonnet', 9);
    yield 4;
    a.mien({ brows: [0.2, 0.8] }, { over: 3 });
    yield 7;
    a.mien({ brows: [0, 0] }, { over: 5 });
  } else if (what < 0.8) {
    // Something between his teeth.
    for (let i = 0; i < 5; i++) {
      a.hit({ jaw: [i % 2 === 0 ? 4 : 2], cheeks: [0.25, 0.1] }, { long: 1.2 });
      yield 2.5;
    }
  } else {
    a.hit({ head: [7, 0, 0], brows: [0.6, 0.7] }, { long: 1.6 });
    yield 5;
  }
  yield* a.hold(a.between(18, 50));
}

/** He can't hear a word. He reads it from the mouth, so the eyes never leave it, and hardly anything else moves. */
function* sabri(a: Actor, aside: number): Script {
  if (a.odds(0.3) && a.free(a.right)) {
    a.hand(a.right, 'behind_ear', { over: 9 });
    a.bend({ waist: [-8, 0, 0], chest: [-6, aside * 5, 0], head: [2, aside * 14, aside * 8] }, { over: 9, lead: 'head' });
    yield* a.hold(a.between(24, 40));
    a.hand(a.right, null, { over: 9 });
    a.bend({ waist: [-4, 0, 0], chest: [-3, aside * 4, 0], head: [-1, 0, aside * 5] }, { over: 9 });
  } else if (a.odds(0.5)) {
    // Once, and only when he has understood.
    a.bend({ head: [-9, 0, 0], neck: [-3, 0, 0] }, { over: 5 });
    a.mien({ lids: [-0.7, -0.7] }, { over: 5 });
    yield 8;
    a.bend({ head: [0, 0, aside * 4], neck: [0, 0, 0] }, { over: 7 });
    a.mien({ lids: [0, 0] }, { over: 5 });
  }
  yield* a.hold(a.between(36, 80));
}

function* goes_along(a: Actor, aside: number): Script {
  if (a.odds(0.6)) {
    for (let i = 0; i < a.pick([1, 2, 2]); i++) {
      a.hit({ head: [-13, 0, 0], neck: [-6, 0, 0] }, { long: 1.6 });
      yield 5;
    }
  } else a.bend({ head: [a.between(-2, 3), a.between(-5, 5), aside * a.between(2, 9)] }, { over: 8 });
  if (a.odds(0.3)) a.glance('floor', 6);
  yield* a.hold(a.between(20, 56));
}

const LISTENING: Readonly<Record<string, (a: Actor, aside: number) => Script>> = { hayri, fikret, sabri };

/** Yes, no, who knows: without a word. */
const nods: Clip = clip(['eyes'], function* (a, { times = 2, at = 'you' }) {
  a.look(at);
  // Up a little first: a nod that only goes down is somebody who looks at his shoes.
  a.bend({ neck: [2, 0, 0], head: [5, 0, 0] }, { over: 3, lead: 'all' });
  yield 3;
  for (let i = 0; i < times; i++) {
    const less = 1 / (1 + i * 0.35);
    a.hit({ head: [-19 * less, 0, 0], neck: [-9 * less, 0, 0], chest: [-3 * less, 0, 0] }, { long: 1.9 });
    yield 5.5;
  }
  a.bend({ neck: [0, 0, 0], head: [0, 0, 0] }, { over: 4 });
});
const shakes: Clip = clip(['eyes'], function* (a, { times = 2, at = 'you' }) {
  a.look(at);
  yield 1;
  for (let i = 0; i < times * 2; i++) {
    a.bend({ head: [-3, i % 2 === 0 ? 15 : -15, 0], neck: [0, i % 2 === 0 ? 6 : -6, 0] }, { over: 3.5, lead: 'all' });
    yield 4;
  }
  a.bend({ head: [0, 0, 0], neck: [0, 0, 0] }, { over: 4 });
  yield 4;
});
const shrugs: Clip = clip(['body', 'hands', 'face'], function* (a) {
  a.mien({ brows: [0.8, 0.9], lids: [-0.3, -0.3] }, { over: 3 });
  a.mouth('pressed');
  a.hand('both', { from: 'waist', at: [24, 14, 16], fingers: [0.75, 0.2, 0.7], palm: [-0.1, 1, 0.25], elbow: [0.45, -1, -0.5], grip: 'open' }, { over: 5, how: 'quick' });
  a.bend({ shoulders: [5, 5, 0], head: [2, 0, 10], neck: [2, 0, 4], chest: [-2, 0, 0] }, { over: 5, how: 'quick' });
  yield* a.hold(11);
  a.mouth(null);
});

export const TALK = { talks, listens, nods, shakes, shrugs } as const satisfies Readonly<Record<string, Clip>>;
