/**
 * The hands on the real car without a browser: real packs, real rules, the car as it is drawn but for the
 * last step to the screen, and a made-up mouse. What it can't tell is how it looks.
 */
import '../../src/world/render/still.ts';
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
import type { Stage } from '../../src/world/render/stage.ts';
import { makePlayer } from '../input/host.ts';
import { spec, table } from '../car-view/lab.ts';
import { Matrix4 } from 'three';

const read = async (name: string) => parsePack(new Uint8Array(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url))));
const packs = { body: await read('keklik_body'), bay: await read('keklik_bay'), hands: await read('hands'), things: await read('hand_first'), tools: await read('tools') };

/** The same shapes for every lab of a test. */
const { stage: { book, materials }, of } = table();
/** What all cars of a kind are made of. Asked for twice, these are two kinds that happen to look the same. */
export const kind = () => ({ body: of(packs.body), bay: of(packs.bay) });
const models = kind();

export const FRAME = 1 / 60;
const CAR = 'car';

export interface Sound {
  readonly t: number;
  readonly event: string;
  readonly args: readonly unknown[];
  /** Where it comes from. */
  readonly at: Vector3 | null;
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
  /** Bolts of every kind these hands have done, and parts. */
  readonly done?: number;
  /** For somebody who adds verbs of their own: one that nobody gets after them. */
  readonly own?: boolean;
  /** Whether the eye stays where it is instead of leaning over. */
  readonly cuts?: boolean;
  /** The car is shown once in so many frames. For long jobs, where nobody looks at every single picture. */
  readonly shows?: number;
}

let last: ReturnType<typeof build> | null = null;

/**
 * There is one lab for all the tests of a file, as there is one shop for all the cars of a game: building it takes
 * seconds, and whatever another car might find left of the one before is worth finding here.
 */
export async function lab({ game = arrived(), at = 'bay_front', done = 0, own = false, cuts = true, shows = 1 }: LabOptions = {}) {
  const l = own || last === null ? build(game) : last;
  if (!own) last = l;
  l.player.rig.settings.cuts = cuts;
  l.shows = shows;
  l.begin(game, at, done);
  return l;
}

function build(game: Game) {
  const own = table();
  const [stage, scene] = [{ ...own.stage, book, materials } as unknown as Stage, own.scene];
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
  const { browser, player } = makePlayer({ world: { floor: { solids: [], ground: [] }, docks, start: { x: 0, z: -2.6, yaw: Math.PI } }, settings: { cuts: true } });
  const sounds: Sound[] = [];
  let time = 0;
  const foley = new Foley(new AudioGraph(), { heard: (event, args, at) => sounds.push({ t: time, event, args, at: at === undefined ? null : new Vector3(...at) }) });
  const verbs = new Verbs({ stage, view, models, packs: { hands: new Model(packs.hands), things: new Model(packs.things), tools: new Model(packs.tools) }, player, foley, rules });
  const parts = equip(verbs);

  const camera = new PerspectiveCamera();
  const each: (() => void)[] = [];
  let frames = 0;
  const frame = () => {
    time += FRAME;
    player.frame(FRAME);
    verbs.frame(FRAME);
    verbs.step(FRAME);
    if (++frames % lab.shows === 0) {
      view.update(rules.car, signals(run), FRAME * lab.shows);
      verbs.show();
      // The car has just done that for all its parts.
      for (const child of scene.children) if (child !== view.root) child.updateMatrixWorld(false);
    }
    player.rig.apply(camera);
    for (const act of each) act();
  };
  const step = (seconds: number) => { for (let i = 0; i < Math.round(seconds / FRAME); i++) frame(); };
  /** Another car is there, and somebody comes to it whose hands are empty. */
  const begin = (next: Game, at: string, done: number) => {
    if (browser.buttons !== 0) browser.up();
    each.length = 0;
    player.leave();
    step(0.8);
    rules.game = next;
    run = runFor(rules.car, cars);
    view.sync(rules.car);
    verbs.work.kinds.clear();
    for (const { spot: { kind } } of verbs.bench.bolts) if (kind !== undefined && done > 0) verbs.work.kinds.set(kind, done);
    verbs.work.done = parts.known = done;
    verbs.recall();
    browser.moveTo(640, 360);
    player.goTo(at);
    step(0.6);
    verbs.work.notes.length = sounds.length = events.length = 0;
  };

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
    // The view follows the cursor a little. An eye corrects that without noticing.
    for (let i = 0; i < 4; i++) {
      step(0.08);
      const now = seen(at_(name));
      if (Math.hypot(now.x - browser.x, now.y - browser.y) <= 1) break;
      moveTo(now.x, now.y, 0.08);
    }
  };
  const until = (is: () => boolean, most = 3) => {
    const from = time;
    while (!is() && time - from < most) frame();
    return is();
  };
  const lab = {
    shows: 1,
    get game() { return rules.game; },
    get view() { return view; },
    rules, models, stage, scene, verbs, parts, player, browser, camera, sounds, events, each, begin, frame, step, moveTo, seen, go, until,
    work: verbs.work, bench: verbs.bench,
    bolt: (id: string) => verbs.work.bolts.find(({ spot }) => spot.id === id)!,
    fitted: (slot: SlotId) => rules.part(slot).fitted,
    turn: (id: string) => rules.bolt(id).turn,
    get time() { return time; },
    /** Another car is in the bay, or none, and the hands hear of it. */
    change(next: CarView | null, id = CAR, of = models): void {
      if (next === null) verbs.on(null);
      else {
        view = next;
        view.sync(rules.game.state.cars[id]!);
        verbs.on(view, id, of);
        run = runFor(rules.car, cars);
      }
      player.docks = verbs.docks;
    },
    /** Shows none of it any more, as nobody does who looks at an empty bay. */
    empty(): void {
      time += FRAME;
      player.frame(FRAME);
      verbs.frame(FRAME);
      verbs.step(FRAME);
      verbs.show();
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
  return lab;
}
export type Lab = Awaited<ReturnType<typeof lab>>;
