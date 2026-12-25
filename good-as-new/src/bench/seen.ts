/**
 * The bench page `seen`: the three ways to see a sound, on a Keklik with something wrong with it.
 * Paper pops out of the metal, the Scribbler stands on the wing with its rod on a piece of iron,
 * and there is tea.
 *
 *     node tools/shot.mjs --page bench/seen.html --cam front,rockers --send '{"cause":"tappet_loose"}' --strip 12
 */
import { Object3D, Quaternion, Vector3 } from 'three';
import { Loop } from '../app/loop.ts';
import { cars } from '../content/cars/index.ts';
import { createGame, runFor, signals, waitCar } from '../sim/index.ts';
import type { CarRun, CarState, Game, NodeId } from '../sim/index.ts';
import { Scribbler } from '../hands/scribbler.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { counters } from '../test/three.ts';
import { CarView, loadCar } from '../world/car/view.ts';
import { hullOf } from '../world/fx/hull.ts';
import { PaperSounds } from '../world/fx/paper.ts';
import type { How } from '../world/fx/paper.ts';
import { Sheet } from '../world/fx/sheet.ts';
import type { Strip, Words } from '../world/fx/strip.ts';
import { Tea } from '../world/fx/tea.ts';
import { loadFonts } from '../ui/look/fonts.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';
import { buildCorner, LIGHT_NAMES } from './corner.ts';
import type { LightName } from './corner.ts';

const CAMERAS: Readonly<Record<string, FreeCam>> = {
  front: { p: [0.05, 1.5, -2.95], t: [0, 0.68, -1.4], fov: 48 },
  /** Two metres from the engine. */
  back: { p: [-0.5, 1.6, -3.1], t: [0, 0.72, -1.3], fov: 48 },
  top: { p: [0, 1.75, -1.62], t: [0, 0.6, -1.3], fov: 50 },
  rockers: { p: [-0.4, 1.2, -1.75], t: [-0.03, 0.8, -1.2], fov: 38 },
  manifold: { p: [0.5, 1.1, -1.65], t: [0.16, 0.7, -1.15], fov: 38 },
  belt: { p: [-0.36, 1.12, -1.95], t: [-0.09, 0.62, -1.5], fov: 34 },
  tail: { p: [1.15, 0.95, 3.1], t: [0.4, 0.38, 2.1], fov: 42 },
  box: { p: [0.62, 1.32, -2.52], t: [0.36, 0.9, -1.84], fov: 34 },
  pens: { p: [0.5, 1.14, -2.12], t: [0.41, 0.965, -1.83], fov: 24 },
  boxfar: { p: [0.9, 1.5, -3.6], t: [0.3, 0.6, -1.8], fov: 44 },
  /** A tick in the engine, and the cloth beside it that no paper may outshine. */
  cloth: { p: [-0.42, 1.2, -2.35], t: [-0.09, 0.78, -1.55], fov: 40 },
  tea: { p: [-0.42, 1.03, -2.0], t: [-0.36, 0.895, -1.8], fov: 26 },
  teaside: { p: [-0.5, 0.92, -2.12], t: [-0.36, 0.885, -1.8], fov: 22 },
  teafar: { p: [-0.75, 1.5, -3.5], t: [-0.3, 0.86, -1.7], fov: 34 },
  street: { p: [-2.2, 1.6, 4.6], t: [0.1, 0.7, 0.3], fov: 50 },
};
const STEP = 1 / 120;
/** On the front of the car, where one walks up to it: the box clamped to it at the left, tea to the right. */
const BOX = { at: [0.36, 0.842, -1.785], turn: Math.PI + 0.07, fall: 0.842 } as const;
const GLASS = [-0.36, 0.846, -1.79] as const;
const CLOTH = [-0.14, 0.845, -1.785] as const;
/** Where a hand holds a strip, seen from the eye. */
const ROD = { tip: [0.2285, 0.0205, 0], ear: [-0.114, 0.0205, 0] } as const;
const HELD = [0, -0.02, -0.42] as const;

interface Orders {
  cause?: string | null;
  seed?: number;
  rpm?: number;
  hot?: boolean;
  live?: number;
  bonnet?: number;
  /** Paper sounds. */
  how?: Partial<How>;
  lamp?: boolean;
  /** Lays a cloth on the front of the car. No paper may be brighter. */
  cloth?: boolean;
  /** Where the rod stands, and whether somebody turns the crank. */
  rod?: NodeId | null;
  cranking?: number;
  /** Tears a strip off, writes on it, and holds it before the eye. */
  tear?: true;
  write?: Partial<Words> & { text: string };
  /** Lays the strip in the hand over the one before it, moved by so many millimetres, against the light. */
  over?: number | null;
  /** Puts the strips away. */
  away?: true;
  /** Puts the box and the tea away, or back: what they cost is the difference. */
  bare?: boolean;
  jolt?: number;
  level?: number;
  /** How far the glass stands from the engine, 1 on it. */
  shaken?: number;
  /** Moves the glass about, as somebody would who carries it, for so many seconds. */
  carry?: number;
}

