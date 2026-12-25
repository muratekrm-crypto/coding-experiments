// The copy a page leaves when it is closed in the middle of play. The database answers later, and a page that is being
// closed has no later: a save begun then is lost with the page (docs/SPEC.md: "Do not count on a save at the moment the
// page closes: storage is asynchronous"). The browser's small store writes at once. So the game as it is goes there, as
// a save file with its place among all saves before it, and whoever opens the slot next goes by the newer of the two
// (slots.ts). The next save that lands in the database takes the copy away.

import { fromFile, toFile, type SaveRecord } from './save.ts';

/** The browser's small store that writes at once (localStorage), as far as it is used here. */
export type ClosingStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The store holds some five million characters, and the settings have to go on fitting in. */
const ROOM = 4_000_000;

const keyOf = (slot: number): string => `hts.closing.${slot}`;

export class ClosingCopies {
  private readonly store: ClosingStore | null;

  constructor(store: ClosingStore | null) {
    this.store = store;
  }

  /** Leave a copy, in the place of an earlier one. False when it did not get there. */
  put(slot: number, rec: SaveRecord): boolean {
    const text = `${rec.order} ${toFile(rec)}`;
    if (!this.store || text.length > ROOM) return false;
    try {
      this.store.setItem(keyOf(slot), text);
      return true;
    } catch {
      return false;
    }
  }

  /** The copy left for a slot, whole and with its sums right, or null: the slot's own saves stand without it. */
  get(slot: number): SaveRecord | null {
    try {
      const text = this.store?.getItem(keyOf(slot));
      if (!text) return null;
      const at = text.indexOf(' ');
      return { ...fromFile(text.slice(at + 1)), order: Number(text.slice(0, at)) };
    } catch {
      return null;
    }
  }

  drop(slot: number): void {
    try {
      this.store?.removeItem(keyOf(slot));
    } catch {
      // it stays, and is older than the slot's next save
    }
  }
}
