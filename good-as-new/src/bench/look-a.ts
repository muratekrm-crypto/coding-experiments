/**
 * The bench page of look A, puppet film: the corner of src/bench/corner.ts, acted and lit.
 * Drag to look, WASD to walk, M and E for morning and evening, 1 to 3 for the cameras, Q the
 * quality, R stops and starts the engine.
 *
 * `send({ slide: 0.1 })` moves the camera sideways at 0.1 m/s, to see that nothing shimmers, and
 * `send({ pass: 9.5 })` lets that many seconds of acting go by without drawing them.
 *
 *     node tools/shot.mjs --page bench/look-a.html --cam wide,bay,man --light morning,evening
 */
import { Vector3 } from 'three';
import type { BufferGeometry, Mesh } from 'three';
import { Loop } from '../app/loop.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { counters, screenHit } from '../test/three.ts';
import { SET_LIGHT } from '../world/looks/a/lights.ts';
import { Lint } from '../world/looks/a/lint.ts';
import { puppetFilm } from '../world/looks/a/look.ts';
import { Puppet } from '../world/looks/a/puppet.ts';
import { Reach } from '../world/looks/a/reach.ts';
import { Steam } from '../world/looks/a/steam.ts';
import { Ticks } from '../world/looks/a/ticks.ts';
import { Twos } from '../world/looks/a/twos.ts';
import type { SceneMaterial } from '../world/render/materials.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';
import { CAMERAS, buildCorner } from './corner.ts';
import type { CameraName, LightName } from './corner.ts';

const CAMERA_NAMES = Object.keys(CAMERAS) as CameraName[];
const TIMES = ['morning', 'evening'] as const satisfies readonly LightName[];
type Time = (typeof TIMES)[number];
const IDLE = 13;
/** What the half open shutter leaves of the door. */
const DOOR = { left: -1.9, right: 1.5, bottom: 0, top: 2.35, z: 5.28 } as const;
/** The rim of the glass that waits for you on the tray. */
const GLASS = [2.32, 0.535, 0.03] as const;
/** On the tray beside Sabri, in front of the other glass. */
const TRAY = [2.3, 0.452, 0.13] as const;
/** What Sabri does over and over, in twelfths of a second: listens to the engine, looks over at you, drinks, puts the glass away, has his doubts, takes it again. */
const ROUND = 240;
const act = (sabri: Puppet, arm: Reach): Readonly<Record<number, () => void>> => {
  const cue = (pose: string, to: number, over: number) => sabri.cue({ pose, to, over });
  return {
    24: () => { cue('calm', 0, 5); cue('look_up', 1, 6); },
    54: () => cue('half_smile', 0.7, 4),
    76: () => { cue('half_smile', 0, 5); cue('look_up', 0, 5); cue('glass_up', 1, 9); },
    110: () => { cue('glass_up', 0, 10); cue('calm', 1, 8); },
    128: () => cue('reach', 1, 10),
    140: () => { arm.release(); cue('reach', 0, 9); },
    156: () => { cue('calm', 0.2, 4); cue('doubting', 0.9, 4); },
    196: () => { cue('doubting', 0, 5); cue('calm', 1, 5); },
    206: () => cue('reach', 1, 9),
    217: () => { arm.take(); cue('reach', 0, 9); },
  };
};
/** Glass that glows, the component it belongs to, and how much brighter it is than what it lights. */
const BULBS = { 'tube-light-lit': ['tubes', 9], 'bare-bulb-glass': ['fire', 14], 'bench-lamp-bulb': ['fire', 14] } as const;

