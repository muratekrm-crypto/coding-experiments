/**
 * People in motion: `?stage=people`. Keys: 1 everybody in a line, 2 a crowd of sixty, 3 every gesture on a loop,
 * 4 a walk in the figure of an eight, 5 there and back with a turn on the spot, 6 shelves and a basket. `&show=eight`
 * begins with that one. The mouse turns, the wheel comes closer. These people are not in the simulation; they are led by
 * src/render/people/scenes.ts.
 * Scripts: `await __sc.people.show('eight', { look: 'halloran', carries: 'bag' })`.
 */
import type { Ctx, Stage } from '../app';
import { goods } from '../render/goods/module';
import { createPeople } from '../render/people/module';
import { createScene, SCENES, type Scene, type SceneName, type SceneOptions } from '../render/people/scenes';
import { picture, view } from '../render/view';

declare module '../test/api' {
  interface TestApi {
    /** Shows one part of the page. */
    people: { show(what: SceneName, options?: SceneOptions): void };
  }
}

let tick = 0;
let scene: Scene;
/** What the mouse has done to the camera: turned to the side and up, and share of the distance. */
const turned = { side: 0, up: 0, near: 1 };

function show(ctx: Ctx, what: SceneName, options?: SceneOptions): void {
  Object.assign(turned, { side: 0, up: 0, near: 1 });
  scene = createScene(what, options);
  crowd.reset?.(ctx);
  place(ctx);
}

/** The camera of the scene, turned around what it looks at. */
function place(ctx: Ctx): void {
  const { pos, look, fov } = scene.camera;
  const [x, y, z] = [pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]];
  const far = Math.hypot(x, y, z) * turned.near;
  const side = Math.atan2(x, z) + turned.side;
  const up = Math.min(1.5, Math.max(-0.2, Math.asin(y / Math.hypot(x, y, z)) + turned.up));
  const flat = Math.cos(up) * far;
  ctx.view.camera.tripod = { pos: [look[0] + Math.sin(side) * flat, look[1] + Math.sin(up) * far, look[2] + Math.cos(side) * flat], look, fov };
}

function listen(ctx: Ctx): void {
  addEventListener('keydown', ({ key }) => {
    const what = SCENES[Number(key) - 1];
    if (what) show(ctx, what);
  });
  addEventListener('pointermove', ({ buttons, movementX, movementY }) => {
    if (buttons === 0) return;
    turned.side -= movementX * 0.005;
    turned.up += movementY * 0.005;
    place(ctx);
  });
  addEventListener('wheel', ({ deltaY }) => {
    turned.near = Math.min(3, Math.max(0.15, turned.near * Math.exp(deltaY * 0.001)));
    place(ctx);
  }, { passive: true });
}

const crowd = createPeople({ bodies: () => ({ all: [...scene.bodies.values()], plans: {}, tick }) });

export const stage: Stage = {
  preset: 'slice',
  modules: [
    view,
    {
      id: 'people_stage',
      init(ctx) {
        if (ctx.test) ctx.test.people = { show: (what, options) => show(ctx, what, options) };
        listen(ctx);
        const wanted = new URLSearchParams(location.search).get('show');
        scene = createScene(SCENES.find((what) => what === wanted) ?? 'line');
        place(ctx);
      },
      tick() {
        tick++;
        scene.lead(tick);
      },
    },
    crowd,
    goods,
    picture,
  ],
};
