import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Paints } from '../../src/ink/index.ts';
import { animalNames, animals, AnimalSheets, boxOf, drawAnimal, frameAt, type AnimalName } from '../../src/ink/animals/index.ts';
import type { Animal } from '../../src/ink/animals/hand.ts';
import type { Sheet2D } from '../../src/ink/paints.ts';
import { beyond, ruler } from './ruler.ts';

const flat = new Paints(null);
const of = (name: AnimalName) => animals[name] as unknown as Animal<unknown>;

/** what the design asks for */
const WANTED: Record<string, string[]> = {
  sheep: ['graze', 'look', 'walk', 'run', 'swim', 'offended'], lamb: ['graze', 'look', 'walk', 'run', 'swim', 'offended'],
  duck: ['swim', 'dive', 'walk', 'skid'], goose: ['land', 'walk', 'slide'], fish: ['flap', 'jump'], heron: ['stand'], frog: ['sit'], hare: ['sit', 'run'],
  songbird: ['sit', 'sing', 'fly'], swallow: ['fly'], crow: ['stand', 'fly'], cat: ['sit'], bull: ['graze', 'snort', 'paw', 'sleep'], butterfly: ['fly'], snail: ['crawl'],
};

test('everybody is there, twice at least, and can do what is asked of them', () => {
  for (const [name, moves] of Object.entries(WANTED)) {
    const { kinds, moves: can } = of(name as AnimalName);
    assert.ok(kinds.length >= 2, name);
    for (const move of moves) assert.ok(can[move], `${name}: ${move}`);
    for (const [move, { next, loop, frames, fps }] of Object.entries(can)) {
      assert.ok(frames >= 2 && fps > 0, `${name}: ${move}`);
      assert.ok(next === undefined || (can[next] && !loop), `${name}: ${move} goes on with ${next}`);
    }
  }
});

for (const name of animalNames) {
  test(`${name}: every drawing exists, inside its box, and repeats`, () => {
    const { kinds, moves } = of(name);
    for (let kind = 0; kind < kinds.length; kind++) for (const [move, { frames }] of Object.entries(moves)) for (const side of [1, -1] as const) {
      const seen = new Set<number>();
      for (let frame = 0; frame < frames; frame++) {
        const draw = () => {
          const { ctx, state } = ruler();
          drawAnimal(ctx, flat, { name, kind, move, frame, side, scale: 170, x: 0, y: 0 });
          return state;
        };
        const s = draw();
        const at = `${kind} ${move} ${frame} ${side}`;
        assert.ok(s.fills > 3 && !s.broken, at);
        assert.equal(s.open, 0, at);
        // A pixel to spare for the smooth edge of a line
        assert.ok(beyond(s.ink, boxOf(name, move, side).map((v) => v * 1.7)) <= 1, `${at}: ${s.ink.map((v) => (v / 1.7).toFixed(1))} units`);
        assert.equal(draw().sum, s.sum, at);
        seen.add(s.sum);
      }
      assert.equal(seen.size, frames, `${kind} ${move}: no two drawings are the same`);
    }
  });
}

test('drawings on a sheet do not touch, and time finds them', () => {
  // Only planned here. The specimen tool paints them, and looks for ink outside the boxes.
  const canvas = (width: number, height: number) => ({ width, height, getContext: () => null }) as unknown as Sheet2D;
  const all = new AnimalSheets({ scale: 113, wanted: [{ name: 'sheep', kinds: [0] }, { name: 'bull', kinds: [1], moves: ['walk', 'sleep'] }, { name: 'duck' }], size: 1024, canvas });
  const rooms = all.clips.flatMap((c) => c.frames.map((f) => ({ sheet: c.sheet, x: f.x, y: f.y, r: f.x + c.width, b: f.y + c.height })));
  for (const [i, a] of rooms.entries()) {
    const { width, height } = all.sheets[a.sheet];
    assert.ok(a.x >= 0 && a.y >= 0 && a.r <= width && a.b <= height);
    for (const b of rooms.slice(i + 1)) assert.ok(a.sheet !== b.sheet || a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y);
  }
  const walk = all.get('bull', 1, 'walk', -1);
  assert.ok(walk.speed > 0 && walk.side === -1);
  assert.equal(frameAt(walk, 0), 0);
  assert.equal(frameAt(walk, walk.seconds + 0.001), 0);
  const dive = all.get('duck', 5, 'dive');
  assert.equal(dive.kind, 2, 'any number is somebody');
  assert.equal(frameAt(dive, 99), dive.frames.length - 1);
  assert.throws(() => all.get('bull', 0, 'fly'));
});
