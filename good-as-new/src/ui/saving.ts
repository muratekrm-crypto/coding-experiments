/**
 * What has to be asked before a saved game can be lost, without any paper in it, so that it can be
 * tested in Node. `src/app/save.ts` does the work; the drawer and the title show the questions.
 */
import type { Entry, Glance, Saved, Saves, Slot } from '../app/save.ts';
import { DRAWER, moment, QUESTIONS } from '../content/ui.ts';

export type SavesLike = Pick<Saves, 'list' | 'save' | 'load' | 'remove' | 'export' | 'import' | 'on' | 'trouble'>;
export type Folder = Exclude<Slot, 'auto'>;
export interface Answer {
  id: string;
  text: string;
}
/** Shows a question and waits. The last answer always changes nothing. */
export type Asks = (question: { text: string; answers: readonly Answer[] }) => Promise<string>;

export const FOLDERS: readonly Folder[] = ['1', '2', '3'];
export const folderName = (slot: Slot): string => DRAWER.names[slot];

/** A free folder, or the one that was filled longest ago. None that can't be read or is from a later version. */
export function roomFor(entries: readonly Entry[]): { slot: Folder; over: Glance | null } | null {
  const folders = entries.filter((entry): entry is Entry & { slot: Folder } => entry.slot !== 'auto');
  const free = folders.find(({ is }) => is === 'empty');
  if (free !== undefined) return { slot: free.slot, over: null };
  const oldest = folders.filter(({ is, save }) => is === 'held' && save !== null).sort((a, b) => a.save!.at - b.save!.at)[0];
  return oldest === undefined ? null : { slot: oldest.slot, over: oldest.save };
}

/** Puts what one slot holds into another. What was there becomes the one before it. */
export async function copyInto(saves: SavesLike, from: Slot, to: Folder): Promise<boolean> {
  const text = await saves.export(from);
  return text.ok && (await saves.import(text.text, to)).ok;
}

/**
 * True when a new game may begin. Every autosave of a new game goes into the game's own folder, and
 * the second one ends what was in there.
 */
export async function mayBegin(saves: SavesLike, asks: Asks): Promise<boolean> {
  for (;;) {
    const entries = await saves.list();
    const own = entries.find(({ slot }) => slot === 'auto')!;
    if (own.is === 'empty') return true;
    if (own.is === 'unknown') {
      const { text, lose, again, cancel } = QUESTIONS.beginBlind;
      const answer = await asks({ text, answers: [{ id: 'again', text: again }, { id: 'lose', text: lose }, { id: 'cancel', text: cancel }] });
      if (answer === 'again') continue;
      return answer === 'lose';
    }
    if (own.save === null || own.is !== 'held') {
      const { text, lose, cancel } = QUESTIONS.beginDamaged;
      return await asks({ text, answers: [{ id: 'lose', text: lose }, { id: 'cancel', text: cancel }] }) === 'lose';
    }
    const { text, keep, keepOver, lose, cancel } = QUESTIONS.begin;
    const room = roomFor(entries);
    const answer = await asks({
      text: text(moment(own.save)),
      answers: [
        ...(room === null ? [] : [{ id: 'keep', text: room.over === null ? keep(folderName(room.slot)) : keepOver(folderName(room.slot), moment(room.over)) }]),
        { id: 'lose', text: lose }, { id: 'cancel', text: cancel },
      ],
    });
    // If it couldn't be put away, a notice says why, and nothing begins.
    if (answer === 'keep') return copyInto(saves, 'auto', room!.slot);
    return answer === 'lose';
  }
}

/** Opens a folder. If a game is running, it is about to lose its place, so that is asked first. */
export async function openFolder(saves: SavesLike, asks: Asks, slot: Slot, { spare = false, playing = false } = {}): Promise<boolean> {
  if (playing && slot !== 'auto') {
    const room = roomFor((await saves.list()).filter((entry) => entry.slot !== slot));
    const { text, keep, keepOver, yes, cancel } = QUESTIONS.open;
    const answer = await asks({
      text,
      answers: [
        ...(room === null ? [] : [{ id: 'keep', text: room.over === null ? keep(folderName(room.slot)) : keepOver(folderName(room.slot), moment(room.over)) }]),
        { id: 'yes', text: yes }, { id: 'cancel', text: cancel },
      ],
    });
    if (answer === 'cancel') return false;
    if (answer === 'keep' && !(await saves.save(room!.slot)).ok) return false;
  }
  return (await saves.load(slot, { spare })).ok;
}

