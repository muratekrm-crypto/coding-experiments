/** Which tape is made by what. A tape in `src/content/listen.ts` without a line in here doesn't compile. */
import type { TapeId } from '../content/listen.ts';
import { AROUND } from './around.ts';
import { BAND } from './band.ts';
import { ENGINES, NOISES, TROUBLES, car, warmUp } from './cars.ts';
import type { Story } from './cars.ts';
import { CAUSES } from './causes.ts';
import { HANDS } from './hands.ts';
import { PEOPLE } from './people.ts';
import type { Source } from './play.ts';

type Ill = keyof typeof CAUSES;
const ills = Object.fromEntries(Object.entries(CAUSES).map(([id, cause]) => [id, TROUBLES[cause]])) as Record<Ill, Story>;
const STORIES: Readonly<Record<keyof typeof ENGINES | Ill | keyof typeof NOISES, Story>> = { ...ENGINES, ...ills, ...NOISES };
const cars = Object.fromEntries(Object.entries(STORIES).map(([id, story]) => [id, car(story)])) as Record<keyof typeof STORIES, Source>;

export const SOURCES: Readonly<Record<TapeId, Source>> = { ...cars, ...HANDS, ...AROUND, ...PEOPLE, ...BAND };

/** Does what takes long before anybody asks for it. */
export function prepare(id: TapeId): void {
  if (id in STORIES) warmUp(STORIES[id as keyof typeof STORIES]);
}
