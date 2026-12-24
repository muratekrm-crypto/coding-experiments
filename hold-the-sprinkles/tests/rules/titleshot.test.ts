// The camera behind the title (job M7-24; content/title.ts, render/titleshot.ts): the whole donut fills at least half of
// the picture's width in every shape of window and field of view, the customer waits behind it, and it drifts slowly
// and level, or, with reduced motion, not at all.

import { describe, expect, it } from 'vitest';
import { TITLE_SHOT } from '../../src/content/title.ts';
import { COUNTER_Y } from '../../src/render/backdrop.ts';
import { FIGURE, SEAT } from '../../src/render/customer.ts';
import { verticalFov } from '../../src/render/renderer.ts';
import { newPose, type CamPose, type ViewShape } from '../../src/render/shots.ts';
import { titleCamera } from '../../src/render/titleshot.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';

const DEG = Math.PI / 180;

function viewOf(w: number, h: number, fov: number): ViewShape {
  const tanV = Math.tan((verticalFov(fov, w / h) * DEG) / 2);
  return { tanV, tanH: (tanV * w) / h };
}

/** Where a world point stands in the picture: -1 .. 1 across and up. */
function at(q: CamPose, view: ViewShape, x: number, y: number, z: number): [number, number] {
  const d = [x - q.pos[0], y - q.pos[1], z - q.pos[2]];
  const along = (a: Float64Array): number => d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
  const f = along(q.fwd);
  expect(f, 'in front of the camera').toBeGreaterThan(0);
  return [along(q.right) / f / view.tanH, along(q.up) / f / view.tanV];
}

/** The donut's edges in the picture: left, right, bottom, top. */
function donut(q: CamPose, view: ViewShape): [number, number, number, number] {
  const e: [number, number, number, number] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let a = 0; a < 360; a += 4)
    for (let b = 0; b < 360; b += 12) {
      const r = R_MAJOR + R_TUBE * Math.cos(b * DEG);
      const [x, y] = at(q, view, Math.cos(a * DEG) * r, R_TUBE * Math.sin(b * DEG), Math.sin(a * DEG) * r);
      e[0] = Math.min(e[0], x);
      e[1] = Math.max(e[1], x);
      e[2] = Math.min(e[2], y);
      e[3] = Math.max(e[3], y);
    }
  return e;
}

const SIZES = [[1280, 800], [1280, 720], [1536, 730], [1366, 640], [1920, 1080], [1024, 768], [800, 1000], [2560, 1080], [3440, 1440]] as const;

