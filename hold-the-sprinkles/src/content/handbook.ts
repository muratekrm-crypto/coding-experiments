// The Employee Handbook (docs/SPEC.md, "Onboarding": a help page that "explains
// every system in a few lines each and unlocks its pages as systems appear").
// Each page is issued when its system appears: from the start, when a stat it
// names is set (an unlock bought), or at a moment of the shift (the first Gold
// Star, the first find uncovered, a zone certified, a small moment's first
// time). Its words are in the string table, `hb.<id>.title` and `hb.<id>.l1` up
// to `hb.<id>.l<lines>`, in both languages: plain mechanics first, and on most
// pages one numbered rule in management's voice to finish. Numbers that a table
// sets are filled in from the table when the page is shown (ui/handbookdata.ts),
// so retuning cannot leave a page behind. Pages keep this order, which is
// roughly the order a shift meets them; a page not yet issued shows only its
// number.

import type { MomentDef } from './moments.ts';
import type { StatKey } from './stats.ts';
import { WORLD_GEN } from './zones.ts';

/** When a page is issued: any one of these is enough. */
export type PageOpens =
  /** From the start of the shift. */
  | { always: true }
  /** A stat is set (an unlock bought): the derived stat is 1 or more. */
  | { stat: StatKey }
  /** Zone `cert` is certified. */
  | { cert: number }
  /** A Gold Star has been earned. */
  | { star: true }
  /** A find has been uncovered, by anyone (or picked up). */
  | { find: true }
  /** A small moment has happened once. */
  | { moment: MomentDef['id'] };

export interface HandbookPage {
  id: string;
  opens: readonly PageOpens[];
  /** Lines of text: hb.<id>.l1 up to hb.<id>.l<lines>. */
  lines: number;
  /** The last line is one of management's numbered rules (the page sets it apart). */
  rule: boolean;
}

const ALWAYS: readonly PageOpens[] = [{ always: true }];

export const HANDBOOK: readonly HandbookPage[] = [
  { id: 'controls', opens: ALWAYS, lines: 2, rule: false },
  { id: 'job', opens: ALWAYS, lines: 5, rule: true },
  { id: 'contract', opens: ALWAYS, lines: 4, rule: true },
  { id: 'locker', opens: ALWAYS, lines: 3, rule: true },
  { id: 'tickets', opens: ALWAYS, lines: 4, rule: true },
  { id: 'tiles', opens: ALWAYS, lines: 3, rule: false },
  { id: 'zones', opens: ALWAYS, lines: 3, rule: false },
  { id: 'map', opens: ALWAYS, lines: 3, rule: false },
  { id: 'clock', opens: ALWAYS, lines: 3, rule: true },
  { id: 'stars', opens: [{ star: true }], lines: 4, rule: true },
  { id: 'brush', opens: [{ stat: 'brushUnlocked' }], lines: 3, rule: true },
  { id: 'fly', opens: [{ moment: 'housefly' }], lines: 2, rule: true },
  { id: 'inlets', opens: [{ stat: 'inletPermits' }], lines: 3, rule: false },
  { id: 'finds', opens: [{ find: true }, { stat: 'forkUnlocked' }], lines: 4, rule: true },
  { id: 'ants', opens: [{ stat: 'antsUnlocked' }], lines: 4, rule: true },
  { id: 'away', opens: [{ stat: 'antsUnlocked' }], lines: 3, rule: false },
  { id: 'mug', opens: [{ moment: 'mugDrip' }], lines: 3, rule: true },
  { id: 'scraper', opens: [{ stat: 'scraperUnlocked' }], lines: 3, rule: false },
  { id: 'pager', opens: [{ stat: 'pager' }], lines: 2, rule: true },
  { id: 'fork', opens: [{ stat: 'forkUnlocked' }], lines: 4, rule: true },
  { id: 'tubes', opens: [{ stat: 'tubePass' }], lines: 3, rule: true },
  { id: 'rush', opens: [{ moment: 'lunchRush' }], lines: 2, rule: true },
  { id: 'candy', opens: [{ cert: WORLD_GEN.candyFirstZone }], lines: 4, rule: true },
  { id: 'hookup', opens: [{ stat: 'hookupUnlocked' }], lines: 3, rule: true },
  { id: 'vac', opens: [{ stat: 'vacUnlocked' }], lines: 3, rule: true },
  { id: 'bots', opens: [{ stat: 'botsUnlocked' }], lines: 4, rule: true },
  { id: 'zipline', opens: [{ stat: 'zipline' }], lines: 2, rule: true },
  { id: 'posts', opens: [{ stat: 'postsUnlocked' }], lines: 3, rule: true },
  { id: 'glazier', opens: [{ stat: 'rideUnlocked' }], lines: 4, rule: true },
  { id: 'flies', opens: [{ stat: 'fliesUnlocked' }, { stat: 'flyFlag' }], lines: 4, rule: true },
  { id: 'fan', opens: [{ stat: 'fanUnlocked' }], lines: 5, rule: true },
];

