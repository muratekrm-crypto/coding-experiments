/**
 * The hands on the real car: everything they can do to it, on one car in an empty room.
 *
 * `?at=bay_left` leans in from the side, `?cause=belt_slack` breaks something first, `?done=5` starts with
 * hands that have done five bolts of every kind, `?run` with the engine running.
 */
import { Matrix4, Object3D, Raycaster, Vector3 } from 'three';
import { Loop } from '../app/loop.ts';
import { Foley } from '../audio/foley.ts';
import { AudioGraph } from '../audio/graph.ts';
import { cars } from '../content/cars/index.ts';
import { loadModel } from '../hands/model.ts';
import type { Model } from '../hands/model.ts';
import { equip } from '../hands/verbs/all.ts';
import { CarRules } from '../hands/verbs/rules.ts';
import { BESIDE, Verbs } from '../hands/verbs/verbs.ts';
import { Bindings } from '../input/bindings.ts';
import { Input } from '../input/input.ts';
import { forScripts } from '../input/scripted.ts';
import { readSettings } from '../input/settings.ts';
import { createGame, loadGame, runFor, signals, STEP } from '../sim/index.ts';
import type { CarRun, GameEvent } from '../sim/index.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import { cameraMarks, counters, onScreen } from '../test/three.ts';
import { Player } from '../world/camera/player.ts';
import { CarView, loadCar } from '../world/car/view.ts';
import { DAYLIGHT } from '../world/render/daylight.ts';
import { Models } from '../world/render/model.ts';
import { Place, evenVolume } from '../world/render/place.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';

const CAR = 'car';
/** So many sounds are kept, to be held against the picture. */
const KEEP = 4000;
/** And so many of them a script is told: one that asks ten times a second would wait for them longer than for the hands. */
const LATELY = 300;

function light(stage: Stage): void {
  stage.room = new Place('shop', { low: [-3, -0.2, -4], high: [3, 3.4, 4], mirrorAt: [0, 1.25, -1.7] }, evenVolume({
    door: { level: 0.55, from: [0.1, 0.55, -0.8] }, bounce: { level: 0.3, from: [0.2, -0.3, -0.6] },
    tubes: { level: 0.4, from: [0, 0.9, -0.2] }, fire: { level: 0.05, from: [0, 0.2, 0.3] },
  }));
  stage.light = {
    ...DAYLIGHT.noon, exposure: { inside: 0.9, outside: 0.9 }, sun: { ...DAYLIGHT.noon.sun, strength: 0.8 },
    inside: {
      door: { colour: '#a9bfd8', strength: 1 }, bounce: { colour: '#ffe0b4', strength: 0.4 },
      tubes: { colour: '#fff0d2', strength: 0.42 }, fire: { colour: '#ff8240', strength: 0.7 },
    },
  };
  // An inspection lamp hooked under the bonnet, in its middle: people lean in from three sides.
  Object.assign(stage.lamp, { on: true, colour: '#ffdca8', strength: 0.6, angle: 0.8, reach: 4 });
  stage.lamp.at.set(0.04, 1.62, -1.0);
  stage.lamp.to.set(-0.06, -0.92, -0.32).normalize();
}

