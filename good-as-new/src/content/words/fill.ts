/** Puts facts into the slots of a line. A slot that has nothing to say makes the line unfit, so no line needs to ask first. */
import type { Impression } from '../../sim/people/lines.ts';
import type { When } from '../../sim/people/notice.ts';
import type { PersonId } from '../../sim/people/types.ts';
import * as english from './english.ts';
import { hash } from './hash.ts';
import { noise } from './noise.ts';
import type { About } from './types.ts';
import { visitOf } from './wit.ts';

export type Loose = Readonly<Record<string, unknown>>;

/** `{name}` or `{name.shape}` */
const SLOT = /\{([a-z]+)(?:\.([a-z]+))?\}/g;

const PRICES = ['price', 'yours', 'theirs', 'opened', 'agreed', 'fair'];

function slot(name: string, shape: string, facts: Loose, about: About, who: PersonId): string | null {
  const value = facts[name];
  if (PRICES.includes(name)) {
    if (typeof value !== 'number' || value <= 0) return null;
    return shape === 'brisk' ? english.brisk(value) : english.number(value);
  }
  const back = (facts['days'] ?? facts['since']) as number | null | undefined;
  const at = facts['when'] as When | 'sometimes' | null | undefined;
  const place = (facts['place'] ?? null) as string | null;
  switch (name) {
    case 'part': return value == null ? null : english.part(value as string)[shape as ''] ?? null;
    case 'place': return place;
    case 'when': return at == null ? null : english.when(at, place);
    case 'where': return at == null ? null : english.where(at, place);
    case 'also': return value == null ? null : english.when(value as When, null);
    case 'days': return back == null || back < 1 ? null : english.days(back);
    case 'ago': return back == null ? null : english.ago(back);
    // Further back than a week nobody means this Thursday.
    case 'weekday': return back == null || back < 1 || back > 6 ? null : english.weekday(about.day - back);
    case 'today': return english.weekday(about.day);
    case 'clock': return english.clock(about.minute);
    case 'times': return typeof value === 'number' ? english.times(value) : null;
    case 'noise': return facts['impression'] === undefined ? null
      // One further with every visit, so that the next one never sounds exactly like the last.
      : noise(facts['impression'] as Impression, who, hash(`mouth ${about.seed} ${who}`) + visitOf(about));
    case 'smell': return value == null ? null : english.smells[value as 'oil'];
    case 'what': return english.signs[value as 'noise'] ?? null;
    case 'key': return value == null ? null : english.keys[value as 'long'];
    case 'slip': return english.slips[value as string] ?? null;
    case 'material': return value == null ? null : english.materials[value as string] ?? null;
    // Nobody talks about you to your face as if you were somebody else.
    case 'who': case 'to': return value === 'you' ? null : about.names[value as string] ?? 'somebody';
    case 'whom': return value === who ? null : about.names[value as string] ?? 'somebody';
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