describe('the picture behind the title', () => {
  it('is the donut: at least half as wide as the picture, and all of it across, in every window and field of view', () => {
    for (const [w, h] of SIZES)
      for (const fov of [60, 80, 110])
        for (const t of [0, TITLE_SHOT.driftSecs / 4, (3 * TITLE_SHOT.driftSecs) / 4]) {
          const view = viewOf(w, h, fov);
          const q = newPose();
          titleCamera(t, false, view, q);
          const [left, right, bottom, top] = donut(q, view);
          const name = `${w} x ${h}, ${fov} degrees, ${t} s`;
          // (of a window wider than 16:9, half of the 16:9 in its middle: half of all of it would leave no room above and below)
          expect(((right - left) / 2) * Math.max(1, w / h / (16 / 9)), name).toBeGreaterThanOrEqual(0.5);
          expect(left, name).toBeGreaterThan(-1);
          expect(right, name).toBeLessThan(1.02);
          // its far side and what waits behind it are in the upper half, and the time cards along the foot cover none of it
          // (where they stand in the page: tests/e2e/title.spec.ts)
          expect(top, name).toBeLessThan(0.75);
          expect(bottom, name).toBeGreaterThan(w / h < TITLE_SHOT.besideFrom ? -0.2 : -0.73);
        }
  });

  it('has the customer behind the donut, clear of the menu at its left', () => {
    const view = viewOf(1280, 800, 80);
    const q = newPose();
    titleCamera(0, false, view, q);
    const x = Math.cos(SEAT.az) * SEAT.dist;
    const z = Math.sin(SEAT.az) * SEAT.dist;
    const head = at(q, view, x, COUNTER_Y + FIGURE.head.c[2], z);
    const top = at(q, view, x, COUNTER_Y + FIGURE.head.c[2] + FIGURE.head.r[2], z);
    // (the menu's column ends 416 of the 1,280 pixels across: a third of the way)
    expect(head[0]).toBeGreaterThan(-0.3);
    expect(head[0]).toBeLessThan(0.3);
    expect(top[1]).toBeLessThan(1);
  });

  it('stands the whole donut on the time cards however tall they are, the customer still behind it (the cards of saved shifts; D539)', () => {
    const x = Math.cos(SEAT.az) * SEAT.dist;
    const z = Math.sin(SEAT.az) * SEAT.dist;
    for (const [w, h] of [[1280, 800], [1280, 720], [1536, 730], [1366, 650], [1920, 1080], [3440, 1440]] as const)
      for (const fov of [60, 80, 110]) {
        const view = viewOf(w, h, fov);
        const q = newPose();
        const was = newPose();
        // the cards of empty slots, and everything lower: the picture as it is without a word of them
        titleCamera(0, false, view, was);
        titleCamera(0, false, view, q, TITLE_SHOT.foot);
        expect([...q.pos, ...q.fwd]).toEqual([...was.pos, ...was.fwd]);
        const [wasLeft, wasRight] = donut(was, view);
        for (const cards of [0.6, 0.45, 0.33, 0.2]) {
          titleCamera(0, false, view, q, cards);
          const [left, right, bottom, top] = donut(q, view);
          const name = `${w} x ${h}, ${fov} degrees, the cards ${cards} under the middle`;
          expect(-bottom, name).toBeLessThanOrEqual(cards + 0.06);
          expect(-bottom, name).toBeGreaterThan(cards - 0.06);
          expect(top, name).toBeLessThan(0.75);
          // no nearer to the menu or to the window's edge than it was
          expect(left, name).toBeGreaterThan(wasLeft - 0.01);
          expect(right, name).toBeLessThan(wasRight + 0.01);
          expect((right - left) / (wasRight - wasLeft), name).toBeGreaterThan(0.6);
          // (at the setting's own field of view, over the cards of running and finished shifts; a narrow view cuts the head off without them too)
          if (fov === 80 && cards >= 0.33) expect(at(q, view, x, COUNTER_Y + FIGURE.head.c[2], z)[1], name).toBeLessThan(1);
        }
      }
  });

  it('drifts slowly, level, and back to where it began; with reduced motion it stands still', () => {
    const view = viewOf(1280, 800, 80);
    const q = newPose();
    const was = newPose();
    let fastest = 0;
    titleCamera(0, false, view, was);
    for (let t = 0.125; t <= TITLE_SHOT.driftSecs; t += 0.125) {
      titleCamera(t, false, view, q);
      // drawn eight times a second (app/game.ts QUIET_FRAME): a step nobody can see, in pixels of a 1,280 wide picture
      const [a] = at(q, view, R_MAJOR + R_TUBE, 0, 0);
      const [b] = at(was, view, R_MAJOR + R_TUBE, 0, 0);
      fastest = Math.max(fastest, Math.abs(a - b) * 640);
      expect(Math.abs(q.right[1])).toBeLessThan(1e-9);
      expect(q.up[1]).toBeGreaterThan(0.9);
      titleCamera(t, false, view, was);
    }
    expect(fastest).toBeGreaterThan(0.05);
    expect(fastest).toBeLessThan(0.5);
    titleCamera(0, false, view, was);
    for (let i = 0; i < 3; i++) expect(q.pos[i]).toBeCloseTo(was.pos[i], 6);
    titleCamera(40, true, view, q);
    expect([...q.pos, ...q.fwd]).toEqual([...was.pos, ...was.fwd]);
  });
});
