/**
 * Patching by hand: one car in an empty room, and on the cloth whatever somebody has fetched to put on, in or
 * round something.
 *
 * `?at=bay_left` leans in from the side, `?cause=hose_split` breaks something first, `?run`, `?warm=600` and
 * `?rev=1900` are the engine as on the page beside this one, `?off=belt` takes a part off. `?with=tape,tube` puts things
 * on the cloth. `?patch=hose_top:tape:0.9,fuel_hose:gum:0.3:tube` is what somebody has done before, a part, a thing, how
 * well, and where or what is tied over it; `&life=0.3&by=heat` how old that is by now, and what did it.
 */
import { Raycaster, Vector3 } from 'three';
import { Loop } from '../app/loop.ts';
import { Foley } from '../audio/foley.ts';
import { AudioGraph } from '../audio/graph.ts';
import { Machine } from '../audio/machine.ts';
import { cars } from '../content/cars/index.ts';
import { loadModel } from '../hands/model.ts';
import { equip } from '../hands/verbs/all.ts';
import { Patching } from '../hands/patch/patching.ts';
import { CarRules } from '../hands/verbs/rules.ts';
import { Senses } from '../hands/verbs/senses.ts';
import { Verbs } from '../hands/verbs/verbs.ts';
import { Bindings } from '../input/bindings.ts';
import { Input } from '../input/input.ts';
import { forScripts } from '../input/scripted.ts';
import { readSettings } from '../input/settings.ts';
import { createGame, loadGame, runFor, signals, STEP } from '../sim/index.ts';
import type { CarRun, Game, GameEvent, Limit, PlaceKind, SlotId } from '../sim/index.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { cameraMarks, counters, onScreen } from '../test/three.ts';
import { Player } from '../world/camera/player.ts';
import { Patches } from '../world/car/patches.ts';
import type { KeptPatches } from '../world/car/patches.ts';
import { handworkFrom } from '../world/car/patches/handwork.ts';
import { CarView, loadCar } from '../world/car/view.ts';
import { sparing } from '../world/fx/sparse.ts';
import { DAYLIGHT } from '../world/render/daylight.ts';
import { Models } from '../world/render/model.ts';
import { Place, evenVolume } from '../world/render/place.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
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

const PLACES: readonly string[] = ['tube', 'hole', 'link', 'joint', 'gap', 'contact'] satisfies PlaceKind[];

/** Weeks later. */
function ages(game: Game, slot: SlotId, life: number, by: Limit): void {
  const patch = game.state.cars[CAR]?.parts[slot]?.patch;
  if (patch === null || patch === undefined) return;
  patch.life = life;
  for (const one of Object.keys(patch.spent) as Limit[]) patch.spent[one] = (1 - life) * (one === by ? 0.85 : 0.03);
  patch.hours = 3 + 200 * (1 - life);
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
  for (const one of all('patch')) {
    const [slot, material, care, ...more] = one.split(':');
    const place = more.find((what) => PLACES.includes(what)) as PlaceKind | undefined;
    const tie = more.find((what) => !PLACES.includes(what));
    act({ type: 'patch.put', slot, material, care: Number(care ?? 0.8), ...(place !== undefined && { place }), ...(tie !== undefined && { tie }) });
    ages(game, slot!, Number(query.get('life') ?? 1), (query.get('by') ?? 'heat') as Limit);
  }
  if (query.has('run') || warm > 0) act({ type: 'car.wish', wish: 'idle', aim: 850 });
  for (let t = 0; t < warm; t += STEP) game.tick(STEP);
  if (query.has('rev')) act({ type: 'car.wish', wish: 'rev', aim: Number(query.get('rev')) });
  else if (warm > 0 && !query.has('run')) act({ type: 'car.wish', wish: 'stop' });
  game.drain();
  return game;
}

/** Where on every part something comes out, or would be put on: for whoever aims a camera at it. */
function where(parts: Readonly<Record<SlotId, unknown>>, view: CarView): Record<SlotId, { at: number[]; way: number[] }> {
  const [at, way] = [new Vector3(), new Vector3(0, 1, 0)];
  return Object.fromEntries(Object.keys(parts).flatMap((slot) => {
    const node = view.part(slot);
    const mark = node?.children.find(({ name }) => name === `patch:${slot}`);
    if (node === null || mark === undefined) return [];
    if (!view.leaksAt(slot, at, way)) {
      mark.getWorldPosition(at);
      way.set(0, 1, 0);
    }
    return [[slot, { at: at.toArray(), way: way.toArray() }]];
  }));
}