function known<T extends string>(names: readonly T[], kind: string, wanted: string): T {
  if (!(names as readonly string[]).includes(wanted)) throw new Error(`There is no ${kind} "${wanted}", only ${names.join(', ')}`);
  return wanted as T;
}

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const look = puppetFilm(DOOR);
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing, look });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  window.addEventListener('resize', fit);
  fit();
  const [corner] = await Promise.all([buildCorner(stage), stage.load()]);
  const { camera } = stage;
  let running = true;

  const sabri = new Puppet(corner.sabri, { seed: 3 });
  const arm = sabri.arm = new Reach(corner.sabri, 'r', 'tea');
  arm.goal.set(...TRAY);
  const scenes = act(sabri, arm);
  const steam = new Steam(stage, new Vector3(...GLASS), 0.15);
  const lint = new Lint(stage, DOOR, 240);
  const rocker = corner.bay.find('node:rocker');
  const ticks = new Ticks(stage, () => ({ at: rocker.getWorldPosition(new Vector3()), way: new Vector3(0.12, 0.93, -0.24).normalize() }));
  const acting = new Twos();
  const live = (dt: number) => {
    acting.pass(dt, (step) => scenes[step % ROUND]?.());
    sabri.pass(dt);
    lint.pass(dt);
    steam.pass(dt);
    ticks.rate = running ? 2.4 : 0;
    ticks.pass(dt);
    if (running) corner.run(dt, IDLE);
  };
  // The first picture is taken in the middle of things.
  live(1.25);

  let lit: Time = 'morning';
  const light = (name: string) => {
    lit = known(TIMES, 'light', name);
    corner.light(lit);
    lint.light = stage.light = SET_LIGHT[lit];
    for (const [glass, [component, power]] of Object.entries(BULBS)) {
      (corner.still.get(glass) as Mesh<BufferGeometry, SceneMaterial>).material.glow = SET_LIGHT[lit].inside[component].strength * power;
    }
    Object.assign(stage.lamp, { strength: 1.6, colour: '#ffd4a0' });
    stage.blink();
    stage.settle();
  };
  const quality = (name: string): Promise<void> => {
    const changing = stage.setQuality(known(QUALITIES, 'quality', name)).then(() => stage.settle());
    whenReady(changing, `quality ${name}`);
    return changing;
  };
  const cam = (where: string | FreeCam) => {
    corner.cam(typeof where === 'string' ? known(CAMERA_NAMES, 'camera', where) : where);
    stage.lens.lean = where === 'wide' ? 0.3 : 0.6;
    if (where === 'wide') stage.lens.focus = 6.2;
  };
  cam('wide');
  light('morning');

  let drag = false;
  canvas.addEventListener('pointerdown', (event) => {
    drag = true;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', () => { drag = false; });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    camera.rotation.order = 'YXZ';
    camera.rotation.y += event.movementX * 0.0025;
    camera.rotation.x = Math.min(1.3, Math.max(-1.3, camera.rotation.x + event.movementY * 0.0025));
  });
  const held = new Set<string>();
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('keydown', (event) => {
    held.add(event.code);
    if (event.repeat) return;
    const mark = CAMERA_NAMES[Number(event.key) - 1];
    if (mark !== undefined) cam(mark);
    if (event.code === 'KeyM') light('morning');
    if (event.code === 'KeyE') light('evening');
    if (event.code === 'KeyR') running = !running;
    if (event.code === 'KeyQ') quality(QUALITIES[(QUALITIES.indexOf(stage.quality) + 1) % QUALITIES.length] as QualityName);
  });
  const step = new Vector3();
  let glide = 0;
  loop.on('sim', (dt) => {
    step.set(Number(held.has('KeyD')) - Number(held.has('KeyA')), 0, Number(held.has('KeyS')) - Number(held.has('KeyW')));
    if (step.lengthSq() > 0) camera.position.add(step.applyQuaternion(camera.quaternion).setY(0).normalize().multiplyScalar(dt * 1.6));
    camera.position.add(step.set(glide * dt, 0, 0).applyQuaternion(camera.quaternion));
    live(dt);
  });
  loop.on('view', () => {
    corner.update();
    sabri.refine(camera, stage.quality !== 'low');
  });
  loop.on('render', (dt) => stage.draw(dt));

  provide({
    state: () => ({ light: lit, quality: stage.quality, running, materials: stage.materials.count }),
    cam, light, quality,
    send: (what) => {
      const { run, slide, pass } = what as { run?: boolean; slide?: number; pass?: number };
      if (run !== undefined) running = run;
      if (slide !== undefined) glide = slide;
      for (let t = 0; t < (pass ?? 0); t += 1 / 12) live(1 / 12);
    },
    look: counters(stage.renderer, loop),
    text: () => 'A repair shop made by hand on a table: a cream saloon with its bonnet up, an old man of clay and wool on a stool.',
    hit: screenHit(camera, canvas, corner.find),
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('look-a.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'look A');
loop.start();
