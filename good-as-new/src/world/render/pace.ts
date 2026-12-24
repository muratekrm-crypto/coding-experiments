import { QUALITIES, QUALITY } from './quality.ts';
import type { QualityName } from './quality.ts';

/** Pictures a second nobody needs more of. A faster display is welcome to show them. */
const SMOOTH = 1 / 60;
/** A window: this long, and at least so many pictures. Where they take seconds, two of them say enough. */
const LONG_ENOUGH = 0.7;
const ENOUGH = 6;
const VERY_LONG = 3;
/** Pictures after a change that say nothing yet: new buffers are made, the queue runs empty. */
const SETTLING = 2;
/** Longer than this between two pictures, and the computer was asleep. */
const AWAY = 20;
/** So many times as long as the middle one, and a picture is a hitch and not slowness. */
const HITCH = 2.6;
/** What a picture may take, measured against the goal, before something is done, and what counts as fine. */
const TOO_LONG = 1.08;
const FINE = 1.03;
/** So far off that a step at a time would only cost everybody's patience. */
const FAR_OFF = 4;
/** How much of the time has to go with the pixels, or with a simpler picture, for it to have been any use. */
const USEFUL = 0.88;
/** While a simpler picture is wished for and hasn't come yet. */
const HARD_TIMES = 0.5;
/** Slower than this even then, and it can't wait. */
const HOPELESS = 1 / 20;
const PATIENCE = [3, 120] as const;
/** Right after loading everybody is still a little out of breath. */
const FIRST = 1.5;
const STEP = 1 / 16;

/**
 * Finds the finest picture a computer can move smoothly, by trying: first with fewer pixels, then by
 * wishing for a simpler picture. All it ever learns is when the pictures came, so it has to tell apart
 *
 * - a graphics card with too much to do: fewer pixels help, or a simpler picture does;
 * - a display that shows no more pictures, as laptops do to save their battery, or a busy processor:
 *   neither changes anything, so everything comes back and the slower pace is good enough;
 * - one hitch among good pictures, and a tab nobody looked at: nothing happens.
 *
 * It never changes the quality itself, because that takes a moment. Whoever owns it grants `wish` when
 * nobody minds, and tells it with `now`.
 */
export class Pace {
  /** Share of the full width and height to draw with. */
  scale = 1;
  /** Another quality that should be tried as soon as a moment allows. */
  wish: QualityName | null = null;
  /**
   * Behind the title there is less to draw than under a bonnet, and nobody is in the middle of
   * anything. There it wants something in hand and rather wishes too early than too late.
   */
  careful = false;
  /** Somebody has chosen this quality. Then only pixels are given and taken. */
  chosen = false;
  #quality: QualityName;
  #goal = SMOOTH;
  #last: number | null = null;
  #times: number[] = [];
  #skip = SETTLING;
  #first = FIRST;
  /** Where the last way down began: the scale, and what a picture took there. */
  #from: { scale: number; took: number } | null = null;
  /** Whether fewer pixels are of any use on this quality. Null as long as nobody has tried. */
  #pixels: boolean | null = null;
  /** They seemed to be of no use, so they are back. If that costs time after all, this is where to return to. */
  #doubt: { scale: number; took: number } | null = null;
  /** Windows in a row that were too long although nothing is left to take away, and that were far too long. */
  #stuck = 0;
  #far = 0;
  #calm = 0;
  #patience: number = PATIENCE[0];
  /** The scale before the last careful try upwards, until it is known whether that worked. */
  #trying: number | null = null;
  /** The present scale was reached from below. */
  #risen = false;
  /** The quality before this one and what a picture took there at best. */
  #before: { quality: QualityName; took: number } | null = null;
  /** A simpler picture was tried, now or on another day, and was no use either. */
  #given = false;
  /** What a picture took in the last window. */
  #took = 0;

  constructor(quality: QualityName) {
    this.#quality = quality;
  }

  /** Too slow to be played, and only another quality can help: it shouldn't wait for a good moment. */
  get hopeless(): boolean {
    return this.wish !== null && this.#stuck >= 3 && this.#took > HOPELESS;
  }

