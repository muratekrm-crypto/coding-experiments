/** Who somebody is, for the first time their name comes up. */
import type { PersonId } from '../../sim/people/types.ts';
import type { About, Told } from './types.ts';

const KNOWN_AS: Readonly<Record<PersonId, string>> = {
  sabri: 'Sabri Usta, whose garage it was', melek: "Melek Hanım, Sabri Usta's wife", zeyno: 'Zeyno, the apprentice',
  cengiz: 'Doktor Cengiz, from the garage across the street', seref: 'Şeref, from the tea house', nurten: 'Nurten Hanım, who sells parts',
  riza: 'Rıza, from the scrap yard', vahit: 'Vahit Usta, the welder', hayri: 'Hayri Bey, who taught geography', fikret: 'Fikret, the taxi driver',
  bayram: 'Bayram, the greengrocer', perihan: 'Perihan Hanım, in the green coat', rustu: 'Rüştü Bey, the inspector', gulizar: 'Gülizar, the midwife',
  anahit: 'Madam Anahit, who teaches piano', onur: 'Onur, the student', adem: 'Adem, who drives the minibus',
  nevzat: 'Nevzat Bey, who owns the minibuses', salih: 'Salih, the fisherman', zeki: 'Zeki, who sings at weddings',
  bride: 'Nilgün, in white',
};
/** Who never says what they are called, and isn't asked. */
export const NAMELESS: Readonly<Record<PersonId, string>> = { father: 'her father' };

/** "Şeref, from the tea house" the first time, "Şeref" from then on. For captions, not for bubbles. */
export function called(id: PersonId, about: About, told: Told): string {
  const key = `called~${id}`;
  if (told[key] !== undefined || KNOWN_AS[id] === undefined) return about.names[id] ?? NAMELESS[id] ?? id;
  told[key] = [about.day];
  return KNOWN_AS[id];
}
