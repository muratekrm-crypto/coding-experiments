/**
 * The hands on the real car without a browser: real packs, real rules, the car as it is drawn but for the
 * last step to the screen, and a made-up mouse. What it can't tell is how it looks.
 */
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { Foley } from '../../src/audio/foley.ts';
import { AudioGraph } from '../../src/audio/graph.ts';
import { cars } from '../../src/content/cars/index.ts';
import { createGame, loadGame, runFor, signals } from '../../src/sim/index.ts';
import type { CarRun, Game, GameEvent, SlotId } from '../../src/sim/index.ts';
import { Model } from '../../src/hands/model.ts';
import { CarRules } from '../../src/hands/verbs/rules.ts';
import { STANDS, dockOf } from '../../src/hands/verbs/places.ts';
import { Verbs } from '../../src/hands/verbs/verbs.ts';
import { equip } from '../../src/hands/verbs/all.ts';
import { CarView } from '../../src/world/car/view.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { makePlayer } from '../input/host.ts';
import { spec, table } from '../car-view/lab.ts';
import { Matrix4 } from 'three';

const read = async (name: string) => parsePack(new Uint8Array(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url))));
const packs = { body: await read('keklik_body'), bay: await read('keklik_bay'), hands: await read('hands'), things: await read('hand_first'), tools: await read('tools') };

export const FRAME = 1 / 60;
const CAR = 'car';

export interface Sound {
  readonly t: number;
  readonly event: string;
  readonly args: readonly unknown[];
}

/** A car that stands there with its bonnet open. `cause`: what is wrong with it. */
export function arrived(cause: string | null = null, seed = 5): Game {
  const game = createGame(cars, seed);
  game.dispatch({ type: 'car.arrive', car: { id: CAR, model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
  if (cause !== null) game.dispatch({ type: 'car.break', car: CAR, cause });
  game.drain();
  return game;
}

export interface LabOptions {
  readonly game?: Game;
  /** The dock somebody leans in at. */
  readonly at?: string;
  /** Bolts of every kind these hands have done. */
  readonly done?: number;
}

export async function lab({ game = arrived(), at = 'bay_front', done = 0 }: LabOptions = {}) {
  const { stage, scene, of } = table();
  const models = { body: of(packs.body), bay: of(packs.bay) };
  const view = new CarView(stage, spec, models);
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
  const { browser, player } = makePlayer({ world: { floor: { solids: [], ground: [] }, docks, start: { x: 0, z: -2.6, yaw: Math.PI } }, settings: { cuts: true } });
  const sounds: Sound[] = [];
  let time = 0;
  const foley = new Foley(new AudioGraph(), { heard: (event, args) => sounds.push({ t: time, event, args }) });
  const verbs = new Verbs({ stage, view, models, packs: { hands: new Model(packs.hands), things: new Model(packs.things), tools: new Model(packs.tools) }, player, foley, rules });
  equip(verbs);
  for (const { spot: { kind } } of verbs.bench.bolts) if (kind !== undefined && done > 0) verbs.work.kinds.set(kind, done);
  verbs.work.done = done;

  const camera = new PerspectiveCamera();
  const each: (() => void)[] = [];
  const frame = () => {
    time += FRAME;
    player.frame(FRAME);
    verbs.frame(FRAME);
    verbs.step(FRAME);
    view.update(rules.car, signals(run), FRAME);
    verbs.show();
    scene.updateMatrixWorld();
    player.rig.apply(camera);
    for (const act of each) act();
  };
  const step = (seconds: number) => { for (let i = 0; i < Math.round(seconds / FRAME); i++) frame(); };
  player.goTo(at);
  step(0.6);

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
  };
  const until = (is: () => boolean, most = 3) => {
    const from = time;
    while (!is() && time - from < most) frame();
    return is();
  };
  return {
    game, rules, view, stage, scene, verbs, player, browser, camera, sounds, events, each, frame, step, moveTo, seen, go, until,
    work: verbs.work, bench: verbs.bench,
    bolt: (id: string) => verbs.work.bolts.find(({ spot }) => spot.id === id)!,
    fitted: (slot: SlotId) => rules.part(slot).fitted,
    turn: (id: string) => rules.bolt(id).turn,
    get time() { return time; },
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
