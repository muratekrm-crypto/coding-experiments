/** The cars of the one-bolt build: each has something wrong that one can hear, and no two in a row have the same. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { town } from '../../src/content/town.ts';
import { Model } from '../../src/hands/model.ts';
import { runFor, signals } from '../../src/sim/index.ts';
import type { Game } from '../../src/sim/index.ts';
import { plateParts } from '../../src/world/car/plate.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { CAR, callerOf, contentFor, newGame } from '../../src/world/scenes/onebolt/car.ts';
import { Listener } from '../../src/world/scenes/onebolt/listener.ts';

const FRAME = 1 / 60;
const NTH = Array.from({ length: 14 }, (_, nth) => nth);

const said = (game: Game, nth: number) => signals(runFor(game.state.cars[CAR]!, contentFor(nth)));

/** Turns the key and listens. Seconds of each noise, and what somebody makes of it who has heard ten thousand engines. */
function listen(game: Game, nth: number, seconds: number) {
  game.dispatch({ type: 'car.wish', car: CAR, by: 'you', wish: 'start' });
  const ear = new Listener();
  const heard = { squeal: 0, whine: 0, last: '' };
  for (let t = 0; t < seconds; t += FRAME) {
    game.tick(FRAME);
    const now = said(game, nth);
    ear.hear(FRAME, now);
    heard.last = '';
    for (const { kind, at, loud } of now.noises) {
      if (at !== 'belt' || loud < 0.1 || (kind !== 'squeal' && kind !== 'whine')) continue;
      heard[kind] += FRAME;
      heard.last = kind;
    }
  }
  return { ...heard, verdict: ear.verdict };
}

describe('what rolls in', () => {
  for (const nth of NTH) {
    const { trouble, plate } = callerOf(nth);
    test(`${nth}, ${plate}: ${trouble}, and one hears it for as long as the engine runs`, () => {
      const heard = listen(newGame(nth), nth, 40);
      const wanted = trouble === 'tight' ? 'whine' : 'squeal';
      const other = trouble === 'tight' ? 'squeal' : 'whine';
      assert.ok(heard[wanted] > 34 && heard.last === wanted, `${wanted} for ${heard[wanted].toFixed(1)} s, and at the end "${heard.last}"`);
      assert.ok(heard[other] < 0.5, `${other} for ${heard[other].toFixed(1)} s`);
      assert.equal(heard.verdict, trouble === 'tight' ? 'whines' : 'squeals');
    });

    test(`${nth}, ${plate}: a belt that sits as it should, held by its nuts, is all it needs`, () => {
      const game = newGame(nth);
      const { parts, bolts } = game.state.cars[CAR]!;
      parts['alternator']!.adjust = 1 + 1.5 * parts['belt']!.wear;
      for (const id of ['alt_arm', 'alt_pivot']) bolts[id]!.turn = 1;
      const heard = listen(game, nth, 12);
      assert.equal(heard.verdict, 'quiet', JSON.stringify(heard));
    });
  }

  test('whoever sets the belt right on loose nuts has the noise back before they are at the window', () => {
    const game = newGame(2);
    const { parts } = game.state.cars[CAR]!;
    parts['alternator']!.adjust = 1 + 1.5 * parts['belt']!.wear;
    assert.equal(listen(game, 2, 12).verdict, 'squeals');
  });

  test('no two in a row are alike', () => {
    for (let nth = 1; nth < 200; nth++) {
      const [before, now] = [callerOf(nth - 1), callerOf(nth)];
      for (const what of ['paint', 'trouble', 'plate'] as const) assert.notEqual(before[what], now[what], `${what} of ${nth}`);
    }
  });

  test('the clock goes on, and nobody comes at noon', () => {
    let hour = { day: 1, minute: 487 };
    for (let nth = 1; nth < 30; nth++) {
      const { day, minute } = newGame(nth, hour).state.clock;
      assert.ok(day * 1440 + minute >= hour.day * 1440 + hour.minute + 20, `${nth} comes before the last one has left`);
      assert.ok(minute >= 480 && minute <= 11.5 * 60, `${nth} comes at ${minute}`);
      hour = { day, minute: minute + 7 };
    }
    assert.ok(hour.day > 2);
  });
});

describe('number plates', async () => {
  const pack = new Model(await parsePack(new Uint8Array(readFileSync(new URL('../../public/assets/packs/plates.wasm', import.meta.url)))));
  const shape = (name: string) => pack.geometry(name);
  const street = Object.values(town.cars).map(({ plate }) => plate);

  test('nobody has a plate that somebody else on the street has', () => {
    const all = [...street, ...Array.from({ length: 200 }, (_, nth) => callerOf(nth).plate)];
    assert.equal(new Set(all).size, all.length);
  });

  test('every plate finds room between its screws, and its letters stand evenly', () => {
    for (const words of [...street, ...NTH.map((nth) => callerOf(nth).plate)]) {
      const [, ...letters] = plateParts(shape, words);
      assert.equal(letters.length, words.replaceAll(' ', '').length);
      const inks = letters.map(({ geometry, matrix }) => geometry.boundingBox!.clone().applyMatrix4(matrix!));
      assert.ok(Math.abs(inks[0]!.min.x + inks.at(-1)!.max.x) < 1e-6, `"${words}" stands in the middle`);
      const gaps = inks.slice(1).map(({ min }, i) => Math.round((min.x - inks[i]!.max.x) * 1e4));
      assert.deepEqual([...new Set(gaps)].sort((a, b) => a - b), [85, 240], words);
    }
  });
});
