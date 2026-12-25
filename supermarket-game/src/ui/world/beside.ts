/**
 * Where the words about a thing stand: beside it and never on it, at the height of the aim, on the side with more room.
 * While one stays on a thing they stay where they are, and from one thing to the next they move only if they have to.
 */

/** The outline of what the aim is on, in pixels from the upper left corner of the picture. */
export interface About {
  /** The same thing as before, or the same drawer full of them, has the same one. */
  key: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Where the words belong if there is room, because the hands are on the other side. */
  side?: 'left' | 'right';
}

export interface Words {
  aim: { x: number; y: number };
  about: About | null;
  /** The size of the slip, and of the picture. */
  slip: { w: number; h: number };
  picture: { w: number; h: number };
  /** Pixels. */
  rem: number;
  /** Only a number that runs along with the hands: these work close to the aim. */
  isBrief?: boolean;
}

type Side = 'left' | 'right' | 'below' | 'above';

export interface Beside {
  /** The upper left corner of the slip after so many seconds. `isQuick`: it is there at once. */
  place(words: Words, dt: number, isQuick: boolean): Readonly<{ x: number; y: number; side: Side }>;
  /** Nothing has been said for a while: the next slip does not come from where the last one was. */
  forget(): void;
}

/** All of these in rem. From the outline to the slip, and from the aim to a slip about nothing or about something tiny. */
const GAP = 0.9;
const LEAST = 1.75;
/** The same while the hands are at it. */
const LEAST_BRIEF = 5.5;
/** So far from the aim an eye finds it without a search: about somebody who fills the picture it stands before the shoulder. */
const MOST = 19;
/** From the edge of the picture. */
const EDGE = 1;
/** From the top of the slip to the middle of its first line, which is level with the aim. */
const LINE = 1.05;
/** So much further from the thing than it must be a slip may stay, before it comes nearer. */
const SLACK = 6;
/** So much more room there has to be on the other side before it goes over. */
const WORTH = 8;
/** Seconds in which most of a way is done. */
const SOON = 0.045;

export function createBeside(): Beside {
  /** Where it is, where it goes, for which thing, and how large it was when that was decided. */
  const now = { x: 0, y: 0 };
  const goal = { x: 0, y: 0, side: 'right' as Side };
  let key: string | null = null;
  let width = 0;

  return {
    forget() {
      key = null;
    },
    place(words, dt, isQuick) {
      const { slip } = words;
      const isNew = key === null;
      // On the left its right edge stays.
      if (!isNew && goal.side === 'left') {
        goal.x += width - slip.w;
        now.x += width - slip.w;
      }
      width = slip.w;
      if (isNew || !isFine(goal, words, key === (words.about?.key ?? ''))) Object.assign(goal, find(words, isNew ? null : goal.side));
      key = words.about?.key ?? '';
      const part = isNew || isQuick ? 1 : 1 - Math.exp(-dt / SOON);
      now.x += (goal.x - now.x) * part;
      now.y += (goal.y - now.y) * part;
      return { x: now.x, y: now.y, side: goal.side };
    },
  };
}

/** The outline, or a point where the aim is. */
const outlineOf = ({ about, aim }: Words): About => about ?? { key: '', left: aim.x, right: aim.x, top: aim.y, bottom: aim.y };

/** Whether it can stay where it is. */
function isFine({ x, y, side }: { x: number; y: number; side: Side }, words: Words, isSame: boolean): boolean {
  const { aim, slip, picture, rem } = words;
  const { left, right, top, bottom } = outlineOf(words);
  const least = (GAP * rem) / 3;
  if (x < 0 || y < 0 || x + slip.w > picture.w || y + slip.h > picture.h) return false;
  // It was as far away as it may be then, and is so still.
  const ideal = find(words, side);
  const isOn = x < right + least && x + slip.w > left - least && y < bottom + least && y + slip.h > top - least;
  if (isOn && Math.hypot(ideal.x - x, ideal.y - y) > least) return false;
  if (isSame) return true;
  if (ideal.side !== side || Math.abs(ideal.x - x) > SLACK * rem) return false;
  return aim.y > y - LINE * rem && aim.y < y + slip.h + LINE * rem;
}

function find(words: Words, before: Side | null): { x: number; y: number; side: Side } {
  const { aim, slip, picture, rem, isBrief } = words;
  const { left, right, top, bottom, side: wanted } = outlineOf(words);
  const [gap, least, most, edge] = [GAP * rem, (isBrief ? LEAST_BRIEF : LEAST) * rem, MOST * rem, EDGE * rem];
  const inside = (value: number, size: number, all: number) => Math.max(edge, Math.min(all - edge - size, value));
  const atRight = Math.min(aim.x + most, Math.max(aim.x + least, right + gap));
  const atLeft = Math.max(aim.x - most, Math.min(aim.x - least, left - gap));
  const room = { right: picture.w - edge - atRight - slip.w, left: atLeft - slip.w - edge };
  const y = inside(aim.y - LINE * rem, slip.h, picture.h);
  let side: 'left' | 'right' = room.left > room.right ? 'left' : 'right';
  // Not to and fro in the middle of the picture, and to the right if it does not matter.
  const usual = wanted ?? (before === 'left' ? 'left' : 'right');
  if (room[usual] >= 0 && (wanted !== undefined || room[side] - room[usual] < WORTH * rem)) side = usual;
  if (room[side] >= 0) return { x: side === 'right' ? atRight : atLeft - slip.w, y, side };
  // No room beside it: under it, or over it.
  const x = inside(aim.x - slip.w / 2, slip.w, picture.w);
  if (bottom + gap + slip.h + edge <= picture.h) return { x, y: bottom + gap, side: 'below' };
  if (top - gap - slip.h - edge >= 0) return { x, y: top - gap - slip.h, side: 'above' };
  return { x: inside(side === 'right' ? atRight : atLeft - slip.w, slip.w, picture.w), y, side };
}