async function boot(canvas: HTMLCanvasElement, cursor: SVGElement, loop: Loop, query: URLSearchParams): Promise<void> {
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  addEventListener('resize', fit);
  fit();
  const base = import.meta.env.DEV ? '/' : new URL('..', import.meta.url).href;
  const models = new Models(stage.materials, stage.book);
  const loaded = Promise.all(['hands', 'hand_first', 'tools'].map((name) => loadModel(`${base}assets/packs/${name}.wasm`))) as Promise<unknown> as Promise<[Model, Model, Model]>;
  const [car, [own, things, tools], small] = await Promise.all([loadCar(models, 'keklik'), loaded, models.load('shop_small'), stage.load()]);
  light(stage);

  const spec = cars.cars.keklik!;
  const view = new CarView(stage, spec, car);
  view.open('bonnet', 1, true);
  const game = createGame(cars, Number(query.get('seed') ?? 5));
  game.dispatch({ type: 'car.arrive', car: { id: CAR, model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
  const cause = query.get('cause');
  if (cause !== null) game.dispatch({ type: 'car.break', car: CAR, cause });
  game.dispatch({ type: 'car.world', car: CAR, ambient: 18 });
  game.dispatch({ type: 'car.wake', car: CAR, awake: true });
  if (query.has('run')) game.dispatch({ type: 'car.wish', car: CAR, by: 'you', wish: 'idle', aim: 850 });
  game.drain();

  const said: GameEvent[] = [];
  const hear = (event: GameEvent) => {
    if (testing) said.push(event);
    if ('car' in event) view.react(event);
  };
  const rules = new CarRules(game, CAR, hear);
  let run: CarRun = runFor(rules.car, cars);
  view.sync(rules.car);
  view.update(rules.car, signals(run), 0);

  const graph = new AudioGraph();
  const sounds: { t: number; event: string; args: readonly unknown[] }[] = [];
  let time = 0;
  const foley = new Foley(graph, testing ? { heard: (event, args) => { if (sounds.push({ t: time, event, args }) > KEEP) sounds.shift(); } } : {});
  for (const event of ['pointerdown', 'keydown'] as const) addEventListener(event, () => void graph.unlock());

  const input = new Input({ canvas, window, document }, new Bindings());
  const caster = new Raycaster();
  const given = Object.fromEntries([...query].map(([name, value]) => [name, value === 'true' ? true : value === 'false' ? false : Number(value)]));
  const player: Player = new Player({
    input, settings: readSettings(given), camera: stage.camera,
    world: {
      floor: { solids: [{ kind: 'box', at: [0, 0.2], size: [1.6, 4.1], from: 0.25, to: 1 }], ground: [] },
      docks: [], start: { x: 0.1, z: -2.75, yaw: Math.PI, pitch: -0.5 },
    },
    aim: (ray) => {
      caster.ray.copy(ray);
      const [first] = caster.intersectObject(view.root, true);
      return first === undefined ? null : { point: first.point, lean: true };
    },
  });
  const verbs = new Verbs({ stage, view, models: car, packs: { hands: own, things, tools }, player, foley, rules });
  const parts = equip(verbs);
  player.docks = verbs.docks;
  const { work } = verbs;
  const done = Number(query.get('done') ?? 0);
  if (done > 0) for (const { spot: { kind } } of verbs.bench.bolts) work.kinds.set(kind!, done);
  work.done = parts.known = done;
  player.goTo(query.get('at') ?? 'bay_front');

  // What is too big for the cloth goes on the trolley, and that stands beside whoever works.
  const trolley = new Object3D();
  trolley.matrixAutoUpdate = false;
  const stands = small.make().find('trolley');
  stands.position.set(0, 0, 0);
  trolley.add(stands);
  stage.scene.add(trolley);
  const roll = () => trolley.matrix.copy(verbs.surface('floor')).multiply(new Matrix4().makeTranslation(0, 0, BESIDE));

  let free = false;
  let late = 0;
  loop.on('input', (dt) => {
    time += dt;
    player.frame(dt);
    verbs.frame(dt);
  });
  loop.on('sim', (dt) => {
    verbs.step(dt);
    for (late += dt; late >= STEP; late -= STEP) rules.game.tick(STEP);
    for (const event of rules.game.drain()) hear(event);
  });
  const ahead = new Vector3();
  loop.on('view', (dt) => {
    view.update(rules.car, signals(run), dt);
    verbs.show();
    roll();
    const { pointer, rig, gestures } = player;
    graph.listen(rig.eye.toArray(), stage.camera.getWorldDirection(ahead).toArray());
    cursor.style.transform = `translate(${pointer.at.x}px, ${pointer.at.y}px)`;
    cursor.style.opacity = free ? '0' : gestures.busy ? '0.25' : '0.9';
  });
  loop.on('render', (dt) => stage.draw(dt));

  let saved = '';
  /** What a press would take now, which is what one sees by the hand that waits there. */
  const offers = () => {
    const ray = player.pointer.ray();
    const { slot, lies, gap } = verbs.under(ray);
    return { bolt: verbs.ways.under(ray)?.spot.id ?? null, slot, lies, gap };
  };
  const look = cameraMarks(stage.camera, Object.fromEntries(verbs.docks.map(({ id, at, to, fov }) => [id, { p: at, t: to, fov: fov ?? 46 }])));
  provide({
    state: () => ({
      time, task: work.task, size: work.size, busy: work.busy, tool: verbs.tool, offers: offers(), gives: rules.give(),
      bolts: Object.fromEntries(work.bolts.map((bolt) => [bolt.spot.id, { where: bolt.where, turn: bolt.thread.turn, load: bolt.thread.load, stripped: bolt.thread.stripped, rules: rules.bolt(bolt.spot.id).turn }])),
      parts: Object.fromEntries(Object.entries(rules.car.parts).map(([slot, { fitted, adjust }]) => [slot, { fitted, adjust }])),
      ...work.measure(), notes: work.notes.slice(-LATELY), sounds: sounds.slice(-LATELY), said: said.slice(-LATELY),
    }),
    look: counters(stage.renderer, loop),
    quality: (name) => {
      if (!(QUALITIES as readonly string[]).includes(name)) throw new Error(`There is no quality "${name}", only ${QUALITIES.join(', ')}`);
      whenReady(stage.setQuality(name as QualityName).then(() => stage.settle()), `quality ${name}`);
    },
    cam: (where) => {
      free = true;
      look(where);
      stage.blink();
    },
    hit: forScripts(input, player.pointer, (name) => {
      const point = verbs.point(name);
      return point === null ? null : onScreen(point, stage.camera, canvas);
    }),
    send: (command) => {
      const { save, back, go, act, stops, bring } = command as { save?: true; back?: true; go?: string; act?: object[]; stops?: string; bring?: string };
      // What is in its way, and which of its bolts have what they go into.
      if (stops !== undefined) return [rules.stops(stops), rules.boltsOf(stops).filter((id) => spec.bolts[id]!.slot === stops || spec.bolts[id]!.holds.every((slot) => rules.part(slot).fitted))];
      if (bring !== undefined) parts.bring(bring, 'original');
      if (go !== undefined) player.goTo(go);
      for (const one of act ?? []) rules.act(one as Parameters<CarRules['act']>[0]);
      if (act !== undefined) verbs.recall();
      if (save === true) saved = rules.game.save();
      if (back === true) {
        rules.game = loadGame(cars, saved);
        run = runFor(rules.car, cars);
        view.sync(rules.car);
        verbs.recall();
      }
      return [];
    },
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
const cursor = document.querySelector<SVGElement>('#cursor');
if (canvas === null || cursor === null) throw new Error('verbs.html has lost its canvas or its cursor');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, cursor, loop, new URLSearchParams(location.search)), 'the hands on the car');
loop.start();
