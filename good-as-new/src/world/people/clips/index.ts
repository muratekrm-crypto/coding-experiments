/** Every clip there is, by the name one asks for. */
import type { Clip } from './actor.ts';
import { BASICS } from './basics.ts';
import { BRIDE } from './bride.ts';
import { CAR } from './car.ts';
import { HABITS } from './habits.ts';
import { NOISE } from './noises.ts';
import { SIGNING } from './signs.ts';
import { STORY } from './story.ts';
import { TALK } from './talk.ts';

export const CLIPS = { ...BASICS, ...TALK, ...NOISE, ...SIGNING, ...CAR, ...HABITS, ...STORY, ...BRIDE } as const satisfies Readonly<Record<string, Clip>>;
export type ClipName = keyof typeof CLIPS;
