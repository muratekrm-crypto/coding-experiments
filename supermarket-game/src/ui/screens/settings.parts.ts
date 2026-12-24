/** What stands in which part of the page with the settings, and is put back with it. */
import type { settingsWords } from '../../data/text/settings';
import type { SettingValues } from '../../settings';

export type Part = keyof typeof settingsWords.parts;

export const PARTS = {
  picture: ['fieldOfView', 'quality', 'headMovement'],
  sound: ['volume', 'volumeMusic', 'volumeEffects', 'volumeVoices', 'volumeAmbience'],
  mouse: ['mouseSpeed', 'invertLook', 'invertWheel', 'toggleHolds', 'freeCursor'],
  keys: ['keys'],
  comfort: ['textSize', 'captions', 'lessMotion', 'skin', 'build'],
} as const satisfies Record<Part, readonly (keyof SettingValues)[]>;
