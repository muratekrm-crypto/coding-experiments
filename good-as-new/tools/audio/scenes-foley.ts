/** The hands: every event of `foley.ts` in three settings, and a few pieces of work from start to end. */
import { Rand } from '../../src/audio/dsp/core.ts';
import { compose, crackLead } from '../../src/audio/dsp/hit-events.ts';
import type { HitArgs, HitEvent } from '../../src/audio/dsp/hit-events.ts';
import type { Phrase } from '../../src/audio/dsp/hit.ts';
import type { RubParams } from '../../src/audio/dsp/rub.ts';
import type { RubId } from '../../src/audio/dsp/rub-recipes.ts';
import type { Scene } from './scenes.ts';

type Cue = { [E in HitEvent]: readonly [at: number, event: E, ...args: HitArgs<E>] }[HitEvent];
type Rubbing = (t: number) => Partial<RubParams> | null;

/** Blows at their times, with something rubbing between them. */
export function hands(name: string, about: string, seconds: number, cues: readonly Cue[], rubbing: Rubbing = () => null, seed = 1): Scene {
  return {
    name,
    about,
    seconds,
    start() {
      const chance = new Rand(seed * 7919);
      const phrases: Phrase[] = [];
      let next = 0;
      return (t) => {
        while (next < cues.length && cues[next]![0] <= t + 1e-6) {
          const [, event, ...args] = cues[next]!;
          phrases.push({ id: ++next, ...compose(event, chance, ...(args as HitArgs<typeof event>)) });
        }
        const rub = rubbing(t);
        return { hit: { phrases: phrases.slice(-6) }, ...(rub && { rub }) };
      };
    },
  };
}

/** The same event in three settings, one after the other. */
function three<E extends HitEvent>(event: E, about: string, apart: number, ...settings: [HitArgs<E>, HitArgs<E>, HitArgs<E>]): Scene {
  return hands(event, about, apart * 3, settings.map((args, i) => [i * apart, event, ...args] as unknown as Cue));
}

/** Three strokes, each faster than the one before. */
function strokes(name: string, about: string, kind: RubId, load = 0.6): Scene {
  return hands(name, about, 6, [], (t) => {
    const speed = [0.2, 0.55, 1][Math.floor(t / 2)] ?? 0;
    const within = t % 2;
    return within < 1.5 ? { kind, load, speed: speed * Math.abs(Math.sin((Math.PI * within) / 0.75)) ** 0.6 } : null;
  });
}

const ramp = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (t - from) / (to - from)));

const TIGHT = 1.1;
/** Pull, crack, spin, tray: one bolt of each size. */
const undo = [10, 13, 17, 19, 24].map((size, i) => ({ size, at: i * 2.2 }));

