/** The list of all sounds, as the build script wrote it, and how the engine treats them. */
import sounds from './sounds.json';
import cues from './cues.json';
import type { Mat } from './types.ts';

export interface Sound { class: string; level: number; sheet: string; loop?: boolean; swell?: boolean; takes: number[][] }
export const SOUNDS: Readonly<Record<string, Sound | undefined>> = sounds.ids, SHEETS: Readonly<Record<string, string | undefined>> = sounds.sheets, TICK = sounds.tick;
/** Key of the caption for sounds that mean something. */
export const CUES: Readonly<Record<string, { key: string; text: string } | undefined>> = cues;

/** What lies on the desk sounds like one of four surfaces. */
export const SURFACE: Record<Mat, 'wood' | 'paper' | 'cloth' | 'metal'> = { wood: 'wood', china: 'wood', wicker: 'wood', paper: 'paper', card: 'paper', cloth: 'cloth', leather: 'cloth', rubber: 'cloth', feather: 'cloth', keys: 'metal', metal: 'metal', tin: 'metal', silver: 'metal', glass: 'metal' };
/** How much of the surface answers when a thing of this material is put down: its weight. */
export const WEIGHT: Record<Mat, number> = { feather: 0, paper: .12, card: .22, cloth: .2, silver: .35, glass: .4, rubber: .4, keys: .4, tin: .4, wicker: .4, china: .5, leather: .45, wood: .6, metal: .7 };
/** The softer of the two wins: what a surface leaves of the sound of the thing. Factor, dB taken off the top, from so many Hz. */
export interface Damp { left: number; off: number; from: number }
export const DAMP: Record<'wood' | 'paper' | 'cloth' | 'metal', Damp> = { wood: { left: 1, off: 0, from: 0 }, metal: { left: 1, off: 0, from: 0 }, paper: { left: .9, off: 5, from: 3500 }, cloth: { left: .8, off: 10, from: 1100 } };

/** Held sounds. steady: only the level follows the force. Otherwise faster also means brighter and a little higher: lowpass from, to in Hz. */
export const HOLD: Record<string, { steady?: boolean; from?: number; to?: number }> = {
  'watch.tick': { steady: true }, 'cat.purr': { steady: true }, 'phone.line': { steady: true },
  'paper.slide': { from: 1400, to: 11000 }, 'cloth.handle': { from: 500, to: 4500 }, turn: { from: 400, to: 2800 }, 'lamp.arm': { from: 900, to: 5000 }, 'drawer.slide': { from: 500, to: 6000 }, 'zip.pull': { from: 1500, to: 9000 }, 'rubber.rubbing': { from: 700, to: 5000 }, 'water.stir': { from: 1200, to: 9000 },
};
/** Least time in s between two of the same. */
export const EVERY: Record<string, number> = { hover: .12 };
export const LEAST = .025;
/** Least time in s before the same caption comes again. Wind blows all day and need not be announced each time. */
export const REMIND: Record<string, number> = { 'wind.gust': 150, 'harbour.horn': 45 };

/** Several sounds that belong together: id, ms, factor on the level. */
export const SEQUENCES: Record<string, [string, number, number][]> = {
  'person.in': [['door.open', 0, 1], ['door.close', 1150, .8], ['step', 1500, .45], ['step', 2060, .55], ['step', 2600, .68], ['step', 3160, .82], ['step', 3740, 1]],
  'person.out': [['step', 0, 1], ['step', 520, .85], ['step', 1050, .7], ['step', 1570, .55], ['step', 2100, .42], ['door.open', 2350, .75], ['door.close', 3550, .8]],
};
