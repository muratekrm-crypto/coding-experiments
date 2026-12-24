// The hint line under the counter (ui/hud.ts) and the hints waiting for it:
// hints in the order they came, every one of them ahead of a notice that can
// wait (a new page in the Employee Handbook), and nothing queued twice under one
// id. A hint shown at once over another still on the line does not lose that
// one: the hint it covered goes back to the front of the queue with the time it
// had left (a notice that can wait, to the front of the notices), and shows again
// when the line is free (M6-29). Every hint keeps how its words are made, so that a
// language changed under it says them again in the new one (relabel; M6-14). No DOM
// here: the HUD writes what the line holds.

/** How a hint takes being covered by another before its time is up. */
export type HintKind =
  /** Something to read (how a new tool works, news, a warning): covered, it comes back after. */
  | 'lasting'
  /** The answer to what the player just did (a refusal, a toggle, a confirmation): covered, its moment has gone. */
  | 'passing';

export interface Waiting {
  /** Queued under this id, it is not queued again while it waits (one put back does not count: its words are made). */
  id: string;
  /** A notice that can wait: hints queued after it still go first. */
  low: boolean;
  /** The words it showed, for a hint put back after it was covered. */
  said?: string;
  /** How those words are made again in another language (a hint put back after it was covered). */
  again?: () => string;
}

/** A hint waiting its turn. */
export interface Queued extends Waiting {
  /** Seconds on the line once it shows. */
  secs: number;
  kind: HintKind;
  /**
   * Its words, made when it shows (null: nothing left to say by then; it is passed over). Given as a maker,
   * they are made by it, and made again by it when the language changes while they are on the line.
   */
  make: () => string | (() => string) | null;
}

/**
 * A covered hint with less than this left (seconds) has been read: it is not put back, so the line does not
 * flicker with the tail of it.
 */
export const BACK_MIN = 1;

/**
 * Put `q` in its place in `queue`: false when one is already waiting under its id with its words still to be
 * made (that one will say whatever this one would). A hint goes behind the hints and ahead of the notices
 * that can wait; a notice goes last.
 */
export function enqueue<T extends Waiting>(queue: T[], q: T): boolean {
  if (queue.some((w) => w.id === q.id && w.said === undefined)) return false;
  const at = q.low ? -1 : queue.findIndex((w) => w.low);
  if (at < 0) queue.push(q);
  else queue.splice(at, 0, q);
  return true;
}

/** The hint line: what it says, for how much longer, and what waits for it. */
export class HintLine {
  /** The words on the line (kept once it has cleared, while they fade). */
  text = '';
  /** Seconds left for the words on the line; 0 when it is clear. */
  left = 0;
  /** Waiting for the line, in the order they will show. */
  readonly queue: Queued[] = [];
  private id = '';
  private kind: HintKind = 'lasting';
  private low = false;
  /** How the words on the line are made (null: words given as they are, which no language change touches). */
  private maker: (() => string) | null = null;

  /** Whether words are on the line. */
  get on(): boolean {
    return this.left > 0;
  }

  /**
   * Show `text` now, for `secs` seconds. A lasting hint it covers, with other words and a second or more
   * left, goes back to the front of the queue with the time it had left; a notice that can wait goes back
   * to the front of the notices, so the hints waiting still go first. The same words shown again stay on
   * the line, for the new time, and are not put back; a copy put back earlier does not show again.
   */
  show(words: string | (() => string), secs: number, id?: string, kind: HintKind = 'lasting'): void {
    const maker = typeof words === 'string' ? null : words;
    const text = maker ? maker() : (words as string);
    if (this.on && this.text !== text && this.kind === 'lasting' && this.left >= BACK_MIN) {
      const said = this.text;
      const again = this.maker ?? undefined;
      const back: Queued = { id: this.id, low: this.low, said, again, secs: this.left, kind: this.kind, make: () => said };
      const at = this.low ? this.queue.findIndex((w) => w.low) : 0;
      this.queue.splice(at < 0 ? this.queue.length : at, 0, back);
    }
    this.put(text, secs, id ?? text, kind, false, maker);
  }

  /**
   * The language changed: the words on the line, and those of every hint waiting to come back, are made again
   * in it (hints still to show make theirs when they show).
   */
  relabel(): void {
    if (this.maker) this.text = this.maker();
    for (const q of this.queue) {
      if (q.said === undefined || !q.again) continue;
      const said = q.again();
      q.said = said;
      q.make = () => said;
    }
  }

  /** Wait for the line (see enqueue): false when one is already waiting under its id. */
  wait(q: Queued): boolean {
    return enqueue(this.queue, q);
  }

  /** Whether the hint under `id` is on the line, or waiting for it (to show, or to come back). */
  has(id: string): boolean {
    return (this.on && this.id === id) || this.queue.some((w) => w.id === id);
  }

  /**
   * What the hint on the line under `id` says has changed: its words are made again by the maker it showed with,
   * and it stays at least `secs` more. False when the line does not hold it, or holds words no maker can make again.
   */
  restate(id: string, secs = 0): boolean {
    if (!this.on || this.id !== id || !this.maker) return false;
    this.text = this.maker();
    this.left = Math.max(this.left, secs);
    return true;
  }

  /** Take what was shown or queued under `id` off the line and out of the queue: what it says no longer holds. */
  drop(id: string): void {
    if (this.on && this.id === id) this.left = 0;
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].id === id) this.queue.splice(i, 1);
  }

  /**
   * The player has shown that they know what the hint under `id` says: on the line it stays for its time, and it
   * does not come back from under another.
   */
  spend(id: string): void {
    if (this.on && this.id === id) this.kind = 'passing';
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].id === id && this.queue[i].said !== undefined) this.queue.splice(i, 1);
  }

  /** Forget every hint waiting to come back: what was covered before now does not return (the ending). */
  dropCovered(): void {
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].said !== undefined) this.queue.splice(i, 1);
  }

  /**
   * Run on `dt` seconds: the words on the line count down, and once the line is clear the next that waits
   * shows (one with nothing left to say by then is passed over).
   */
  frame(dt: number): void {
    if (this.left > 0) this.left = Math.max(0, this.left - dt);
    while (this.left <= 0 && this.queue.length > 0) {
      const next = this.queue.shift()!;
      const made = next.said ?? next.make();
      if (made === null) continue;
      // made again in another language: a covered hint by the maker it had, a waiting one by the maker it gave
      const maker = typeof made === 'function' ? made : next.said !== undefined ? (next.again ?? null) : null;
      this.put(typeof made === 'function' ? made() : made, next.secs, next.id, next.kind, next.low, maker);
    }
  }

  /** Nothing on the line and nothing waiting (a new shift). */
  clear(): void {
    this.queue.length = 0;
    this.left = 0;
  }

  private put(text: string, secs: number, id: string, kind: HintKind, low: boolean, maker: (() => string) | null): void {
    // on the line now: a copy of the same words waiting to come back is not shown again
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].said === text) this.queue.splice(i, 1);
    this.text = text;
    this.left = secs;
    this.id = id;
    this.kind = kind;
    this.low = low;
    this.maker = maker;
  }
}
