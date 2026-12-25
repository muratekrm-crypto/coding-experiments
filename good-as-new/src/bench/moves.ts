/**
 * The bench of the movements: people who do things, on a floor with a joint every half metre, beside
 * a Keklik, or in the shop.
 *
 *     node tools/shot.mjs --page bench/moves.html --cam one --send '{"cast":["hayri"],"do":"points"}' --strip 24 --sheet
 *     node tools/shot.mjs --page bench/moves.html --query set=car --cam door --send '{"cast":["fikret"],"do":"key"}' --strip 24
 *     node tools/play.mjs bench/moves.play.mjs --query show=habits
 *
 * `send` takes: `cast` (names, `stranger:7` is a stranger with that seed), then for `who` or for
 * everybody: `at` and `yaw`, `sit` (a seat by its name), `do` (a clip, or `{clip, at, with, …}`),
 * `goes` (points), `feel`, `look`, `say` and `mood`, `noise` (what an owner hears), `ears`, `waits`,
 * `notice`, `smooth`. And for the page: `black`, `you` (where you stand in their way), `door`, `window`, `bonnet`, `pass` (seconds that go
 * by unseen), `save` and `load`. For the bride: `dressed` (veil, notes, spent, black: see `looks.ts`) and `hem`, 0 to 1.
 * `wedding=1` in the query ties ribbon, card and tins to the car.
 *
 * By hand: drag to look, WASD to walk, 1 to 9 for the cameras, B for black, M lets everybody wait.
 *
 * Seat and wheel in the car are only here so that there is something to sit on and to hold.
 */
import { MeshBasicMaterial, Mesh, Object3D, Vector3 } from 'three';
import { Loop } from '../app/loop.ts';
import { AudioGraph } from '../audio/graph.ts';
import { Speaker, stranger as throat } from '../audio/voice.ts';
import type { Mood, Traits } from '../audio/voice.ts';
import { cars } from '../content/cars/index.ts';
import { dressed } from '../content/people/looks.ts';
import type { Dressed } from '../content/people/looks.ts';
import { MARKS } from '../content/places/shop.ts';
import { voices } from '../content/voices.ts';
import { createGame, runFor, signals } from '../sim/index.ts';
import type { Impression } from '../sim/people/lines.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { counters, screenHit } from '../test/three.ts';
import { CarView, loadCar } from '../world/car/view.ts';
import { Wedding } from '../world/car/wedding.ts';
import { all, block, tube, turned, wobble } from '../world/corner/shape.ts';
import { furred } from '../world/looks/motion/fibres.ts';
import { Person } from '../world/people/act.ts';
import type { Args, ClipName, Ears, PersonNow, PersonOptions } from '../world/people/act.ts';
import { CLIPS } from '../world/people/clips/index.ts';
import { KEKLIK, WALLS, placesOf } from '../world/people/clips/places.ts';
import type { Placed } from '../world/people/clips/places.ts';
import { maker } from '../world/people/clips/things.ts';
import type { Feeling } from '../world/people/face.ts';
import { FIRSTS } from '../world/people/puppet-firsts.ts';
import type { First } from '../world/people/puppet-firsts.ts';
import { stranger } from '../world/people/puppet-stranger.ts';
import type { Seat } from '../world/people/puppet-moves.ts';
import { Ways, carSolid, doorSolid, solidsOf } from '../world/people/walk.ts';
import { DAYLIGHT } from '../world/render/daylight.ts';
import { Models } from '../world/render/model.ts';
import type { Mould } from '../world/render/model.ts';
import { Place } from '../world/render/place.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';
import { roughLight } from './shop/rough-light.ts';

