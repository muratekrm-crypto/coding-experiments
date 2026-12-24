/**
 * The bench page of the look of the game: the corner of src/bench/corner.ts, acted, and the chart of
 * all 32 crafts. Drag to look, WASD to walk, 1 to 9 for the hours, C for the next camera, Q the
 * quality, R stops and starts the engine, N shows the names on the chart.
 *
 *     node tools/shot.mjs --page bench/look.html --cam wide,bay,man --light morning,evening
 *     node tools/shot.mjs --page bench/look.html --cam chart,row1 --light morning --send '{"grime":{"oil":0.8}}'
 *
 * `send({ slide: 0.1 })` moves the camera sideways at 0.1 m/s, to see that nothing shimmers;
 * `send({ pass: 9.5 })` lets that many seconds of acting go by without drawing them, and
 * `send({ signs: true })` puts three faults into the engine.
 */
import { Vector3 } from 'three';
import { Loop } from '../app/loop.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { counters, screenHit } from '../test/three.ts';
import { Lint } from '../world/looks/motion/lint.ts';
import { Puppet } from '../world/looks/motion/puppet.ts';
import { Reach } from '../world/looks/motion/reach.ts';
import { Twos } from '../world/looks/motion/twos.ts';
import { DAYLIGHT } from '../world/render/daylight.ts';
import type { DaylightName } from '../world/render/daylight.ts';
import type { Grime } from '../world/render/materials.ts';
import type { Opening } from '../world/render/place.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';
import { CAMERAS, buildCorner } from './corner.ts';
import type { CameraName } from './corner.ts';
import { CHART_CAMERAS, Chart } from './look/chart.ts';
import { showSigns } from './look/signs.ts';

const VIEWS: Readonly<Record<string, FreeCam>> = {
  ...CAMERAS,
  /** From the door over the yard, for rain and snow. */
  yard: { p: [-1.2, 1.55, 4.4], t: [0.5, 0.1, 9.5], fov: 60 },
  /** Leaning over the engine, as close as one gets with both hands in it. */
  lean: { p: [0.05, 1.2, -2.05], t: [-0.02, 0.62, -1.3], fov: 50 },
  /** Along the wall, for tiles and plaster in raking light. */
  wall: { p: [-1.5, 1.5, -1.2], t: [-2.6, 1.1, 1.6], fov: 60 },
  ...CHART_CAMERAS,
};
const HOURS = Object.keys(DAYLIGHT) as DaylightName[];
const IDLE = 13;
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

function known<T extends string>(names: readonly T[], kind: string, wanted: string): T {
  if (!(names as readonly string[]).includes(wanted)) throw new Error(`There is no ${kind} "${wanted}", only ${names.join(', ')}`);
  return wanted as T;
}

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  window.addEventListener('resize', fit);
  fit();
  const [corner] = await Promise.all([buildCorner(stage), stage.load()]);
  const { camera } = stage;
  const chart = new Chart(stage);
  const [hungAt, hungTo] = [stage.lamp.at.clone(), stage.lamp.to.clone()];
  let running = true;

  const sabri = new Puppet(corner.sabri, { seed: 3 });
  const arm = sabri.arm = new Reach(corner.sabri, 'r', 'tea');
  arm.goal.set(...TRAY);
  const scenes = act(sabri, arm);
  const lint = new Lint(stage, stage.room.opening as Opening, 90);
  const acting = new Twos();
  const live = (dt: number) => {
    acting.pass(dt, (step) => scenes[step % ROUND]?.());
    sabri.pass(dt);
    lint.pass(dt);
    if (running) corner.run(dt, IDLE);
  };
  // The first picture is taken in the middle of things.
  live(1.25);

  let lit: DaylightName = 'morning';
  let view = 'wide';
  const light = (name: string) => {
    lit = known(HOURS, 'light', name);
    corner.light(lit);
    lint.light = stage.light;
    if (view in CHART_CAMERAS) return chart.holdLamp(stage, lit);
    // Whoever leans in holds the lamp; otherwise it hangs under the bonnet.
    const { lamp } = stage;
    if (view === 'lean' && lit === 'lamp') {
      lamp.at.set(-0.42, 1.12, -1.85);
      lamp.to.set(-0.05, 0.62, -1.35).sub(lamp.at).normalize();
    } else {
      lamp.at.copy(hungAt);
      lamp.to.copy(hungTo);
    }
  };
  const quality = (name: string): Promise<void> => {
    const changing = stage.setQuality(known(QUALITIES, 'quality', name)).then(() => stage.settle());
    whenReady(changing, `quality ${name}`);
    return changing;
  };
  const cam = (where: string | FreeCam) => {
    view = typeof where === 'string' ? known(Object.keys(VIEWS), 'camera', where) : 'free';
    corner.cam(typeof where !== 'string' ? where : where in CAMERAS ? where as CameraName : VIEWS[where] as FreeCam);
    if (view === 'lean') stage.lens.lean = 0.5;
    stage.blink();
    const charting = view in CHART_CAMERAS;
    if (chart.visible !== charting) {
      chart.visible = charting;
      corner.car.visible = corner.sabri.visible = !charting;
    }
    light(lit);
  };
  cam('wide');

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
    const hour = HOURS[Number(event.key) - 1];
    if (hour !== undefined) light(hour);
    const views = Object.keys(VIEWS);
    if (event.code === 'KeyC') cam(views[(views.indexOf(view) + 1) % views.length] as string);
    if (event.code === 'KeyR') running = !running;
    if (event.code === 'KeyN') chart.names = !chart.names;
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
    chart.update(camera);
  });
  loop.on('render', (dt) => stage.draw(dt));

  provide({
    state: () => ({ light: lit, quality: stage.quality, running, materials: stage.materials.count }),
    cam, light, quality,
    send: (what) => {
      const { run, slide, pass, names, balls, grime, signs } = what as { run?: boolean; slide?: number; pass?: number; names?: boolean; balls?: boolean; grime?: Grime; signs?: true };
      if (run !== undefined) running = run;
      if (slide !== undefined) glide = slide;
      if (names !== undefined) chart.names = names;
      if (grime !== undefined) chart.grime = grime;
      if (balls !== undefined) chart.round = balls;
      if (signs === true) whenReady(showSigns(stage, corner.models, corner.bay), 'the signs');
      for (let t = 0; t < (pass ?? 0); t += 1 / 12) live(1 / 12);
    },
    look: counters(stage.renderer, loop),
    text: () => 'A repair shop made by hand on a table: a cream saloon with its bonnet up, an old man of clay and wool on a stool.',
    hit: screenHit(camera, canvas, corner.find),
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('look.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the look');
loop.start();
