/**
 * The bench page `corner`, in the plain look. Drag to look, WASD to walk, M and E for morning and
 * evening, 1 to 3 for the cameras, Q the quality, R lets the engine run.
 *
 *     node tools/shot.mjs --page bench/corner.html --cam wide,bay,man --light morning,evening
 */
import { Matrix4, Mesh, Vector3 } from 'three';
import { Loop } from '../../app/loop.ts';
import { installTestApi, provide, testing, whenReady } from '../../test/api.ts';
import type { FreeCam } from '../../test/api.ts';
import { counters, screenHit } from '../../test/three.ts';
import { mergeStill } from '../../world/render/merge.ts';
import { QUALITIES } from '../../world/render/quality.ts';
import type { QualityName } from '../../world/render/quality.ts';
import { Stage } from '../../world/render/stage.ts';
import { CAMERAS, LIGHT_NAMES, buildCorner } from '../corner.ts';
import type { CameraName, LightName } from '../corner.ts';
import { ball } from '../../world/corner/shape.ts';

const CAMERA_NAMES = Object.keys(CAMERAS) as CameraName[];
const IDLE = 13;

function known<T extends string>(names: readonly T[], kind: string, wanted: string): T {
  if (!(names as readonly string[]).includes(wanted)) throw new Error(`There is no ${kind} "${wanted}", only ${names.join(', ')}`);
  return wanted as T;
}

/** White matt balls that take their light from the volume, to compare with the walls beside them. */
function white(stage: Stage, places: readonly [number, number, number][]): Mesh {
  const shapes = places.map((at) => ({ geometry: ball(0.13, 32).of('plaster', 'white').geometry(), matrix: new Matrix4().setPosition(...at) }));
  return new Mesh(mergeStill(shapes, stage.book), stage.materials.set());
}

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  window.addEventListener('resize', fit);
  fit();
  const [corner] = await Promise.all([buildCorner(stage), stage.load()]);
  let running = false;
  stage.moving = false;
  const { camera } = stage;
  let lit: LightName = 'morning';
  const light = (name: string) => {
    lit = known(LIGHT_NAMES, 'light', name);
    corner.light(lit);
  };
  const quality = (name: string): Promise<void> => {
    const changing = stage.setQuality(known(QUALITIES, 'quality', name)).then(() => stage.settle());
    whenReady(changing, `quality ${name}`);
    return changing;
  };
  const cam = (where: string | FreeCam) => corner.cam(typeof where === 'string' ? known(CAMERA_NAMES, 'camera', where) : where);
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
  loop.on('sim', (dt) => {
    step.set(Number(held.has('KeyD')) - Number(held.has('KeyA')), 0, Number(held.has('KeyS')) - Number(held.has('KeyW')));
    if (step.lengthSq() > 0) camera.position.add(step.applyQuaternion(camera.quaternion).setY(0).normalize().multiplyScalar(dt * 1.6));
    if (running) corner.run(dt, IDLE);
  });
  loop.on('view', () => corner.update());
  loop.on('render', (dt) => stage.draw(dt));

  provide({
    state: () => ({ light: lit, quality: stage.quality, running, materials: stage.materials.count }),
    cam, light, quality,
    send: (what) => {
      const { run, pose, sabri, move, balls, bonnet } = what as {
        run?: boolean; pose?: string; sabri?: string; move?: [string, number, number, number]; balls?: [number, number, number][]; bonnet?: 'open' | 'shut';
      };
      if (run !== undefined) running = run;
      if (pose !== undefined) for (const name of corner.hand.poses) corner.hand.pose(name, name === pose ? 1 : 0);
      if (sabri !== undefined) for (const name of corner.sabri.poses) corner.sabri.pose(name, name === sabri ? 1 : 0);
      if (bonnet !== undefined) {
        corner.body.pose('closed', bonnet === 'shut' ? 1 : 0);
        stage.settle();
      }
      if (balls !== undefined) stage.join(white(stage, balls), { casts: false });
      if (move !== undefined) {
        const [name, ...at] = move;
        const object = corner.find(name);
        if (object === undefined) throw new Error(`There is no "${name}" in the corner`);
        object.position.set(...at);
        stage.touch();
        stage.settle();
      }
    },
    look: counters(stage.renderer, loop),
    text: () => 'A repair shop, seen from the back towards the bright door: a cream saloon with its bonnet up, an old man on a stool.',
    hit: screenHit(camera, canvas, corner.find),
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('corner.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the corner');
loop.start();
