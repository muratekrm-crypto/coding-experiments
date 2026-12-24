/**
 * The bench page `car`: a Keklik in the corner of the shop with something wrong with it, or nothing.
 * Choose what, how fast it turns, how wet and how hot it is, take it apart, save it and load it.
 *
 *     node tools/shot.mjs --page bench/car.html --cam front,belt --send '{"cause":"belt_slack","rpm":800}' --strip 12
 *
 * What comes out of the car is drawn here with balls of wool and bits of wire, only so that one can
 * see it on this page: the game has task 1.18 for that.
 */
import { Box3, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, Raycaster, Vector2, Vector3 } from 'three';
import { Loop } from '../app/loop.ts';
import { cars } from '../content/cars/index.ts';
import { createGame, loadGame, runFor, signals, waitCar } from '../sim/index.ts';
import type { Act, BoltId, CarRun, CarState, Game, SlotId } from '../sim/index.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { counters, onScreen } from '../test/three.ts';
import type { Said } from '../world/car/gauges.ts';
import { CarView, loadCar } from '../world/car/view.ts';
import type { Emission, Load } from '../world/car/view.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';
import type { SceneMaterial } from '../world/render/materials.ts';
import type { ColourName } from '../world/render/vertex.ts';
import { buildCorner, LIGHT_NAMES } from './corner.ts';
import type { LightName } from './corner.ts';
import { ball } from '../world/corner/shape.ts';

const CAMERAS: Readonly<Record<string, FreeCam>> = {
  front: { p: [0.05, 1.5, -2.95], t: [0, 0.68, -1.4], fov: 48 },
  belt: { p: [-0.36, 1.12, -1.84], t: [-0.09, 0.58, -1.52], fov: 27 },
  left: { p: [-0.86, 1.25, -1.5], t: [-0.12, 0.62, -1.18], fov: 46 },
  right: { p: [0.82, 1.32, -1.35], t: [0.1, 0.62, -1.18], fov: 46 },
  top: { p: [0, 1.75, -1.62], t: [0, 0.6, -1.3], fov: 50 },
  battery: { p: [0.42, 1.16, -1.28], t: [0.43, 0.79, -0.88], fov: 38 },
  plugs: { p: [-0.52, 0.98, -1.42], t: [-0.16, 0.6, -1.19], fov: 36 },
  lead: { p: [-0.46, 0.9, -1.52], t: [-0.2, 0.6, -1.3], fov: 30 },
  manifold: { p: [0.5, 0.98, -1.5], t: [0.13, 0.62, -1.22], fov: 38 },
  filler: { p: [-0.36, 1.06, -1.42], t: [-0.17, 0.75, -1.68], fov: 34 },
  rockers: { p: [-0.24, 0.98, -1.2], t: [-0.06, 0.765, -1.345], fov: 18 },
  hose: { p: [0.42, 1.1, -1.72], t: [0.09, 0.71, -1.54], fov: 38 },
  pump: { p: [0.2, 1.12, -1.86], t: [0.01, 0.56, -1.55], fov: 30 },
  alternator: { p: [-0.5, 0.96, -1.72], t: [-0.17, 0.53, -1.5], fov: 23 },
  /** Goes to whatever lies there. */
  cloth: { p: [0, 0.7, -2.25], t: [0, 0.05, -2.75], fov: 40 },
  wide: { p: [-1.9, 1.55, -4.6], t: [0.3, 0.75, -0.6], fov: 55 },
  street: { p: [-2.2, 1.6, 4.6], t: [0.1, 0.7, 0.3], fov: 50 },
  // What a hand sees that takes something out.
  seat: { p: [-0.34, 1.22, 0.1], t: [-0.25, 0.92, -0.7], fov: 60 },
};
/** Where the lamp is for those that it doesn't help from over the engine. */
const LAMPS: Readonly<Record<string, readonly [number, number, number]>> = {
  belt: [-0.3, 1.25, -2.05], lead: [-0.62, 1.15, -1.7], alternator: [-0.3, 1.2, -2.05], pump: [-0.12, 1.3, -2.05],
};
const STEP = 1 / 120;
/** Seconds of driving with a fault before the car comes in. */
const DAYS = 8;