export const FOLEY_SCENES: Scene[] = [
  three('bolt.crack', 'Barely tight, right, rusted in', 1, [13, 0.3], [13, 1], [13, 1.4]),
  three('bolt.tray', '10, 17 and 24 mm into an empty tray', 1.4, [10], [17], [24]),
  hands('bolt.tray-full', 'The same bolt into a tray that fills up', 4.2, [[0, 'bolt.tray', 13, 0], [1.4, 'bolt.tray', 13, 0.5], [2.8, 'bolt.tray', 13, 1]]),
  three('bolt.seat', '10, 17 and 24 mm go home', 0.8, [10], [17], [24]),
  three('bolt.strip', '10, 17 and 24 mm', 1.1, [10], [17], [24]),
  three('spanner.fit', '10, 17 and 24 mm', 0.8, [10], [17], [24]),
  three('spanner.slip', '10, 17 and 24 mm', 1, [10], [17], [24]),
  hands('ratchet.click', 'Slow, faster, fast', 3.4, Array.from({ length: 24 }, (_, i): Cue =>
    [i < 6 ? i * 0.2 : i < 14 ? 1.3 + (i - 6) * 0.1 : 2.3 + (i - 14) * 0.05, 'ratchet.click', i < 6 ? 0.1 : i < 14 ? 0.5 : 1])),
  three('part.stick', 'Small steel, alternator, iron pump', 0.8, [0.1, 'steel'], [0.25, 'aluminium'], [0.45, 'iron']),
  three('part.pop', 'Small steel, alternator, iron pump', 0.9, [0.1, 'steel'], [0.25, 'aluminium'], [0.45, 'iron']),
  three('part.set', 'On the cloth, on the bench, on the floor', 0.9, ['cloth'], ['bench'], ['floor']),
  three('knock', 'Against iron, sheet metal, rubber', 0.9, ['iron'], ['sheet'], ['rubber']),
  three('drop', 'Spanner on concrete, bolt in the tray, rubber on the floor', 1.4, ['steel', 0.2, 'floor'], ['steel', 0.04, 'tray'], ['rubber', 0.1, 'floor']),
  three('wire.twist', 'Loose, half, tight', 0.6, [0], [0.5], [1]),
  three('cloth', 'A little, half, a whole one', 0.6, [0.1], [0.5], [1]),
  three('tape.press', 'Three times', 0.6, [], [], []),
  three('tea.set', 'Three times', 0.8, [], [], []),
  three('tea.spoon', 'One, two, three rounds', 1.2, [1], [2], [3]),
  hands('bolt.creak', 'Torque from 0 to 1.4 in six seconds: clean at 1 (4.3 s), warns from 1.1 on (4.7 s)', 6.5, [], (t) =>
    ({ kind: 'thread', size: 13, speed: 0.6, load: Math.min(1.4, (t * 1.4) / 6) })),
  hands('bolt.creak-sizes', '10, 17 and 24 mm, pulled to 1 in a second', 4.5, [], (t) =>
    (t % 1.5 < 1 ? { kind: 'thread', size: [10, 17, 24][Math.floor(t / 1.5)]!, load: t % 1.5 } : null)),
  hands('bolt.spin', '10, 17 and 24 mm, six turns each', 2.4, [], (t) => {
    const i = Math.min(2, Math.floor(t / 0.8));
    return { kind: 'spin', size: [10, 17, 24][i]!, spin: { id: i + 1, turns: 6, seconds: 0.45 } };
  }),
  strokes('wipe-paint', 'Slow, normal, fast', 'rag-paint'),
  strokes('wipe-grease', 'Slow, normal, fast', 'rag-grease'),
  strokes('wipe-glass', 'Slow, normal, fast', 'rag-glass'),
  strokes('wipe-iron', 'Slow, normal, fast', 'rag-iron'),
  strokes('gasket.scrape', 'Slow, normal, fast', 'scrape'),
  strokes('belt.walk', 'Slow, normal, fast', 'belt'),
  strokes('tape.pull', 'Slow, normal, fast', 'tape'),
  strokes('cardboard', 'Slow, normal, fast', 'cardboard'),
  strokes('hose.twist', 'Slow, normal, fast', 'hose'),
  hands('undo-bolts', 'Five bolts, 10 to 24 mm: fit, pull, crack, spin, tray', 11.5,
    undo.flatMap(({ size, at }, i): Cue[] => [
      [at, 'spanner.fit', size], [at + 0.75 - crackLead(TIGHT), 'bolt.crack', size, TIGHT], [at + 1.4, 'bolt.tray', size, i / 8],
    ]), (t) => {
      const i = Math.min(undo.length - 1, Math.floor(t / 2.2));
      const { size, at } = undo[i]!;
      const s = t - at;
      if (s > 0.2 && s < 0.75) return { kind: 'thread', size, load: TIGHT * ramp(s, 0.2, 0.75) };
      return s > 0.82 && s < 1.3 ? { kind: 'spin', size, spin: { id: i + 1, turns: 6, seconds: 0.45 } } : null;
    }),
  hands('do-up-and-strip', 'Spun in, seated, pulled tight, and pulled on until the thread goes', 4.2,
    [[0.7, 'bolt.seat', 13], [1.1, 'spanner.fit', 13], [3.2, 'bolt.strip', 13]], (t) =>
      (t < 0.7 ? { kind: 'spin', size: 13, spin: { id: 1, turns: 7, seconds: 0.6 } }
        : t > 1.3 && t < 3.2 ? { kind: 'thread', size: 13, load: 0.2 + 1.2 * ramp(t, 1.3, 3.2) } : null)),
];
