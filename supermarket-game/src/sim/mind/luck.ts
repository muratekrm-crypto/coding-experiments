/** Chances that belong to a person and not to the moment: the same person decides the same way in any shop. */
import { hashText } from '../../shared/hash';

/** 0 up to, but not including, 1, for one person and one question. */
export function luckOf({ luck }: { luck: number }, question: string): number {
  return hashText(`${luck}/${question}`)[0] / 4294967296;
}

/** Somewhere between the two numbers. */
export function between(who: { luck: number }, question: string, [from, to]: readonly [number, number]): number {
  return from + luckOf(who, question) * (to - from);
}

/** A whole number, both ends included. */
export function wholeBetween(who: { luck: number }, question: string, [from, to]: readonly [number, number]): number {
  return from + Math.floor(luckOf(who, question) * (to - from + 1));
}