interface Orders {
  cause?: string | null;
  seed?: number;
  /** Kilometres. Left out, a few years' worth. */
  odo?: number;
  /** Turns a minute it is held at. 0 is off, below 900 it idles. */
  rpm?: number;
  /** Lives through so many seconds at once. */
  live?: number;
  hot?: boolean;
  wet?: number;
  /** Takes away whatever water has run out over it, and the scale it left. */
  clean?: true;
  /** Water poured over a region, as somebody with a spray bottle would. */
  spray?: [string, number];
  bonnet?: number;
  door?: [string, number];
  load?: [string, Load | null];
  lights?: boolean;
  /** What only whoever drives can say: `['brake', 1]`. */
  say?: [Said, number][];
  /** The wandering lamp under the bonnet, also by day. */
  lamp?: boolean;
  /** A hand on a part, −1 to 1. */
  rock?: [SlotId, number];
  act?: Act | Act[];
  /** Takes parts off, whatever holds them, and lays them down. */
  off?: SlotId[];
  on?: SlotId[];
  set?: [SlotId, Partial<CarState['parts'][string]>][];
  bolt?: [BoltId, Partial<CarState['bolts'][string]>][];
  /** A part with one of its faces (`is:…` in the model) by name; null lets its numbers speak again. */
  face?: [SlotId, string | null][];
  colour?: string;
  detail?: 'near' | 'far';
  /** Shows the state anew, as if it had just been loaded. */
  sync?: true;
  save?: true;
  back?: true;
  /** Holds the engine at a point of its cycle, 0 to 2. */
  crank?: number;
  /** More orders follow before anybody looks: shadows and mirrors, which cost the most, can wait. */
  more?: true;
}

/** Puffs, sparks and drops of what the car gives. */
class Wool {
  readonly #kinds = new Map<ColourName, InstancedMesh>();
  readonly #wires: InstancedMesh;
  readonly #stage: Stage;
  #time = 0;

