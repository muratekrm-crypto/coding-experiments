import { expect, test } from 'vitest';
import { createRng, range, type Rng } from '../../src/shared/rng';
import { headAt, layOut, overlaps, type Placed, type Rect, type Wanted } from '../../src/ui/remarks/layout';

const FIELD = { width: 1280, height: 720, rem: 15, dt: 1 / 60 };
const AIM: Rect = { x: 607, y: 327, w: 66, h: 66 };
const PLATES: Rect[] = [AIM, { x: 666, y: 375, w: 230, h: 90 }, { x: 24, y: 24, w: 330, h: 62 }, { x: 1010, y: 24, w: 240, h: 90 }];

const slip = (id: number, x: number, y: number, metre: number, rest: Partial<Wanted> = {}): Wanted => ({ id, x, y, metre, w: 220, h: 38, scale: 1, off: null, last: null, ...rest });

function check(placed: readonly Placed[], obstacles: readonly Rect[]): void {
  placed.forEach((box, i) => {
    expect(box.x >= 0 && box.y >= 0 && box.x + box.w <= FIELD.width && box.y + box.h <= FIELD.height, `slip ${box.id} is whole`).toBe(true);
    for (const other of obstacles) expect(overlaps(box, other), `slip ${box.id} on a plate`).toBe(false);
    for (const other of placed.slice(i + 1)) expect(overlaps(box, other), `slips ${box.id} and ${other.id}`).toBe(false);
  });
}

test('a slip lies at the shoulder, with its tail to the mouth', () => {
  const [placed] = layOut([slip(1, 200, 300, 200)], PLATES, FIELD);
  expect(placed).toMatchObject({ side: 'right' });
  if (!placed) return;
  expect(placed.x - 200).toBeGreaterThan(45);
  expect(placed.x - 200).toBeLessThan(80);
  expect(Math.abs(placed.y + placed.tail - 300)).toBeLessThan(12);
});

test('at the edge of the picture it changes the shoulder, and does not lie over the face', () => {
  const [placed] = layOut([slip(1, 1230, 300, 300)], PLATES, FIELD);
  expect(placed?.side).toBe('left');
  expect((placed?.x ?? 0) + (placed?.w ?? 0)).toBeLessThan(1230 - 60);
});

test('it keeps out of the faces of others', () => {
  const near = headAt(420, 330, 360);
  const [placed] = layOut([slip(1, 330, 340, 170)], PLATES, { ...FIELD, faces: [near] });
  expect(placed && overlaps(placed, near)).toBe(false);
});

test('for somebody who is not in the picture it waits at that edge', () => {
  const [left] = layOut([slip(1, 0, 300, 0, { off: 'left' })], PLATES, FIELD);
  const [right] = layOut([slip(1, 1280, 300, 0, { off: 'right' })], PLATES, FIELD);
  expect(left?.x).toBeLessThan(40);
  expect((right?.x ?? 0) + (right?.w ?? 0)).toBeGreaterThan(1240);
});

test('twenty people who walk about: never on the aim, on a plate or on each other, always whole', () => {
  const rng: Rng = createRng(3, 'layout');
  const people = Array.from({ length: 20 }, () => ({ x: range(rng, 0, 1280), y: range(rng, 200, 420), metre: range(rng, 90, 700), w: range(rng, 60, 330), vx: range(rng, -300, 300), last: null as Placed | null }));
  let [shown, jumps] = [0, 0];
  for (let picture = 0; picture < 900; picture++) {
    // Three others every two seconds, as in the game.
    const first = Math.floor(picture / 120) * 3;
    const speaking = [0, 1, 2].map((k) => (first + k) % 20);
    const wanted = speaking.map((id) => {
      const one = people[id] as (typeof people)[number];
      one.x += one.vx * FIELD.dt;
      if (one.x < 0 || one.x > 1280) one.vx *= -1;
      return slip(id, Math.max(0, Math.min(1280, one.x)), one.y, one.metre, { w: one.w, last: one.last });
    });
    const placed = layOut(wanted, PLATES, FIELD);
    check(placed, PLATES);
    shown += placed.length;
    people.forEach((one, id) => {
      const next = placed.find((each) => each.id === id) ?? null;
      if (next && one.last && Math.hypot(next.dx - one.last.dx, next.dy - one.last.dy) > 60) jumps++;
      one.last = next;
    });
  }
  // Nearly everybody finds a place, and it does not dance.
  expect(shown / 2700).toBeGreaterThan(0.97);
  expect(jumps).toBeLessThan(40);
});

test('when everything is taken nothing is shown rather than something covered', () => {
  expect(layOut([slip(1, 600, 300, 200)], [{ x: 0, y: 0, w: 1280, h: 720 }], FIELD)).toEqual([]);
});
