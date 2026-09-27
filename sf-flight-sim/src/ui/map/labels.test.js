import { describe, it, expect } from 'vitest';
import { placeLabels, overlaps } from './labels.js';

const bounds = { x0: 0, y0: 0, x1: 300, y1: 200 };

function randomItems(n, seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: n }, (_, i) => ({
    id: i,
    x: rnd() * 300,
    y: rnd() * 200,
    w: 30 + rnd() * 60,
    h: 14,
    r: 3,
    priority: Math.floor(rnd() * 100),
  }));
}

describe('label placement', () => {
  it('never overlaps and never clips', () => {
    for (const seed of [1, 7, 42, 99]) {
      const placed = placeLabels(randomItems(40, seed), bounds, [{ x0: 140, y0: 90, x1: 160, y1: 110 }]);
      expect(placed.length).toBeGreaterThan(5);
      for (let i = 0; i < placed.length; i++) {
        const a = placed[i];
        expect(a.x0).toBeGreaterThanOrEqual(0);
        expect(a.y0).toBeGreaterThanOrEqual(0);
        expect(a.x1).toBeLessThanOrEqual(300);
        expect(a.y1).toBeLessThanOrEqual(200);
        expect(overlaps(a, { x0: 140, y0: 90, x1: 160, y1: 110 })).toBe(false);
        for (let j = i + 1; j < placed.length; j++) expect(overlaps(a, placed[j])).toBe(false);
      }
    }
  });
  it('keeps the higher-priority label on conflict', () => {
    const items = [
      { id: 'low', x: 100, y: 100, w: 200, h: 14, priority: 1 },
      { id: 'high', x: 104, y: 100, w: 200, h: 14, priority: 9 },
    ];
    const placed = placeLabels(items, { x0: 0, y0: 90, x1: 320, y1: 125 });
    expect(placed.map((p) => p.item.id)).toEqual(['high']);
  });
  it('flips to the left near the right edge and avoids other anchors', () => {
    const [p] = placeLabels([{ id: 'a', x: 290, y: 100, w: 50, h: 12 }], bounds);
    expect(p.side).toBe('left');
    const placed = placeLabels(
      [
        { id: 'a', x: 100, y: 100, w: 40, h: 12, priority: 5 },
        { id: 'b', x: 120, y: 100, w: 40, h: 12, priority: 1 },
      ],
      bounds,
    );
    const a = placed.find((q) => q.item.id === 'a');
    expect(overlaps(a, { x0: 116, y0: 96, x1: 124, y1: 104 })).toBe(false);
  });
});
