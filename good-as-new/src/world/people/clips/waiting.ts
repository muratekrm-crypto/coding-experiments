/**
 * What people do while nobody asks them for anything. Nobody waits by the clock: for a while there
 * is nothing at all, then something small, then two things after each other. What somebody has just
 * done he doesn't do again soon, and what happens in the shop comes first.
 */
import type { Args, At, Layer, Stage } from './actor.ts';
import type { ClipName } from './index.ts';

interface Habit {
  readonly clip: ClipName;
  /** How much he likes it, against the others. */
  readonly often: number;
  /** Seconds before it may come again, at the least. */
  readonly rest: number;
  /** Places and things without which it makes no sense. */
  readonly needs?: readonly string[];
  /** Only on a chair, or only on his feet. Left out: both. */
  readonly on?: 'seat' | 'feet';
  readonly args?: Args;
  /** What gladly comes right after it, so that two habits make one thought. */
  readonly then?: ClipName;
}

const habit = (clip: ClipName, often: number, rest: number, more: Omit<Habit, 'clip' | 'often' | 'rest'> = {}): Habit => ({ clip, often, rest, ...more });

const HABITS_OF: Readonly<Record<string, readonly Habit[]>> = {
  hayri: [
    habit('hat_brim', 4, 26, { needs: ['hat'] }), habit('hat_dust', 1.6, 110, { needs: ['hat'] }),
    habit('notebook', 2.4, 95, { needs: ['notebook'], then: 'peers' }), habit('laces', 1.3, 170, { on: 'feet', then: 'heels' }),
    habit('calendar', 5, 520, { on: 'feet', needs: ['calendar'], then: 'compares' }), habit('compares', 2.4, 85, { then: 'notebook' }),
    habit('spot', 1.8, 190, { on: 'feet', needs: ['car.edge l'] }), habit('bow_tie', 1.8, 75), habit('heels', 2.2, 48, { on: 'feet' }),
    habit('map', 1.6, 150), habit('sighs', 1.6, 60), habit('peers', 2, 55, { on: 'feet', needs: ['car.engine'] }),
  ],
  fikret: [
    habit('seeds', 5.5, 17, { then: 'seeds' }), habit('chain', 1.8, 70), habit('no_watch', 2.6, 75, { then: 'sighs' }), habit('two_arms', 1.5, 210),
    habit('stretches', 1.3, 170, { on: 'feet' }), habit('tyre', 1.6, 190, { on: 'feet', needs: ['car.wheel_front'] }), habit('greets', 2, 65, { then: 'seeds' }),
    habit('hair', 1.7, 90), habit('drums', 1.9, 50), habit('peers', 1.8, 55, { on: 'feet', needs: ['car.engine'] }),
    habit('leans', 2.4, 150, { on: 'feet', needs: ['car.engine'], args: { at: 'car.lean l', much: 40 }, then: 'seeds' }), habit('sighs', 1, 90),
  ],
  sabri: [
    habit('tea_watched', 3.4, 60), habit('works_along', 3, 80, { needs: ['car.engine'] }), habit('fingers', 2.2, 60), habit('rubs_hands', 1.3, 130), habit('moustache', 2.6, 48), habit('nods_off', 1.8, 210, { on: 'seat', then: 'moustache' }),
    habit('chalk', 1.4, 200), habit('palm', 1.4, 260, { on: 'feet', needs: ['car.edge r'] }), habit('neck', 1.1, 110), habit('sighs', 1.8, 70),
  ],
};
const ANYBODY: readonly Habit[] = [
  habit('watch', 2.6, 45, { then: 'sighs' }), habit('neck', 1.6, 60), habit('nose', 1.6, 70), habit('kicks', 1.6, 80, { on: 'feet' }), habit('rubs_hands', 1.6, 70),
  habit('straightens', 1.8, 75), habit('peers', 2.6, 40, { on: 'feet', needs: ['car.engine'] }), habit('sighs', 2, 50), habit('heels', 1.4, 60, { on: 'feet' }),
  habit('stretches', 0.7, 240, { on: 'feet' }), habit('drums', 1, 90), habit('hair', 1, 110),
];

