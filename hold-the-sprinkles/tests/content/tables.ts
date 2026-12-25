// The strings as a player can meet them: each language with a donut on screen, and with an everything bagel, whose
// second wordings are laid over the first (src/i18n/index.ts, setPlate). A rule every line has to keep is asked of all four.

import { PLATE_BAGEL, PLATE_DONUT } from '../../src/content/plates.ts';
import { EN_BAGEL } from '../../src/content/strings/en-bagel.ts';
import { EN } from '../../src/content/strings/en.ts';
import { TR_BAGEL } from '../../src/content/strings/tr-bagel.ts';
import { TR } from '../../src/content/strings/tr.ts';
import type { Locale } from '../../src/i18n/index.ts';

export interface Words {
  /** For a failure's message: "tr, bagel". */
  name: string;
  loc: Locale & ('en' | 'tr');
  plate: number;
  table: Record<string, string>;
}

export const WORDS: readonly Words[] = [
  { name: 'en, donut', loc: 'en', plate: PLATE_DONUT, table: EN },
  { name: 'tr, donut', loc: 'tr', plate: PLATE_DONUT, table: TR },
  { name: 'en, bagel', loc: 'en', plate: PLATE_BAGEL, table: { ...EN, ...EN_BAGEL } },
  { name: 'tr, bagel', loc: 'tr', plate: PLATE_BAGEL, table: { ...TR, ...TR_BAGEL } },
];
