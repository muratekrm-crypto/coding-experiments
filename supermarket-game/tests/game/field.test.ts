/** The angle of view in windows of every shape: how much one sees, and that the picture and the ray to what one points at agree. */
import { MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Ctx, Module } from '../../src/app';
import { nightView, titleView } from '../../src/game/day/places';
import { fieldThrough } from '../../src/game/glasses/glasses';
import { createCameraSocket } from '../../src/render/camera';
import { acrossOf, fieldIn, USUAL } from '../../src/shared/field';
import { startLab } from './lab';

/** From a panel beside a talk to two screens side by side. */
const WINDOWS = [[400, 225], [420, 720], [480, 300], [600, 800], [750, 800], [800, 500], [1024, 600], [1280, 720], [1440, 900], [2560, 1080], [3440, 1440], [3840, 1080]] as const;

describe('how wide the eye opens', () => {
  it.each(WINDOWS)('at %i × %i', (width, height) => {
    const aspect = width / height;
    const field = fieldIn(58, aspect);
    const across = acrossOf(field, aspect);
    expect(field).toBeLessThan(84.001);
    expect(across).toBeLessThan(110.001);
    if (field < 83.999) expect(across).toBeGreaterThan(71.999);
    // Where the usual angle shows enough and not too much, it stays.
    if (aspect > 1.32 && aspect < 2.57) expect(field).toBeCloseTo(58, 9);
  });

  it('is what the settings say at 16:9, and never jumps from one shape to the next', () => {
    for (let usual = 50; usual <= 90; usual += 5) {
      expect(fieldIn(usual, USUAL)).toBeCloseTo(usual, 9);
      let before = fieldIn(usual, 0.4);
      for (let aspect = 0.4; aspect < 4; aspect += 0.01) {
        const now = fieldIn(usual, aspect);
        expect(Math.abs(now - before)).toBeLessThan(1);
        before = now;
        // And whoever wants to see more sees more.
        expect(fieldIn(usual + 5, aspect)).toBeGreaterThanOrEqual(now - 1e-9);
      }
    }
  });

  it('for the title and the night as well', () => {
    const eye = new PerspectiveCamera(58, 0.75);
    titleView(eye, 0, true);
    expect(eye.fov).toBe(fieldIn(56, 0.75));
    nightView(eye, 0, true);
    expect(eye.fov).toBe(fieldIn(50, 0.75));
  });
});

describe('the picture and the ray', () => {
  it('agree to a pixel in every window, with and without the glasses', async () => {
    const eye = new PerspectiveCamera(58, USUAL, 0.05, 460);
    const camera = createCameraSocket(eye);
    const size = { width: 1600, height: 900 };
    const view = {
      eye, camera, materials: { get: () => new MeshBasicMaterial() }, world: new Scene(), feet: { add: () => ({ set: () => undefined, remove: () => undefined }) },
      goods: { mark: () => undefined, hold: () => undefined, unit: () => null }, furniture: { get: () => undefined }, doors: { get: () => undefined },
      look: { material: () => ({}) }, solids: { add: () => ({ show: () => undefined, move: () => undefined, remove: () => undefined }) },
    };
    const module: Module = {
      id: 'view',
      init: (ctx) => void (ctx.view = view as unknown as Ctx['view']),
      frame(ctx, dt, alpha) {
        eye.aspect = size.width / size.height;
        camera.place(ctx, dt, alpha);
      },
    };
    const lab = await startLab('slice', [module]);
    let zoom = 1;
    lab.player.lens = { isUp: false, isAway: false, get zoom() { return zoom; }, see: (sight) => void (sight.field = fieldThrough(sight.field, zoom)) };
    // Whoever carries a carton points at the floor, and its place is exactly where the ray meets it.
    const carton = Object.values(lab.state.shop.cartons).find(({ at }) => at.where === 'floor');
    if (carton?.at.where !== 'floor') throw new Error('No carton');
    lab.place(carton.at.x + 0.8, carton.at.z, { ...carton.at, y: 0.2 });
    lab.app.ctx.do({ type: 'carton.take', carton: carton.id });
    lab.mode = 'free';
    lab.run(0.5);
    const point = new Vector3();
    for (const [width, height] of WINDOWS) {
      Object.assign(size, { width, height });
      lab.resize(width, height);
      for (zoom of [1, 2.5]) {
        for (const [x, y] of [[0.5, 0.5], [0.4, 0.42], [0.66, 0.6]] as const) {
          lab.cursor(x * width, y * height);
          lab.frame();
          const { aim } = lab.player;
          expect(aim?.target.kind).toBe('floor');
          if (!aim) continue;
          point.set(aim.at.x, aim.at.y, aim.at.z).project(eye);
          expect(Math.abs((point.x + 1) / 2 - x) * width).toBeLessThan(1);
          expect(Math.abs((1 - point.y) / 2 - y) * height).toBeLessThan(1);
        }
      }
    }
  });
});
