import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Slate } from '../../src/app/slate.ts';
import type { Scene } from '../../src/app/scene.ts';
import { Bindings } from '../../src/input/bindings.ts';
import type { Hint } from '../../src/ui/papers/hints.ts';

const FRAME = 1 / 60;

/** Somebody on their feet with nothing near them, and what is written on the slate for them. */
function stands() {
  const walker = { walked: 0 };
  const scene = { pull: null, player: { docks: [], gestures: { busy: false }, rig: { dock: null, way: null, walker } } } as unknown as Scene;
  const [asked, known] = [new Set<string>(), new Set<string>()];
  const hints = { wait: ({ name }: Hint) => void asked.add(name), did: (name: string) => void known.add(name), never: () => {} };
  const slate = new Slate(hints as unknown as ConstructorParameters<typeof Slate>[0], new Bindings());
  const go = (seconds: number, speed = 0): void => {
    for (let t = 0; t < seconds; t += FRAME) {
      walker.walked += speed * FRAME;
      slate.step(FRAME, scene);
    }
  };
  return { go, asked, known };
}

test('whoever stands still for a while is told how to walk', () => {
  const { go, asked, known } = stands();
  go(5);
  assert.equal(asked.has('walk'), false);
  go(5);
  assert.equal(asked.has('walk'), true);
  assert.equal(known.has('walk'), false);
});

test('whoever has gone a few steps knows how to walk for good', () => {
  const { go, known } = stands();
  go(0.3, 1.4);
  assert.equal(known.has('walk'), false, 'a shuffle is not a walk');
  go(1);
  go(1, 1.4);
  assert.equal(known.has('walk'), true);
});
