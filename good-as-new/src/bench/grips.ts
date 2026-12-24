/**
 * Every grip of the hands, on real things in front of the real engine, and what fingers do in between.
 *
 *     node tools/shot.mjs --page bench/grips.html --cam spanner,spanner.side --sheet
 *     node tools/shot.mjs --page bench/grips.html --cam bolt.alt_arm --send '{"wear":"month"}'
 *     node tools/shot.mjs --page bench/grips.html --cam act --send '{"act":"reach"}' --strip 12
 *
 * It stands in the corner of the look and has its hours as lights. Cameras: a grip by its name, from the
 * player's eye; `.side` from beside it, `.left` for the other hand; `bolt.<id>` with the spanner on that
 * bolt; `act` for the four little scenes `reach`, `letgo`, `burnt`, `wiped`. `wear` is `clean`, `day` or
 * `month`. Keys: left and right go through the grips, S the side, O the other hand, B the bolts, W the
 * wear, A the scenes, L the light, Z goes nearer.
 */
import { Scene } from 'three';
import type { Mesh } from 'three';
import { Loop } from '../app/loop.ts';
import { Bay, EYE } from '../hands/bay.ts';
import { GRIP_NAMES } from '../hands/grips.ts';
import type { GripName } from '../hands/grips.ts';
import { loadModel } from '../hands/model.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { counters } from '../test/three.ts';
import { Stage } from '../world/render/stage.ts';
import { LIGHT_NAMES, buildCorner } from './corner.ts';
import type { LightName } from './corner.ts';
import { Cover } from './cover.ts';
import { ACTS } from './grips/acts.ts';
import type { ActName } from './grips/acts.ts';
import { Try, WEARS } from './grips/try.ts';
import type { WearName } from './grips/try.ts';

const PACKS = ['keklik_bay', 'keklik_body', 'hands', 'hand_things'] as const;

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  addEventListener('resize', fit);
  fit();
  const base = import.meta.env.DEV ? '/' : new URL('..', import.meta.url).href;
  const [[bay, body, hands, things], corner] = await Promise.all([
    Promise.all(PACKS.map((name) => loadModel(`${base}assets/packs/${name}.wasm`))), buildCorner(stage), stage.load(),
  ]);
  corner.run(0.4, 0);
  // The corner knows how the car looks, the bay where its bolts are. Nothing of this one is drawn.
  const { materials, book } = stage;
  const real = new Bay({ materials, book, scene: new Scene(), join: () => undefined } as unknown as Stage, bay!, body!);
  for (const { hole, object } of real.bolts) {
    hole.updateWorldMatrix(true, false);
    hole.matrixWorld.decompose(object.position, object.quaternion, object.scale);
  }
  const on = new Try(stage, hands!, things!, real);

  let shown: string = 'spanner';
  let near = false;
  let eye: FreeCam = { p: EYE.at, t: EYE.to, fov: EYE.fov };
  const cam = (where: string | FreeCam) => {
    if (typeof where === 'string') {
      shown = where;
      eye = on.show(where);
    } else eye = where;
    if (near) eye = { p: eye.p, t: on.middle.toArray(), fov: 17 };
    corner.cam(eye);
    // Bent over the work, as one is with both hands in it.
    stage.lens.lean = 0.5;
    stage.lens.focus = 0.55;
    stage.blink();
  };
  const light = (name: string) => {
    if (!(LIGHT_NAMES as readonly string[]).includes(name)) throw new Error(`There is no light "${name}", only ${LIGHT_NAMES.join(', ')}`);
    corner.light(lit = name as LightName);
  };
  let lit: LightName = 'morning';
  light(lit);
  cam(shown);

  let wear: WearName = 'clean';
  let [act, bolt] = [0, 0];
  addEventListener('keydown', ({ code }) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[code];
    if (step !== undefined) {
      const now = GRIP_NAMES.indexOf(shown.split('.')[0] as GripName);
      cam(GRIP_NAMES[(now + step + GRIP_NAMES.length) % GRIP_NAMES.length]!);
    }
    if (code === 'KeyL') light(LIGHT_NAMES[(LIGHT_NAMES.indexOf(lit) + 1) % 7]!);
    if (code === 'KeyZ') {
      near = !near;
      cam(shown);
    }
    if (code === 'KeyS') cam(shown.endsWith('.side') ? shown.slice(0, -5) : `${shown}.side`);
    if (code === 'KeyO') cam(shown.endsWith('.left') ? shown.slice(0, -5) : `${shown}.left`);
    if (code === 'KeyB') cam(`bolt.${real.bolts[bolt++ % real.bolts.length]!.spot.id}`);
    if (code === 'KeyW') on.wear((wear = WEARS[(WEARS.indexOf(wear) + 1) % WEARS.length]!));
    if (code === 'KeyA') {
      cam('act');
      on.act(ACTS[act++ % ACTS.length]!);
    }
  });

  loop.on('sim', (dt) => on.step(dt));
  loop.on('view', () => corner.update());
  loop.on('render', (dt) => stage.draw(dt));
  const cover = new Cover();
  provide({
    state: () => {
      cover.draw(on.hands.filter(({ mesh }) => mesh.visible).map(({ mesh }) => mesh as Mesh), stage.camera);
      return { shown, wear, hidden: cover.share, stages: on.stages, gaps: on.gaps, tris: on.hands.map(({ mesh }) => mesh.geometry.index!.count / 3) };
    },
    look: counters(stage.renderer, loop),
    cam,
    light,
    send: (command) => {
      const { wear: how, act, plasters, hours } = command as { wear?: WearName; act?: ActName; plasters?: string[]; hours?: number };
      if (how !== undefined) on.wear((wear = how));
      if (plasters !== undefined) on.stick(plasters);
      if (hours !== undefined) for (const hand of on.hands) hand.hours = hours;
      if (act !== undefined) on.act(act);
      return [];
    },
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('grips.html has lost its canvas');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the grips');
loop.start();
