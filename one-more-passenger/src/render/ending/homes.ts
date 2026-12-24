import { DISTRICTS } from '../../core/data/act4.ts';
import { END_TALK } from '../../core/data/text4.ts';
import type { DistrictId } from '../scene.ts';

/** In every district, as many people as its giants had in them. */
export const HOMES: readonly { id: DistrictId | 'town'; name: string; people: number }[] = [
  ...DISTRICTS.map((d) => ({ id: d.id, name: d.name, people: (d.giants as readonly { people: number }[]).reduce((n, g) => n + g.people, 0) })),
  // At the last stop. One is missing: it is she who looks out of the photograph.
  { id: 'town', name: END_TALK.town, people: 999_999 },
];
