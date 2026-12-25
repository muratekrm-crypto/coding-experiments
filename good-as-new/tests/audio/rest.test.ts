/** Whoever is silent is taken off, and nobody misses how something begins. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RESTS, Joined, Rest } from '../../src/audio/worklet/rest.ts';
import type { Report } from '../../src/audio/worklet/rest.ts';

/** Samples a second. So few that one can look at hours. */
const RATE = 1000;
const PIECE = 10;

/** A voice whose outputs sound for as long as they are told to, and a graph some hundredths of a second away. */
class Pair {
  time = 0;
  readonly on: boolean[];
  readonly #rest: Rest;
  readonly #joined: Joined;
  readonly #sounds: { from: number; to: number; loud: number }[][];
  readonly #post: { at: number; read: () => void }[] = [];
  readonly #late: () => number;
  /** Seconds that sounded and that nobody could hear, for each output. */
  readonly missed: number[];
  /** The longest of them in one go. */
  worst = 0;
  readonly #gap: number[];
  joins = 0;

  constructor(outputs: number, { apart = false, late = () => 0.02 }: { apart?: boolean; late?: () => number } = {}) {
    this.on = Array.from({ length: outputs }, () => false);
    this.missed = this.on.map(() => 0);
    this.#gap = this.on.map(() => 0);
    this.#sounds = this.on.map(() => []);
    this.#late = late;
    this.#rest = new Rest(outputs, RATE, apart);
    this.#joined = new Joined(outputs, (k, on) => {
      this.on[k] = on;
      this.joins++;
    });
  }

  /** Tells it that these outputs are to sound `after` some seconds, for so long. */
  tell(sounds: readonly { output: number; after?: number; seconds: number; loud?: number }[] = []): void {
    this.#joined.say();
    this.#send(() => {
      this.#rest.hear();
      for (const { output, after = 0, seconds, loud = 0.1 } of sounds) this.#sounds[output]!.push({ from: this.time + after, to: this.time + after + seconds, loud });
    });
  }

  /** Posts arrive in the order in which they were sent. */
  #send(read: () => void): void {
    this.#post.push({ at: Math.max(this.time + this.#late(), this.#post.at(-1)?.at ?? 0), read });
  }

  run(seconds: number): void {
    for (const end = this.time + seconds; this.time < end - 1e-9; this.time += PIECE / RATE) {
      while (this.#post[0] && this.#post[0].at <= this.time) this.#post.shift()!.read();
      const out = this.#sounds.map((all, k) => {
        const loud = Math.max(0, ...all.filter(({ from, to }) => from <= this.time && this.time < to).map((one) => one.loud));
        if (loud > 0 && !this.on[k]) {
          this.missed[k]! += PIECE / RATE;
          this.#gap[k]! += PIECE / RATE;
          this.worst = Math.max(this.worst, this.#gap[k]!);
        } else this.#gap[k] = 0;
        return new Float32Array(PIECE).fill(loud);
      });
      const news: Report | null = this.#rest.step(out, PIECE);
      if (news !== null) this.#send(() => this.#joined.hear(news));
    }
  }
}

test('a voice that has been silent for a while is taken off, and is there from the first moment when it is told to sound', () => {
  const pair = new Pair(1);
  pair.tell();
  assert.deepEqual(pair.on, [true]);
  pair.run(RESTS + 0.1);
  assert.deepEqual(pair.on, [false]);
  pair.run(60);
  assert.equal(pair.joins, 2, 'nobody wakes it for nothing');
  pair.tell([{ output: 0, after: RESTS - 0.1, seconds: 1 }]);
  assert.deepEqual(pair.on, [true], 'before the message has even arrived');
  pair.run(RESTS + 0.9 + RESTS - 0.05);
  assert.deepEqual(pair.on, [true], 'it has only just ended');
  // Just before it would be taken off it hears something that begins a little later.
  pair.tell([{ output: 0, after: 0.5, seconds: 1 }]);
  pair.run(3);
  assert.equal(pair.missed[0], 0);
  pair.run(1);
  assert.deepEqual(pair.on, [false]);
  // A word that brings no sound.
  pair.tell();
  pair.run(RESTS + 0.1);
  assert.deepEqual(pair.on, [false]);
});

