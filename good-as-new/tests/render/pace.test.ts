/** The picture finds its own pace on computers that only exist here. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Pace } from '../../src/world/render/pace.ts';
import { QUALITIES } from '../../src/world/render/quality.ts';
import type { QualityName } from '../../src/world/render/quality.ts';

interface Computer {
  /** Milliseconds the graphics card needs for a full picture, and which part of them doesn't care for pixels. */
  card: Record<QualityName, number>;
  still?: number;
  /** Milliseconds the processor needs, which does its work beside the card. */
  processor?: number;
  /** Pictures the display shows in a second at most. */
  display?: number | ((clock: number) => number);
  /** Every so many seconds something else takes 300 ms. */
  hitches?: number;
  /** From when to when everything takes three times as long, because there is something else to do. */
  busy?: readonly [number, number];
}

/** What somebody would see in front of it: how it ends, how often it changed, and how smooth it was. */
class Sitting {
  readonly pace: Pace;
  readonly computer: Computer;
  quality: QualityName;
  clock = 10;
  /** When the card has finished what it was told. */
  #ready = 10;
  #next = 0;
  changes = 0;
  readonly qualities: QualityName[] = [];
  /** Whether a change of quality is allowed. */
  covered = true;
  /** How much heavier this view is than the one behind the title. */
  weight = 1;
  /** Seconds a change of quality takes, while the last picture stands still. */
  readonly making = 3;
  #seed = 7;

  constructor(computer: Computer, quality: QualityName = 'high') {
    this.computer = computer;
    this.quality = quality;
    this.pace = new Pace(quality);
    this.pace.careful = true;
  }

