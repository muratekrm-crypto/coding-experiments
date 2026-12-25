/**
 * What the player sees through the shutter, and what the street sees when it looks back, in the light of
 * the game: the building, `street_front`, and if asked for the tow truck with a Keklik on its hook.
 *
 *     node tools/shot.mjs --page assets-src/street/bench/index.html --cam engine,left,right,out --light morning,evening
 *     node tools/shot.mjs --page assets-src/street/bench/index.html --cam back,front --light morning,evening
 *     node tools/shot.mjs --page assets-src/street/bench/index.html --query truck=1 --cam truck,tow --light noon
 *     node tools/shot.mjs --page assets-src/street/bench/index.html --query truck=1 --cam turn.0,turn.45,turn.90 --light noon
 *
 * `turn.<degrees>` walks round the truck, 0 is from in front of it. `send` takes `swing`, how far the hook
 * hangs out of true, in degrees.
 */
import { Vector3 } from 'three';
import type { Mesh } from 'three';
import { Loop } from '../../../src/app/loop.ts';
import { roughLight } from '../../../src/bench/shop/rough-light.ts';
import { installTestApi, provide, testing, whenReady } from '../../../src/test/api.ts';
import type { FreeCam } from '../../../src/test/api.ts';
import { counters, screenHit } from '../../../src/test/three.ts';
import { DAYLIGHT } from '../../../src/world/render/daylight.ts';
import type { DaylightName } from '../../../src/world/render/daylight.ts';
import type { SceneMaterial } from '../../../src/world/render/materials.ts';
import { Models } from '../../../src/world/render/model.ts';
import type { Model } from '../../../src/world/render/model.ts';
import { Place } from '../../../src/world/render/place.ts';
import { Stage } from '../../../src/world/render/stage.ts';
import { Shutter } from '../../../src/world/shop/shutter.ts';

