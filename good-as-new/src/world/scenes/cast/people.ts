/**
 * Who plays whom: a pack, how it moves, and a voice. Whoever has no face of their own yet comes out of
 * the crowd, the same one every time, dressed for the weather. A new pack is a line in `FIRSTS`.
 */
import type { PersonId } from '../../../sim/index.ts';
import { voices } from '../../../content/voices.ts';
import type { VoiceTraits } from '../../../content/voices.ts';
import { stranger as mumbler } from '../../../audio/voice.ts';
import { FIRSTS } from '../../people/puppet-firsts.ts';
import type { First } from '../../people/puppet-firsts.ts';
import { stranger } from '../../people/puppet-stranger.ts';
import type { Season, Told } from '../../people/puppet-stranger.ts';

/** The story calls him by what he is to her. */
const CAST: Readonly<Record<string, First>> = { ...FIRSTS, father: FIRSTS.bride_father };
const VOICES: Readonly<Record<string, VoiceTraits>> = { ...voices, father: voices.bride_father };

/** Who of the crowd looks most like them, until somebody makes them. */
const STANDS_IN: Readonly<Record<string, Told & { readonly seed: number }>> = {
  seref: { trade: 'lad', age: 17, seed: 61 }, cengiz: { trade: 'clerk', age: 48, seed: 22 }, vahit: { trade: 'keeper', age: 52, seed: 33 }, riza: { trade: 'keeper', age: 62, seed: 14 },
  melek: { trade: 'girl', age: 31, seed: 45 }, nurten: { trade: 'lady', age: 50, seed: 26 }, zeyno: { trade: 'girl', age: 18, seed: 77 },
  bayram: { trade: 'keeper', age: 45, seed: 18 }, perihan: { trade: 'lady', age: 58, seed: 39 }, rustu: { trade: 'pensioner', age: 70, seed: 50 }, gulizar: { trade: 'girl', age: 24, seed: 71 },
  anahit: { trade: 'aunt', age: 72, seed: 12 }, onur: { trade: 'lad', age: 23, seed: 83 }, adem: { trade: 'worker', age: 38, seed: 94 }, nevzat: { trade: 'clerk', age: 41, seed: 65 },
  salih: { trade: 'keeper', age: 55, seed: 46 }, zeki: { trade: 'clerk', age: 60, seed: 57 },
};

/** The same number for the same name, today and in the next save. */
export const seedOf = (name: string): number => {
  let seed = 7;
  for (const letter of name) seed = (seed * 31 + letter.codePointAt(0)!) % 9973;
  return seed;
};

export interface Played extends First {
  readonly seed: number;
}

export function looksOf(who: PersonId, season: Season = 'autumn'): Played {
  const own = CAST[who];
  if (own !== undefined) return { ...own, seed: own.seed ?? seedOf(who) };
  const { seed, ...told } = STANDS_IN[who] ?? { seed: seedOf(who) };
  return stranger(seed, { ...told, season });
}

export function voiceOf(who: PersonId): VoiceTraits {
  const { trade } = STANDS_IN[who] ?? {};
  return VOICES[who] ?? mumbler(seedOf(who), trade === 'girl' || trade === 'lady' || trade === 'aunt');
}