  #dice(): number {
    this.#seed = (this.#seed * 16807) % 2147483647;
    return this.#seed / 2147483647;
  }

  /** Looks on for so many seconds; the result is how many pictures there were in each of the last ones. */
  watch(seconds: number): number {
    const { card, still = 0.2, processor = 4, display = 60, hitches = 0, busy = [0, 0] } = this.computer;
    const end = this.clock + seconds;
    const half = this.clock + seconds / 2;
    let shown = 0;
    while (this.clock < end) {
      const every = 1 / (typeof display === 'number' ? display : display(this.clock));
      const full = card[this.quality] * this.weight;
      let work = Math.max(full * (still + (1 - still) * this.pace.scale ** 2), processor) / 1000;
      work *= 0.96 + 0.08 * this.#dice();
      if (this.clock > busy[0] && this.clock < busy[1]) work *= 3;
      if (hitches > 0 && this.clock > this.#next) {
        this.#next = this.clock + hitches;
        work += 0.3;
      }
      // The card may be a picture behind, but not more; the display waits for its own beat.
      this.#ready = Math.max(this.#ready, this.clock - every) + work;
      this.clock = Math.max(Math.floor(this.clock / every + 1 + 1e-6), Math.ceil(this.#ready / every - 1e-6)) * every;
      if (this.clock > half) shown++;
      if (this.pace.picture(this.clock)) this.changes++;
      const { wish } = this.pace;
      if (wish !== null && (this.covered || this.pace.hopeless)) {
        this.clock += this.making;
        this.#ready = this.clock;
        this.qualities.push(wish);
        this.quality = wish;
        this.pace.now(wish);
      }
    }
    return shown / (seconds / 2);
  }

  /** From the title into the game, where there is more to draw and nobody wants to be disturbed. */
  play(weight = 1.35): void {
    this.covered = this.pace.careful = false;
    this.weight = weight;
  }
}

test('a strong computer keeps everything, for hours', () => {
  const at = new Sitting({ card: { low: 2, medium: 4, high: 7 } });
  at.watch(10);
  at.play();
  assert.ok(at.watch(1200) > 59);
  assert.deepEqual([at.quality, at.pace.scale, at.changes], ['high', 1, 0]);
});

test('a little too slow: fewer pixels under the bonnet, and the quality stays', () => {
  const at = new Sitting({ card: { low: 6, medium: 11, high: 15 } });
  at.watch(10);
  assert.equal(at.pace.scale, 1);
  at.play(1.6);
  assert.ok(at.watch(20) > 54);
  assert.equal(at.quality, 'high');
  assert.ok(at.pace.scale >= 0.7 && at.pace.scale < 1, `${at.pace.scale}`);
});

test('an old laptop ends with a simpler picture before anybody has begun to play', () => {
  const at = new Sitting({ card: { low: 13, medium: 26, high: 60 } });
  assert.ok(at.watch(24) > 55, 'smooth behind the title');
  assert.deepEqual(at.qualities, ['medium']);
  at.play();
  assert.ok(at.watch(30) > 54);
});

test('a very slow one gets the simplest picture and is then left in peace', () => {
  const at = new Sitting({ card: { low: 90, medium: 190, high: 400 } });
  at.watch(60);
  assert.deepEqual([at.quality, at.pace.scale], ['low', 0.5]);
  const { changes } = at;
  at.play();
  at.watch(600);
  assert.ok(at.changes - changes <= 2, `${at.changes - changes} changes`);
});

test('whoever presses New game at once is helped behind the next paper', () => {
  const at = new Sitting({ card: { low: 9, medium: 15, high: 34 } });
  at.watch(0.5);
  at.play();
  at.watch(12);
  assert.equal(at.quality, 'high', 'nobody interrupts');
  assert.equal(at.pace.wish, 'medium');
  assert.equal(at.pace.scale, 0.5, 'and until then there are still fewer pixels');
  at.covered = true;
  at.watch(5);
  at.covered = false;
  assert.ok(at.watch(12) > 54);
  assert.equal(at.quality, 'medium');
});

test('but nobody has to go on with ten pictures a second', () => {
  const at = new Sitting({ card: { low: 14, medium: 60, high: 250 } });
  at.watch(0.5);
  at.play();
  at.watch(12);
  assert.equal(at.quality, 'low', 'it is changed on the spot');
  assert.ok(at.watch(20) > 54);
});

test('even where a picture takes seconds, two of them are enough to do something about it', () => {
  const at = new Sitting({ card: { low: 300, medium: 900, high: 1800 } });
  at.watch(25);
  assert.deepEqual([at.quality, at.pace.scale], ['low', 0.5]);
});

test('a laptop that saves its battery loses nothing', () => {
  const at = new Sitting({ card: { low: 2, medium: 4, high: 9 }, display: 30 });
  at.pace.shows(1 / 30);
  at.watch(10);
  at.play();
  at.watch(120);
  assert.deepEqual([at.quality, at.pace.scale, at.changes], ['high', 1, 0]);
});

test('nor does one that begins to do so in the middle of a job', () => {
  const at = new Sitting({ card: { low: 2, medium: 4, high: 9 }, display: (clock) => (clock < 40 ? 60 : 30) });
  at.watch(10);
  at.play();
  at.watch(60);
  assert.equal(at.pace.scale, 1, 'the pixels were no use, so they are back');
  at.covered = true;
  at.watch(30);
  at.covered = false;
  at.watch(60);
  assert.deepEqual([at.quality, at.pace.scale], ['high', 1]);
  const { changes, qualities: { length } } = at;
  at.covered = true;
  at.watch(600);
  assert.deepEqual([at.changes, at.qualities.length], [changes, length], 'and it is not asked again');
});

test('a slow processor is not made up for with pixels', () => {
  const at = new Sitting({ card: { low: 2, medium: 4, high: 8 }, processor: 28 });
  at.watch(60);
  assert.deepEqual([at.quality, at.pace.scale], ['high', 1]);
});

test('hitches and a tab in the background change nothing', () => {
  const at = new Sitting({ card: { low: 4, medium: 7, high: 11 }, hitches: 5 });
  at.watch(120);
  for (let i = 0; i < 20; i++) {
    // Asleep for a minute, or somebody looked at another tab for a while.
    at.clock += i % 2 === 0 ? 60 : 5;
    if (i % 2 === 1) at.pace.away();
    at.watch(3);
  }
  assert.deepEqual([at.quality, at.pace.scale, at.changes], ['high', 1, 0]);
});

test('a computer that was busy with something else for a while gets everything back', () => {
  const card = { low: 5, medium: 8, high: 13 };
  const early = new Sitting({ card, busy: [10, 11] });
  early.watch(30);
  assert.deepEqual([early.quality, early.changes], ['high', 0], 'out of breath after loading');
  const later = new Sitting({ card, busy: [30, 40] });
  later.watch(5);
  later.play(1);
  later.watch(24);
  assert.equal(later.pace.wish, 'medium');
  later.watch(60);
  assert.deepEqual([later.quality, later.pace.wish, later.pace.scale], ['high', null, 1]);
});

test('on the edge the picture does not pump', () => {
  for (const ms of [18, 20, 22, 24, 27]) {
    const at = new Sitting({ card: { low: 5, medium: 10, high: ms }, still: 0.3 });
    at.pace.careful = false;
    at.play(1);
    at.watch(600);
    assert.ok(at.changes <= 26, `${ms} ms: ${at.changes} changes in ten minutes`);
    assert.ok(at.watch(60) > 54, `${ms} ms: smooth`);
    assert.equal(at.quality, 'high');
  }
});

test('a huge window does not begin with a huge picture, but gets it when there is room', () => {
  const at = new Sitting({ card: { low: 2, medium: 5, high: 9 } });
  at.pace.begin(3840 * 2160);
  assert.ok(at.pace.scale < 0.75);
  at.watch(40);
  assert.equal(at.pace.scale, 1);
  const small = new Pace('high');
  small.begin(1920 * 1080);
  assert.equal(small.scale, 1);
});

test('whatever the computer, it comes to rest', () => {
  for (const high of [5, 12, 17, 23, 35, 55, 90, 160, 300]) {
    for (const medium of [0.45, 0.7, 0.95]) for (const low of [0.2, 0.5, 0.9]) for (const still of [0.05, 0.5, 0.9]) {
      const at = new Sitting({ card: { high, medium: high * medium, low: high * medium * low }, still, processor: 6 });
      at.watch(60);
      const { quality, qualities: { length } } = at;
      at.watch(300);
      const what = JSON.stringify({ high, medium, low, still, quality: at.quality, scale: at.pace.scale, qualities: at.qualities });
      assert.equal(at.quality, quality, what);
      assert.ok(at.qualities.length === length && length <= 4, what);
      assert.ok(QUALITIES.includes(at.quality));
    }
  }
});
