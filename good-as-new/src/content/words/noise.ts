/**
 * Impressions in letters. The syllable says what kind of noise it is, the gaps how it beats and how
 * fast, the size of the letters how loud it is, and all of it who is doing it.
 *
 *   cıyk cıyk cıyk        a beat you could walk to
 *   cıyk-cıyk-cıyk        a fast one
 *   Tısssss.              one that doesn't beat
 *   PAT-PAT … PAT!        something is missing, loudly
 */
import type { Impression } from '../../sim/people/lines.ts';
import type { NoiseKind } from '../../sim/car/signals.ts';
import type { PersonId } from '../../sim/people/types.ts';

interface Syllable {
  /** Once. */
  one: string;
  /** What it turns into in the mouth of somebody who has lost the beat. */
  twin: string;
  /** Without a beat. What comes after `~` gets longer, and what has none is said in one go. */
  long: string;
}

const MOUTH: Record<NoiseKind, Syllable> = {
  tick: { one: 'tık', twin: 'tıkır', long: 'tıkıtıkıtık' },
  knock: { one: 'tok', twin: 'tuk', long: 'tokotokotok' },
  squeal: { one: 'cıyk', twin: 'cık', long: 'cıy~yk' },
  growl: { one: 'hırr', twin: 'horr', long: 'hır~rr' },
  hiss: { one: 'tıss', twin: 'fıss', long: 'tıs~ss' },
  hum: { one: 'vuu', twin: 'voo', long: 'vu~uu' },
  whine: { one: 'vınn', twin: 'vıın', long: 'vın~nn' },
  clunk: { one: 'tak', twin: 'tuk tak', long: 'takatakatak' },
  rattle: { one: 'zangır', twin: 'zungur', long: 'zangırzungurzangır' },
  scrape: { one: 'gıırç', twin: 'gırç', long: 'gıı~ırç' },
  pop: { one: 'pat', twin: 'pıt', long: 'patapatapat' },
  miss: { one: 'pat', twin: 'put', long: 'patapatapat' },
};

/** What comes through the palm of a hand. */
const PALM: Record<NoiseKind, Syllable> = {
  tick: { one: 'dıt', twin: 'dıt', long: 'dıdıdıdıt' },
  knock: { one: 'düm', twin: 'düm', long: 'dümdümdüm' },
  squeal: { one: 'zır', twin: 'zır', long: 'zır~rr' },
  growl: { one: 'zorr', twin: 'zorr', long: 'zor~rr' },
  hiss: { one: 'fıy', twin: 'fıy', long: 'fı~ıy' },
  hum: { one: 'mmm', twin: 'mmm', long: 'mm~mm' },
  whine: { one: 'zuu', twin: 'zuu', long: 'zu~uu' },
  clunk: { one: 'güm', twin: 'güm', long: 'gümgümgüm' },
  rattle: { one: 'dangır', twin: 'dungur', long: 'dangırdungurdangır' },
  scrape: { one: 'gırr', twin: 'gırr', long: 'gır~rr' },
  pop: { one: 'büm', twin: 'büm', long: 'bümbümbüm' },
  miss: { one: 'düm', twin: 'düm', long: 'dümdümdüm' },
};

/** How somebody does noises. */
interface Style {
  /** Beats more or fewer than others. */
  more?: number;
  /** Holds on to it. */
  stretch?: number;
  /** Added to how loud it is. */
  louder?: number;
  /** Says it with a different syllable now and then. */
  loses?: boolean;
  /** The last sound of every beat again, through the teeth. */
  spits?: boolean;
  /** Shakes the vowel. */
  trills?: boolean;
  /** Between two beats, whatever the speed. */
  joins?: string;
  /** Feels it, and hasn't heard a voice for years, his own included. */
  palm?: boolean;
  ends?: string;
}

