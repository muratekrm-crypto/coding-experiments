import type { Place } from '../../core/index.ts';

/** The sheet, in design units, round about its middle. It is folded three times. */
export const SHEET = { w: 1500, h: 900, panels: 4 } as const;
/** Where each district stands: the foot of its giant. By id. */
export const SPOTS: Readonly<Record<string, { x: number; y: number }>> = {
  campus: { x: -560, y: -96 }, ministry: { x: -190, y: -96 }, stadium: { x: 180, y: -96 }, 'high-rise': { x: 575, y: -32 },
  'wedding-street': { x: -385, y: 118 }, bathhouse: { x: -15, y: 118 }, factory: { x: 345, y: 118 },
  pier: { x: -560, y: 338 }, bazaar: { x: -190, y: 338 }, airport: { x: 555, y: 318 },
};
/** Around the foot of a spot: what counts as a hit. */
export const HIT = { side: 150, up: 168, down: 92 } as const;
/** In the high-rise there is more to hit. */
const TALL = 250;

export const spotOf = (id: string): { x: number; y: number } => SPOTS[id] ?? { x: 0, y: 0 };

/** Which district is under this place of the sheet. The nearest wins where two overlap. */
export function spotAt(x: number, y: number): string | null {
  let best: string | null = null;
  let near = Infinity;
  for (const [id, s] of Object.entries(SPOTS)) {
    const up = id === 'high-rise' ? TALL : HIT.up;
    if (Math.abs(x - s.x) > HIT.side || y < s.y - up || y > s.y + HIT.down) continue;
    const d = Math.hypot(x - s.x, y - s.y + 40);
    if (d < near) [best, near] = [id, d];
  }
  return best;
}

/** The places where one may go, from left to right and then down: the order of the keys 1, 2, 3 and of Tab. */
export function choices(map: readonly Place[]): Place[] {
  return map.filter((p) => p.state === 'open').sort((a, b) => spotOf(a.id).x - spotOf(b.id).x || spotOf(a.id).y - spotOf(b.id).y);
}

/** Where an arrow key leads from here, among those that are open: the one that lies best in that direction, or stay. */
export function towards(from: string, dx: number, dy: number, open: readonly Place[]): string {
  const a = spotOf(from);
  let best = from;
  let low = Infinity;
  for (const p of open) {
    if (p.id === from) continue;
    const b = spotOf(p.id);
    const along = (b.x - a.x) * dx + (b.y - a.y) * dy;
    const aside = Math.abs((b.x - a.x) * dy) + Math.abs((b.y - a.y) * dx);
    if (along < 20) continue;
    const cost = along + aside * 2;
    if (cost < low) [best, low] = [p.id, cost];
  }
  return best;
}
