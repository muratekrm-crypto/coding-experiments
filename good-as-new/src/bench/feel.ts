/**
 * What the hands find out: touching, listening through a rod, water, soap, tuning by ear, on one car in an
 * empty room, with its engine to be heard.
 *
 * `?at=bay_left` leans in from the side, `?cause=belt_slack` breaks something first, `?run` starts the
 * engine, `?warm=600` lets it run for so many seconds before anybody looks, `?rev=1900` keeps a foot down, `?off=belt`
 * takes a part off, `?loose=dist_clamp` slackens a bolt. `__gan.send({ car: 'cause=…' })` drives another one in.
 */
import { Raycaster, Vector3 } from 'three';
import { Loop } from '../app/loop.ts';
import { Foley } from '../audio/foley.ts';
import { AudioGraph } from '../audio/graph.ts';
import { Machine } from '../audio/machine.ts';
import { cars } from '../content/cars/index.ts';
import { loadModel } from '../hands/model.ts';
import { equip } from '../hands/verbs/all.ts';
import { CarRules } from '../hands/verbs/rules.ts';
import { Senses } from '../hands/verbs/senses.ts';
import { Verbs } from '../hands/verbs/verbs.ts';
import { Bindings } from '../input/bindings.ts';
import { Input } from '../input/input.ts';
import { forScripts } from '../input/scripted.ts';
import { readSettings } from '../input/settings.ts';
import { createGame, loadGame, runFor, signals, STEP } from '../sim/index.ts';
import type { CarRun, Game, GameEvent, SlotId } from '../sim/index.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import { cameraMarks, counters, onScreen } from '../test/three.ts';
import { Player } from '../world/camera/player.ts';
import { CarView, loadCar } from '../world/car/view.ts';
import { sparing } from '../world/fx/sparse.ts';
import { DAYLIGHT } from '../world/render/daylight.ts';
import { Models } from '../world/render/model.ts';
import { Place, evenVolume } from '../world/render/place.ts';
import { Stage } from '../world/render/stage.ts';

const CAR = 'car';
/** Seconds of sound that are kept to be held against the picture. */
const KEEP = 4000;

function light(stage: Stage): void {
  stage.room = new Place('shop', { low: [-3, -0.2, -4], high: [3, 3.4, 4], mirrorAt: [0, 1.25, -1.7] }, evenVolume({
    door: { level: 0.55, from: [0.1, 0.55, -0.8] }, bounce: { level: 0.3, from: [0.2, -0.3, -0.6] },
    tubes: { level: 0.4, from: [0, 0.9, -0.2] }, fire: { level: 0.05, from: [0, 0.2, 0.3] },
  }));
  stage.light = {
    ...DAYLIGHT.noon, exposure: { inside: 0.9, outside: 0.9 },
    inside: {
      door: { colour: '#a9bfd8', strength: 1 }, bounce: { colour: '#ffe0b4', strength: 0.4 },
      tubes: { colour: '#fff0d2', strength: 0.42 }, fire: { colour: '#ff8240', strength: 0.7 },
    },
  };
  // An inspection lamp hooked under the bonnet, in its middle: people lean in from three sides.
  Object.assign(stage.lamp, { on: true, colour: '#ffdca8', strength: 1.1, angle: 0.8, reach: 4 });
  stage.lamp.at.set(0.04, 1.62, -1.0);
  stage.lamp.to.set(-0.06, -0.92, -0.32).normalize();
}

/** As if somebody had done it before: every bolt that holds it, then the part. */
function takeOff(game: Game, slot: SlotId): void {
  const { bolts } = cars.cars.keklik!;
  for (const [bolt, { holds }] of Object.entries(bolts)) if (holds.includes(slot)) game.dispatch({ type: 'bolt.turn', car: CAR, by: 'you', bolt, to: 0 });
  // What an arm pulls tight has to give first.
  if (slot === 'belt') {
    for (const bolt of cars.cars.keklik!.slots['alternator']!.frees ?? []) game.dispatch({ type: 'bolt.turn', car: CAR, by: 'you', bolt, to: 0.3 });
    game.dispatch({ type: 'part.adjust', car: CAR, by: 'you', slot: 'alternator', to: 0 });
  }
  game.dispatch({ type: 'part.off', car: CAR, by: 'you', slot });
}

