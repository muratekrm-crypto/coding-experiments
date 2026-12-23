// Who may sound. A wild player can set off more in a second than anyone can hear; then the least important stops, softly.

export interface Voice {
  kind: string;
  /** Higher is dearer. */
  rank: number;
  from: number;
  to: number;
  /** Fades it out from `at`, however far it has come, and frees it. */
  stop(at: number, fade: number): void;
}

/** Long enough not to click, short enough to make room. */
export const STEAL = 0.03;

export class Voices {
  readonly limit: number;
  private list: Voice[] = [];

  constructor(limit: number) {
    this.limit = limit;
  }

  /** How many are due to sound at that moment. */
  count(at: number, kind?: string): number {
    return this.list.reduce((n, v) => n + Number(v.from <= at && at < v.to && (!kind || v.kind === kind)), 0);
  }

  get known(): readonly Voice[] {
    return this.list;
  }

  /** Forgets what has ended by now. */
  sweep(now: number): void {
    this.list = this.list.filter((v) => v.to > now);
  }

  end(voice: Voice, at: number, fade: number): void {
    if (voice.to <= at) return;
    voice.stop(at, fade);
    voice.to = Math.max(voice.from, at) + fade;
  }

  /**
   * Makes room for a sound from `from` to `to`, now and wherever sounds that are already waiting would meet it. False if everything
   * that would have to go is dearer than the newcomer.
   */
  room(kind: string, most: number, rank: number, from: number, to: number): boolean {
    // Full is only reached where something begins, so only those moments need a look.
    const moments = [from, ...this.list.filter((v) => v.from > from && v.from < to).map((v) => v.from)];
    for (const at of moments) {
      const here = this.list.filter((v) => v.from <= at && at < v.to);
      const same = here.filter((v) => v.kind === kind).sort((a, b) => a.from - b.from);
      for (let extra = same.length - most + 1; extra > 0; extra--) this.end(same.shift()!, at, STEAL);
      const others = here.filter((v) => at < v.to - STEAL).sort((a, b) => a.rank - b.rank || a.to - b.to);
      while (this.count(at + STEAL) >= this.limit) {
        const least = others.shift();
        if (!least || least.rank > rank) return false;
        this.end(least, at, STEAL);
      }
    }
    return true;
  }

  add(voice: Voice): void {
    this.list.push(voice);
  }
}
