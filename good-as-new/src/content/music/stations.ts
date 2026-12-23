/** What the radio in the shop can find. A new piece: write its score, add it to a station. */
import { OLD_SONG } from './old-song.ts';
import { THEME_SLOW } from './theme-slow.ts';
import { THEME } from './theme.ts';

export interface Piece {
  /** Shown to the player, on the dial and in the notebook. */
  title: string;
  score: string;
}

export interface Station {
  id: string;
  name: string;
  /** Where it sits on the dial, 0 to 1. */
  dial: number;
  /** How worn its records are, 0 to 1. */
  worn: number;
  pieces: readonly Piece[];
}

export const STATIONS: readonly Station[] = [
  { id: 'old-songs', name: 'Songs of Yesterday', dial: 0.27, worn: 1, pieces: [{ title: 'The Last Dolmush', score: OLD_SONG }] },
  { id: 'strings', name: 'Strings and Tea', dial: 0.64, worn: 0.25, pieces: [{ title: 'Good as New, slowly', score: THEME_SLOW }, { title: 'Good as New', score: THEME }] },
];
