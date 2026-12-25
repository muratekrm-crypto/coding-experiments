/**
 * One mouth at a time. Whoever has something to say waits for the last one to be done, and for whatever
 * silence belongs behind it. An answer without words is an answer: it takes as long as a short sentence,
 * and nobody talks into it.
 */
import { scene as sceneWords, words } from '../content/words/index.ts';
import type { About, Spoken, Told } from '../content/words/index.ts';
import { SCENES } from '../content/words/index.ts';
import type { Facts } from '../content/story/types.ts';
import type { SceneId } from './names.ts';
import type { Speech, Story, Turn } from './state.ts';

/** Seconds a bubble stands before one has begun to read it, and letters one reads in a second. */
const BUBBLE = 0.9;
const READS = 15;
const SHORTEST = 1.2;
/** A gesture instead of a sentence, and nothing at all while two hands are going up and down. */
const GESTURE = 1.8;
const NOTHING = 1;
/** Between two sentences of the same person, and between two people. */
const SAME = 0.5;
const OTHER = 0.9;

/** What somebody says to a number, before their hand comes and while it is in yours. */
const NUMBER = /^(shake|deal|claim|also)\./;

/** With a hand in the air one says what belongs to the number. Whatever else is on their mind can wait until it is shaken. */
export const belongs = ({ said, run }: Turn, stage: Facts['stage']): boolean => stage !== 'haggle' || run !== null || (said !== null && NUMBER.test(said.line));

/** `raps`, `chalk` and everything else a row of the stock does without a voice. */
export const howOf = (id: SceneId): Speech['how'] => SCENES[id].how;

const lasts = ({ bubbles, seen }: Spoken): number =>
  (bubbles.length === 0 ? 0 : Math.max(SHORTEST, bubbles.reduce((sum, one) => sum + BUBBLE + one.length / READS, 0)))
  + (seen === undefined ? (bubbles.length === 0 ? NOTHING : 0) : GESTURE);

export function speak(turn: Turn, now: number, about: About, told: Told): Speech {
  const spoken = turn.said === null ? sceneWords(turn.scene!, about, told) : words(turn.said, about, told);
  return {
    who: turn.who, id: turn.said?.line ?? turn.scene!, how: turn.scene === null ? 'says' : howOf(turn.scene),
    ...spoken, since: now, until: now + lasts(spoken),
  };
}

/** It is quiet now, and this is when somebody may break it. */
export function shut({ mouth, now }: Story, hush: number): void {
  const next = mouth.turns[0];
  const gap = next !== undefined && next.who === mouth.now?.who ? SAME : OTHER;
  mouth.now = null;
  mouth.last = now;
  mouth.free = now + gap + hush;
}
