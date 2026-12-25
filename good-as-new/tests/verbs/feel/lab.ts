/**
 * The same hands as in `../lab.ts`, with everything they find out with, on a car whose time goes on. What it
 * can't tell is how it looks.
 */
import '../../../src/world/render/still.ts';
import { readFileSync } from 'node:fs';
import { Matrix4, Vector3 } from 'three';
import { Foley } from '../../../src/audio/foley.ts';
import { AudioGraph } from '../../../src/audio/graph.ts';
import { BUSES } from '../../../src/audio/worklet/levels.ts';
import type { BusId } from '../../../src/audio/worklet/levels.ts';
import { Machine } from '../../../src/audio/machine.ts';
import { QUANTUM, Stage as Hall } from '../../../tools/audio/stage.ts';
import { cars } from '../../../src/content/cars/index.ts';
import { STEP, createGame, loadGame, runFor, signals } from '../../../src/sim/index.ts';
import type { CarRun, Command, Game, GameEvent, SlotId } from '../../../src/sim/index.ts';
import { Model } from '../../../src/hands/model.ts';
import { CarRules } from '../../../src/hands/verbs/rules.ts';
import { STANDS, dockOf } from '../../../src/hands/verbs/places.ts';
import { Verbs } from '../../../src/hands/verbs/verbs.ts';
import { equip } from '../../../src/hands/verbs/all.ts';
import { Senses } from '../../../src/hands/verbs/senses.ts';
import { DEFAULT_SETTINGS } from '../../../src/input/settings.ts';
import { Player } from '../../../src/world/camera/player.ts';
import { CarView } from '../../../src/world/car/view.ts';
import { parsePack } from '../../../src/world/render/pack.ts';
import { makeInput } from '../../input/host.ts';
import { spec, table } from '../../car-view/lab.ts';

const read = async (name: string) => parsePack(new Uint8Array(readFileSync(new URL(`../../../public/assets/packs/${name}.wasm`, import.meta.url))));
const packs = { body: await read('keklik_body'), bay: await read('keklik_bay'), hands: await read('hands'), things: await read('hand_first'), tools: await read('tools') };

export const FRAME = 1 / 60;
const CAR = 'car';

export interface Sound {
  readonly t: number;
  readonly event: string;
  readonly args: readonly unknown[];
}

export interface Arrives {
  /** Seconds its engine has been running. Left out, it stands cold. */
  readonly runs?: number;
  readonly seed?: number;
  /** Anything else that has been done to it. */
  readonly acts?: readonly object[];
}

