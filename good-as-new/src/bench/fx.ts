/**
 * The bench page `fx`: everything that comes out of a car, from the car itself or alone and as much as
 * one likes, in the corner of the shop.
 *
 *     node tools/shot.mjs --page bench/fx.html --cam front --send '{"cause":"hose_split","rpm":1500,"hot":true}' --strip 12
 *     node tools/shot.mjs --page bench/fx.html --cam tail --send '{"give":{"tail:white":0.6}}' --after 3 --strip 12
 */
import { Vector3 } from 'three';
import { Loop } from '../app/loop.ts';
import { cars } from '../content/cars/index.ts';
import { createGame, runFor, signals, waitCar } from '../sim/index.ts';
import type { CarRun, CarState, Game } from '../sim/index.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { counters } from '../test/three.ts';
import type { Emission } from '../world/car/gives.ts';
import { CarView, loadCar } from '../world/car/view.ts';
import { loadWool } from '../world/fx/cloud.ts';
import { Outpour } from '../world/fx/outpour.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';
import { buildCorner, LIGHT_NAMES } from './corner.ts';
import type { LightName } from './corner.ts';

const CAMERAS: Readonly<Record<string, FreeCam>> = {
  front: { p: [0.05, 1.5, -2.95], t: [0, 0.9, -1.4], fov: 48 },
  filler: { p: [-0.55, 1.12, -2.25], t: [-0.17, 0.86, -1.68], fov: 40 },
  back: { p: [-1.6, 1.55, -4.2], t: [-0.1, 1.25, -1.5], fov: 62 },
  lead: { p: [-0.46, 0.9, -1.52], t: [-0.2, 0.6, -1.3], fov: 30 },
  manifold: { p: [0.5, 0.98, -1.5], t: [0.13, 0.66, -1.22], fov: 38 },
  belt: { p: [-0.36, 1.12, -1.95], t: [-0.09, 0.66, -1.5], fov: 34 },
  hose: { p: [0.42, 1.1, -1.95], t: [0.09, 0.71, -1.54], fov: 42 },
  tail: { p: [1.9, 0.95, 3.6], t: [0.55, 0.45, 2.35], fov: 46 },
  floor: { p: [0.55, 0.62, -2.35], t: [0.05, 0.05, -1.6], fov: 40 },
};
/** Where each of them comes out of a car, and how. */
const PLACES: Readonly<Record<string, readonly [Emission['kind'], at: readonly [number, number, number], way: readonly [number, number, number], Emission['colour']]>> = {
  'steam:clip': ['steam', [0.1, 0.78, -1.5], [0.1, 1, -0.2], 'white'],
  'steam:rad_cap': ['steam', [-0.17, 0.76, -1.7], [0, 0.8, -0.6], 'white'],
  'jet:hose_top': ['jet', [0.09, 0.75, -1.54], [0.35, 0.9, -0.35], 'coolant'],
  'drip:water_pump': ['drip', [0.02, 0.5, -1.62], [0, -1, 0], 'coolant'],
  // Where one can see them land.
  'drip:pool': ['drip', [0.5, 0.5, 3.0], [0, -1, 0], 'coolant'],
  'drip:oil': ['drip', [0.5, 0.5, 3.0], [0, -1, 0], 'oil_old'],
  'spill:oil': ['jet', [0.02, 0.3, -1.3], [0, -1, 0], 'oil_old'],
  'blow_2': ['smoke', [0.13, 0.7, -1.3], [0.25, 1, 0], 'soot'],
  'smoke:belt': ['smoke', [-0.09, 0.45, -1.62], [-0.4, 0.9, -0.2], 'grey_cool'],
  'smoke:oil': ['smoke', [0.16, 0.68, -1.2], [0, 1, 0], 'blue_pale'],
  'tail:white': ['smoke', [0.42, 0.3, 2.1], [0, 0.05, 1], 'white'],
  'tail:blue': ['smoke', [0.42, 0.3, 2.1], [0, 0.05, 1], 'blue_pale'],
  'tail:black': ['smoke', [0.42, 0.3, 2.1], [0, 0.05, 1], 'soot'],
  spark_lead_2: ['spark', [-0.17, 0.66, -1.32], [-0.4, 0.4, 0], 'glow_cool'],
  'spark:metal': ['spark', [0.2, 0.7, -1.7], [0.6, 0.4, -0.7], 'glow_orange'],
  'dust:bolt': ['dust', [-0.1, 0.8, -1.5], [0, 1, 0], 'rust_light'],
};
const STEP = 1 / 120;

interface Orders {
  cause?: string | null;
  seed?: number;
  rpm?: number;
  hot?: boolean;
  live?: number;
  bonnet?: number;
  lamp?: boolean;
  /** Alone, without a car that has it: how much of what. 0 stops it. */
  give?: Record<string, number>;
  /** Seconds that a pot under pressure stays open. */
  geyser?: number;
  car?: boolean;
  clear?: true;
}

/** One car and the game it lives in, as it comes into the shop. */
class Patient {
  readonly game: Game;
  readonly run: CarRun;

