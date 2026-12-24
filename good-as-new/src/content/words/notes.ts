/**
 * Pages that somebody has filled in, one line for each morning. The rules know what stands in them
 * (`src/sim/people/notes.ts`), and this is the hand: short, in ink, and nothing added.
 */
import type { Morning, Row } from '../../sim/people/notes.ts';
import type { Sign, SignKind, When } from '../../sim/people/notice.ts';
import type { PersonId } from '../../sim/people/types.ts';
import * as english from './english.ts';
import { hayriSays } from './hayri.ts';
import { noise } from './noise.ts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SKIES = { sun: 'sun', grey: 'grey', rain: 'rain', fog: 'fog', snow: 'snow' } as const;

/** How somebody writes. */
interface Hand {
  what: Readonly<Record<SignKind, string>>;
  keys: Readonly<Record<NonNullable<Sign['key']>, string>>;
  /** Now and then, and when that is. */
  sometimes(when: When): string;
  /** From the key to the end. */
  whole: string;
  /** With the key, until it is gone. */
  start: string;
  began(minute: number, place: string | null): string;
  /** What was there from the key on. */
  gone(minute: number, place: string | null): string;
  /** What only began on the way. */
  over(minutes: number): string;
  /** What they had to pour in afterwards. */
  water(litres: number): string;
  /** For a morning like the one before, in turns. */
  same: readonly string[];
  /** Whatever else there was that day. */
  asides: readonly string[];
}

const at = (place: string | null, by: string): string => (place === null ? '' : `${by}${place}`);

const ANYBODY: Hand = {
  what: {
    noise: 'A noise', start: 'Trouble with the starting', steam: 'Steam', thirst: 'Water low', smell: 'A smell', limp: 'It shook', flat: 'No strength', lamp: 'Red lamp', died: 'It stopped',
  },
  keys: { clicks: 'It only clicked', nothing: 'The key did nothing', slow: 'It turned very slowly', long: 'Took a long time to start' },
  sometimes: (when) => english.when(when, null),
  whole: 'From the start, all the way',
  start: 'From the start',
  began: (minute, place) => `After ${minute} min${at(place, ', ')}`,
  gone: (minute, place) => `Gone after ${minute} min${at(place, ', ')}`,
  over: (minutes) => `Gone ${minutes} min later`,
  water: (litres) => `Water refilled, ${litres} l`,
  same: ['The same'],
  asides: ['Dentist.', 'Bought batteries.', 'Rang my sister.', 'Wrong day for the market.', 'Window cleaned.'],
};

/** In ink, for himself and for whoever wants to know exactly. What isn't about the car stands there because it was so. */
const HAYRI: Hand = {
  what: {
    noise: 'A noise', start: 'Started in the end', steam: 'Steam. Got out', thirst: 'Water low', smell: 'A smell', limp: 'Shook',
    flat: 'No strength. A bicycle went past', lamp: 'Red lamp', died: 'Stopped. Walked',
  },
  keys: { clicks: 'Turned the key. Click', nothing: 'Turned the key. Nothing', slow: 'Turned like porridge. Then ran', long: 'Started in the end' },
  sometimes: (when) => hayriSays.when[when][0],
  whole: 'From door to door',
  start: 'From my door',
  began: (minute, place) => (place === null ? `Began after ${minute} min` : `Began at ${place}, ${minute} min out`),
  gone: (minute, place) => (place === null ? `Gone after ${minute} min` : `Gone at ${place}, ${minute} min out`),
  over: (minutes) => `Gone ${minutes} min later`,
  water: (litres) => `Put in ${litres} l of water`,
  same: ['The same', 'Again', 'The same', 'And again'],
  asides: [
    'Post office shut. No sign.', 'Two herons.', 'Lentils.', 'The baker has a new apron.', 'Nobody at the bridge today.', 'Found my other glove.', 'Answered the radio.',
    'Bought one egg.', 'New laces.', 'The telephone rang. Wrong number. A nice voice.', 'Clock ten minutes slow. Or I am early.', 'Put out two cups again.',
    'Lost at draughts to a girl of nine.', 'Read about Chile. It is very long.', 'Soup, second day. Better.', 'Somebody has painted the bench. Sat down too soon.',
  ],
};

const HANDS: Readonly<Record<PersonId, Hand>> = { hayri: HAYRI };

const sentence = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.!?…]$/.test(text) ? '' : '.'}`;

function timesOf({ began, gone, place }: Morning, when: When, hand: Hand): string[] {
  if (began === null) return [hand.sometimes(when)];
  if (began === 0) return gone === null ? [hand.whole] : [hand.start, hand.gone(gone, place)];
  return [hand.began(began, place), ...(gone === null ? [] : [gone > began ? hand.over(gone - began) : 'Gone at once'])];
}

/** What stands behind the date and the weather. */
function happened(morning: Morning, who: PersonId, hand: Hand): string {
  const { sign, water } = morning;
  const said: string[] = [];
  if (sign === null) said.push('Nothing');
  else {
    const { what, when, noise: heard, smell, key } = sign;
    said.push(heard !== undefined ? noise({ ...heard, sure: 1 }, who) : smell !== undefined ? `Smell of ${english.smells[smell]}` : key !== undefined ? hand.keys[key] : hand.what[what]);
    // Whether it starts is over before there is a minute to write down.
    if (what !== 'start') said.push(...timesOf(morning, when[0]!, hand));
  }
  if (water > 0) said.push(hand.water(water));
  return said.map(sentence).join(' ');
}

/** The whole page, a line for each. What was as the day before isn't written out twice, so what was different stands out. */
export function page(rows: readonly Row[], who: PersonId): string[] {
  const hand = HANDS[who] ?? ANYBODY;
  let last = '';
  let again = 0;
  return rows.map((row) => {
    const day = `${DAYS[row.date.weekday]!} ${row.date.day}.${row.date.month}.`;
    if ('aside' in row) return `${day} ${hand.asides[row.aside % hand.asides.length]!}`;
    const now = happened(row, who, hand);
    again = now === last ? again + 1 : 0;
    last = now;
    return `${day} ${row.degrees}°, ${SKIES[row.sky]}. ${again === 0 ? now : sentence(hand.same[(again - 1) % hand.same.length]!)}`;
  });
}