  get #floor(): number {
    const { smallest } = QUALITY[this.#quality];
    if (this.careful && this.#quality !== 'low' && !this.chosen && !this.#given) return smallest + 0.15;
    return this.wish === null ? smallest : Math.min(smallest, HARD_TIMES);
  }

  /** Nobody has looked for a while, so what the next picture took says nothing. */
  away(): void {
    this.#last = null;
    this.#restart();
  }

  /** The wish is for the finer picture that was there before, since the simpler one was no use. */
  get vain(): boolean {
    return this.#given;
  }

  /** Simpler pictures are known to be no use here. */
  giveUp(): void {
    this.#given = true;
  }

  /** The display shows a picture every so many seconds and no more often. */
  shows(every: number): void {
    this.#goal = Math.max(this.#goal, every);
  }

  /** How large the first pictures may be. A huge window must not begin with minutes of slides. */
  begin(pixels: number): void {
    const usual = { low: 2.1e6, medium: 2.4e6, high: 2.8e6 }[this.#quality];
    if (pixels > usual) this.scale = this.#fit(Math.sqrt(usual / pixels), QUALITY[this.#quality].smallest);
  }

  /** The quality is another one now. */
  now(quality: QualityName): void {
    if (quality === this.#quality) return;
    // Simpler and still slow isn't yet at its end, so it begins a little further down. Finer begins afresh.
    const simpler = QUALITIES.indexOf(quality) < QUALITIES.indexOf(this.#quality);
    this.scale = simpler && this.#pixels !== false ? this.#fit(Math.max(this.scale, 0.8125), 0) : 1;
    this.#quality = quality;
    this.wish = null;
    this.#from = this.#pixels = this.#doubt = null;
    this.#stuck = this.#far = this.#calm = 0;
    this.#patience = PATIENCE[0];
    this.#trying = null;
    this.#risen = false;
    this.#restart();
  }

  /** Every picture, with a clock in seconds that nobody holds. True when `scale` is another one than before. */
  picture(clock: number): boolean {
    const last = this.#last;
    this.#last = clock;
    if (last === null) return false;
    const took = clock - last;
    if (took <= 0) return false;
    if (took > AWAY) {
      this.#restart();
      return false;
    }
    if (this.#first > 0 || this.#skip > 0) {
      this.#first -= took;
      this.#skip--;
      return false;
    }
    this.#times.push(took);
    let long = 0;
    for (const time of this.#times) long += time;
    if (long < LONG_ENOUGH || this.#times.length < (long < VERY_LONG ? ENOUGH : 2)) return false;
    // An average, not the middle: a card that is a little too slow shows itself as a mixture of short and
    // long pictures.
    const times = this.#times.sort((a, b) => a - b);
    const kept = times.filter((time) => time < times[times.length >> 1]! * HITCH);
    this.#times = [];
    const before = this.scale;
    this.#judge(kept.reduce((sum, time) => sum + time, 0) / kept.length, long);
    if (this.scale === before) return false;
    this.#restart();
    return true;
  }

  #restart(): void {
    this.#times = [];
    this.#skip = SETTLING;
  }

  #judge(took: number, long: number): void {
    const load = took / this.#goal;
    this.#took = took;
    if (this.#doubt !== null) {
      const { scale, took: less } = this.#doubt;
      this.#doubt = null;
      if (took > less * 1.15) {
        this.#pixels = true;
        this.scale = scale;
        return;
      }
    }
    if (load <= TOO_LONG) {
      this.#stuck = this.#far = 0;
      this.#from = this.#trying = null;
      // Whatever it was, it is over: this quality is good enough after all.
      if (this.wish !== null && !this.#given && this.scale > QUALITY[this.#quality].smallest) this.wish = this.#before = null;
      if (load > FINE) this.#calm = 0;
      else this.#rise(long);
      return;
    }
    this.#calm = 0;
    // Sooner or later that was one step too far. Next time it waits longer, so the picture never pumps.
    if (this.#risen) this.#patience = Math.min(PATIENCE[1], this.#patience * 2);
    this.#risen = false;
    if (this.#trying !== null) {
      this.scale = this.#trying;
      this.#trying = null;
      return;
    }
    if (load > FAR_OFF && this.#quality !== 'low' && !this.#given && !this.chosen) {
      if (++this.#far >= 2) {
        this.#before = null;
        this.wish = 'low';
        this.#stuck = 3;
      }
    } else this.#far = 0;
    if (this.#pixels !== false && this.scale > this.#floor) {
      this.#from ??= { scale: this.scale, took };
      // Cost goes with the area, so the side goes with the root of what is too much.
      this.scale = this.#fit(Math.min(this.scale - STEP, this.scale * Math.sqrt(0.97 / load)), this.#floor);
      return;
    }
    if (++this.#stuck < 2) return;
    if (this.#pixels === null && this.#from !== null && took > this.#from.took * USEFUL) {
      this.#pixels = false;
      this.#doubt = { scale: this.scale, took };
      this.scale = this.#from.scale;
    }
    this.#wishFor(took);
  }

  /** There is room: a careful step up, and a look at what it costs. */
  #rise(long: number): void {
    this.#calm += long;
    // Displays hold their pace however fast the machine is, so only trying tells.
    if (this.scale >= 1 || this.#calm < this.#patience) return;
    this.#trying = this.scale;
    this.#risen = true;
    this.scale = this.#fit(this.scale + (this.#patience > PATIENCE[0] ? 1 : 2) * STEP, 0);
    this.#calm = 0;
  }

  #wishFor(took: number): void {
    if (this.wish !== null || this.#given || this.chosen) return;
    const before = this.#before;
    if (before !== null && took > before.took * USEFUL) {
      // A simpler picture is no faster either. Then it may as well be the fine one.
      this.#given = true;
      this.#goal = Math.max(this.#goal, before.took * 1.1);
      this.wish = before.quality;
      this.#before = null;
      return;
    }
    const simpler = QUALITIES[QUALITIES.indexOf(this.#quality) - 1];
    if (simpler === undefined) return;
    this.#before = { quality: this.#quality, took };
    this.wish = simpler;
  }

  #fit(scale: number, floor: number): number {
    // Steps of a sixteenth, so that the buffers aren't made anew for nothing.
    return Math.min(1, Math.max(floor, Math.floor(scale / STEP + 1e-6) * STEP));
  }
}