const CAMERAS: Readonly<Record<string, FreeCam>> = {
  engine: { p: [0.75, 1.55, -1.7], t: [-0.6, 1.75, 8], fov: 60 },
  side: { p: [-1.15, 1.5, -0.9], t: [1.4, 1.6, 9], fov: 60 },
  out: { p: [-0.2, 1.6, 4.9], t: [-0.6, 2.4, 19], fov: 64 },
  left: { p: [0.6, 1.6, 5.3], t: [13, 2.6, 13.5], fov: 64 },
  right: { p: [-0.8, 1.6, 5.3], t: [-16, 2.6, 13.5], fov: 64 },
  scrap: { p: [0.4, 1.6, 6.2], t: [-7, 2.4, 20], fov: 40 },
  rival: { p: [0.2, 1.6, 8.6], t: [0.4, 2.3, 20], fov: 56 },
  ghost: { p: [3.2, 1.6, 8.8], t: [7.3, 2.6, 20], fov: 50 },
  back: { p: [-0.6, 1.65, 17.6], t: [-1.2, 2.3, 5], fov: 60 },
  front: { p: [2.2, 1.6, 11.4], t: [-0.6, 2.2, 5.2], fov: 62 },
  things: { p: [1.3, 1.55, 8.4], t: [2.8, 0.7, 5.6], fov: 50 },
  tap: { p: [-1.7, 1.5, 7.6], t: [-2.6, 0.8, 5.3], fov: 48 },
  road: { p: [-1.2, 1.6, 5.4], t: [-3.7, 0, 11], fov: 60 },
  tree: { p: [0.4, 1.6, 12.6], t: [7.6, 3.2, 7.6], fov: 60 },
  arch: { p: [-12, 1.6, 12.2], t: [-36, 4, 12.4], fov: 50 },
  over: { p: [3, 13, 2], t: [-3, 0, 14], fov: 60 },
  truck: { p: [-9.9, 1.55, 15.4], t: [-6.9, 0.85, 10.6], fov: 56 },
  tow: { p: [-1.2, 1.6, 15.3], t: [-3.6, 0.8, 10.6], fov: 60 },
  seen: { p: [0.75, 1.55, 2.6], t: [-6, 1.1, 10.8], fov: 60 },
};
const DAYLIGHTS = Object.keys(DAYLIGHT) as DaylightName[];
/** How bright a lamp's glass is by day and when it is needed. Cengiz pays for his cross round the clock. */
const LAMPS: readonly (readonly [string, number, number])[] = [['lamp:neon', 3, 7], ['lamp:rival', 1.4, 3.4], ['lamp:front', 0, 12], ['lamp:', 0, 2.6]];
const DIM: ReadonlySet<DaylightName> = new Set(['evening', 'rain', 'fog', 'snow', 'lamp']);
const TOW = new Vector3(-6.4, 0, 10.6);
const SPOT = 18;

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const query = new URLSearchParams(location.search);
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const { camera } = stage;
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  window.addEventListener('resize', fit);
  fit();
  const models = new Models(stage.materials, stage.book);
  const withTruck = query.get('truck') === '1';
  const [building, street, ...cars] = (await Promise.all([
    ...['shop_building', 'street_front', ...(withTruck ? ['tow_truck', 'keklik_body'] : [])].map((name) => models.load(name)), stage.load(),
  ])).slice(0, withTruck ? 4 : 2).map((mould) => (mould as Awaited<ReturnType<Models['load']>>).make()) as [Model, Model, ...Model[]];
  const place = new Place('shop', {
    low: [-7, -2.5, -8.4], high: [3.9, 5, 5.27], fade: 0.3, opening: { left: -1.9, right: 1.5, bottom: 0, top: 2.9, z: 5.27 },
    mirrorAt: [-0.3, 1.5, -1], mirrorBox: [[-2.6, 0, -7.4], [2.9, 4, 5]],
  }, roughLight());
  stage.room = place;
  const shutter = new Shutter(building);
  shutter.open = 0.94;
  (place.opening as { top: number }).top = Math.max(0.02, shutter.gap);
  for (const model of [building, street]) stage.join(model, { still: true, mirrored: true });
  const [truck, towed] = cars;
  if (truck !== undefined && towed !== undefined) {
    truck.position.copy(TOW);
    truck.rotation.y = Math.PI / 2;
    stage.join(truck);
    truck.updateMatrixWorld(true);
    // It hangs by its front axle and rolls on its back wheels.
    const hook = truck.find('node:hook').getWorldPosition(new Vector3());
    towed.pose('closed');     // a car comes with its bonnet up
    towed.rotation.set(0.16, Math.PI / 2, 0, 'YXZ');
    towed.position.set(hook.x + 1.72, 0.2, hook.z);
    stage.join(towed);
  }
  const all = [building, street, ...cars];

  const shining = (start: string) => [street, ...(truck === undefined ? [] : [truck])].flatMap((model) => model.mould.pack.nodes.filter(({ name }) => name.startsWith(start)).flatMap(({ name }) => {
    const mesh = model.meshOf(name) as (Mesh & { material: SceneMaterial }) | null;
    if (mesh === null) return [];
    mesh.material = stage.materials.set({ glow: ['glow:rival', 'glow:sign'].includes(name) ? 0.4 : 1.5 });      // a wall and a board, not panes
    return [{ name, mesh }];
  }));
  const homes = shining('glow:');
  const lamps = shining('lamp:').map(({ name, mesh }) => {
    const [, day, night] = LAMPS.find(([start]) => name.startsWith(start)) as readonly [string, number, number];
    return { mesh, day, night };
  });
  let lit: DaylightName = 'morning';
  const light = (name: string) => {
    if (!(DAYLIGHTS as readonly string[]).includes(name)) throw new Error(`There is no light "${name}", only ${DAYLIGHTS.join(', ')}`);
    lit = name as DaylightName;
    stage.light = DAYLIGHT[lit];
    for (const { mesh, day, night } of lamps) mesh.material.glow = DIM.has(lit) ? night : day;
    for (const { mesh } of homes) mesh.visible = DIM.has(lit);
    stage.blink();
    stage.settle();
  };

  let view = '';
  const look = (where: string): FreeCam => {
    const [name, turn] = where.split('.') as [string, string | undefined];
    if (name === 'turn') {
      const a = (Number(turn ?? 0) + 270) * Math.PI / 180;
      return { p: [TOW.x + 0.3 + Math.sin(a) * 6.4, 2.1, TOW.z + Math.cos(a) * 5.1], t: [TOW.x + 0.3, 0.95, TOW.z], fov: 44 };
    }
    const eye = CAMERAS[name];
    if (eye === undefined) throw new Error(`There is no camera "${name}", only turn.<degrees>, ${Object.keys(CAMERAS).join(', ')}`);
    return eye;
  };
  const cam = (where: string | FreeCam) => {
    view = typeof where === 'string' ? where : 'free';
    const { p, t, fov } = typeof where === 'string' ? look(where) : where;
    camera.position.set(p[0], p[1], p[2]);
    camera.lookAt(t[0], t[1], t[2]);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    stage.lens.focus = 9;
    if (towed !== undefined) towed.visible = !view.startsWith('turn');
    // Shadows fall where one looks: in the street a little ahead of whoever stands in it.
    const way = camera.getWorldDirection(new Vector3()).setY(0).normalize();
    stage.shadows.focus(camera.position.clone().setY(1).addScaledVector(way, SPOT * 0.7), SPOT, 60);
    stage.blink();
    stage.settle();
    for (const model of all) model.refine(camera, stage.renderer.domElement.height, stage.quality);
  };
  cam('engine');
  light('morning');

  loop.on('render', (dt) => stage.draw(dt));
  provide({
    state: () => ({ view, light: lit }), cam, light,
    look: counters(stage.renderer, loop),
    send: (wish) => {
      const { swing = 0 } = wish as { swing?: number };
      truck?.find('door:hook').rotation.set(swing * Math.PI / 180, 0, 0);
      return [];
    },
    text: () => 'The street in front of No. 14.',
    hit: screenHit(camera, canvas, (name) => all.find((model) => model.has(name))?.find(name)),
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('The bench of the forecourt has lost its canvas');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the forecourt');
loop.start();
