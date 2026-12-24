/**
 * No. 14 as it stands in its packs, in the light of the game: the building, and whatever else is
 * named. For everybody who builds something that stands in it.
 *
 *     node tools/shot.mjs --page bench/shop.html --cam wide,back --light morning,evening,lamp
 *     node tools/shot.mjs --page bench/shop.html --query packs=shop_things,shop_small --cam bench,office
 *     node tools/shot.mjs --page bench/shop.html --query packs=shop_small --send '{"alone":"take:kettle","turn":40}'
 *
 * `send` takes `open` (the shutter, 0 to 1), `alone` (a node, to be looked at from all sides; null for
 * everything again) with `turn` and `up` in degrees, and `lamp` (false puts the hand lamp away).
 *
 * The light is a rough one until the shop has been baked (task 1.13). By hand: drag to look, WASD to
 * walk, E and Q up and down, 1 to 9 for the cameras, O for the shutter, L for the next hour.
 */
import { Box3, Object3D, Vector3 } from 'three';
import type { Mesh } from 'three';
import { Loop } from '../app/loop.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { counters, screenHit } from '../test/three.ts';
import { DAYLIGHT } from '../world/render/daylight.ts';
import type { DaylightName } from '../world/render/daylight.ts';
import type { SceneMaterial } from '../world/render/materials.ts';
import { Models } from '../world/render/model.ts';
import type { Model } from '../world/render/model.ts';
import { Place } from '../world/render/place.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';
import { Shutter } from '../world/shop/shutter.ts';
import { roughLight } from './shop/rough-light.ts';

const CAMERAS = {
  // The first six are those of docs/tasks/1.02.md.
  wide: { p: [-1.7, 1.55, -4.6], t: [0.5, 0.95, 0.2], fov: 60 },
  door: { p: [0.4, 1.6, 4.2], t: [0, 1.2, -3], fov: 60 },
  back: { p: [1.6, 1.6, -0.5], t: [-0.8, 1.6, -7], fov: 60 },
  up: { p: [0.5, 1.5, 1], t: [-0.5, 4, -2.5], fov: 60 },
  floor: { p: [0.6, 1.6, 0.8], t: [-0.3, 0, -1], fov: 60 },
  dark: { p: [-0.9, 1.6, -0.4], t: [-4.6, 0.9, 2.6], fov: 60 },
  shut: { p: [-0.2, 1.6, 0.4], t: [-0.2, 1.7, 5], fov: 60 },
  // And one for each corner of it.
  bench: { p: [0.9, 1.55, -1.6], t: [2.7, 1.05, -2.3], fov: 55 },
  right: { p: [-0.2, 1.6, 2.9], t: [2.9, 1.3, 2.2], fov: 60 },
  sabri: { p: [0.6, 1.4, -0.9], t: [2.1, 0.75, 0.7], fov: 50 },
  office: { p: [0.9, 1.6, -4.7], t: [0.9, 1.1, -7.4], fov: 64 },
  stove: { p: [0.8, 1.6, -4.9], t: [-1.6, 1.0, -7.2], fov: 60 },
  left: { p: [0.6, 1.6, -2], t: [-2.6, 1.3, -3.4], fov: 60 },
  loft: { p: [1.6, 3.6, -5.2], t: [-1.5, 3, -7.2], fov: 64 },
  dark2: { p: [-3.2, 1.6, 3.8], t: [-6, 1.2, -1.6], fov: 60 },
  pit: { p: [0.2, 1.6, 3.9], t: [0, -0.9, 1.2], fov: 55 },
} as const satisfies Record<string, FreeCam>;
type CameraName = keyof typeof CAMERAS;
const DAYLIGHTS = Object.keys(DAYLIGHT) as DaylightName[];
const CAMERA_NAMES = Object.keys(CAMERAS) as CameraName[];