/** What somebody does when something happens. Left out: he looks. */
const MINDS: Readonly<Record<string, Readonly<Record<string, ClipName>>>> = {
  // The rest of the shop jumps; the only one who can't hear it puts out his hand.
  sabri: { compressor: 'feels_wall', well_done: 'nearer', bang: 'peers' },
};
/** Seconds of a scream with nobody at work before he has something to say about it. */
const PATIENCE = 30;
/** What happened longer ago than this is no news, seconds. */
const NEWS = 5;

export interface WaitingNow {
  on: boolean;
  /** Seconds until something comes, and how long ago he did what. */
  lull: number;
  had: Partial<Record<ClipName, number>>;
  /** What came after what, the last few times. */
  after: Partial<Record<ClipName, readonly ClipName[]>>;
  last: ClipName | null;
  next: ClipName | null;
  /** How long it has been screaming with nobody at work. */
  bears: number;
}

export class Waiting {
  on = false;
  readonly #who: string;
  readonly #habits: readonly Habit[];
  readonly #luck: () => number;
  /** When it was over, in poses. */
  readonly #had = new Map<ClipName, number>();
  /** Two things in the same order again are what one notices first. */
  readonly #after = new Map<ClipName, readonly ClipName[]>();
  #last: ClipName | null = null;
  #next: ClipName | null = null;
  #due = 60;
  #busy = false;
  #news: { clip: ClipName; at: At | null; when: number | null } | null = null;
  #screams: number | null = null;
  #heard = '';
  #running: ClipName | null = null;
  /** Not before then does he make room again. */
  #room = 0;

  constructor(who: string, luck: () => number) {
    this.#who = who;
    this.#habits = HABITS_OF[who] ?? ANYBODY;
    this.#luck = luck;
    this.#due = 20 + luck() * 60;
  }

  notice(what: string, at: At | null): void {
    // Somebody is at it: that is all he wanted.
    if (what === 'work') this.#screams = null;
    else this.#news = { clip: MINDS[this.#who]?.[what] ?? 'startled', at, when: null };
  }