const CAMERAS: Record<string, FreeCam> = {
  one: { p: [1.0, 1.35, -3.3], t: [0, 0.88, 0], fov: 34 },
  front: { p: [0, 1.3, -3.4], t: [0, 0.88, 0], fov: 34 },
  side: { p: [3.4, 1.2, 0], t: [0, 0.88, 0], fov: 34 },
  left: { p: [-3.4, 1.2, 0], t: [0, 0.88, 0], fov: 34 },
  back: { p: [0, 1.3, 3.4], t: [0, 0.88, 0], fov: 34 },
  bust: { p: [0.35, 1.5, -1.9], t: [0, 1.3, 0], fov: 32 },
  face: { p: [0.2, 1.5, -1.1], t: [0, 1.42, 0], fov: 32 },
  row: { p: [0, 1.35, -7.6], t: [0, 0.9, 0], fov: 24 },
  street: { p: [0, 1.6, -14], t: [0, 0.9, 0], fov: 20 },
  // Beside the car.
  /** From where you stand when somebody else sits at the wheel. */
  you: { p: [-1.85, 1.5, -1.9], t: [-0.72, 1.12, 0.0], fov: 34 },
  /** Near enough to see what a face does with what it hears. */
  listens: { p: [-2.25, 1.42, -1.0], t: [-0.78, 1.1, 0.09], fov: 28 },
  over_door: { p: [-2.1, 1.6, -1.35], t: [-1.0, 1.28, 0.02], fov: 34 },
  door: { p: [-2.9, 1.45, -1.5], t: [-0.75, 0.98, 0.05], fov: 38 },
  window: { p: [-1.75, 1.42, -1.5], t: [-0.75, 1.18, 0.0], fov: 38 },
  wing: { p: [-1.5, 1.6, -2.7], t: [-0.8, 1.15, -0.1], fov: 38 },
  over: { p: [0.5, 1.6, -3.1], t: [-0.6, 1.15, -0.2], fov: 42 },
  engine: { p: [-2.4, 1.6, -3.6], t: [0, 0.9, -1.2], fov: 42 },
  // In the shop.
  shop: { p: [-1.7, 1.55, -4.6], t: [0.5, 0.95, 0.2], fov: 60 },
  stool: { p: [0.6, 1.4, -0.9], t: [2.1, 0.8, 0.7], fov: 46 },
  office: { p: [0.2, 1.6, -4.4], t: [1.4, 1.2, -7.0], fov: 50 },
  bay: { p: [-2.2, 1.6, -3.6], t: [0.6, 1.0, -0.2], fov: 52 },
  gate: { p: [0.3, 1.6, -0.2], t: [1.2, 1.1, 4.2], fov: 52 },
};
const CAMERA_NAMES = Object.keys(CAMERAS);
const TIMES = ['morning', 'noon', 'evening', 'rain', 'fog', 'snow', 'lamp'] as const;
type Time = (typeof TIMES)[number];
const SETS = ['studio', 'car', 'shop'] as const;

const CAST: Readonly<Record<string, First>> = FIRSTS;

interface Do extends Args {
  clip: ClipName;
}
interface Wish {
  cast?: string[];
  gap?: number;
  who?: string;
  at?: string | [number, number, number];
  yaw?: number;
  sit?: string;
  do?: ClipName | Do;
  goes?: [number, number, number][];
  feel?: Feeling;
  look?: string | [number, number, number] | null;
  say?: string;
  mood?: Mood;
  noise?: Partial<Impression>;
  ears?: Partial<Ears>;
  waits?: boolean;
  notice?: string;
  smooth?: boolean;
  black?: boolean;
  you?: [number, number, number] | null;
  door?: number;
  window?: number;
  bonnet?: number;
  pass?: number;
  save?: true;
  load?: true;
  dressed?: Dressed;
  hem?: number;
}

function known<T extends string>(names: readonly T[], kind: string, wanted: string): T {
  if (!(names as readonly string[]).includes(wanted)) throw new Error(`There is no ${kind} "${wanted}", only ${names.join(', ')}`);
  return wanted as T;
}

/** A floor with a joint every half metre, and paper behind it. */
function studio(stage: Stage): void {
  const joints = [];
  for (let i = -16; i <= 16; i++) {
    joints.push(block(0.012, 0.002, 16, { round: 0, bow: 0 }).at(i * 0.5, 0.0005, 0).of('concrete', 'charcoal'), block(16, 0.002, 0.012, { round: 0, bow: 0 }).at(0, 0.0005, i * 0.5).of('concrete', 'charcoal'));
  }
  const floor = all(block(16, 0.2, 16, { round: 0, bow: 0, cells: 0.8 }).at(0, -0.1, 0).of('concrete', 'concrete').wear((p, _n, m) => { m[2] = 0.15 * Math.max(0, wobble(p[0] * 0.7, 1, p[2] * 0.7)[0]); }), ...joints);
  const walls = all(block(16, 5, 0.1, { round: 0, bow: 0, cells: 1 }).at(0, 2.5, 7).of('plaster', 'plaster_old'), block(0.1, 5, 16, { round: 0, bow: 0, cells: 1 }).at(-7, 2.5, 0).of('plaster', 'plaster_old'),
    block(0.1, 5, 16, { round: 0, bow: 0, cells: 1 }).at(7, 2.5, 0).of('plaster', 'plaster_old'), block(16, 5, 0.1, { round: 0, bow: 0, cells: 1 }).at(0, 2.5, -24).of('plaster', 'plaster_blue'));
  const material = stage.materials.set({ still: true });
  stage.join(new Mesh(floor.geometry(), material), { still: true, casts: false });
  stage.join(new Mesh(walls.geometry(), material), { still: true, casts: false });
}

