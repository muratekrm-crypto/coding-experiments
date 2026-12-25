import type { Settings } from '../../game/settings.ts';

/** Amounts are 0..1. */
export type MenuSettings = Settings;

/** What the menu shows when it opens. It works on a copy of the settings: changes come through `MenuCalls.change`. */
export interface MenuModel {
  settings: Readonly<MenuSettings>;
  trips: number;
  /** Seconds played. */
  seconds: number;
  /** Most people on board so far. */
  best?: number;
  /** There is another bus in the drawer. Then a tag hangs from the visor. */
  before?: BusBefore | null;
  /** Night Shift: begin one, go on with the one that waits, or go home from it. null = the story has not ended yet, and nobody has heard of it. */
  night?: 'start' | 'on' | 'home' | null;
  /** Acts reached after the first one: so many pictures more explain how it works. */
  later?: number;
}

/**
 * whole: the one that was there before this one. mended: its save was damaged, but it can be read. copy: it cannot, or it was a smaller one; this is
 * the last one that is known to have started. wreck: nothing can be read, and the text is all there is.
 */
export interface BusBefore {
  kind: 'whole' | 'mended' | 'copy' | 'wreck';
  trips: number;
  seconds: number;
  best: number;
  /** Of a wreck: the text. */
  text?: string;
}

/**
 * hover: another thing has the focus. press: a button gives way. switch: a lever falls over. turn: a knob clicks on by one step,
 * `k` = its new value 0..1. tear: paper is being torn, `k` = how far. open, close: the visor. no: refused. yes: it worked.
 */
export type MenuSound = 'open' | 'close' | 'hover' | 'press' | 'switch' | 'turn' | 'tear' | 'no' | 'yes';

export interface MenuCalls {
  /** The player wants to go on. The menu has closed itself already. */
  resume?: () => void;
  change?: <K extends keyof MenuSettings>(key: K, value: MenuSettings[K]) => void;
  /** The save as text. */
  exportSave?: () => string;
  /** Is this text a good save? null, or why not, in words for the player. Must change nothing. */
  checkSave?: (text: string) => string | null;
  /** Replace the game by this save. Only after `checkSave` said null and the player said yes. null, or why it failed. */
  loadSave?: (text: string) => string | null | void;
  /** Go on with the bus before. Not for a wreck. null, or why it failed. */
  bringBack?: () => string | null | void;
  /** To the night, or home from it. The menu has closed itself already. */
  night?: () => void;
  /** Throw everything away and begin again. The player has held the button for two seconds. */
  startOver?: () => void;
  sound?: (name: MenuSound, k?: number) => void;
}

export type MenuSpot = 'knob' | 'switch' | 'button' | 'text';
