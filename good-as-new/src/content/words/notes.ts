/**
 * Pages that somebody has filled in, one line for each morning. The rules know what stands in them
 * (`src/sim/people/notes.ts`), and this is the hand: short, in ink, and nothing added.
 */
import type { Morning, Row } from '../../sim/people/notes.ts';
import type { SignKind, When } from '../../sim/people/notice.ts';
import type { PersonId } from '../../sim/people/types.ts';
import * as english from './english.ts';
import { noise } from './noise.ts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SKIES = { sun: 'sun', grey: 'grey', rain: 'rain', fog: 'fog', snow: 'snow' } as const;
const WHAT: Record<SignKind, string> = {
  noise: 'A noise', start: 'Trouble with the starting', steam: 'Steam', thirst: 'Water low', smell: 'A smell', limp: 'It shook', flat: 'No strength', lamp: 'Red lamp', died: 'It stopped',
};
const KEYS = { clicks: 'It only clicked', nothing: 'The key did nothing', slow: 'It turned very slowly', long: 'Took a long time to start' } as const;

/** Whatever else there was that day. */
const ASIDES: Readonly<Record<PersonId, readonly string[]>> = {
  hayri: ['Post office shut. No sign.', 'Two storks.', 'Lentils.', 'The baker has a new apron.', 'Nobody at the bridge today.', 'Found my other glove.', 'Answered the radio.'],
};
const OTHERS = ['Dentist.', 'Bought batteries.', 'Rang my sister.', 'Wrong day for the market.', 'Window cleaned.'];

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const minutes = (n: number): string => `${n} min`;

function timesOf(when: When, began: number | null, gone: number | null, by: string): string[] {
  if (began === null) return [`${capital(english.when(when, null))}.`];
  const ends = gone === null ? [] : [`Gone after ${minutes(gone)}${began > 0 ? '' : by}.`];
  return [began > 0 ? `After ${minutes(began)}${by}.` : gone === null ? 'From the start, all the way.' : 'From the start.', ...ends];
}

/** What stands behind the date and the weather. */
function happened({ sign, began, gone, place, water }: Morning, who: PersonId): string {
  const said: string[] = [];
  if (sign === null) said.push('Nothing.');
  else {
    const { what, when, noise: heard, smell, key } = sign;
    const name = heard !== undefined ? noise({ ...heard, sure: 1 }, who) : smell !== undefined ? `Smell of ${english.smells[smell]}` : key !== undefined ? KEYS[key] : WHAT[what];
    said.push(/[.!?]$/.test(name) ? name : `${name}.`);
    // Whether it starts is over before there is a minute to write down.
    if (what !== 'start') said.push(...timesOf(when[0]!, began, gone, place === null ? '' : `, ${place}`));
  }
  if (water > 0) said.push(`Water: ${water} l.`);
  return said.join(' ');
}

/** The whole page, a line for each. What was as the day before isn't written out twice, so what was different stands out. */
export function page(rows: readonly Row[], who: PersonId): string[] {
  let last = '';
  return rows.map((row) => {
    const day = `${DAYS[row.date.weekday]!} ${row.date.day}.${row.date.month}.`;
    if ('aside' in row) {
      const all = ASIDES[who] ?? OTHERS;
      return `${day} ${all[row.aside % all.length]!}`;
    }
    const now = happened(row, who);
    const same = now === last;
    last = now;
    return `${day} ${row.degrees}°, ${SKIES[row.sky]}. ${same ? 'The same.' : now}`;
  });
}