test('a word that passes the report of silence on its way is not lost', () => {
  for (let late = 0; late < 0.1; late += 0.005) {
    const pair = new Pair(2);
    pair.tell([{ output: 1, seconds: 1 }]);
    pair.run(1 + RESTS - 0.03 + late);
    pair.tell([{ output: 0, after: 0.3, seconds: 5 }]);
    pair.run(3);
    assert.equal(pair.missed[0], 0, `told ${(late * 1000).toFixed(0)} ms later`);
  }
});

test('a voice stays together as long as any of it sounds: whoever stops an engine may turn the key again', () => {
  const pair = new Pair(2);
  pair.tell([{ output: 0, seconds: 30 }]);
  pair.run(31);
  assert.deepEqual(pair.on, [true, true]);
  pair.tell([{ output: 1, seconds: 1 }]);
  pair.run(1);
  assert.deepEqual(pair.missed, [0, 0]);
});

test('outputs that have nothing to do with each other are taken off one by one, and one that falls in is late by two messages at most', () => {
  const pair = new Pair(3, { apart: true });
  pair.tell([{ output: 0, seconds: 1000 }]);
  // Somebody turns something on it in every picture.
  for (let i = 0; i < 300; i++) {
    pair.run(1 / 50);
    pair.tell();
  }
  assert.deepEqual(pair.on, [true, false, false]);
  pair.tell([{ output: 2, seconds: 5 }]);
  pair.run(0.1);
  assert.deepEqual(pair.on, [true, false, true]);
  assert.ok(pair.missed[2]! <= 0.03, `${pair.missed[2]} s are missing`);
  assert.equal(pair.missed[0], 0);
});

test('what is too quiet for any ear counts as silence', () => {
  const pair = new Pair(1);
  pair.tell([{ output: 0, seconds: 100, loud: 1e-6 }]);
  pair.run(RESTS + 0.1);
  assert.deepEqual(pair.on, [false]);
});

test('however word and report cross each other, both sides agree in the end, and nothing that begins is lost', () => {
  let seed = 11;
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let round = 0; round < 60; round++) {
    const outputs = 1 + Math.floor(random() * 4);
    const pair = new Pair(outputs, { apart: round % 2 === 0, late: () => 0.005 + 0.06 * random() ** 3 });
    for (let k = 0; k < 120; k++) {
      const asleep = !pair.on.includes(true);
      const before = [...pair.missed];
      const sounds = random() < 0.4 ? [] : pair.on.flatMap((_, output) => (random() < 0.5 ? [{ output, after: random() * 0.5, seconds: 0.05 + random() }] : []));
      pair.tell(sounds);
      const pause = random() < 0.5 ? random() * 0.1 : random() * 5;
      pair.run(pause);
      if (asleep) assert.deepEqual(pair.missed, before, `round ${round}: it had been silent altogether, and something of its beginning is missing`);
      assert.ok(pair.worst < 0.15, `round ${round}: for ${pair.worst.toFixed(2)} s something sounds, and nobody hears it`);
    }
    const before = [...pair.missed];
    pair.run(1);
    pair.tell(pair.on.map((_, output) => ({ output, seconds: 3 })));
    pair.run(0.2);
    const late = pair.missed.map((seconds, k) => seconds - before[k]!);
    pair.run(1.5);
    assert.ok(pair.on.every((on) => on), `round ${round}: somebody sounds, and nobody hears it: ${pair.on}`);
    assert.deepEqual(pair.missed.map((seconds, k) => seconds - before[k]!), late, 'after two messages everything is heard');
    pair.run(8);
    assert.ok(pair.on.every((on) => !on), `round ${round}: somebody listens to nothing: ${pair.on}`);
  }
});