/** Whether something that is in the folder may be put aside. */
async function mayCover(entry: Entry, asks: Asks): Promise<boolean> {
  if (entry.is !== 'held' || entry.save === null) return true;
  const { text, yes, cancel } = QUESTIONS.over;
  return await asks({ text: text(folderName(entry.slot), moment(entry.save)), answers: [{ id: 'yes', text: yes }, { id: 'cancel', text: cancel }] }) === 'yes';
}

export async function keepIn(saves: SavesLike, asks: Asks, entry: Entry): Promise<Saved | null> {
  return await mayCover(entry, asks) ? saves.save(entry.slot) : null;
}

export async function pasteInto(saves: SavesLike, asks: Asks, entry: Entry, text: string): Promise<Saved | null> {
  return await mayCover(entry, asks) ? saves.import(text, entry.slot) : null;
}

export async function throwAway(saves: SavesLike, asks: Asks, entry: Entry): Promise<boolean> {
  const { text, yes, cancel } = QUESTIONS.away;
  const what = entry.save === null ? null : moment(entry.save);
  const answer = await asks({ text: text(folderName(entry.slot), what), answers: [{ id: 'yes', text: yes }, { id: 'cancel', text: cancel }] });
  return answer === 'yes' && (await saves.remove(entry.slot)).ok;
}

/** Leaving to the title. What only this tab knows is worth a question. */
export async function mayLeave(saves: SavesLike, asks: Asks, copy: () => Promise<unknown>): Promise<boolean> {
  for (;;) {
    const saved = await saves.save('auto');
    if (saved.ok && saves.trouble === null) return true;
    const { text, copy: copyText, yes, cancel } = QUESTIONS.leave;
    const answer = await asks({ text, answers: [{ id: 'copy', text: copyText }, { id: 'yes', text: yes }, { id: 'cancel', text: cancel }] });
    if (answer !== 'copy') return answer === 'yes';
    await copy();
  }
}

/** What `BroadcastChannel` has of a channel, so that a test can bring its own. */
export interface Channel {
  postMessage(message: unknown): void;
  close(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
}

/** A tab that crashes says no goodbye. Seconds between two hellos, and how many of them may stay without an answer. */
const HELLO = { every: 3, unanswered: 3 };

/**
 * Notices when the game is open twice. Every tab says hello and answers a hello. Without
 * `BroadcastChannel` nobody notices, which is all right: saving is safe either way, only the last
 * one wins.
 */
export class Twice {
  /** The other tabs that are known to be open, and how many hellos each has left unanswered. */
  readonly #others = new Map<string, number>();
  #asking: ReturnType<typeof setInterval> | null = null;
  readonly #channel: Channel | null;
  readonly #me: string;
  readonly #changed: (others: number) => void;

  constructor(changed: (others: number) => void, make: () => Channel | null = () => new BroadcastChannel('good-as-new') as Channel, me: string = Math.random().toString(36).slice(2)) {
    this.#changed = changed;
    this.#me = me;
    let channel: Channel | null = null;
    try {
      channel = make();
    } catch {
      // Not there, or not allowed in this frame.
    }
    this.#channel = channel;
    if (channel === null) return;
    channel.onmessage = ({ data }) => {
      const { from, says } = (typeof data === 'object' && data !== null ? data : {}) as { from?: unknown; says?: unknown };
      if (typeof from !== 'string' || from === this.#me) return;
      const before = this.#others.size;
      if (says === 'gone') this.#others.delete(from);
      else this.#others.set(from, 0);
      if (says === 'hello') this.#say('here');
      this.#count(before);
    };
    this.#say('hello');
  }

  /** Are they all still there? Asked by itself as long as others are known. */
  ask(): void {
    const before = this.#others.size;
    for (const [who, unanswered] of this.#others) {
      if (unanswered >= HELLO.unanswered) this.#others.delete(who);
      else this.#others.set(who, unanswered + 1);
    }
    this.#count(before);
    if (this.#others.size > 0) this.#say('hello');
  }

  #count(before: number): void {
    const now = this.#others.size;
    if (now !== before) this.#changed(now);
    if (now > 0) this.#asking ??= setInterval(() => this.ask(), HELLO.every * 1000);
    else this.#rest();
  }

  #rest(): void {
    if (this.#asking !== null) clearInterval(this.#asking);
    this.#asking = null;
  }

  #say(says: 'hello' | 'here' | 'gone'): void {
    try {
      this.#channel?.postMessage({ from: this.#me, says });
    } catch {
      // The channel is closed. Then this tab is going anyway.
    }
  }

  /** When the page closes. */
  leave(): void {
    this.#rest();
    this.#say('gone');
    this.#channel?.close();
  }
}