const STYLES: Record<PersonId, Style> = {
  // The right number of beats, and a full stop.
  hayri: { ends: '.' },
  // One more than you wanted, with a bit of shell in it.
  fikret: { more: 1, spits: true, ends: '!' },
  sabri: { palm: true, ends: '.' },
  zeyno: { more: 1, ends: '.' },
  melek: { more: -1, loses: true, ends: ', like that.' },
  cengiz: { more: -9, louder: -1, ends: '. Roughly.' },
  seref: { more: -1 },
  nurten: { more: -2, ends: '.' },
  riza: { loses: true, spits: true, ends: '!' },
  vahit: { stretch: 3, more: -1 },
  bayram: { more: 2, louder: 1, ends: '!!' },
  perihan: { more: -1, louder: -0.3, ends: '.' },
  rustu: { joins: ', ', louder: -0.3, ends: '. Repeatedly.' },
  gulizar: { ends: '. Or something.' },
  anahit: { stretch: 2, joins: ', ', louder: -0.3 },
  onur: { more: 1, louder: 0.2, loses: true, ends: '!' },
  adem: { more: -1, louder: -0.3, ends: '… more or less.' },
  nevzat: { more: -2, ends: ', and so on.' },
  salih: { more: 2, stretch: 4, ends: '.' },
  zeki: { trills: true, stretch: 2, ends: '!' },
};

/** A beat, then what comes between it and the next, over and over. */
const WALKS = ['… ', ' ', '-', ' '];
const STUMBLES = [' ', '… ', '-', ' '];

function beats(one: string, twin: string, { rhythm, rate }: Impression, style: Style): string {
  const fast = rate > 6;
  const slow = rate > 0 && rate < 2.5;
  const join = style.joins ?? (fast ? '-' : slow ? '… ' : ' ');
  const count = Math.max(1, (fast ? 5 : slow ? 3 : 4) + (style.more ?? 0));
  const say = (i: number) => ((style.loses || rhythm === 'ragged') && i % 3 === 1 ? twin : one);
  const row = (joins: readonly string[]) => Array.from({ length: count }, (_, i) => say(i) + (i < count - 1 ? joins[i % joins.length]! : '')).join('');
  switch (rhythm) {
    case 'once': return one;
    // Two, a hole, one, and round again.
    case 'gap': {
      const round = `${one}${join.trimEnd() === '…' ? ' ' : join}${one} … ${one}`;
      return count > 4 ? `${round}${join.trimEnd() === '…' ? ' ' : join}${one} … ${one}` : round;
    }
    case 'drifts': return row(fast ? ['-', ' ', '-', '… '] : WALKS);
    case 'ragged': return row(STUMBLES);
    case 'even': case 'steady': return row([join]);
  }
}

const stretched = (word: string, by: number): string => word.replace(/([aıiouüy])(?=[^aıiouüy]*$)/, (vowel) => vowel.repeat(1 + by));

export function noise(impression: Impression, who: PersonId): string {
  const { kind, rhythm, sure } = impression;
  const style = STYLES[who] ?? {};
  const { one, twin, long } = (style.palm ? PALM : MOUTH)[kind];
  // He whispers what shakes the floor, and lets the whole street know what he can hardly feel.
  const loud = style.palm ? 1 - impression.loud : impression.loud + (style.louder ?? 0);

  let text: string;
  if (rhythm === 'steady') {
    const [head, tail] = long.split('~') as [string, string?];
    text = tail === undefined ? head : head + tail.charAt(0).repeat(3 + (style.stretch ?? 0) + Math.max(0, style.more ?? 0)) + tail;
  } else {
    const shape = (word: string) => {
      const held = style.stretch === undefined ? word : stretched(word, style.stretch);
      const shaken = style.trills ? held.replace(/([aıou])\1+/, (all) => [...all].join('-')) : held;
      return style.spits ? shaken + shaken.at(-1)! : shaken;
    };
    text = beats(shape(one), shape(twin), impression, style);
  }

  const ends = sure < 0.3 && style.ends === undefined ? '…?' : style.ends ?? (loud >= 0.7 ? '!' : '.');
  if (loud >= 0.7) return text.toUpperCase() + ends;
  return loud >= 0.35 ? text.charAt(0).toUpperCase() + text.slice(1) + ends : `…${text}${ends}`;
}
