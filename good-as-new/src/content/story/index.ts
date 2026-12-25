/** The first forty minutes, as somebody would tell them: `src/story` plays this. */
import { habits } from './habits.ts';
import { bride } from './scenes/bride.ts';
import { evening, gap } from './scenes/evening.ts';
import { hours } from './scenes/hours.ts';
import { opening } from './scenes/opening.ts';
import { back, rain } from './scenes/rain.ts';
import { asked, sabri } from './scenes/sabri.ts';
import { street } from './scenes/street.ts';
import { visit } from './scenes/visit.ts';
import { bearings, talks } from './talks.ts';
import type { Scene, Script } from './types.ts';

export { ACTS } from './acts.ts';
export type { Act, ActId, Clip } from './acts.ts';
export { SPOTS } from './places.ts';
export type { Spot, SpotId } from './places.ts';
export type * from './types.ts';
export { WHEN } from './when.ts';

/** What can hold somebody comes first, and what the street does last: of two that begin at once the first has them. */
const scenes: readonly Scene[] = [...opening, ...back, ...rain, ...hours, ...bride, ...visit, ...sabri, ...asked, ...evening, ...gap, ...street];

export const slice: Script = { scenes, habits, talks, bearings };