/** A page's place in HANDBOOK by id (-1 if there is none). */
export function handbookIndex(id: string): number {
  return HANDBOOK.findIndex((p) => p.id === id);
}

/**
 * The controls page: one row per thing the player can do, with what it is
 * bound to on each device as the bindings stand (read when the page is shown,
 * so a rebinding shows at once). Actions are named as in platform/input.ts.
 * `set` reads a run of actions across, position by position ("W A S D / ↑ ← ↓
 * →", a stick's four directions as the stick); `each` lists each action's
 * own keys one after another ("Wheel↓ / Wheel↑"). Every action is on it but
 * those in CONTROLS_UNLISTED.
 */
export interface ControlRow {
  id: string;
  actions: readonly string[];
  show: 'set' | 'each';
  /** With nothing bound on the keyboard, the mouse does it (looking around). */
  mouse?: boolean;
  /** Listed only once this stat is set: the fork's row waits for the fork. */
  stat?: StatKey;
}

export const CONTROL_ROWS: readonly ControlRow[] = [
  { id: 'walk', actions: ['moveF', 'moveL', 'moveB', 'moveR'], show: 'set' },
  { id: 'look', actions: ['lookL', 'lookR', 'lookU', 'lookD'], show: 'set', mouse: true },
  { id: 'use', actions: ['use'], show: 'each' },
  { id: 'steady', actions: ['steady'], show: 'each' },
  { id: 'interact', actions: ['interact'], show: 'each' },
  { id: 'hop', actions: ['hop'], show: 'each' },
  { id: 'sprint', actions: ['sprint'], show: 'each' },
  { id: 'tools', actions: ['tool1', 'tool2', 'tool3', 'tool4', 'tool5', 'tool6'], show: 'set' },
  { id: 'toolCycle', actions: ['toolNext', 'toolPrev'], show: 'each' },
  { id: 'fork', actions: ['fork'], show: 'each', stat: 'forkUnlocked' },
  { id: 'gust', actions: ['gust'], show: 'each', stat: 'fanUnlocked' },
  { id: 'laneLock', actions: ['laneLock'], show: 'each' },
  { id: 'autoWalk', actions: ['autoWalk'], show: 'each' },
  { id: 'catalog', actions: ['catalog'], show: 'each' },
  { id: 'map', actions: ['map'], show: 'each' },
  { id: 'tickets', actions: ['tickets'], show: 'each' },
  { id: 'handbook', actions: ['handbook'], show: 'each' },
  { id: 'pause', actions: ['pause'], show: 'each' },
  { id: 'fullscreen', actions: ['fullscreen'], show: 'each' },
  { id: 'perf', actions: ['perf'], show: 'each' },
];

/** Actions the controls page leaves out: none since the performance overlay's key does something (M6-23). */
export const CONTROLS_UNLISTED: readonly string[] = [];
