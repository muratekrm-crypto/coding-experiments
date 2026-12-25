/**
 * What eyes and fingers find on a part by itself, wherever it is: in the engine, on your cloth, or on
 * somebody's table. A dry bearing rubs the same in all three places.
 */
import { line } from '../../num.ts';
import type { KindSpec, PartState, Sign } from '../types.ts';

type Numbers = Pick<PartState, 'wear' | 'damage' | 'dirt'>;

/** From where on a careful eye sees each of its numbers. */
export const PLAIN = { damage: 0.12, dirt: 0.35, wear: 0.4 } as const;

/** With the lamp. */
export const signsOn = ({ shows }: KindSpec, own: Numbers): { sign: Sign; much: number }[] =>
  (['damage', 'dirt', 'wear'] as const).flatMap((what) => {
    const sign = shows[what];
    return sign !== undefined && own[what] > PLAIN[what] ? [{ sign, much: own[what] }] : [];
  });

/** Turned by hand: how rough, and for how many turns it goes on by itself. */
export const turnsLike = ({ damage }: Numbers): { rough: number; coasts: number } => ({ rough: damage ** 1.1, coasts: 5 * (1 - damage) ** 1.5 });

/** Millimetres it can be rocked. */
export const rocksBy = ({ rocks = 0 }: KindSpec, { damage }: Numbers): number => rocks * line(damage, 0.15, 0.8);