/** Something to sit on in the car, and to hold on to. */
function furniture(stage: Stage): Object3D {
  const [x, y, z] = KEKLIK.at['car.wheel'] as readonly [number, number, number];
  const ring = Array.from({ length: 12 }, (_, i) => [0.185 * Math.cos((i / 12) * Math.PI * 2), 0.185 * Math.sin((i / 12) * Math.PI * 2), 0] as const);
  const bench = all(
    ...[-0.34, 0.34].flatMap((side) => [block(0.5, 0.13, 0.48, { round: 0.04 }).at(side, 0.335, 0.18), block(0.5, 0.52, 0.12, { round: 0.04 }).at(side, 0.62, 0.5, 14)]),
  ).of('vinyl', 'sour_cherry');
  const wheel = all(tube(ring, 0.012, { segments: 8, steps: 3, loop: true }), block(0.36, 0.022, 0.012).at(0, 0, 0), turned([[0.001, 0], [0.035, 0.002], [0.03, 0.02], [0.001, 0.022]]).at(0, 0, 0, 90)).of('bakelite', 'cream').at(x, y, z, -24);
  const column = tube([[x, y, z], [x, y - 0.1, z - 0.24]], 0.024).of('paint', 'charcoal');
  const dash = block(1.24, 0.16, 0.12, { round: 0.03 }).at(0, 0.87, -0.46).of('enamel', 'cream');
  return new Mesh(all(bench, wheel, column, dash).geometry(), stage.materials.set());
}

const stool = (stage: Stage): Mesh => new Mesh(all(block(0.36, 0.05, 0.34, { round: 0.012 }).at(0, 0.435, 0).of('wood', 'pine'),
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => block(0.04, 0.41, 0.04, { round: 0.006 }).at(x * 0.14, 0.205, z * 0.13).of('wood', 'pine')))).geometry(), stage.materials.set());