/** One car and the game it lives in, as it comes into the shop. */
class Patient {
  readonly game: Game;
  readonly run: CarRun;

  constructor(seed: number, cause: string | null) {
    this.game = createGame(cars, seed);
    this.game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'somebody', odo: 40_000 + ((seed * 7919) % 50) * 1000, colour: 'cream', plate: '34 KRZ 58' } });
    if (cause !== null) this.game.dispatch({ type: 'car.break', car: 'car', cause });
    for (let day = 0; cause !== null && day < 12; day++) {
      this.game.drain();
      this.game.dispatch({ type: 'car.age', car: 'car', days: 1, driver: 'hayri', weather: [{ day: 24, night: 14, rain: 0 }] });
      if (this.game.drain().some((event) => event.type === 'car.aged' && event.troubles.some(({ what }) => what.type !== 'fluid.topped'))) break;
    }
    this.car.fluids.coolant.level = Math.max(this.car.fluids.coolant.level, 0.95);
    this.game.dispatch({ type: 'car.world', car: 'car', ambient: 18 });
    this.game.dispatch({ type: 'car.wake', car: 'car', awake: true });
    this.game.drain();
    this.run = runFor(this.car, cars);
  }

  get car(): CarState {
    return this.game.state.cars.car as CarState;
  }

  hold(rpm: number): void {
    if (rpm <= 0) this.game.dispatch({ type: 'car.controls', car: 'car', by: 'you', set: { key: 'off', throttle: 0 } });
    else this.game.dispatch({ type: 'car.wish', car: 'car', by: 'you', wish: rpm < 900 ? 'idle' : 'rev', aim: rpm });
    if (rpm > 0 && !this.car.live.running) this.live(9);
  }

  live(seconds: number): void {
    for (let i = 0; i < seconds / STEP; i++) this.game.tick(STEP);
  }

  heat(): void {
    for (let minute = 0; minute < 25 && this.car.live.running && this.car.heat.engine < 86; minute++) waitCar(this.run, 60);
    this.live(1.5);
  }
}

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  window.addEventListener('resize', fit);
  fit();
  const [corner] = await Promise.all([buildCorner(stage), stage.load()]);
  corner.car.removeFromParent();
  corner.sabri.visible = false;
  corner.hand.visible = false;
  const models = await loadCar(corner.models, 'keklik');
  const view = new CarView(stage, cars.cars.keklik as NonNullable<typeof cars.cars.keklik>, models);
  const hull = hullOf(models);
  const { camera } = stage;
  const kit = await corner.models.load('tools');
  void loadFonts();

  let patient = new Patient(3, null);
  let [box, tea] = [null as unknown as Scribbler, null as unknown as Tea];
  let [rod, cloth] = [new Object3D(), new Object3D()];
  let clothed = false;
  let tools = kit.make();
  /** The box and the glass belong to a car: they know its metal. */
  const furnish = () => {
    for (const root of [box?.root, tea?.root, rod, cloth]) root?.removeFromParent();
    box?.dispose();
    tea?.dispose();
    tools = kit.make();
    box = new Scribbler(stage.materials, tools, patient.run);
    box.root.position.set(...BOX.at);
    box.root.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), BOX.turn);
    box.fall = BOX.fall;
    box.rod = 'rocker';
    tea = new Tea(stage.materials, tools, patient.run.spec.engine.cylinders);
    tea.root.position.set(...GLASS);
    const saucer = tools.find('take:saucer');
    saucer.position.set(0, -0.0059, 0);
    saucer.quaternion.identity();
    tea.root.add(saucer);
    rod = tools.find('take:rod');
    cloth = tools.find('take:cloth');
    cloth.position.set(...CLOTH);
    cloth.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), 0.4);
    for (const root of [box.root, tea.root, rod, cloth]) stage.join(root);
    cloth.visible = clothed;
    stand();
  };
  /** Stands the rod where it listens, handle towards whoever holds it, and leads the cable there. */
  const stand = () => {
    const node = box.rod;
    rod.visible = node !== null;
    if (node === null) return box.hold(null);
    const { at, way } = hull.exit(new Vector3(...patient.run.spec.nodes[node]!.at), new Vector3(0.05, 1.5, -2.6), false);
    const away = way.clone().multiplyScalar(0.4).add(new Vector3(0.25, 0.7, -0.45)).normalize();
    rod.quaternion.setFromUnitVectors(new Vector3(-1, 0, 0), away);
    rod.position.copy(at).sub(new Vector3(...ROD.tip).applyQuaternion(rod.quaternion));
    box.hold(new Vector3(...ROD.ear).applyQuaternion(rod.quaternion).add(rod.position), away);
  };
  furnish();
  /** The last two strips, the newest first. */
  const strips: Strip[] = [];
  const hand = new Object3D();
  stage.scene.add(hand);
  let sheet: Sheet | null = null;
  let carried = 0;
  const hold = (strip: Strip, curl: number) => {
    sheet?.dispose();
    sheet = new Sheet(stage.materials, strip);
    sheet.curl = curl;
    sheet.write('Pencil');
    hand.add(sheet);
    stage.join(hand);
  };
  let paper = new PaperSounds(stage, patient.run, hull);
  let where = 'front';
  let lit: LightName = 'morning';

  const cam = (to: string | FreeCam) => {
    const mark = typeof to === 'string' ? CAMERAS[to] : to;
    if (mark === undefined) throw new Error(`There is no camera "${String(to)}", only ${Object.keys(CAMERAS).join(', ')}`);
    where = typeof to === 'string' ? to : 'free';
    corner.cam(mark);
    corner.hand.visible = false;
    stage.lens.lean = 0;
  };
  const light = (name: string) => {
    if (!(LIGHT_NAMES as readonly string[]).includes(name)) throw new Error(`There is no light "${name}", only ${LIGHT_NAMES.join(', ')}`);
    corner.light(lit = name as LightName);
  };
  const quality = (name: string): Promise<void> => {
    if (!(QUALITIES as readonly string[]).includes(name)) throw new Error(`There is no quality "${name}", only ${QUALITIES.join(', ')}`);
    const changing = stage.setQuality(name as QualityName).then(() => stage.settle());
    whenReady(changing, `quality ${name}`);
    return changing;
  };

  const send = (what: unknown): void => {
    const o = what as Orders;
    if (o.cause !== undefined || o.seed !== undefined) {
      patient = new Patient(o.seed ?? 3, o.cause ?? null);
      const { how } = paper;
      paper.dispose();
      paper = new PaperSounds(stage, patient.run, hull);
      paper.how = how;
      view.sync(patient.car);
      furnish();
      patient.hold(o.rpm ?? 800);
    } else if (o.rpm !== undefined) patient.hold(o.rpm);
    if (o.hot === true) patient.heat();
    if (o.live !== undefined) patient.live(o.live);
    if (o.bonnet !== undefined) view.open('bonnet', o.bonnet, true);
    if (o.how !== undefined) paper.how = { ...paper.how, ...o.how };
    if (o.rod !== undefined) {
      box.rod = o.rod;
      stand();
    }
    if (o.cranking !== undefined) box.cranking = o.cranking;
    if (o.tear === true) {
      const strip = box.tear(3);
      if (strip !== null) {
        strips.unshift(strip);
        hold(strip, 34);
      }
    }
    if (o.write !== undefined && strips[0] !== undefined) {
      strips[0].words.push({ at: 12, across: 14, tall: 7, ...o.write });
      hold(strips[0], sheet?.curl ?? 0);
    }
    if (o.over !== undefined) sheet?.over(o.over === null ? null : strips[1] ?? null, o.over ?? 0);
    if (o.away === true) {
      sheet?.dispose();
      sheet = null;
    }
    if (o.cloth !== undefined) cloth.visible = clothed = o.cloth;
    if (o.bare !== undefined) box.root.visible = tea.root.visible = !o.bare;
    if (o.jolt !== undefined) tea.jolt(o.jolt);
    if (o.level !== undefined) tea.level = o.level;
    if (o.shaken !== undefined) tea.shaken = o.shaken;
    if (o.carry !== undefined) carried = o.carry;
    if (o.lamp !== undefined) {
      stage.lamp.on = o.lamp || lit === 'evening';
      stage.blink();
    }
    patient.game.drain();
    view.sync(patient.car);
    view.update(patient.car, signals(patient.run), 0);
    stage.touch();
    stage.settle();
  };

  view.open('bonnet', 1, true);
  patient.hold(800);
  view.sync(patient.car);
  cam('front');
  light('morning');
  await stage.prepare();
  stage.settle();

  loop.on('sim', (dt) => patient.game.tick(dt));
  loop.on('view', (dt) => {
    patient.game.drain();
    const now = signals(patient.run);
    view.update(patient.car, now, dt);
    view.root.updateMatrixWorld();
    paper.step(dt, now, view.root.matrixWorld, camera.position, view.isOpen('bonnet') < 0.3);
    tools.refine(camera, stage.renderer.domElement.height, stage.quality);
    box.sparse = tea.sparse = stage.quality === 'low';
    box.step(dt, now, patient.car.heat.engine ?? 20);
    if (carried > 0) {
      carried = Math.max(0, carried - dt);
      const sway = Math.sin(carried * 7) * Math.min(1, carried * 3) * 0.05;
      tea.root.position.set(GLASS[0] + sway, GLASS[1] + 0.08 * Math.min(1, carried * 3), GLASS[2]);
    }
    tea.step(dt, now);
    // Held up a little to one side, as one holds something that one reads.
    hand.position.set(...HELD).applyQuaternion(camera.quaternion).add(camera.position);
    hand.quaternion.copy(camera.quaternion).multiply(TILT);
    sheet?.step(dt);
  });
  loop.on('render', (dt) => stage.draw(dt));

  const text = (): string => {
    const now = signals(patient.run);
    return `The engine turns at ${Math.round(now.rpm)}. ${paper.alive} pieces of paper are in the air. The Scribbler listens at ${box.rod ?? 'nothing'} and has written ${box.written.toFixed(2)} m. The tea is ${tea.unrest.toFixed(1)} mm out of level.`;
  };
  provide({
    state: () => ({ cam: where, light: lit, quality: stage.quality, rpm: patient.car.live.rpm, alive: paper.alive, strips, written: box.written, unrest: tea.unrest, births: paper.births.map(({ kind, node }) => `${kind} ${node}`) }),
    cam, light, quality, send, text, look: counters(stage.renderer, loop),
    hit: () => null,
  });

  if (testing) return;
  // ---- By hand
  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons === 0) return;
    camera.rotation.order = 'YXZ';
    camera.rotation.y += event.movementX * 0.0025;
    camera.rotation.x = Math.min(1.3, Math.max(-1.3, camera.rotation.x + event.movementY * 0.0025));
  });
  const held = new Set<string>();
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('keydown', (event) => {
    held.add(event.code);
    const mark = Object.keys(CAMERAS)[Number(event.key) - 1];
    if (mark !== undefined && !event.repeat) cam(mark);
  });
  const step = new Vector3();
  const pressed = (code: string) => Number(held.has(code));
  loop.on('sim', (dt) => {
    step.set(pressed('KeyD') - pressed('KeyA'), pressed('KeyE') - pressed('KeyQ'), pressed('KeyS') - pressed('KeyW'));
    if (step.lengthSq() > 0) camera.position.add(step.applyQuaternion(camera.quaternion).multiplyScalar(dt * 0.9));
  });
  const field = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`) as T;
  field('panel').hidden = false;
  const input = (id: string) => field<HTMLInputElement>(id);
  const choice = field<HTMLSelectElement>('cause');
  choice.append(...['nothing', ...Object.keys(cars.causes)].map((name) => new Option(name)));
  const start = () => send({ cause: choice.value === 'nothing' ? null : choice.value, rpm: input('rpm').valueAsNumber, hot: input('hot').checked });
  for (const id of ['cause', 'hot']) field(id).addEventListener('change', start);
  input('rpm').addEventListener('change', () => patient.hold(input('rpm').valueAsNumber));
  input('evening').addEventListener('change', () => light(input('evening').checked ? 'evening' : 'morning'));
  input('bonnet').addEventListener('change', () => view.open('bonnet', Number(input('bonnet').checked)));
  const how = field<HTMLSelectElement>('how');
  how.addEventListener('change', () => { paper.how = { ...paper.how, when: how.value as How['when'] }; });
  const places = field<HTMLSelectElement>('rod');
  places.append(...Object.keys(cars.cars.keklik?.nodes ?? {}).map((name) => new Option(name)));
  places.value = 'rocker';
  places.addEventListener('change', () => send({ rod: places.value }));
  input('crank').addEventListener('change', () => { box.cranking = Number(input('crank').checked); });
  field('tear').addEventListener('click', () => send({ tear: true }));
  field('over').addEventListener('click', () => send({ over: 0 }));
  field('away').addEventListener('click', () => send({ away: true }));
  field('jolt').addEventListener('click', () => tea.jolt(1));
  input('larger').addEventListener('change', () => { paper.how = { ...paper.how, larger: input('larger').checked }; });
  window.setInterval(() => { field('now').textContent = text(); }, 500);
}

const TILT = new Quaternion().setFromAxisAngle(new Vector3(1, 0.25, 0.12).normalize(), -0.2);

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('seen.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'what there is to see');
loop.start();