async function boot(canvas: HTMLCanvasElement, cursor: SVGElement, loop: Loop, query: URLSearchParams): Promise<void> {
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  addEventListener('resize', fit);
  fit();
  const base = import.meta.env.DEV ? '/' : new URL('..', import.meta.url).href;
  const models = new Models(stage.materials, stage.book);
  const [car, own, things, tools, pack, shelf] = await Promise.all([loadCar(models, 'keklik'), loadModel(`${base}assets/packs/hands.wasm`), loadModel(`${base}assets/packs/hand_first.wasm`), loadModel(`${base}assets/packs/tools.wasm`), loadModel(`${base}assets/packs/materials.wasm`), models.load('tools'), sparing]);
  await stage.load();
  light(stage);

  const spec = cars.cars.keklik!;
  const view = new CarView(stage, spec, car);
  view.open('bonnet', 1, true);
  const game = comes(query);

  const patches = new Patches(stage, view, spec, CAR);
  const said: GameEvent[] = [];
  let patching: Patching | null = null;
  const hear = (event: GameEvent) => {
    if (testing) said.push(event);
    if (!('car' in event)) return;
    view.react(event);
    patches.react(event);
    patching?.hear(event);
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
  const parts = equip(verbs);
  const senses = new Senses({ verbs, stage, tools, shelf, graph });
  patching = new Patching({ verbs, stage, pack, parts, patches: () => patches, head: senses.head });
  const fetches = (all: string | null) => { for (const stuff of (all ?? '').split(',')) patching?.lay(stuff); };
  verbs.recall();
  fetches(query.get('with'));
  player.docks = verbs.docks;
  const { work } = verbs;
  const done = Number(query.get('done') ?? 0);
  if (done > 0) for (const { spot: { kind } } of verbs.bench.bolts) work.kinds.set(kind!, done);
  work.done = done;
  player.goTo(query.get('at') ?? 'bay_front');

  /** Where somebody looks from who isn't there. */
  let free: string | FreeCam | null = null;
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
    patches.show(rules.car, now, dt);
    verbs.show();
    machine.hear(now, player.rig.eye.toArray());
    senses.hear(now);
    const { pointer, rig, gestures } = player;
    graph.listen(rig.eye.toArray(), stage.camera.getWorldDirection(ahead).toArray());
    cursor.style.transform = `translate(${pointer.at.x}px, ${pointer.at.y}px)`;
    cursor.style.opacity = free !== null ? '0' : gestures.busy ? '0.25' : '0.9';
    if (free !== null) look(free);
  });
  loop.on('render', (dt) => stage.draw(dt));

  let saved = '';
  const quality = (name: string): Promise<void> => {
    if (!(QUALITIES as readonly string[]).includes(name)) throw new Error(`There is no quality "${name}", only ${QUALITIES.join(', ')}`);
    const changing = stage.setQuality(name as QualityName);
    whenReady(changing, `quality ${name}`);
    return changing;
  };
  const look = cameraMarks(stage.camera, Object.fromEntries(verbs.docks.map(({ id, at, to, fov }) => [id, { p: at, t: to, fov: fov ?? 46 }])));
  provide({
    state: () => ({
      time, task: work.task, size: work.size, busy: work.busy, tool: verbs.tool,
      bolts: Object.fromEntries(work.bolts.map((bolt) => [bolt.spot.id, { where: bolt.where, turn: bolt.thread.turn, load: bolt.thread.load, stripped: bolt.thread.stripped, rules: rules.bolt(bolt.spot.id).turn }])),
      rpm: rules.car.live.rpm, finger: rules.car.live.finger,
      parts: Object.fromEntries(Object.entries(rules.car.parts).map(([slot, { fitted, adjust }]) => [slot, { fitted, adjust }])),
      patching: patching?.now ?? null, begun: Object.fromEntries(patches.begun), fetched: patching?.fetched ?? [], falls: patching?.falls.count ?? 0,
      works: Object.fromEntries(Object.keys(rules.car.parts).flatMap((slot) => (patches.workOn(slot) === null ? [] : [[slot, patches.workOn(slot)]]))),
      ...work.measure(), notes: work.notes, sounds, said, places: where(rules.car.parts, view),
      patches: Object.fromEntries(Object.entries(rules.car.parts).flatMap(([slot, { patch }]) => (patch === null ? [] : [[slot, patch]]))),
    }),
    look: counters(stage.renderer, loop),
    quality,
    cam: (where) => {
      look(free = where);
      stage.blink();
    },
    hit: forScripts(input, player.pointer, (name) => {
      const point = verbs.point(name);
      return point === null ? null : onScreen(point, stage.camera, canvas);
    }),
    send: (command) => {
      const { save, back, go, act, car: next, age, work, lay, fails } = command as { fails?: [SlotId, Limit]; lay?: string; save?: true; back?: true; go?: string; act?: object[]; car?: string; age?: [SlotId, number, Limit]; work?: [SlotId, unknown] };
      if (go !== undefined || lay !== undefined || next !== undefined) free = null;
      if (go !== undefined) player.goTo(go);
      if (lay !== undefined && next === undefined) fetches(lay);
      for (const one of act ?? []) rules.act(one as Parameters<CarRules['act']>[0]);
      if (act !== undefined) verbs.recall();
      if (age !== undefined) ages(rules.game, ...age);
      // The rules say so by themselves if one waits for it. Nobody who takes pictures does.
      if (fails !== undefined) hear({ type: 'patch.failed', car: CAR, slot: fails[0], why: fails[1], material: rules.part(fails[0]).patch!.material } as GameEvent);
      if (work !== undefined) patches.done(work[0], handworkFrom(work[1])!);
      if (save === true) saved = JSON.stringify([rules.game.save(), patches.keep()]);
      if (back === true || next !== undefined) {
        const [game_, hands] = next === undefined ? JSON.parse(saved) as [string, KeptPatches] : [null, undefined];
        rules.game = game_ === null ? comes(new URLSearchParams(next)) : loadGame(cars, game_);
        patches.stand(hands);
        run = runFor(rules.car, cars);
        view.sync(rules.car);
        verbs.recall();
        patching?.clear();
        if (lay !== undefined) fetches(lay);
      }
      return [];
    },
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
const cursor = document.querySelector<SVGElement>('#cursor');
if (canvas === null || cursor === null) throw new Error('patch.html has lost its canvas or its cursor');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, cursor, loop, new URLSearchParams(location.search)), 'the hands that patch');
loop.start();