/** The things a shop has names for, metres. */
const SHOP: Readonly<Record<string, readonly [number, number, number]>> = {
  calendar: [1.43, 1.72, -7.38], clock: [2.898, 1.9, -6.13], tea: [2.443, 0.53, 0.75], compressor: [-3.3, 0.8, -1.86], radio: [-2.51, 1.59, -2.68], wall: [2.86, 1.05, 0.35], street: [1.5, 1.3, 11],
};

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const query = new URLSearchParams(location.search);
  const set = known(SETS, 'set', query.get('set') ?? 'studio');
  const stage = new Stage(canvas, { quality: known(QUALITIES, 'quality', query.get('quality') ?? 'high'), autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  window.addEventListener('resize', fit);
  fit();
  await stage.load();
  const models = new Models(stage.materials, stage.book);
  const { camera } = stage;
  const props = maker(stage.materials);
  const shopSeats: Record<string, Seat> = {};
  let ways = new Ways({ solids: [], ground: [] });

  if (set === 'shop') {
    const moulds = await Promise.all(['shop_building', 'shop_things', 'shop_small'].map((name) => models.load(name)));
    stage.room = new Place('shop', {
      low: [-7, -2.5, -8.4], high: [3.9, 5, 5.27], fade: 0.3, opening: { left: -1.9, right: 1.5, bottom: 0, top: 2.7, z: 5.27 },
      mirrorAt: [-0.3, 1.5, -1], mirrorBox: [[-2.6, 0, -7.4], [2.9, 4, 5]],
    }, roughLight());
    stage.shadows.focus(new Vector3(0, 1.2, 0), 7.5, 28);
    const made = moulds.map((mould) => mould.make());
    for (const part of made) stage.join(part, { still: true, mirrored: true });
    for (const part of made) part.updateMatrixWorld(true);
    ways = new Ways({ solids: [...WALLS, ...made.flatMap(solidsOf)], ground: [] });
    shopSeats.stool = { at: new Vector3(1.95, 0.282, 0.6), yaw: 42 };
    shopSeats.guest = { at: new Vector3(2.5, 0.442, 1.412), yaw: 90 };
  } else {
    studio(stage);
    stage.shadows.focus(new Vector3(0, 1, 0), 5, 20);
    const mesh = stool(stage);
    if (set === 'car') mesh.position.set(-2.6, 0, 1.2);
    else mesh.position.set(0, 0, 0.42);
    stage.join(mesh);
    mesh.visible = false;
    shopSeats.stool = { at: mesh.position.clone().setY(0.46), yaw: 0 };
    stage.scene.userData.stool = mesh;
  }

  let car: CarView | null = null;
  let wedding: Wedding | null = null;
  let places: Placed | null = null;
  let glass: Object3D | undefined;
  const game = createGame(cars, 3);
  if (set !== 'studio') {
    ways.block('car', carSolid(0, 0, 0));
    car = new CarView(stage, cars.cars.keklik as NonNullable<typeof cars.cars.keklik>, await loadCar(models, 'keklik'));
    game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'somebody', odo: 61_000, colour: 'cream', plate: '34 KRZ 58' } });
    const state = game.state.cars.car as Parameters<CarView['sync']>[0];
    car.sync(state);
    car.update(state, signals(runFor(state, cars)), 0);
    if (query.has('wedding')) {
      const [mould, body] = await Promise.all(['keklik_wedding', 'keklik_body'].map((name) => models.load(name))) as [Mould, Mould];
      wedding = new Wedding(car.root, mould, body);
      stage.join(wedding.model);
      car.root.add(wedding.model);
    }
    const inside = furniture(stage);
    stage.join(inside);
    stage.scene.updateMatrixWorld();
    places = placesOf(KEKLIK, inside.matrixWorld);
    glass = stage.scene.getObjectByName('glass_fl');
  }

  const people = new Map<string, Person>();
  const speakers = new Map<string, Speaker>();
  const heard: string[] = [];
  const graph = new AudioGraph();
  const black = new MeshBasicMaterial({ color: 0x000000 });
  let dark = false;
  let saved: Record<string, PersonNow> = {};
  /** Seconds since somebody turned the key, for the ears of everybody: a starter first, then whatever noise was sent. */
  const engine = { turned: -1, chirped: 0 };
  const runs = (dt: number) => {
    if (engine.turned >= 0) engine.turned += dt;
    const now = engine.turned < 0 ? 0 : engine.turned < 1.1 ? 1 : 2;
    const chirps = engine.turned < 2.6 ? 0 : 1 + Math.floor((engine.turned - 2.6) / 1.75);
    for (const { ears } of people.values()) {
      ears.engine = now;
      if (ears.noise === 'chirps' && now === 2 && chirps > engine.chirped) ears.chirps++;
    }
    engine.chirped = chirps;
  };

  const around = {
    you: () => camera.position.clone(),
    where: (name: string) => {
      const at = places?.where(name) ?? null;
      if (at !== null) return at;
      const mark = SHOP[name] ?? (MARKS as Readonly<Record<string, { at: readonly number[] }>>)[name]?.at;
      return mark === undefined || set === 'studio' ? null : new Vector3(...mark as [number, number, number]);
    },
    seat: (name: string) => places?.seat(name) ?? shopSeats[name] ?? null,
    ...(set !== 'studio' && { ways }),
    tell: (what: string, much: number) => {
      heard.push(`${what} ${much}`);
      if (what === 'door') opens(much);
      if (what === 'door rear') car?.open('rl', much);
      if (what === 'window') lower(much);
      if (what === 'key') engine.turned = much === 0 ? -1 : 0;
    },
  };
  const opens = (much: number, atOnce = false) => {
    car?.open('fl', much, atOnce);
    ways.block('door', much > 0.5 ? doorSolid(0, 0, 0) : null);
  };
  const lower = (share: number) => {
    // Down into the door, as far as it goes.
    if (glass === undefined) return;
    glass.userData.home ??= glass.position.clone();
    glass.position.copy(glass.userData.home as Vector3).add(new Vector3(-0.135, -0.991, 0).multiplyScalar(0.44 * share));
  };

  const born = async (name: string): Promise<Person> => {
    const [who, seed] = name.split(':') as [string, string | undefined];
    const { pack, ...options } = who === 'stranger' ? stranger(Number(seed)) : CAST[known(Object.keys(CAST), 'person', who)] as First;
    const more: PersonOptions = { who, around, props, fuzz: furred };
    const person = new Person(await models.load(pack), { ...options, ...more });
    const speaker = new Speaker(graph, (voices as Readonly<Record<string, Traits>>)[who] ?? throat(Number(seed ?? 1), false));
    person.speaks(speaker);
    speakers.set(name, speaker);
    return person;
  };
  /** What a silhouette goes without. Everything else that isn't seen has its own reasons. */
  const without = new Set<Object3D>();
  const paint = () => {
    for (const child of without) child.visible = true;
    without.clear();
    for (const { puppet } of people.values()) {
      puppet.mesh.material = dark ? black as unknown as typeof puppet.mesh.material : puppet.material;
      if (dark) puppet.traverse((child) => { if (child !== puppet.mesh && child instanceof Mesh && child.visible) without.add(child); });
    }
    for (const child of without) child.visible = false;
  };
  const casting = async (names: readonly string[], gap: number) => {
    for (const person of people.values()) {
      ways.forget(person);
      person.dispose();
    }
    people.clear();
    speakers.clear();
    const made = await Promise.all(names.map(born));
    made.forEach((person, i) => {
      stage.join(person.puppet);
      person.place(new Vector3((i - (made.length - 1) / 2) * -gap, 0, 0), 0);
      people.set(names[i] as string, person);
      ways.meets(person, () => person.puppet.position);
    });
  };

  let lit: Time = 'morning';
  let view = 'one';
  const light = (name: string) => {
    lit = known(TIMES, 'light', name);
    stage.light = DAYLIGHT[lit];
    stage.blink();
    stage.settle();
  };
  const quality = (name: string): Promise<void> => {
    const changing = stage.setQuality(known(QUALITIES, 'quality', name)).then(() => stage.settle());
    whenReady(changing, `quality ${name}`);
    return changing;
  };
  const refine = () => {
    if (dark) return;
    for (const { puppet } of people.values()) puppet.refine(camera, stage.renderer.domElement.height, stage.quality);
  };
  /** What comes a little after something else. */
  const later: { poses: number; what: () => void }[] = [];
  let youStand: Vector3 | null = null;
  // Cameras stand anywhere, in the middle of a car if need be. Whoever goes by hand is somebody.
  ways.meets('you', () => youStand ?? (testing ? null : camera.position));
  const live = (dt: number) => {
    for (const wait of later.splice(0)) if ((wait.poses -= dt * 12) <= 0) wait.what(); else later.push(wait);
    runs(dt);
    for (const speaker of speakers.values()) speaker.update(dt);
    for (const person of people.values()) person.pass(dt);
    if (car === null) return;
    // Whoever holds on to a door trusts that it moves when he does.
    const state = game.state.cars.car as Parameters<CarView['sync']>[0];
    car.update(state, signals(runFor(state, cars)), dt);
    wedding?.update(dt);
  };
  const cam = (where: string | FreeCam) => {
    const { p, t, fov } = typeof where === 'string' ? CAMERAS[known(CAMERA_NAMES, 'camera', where)] as FreeCam : where;
    camera.position.set(p[0], p[1], p[2]);
    camera.lookAt(t[0], t[1], t[2]);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    view = typeof where === 'string' ? where : 'free';
    stage.lens.focus = Math.hypot(...p.map((c, i) => c - (t[i] as number)));
    stage.lens.lean = 0;
    refine();
    stage.blink();
  };

  const one = (name: string, person: Person, wish: Wish) => {
    const { at, yaw, sit, do: what, goes, feel, look, say, mood, noise, ears, waits, notice, smooth, dressed: dress, hem } = wish;
    if (at !== undefined || yaw !== undefined) {
      const place = typeof at === 'string' ? around.where(at) : at === undefined ? person.puppet.moves.root.clone() : new Vector3(...at);
      if (place === null) throw new Error(`There is no place "${String(at)}" here`);
      person.place(place, yaw ?? (MARKS as Readonly<Record<string, { turn: number }>>)[String(at)]?.turn ?? person.puppet.moves.yaw);
    }
    if (sit !== undefined) {
      const seat = around.seat(sit);
      if (seat === null) throw new Error(`There is no seat "${sit}" here`);
      person.placeSeated(seat);
    }
    if (smooth !== undefined) person.puppet.smooth = smooth;
    if (dress !== undefined) person.puppet.change(dressed(dress));
    if (hem !== undefined) person.puppet.hem = hem;
    if (feel !== undefined) person.feel(feel);
    if (look !== undefined) person.look(look);
    if (ears !== undefined) Object.assign(person.ears, ears);
    if (ears?.engine !== undefined) engine.turned = ears.engine === 0 ? -1 : ears.engine === 1 ? 0 : 1.2;
    if (waits !== undefined) person.waits(waits);
    if (notice !== undefined) person.notice(notice, notice);
    if (goes !== undefined) person.walk(goes.map((p) => new Vector3(...p)));
    if (what !== undefined) {
      const { clip, ...args } = typeof what === 'string' ? { clip: what } : what;
      person.do(known(Object.keys(CLIPS) as ClipName[], 'clip', clip), args);
    }
    if (say !== undefined) speakers.get(name)?.say(say, { mood: mood ?? 'plain' });
    if (noise !== undefined) {
      const impression: Impression = { kind: 'squeal', rhythm: 'even', rate: 2, loud: 0.8, sure: 0.8, ...noise };
      person.do('noise', { how: impression.kind });
      later.push({ poses: 5, what: () => speakers.get(name)?.noise(impression) });
    }
  };

  const send = async (wish: Wish): Promise<void> => {
    if (wish.cast !== undefined) engine.turned = -1;
    if (wish.cast !== undefined) await casting(wish.cast, wish.gap ?? 1.1);
    if (wish.black !== undefined) dark = wish.black;
    if (wish.you !== undefined) youStand = wish.you === null ? null : new Vector3(...wish.you);
    if (wish.door !== undefined) opens(wish.door, true);
    if (wish.bonnet !== undefined) car?.open('bonnet', wish.bonnet, true);
    if (wish.window !== undefined) lower(wish.window);
    const seat = stage.scene.userData.stool as Object3D | undefined;
    if (seat !== undefined) seat.visible = (seat.visible && wish.cast === undefined) || wish.sit === 'stool' || (typeof wish.do === 'object' && wish.do.at === 'stool');
    const chosen = [...people].filter(([name]) => wish.who === undefined || name === wish.who);
    if (wish.save === true) saved = Object.fromEntries([...people].map(([name, person]) => [name, JSON.parse(JSON.stringify(person.save())) as PersonNow]));
    for (const [name, person] of chosen) one(name, person, wish);
    if (wish.load === true) for (const [name, person] of people) if (saved[name] !== undefined) person.load(saved[name]);
    for (let i = 0; i < Math.round((wish.pass ?? 0) * 12); i++) live(1 / 12);
    paint();
    refine();
    stage.settle();
  };

  cam(set === 'studio' ? 'one' : set === 'car' ? 'door' : 'shop');
  light('morning');
  await send({ cast: ['hayri'], ...(set !== 'studio' && { at: [-1.5, 0, 0.6] }) });

  let drag = false;
  canvas.addEventListener('pointerdown', () => { drag = true; });
  window.addEventListener('pointerup', () => { drag = false; });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    camera.rotation.order = 'YXZ';
    camera.rotation.y += event.movementX * 0.0025;
    camera.rotation.x = Math.min(1.3, Math.max(-1.3, camera.rotation.x + event.movementY * 0.0025));
  });
  const held = new Set<string>();
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('keydown', (event) => {
    held.add(event.code);
    if (event.repeat) return;
    const mark = CAMERA_NAMES[Number(event.key) - 1];
    if (mark !== undefined) cam(mark);
    if (event.code === 'KeyB') void send({ black: !dark });
    if (event.code === 'KeyM') void send({ waits: true });
    if (event.code === 'KeyQ') void quality(QUALITIES[(QUALITIES.indexOf(stage.quality) + 1) % QUALITIES.length] as QualityName);
  });
  const step = new Vector3();
  loop.on('sim', (dt) => {
    step.set(Number(held.has('KeyD')) - Number(held.has('KeyA')), 0, Number(held.has('KeyS')) - Number(held.has('KeyW')));
    if (step.lengthSq() > 0) camera.position.add(step.applyQuaternion(camera.quaternion).setY(0).normalize().multiplyScalar(dt * 1.6));
    live(dt);
  });
  loop.on('view', () => { if (!testing) refine(); });
  loop.on('render', (dt) => stage.draw(dt));

  provide({
    state: () => ({
      set, view, light: lit, quality: stage.quality, heard: heard.slice(-12),
      people: [...people].map(([name, person]) => ({ name, doing: person.doing, still: person.still, at: person.puppet.position.toArray(), yaw: person.puppet.moves.yaw, triangles: person.puppet.triangles })),
    }),
    cam, light, quality,
    send: (wish) => {
      const done = send(wish as Wish);
      whenReady(done, 'the people');
      return done;
    },
    look: counters(stage.renderer, loop),
    text: () => 'People of clay and wool who do things: they walk, wait, talk, listen to cars.',
    hit: screenHit(camera, canvas, (name) => people.get(name)?.puppet),
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('moves.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the movements');
loop.start();