  constructor(stage: Stage) {
    this.#stage = stage;
    this.#wires = new InstancedMesh(ball(1, 5).of('glow', 'glow_cool').geometry(), stage.materials.set({ glow: 40 }), 240);
    this.#wires.frustumCulled = false;
    stage.scene.add(this.#wires);
  }

  #balls(colour: ColourName): InstancedMesh {
    let found = this.#kinds.get(colour);
    if (found !== undefined) return found;
    found = new InstancedMesh(ball(1, 10).of('felt', colour).geometry(), this.#stage.materials.set() as SceneMaterial, 260);
    found.frustumCulled = false;
    this.#stage.scene.add(found);
    this.#kinds.set(colour, found);
    return found;
  }

  draw(gives: readonly Emission[], dt: number): void {
    this.#time += dt;
    for (const mesh of this.#kinds.values()) mesh.count = 0;
    this.#wires.count = 0;
    const put = (mesh: InstancedMesh, at: Vector3, size: Vector3, turn: Quaternion) => {
      if (mesh.count >= mesh.instanceMatrix.count) return;
      mesh.setMatrixAt(mesh.count++, matrix.compose(at, turn, size));
      mesh.instanceMatrix.needsUpdate = true;
    };
    for (const { kind, at, way, amount, colour, key } of gives) {
      if (kind === 'glow') continue;
      if (kind === 'spark') {
        const p = at.clone();
        for (let i = 0; i < 9; i++) {
          const jag = new Vector3(Math.sin(i * 7.1 + this.#time * 400), Math.sin(i * 3.7 + this.#time * 310), Math.sin(i * 5.3)).multiplyScalar(0.004);
          p.addScaledVector(way, 0.007).add(jag);
          put(this.#wires, p, size.setScalar(0.0014 + 0.004 * amount), still);
        }
        continue;
      }
      const drop = kind === 'drip';
      const many = drop ? 3 : Math.ceil(5 + 14 * amount);
      for (let i = 0; i < many; i++) {
        const seed = i * 0.618 + key.length * 0.37;
        const t = (this.#time * (drop ? 1.1 : kind === 'jet' ? 2.4 : 0.8) + seed) % 1;
        const p = at.clone();
        if (drop) p.y -= 0.35 * t * t;
        else {
          p.addScaledVector(way, (kind === 'jet' ? 0.32 : kind === 'dust' ? 0.06 : 0.2) * t);
          p.y += kind === 'jet' ? -0.25 * t * t : kind === 'smoke' && key.startsWith('blow') ? 0.04 * t : 0.28 * t * t;
          p.x += Math.sin(seed * 20 + t * 5) * 0.045 * t;
          p.z += Math.cos(seed * 27 + t * 4) * 0.045 * t;
        }
        const grown = drop ? 0.0035 : kind === 'jet' ? 0.004 + 0.004 * t : (0.006 + 0.034 * t) * (0.5 + 0.7 * amount) * (1 - t * t);
        put(this.#balls(colour), p, size.set(grown, drop ? grown * 1.7 : grown, grown), still);
      }
    }
  }
}
const matrix = new Matrix4();
const size = new Vector3();
const still = new Quaternion();

/** One car and the game it lives in. */
class Patient {
  game: Game;
  run: CarRun;
  aim = 0;
  held: number | null = null;

  constructor(seed: number, cause: string | null, odo: number) {
    this.game = createGame(cars, seed);
    this.game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'somebody', odo, colour: 'cream', plate: '34 KRZ 58' } });
    if (cause !== null) this.game.dispatch({ type: 'car.break', car: 'car', cause });
    this.run = this.#run();
    if (cause !== null) {
      for (let day = 0; day < DAYS; day++) {
        this.game.drain();
        this.game.dispatch({ type: 'car.age', car: 'car', days: 1, driver: 'hayri', weather: [{ day: 24, night: 14, rain: 0 }] });
        if (this.game.drain().some((event) => event.type === 'car.aged' && event.troubles.some(({ what }) => what.type !== 'fluid.topped'))) break;
      }
      const { coolant } = this.car.fluids;
      coolant.level = Math.max(coolant.level, 0.95);
    }
    this.game.dispatch({ type: 'car.world', car: 'car', ambient: 18 });
    this.game.dispatch({ type: 'car.wake', car: 'car', awake: true });
    this.game.drain();
  }

  #run(): CarRun {
    return runFor(this.car, cars);
  }

  get car(): CarState {
    return this.game.state.cars.car as CarState;
  }

  load(json: string): void {
    this.game = loadGame(cars, json);
    this.run = this.#run();
  }

  act(...acts: readonly Act[]): void {
    for (const act of acts) this.game.dispatch({ ...act, car: 'car', by: 'you' });
    this.run = this.#run();
  }

  hold(rpm: number): void {
    this.aim = rpm;
    if (rpm <= 0) this.act({ type: 'car.controls', set: { key: 'off', throttle: 0 } });
    else this.act({ type: 'car.wish', wish: rpm < 900 ? 'idle' : 'rev', aim: rpm });
  }

  live(seconds: number): void {
    for (let i = 0; i < seconds / STEP; i++) this.game.tick(STEP);
  }

  heat(): void {
    if (!this.car.live.running) this.live(12);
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
  const began = performance.now();
  const wears = new URLSearchParams(window.location.search).getAll('wears');
  const view = new CarView(stage, cars.cars.keklik as NonNullable<typeof cars.cars.keklik>, await loadCar(corner.models, 'keklik'), { wears });
  const building = performance.now() - began;
  const wool = new Wool(stage);
  let patient = new Patient(3, null, 62_000);
  let cause: string | null = null;
  let seed = 3;
  let saved = '';
  /** What is on the floor, and the room it takes there. */
  const lying = new Map<SlotId, Box3>();

  const { camera } = stage;
  const hung = { at: stage.lamp.at.clone(), to: stage.lamp.to.clone() };
  let where = 'front';
  const overCloth = (): FreeCam => {
    const box = new Box3();
    for (const one of lying.values()) box.union(one);
    if (box.isEmpty()) return CAMERAS.cloth as FreeCam;
    const middle = box.getCenter(new Vector3());
    const away = 0.08 + 1.1 * box.getSize(new Vector3()).length();
    return { p: [middle.x, away, middle.z + 0.55 * away], t: [middle.x, 0.03, middle.z], fov: 32 };
  };
  const cam = (to: string | FreeCam) => {
    const mark = typeof to === 'string' ? CAMERAS[to] : to;
    if (mark === undefined) throw new Error(`There is no camera "${String(to)}", only ${Object.keys(CAMERAS).join(', ')}`);
    where = typeof to === 'string' ? to : 'free';
    corner.cam(where === 'cloth' ? overCloth() : mark);
    // Whoever looks at a part takes the lamp along.
    const goal = new Vector3(...(where === 'cloth' ? overCloth() : mark).t);
    const from = LAMPS[where];
    if (where !== 'cloth' && from === undefined) {
      stage.lamp.at.copy(hung.at);
      stage.lamp.to.copy(hung.to);
    } else {
      if (from === undefined) stage.lamp.at.copy(goal).add(new Vector3(0.5, 0.75, 0.25));
      else stage.lamp.at.set(...from);
      stage.lamp.to.copy(goal).sub(stage.lamp.at).normalize();
    }
    corner.hand.visible = false;
    stage.lens.lean = 0;
  };
  let lit: LightName = 'morning';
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

  /** The floor in front of the car is the cloth: every part has its own place on it. */
  const lay = (slot: SlotId) => {
    if (view.part(slot) === null) return;
    const node = view.take(slot);
    const box = new Box3();
    lying.set(slot, box);
    const n = [...lying.keys()].indexOf(slot);
    node.position.set(-0.55 + (n % 6) * 0.36, 0, -2.6 - Math.floor(n / 6) * 0.34);
    // Plugs lie side by side, for whoever wants to compare them.
    if (slot.startsWith('plug_')) {
      node.position.set(0.2 + 0.055 * Number(slot.slice(-1)), 0, -2.45);
      node.quaternion.setFromAxisAngle(new Vector3(1, 0, 0.1).normalize(), 1.57);
    }
    // Lids and caps are put down on their heads: what they have to tell is inside.
    if (slot === 'rad_cap' || slot === 'oil_cap' || slot === 'dist_cap') node.quaternion.setFromAxisAngle(new Vector3(1, 0, 0.2).normalize(), 2.7);
    node.updateMatrixWorld();
    const twin = view.twin(slot);
    box.setFromObject(twin);
    node.position.y -= box.min.y;
    box.translate(new Vector3(0, -box.min.y, 0));
    twin.geometry.dispose();
    stage.scene.updateMatrixWorld();
  };
  const back = (slot: SlotId) => {
    const node = view.part(slot);
    lying.delete(slot);
    if (node !== null) view.put(slot, node);
  };
  const fresh = () => {
    for (const slot of [...lying.keys()]) back(slot);
    view.sync(patient.car);
    for (const [slot, { fitted }] of Object.entries(patient.car.parts)) if (!fitted && !slot.startsWith('clamp_')) lay(slot);
  };

  /** What the game says has happened: parts go to the floor or home, and the view hears of it. */
  const hear = () => {
    for (const event of patient.game.drain()) {
      if (event.type === 'part.off') lay(event.slot);
      else if (event.type === 'part.on' || event.type === 'part.fitted') back(event.slot);
      if ('car' in event) view.react(event);
    }
  };

  const send = (what: unknown): void => {
    const o = what as Orders;
    if (o.cause !== undefined || o.seed !== undefined || o.odo !== undefined) {
      cause = o.cause !== undefined ? o.cause : cause;
      seed = o.seed ?? seed;
      patient = new Patient(seed, cause, o.odo ?? 40_000 + ((seed * 7919) % 50) * 1000);
      fresh();
    }
    const { car } = patient;
    for (const [slot, numbers] of o.set ?? []) Object.assign(car.parts[slot] as object, numbers);
    for (const [id, numbers] of o.bolt ?? []) Object.assign(car.bolts[id] as object, numbers);
    for (const [slot, name] of o.face ?? []) view.face(slot, name);
    if (o.colour !== undefined) car.colour = o.colour;
    if (o.wet !== undefined) {
      patient.game.dispatch({ type: 'car.world', car: 'car', rain: o.wet });
      for (const at of Object.values(car.grime)) at.wet = Math.max(at.wet, o.wet);
    }
    if (o.clean === true) for (const at of Object.values(car.grime)) at.wet = at.crust = 0;
    if (o.spray !== undefined) patient.act({ type: 'car.splash', region: o.spray[0], amount: o.spray[1] });
    if (o.lights !== undefined) patient.act({ type: 'car.controls', set: { lights: o.lights, ...(o.rpm === undefined && !car.live.running && { key: o.lights ? 'on' : 'off' }) } });
    for (const slot of o.off ?? []) {
      (car.parts[slot] as { fitted: boolean }).fitted = false;
      lay(slot);
    }
    for (const slot of o.on ?? []) {
      (car.parts[slot] as { fitted: boolean }).fitted = true;
      back(slot);
    }
    if (o.act !== undefined) {
      patient.act(...[o.act].flat());
      hear();
    }
    if (o.lamp !== undefined) {
      stage.lamp.on = o.lamp || lit === 'evening';
      stage.blink();
    }
    for (const [what, much] of o.say ?? []) view.light(what, much);
    if (o.rock !== undefined) view.rock(...o.rock);
    if (o.rpm !== undefined) {
      patient.hold(o.rpm);
      if (o.rpm > 0 && !car.live.running) patient.live(9);
    }
    if (o.hot === true) patient.heat();
    if (o.live !== undefined) patient.live(o.live);
    if (o.bonnet !== undefined) view.open('bonnet', o.bonnet, true);
    if (o.door !== undefined) view.open(...o.door);
    if (o.load !== undefined) view.load(...o.load);
    if (o.detail !== undefined) view.detail = o.detail;
    if (o.crank !== undefined) patient.held = o.crank;
    if (o.save === true) saved = patient.game.save();
    if (o.back === true) patient.load(saved);
    if (o.back === true || o.sync === true || o.hot === true || o.live !== undefined || o.rpm !== undefined || o.set !== undefined || o.face !== undefined || o.bolt !== undefined || o.wet !== undefined || o.clean === true) fresh();
    patient.game.drain();
    const now = signals(patient.run);
    view.update(patient.car, now, 0);
    stage.touch();
    if (o.more !== true) stage.settle();
  };

  view.open('bonnet', 1, true);
  fresh();
  cam('front');
  light('morning');
  await stage.prepare();
  stage.settle();

  loop.on('sim', (dt) => {
    if (patient.held !== null) return;
    patient.game.tick(dt);
  });
  loop.on('view', (dt) => {
    hear();
    if (patient.held !== null) patient.car.live.crank = patient.held;
    view.update(patient.car, signals(patient.run), dt);
    wool.draw(view.gives, dt);
  });
  loop.on('render', (dt) => stage.draw(dt));

  const text = (): string => {
    const { car, run } = patient;
    const now = signals(run);
    const off = Object.keys(car.parts).filter((slot) => car.parts[slot]?.fitted === false);
    const out = view.gives.filter(({ kind }) => kind !== 'glow').map(({ key, amount }) => `${key} ${amount.toFixed(2)}`);
    return [
      `A cream Keklik, ${Math.round(car.odo / 1000)} thousand km, ${view.isOpen('bonnet') > 0.5 ? 'bonnet up' : 'bonnet shut'}.`,
      car.live.running ? `It runs at ${Math.round(now.rpm)} turns a minute and shakes ${now.shake.amp.toFixed(2)}.` : 'The engine stands still.',
      `Water ${Math.round(car.heat.engine)} degrees, ${car.live.water.toFixed(2)} bar, ${Math.round(car.fluids.coolant.level * 100)} percent full.`,
      off.length === 0 ? 'Everything is on.' : `Off: ${off.join(', ')}.`,
      out.length === 0 ? 'Nothing comes out of it.' : `It gives ${out.join(', ')}.`,
    ].join(' ');
  };

  const hit = (name: string) => {
    if (view.part(name) === null && view.bolt(name) === null && cars.cars.keklik?.nodes[name] === undefined) return null;
    return onScreen(view.at(name, new Vector3()), camera, canvas);
  };
  provide({
    state: () => ({
      cam: where, light: lit, quality: stage.quality, cause, seed, rpm: patient.car.live.rpm, crank: patient.car.live.crank, running: patient.car.live.running,
      off: Object.keys(patient.car.parts).filter((slot) => patient.car.parts[slot]?.fitted === false),
      triangles: view.triangles, building, missing: view.missing.length, materials: stage.materials.count, programs: stage.renderer.info.programs?.length ?? 0,
      gives: view.gives.map(({ key, kind, amount }) => ({ key, kind, amount })),
    }),
    cam, light, quality, send, text, look: counters(stage.renderer, loop), hit,
  });

  // ---- By hand
  const pointer = new Vector2();
  const ray = new Raycaster();
  let from: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (event) => { from = { x: event.clientX, y: event.clientY }; });
  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons === 0) return;
    camera.rotation.order = 'YXZ';
    camera.rotation.y += event.movementX * 0.0025;
    camera.rotation.x = Math.min(1.3, Math.max(-1.3, camera.rotation.x + event.movementY * 0.0025));
  });
  canvas.addEventListener('pointerup', (event) => {
    if (from === null || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 4) return;
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2);
    ray.setFromCamera(pointer, camera);
    const nodes: Object3D[] = [view.root, ...[...lying.keys()].flatMap((slot) => view.part(slot) ?? [])];
    for (const { object } of ray.intersectObjects(nodes, true)) {
      if (!(object instanceof Mesh)) continue;
      const { slot, bolt } = view.whose(object);
      if (slot === null || !view.sees(bolt ?? slot)) continue;
      const fitted = patient.car.parts[slot]?.fitted === true;
      if (cars.cars.keklik?.slots[slot]?.fixed !== true) send(fitted ? { off: [slot] } : { on: [slot] });
      return;
    }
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
  const panel = field<HTMLElement>('panel');
  if (testing) return;
  panel.hidden = false;
  field('missing').textContent = view.missing.join(', ');
  const choice = field<HTMLSelectElement>('cause');
  choice.append(...['nothing', ...Object.keys(cars.causes)].map((name) => new Option(name)));
  const input = (id: string) => field<HTMLInputElement>(id);
  const start = () => send({ cause: choice.value === 'nothing' ? null : choice.value, seed: input('seed').valueAsNumber, rpm: input('rpm').valueAsNumber, wet: input('wet').valueAsNumber, hot: input('hot').checked });
  for (const id of ['cause', 'seed', 'hot']) field(id).addEventListener('change', start);
  input('rpm').addEventListener('change', () => patient.hold(input('rpm').valueAsNumber));
  input('wet').addEventListener('change', () => send({ wet: input('wet').valueAsNumber }));
  input('evening').addEventListener('change', () => light(input('evening').checked ? 'evening' : 'morning'));
  input('bonnet').addEventListener('change', () => view.open('bonnet', Number(input('bonnet').checked)));
  window.setInterval(() => { field('now').textContent = text(); }, 500);
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('car.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the car');
loop.start();