/** What gives light by itself, with the part of the light it belongs to and how bright the glass gets. */
const LAMPS = [
  ['lamp:tube_1', 'tubes', 9], ['lamp:tube_2', 'tubes', 9], ['lamp:tube_office', 'tubes', 9],
  ['lamp:bulb_bench', 'fire', 14], ['lamp:bulb_loft', 'fire', 14], ['lamp:pit', 'fire', 8],
] as const;
/** What the sun shines through. */
const PANES = ['skylight-milky', 'office-panes', 'dark_wall-panes', 'office-door_glass'];
const SUNLIT = 1;
/** As far up as it is on a working day. */
const DAY = 0.94;

interface Wish {
  open?: number;
  alone?: string | null;
  turn?: number;
  up?: number;
  lamp?: boolean;
}

const known = <T extends string>(names: readonly T[], what: string, name: string): T => {
  if (!(names as readonly string[]).includes(name)) throw new Error(`There is no ${what} "${name}", only ${names.join(', ')}`);
  return name as T;
};

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const query = new URLSearchParams(location.search);
  const stage = new Stage(canvas, { quality: known(QUALITIES, 'quality', query.get('quality') ?? 'high'), autoScale: false });
  const { camera } = stage;
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  window.addEventListener('resize', fit);
  fit();

  const models = new Models(stage.materials, stage.book);
  const packs = ['shop_building', ...(query.get('packs') ?? '').split(',').filter(Boolean)];
  const [moulds] = await Promise.all([Promise.all(packs.map((name) => models.load(name))), stage.load()]);
  const place = new Place('shop', {
    low: [-7, -2.5, -8.4], high: [3.9, 5, 5.27], fade: 0.3, opening: { left: -1.9, right: 1.5, bottom: 0, top: 2.9, z: 5.27 },
    mirrorAt: [-0.3, 1.5, -1], mirrorBox: [[-2.6, 0, -7.4], [2.9, 4, 5]],
  }, roughLight());
  stage.room = place;
  stage.shadows.focus(new Vector3(0, 1.2, 0), 7.5, 28);
  const all = moulds.map((mould) => mould.make());
  const building = all[0] as Model;
  const shutter = new Shutter(building);
  for (const model of all) stage.join(model, { still: true, mirrored: true });
  for (const name of PANES) building.meshOf(name)?.layers.enable(SUNLIT);

  const glass = LAMPS.map(([node, part, bright]) => {
    const mesh = building.meshOf(node) as Mesh & { material: SceneMaterial };
    mesh.material = stage.materials.set();
    return { mesh, part, bright };
  });
  let lit: DaylightName = 'morning';
  const light = (name: string) => {
    lit = known(DAYLIGHTS, 'light', name);
    stage.light = DAYLIGHT[lit];
    for (const { mesh, part, bright } of glass) mesh.material.glow = DAYLIGHT[lit].inside[part].strength * bright;
    stage.blink();
    stage.settle();
  };
  const pull = (share: number) => {
    shutter.open = share;
    (place.opening as { top: number }).top = Math.max(0.02, shutter.gap);
    stage.settle();
  };

  let view = '';
  let alone: Object3D | null = null;
  const cam = (where: string | FreeCam) => {
    view = typeof where === 'string' ? known(CAMERA_NAMES, 'camera', where) : 'free';
    const { p, t, fov } = typeof where === 'string' ? CAMERAS[where as CameraName] : where;
    pull(where === 'shut' ? 0 : DAY);
    camera.position.set(...(p as [number, number, number]));
    camera.lookAt(...(t as [number, number, number]));
    camera.fov = fov;
    camera.updateProjectionMatrix();
    stage.lens.focus = 4;
    stage.blink();
    for (const model of all) model.refine(camera, stage.renderer.domElement.height, stage.quality);
  };

  /** One thing where it stands, with nothing round it. */
  const single = (name: string, turn: number, up: number) => {
    for (const model of all) model.visible = false;
    if (alone !== null) stage.scene.remove(alone);
    const from = all.find((model) => model.has(name));
    if (from === undefined) throw new Error(`There is no "${name}" in ${packs.join(', ')}`);
    const copy = from.another();
    copy.updateMatrixWorld(true);
    alone = copy.find(name);
    const world = alone.matrixWorld.clone();
    alone.removeFromParent();
    world.decompose(alone.position, alone.quaternion, alone.scale);
    stage.join(alone);
    const box = new Box3().setFromObject(alone);
    const [middle, size] = [box.getCenter(new Vector3()), box.getSize(new Vector3()).length()];
    const [a, h] = [turn * Math.PI / 180, up * Math.PI / 180];
    const far = Math.max(0.12, size * 1.75);
    camera.position.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)).multiplyScalar(far).add(middle);
    camera.lookAt(middle);
    camera.fov = 34;
    camera.near = Math.min(0.05, far / 8);
    camera.updateProjectionMatrix();
    stage.lens.focus = far;
    stage.shadows.focus(middle, Math.max(0.4, size), 28);
    stage.blink();
    stage.settle();
  };
  const together = () => {
    if (alone !== null) stage.scene.remove(alone);
    alone = null;
    for (const model of all) model.visible = true;
    stage.shadows.focus(new Vector3(0, 1.2, 0), 7.5, 28);
    cam('wide');
  };

  let withLamp = true;
  const [way, beside] = [new Vector3(), new Vector3()];
  const hold = () => {
    const { lamp } = stage;
    camera.getWorldDirection(way);
    lamp.at.copy(camera.position).add(beside.set(0.25, -0.3, 0).applyQuaternion(camera.quaternion));
    lamp.to.copy(way);
    Object.assign(lamp, { on: withLamp && lit === 'lamp', colour: '#ffcf96', strength: 3.2, angle: 0.8, reach: 9 });
  };
  const send = ({ open, alone: name, turn = 30, up = 22, lamp }: Wish): void => {
    if (lamp !== undefined) withLamp = lamp;
    if (name === null) together();
    else if (name !== undefined) single(name, turn, up);
    if (open !== undefined) pull(open);
  };
  const quality = (name: string): Promise<void> => {
    const changing = stage.setQuality(known(QUALITIES, 'quality', name) as QualityName).then(() => stage.settle());
    whenReady(changing, `quality ${name}`);
    return changing;
  };

  cam('wide');
  light('morning');

  // ---- By hand
  let drag = false;
  canvas.addEventListener('pointerdown', () => { drag = true; });
  window.addEventListener('pointerup', () => { drag = false; });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    camera.rotation.order = 'YXZ';
    camera.rotation.y += event.movementX * 0.0025;
    camera.rotation.x = Math.min(1.45, Math.max(-1.45, camera.rotation.x + event.movementY * 0.0025));
  });
  const held = new Set<string>();
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('keydown', (event) => {
    held.add(event.code);
    if (event.repeat) return;
    const mark = CAMERA_NAMES[Number(event.key) - 1];
    if (mark !== undefined) cam(mark);
    if (event.code === 'KeyO') pull(shutter.open > 0.5 ? 0 : DAY);
    if (event.code === 'KeyL') light(DAYLIGHTS[(DAYLIGHTS.indexOf(lit) + 1) % DAYLIGHTS.length] as DaylightName);
  });
  const step = new Vector3();
  const axis = (plus: string, minus: string) => Number(held.has(plus)) - Number(held.has(minus));
  loop.on('sim', (dt) => {
    step.set(axis('KeyD', 'KeyA'), axis('KeyE', 'KeyQ'), axis('KeyS', 'KeyW'));
    if (step.lengthSq() === 0) return;
    const climb = step.y;
    camera.position.add(step.setY(0).applyQuaternion(camera.quaternion).setY(climb).normalize().multiplyScalar(dt * 1.8));
    if (!testing) for (const model of all) model.refine(camera, stage.renderer.domElement.height, stage.quality);
  });
  loop.on('render', (dt) => {
    hold();
    stage.draw(dt);
  });

  provide({
    state: () => ({ view, light: lit, quality: stage.quality, open: shutter.open, packs, at: camera.position.toArray() }),
    cam, light, quality, send: (wish) => send(wish as Wish),
    look: counters(stage.renderer, loop),
    text: () => 'The shop, with the light of a day that nobody has baked yet.',
    hit: screenHit(camera, canvas, (name) => all.find((model) => model.has(name))?.find(name)),
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('shop.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the shop');
loop.start();
