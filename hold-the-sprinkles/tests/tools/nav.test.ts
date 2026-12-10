// The model players' way around the furniture of the Pass (tools/balance/nav.ts).
import { describe, expect, it } from 'vitest';
import { clearPath, clearSpot, clearWay, nextWaypoint } from '../../tools/balance/nav.ts';
import { insideProps, resolvePropStep } from '../../src/sim/player.ts';

/** Walk the body from A towards B the way the rules move it, heading for each waypoint in turn. */
function walkTo(ax: number, ay: number, bx: number, by: number, steps = 2000): [number, number] {
  let x = ax;
  let y = ay;
  const wp = [0, 0];
  for (let i = 0; i < steps; i++) {
    nextWaypoint(x, y, bx, by, wp);
    const dx = wp[0] - x;
    const dy = wp[1] - y;
    const l = Math.hypot(dx, dy);
    if (Math.hypot(bx - x, by - y) < 0.05) break;
    const h = Math.min(0.05, l) / Math.max(l, 1e-9);
    [x, y] = resolvePropStep(x, y, x + dx * h, y + dy * h);
  }
  return [x, y];
}

describe('the way around the Pass', () => {
  it('leaves a spot wedged between the chute and the shelf for a tile beyond the chute', () => {
    // where the reference stood to pour on seed 11 before the fix, and the tile it was going back to
    const a: [number, number] = [-1.87, 0.26];
    const b: [number, number] = [-3.13, -4.27];
    expect(clearSpot(a[0], a[1])).toBe(false); // inside the margin of both pieces
    expect(clearPath(a[0], a[1], b[0], b[1])).toBe(false);
    const wp = [0, 0];
    nextWaypoint(a[0], a[1], b[0], b[1], wp);
    expect(wp[0] !== b[0] || wp[1] !== b[1]).toBe(true); // a corner, not straight into the chute
    const [x, y] = walkTo(a[0], a[1], b[0], b[1]);
    expect(Math.hypot(x - b[0], y - b[1])).toBeLessThan(0.1);
  });

  it('never lets a way from inside a margin run into the piece it starts beside', () => {
    // straight down from the pocket runs into the chute
    expect(clearWay(-1.87, 0.26, -1.6, -1.6)).toBe(false);
    // away from both pieces is clear
    expect(clearWay(-1.87, 0.26, -1.2, 1.4)).toBe(true);
  });

  it('gets from every spot the body can stand on around the Pass out to the work', () => {
    // a grid of standing points out to 6 m (beside the furniture too, inside the margin the way
    // keeps from it), each walked to a ring of goals the way the rules move the body
    const spots: [number, number][] = [];
    for (let x = -6; x <= 6; x += 0.5) for (let y = -6; y <= 6; y += 0.5) if (!insideProps(x, y)) spots.push([x, y]);
    expect(spots.filter(([x, y]) => !clearSpot(x, y)).length).toBeGreaterThan(10);
    const goals: [number, number][] = [];
    for (let k = 0; k < 12; k++) goals.push([6 * Math.cos((k / 12) * 2 * Math.PI), 6 * Math.sin((k / 12) * 2 * Math.PI)]);
    let stuck = 0;
    for (const s of spots) for (const g of goals) {
      const [x, y] = walkTo(s[0], s[1], g[0], g[1], 1200);
      if (Math.hypot(x - g[0], y - g[1]) >= 0.1) stuck++;
    }
    expect(stuck).toBe(0);
  });
});
