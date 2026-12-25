// A shift's keeper (src/app/shift.ts) as src/main.ts puts it together, with the page's side written down: what it is
// told, what the player is asked, and what they answer.

import { ShiftManager, type ShiftParts } from '../../src/app/shift.ts';
import { Slots } from '../../src/app/slots.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { MemoryLocks } from '../../src/platform/locks.ts';
import { MemoryRecords, type StorageTrouble } from '../../src/platform/storage.ts';
import { attachSim, newGameState, type Sim } from '../../src/sim/index.ts';
import { MODE_FIRST } from '../../src/sim/modes.ts';
import { secondHelping } from '../../src/sim/seconds.ts';
import type { TitleScreen, TitleState } from '../../src/ui/title.ts';
import { newSim, worldFor } from './helpers.ts';

/** A store whose writes fail for as long as `down` says why. */
export class Disk extends MemoryRecords {
  down: StorageTrouble | null = null;
  override commit(...args: Parameters<MemoryRecords['commit']>): Promise<void> {
    this.failNext = this.down;
    return super.commit(...args);
  }
}

export interface Desk {
  shift: ShiftManager;
  /** What the page was told, in order: 'halt', 'stays', 'ended'. */
  calls: string[];
  /** The questions asked over the break card: their lines. */
  asked: string[][];
  /** What was asked on the title. */
  onTitle: string[][];
  /** What the player was told about saving. */
  told: (StorageTrouble | null)[];
  /** The Second Helpings begun: how, and on what. */
  helped: { mode: number; plate: number }[];
  /** What was put behind the title, one after another. */
  shown: Sim[];
  title: () => TitleState;
  sim: () => Sim;
}

/** The layout of every Second Helping here: not the house donut's, as in the game. */
export const SECOND_SEED = 4321;

/**
 * `answers`: what the player presses when asked over the break card, one by one; `onTheTitle`: when asked over the title
 * (after them, Cancel). A shift is begun in slot 1 and saved, unless the page is only `opened`: then its title is up.
 */
export async function desk(store: MemoryRecords | null, answers: string[] = [], onTheTitle: string[] = [], opened = false): Promise<Desk> {
  const calls: string[] = [];
  const asked: string[][] = [];
  const onTitle: string[][] = [];
  const told: (StorageTrouble | null)[] = [];
  const helped: { mode: number; plate: number }[] = [];
  const shown: Sim[] = [];
  let sim = newSim();
  let state: TitleState | null = null;
  const title = {
    render: (s: TitleState) => (state = s),
    show: () => undefined,
    ask: (lines: string[]) => (onTitle.push([...lines]), Promise.resolve(onTheTitle.shift() ?? 'cancel')),
    say: () => Promise.resolve(),
  };
  const parts: ShiftParts = {
    slots: new Slots(store, new MemoryLocks(new Set())),
    title: title as unknown as TitleScreen,
    worldFor,
    newSeed: () => HOUSE_SEED,
    drawSeed: () => SECOND_SEED,
    newSim: (w, plate) => attachSim(w, newGameState(w, MODE_FIRST, plate)),
    secondsSim: (prev, w, mode, plate) => {
      helped.push({ mode, plate });
      return attachSim(w, secondHelping(prev, w, mode, plate));
    },
    gesture: () => undefined,
    releasePointer: () => undefined,
    began: (b) => (sim = b.sim),
    halt: () => calls.push('halt'),
    stays: () => calls.push('stays'),
    ended: () => calls.push('ended'),
    ask: (lines) => {
      asked.push([...lines]);
      const a = answers.shift();
      if (a === undefined) throw new Error(`a question nobody expected: ${lines.join(' ')}`);
      return Promise.resolve(a);
    },
    picture: (s) => shown.push((sim = s)),
    painted: () => Promise.resolve(),
    extras: () => ({ yaw: 0, pitch: 0, ui: { seenLocker: false, visited: [] } }),
    sim: () => sim,
    trouble: (k) => told.push(k),
  };
  const shift = new ShiftManager(parts);
  if (opened) {
    shift.preparing = false;
    await shift.refresh();
    await shift.showing;
  } else {
    await shift.startNow(1);
    await shift.save();
  }
  return { shift, calls, asked, onTitle, told, helped, shown, title: () => state!, sim: () => sim };
}
