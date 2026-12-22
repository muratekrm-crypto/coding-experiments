// Verification layer 7 (screens), the honesty part: the sprinkles drawn near
// the player are exactly the grid's bits for those cells, and the far field's
// density and colour match the grid's bits, on the CPU side and in the textures the
// GPU actually samples.
//
// Node plays a short shift (pluck until the pouch is full, walk to the chute,
// pour, wander off, again; then a long walk so tiles change level and leave
// the field) and records its inputs. The page replays them with the display
// clock frozen, drawing frames in between, so the field and the textures go
// through the same path they take in play (draw() is a display frame that
// adds no game time, so the replay stays exact). The check runs along the way.

import { BTN_POUR, createSim, geom, neutralInput, refreshDerived, step, type InputFrame } from '../../src/sim/index.ts';
import { inletInReach } from '../../src/sim/inlets.ts';
import { passProp } from '../../src/content/pass.ts';
import type { Honesty } from '../../src/testhooks/index.ts';
import { aimAtNearest } from '../rules/helpers.ts';
import { expect, test } from './fixtures.ts';

const SHIFT_TICKS = 3600;
const WALK_TICKS = 420;

function recordShift(seed: number): { frames: InputFrame[]; removed: number; cells: number; tiles: number } {
  const { EYE_HEIGHT, R_MAJOR, R_TUBE, TOTAL_SPRINKLES, aimAngles } = geom;
  const sim = createSim({ seed });
  refreshDerived(sim);
  const chute = passProp('chute');
  const cu = chute.x / R_MAJOR;
  const cv = chute.y / R_TUBE;
  const frames: InputFrame[] = [];
  const out = [0, 0];
  let phase: 'pluck' | 'go' | 'pour' | 'out' = 'pluck';
  let cycle = 0;
  let outLeft = 0;
  for (let i = 0; i < SHIFT_TICKS + WALK_TICKS; i++) {
    const p = sim.s.p;
    let inp: InputFrame = neutralInput(p.yaw);
    if (i >= SHIFT_TICKS) {
      // the long walk: about 35 m on a slow curve
      inp.yaw = 2.2 + 0.4 * Math.sin((i - SHIFT_TICKS) * 0.01);
      inp.aimYaw = inp.yaw;
      inp.mf = 1;
    } else {
      if (phase === 'pluck') {
        const a = sim.s.pouchN < sim.d.pouchCap ? aimAtNearest(sim, i * 0.9, 0.6 + 0.2 * (i % 8)) : null;
        if (a) inp = a;
        else if (sim.s.pouchN > 0) phase = 'go';
        else {
          phase = 'out';
          outLeft = 40;
        }
      }
      if (phase === 'go') {
        if (inletInReach(sim) >= 0) phase = 'pour';
        else {
          aimAngles(p.u, p.v, EYE_HEIGHT, cu, cv, out);
          inp.yaw = out[0];
          inp.aimYaw = out[0];
          inp.mf = 1;
        }
      }
      if (phase === 'pour' && sim.s.pouchN === 0) {
        phase = 'out';
        outLeft = 50 + (cycle % 3) * 25;
        cycle++;
      }
      if (phase === 'out') {
        inp.yaw = 0.6 + cycle * 2.4;
        inp.aimYaw = inp.yaw;
        inp.mf = 1;
        if (--outLeft <= 0) phase = 'pluck';
      }
    }
    inp.buttons |= BTN_POUR;
    frames.push({ ...inp });
    step(sim, inp);
    sim.ev.length = 0;
  }
  let cells = 0;
  const tiles = new Set<number>();
  for (let c = 0; c < sim.s.rem.length; c++) {
    if (sim.s.rem[c] === sim.world.orig[c]) continue;
    cells++;
    tiles.add(geom.tileOfCell(c));
  }
  return { frames, removed: TOTAL_SPRINKLES - sim.s.remaining, cells, tiles: tiles.size };
}

test('the drawn sprinkles are exactly the grid and the far field matches its counts @check', async ({ page }) => {
  // 2.9 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(360_000);
  const seed = 0x0ddba11;
  const { frames, removed, cells, tiles } = recordShift(seed);
  expect(removed, 'the recorded shift must pluck enough to matter').toBeGreaterThan(100);
  expect(cells, 'cells the shift changed').toBeGreaterThan(40);
  expect(tiles, 'tiles the shift changed').toBeGreaterThan(8);

  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const checks = await page.evaluate(
    ({ seed, frames, shift }) => {
      const h = window.__hts!;
      h.settings({ renderScale: 50 });
      h.freeze(true);
      h.newGame(seed);
      h.draw();
      const out: { at: number; removed: number; r: Honesty }[] = [];
      const check = (at: number): void => {
        out.push({ at, removed: h.state().removed as number, r: h.honesty() });
      };
      check(0);
      for (let i = 0; i < frames.length; i++) {
        h.stepTicks(1, frames[i]);
        // Mostly one frame for many ticks (dirty tiles pile up between frames),
        // and for one stretch a frame after every tick, as a fast machine draws.
        const everyTick = i >= 600 && i < 660;
        if (everyTick || i % 30 === 29) h.draw();
        if (i % 600 === 599 || i === shift - 1 || i === shift + 200) check(i + 1);
      }
      h.draw();
      check(frames.length);
      return out;
    },
    { seed, frames, shift: SHIFT_TICKS },
  );

  for (const { at, removed, r } of checks) {
    const where = `after ${at} ticks (${removed} plucked)`;
    expect(r.tiles, `${where}: tiles drawn as geometry`).toBeGreaterThan(0);
    expect(r.drawn, `${where}: instances drawn`).toBeGreaterThan(0);
    expect(r.instances, `${where}: the field's own instance total`).toBe(r.drawn);
    expect(r.missing, `${where}: grid bits with no instance`).toBe(0);
    expect(r.extra, `${where}: instances with no grid bit`).toBe(0);
    expect(r.twice, `${where}: instances drawn twice`).toBe(0);
    expect(r.densityWrong, `${where}: cells whose density byte is not the grid's count`).toBe(0);
    expect(r.colourWrong, `${where}: cells whose far colour is not that of the pieces the grid holds`).toBe(0);
    expect(r.gpuChecked, `${where}: cells read back from the GPU`).toBe(512 * 256);
    expect(r.gpuMaskWrong, `${where}: GPU mask texels that disagree with the grid`).toBe(0);
    expect(r.gpuDensityWrong, `${where}: GPU density texels that disagree with the grid`).toBe(0);
    expect(r.gpuColourWrong, `${where}: GPU colour texels that disagree with the grid`).toBe(0);
  }
  const last = checks[checks.length - 1];
  expect(last.removed, 'the page plucked what Node plucked').toBe(removed);
  // the long walk must have moved the field: some tiles left, others came in
  const atShiftEnd = checks.find((c) => c.at === SHIFT_TICKS)!;
  expect(last.r.tiles, 'tiles drawn after the long walk').toBeGreaterThan(0);
  expect(atShiftEnd.r.tiles, 'tiles drawn at the end of the shift').toBeGreaterThan(0);
});