  constructor(seed: number, cause: string | null) {
    this.game = createGame(cars, seed);
    this.game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'somebody', odo: 60_000, colour: 'cream', plate: '34 KRZ 58' } });
    if (cause !== null) this.game.dispatch({ type: 'car.break', car: 'car', cause });
    for (let day = 0; cause !== null && day < 8; day++) {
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
    waitCar(this.run, 120);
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
  const view = new CarView(stage, cars.cars.keklik as NonNullable<typeof cars.cars.keklik>, await loadCar(corner.models, 'keklik'));
  const out = new Outpour(stage, await loadWool(stage), { space: { floor: () => 0, ceiling: () => 4 } });
  const { camera } = stage;

  let patient = new Patient(3, null);
  let where = 'front';
  let lit: LightName = 'morning';
  let geyser = 0;
  let whole = 1;
  const alone: Emission[] = [];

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
      out.clear();
      patient.hold(o.rpm ?? 800);
    } else if (o.rpm !== undefined) patient.hold(o.rpm);
    if (o.hot === true) patient.heat();
    if (o.live !== undefined) patient.live(o.live);
    if (o.bonnet !== undefined) view.open('bonnet', o.bonnet, true);
    for (const [key, amount] of Object.entries(o.give ?? {})) {
      const place = PLACES[key];
      if (place === undefined) throw new Error(`Nothing is called "${key}", only ${Object.keys(PLACES).join(', ')}`);
      const [kind, at, way, colour] = place;
      const known = alone.find((one) => one.key === key);
      if (known !== undefined) known.amount = amount;
      else alone.push({ key, kind, at: new Vector3(...at), way: new Vector3(...way).normalize(), amount, heat: 90, colour });
    }
    if (o.geyser !== undefined) {
      geyser = o.geyser;
      whole = Math.max(0.1, o.geyser);
    }
    if (o.car !== undefined) view.root.visible = o.car;
    if (o.clear === true) {
      out.clear();
      out.puddles.stand([]);
      alone.length = geyser = 0;
    }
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
  view.sync(patient.car);
  cam('front');
  light('morning');
  await stage.prepare();
  stage.settle();

  const [mouth, up] = [new Vector3(-0.17, 0.77, -1.7), new Vector3(0, 1, -0.10).normalize()];
  let time = 0;
  loop.on('sim', (dt) => patient.game.tick(dt));
  loop.on('view', (dt) => {
    time += dt;
    patient.game.drain();
    view.update(patient.car, signals(patient.run), dt);
    view.root.updateMatrixWorld();
    out.hear(view.gives, dt);
    // One cylinder and one spark, as an engine at idle has them.
    for (const one of alone) {
      const beat = (time * 800) / 120 % 1;
      const pulsed = one.key.startsWith('blow_') ? Math.exp(-beat * 2) : one.key.startsWith('spark_') ? Number(beat < 0.35) : 1;
      if (one.amount * pulsed <= 0.004) continue;
      const { amount } = one;
      one.amount = amount * pulsed;
      single[0] = one;
      out.hear(single, dt);
      one.amount = amount;
    }
    if (geyser > 0) {
      geyser -= dt;
      out.geyser(dt, mouth, up, Math.max(0, geyser / whole) ** 0.6);
    }
    out.step(dt);
  });
  loop.on('render', (dt) => stage.draw(dt));

  const text = (): string => {
    const given = view.gives.filter(({ kind }) => kind !== 'glow').map(({ key, amount }) => `${key} ${amount.toFixed(2)}`);
    return `The engine turns at ${Math.round(patient.car.live.rpm)}. It gives ${given.join(', ') || 'nothing'}. ${out.cotton.alive} tufts, ${out.water.alive} drops, ${out.puddles.all.length} puddles; ${out.cotton.cloud.covers.toFixed(2)} pictures full of cotton.`;
  };
  provide({
    state: () => ({
      cam: where, light: lit, quality: stage.quality, rpm: patient.car.live.rpm, tufts: out.cotton.alive, drops: out.water.alive, puddles: out.puddles.keep(), covers: out.cotton.cloud.covers,
      gives: view.gives.map(({ key, kind, amount }) => ({ key, kind, amount })),
    }),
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
  const [cause, rpm, hot, hour, key, much] = [field<HTMLSelectElement>('cause'), field<HTMLInputElement>('rpm'), field<HTMLInputElement>('hot'), field<HTMLSelectElement>('light'), field<HTMLSelectElement>('key'), field<HTMLInputElement>('much')];
  cause.append(...['nothing', ...Object.keys(cars.causes)].map((name) => new Option(name)));
  hour.append(...LIGHT_NAMES.map((name) => new Option(name)));
  key.append(...Object.keys(PLACES).map((name) => new Option(name)));
  const start = () => send({ cause: cause.value === 'nothing' ? null : cause.value, rpm: rpm.valueAsNumber, hot: hot.checked });
  cause.addEventListener('change', start);
  hot.addEventListener('change', start);
  rpm.addEventListener('change', () => patient.hold(rpm.valueAsNumber));
  hour.addEventListener('change', () => light(hour.value));
  much.addEventListener('input', () => send({ give: { [key.value]: much.valueAsNumber } }));
  window.setInterval(() => { field('now').textContent = text(); }, 500);
}
const single: Emission[] = [];

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('fx.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'steam and smoke');
loop.start();
