/**
 * What an act speaks of has to be there. The words that name something are in here with what they need:
 * once for the table (`when.ts`), which must have asked for it, and once for whoever watches a game.
 */
import { ACTS } from '../../src/content/story/index.ts';
import type { ActId, Cond, Facts } from '../../src/content/story/index.ts';
import type { Stage } from '../../tools/story/stage.ts';

interface Mention {
  words: RegExp;
  /** What of the world the table has to have asked about. */
  asks: (cond: Cond) => boolean;
  /** Whether it is there. What an engine sounds like is over by the time anybody could ask: that only the table knows. */
  there?: (facts: Facts, stage: Stage, who: string) => boolean;
  /** Acts that use the word for something else, or in which it is they who bring it. */
  but?: readonly ActId[];
}

const fact = (...names: readonly (keyof Facts)[]) => (cond: Cond): boolean => !('on' in cond) && 'is' in cond && names.includes(cond.is);
const here = (who: string) => (cond: Cond): boolean => 'here' in cond && cond.here === who;
const played = (cond: Cond): boolean => 'played' in cond;
const isHere = (name: string) => (facts: Facts, _stage: Stage, who: string): boolean => who === name || facts.here.includes(name);
/** Whoever comes in brings their car, and whoever leaves is taken along by it. */
const moves = (id: ActId): boolean => ACTS[id].comes === true || ACTS[id].leaves === true;

const MENTIONS: Readonly<Record<string, Mention>> = {
  rain: { words: /\brain(ing|s|y)?\b|\bumbrella\b|\bdrips?\b|\bbucket (says|fills|said)\b|\bgutter has\b/i, asks: fact('weather'), there: ({ weather }) => weather === 'rain' || weather === 'snow' },
  sun: { words: /\bsun\b(?!flower|glasses)|\bshade\b|\bshadow\b/i, asks: fact('weather'), there: ({ weather }) => weather === 'sun', but: ['gap.cloud', 'gap.tray'] },
  tape: { words: /\btape\b/i, asks: (cond) => 'lately' in cond || fact('stuff')(cond), there: (_facts, { game, director }) => game.state.jobs.some(({ patched }) => Object.values(patched).includes('tape')) || director.story.lately.some(({ of }) => of['material'] === 'tape') },
  steam: { words: /\bsteam\b|\bsmoke\b/i, asks: (cond) => fact('steam')(cond) || 'lately' in cond },
  scream: { words: /\bscreams?\b/i, asks: fact('scream') },
  sabri: { words: /\bSabri Usta\b|\bthe old man\b/, asks: here('sabri'), there: isHere('sabri'), but: ['shop.card'] },
  hayri: { words: /\bHayri Bey\b/, asks: here('hayri'), there: isHere('hayri') },
  fikret: { words: /\bFikret\b/, asks: here('fikret'), there: isHere('fikret') },
  owner: { words: /\{owner\}/, asks: here('owner'), there: ({ near }) => near },
  taxi: { words: /\btaxi( sign)?\b|\b(his|\{who\}'s) car\b/i, asks: fact('owner', 'near'), there: ({ owner }, _stage, who) => owner === who, but: ['fikret.walks home', 'fikret.walks off', 'gap.taxi'] },
  'the car in the pit': { words: /\bthe car in here\b|\bunder the car\b|\bpast the car\b|\b(wing mirror|headlamp|number plate|rear window|passenger door)\b/i, asks: fact('stage', 'near', 'owner'), there: ({ stage }) => stage !== 'none' },
  'somebody waiting': { words: /\bnobody is working on\b/i, asks: fact('waiting'), there: ({ waiting }) => waiting.length > 0 },
  'you, in here': {
    words: /\byour (hands?|sleeve|chest|ears?|forehead|mouth|spanner go|feet)\b|\bleans over to you\b|\bmoves you\b|\buntil you look up\b|\bcomes up close\b|\bwhere you are looking\b|\bholds out a spanner\b/i,
    asks: fact('you'), there: ({ you }) => you !== 'out',
    // In the evening he calls you in first, and in the dark there is no way out.
    but: ['sabri.gives chain', 'sabri.gives key', 'sabri.takes down key', 'sabri.gives rod', 'sabri.takes rod', 'sabri.sets rod', 'shop.card', 'sabri.shows chain'],
  },
  'a glass of yours': { words: /\btea you left\b|\bYour tea is\b/i, asks: played, there: (_facts, { director: { story } }) => ['seref.puts', 'sabri.pours', 'sabri.gives tea'].some((one) => (story.often[one] ?? 0) > 0) },
};

/** Everything a condition asks, itself included. */
const inside = (cond: Cond): Cond[] => [cond, ...('any' in cond ? cond.any : 'all' in cond ? cond.all : 'not' in cond ? [cond.not] : []).flatMap(inside)];

/** What the table hasn't asked for. */
export function unasked(id: ActId, when: Cond | undefined): string[] {
  const asked = when === undefined ? [] : inside(when);
  return Object.entries(MENTIONS).flatMap(([what, { words, asks, but = [] }]) =>
    (but.includes(id) || (what === 'taxi' || what === 'the car in the pit') && moves(id) || !ACTS[id].sees.some((text) => words.test(text)) || asked.some(asks) ? [] : [`${id} speaks of ${what}, and nobody has asked whether there is any`]));
}

/** What isn't there now, though somebody can be seen doing something with it. */
export function missing(id: ActId, who: string, stage: Stage): string[] {
  const { facts } = stage.director;
  return Object.entries(MENTIONS).flatMap(([what, { words, there, but = [] }]) =>
    (but.includes(id) || moves(id) || !ACTS[id].sees.some((text) => words.test(text)) || there?.(facts, stage, who) !== false ? [] : [`${id} without ${what}`]));
}