  /** Once a pose. Says what he begins now, if anything. */
  next(stage: Stage, busy: ReadonlySet<Layer>, clock: number, running: boolean): { name: ClipName; args: Args; seed: number } | null {
    const { engine, noise } = stage.ears;
    if (engine !== 2 || noise !== 'screams') this.#screams = null;
    else this.#screams ??= clock;
    if (!this.on) return null;
    if (busy.has('body') || busy.has('hands') || busy.has('eyes')) {
      this.#busy = true;
      return null;
    }
    // Nobody has to be walked through.
    if (clock > this.#room && !stage.puppet.moves.sits && stage.puppet.still && (stage.around.ways?.aside(stage, stage.puppet.moves.root) ?? null) !== null) {
      this.#room = clock + 30;
      return this.#begin('lets_pass', {}, clock);
    }
    // Whoever has just been asked for something collects himself first.
    if (this.#busy) this.#due = Math.max(this.#due, clock + 18 + this.#luck() * 30);
    this.#busy = false;
    const news = this.#news;
    if (news !== null) {
      news.when ??= clock;
      if (clock - news.when > NEWS * 12) this.#news = null;
      else if (clock - news.when > 3 + this.#luck() * 3) {
        this.#news = null;
        return this.#begin(news.clip, news.at === null ? {} : { at: news.at }, clock);
      }
    }
    if (this.#screams !== null && clock - this.#screams > PATIENCE * 12 && this.#running !== 'minds') {
      this.#screams = clock - (PATIENCE - 14 - this.#luck() * 8) * 12;
      return this.#begin('minds', {}, clock);
    }
    // A car that starts to sound different is news as well.
    const heard = engine === 0 ? '' : engine === 1 ? 'starts' : noise;
    if (heard !== this.#heard) {
      this.#heard = heard;
      if (heard !== '' && heard !== 'starts') return this.#begin('hears', { much: heard === 'screams' ? 1e5 : 110 + this.#luck() * 60 }, clock);
    }
    if (running) return null;
    if (this.#running !== null) {
      this.#had.set(this.#running, clock);
      this.#running = null;
      this.#due = clock + this.#lull();
    }
    if (clock < this.#due) return null;
    const chosen = this.#choose(stage, clock);
    if (chosen === null) {
      this.#due = clock + 12;
      return null;
    }
    if (this.#last !== null) this.#after.set(this.#last, [chosen.clip, ...this.#after.get(this.#last) ?? []].slice(0, 3));
    this.#last = chosen.clip;
    this.#next = chosen.then !== undefined && this.#luck() < 0.45 ? chosen.then : null;
    return this.#begin(chosen.clip, chosen.args ?? {}, clock);
  }

  #begin(name: ClipName, args: Args, clock: number): { name: ClipName; args: Args; seed: number } {
    if (this.#running !== null) this.#had.set(this.#running, clock);
    this.#running = name;
    return { name, args, seed: Math.floor(this.#luck() * 2 ** 31) };
  }

  /** Mostly a few seconds, now and then a quarter of a minute in which he just stands there. */
  #lull(): number {
    const luck = this.#luck();
    if (this.#next !== null) return 4 + luck * 22;
    return 12 * (luck < 0.25 ? 0.6 + luck * 5 : luck < 0.85 ? 2.5 + (luck - 0.25) * 9 : 9 + (luck - 0.85) * 60);
  }

  #choose(stage: Stage, clock: number): Habit | null {
    const feet = !stage.puppet.moves.sits;
    const can = this.#habits.filter(({ clip, rest, needs = [], on }) =>
      (on === undefined || (on === 'feet') === feet)
      && clock - (this.#had.get(clip) ?? -Infinity) > rest * 12
      && needs.every((name) => stage.things.where(name as never) !== null || stage.around.where(name) !== null));
    const meant = can.find(({ clip }) => clip === this.#next);
    this.#next = null;
    if (meant !== undefined) return meant;
    // What he hasn't done for long comes more easily.
    const after = (this.#last === null ? undefined : this.#after.get(this.#last)) ?? [];
    const wish = can.map(({ clip, often, rest }) => {
      const since = clock - (this.#had.get(clip) ?? clock - rest * 30);
      return often * Math.min(2.5, since / (rest * 12)) * (after.includes(clip) ? 0.04 : 1);
    });
    let left = this.#luck() * wish.reduce((a, b) => a + b, 0);
    for (const [i, much] of wish.entries()) if ((left -= much) <= 0 && much > 0) return can[i] as Habit;
    return null;
  }

  save(clock: number): WaitingNow {
    return {
      on: this.on, lull: Math.max(0, this.#due - clock) / 12, next: this.#next, last: this.#last, after: Object.fromEntries(this.#after), bears: this.#screams === null ? 0 : (clock - this.#screams) / 12,
      had: Object.fromEntries([...this.#had].map(([clip, when]) => [clip, Math.round((clock - when) / 12)])),
    };
  }

  load({ on, lull, had, after, last, next, bears }: WaitingNow, clock: number, running: ClipName | null): void {
    this.on = on;
    this.#due = clock + lull * 12;
    this.#next = next;
    this.#last = last;
    this.#running = running;
    this.#screams = bears > 0 ? clock - bears * 12 : null;
    this.#news = null;
    this.#had.clear();
    for (const [clip, ago] of Object.entries(had) as [ClipName, number][]) this.#had.set(clip, clock - ago * 12);
    this.#after.clear();
    for (const [clip, then] of Object.entries(after) as [ClipName, readonly ClipName[]][]) this.#after.set(clip, then);
  }
}