/** A car that stands there with its bonnet open. `cause`: what is wrong with it. */
export function arrived(cause: string | null = null, { runs = 0, seed = 5, acts = [] }: Arrives = {}): Game {
  const game = createGame(cars, seed);
  game.dispatch({ type: 'car.arrive', car: { id: CAR, model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
  if (cause !== null) game.dispatch({ type: 'car.break', car: CAR, cause });
  game.dispatch({ type: 'car.world', car: CAR, ambient: 18 });
  game.dispatch({ type: 'car.wake', car: CAR, awake: true });
  for (const act of acts) game.dispatch({ ...act, car: CAR, by: 'you' } as Command);
  if (runs > 0) game.dispatch({ type: 'car.wish', car: CAR, by: 'you', wish: 'idle', aim: 850 });
  for (let t = 0; t < runs; t += STEP) game.tick(STEP);
  game.drain();
  return game;
}

export interface LabOptions {
  readonly game?: Game;
  /** The dock somebody leans in at. */
  readonly at?: string;
  /** Bolts of every kind these hands have done. */
  readonly done?: number;
  /** Without any moves of the head, which is what most tests want. */
  readonly cuts?: boolean;
  /** With everything one would hear, engine and hands, as `heard`. */
  readonly loud?: boolean;
}

const RATE = 48_000;

export async function lab({ game = arrived(), at = 'bay_front', done = 0, cuts = true, loud = false }: LabOptions = {}) {
  const { stage, scene, of } = table();
  const models = { body: of(packs.body), bay: of(packs.bay) };
  let view = new CarView(stage, spec, models);
  view.open('bonnet', 1, true);
  const events: GameEvent[] = [];
  const rules: CarRules = new CarRules(game, CAR, (event) => {
    events.push(event);
    if ('car' in event) view.react(event);
  });
  let run: CarRun = runFor(rules.car, cars);
  view.sync(rules.car);
  view.update(rules.car, signals(run), 0);

  const docks = STANDS.map((stand) => dockOf(stand, new Matrix4()));
  const { browser, input } = makeInput();
  // The picture is seen through the very camera that the head tilts.
  const { camera } = stage;
  const player = new Player({ input, settings: { ...DEFAULT_SETTINGS, cuts }, camera, aim: () => null, world: { floor: { solids: [], ground: [] }, docks, start: { x: 0, z: -2.6, yaw: Math.PI } } });
  camera.aspect = player.pointer.size.x / player.pointer.size.y;
  camera.updateProjectionMatrix();
  const sounds: Sound[] = [];
  let time = 0;
  const hall = loud ? new Hall(RATE) : null;
  // What a rod at the ear does to the rest of the world is not in the stage. How loud each bus is, is.
  if (hall !== null) Object.assign(hall, { cover: (left: Partial<Record<BusId, number>> | null) => { for (const bus of BUSES) hall.level(bus, left?.[bus] ?? 1); } });
  const graph = hall?.graph ?? new AudioGraph();
  const machine = new Machine(graph, run, { character: 'saloon' });
  const heard: { left: Float32Array; right: Float32Array }[] = [];
  let played = 0;
  const foley = new Foley(graph, { heard: (event, args) => sounds.push({ t: time, event, args }), clock: () => time * 1000 });
  const verbs = new Verbs({ stage, view, models, packs: { hands: new Model(packs.hands), things: new Model(packs.things), tools: new Model(packs.tools) }, player, foley, rules });
  const parts = equip(verbs);
  const senses = new Senses({ verbs, stage, tools: new Model(packs.tools), shelf: of(packs.tools), graph });
  for (const { spot: { kind } } of verbs.bench.bolts) if (kind !== undefined && done > 0) verbs.work.kinds.set(kind, done);
  verbs.work.done = done;

  const each: (() => void)[] = [];
  let late = 0;
  const frame = () => {
    time += FRAME;
    player.frame(FRAME);
    verbs.frame(FRAME);
    verbs.step(FRAME);
    for (late += FRAME; late >= STEP; late -= STEP) rules.game.tick(STEP);
    for (const event of rules.game.drain()) events.push(event);
    view.update(rules.car, signals(run), FRAME);
    verbs.show();
    scene.updateMatrixWorld(false);
    if (hall !== null) {
      const now = signals(run);
      machine.hear(now, player.rig.eye.toArray());
      senses.hear(now);
      hall.listen(player.rig.eye.toArray(), camera.getWorldDirection(new Vector3()).toArray());
      const n = Math.floor((time * RATE - played) / QUANTUM) * QUANTUM;
      const [left, right] = [new Float32Array(n), new Float32Array(n)];
      for (let from = 0; from < n; from += QUANTUM) hall.play(left.subarray(from, from + QUANTUM), right.subarray(from, from + QUANTUM));
      played += n;
      heard.push({ left, right });
    }
    for (const act of each) act();
  };
  const step = (seconds: number) => { for (let i = 0; i < Math.round(seconds / FRAME); i++) frame(); };
  player.goTo(at);
  step(cuts ? 0.6 : 2.5);

  /** In a hand's way: slow, fast, slow. */
  const moveTo = (x: number, y: number, seconds: number) => {
    const [fromX, fromY] = [browser.x, browser.y];
    const n = Math.max(1, Math.round(seconds / FRAME));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const s = t * t * t * (10 - 15 * t + 6 * t * t);
      browser.moveTo(fromX + (x - fromX) * s, fromY + (y - fromY) * s);
      frame();
    }
  };
  const seen = (point: Vector3) => player.pointer.screen(point)!;
  const at_ = (name: string): Vector3 => {
    const point = verbs.point(name);
    if (point === null) throw new Error(`Nobody can point at '${name}' from here`);
    return point;
  };
  const go = (name: string, seconds = 0.35) => {
    const { x, y } = seen(at_(name));
    moveTo(x, y, seconds);
    // The head may still have been on its way back from something.
    const now = seen(at_(name));
    if (Math.hypot(now.x - browser.x, now.y - browser.y) > 1) moveTo(now.x, now.y, 0.05);
  };
  /** Straightens up, and leans in there. */
  const leansIn = (dock: string) => {
    player.leave();
    moveTo(480, 270, 0.1);
    step(0.7);
    player.goTo(dock);
    step(cuts ? 0.6 : 2.5);
  };
  const until = (is: () => boolean, most = 3) => {
    const from = time;
    while (!is() && time - from < most) frame();
    return is();
  };
  return {
    rules, models, stage, scene, graph, verbs, player,
    get game() { return rules.game; },
    get view() { return view; },
    browser, camera, sounds, events, each, frame, step, moveTo, seen, go, until,
    work: verbs.work, bench: verbs.bench, senses, parts,
    bolt: (id: string) => verbs.work.bolts.find(({ spot }) => spot.id === id)!,
    fitted: (slot: SlotId) => rules.part(slot).fitted,
    turn: (id: string) => rules.bolt(id).turn,
    get time() { return time; },
    /** What has been heard since the last time somebody asked: left, right. */
    take(): readonly [Float32Array, Float32Array] {
      const n = heard.reduce((sum, { left }) => sum + left.length, 0);
      const out = [new Float32Array(n), new Float32Array(n)] as const;
      let at = 0;
      for (const { left, right } of heard.splice(0)) {
        out[0].set(left, at);
        out[1].set(right, at);
        at += left.length;
      }
      return out;
    },
    /** Another body in the same shop, further back and turned. */
    beside(): CarView {
      const other = new CarView(stage, spec, models);
      other.open('bonnet', 1, true);
      other.root.position.set(3.4, 0, 1.2);
      other.root.rotation.y = 0.6;
      other.root.updateMatrixWorld(true);
      return other;
    },
    /** Another car of the same books is in the bay, or none. Somebody goes to it, and leans in there. */
    change(next: CarView | null, id = CAR, dock = at): void {
      if (next === null) verbs.on(null);
      else {
        view = next;
        view.sync(rules.game.state.cars[id]!);
        verbs.on(view, id);
        run = runFor(rules.car, cars);
      }
      player.docks = verbs.docks;
      if (next !== null) leansIn(dock);
    },
    leansIn,
    /** One picture of a bay without a car. */
    empty(): void {
      time += FRAME;
      player.frame(FRAME);
      verbs.frame(FRAME);
      verbs.step(FRAME);
      verbs.show();
      scene.updateMatrixWorld(false);
    },
    /** The next car in books of its own, in the body that is there. */
    swap(next: Game): void {
      rules.game = next;
      run = runFor(rules.car, cars);
      view.sync(rules.car);
      verbs.recall();
      // They stand up straight before the next one, so that two cars are seen from the same place.
      moveTo(480, 270, 0.1);
      const was = new Vector3();
      for (let i = 0; i < 300 && (i < 20 || was.distanceTo(camera.position) > 1e-6); i++) {
        was.copy(camera.position);
        frame();
      }
    },
    /** Saves, and goes on in what was saved. */
    reload(): void {
      const json = rules.game.save();
      rules.game = loadGame(cars, json);
      run = runFor(rules.car, cars);
      view.sync(rules.car);
      verbs.recall();
    },
  };
}
export type Lab = Awaited<ReturnType<typeof lab>>;
