import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { OLD, Photo } from '../../src/app/photo.ts';

const settled = (): Promise<void> => new Promise((done) => { setTimeout(done, 5); });
const view = { width: 1280, height: 720 } as HTMLCanvasElement;

/** A paper that is developed at once, in so many bytes at each quality. */
function lab(size: (keeps: number) => number = () => 9000) {
  const seen: { drawn: number[][]; keeps: number[] } = { drawn: [], keeps: [] };
  const paper = {
    width: 0, height: 0,
    getContext: () => ({ drawImage: (_: unknown, ...at: number[]) => void seen.drawn.push(at) }),
    toBlob: (give: (blob: Blob) => void, type: string, keeps: number) => {
      seen.keeps.push(keeps);
      give(new Blob([new Uint8Array(size(keeps))], { type }));
    },
  } as unknown as HTMLCanvasElement;
  return { seen, photo: new Photo(() => paper) };
}

describe('the photo on the folder', () => {
  test('nobody wants one, so none is taken', () => {
    const { seen, photo } = lab();
    for (let i = 0; i < 100; i++) photo.frame(0.1, view);
    assert.equal(seen.drawn.length, 0);
    assert.equal(photo.last, null);
  });

  test('one for every wish, and not before its time', async () => {
    const { seen, photo } = lab();
    photo.want(2.5);
    for (let i = 0; i < 24; i++) photo.frame(0.1, view);
    assert.equal(seen.drawn.length, 0);
    for (let i = 0; i < 24; i++) photo.frame(0.1, view);
    assert.equal(seen.drawn.length, 1);
    await settled();
    assert.match(photo.last ?? '', /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/);
  });

  test('it waits for a frame that has really been drawn', () => {
    const { seen, photo } = lab();
    photo.want(1);
    assert.equal(photo.due(0.5), false);
    photo.frame(0.9, null);
    assert.equal(photo.due(0.2), true);
    photo.frame(0.2, null);
    assert.equal(seen.drawn.length, 0);
    assert.equal(photo.due(0), true);
    photo.frame(0, view);
    assert.deepEqual([seen.drawn.length, photo.due(9)], [1, false]);
  });

  test('it shows the middle of the picture, never squeezed', () => {
    const { seen, photo } = lab();
    photo.want();
    photo.frame(0, { width: 2560, height: 1080 } as HTMLCanvasElement);
    const [x, y, w, h] = seen.drawn[0]!;
    assert.deepEqual([y, h], [0, 1080]);
    assert.ok(Math.abs(w! / h! - 16 / 9) < 1e-9 && Math.abs(x! - (2560 - w!) / 2) < 1e-9);
  });

  test('one that is too heavy for a save is made again, lighter, or not at all', async () => {
    const one = lab((keeps) => (keeps > 0.5 ? 60_000 : 12_000));
    one.photo.want();
    one.photo.frame(0, view);
    await settled();
    await settled();
    assert.equal(one.seen.keeps.length, 2);
    assert.ok(one.photo.last !== null && one.photo.last.length < 40_000);
    const other = lab(() => 60_000);
    other.photo.want();
    other.photo.frame(0, view);
    await settled();
    await settled();
    assert.equal(other.photo.last, null);
  });

  test('something finished gives a new one only when the last is old', () => {
    const { seen, photo } = lab();
    photo.done();
    photo.frame(0, view);
    photo.done();
    photo.frame(OLD - 1, view);
    assert.equal(seen.drawn.length, 1);
    photo.done();
    photo.frame(2, view);
    photo.done();
    photo.frame(0, view);
    assert.equal(seen.drawn.length, 2);
  });

  test('whoever waits for one gets it, and never waits for ever', async () => {
    const { photo } = lab();
    let told = 0;
    photo.developed = () => void told++;
    const soon = photo.now(10_000);
    photo.frame(0, view);
    await soon;
    assert.deepEqual([photo.last !== null, told], [true, 1]);
    // Nobody draws a frame.
    await photo.now(5);
    assert.equal(told, 1);
  });

  test('no photo of the game before comes in late, and a canvas that fails harms nobody', async () => {
    const { photo } = lab();
    photo.want();
    photo.frame(0, view);
    photo.forget();
    await settled();
    assert.equal(photo.last, null);
    const broken = new Photo(() => ({ getContext: () => { throw new Error('gone'); } }) as unknown as HTMLCanvasElement);
    broken.want();
    broken.frame(0, view);
    assert.equal(broken.last, null);
  });
});
