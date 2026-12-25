/**
 * The bench of the puppet kit. People stand in a row on a floor with joints every half metre, so a
 * foot that slides gives itself away; or in the corner of the shop, in the light of the door.
 *
 *     node tools/shot.mjs --page bench/puppets.html --cam row --send '{"row":["hayri","fikret","zeyno"]}'
 *     node tools/shot.mjs --page bench/puppets.html --cam side --send '{"act":"walk","who":"hayri"}' --strip 12 --sheet
 *     node tools/shot.mjs --page bench/puppets.html --query set=corner --cam portrait --send '{"row":["hayri"]}'
 *
 * `send` takes: `row` (names, `stranger:7` is a stranger with that seed, `hayri+hat.worn+notebook` wears just these
 * of the things that are not always there; `gap` metres), `at` (x and z on the floor), `yaw`, `feels` (a feeling for each of the row), `grime`, `black`,
 * `feel`, `pose`, `act` (walk, turn, sit, around) with `who`, `look` ([x, y, z], or "camera"), `yaw`
 * for everybody, `smooth`, `detail`, `pass` (seconds that go by unseen), `gait` (numbers to try), and for the bride
 * `dressed` (veil, notes, spent, black: see `looks.ts`) and `hem` (0 to 1).
 *
 * By hand: drag to look, WASD to walk, 1 to 6 for the cameras, B for black, space lets them walk.
 */
import { MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { Mesh } from 'three';
import { Loop } from '../app/loop.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { counters, screenHit } from '../test/three.ts';
import { furred } from '../world/looks/motion/fibres.ts';
import { EXPRESSIONS } from '../world/people/face.ts';
import type { Feeling } from '../world/people/face.ts';
import { dressed, wearing } from '../content/people/looks.ts';
import type { Dressed, Extra } from '../content/people/looks.ts';
import { FIRSTS } from '../world/people/puppet-firsts.ts';
import type { First } from '../world/people/puppet-firsts.ts';
import { stranger } from '../world/people/puppet-stranger.ts';
import type { Season } from '../world/people/puppet-stranger.ts';
import type { Seat } from '../world/people/puppet-moves.ts';
import { POSES } from '../world/people/puppet-poses.ts';
import type { PoseName } from '../world/people/puppet-poses.ts';
import { Puppet } from '../world/people/puppet.ts';
import type { PuppetOptions } from '../world/people/puppet.ts';
import { DAYLIGHT } from '../world/render/daylight.ts';
import { Models } from '../world/render/model.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';
import { buildCorner } from './corner.ts';
import type { Corner } from './corner.ts';
import { all, block, wobble } from '../world/corner/shape.ts';

const CAMERAS: Record<string, FreeCam> = {
  row: { p: [0, 1.25, -8.2], t: [0, 0.86, 0], fov: 24 },
  far: { p: [0, 1.6, -20], t: [0, 0.9, 0], fov: 12 },
  back: { p: [0, 1.25, 6.6], t: [0, 0.86, 0], fov: 30 },
  side: { p: [5.2, 1.0, 0], t: [0, 0.82, 0], fov: 26 },
  one: { p: [1.1, 1.3, -3.4], t: [0, 0.88, 0], fov: 32 },
  face: { p: [0.22, 1.5, -1.05], t: [0, 1.45, 0], fov: 32 },
  portrait: { p: [-0.42, 1.6, 3.78], t: [0.62, 1.52, 3.3], fov: 32 },
  // Three people one talks to.
  talk: { p: [-0.615, 1.5, 3.53], t: [0.475, 1.42, 3.03], fov: 40 },
  shop: { p: [-2.1, 1.55, 2.6], t: [0.6, 0.95, 3.4], fov: 50 },
  // As the player sees somebody across the room: four metres, and seven.
  across: { p: [-1.6, 1.55, 0], t: [0.5, 1.0, 3.3], fov: 50 },
  room: { p: [-1.9, 1.6, -3.2], t: [0.4, 1.0, 3.3], fov: 50 },
};
const CAMERA_NAMES = Object.keys(CAMERAS);
const TIMES = ['morning', 'noon', 'evening', 'rain', 'fog', 'snow', 'lamp'] as const;
type Time = (typeof TIMES)[number];
/** These two look somebody in the eye, however tall he is. */
const EYE_TO_EYE = new Set(['face', 'portrait']);
/** By night whoever talks to somebody holds the lamp, as in `room.ts`; otherwise it hangs under the bonnet. */
const LAMP_IN_HAND = new Set(['talk', 'portrait']);
/** Where somebody stands in the corner to be looked at: beside the car, half turned to the door. */
const IN_DOOR = { at: new Vector3(0.6, 0, 3.3), yaw: 115 } as const;
const STOOL = 0.46;

interface Wish {
  row?: string[];
  gap?: number;
  yaw?: number;
  at?: [x: number, z: number];
  black?: boolean;
  feel?: Feeling;
  feels?: string[];
  grime?: PuppetOptions['grime'];
  pose?: PoseName | Partial<Record<PoseName, number>>;
  act?: 'walk' | 'turn' | 'sit' | 'seated' | 'stand' | 'around' | 'talk';
  who?: string;
  look?: [number, number, number] | 'camera' | null;
  smooth?: boolean;
  detail?: number;
  pass?: number;
  gait?: PuppetOptions['gait'];
  /** For the bride: what she has on by now, and how much of the street is on her hem. */
  dressed?: Dressed;
  hem?: number;
}

function known<T extends string>(names: readonly T[], kind: string, wanted: string): T {
  if (!(names as readonly string[]).includes(wanted)) throw new Error(`There is no ${kind} "${wanted}", only ${names.join(', ')}`);
  return wanted as T;
}

/** A floor with a joint every half metre and a paler tile every two metres, and paper behind it. */
function studio(stage: Stage): void {
  const joints = [];
  for (let i = -16; i <= 16; i++) {
    joints.push(block(0.012, 0.002, 16, { round: 0, bow: 0 }).at(i * 0.5, 0.0005, 0).of('concrete', 'charcoal'), block(16, 0.002, 0.012, { round: 0, bow: 0 }).at(0, 0.0005, i * 0.5).of('concrete', 'charcoal'));
  }
  const floor = all(block(16, 0.2, 16, { round: 0, bow: 0, cells: 0.8 }).at(0, -0.1, 0).of('concrete', 'concrete').wear((p, _n, m) => { m[2] = 0.15 * Math.max(0, wobble(p[0] * 0.7, 1, p[2] * 0.7)[0]); }), ...joints);
  const walls = all(block(16, 5, 0.1, { round: 0, bow: 0, cells: 1 }).at(0, 2.5, 7).of('plaster', 'plaster_old'), block(0.1, 5, 16, { round: 0, bow: 0, cells: 1 }).at(-7, 2.5, 0).of('plaster', 'plaster_old'),
    block(16, 5, 0.1, { round: 0, bow: 0, cells: 1 }).at(0, 2.5, -24).of('plaster', 'plaster_blue'));
  const material = stage.materials.set({ still: true });
  stage.join(new Mesh(floor.geometry(), material), { still: true, casts: false });
  stage.join(new Mesh(walls.geometry(), material), { still: true, casts: false });
}

const stool = (at: Vector3): Seat & { mesh: Mesh['geometry'] } => ({
  at: at.clone().setY(STOOL), yaw: 0,
  mesh: all(block(0.36, 0.05, 0.34, { round: 0.012 }).at(0, STOOL - 0.025, 0).of('wood', 'pine'),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => block(0.04, STOOL - 0.05, 0.04, { round: 0.006 }).at(x * 0.14, (STOOL - 0.05) / 2, z * 0.13).of('wood', 'pine')))).geometry(),
});

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const inCorner = new URLSearchParams(location.search).get('set') === 'corner';
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  window.addEventListener('resize', fit);
  fit();
  let corner: Corner | null = null;
  if (inCorner) [corner] = await Promise.all([buildCorner(stage), stage.load()]);
  else {
    studio(stage);
    stage.shadows.focus(new Vector3(0, 1, 0), 5, 20);
    await stage.load();
  }
  const models = corner?.models ?? new Models(stage.materials, stage.book);
  const { camera } = stage;
  const people = new Map<string, Puppet>();
  const seats = new Map<string, Seat>();
  const black = new MeshBasicMaterial({ color: 0x000000 });
  const hung = { at: stage.lamp.at.clone(), to: stage.lamp.to.clone() };
  let dark = false;
  let follow = false;
  let view = '';

  const born = async (name: string, more: PuppetOptions): Promise<Puppet> => {
    // `stranger:7`, or `stranger:7:winter`
    const [plain, ...extras] = name.split('+') as [string, ...Extra[]];
    const [who, seed, season] = plain.split(':') as [string, string | undefined, Season | undefined];
    const { pack, ...options }: First = who === 'stranger' ? stranger(Number(seed), season === undefined ? {} : { season })
      : (FIRSTS as Readonly<Record<string, First>>)[known(Object.keys(FIRSTS), 'person', who)] as First;
    const mould = await models.load(pack);
    const gait = { ...options.gait, ...more.gait };
    return new Puppet(mould, { ...options, ...(extras.length > 0 && { wears: wearing(...extras) }), ...more, gait, fuzz: furred });
  };
  const paint = () => {
    for (const person of people.values()) {
      person.mesh.material = dark ? black as unknown as typeof person.mesh.material : person.material;
      person.traverse((child) => {
        if (child !== person.mesh && child instanceof Mesh) child.visible = !dark;
      });
    }
  };
  const clear = () => {
    for (const person of people.values()) person.dispose();
    people.clear();
  };
  const row = async (names: readonly string[], gap: number, more: PuppetOptions) => {
    clear();
    const made = await Promise.all(names.map((name) => born(name, more)));
    made.forEach((person, i) => {
      const at = inCorner ? IN_DOOR.at.clone().add(new Vector3(0, 0, i * -gap)) : new Vector3((i - (made.length - 1) / 2) * -gap, 0, 0);
      stage.join(person);
      person.place(at, inCorner ? IN_DOOR.yaw : 0);
      people.set(`${i}:${names[i]}`, person);
    });
  };
  const act = (person: Puppet, what: NonNullable<Wish['act']>, name: string) => {
    const at = person.moves.root.clone();
    const { yaw } = person.moves;
    if (what === 'walk') person.walk([at.clone().add(new Vector3(0, 0, -2.6))]);
    if (what === 'turn') person.turn(yaw + 150);
    if (what === 'around') person.walk([at.clone().add(new Vector3(0, 0, -1.6)), at.clone().add(new Vector3(-1.4, 0, -1.6)), at.clone().add(new Vector3(-1.4, 0, 0.2))], yaw);
    if (what === 'talk') person.face.talking = true;
    if (what === 'stand') person.stand();
    if (what === 'sit' || what === 'seated') {
      const seat = stool(what === 'sit' ? at.clone().add(new Vector3(0, 0, 0.42)) : at);
      const mesh = new Mesh(seat.mesh, stage.materials.set());
      mesh.position.copy(seat.at).setY(0);
      stage.join(mesh);
      seats.set(name, seat);
      if (what === 'sit') person.sit(seat);
      else person.placeSeated(seat);
    }
  };

  let lit: Time = 'morning';
  const lamp = () => {
    if (lit === 'lamp' && LAMP_IN_HAND.has(view)) {
      Object.assign(stage.lamp, { colour: '#ffdca8', strength: 4.2, angle: 0.62, reach: 9 });
      stage.lamp.at.set(0.26, -0.2, -0.1).applyQuaternion(camera.quaternion).add(camera.position);
      stage.lamp.to.set(-0.09, 0.02, -1).applyQuaternion(camera.quaternion).normalize();
    } else {
      stage.lamp.at.copy(hung.at);
      stage.lamp.to.copy(hung.to);
    }
  };
  const light = (name: string) => {
    lit = known(TIMES, 'light', name);
    corner?.light(lit);
    lamp();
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
    for (const person of people.values()) person.refine(camera, stage.renderer.domElement.height, stage.quality);
  };
  const live = (dt: number) => {
    for (const person of people.values()) person.pass(dt);
  };
  const cam = (where: string | FreeCam) => {
    const { p, t, fov } = typeof where === 'string' ? CAMERAS[known(CAMERA_NAMES, 'camera', where)] as FreeCam : where;
    const first = typeof where === 'string' && EYE_TO_EYE.has(where) ? [...people.values()][0] : undefined;
    const higher = first === undefined ? 0 : first.tall - 0.16 - t[1];
    camera.position.set(p[0], p[1] + higher, p[2]);
    camera.lookAt(t[0], t[1] + higher, t[2]);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    view = typeof where === 'string' ? where : '';
    if (lit === 'lamp') light(lit);
    stage.lens.focus = Math.hypot(...p.map((c, i) => c - (t[i] as number)));
    stage.lens.lean = fov < 40 && stage.lens.focus < 1.6 ? 0.5 : 0;
    if (follow) {
      for (const person of people.values()) person.look(camera.position);
      for (let i = 0; i < 24; i++) live(1 / 12);
    }
    refine();
    stage.blink();
  };

  const send = async ({ row: names, gap = 0.95, black: on, feel, pose, act: what, who, look, yaw, smooth, detail, pass, gait, feels, grime, at, dressed: dress, hem }: Wish): Promise<void> => {
    if (names !== undefined) await row(names, gap, { ...(gait && { gait }), ...(grime && { grime }) });
    if (on !== undefined) dark = on;
    if (look !== undefined) follow = look === 'camera';
    const chosen = [...people].filter(([key]) => who === undefined || key.endsWith(`:${who}`));
    feels?.forEach((name, i) => [...people.values()][i]?.feel(known(Object.keys(EXPRESSIONS) as Feeling[], 'expression', name)));
    for (const [key, person] of chosen) {
      if (yaw !== undefined || at !== undefined) person.place(at === undefined ? person.moves.root.clone() : new Vector3(at[0], 0, at[1]), yaw ?? person.moves.yaw);
      if (dress !== undefined) person.change(dressed(dress));
      if (hem !== undefined) person.hem = hem;
      if (feel !== undefined) person.feel(known(Object.keys(EXPRESSIONS) as Feeling[], 'expression', feel));
      if (typeof pose === 'string') person.pose(known(Object.keys(POSES) as PoseName[], 'pose', pose));
      else if (pose !== undefined) person.blend(pose);
      if (look !== undefined) person.look(look === null ? null : look === 'camera' ? camera.position : new Vector3(...look));
      if (what !== undefined) act(person, what, key);
      if (smooth !== undefined) person.smooth = smooth;
    }
    for (let t = 0; t < (pass ?? 0); t += 1 / 12) live(1 / 12);
    refine();
    if (detail !== undefined) for (const [, person] of chosen) person.detail = detail;
    paint();
    stage.settle();
  };

  cam(inCorner ? 'portrait' : 'row');
  light('morning');
  await send({ row: Object.keys(FIRSTS).slice(0, inCorner ? 1 : 6) });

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
    if (event.code === 'KeyL') follow = !follow;
    if (event.code === 'Space') void send({ act: 'around' });
    if (event.code === 'KeyQ') void quality(QUALITIES[(QUALITIES.indexOf(stage.quality) + 1) % QUALITIES.length] as QualityName);
  });
  const step = new Vector3();
  loop.on('sim', (dt) => {
    step.set(Number(held.has('KeyD')) - Number(held.has('KeyA')), 0, Number(held.has('KeyS')) - Number(held.has('KeyW')));
    if (step.lengthSq() > 0) camera.position.add(step.applyQuaternion(camera.quaternion).setY(0).normalize().multiplyScalar(dt * 1.6));
    if (follow) for (const person of people.values()) person.look(camera.position);
    live(dt);
  });
  loop.on('view', () => {
    corner?.update();
    if (!testing) refine();
  });
  loop.on('render', (dt) => stage.draw(dt));

  provide({
    state: () => ({
      light: lit, quality: stage.quality,
      people: [...people].map(([key, person]) => ({ key, still: person.still, detail: person.detail, triangles: person.triangles, at: person.position.toArray(), tall: person.tall })),
    }),
    cam, light, quality,
    send: (wish) => {
      const done = send(wish as Wish);
      whenReady(done, 'the people');
      return done;
    },
    look: counters(stage.renderer, loop),
    text: () => 'People made of clay, wool and wire, standing in a row to be looked at.',
    hit: screenHit(camera, canvas, (name) => people.get(name) as Object3D | undefined),
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('puppets.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the puppets');
loop.start();
