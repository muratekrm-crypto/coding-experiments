import { bySize, engraver, open, sign, stone } from './hands.ts';
import type { Medium, Pigment } from '../ink/index.ts';
import type { Hand } from './setting.ts';
import { HANNE, italics, PEOPLE, PLAIN, type PersonName } from './writers.ts';
import { writing, type Writer } from './writing.ts';

export type StyleName = 'engraver' | 'open' | 'italic' | 'pencil' | 'plain' | 'sign' | 'stone' | PersonName;
export type Style = StyleName | Writer;

const hands = new Map<Writer, Hand>();
const by = (w: Writer) => {
  let hand = hands.get(w);
  if (!hand) hands.set(w, (hand = writing(w)));
  return hand;
};

const italic = bySize('italic', (size) => writing(italics(size)));

export function handOf(style: Style, size: number): Hand {
  if (typeof style !== 'string') return by(style);
  if (style === 'open') return open(size);
  if (style === 'sign') return sign(size);
  if (style === 'stone') return stone(size);
  if (style === 'italic') return italic(size);
  if (style === 'pencil') return by(HANNE);
  if (style === 'plain') return by(PLAIN);
  if (style in PEOPLE) return by(PEOPLE[style as PersonName]);
  return engraver(size);
}

/** What a style is written with, unless somebody asks for something else. */
export function lookOf(style: Style): { ink: Pigment; medium: Medium } {
  const w = typeof style !== 'string' ? style : style === 'pencil' ? HANNE : style in PEOPLE ? (PEOPLE[style as PersonName] as Writer) : undefined;
  return { ink: w?.ink ?? (style === 'stone' ? 'shade' : 'ink'), medium: w?.medium ?? 'ink' };
}
