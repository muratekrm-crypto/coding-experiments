/** Puts facts into the slots of a line. A slot that has nothing to say makes the line unfit, so no line needs to ask first. */
import type { Impression } from '../../sim/people/lines.ts';
import type { When } from '../../sim/people/notice.ts';
import type { PersonId } from '../../sim/people/types.ts';
import { things } from '../things.ts';
import * as english from './english.ts';
import { fikretSays } from './fikret.ts';
import { hash } from './hash.ts';
import { hayriSays } from './hayri.ts';
import { noise, slowly } from './noise.ts';
import type { About, Phrases } from './types.ts';
import { visitOf } from './wit.ts';

export type Loose = Readonly<Record<string, unknown>>;

/** `{name}` or `{name.shape}` */
const SLOT = /\{([a-z]+)(?:\.([a-z]+))?\}/g;

const PRICES = ['price', 'yours', 'theirs', 'opened', 'agreed', 'fair'];

/** Whoever has a voice has their own words for it. */
const PHRASES: Readonly<Record<PersonId, Phrases>> = { hayri: hayriSays, fikret: fikretSays };

/** `asked`: they have said it once today, so now they say it differently. */
function moment(kind: 'when' | 'where', at: When | 'sometimes', place: string | null, about: About, who: PersonId, asked = false): string {
  const own = PHRASES[who];
  const pair = place === null ? own?.[kind][at]
    : own?.place?.[kind === 'when' ? (at === 'cold' ? 'until' : 'from') : at === 'cold' ? 'before' : 'past'];
  return pair === undefined ? english[kind](at, place)
    : pair[(hash(`${kind} ${about.seed} ${visitOf(about)}`) + Number(asked)) % 2]!.replace('…', place ?? '');
}

function slot(name: string, shape: string, facts: Loose, about: About, who: PersonId): string | null {
  const value = facts[name];
  if (PRICES.includes(name)) {
    if (typeof value !== 'number' || value <= 0) return null;
    // Eighty-five that could be eight hundred and fifty, said short. Where it couldn't, nobody has to say so.
    if (shape === 'tenfold') return Math.abs(10 * value - (facts['yours'] as number)) <= value * 3 ? english.brisk(10 * value) : null;
    return shape === 'brisk' ? english.brisk(value) : english.number(value);
  }
  const back = (facts['days'] ?? facts['since']) as number | null | undefined;
  const at = facts['when'] as When | 'sometimes' | null | undefined;
  const place = (facts['place'] ?? null) as string | null;
  switch (name) {
    case 'part': case 'struck': return value == null ? null : english.part(value as string)[shape as ''] ?? null;
    case 'place': return place;
    // Only an answer knows whether there is something else as well.
    case 'when': return at == null ? null : moment('when', at, place, about, who, 'also' in facts);
    case 'where': return at == null ? null : moment('where', at, place, about, who);
    case 'also': return value == null ? null : moment('when', value as When, null, about, who);
    case 'days': return back == null || back < 1 ? null : english.days(back);
    case 'ago': return back == null ? null : english.ago(back);
    // Further back than a week nobody means this Thursday.
    case 'weekday': return back == null || back < 1 || back > 6 ? null : english.weekday(about.day - back);
    case 'until': return typeof value === 'number' ? english.until(value, about.day) : null;
    case 'today': return english.weekday(about.day);
    case 'clock': return english.clock(about.minute);
    case 'times': return typeof value === 'number' ? english.times(value) : null;
    case 'noise': return facts['impression'] == null ? null
      : shape === 'slow' ? slowly(facts['impression'] as Impression, who)
      // One further with every visit, so that the next one never sounds exactly like the last.
      : noise(facts['impression'] as Impression, who, hash(`mouth ${about.seed} ${who}`) + visitOf(about));
    case 'smell': return value == null ? null : english.smells[value as 'oil'];
    case 'what': return english.signs[value as 'noise'] ?? null;
    case 'key': return value == null ? null : english.keys[value as 'long'];
    case 'slip': return english.slips[value as string] ?? null;
    case 'material': return value == null ? null : english.materials[value as string] ?? null;
    // Nobody talks about you to your face as if you were somebody else.
    case 'who': case 'to': return value === 'you' ? null : about.names[value as string] ?? 'somebody';
    // Nor about themselves by their own name. Şeref is often the one who told it.
    case 'whom': case 'from': return value === who ? null : about.names[value as string] ?? 'somebody';
    case 'gone': return english.signs[value as 'noise'] ?? null;
    case 'thing': return things[value as string]?.name ?? null;
    case 'with': return typeof value === 'string' ? value : null;
    case 'car': return about.car;
    default: return null;
  }
}

/** The line with everything filled in, or null if one of its slots has nothing to say. */
export function fill(text: string, facts: Loose, about: About, who: PersonId): string | null {
  let whole = true;
  const filled = text.replace(SLOT, (_, name: string, shape: string | undefined, at: number) => {
    const found = slot(name, shape ?? '', facts, about, who);
    if (found === null) {
      whole = false;
      return '';
    }
    // A mouth decides for itself how loud it begins.
    const begins = name !== 'noise' && /(^|[.!?|…]\s*)$/.test(text.slice(0, at));
    return begins ? found.charAt(0).toUpperCase() + found.slice(1) : found;
  });
  return whole ? filled : null;
}
