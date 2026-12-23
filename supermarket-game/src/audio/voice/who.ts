/** Whose voice is which: always the same for the same person, and no two people quite alike. */
import { hashText } from '../../shared/hash';
import { createRng, range, weighted } from '../../shared/rng';
import type { Body } from '../../sim/state/people';
import { bases, type BaseId, type Voice } from './bases';

type Speaker = Pick<Body, 'person' | 'look' | 'height'>;

/** From docs/cast.md. */
const REGULARS: Readonly<Record<string, { base: BaseId } & Partial<Voice>>> = {
  // Warm, loud, laughs first.
  halloran: { base: 'warm', pitch: 184, lively: 1.6, slack: 0.95, pace: 1.04 },
  // Dry, soft.
  fenwick: { base: 'dry', pitch: 131, airy: 0.4, slack: 1.05, pace: 0.92, rough: 0.016 },
};

/** Which voices a kind of person has, by weight: for somebody short, and for somebody tall. */
const KINDS: Readonly<Record<string, Partial<Record<BaseId, readonly [short: number, tall: number]>>>> = {
  commuter: { light: [2, 0.6], bright: [3, 1], warm: [2, 1], dry: [0.6, 3], deep: [0.2, 2] },
  parent: { light: [2, 0.6], bright: [2, 1], warm: [3, 1.5], dry: [0.4, 2], deep: [0.2, 2] },
  pensioner: { old_high: [3, 1], old_low: [1, 3], dry: [0.2, 0.6] },
  schoolchild: { child: [1, 1] },
};
/** Metres: from here to there somebody goes from short to tall. */
const [SHORT, TALL] = [1.6, 1.82];
/** Below this somebody has the voice of a child, whatever they are called. */
const CHILD = 1.35;

/** Of the player one hears no more than "mm-hm", in a voice that fits everybody. */
export const own: Voice = { ...bases.light, pitch: 172, size: 0.55, slack: 1.15, airy: 0.35, lively: 1.1 };

/** The small one in a pram, who points at things. */
export const small: Voice = { ...bases.child, pitch: 352, size: 2.2, pace: 0.9, lively: 1.8 };

export function voiceOf({ person, look, height }: Speaker): Voice {
  const known = person === null ? undefined : REGULARS[person];
  if (known) {
    const { base, ...rest } = known;
    return { ...bases[base], ...rest };
  }
  const [seed] = hashText(`voice ${person ?? look}`);
  const rng = createRng(seed, 'voice');
  const tall = Math.max(0, Math.min(1, (height - SHORT) / (TALL - SHORT)));
  const chances = Object.entries(height < CHILD ? { child: [1, 1] } : (KINDS[look.split('-')[0] ?? ''] ?? KINDS['commuter'] ?? {})) as [BaseId, readonly [number, number]][];
  const [base] = weighted(rng, chances, ([, [short, long]]) => short + (long - short) * tall);
  const voice = bases[base];
  const loose = (value: number, by: number) => value * range(rng, 1 - by, 1 + by);
  // A smaller child has a shorter throat.
  const grown = base === 'child' ? (height - 1.15) * -1.6 : (height - 1.7) * -0.6;
  return {
    pitch: loose(voice.pitch, 0.11) * (base === 'child' ? 1 - (height - 1.15) * 0.5 : 1),
    size: voice.size + grown + range(rng, -0.12, 0.12),
    slack: loose(voice.slack, 0.14),
    airy: loose(voice.airy, 0.35),
    rough: loose(voice.rough, 0.35),
    lively: loose(voice.lively, 0.18),
    pace: loose(voice.pace, 0.08),
    trembles: loose(voice.trembles, 0.4),
    damped: loose(voice.damped, 0.06),
  };
}
