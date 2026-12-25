/**
 * The bench page `cabin`: somebody sits in a Keklik. Whose it is goes into the address, how the
 * needles stand comes as an order.
 *
 *     node tools/shot.mjs --page bench/cabin.html --query "wears=hayri" --cam driver,dials
 *     node tools/shot.mjs --page bench/cabin.html --query "wears=taxi&colour=yellow" --cam driver --send '{"needles":0.5,"lamps":1}'
 *
 * By hand: drag to look, 1 to 9 for the cameras.
 */
import { Loop } from '../app/loop.ts';
import { cars } from '../content/cars/index.ts';
import { createGame, runFor, signals } from '../sim/index.ts';
import type { CarState, Signals } from '../sim/index.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { counters } from '../test/three.ts';
import { docksOf } from '../world/camera/docks.ts';
import { CarView, loadCar } from '../world/car/view.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';
import { buildCorner, LIGHT_NAMES } from './corner.ts';
import type { LightName } from './corner.ts';

/** Beside the docks of the model for the eye: `driver`, `passenger`, `back_seat`, `dials`. */
const CAMERAS: Readonly<Record<string, FreeCam>> = {
  window: { p: [-1.12, 1.3, -0.3], t: [-0.1, 0.8, -0.22], fov: 48 },
  gear: { p: [-0.12, 0.95, 0.22], t: [0.02, 0.45, -0.12], fov: 48 },
  seats: { p: [0.02, 1.22, -0.36], t: [-0.12, 0.72, 0.6], fov: 72 },
  radio: { p: [-0.05, 1.05, -0.02], t: [0.02, 0.84, -0.36], fov: 36 },
  left: { p: [-0.05, 1, 0.05], t: [-0.75, 0.68, -0.15], fov: 58 },
  floor: { p: [-0.16, 1.1, 0.02], t: [-0.3, 0.3, -0.36], fov: 58 },
  boot: { p: [0, 1.45, 2.35], t: [0, 0.4, 1.5], fov: 46 },
  street: { p: [-2.2, 1.45, -2.4], t: [0, 0.95, 0], fov: 38 },
};

/** What the cars of these two have run, and how much they have been sat in. */
const ODO: Readonly<Record<string, number>> = { hayri: 38_212, taxi: 86_409 };
const SAT: Readonly<Record<string, number>> = { hayri: 0.3, taxi: 0.85 };

interface Orders {
  /** Where all needles stand, 0 to 1, or each by its name. */
  needles?: number | Partial<Signals['needles']>;
  /** How bright the warning lamps are; the indicator and what the headlamps switch on with them. */
  lamps?: number;
  /** How worn what belongs to the inside is, 0 to 1. */
  wear?: number;
  door?: [string, number];
  /** The wireless: how bright it is and where its hand stands, 0 to 1. */
  radio?: [number, number];
  /** Kilometres on the counter. */
  odo?: number;
  /** °C outside. */
  ambient?: number;
  /** Anything that has two ends, such as the wheel: `['steering', 0.4]`. */
  move?: [string, number];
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
  const asked = new URLSearchParams(window.location.search);
  const wears = asked.getAll('wears');
  const view = new CarView(stage, cars.cars.keklik as NonNullable<typeof cars.cars.keklik>, await loadCar(corner.models, 'keklik'), { wears });

  const game = createGame(cars, 3);
  game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'somebody', odo: ODO[wears[0] ?? ''] ?? 62_004, colour: asked.get('colour') ?? 'cream', plate: '34 KRZ 58' } });
  const car = game.state.cars.car as CarState;
  const run = runFor(car, cars);
  let orders: Orders = {};
  const now = (): Signals => {
    const real = signals(run);
    const { needles, lamps } = orders;
    const all = (share: number): Signals['needles'] => ({ temp: share, charge: share, oil: share, fuel: share, speed: share });
    return {
      ...real,
      needles: needles === undefined ? real.needles : { ...real.needles, ...(typeof needles === 'number' ? all(needles) : needles) },
      lamps: lamps === undefined ? real.lamps : { ...real.lamps, charge: lamps, oil: lamps, hand: lamps, head: lamps },
    };
  };

  const cameras: Record<string, FreeCam> = { ...CAMERAS };
  view.root.updateMatrixWorld(true);
  for (const { id, at, to, fov = 46, reach } of docksOf(view.root)) if (reach !== 0) cameras[id] ??= { p: [...at], t: [...to], fov };
  const cam = (to: string | FreeCam) => {
    const mark = typeof to === 'string' ? cameras[to] : to;
    if (mark === undefined) throw new Error(`There is no camera "${String(to)}", only ${Object.keys(cameras).join(', ')}`);
    corner.cam(mark);
    corner.hand.visible = false;
  };
  const light = (name: string) => {
    if (!(LIGHT_NAMES as readonly string[]).includes(name)) throw new Error(`There is no light "${name}", only ${LIGHT_NAMES.join(', ')}`);
    corner.light(name as LightName);
  };
  const send = (what: unknown): void => {
    orders = { ...orders, ...(what as Orders) };
    const { lamps, wear, door, radio, odo, ambient, move } = what as Orders;
    if (lamps !== undefined) view.light('turn_l', lamps);
    if (wear !== undefined) for (const [slot, part] of Object.entries(car.parts)) if (/^(seat|mat)_/.test(slot)) part.wear = wear;
    if (door !== undefined) view.open(...door, true);
    if (radio !== undefined) {
      view.light('radio', radio[0]);
      view.tune(radio[1]);
    }
    car.odo = odo ?? car.odo;
    car.heat.ambient = ambient ?? car.heat.ambient;
    if (move !== undefined) view.move(...move);
    view.sync(car);
    view.update(car, now(), 0);
    stage.touch();
    stage.settle();
  };

  const quality = (name: string): Promise<void> => {
    if (!(QUALITIES as readonly string[]).includes(name)) throw new Error(`There is no quality "${name}", only ${QUALITIES.join(', ')}`);
    const changing = stage.setQuality(name as QualityName).then(() => stage.settle());
    whenReady(changing, `quality ${name}`);
    return changing;
  };

  send({ wear: SAT[wears[0] ?? ''] ?? 0.8, radio: [0, 0.62] });
  cam('driver');
  light('morning');
  await stage.prepare();
  stage.settle();
  loop.on('view', (dt) => view.update(car, now(), dt));
  loop.on('render', (dt) => stage.draw(dt));
  provide({
    state: () => ({ triangles: view.triangles, missing: view.missing, cameras: Object.keys(cameras) }),
    cam, light, quality, send, look: counters(stage.renderer, loop),
    text: () => `Somebody sits in a Keklik. ${view.missing.length} things have no model.`,
  });

  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons === 0) return;
    stage.camera.rotation.order = 'YXZ';
    stage.camera.rotation.y += event.movementX * 0.0025;
    stage.camera.rotation.x = Math.min(1.3, Math.max(-1.3, stage.camera.rotation.x + event.movementY * 0.0025));
  });
  window.addEventListener('keydown', ({ key }) => {
    const mark = Object.keys(cameras)[Number(key) - 1];
    if (mark !== undefined) cam(mark);
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('cabin.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the cabin');
loop.start();