/** A car as somebody finds it who comes in now. */
function comes(query: URLSearchParams): Game {
  const game = createGame(cars, Number(query.get('seed') ?? 5));
  const act = (one: object) => game.dispatch({ car: CAR, by: 'you', ...one } as Parameters<Game['dispatch']>[0]);
  game.dispatch({ type: 'car.arrive', car: { id: CAR, model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
  const cause = query.get('cause');
  if (cause !== null) game.dispatch({ type: 'car.break', car: CAR, cause });
  game.dispatch({ type: 'car.world', car: CAR, ambient: 18 });
  game.dispatch({ type: 'car.wake', car: CAR, awake: true });
  const all = (name: string) => (query.get(name) ?? '').split(',').filter((one) => one !== '');
  for (const slot of all('off')) takeOff(game, slot);
  for (const bolt of all('loose')) act({ type: 'bolt.turn', bolt, to: 0.2 });
  const warm = Number(query.get('warm') ?? 0);
  if (query.has('run') || warm > 0) act({ type: 'car.wish', wish: 'idle', aim: 850 });
  for (let t = 0; t < warm; t += STEP) game.tick(STEP);
  if (query.has('rev')) act({ type: 'car.wish', wish: 'rev', aim: Number(query.get('rev')) });
  else if (warm > 0 && !query.has('run')) act({ type: 'car.wish', wish: 'stop' });
  game.drain();
  return game;
}

async function boot(canvas: HTMLCanvasElement, cursor: SVGElement, loop: Loop, query: URLSearchParams): Promise<void> {
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  addEventListener('resize', fit);
  fit();
  const base = import.meta.env.DEV ? '/' : new URL('..', import.meta.url).href;
  const models = new Models(stage.materials, stage.book);
  const [car, own, things, tools, shelf] = await Promise.all([loadCar(models, 'keklik'), loadModel(`${base}assets/packs/hands.wasm`), loadModel(`${base}assets/packs/hand_first.wasm`), loadModel(`${base}assets/packs/tools.wasm`), models.load('tools'), sparing]);
  await stage.load();
  light(stage);

  const spec = cars.cars.keklik!;
  const view = new CarView(stage, spec, car);
  view.open('bonnet', 1, true);
  const game = comes(query);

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
  const machine = new Machine(graph, run, { character: 'saloon' });
  machine.stand([0, 0, 0]);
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
  equip(verbs);
  const senses = new Senses({ verbs, stage, tools, shelf, graph });
  player.docks = verbs.docks;
  const { work } = verbs;
  const done = Number(query.get('done') ?? 0);
  if (done > 0) for (const { spot: { kind } } of verbs.bench.bolts) work.kinds.set(kind!, done);
  work.done = done;
  player.goTo(query.get('at') ?? 'bay_front');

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
    const now = signals(run);
    view.update(rules.car, now, dt);
    verbs.show();
    machine.hear(now, player.rig.eye.toArray());
    senses.hear(now);
    const { pointer, rig, gestures } = player;
    graph.listen(rig.eye.toArray(), stage.camera.getWorldDirection(ahead).toArray());
    cursor.style.transform = `translate(${pointer.at.x}px, ${pointer.at.y}px)`;
    cursor.style.opacity = free ? '0' : gestures.busy ? '0.25' : '0.9';
  });
  loop.on('render', (dt) => stage.draw(dt));

  let saved = '';
  const look = cameraMarks(stage.camera, Object.fromEntries(verbs.docks.map(({ id, at, to, fov }) => [id, { p: at, t: to, fov: fov ?? 46 }])));
  provide({
    state: () => ({
      time, task: work.task, size: work.size, busy: work.busy, tool: verbs.tool,
      bolts: Object.fromEntries(work.bolts.map((bolt) => [bolt.spot.id, { where: bolt.where, turn: bolt.thread.turn, load: bolt.thread.load, stripped: bolt.thread.stripped, rules: rules.bolt(bolt.spot.id).turn }])),
      rpm: rules.car.live.rpm, finger: rules.car.live.finger,
      parts: Object.fromEntries(Object.entries(rules.car.parts).map(([slot, { fitted, adjust }]) => [slot, { fitted, adjust }])),
      ...work.measure(), notes: work.notes, sounds, said,
    }),
    look: counters(stage.renderer, loop),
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
      const { save, back, go, act, car: next } = command as { save?: true; back?: true; go?: string; act?: object[]; car?: string };
      if (go !== undefined) player.goTo(go);
      for (const one of act ?? []) rules.act(one as Parameters<CarRules['act']>[0]);
      if (act !== undefined) verbs.recall();
      if (save === true) saved = rules.game.save();
      if (back === true || next !== undefined) {
        rules.game = next === undefined ? loadGame(cars, saved) : comes(new URLSearchParams(next));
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
if (canvas === null || cursor === null) throw new Error('feel.html has lost its canvas or its cursor');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, cursor, loop, new URLSearchParams(location.search)), 'the hands that feel');
loop.start();
