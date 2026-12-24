/**
 * The bench page `room`: every material, every light state and every quality of the renderer in one
 * dark room with a bright door. Look around with the mouse; keys 1-5 change the light, Q the quality, L the look.
 *
 *     node tools/shot.mjs --page bench/room.html --cam wide,bench,close --light morning,lamp
 */
import { BufferAttribute, Mesh, Object3D, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { Loop } from '../app/loop.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { cameraMarks, counters, screenHit } from '../test/three.ts';
import { CRAFT_NAMES } from '../world/render/craft.ts';
import { DAYLIGHT, mixDaylight } from '../world/render/daylight.ts';
import type { Daylight, DaylightName } from '../world/render/daylight.ts';
import { Many } from '../world/render/instances.ts';
import { mergeStill } from '../world/render/merge.ts';
import { Place, loadBaked } from '../world/render/place.ts';
import { loadFile } from '../world/render/pictures.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Regions } from '../world/render/regions.ts';
import { Stage } from '../world/render/stage.ts';
import { DISH, DOOR, ROOM, WINDOW, nut } from './room/furniture.ts';
import { LOOKS } from './room/looks.ts';
import { CAR_AT, parts } from './room/parts.ts';
import { dice } from '../world/corner/shape.ts';
import type { Shape } from '../world/corner/shape.ts';

const FOLDER = 'bench/light/';
const LIGHTS = Object.keys(DAYLIGHT) as DaylightName[];

const MARKS: Record<string, FreeCam> = {
  wide: { p: [1.72, 1.58, -2.12], t: [-0.42, 0.98, 1.1], fov: 62 },
  bench: { p: [-1.28, 1.52, -0.42], t: [-2.75, 1.08, -0.56], fov: 58 },
  close: { p: [-0.52, 1.12, 0.12], t: [0.62, 0.66, 1.0], fov: 40 },
  door: { p: [-1.7, 1.55, -1.6], t: [0.95, 1.0, 2.2], fov: 58 },
  street: { p: [2.5, 1.6, 7.4], t: [0.55, 1.15, 2.4], fov: 46 },
};
/** Where eyes can be: in the room, a step away from the bench and the walls, and on the street before the door. */
const EYES = { low: [-2.25, 0.3, -2.25], high: [2.75, 2.4, 8.5] } as const;

/** Close enough for the background to go out of focus. */
const LEANING = new Set(['close', ...CRAFT_NAMES]);

/** Darkens the corners as the baker found them (room/bake.ts). */
async function darken(shapes: readonly Shape[]): Promise<void> {
  const open = new Uint8Array(await (await loadFile(`${FOLDER}room.bin`)).arrayBuffer());
  const needed = shapes.reduce((sum, shape) => sum + shape.count, 0);
  if (open.length !== needed) throw new Error(`The light was baked for ${open.length} vertices, now there are ${needed}. Run src/bench/room/bake.ts again.`);
  let at = 0;
  for (const shape of shapes) for (let i = 0; i < shape.count; i++) shape.mask[i * 4] = (open[at++] as number) / 255;
}

async function build(stage: Stage): Promise<{ named: Map<string, Object3D>; shine: (light: Daylight) => void }> {
  const { materials, book } = stage;
  const all = parts();
  const [baked, ink] = await Promise.all([loadBaked(stage.pictures, FOLDER, 'room'), stage.pictures.grey('assets/tex/decal/marks.webp'), darken(all.shaded)]);
  const lightmap = baked.maps.get('room');
  if (baked.volume === null || lightmap === undefined) throw new Error(`${FOLDER}room.json lacks the volume or the map`);

  const room = new Place('room', {
    // Only front and back open to the street, so only there the light of the room fades out.
    low: [-ROOM.x - 1, -1, -ROOM.z - ROOM.wall], high: [ROOM.x + 1, ROOM.height + 1, ROOM.z + ROOM.wall], fade: 0.7,
    mirrorAt: [0.2, 1.25, 0.1], mirrorBox: [[-ROOM.x, 0, -ROOM.z], [ROOM.x, ROOM.height, ROOM.z]],
  }, baked.volume);
  stage.outside.mirrorAt.set(0.7, 1.5, 5.4);
  stage.outside.mirrorBox[0].set(-9, 0, 2.8);
  stage.outside.mirrorBox[1].set(9, 12, 11.2);
  stage.room = room;
  stage.shadows.focus(new Vector3(0.6, 1.0, 2.6), 7.2, 26);

  const regions = new Regions(
    [{ name: 'room', low: [-ROOM.x, -1, -ROOM.z], high: [ROOM.x, 4, ROOM.z] }, { name: 'street', low: [-60, -1, ROOM.z], high: [60, 60, 60] }],
    [{ between: ['room', 'street'], low: [DOOR.left, 0, ROOM.z], high: [DOOR.right, DOOR.height, ROOM.z + ROOM.wall] },
      { between: ['room', 'street'], low: [WINDOW.left, WINDOW.low, -ROOM.z - ROOM.wall], high: [WINDOW.right, WINDOW.high, -ROOM.z] }],
  );
  stage.regions = regions;

  const named = new Map<string, Object3D>();
  const still = (name: string, geometry: BufferGeometry, material: Mesh['material'], region: string | null, part = { casts: true, still: true, mirrored: true }): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    named.set(name, mesh);
    stage.join(mesh, part);
    if (region !== null) regions.put(region, mesh);
    return mesh;
  };
  const clear = { casts: false, still: true, mirrored: false };
  // Reflections are too coarse for small things, and are drawn faster without them.
  const small = { casts: true, still: true, mirrored: false };
  // Walls, floor and roof stay whole: the sun comes from behind them.
  const inside = all.inside.map(({ shape }) => ({ shape, size: shape.spread })).map(({ shape, size }) => ({ shape: size > 8 ? shape : shape.seenFrom(EYES.low, EYES.high), size }));
  const pick = (big: boolean) => mergeStill(inside.filter(({ size }) => size > 1.3 === big).map(({ shape }) => ({ geometry: shape.geometry() })), book);
  const lit = materials.set({ lightmap });
  still('room', pick(true), lit, 'room');
  still('things', pick(false), lit, 'room', small);
  still('samples', all.rack.seenFrom(EYES.low, EYES.high).geometry(), materials.set({ still: true }), 'room', small);
  const street = materials.set({ still: true });
  still('street', all.outside.seenFrom(EYES.low, EYES.high).geometry(), street, 'street');
  const marks = mergeStill(all.marks.map(({ shape }) => ({ geometry: shape.geometry() })), book);
  marks.setAttribute('ink', new BufferAttribute(new Float32Array(all.marks.flatMap(({ ink }) => ink)), 2));
  still('marks', marks, materials.decal({ ink, lightmap }), 'room', { casts: false, still: true, mirrored: false });
  const tubes = materials.set();
  const coals = materials.set();
  still('tubes', all.tubes.geometry(), tubes, 'room', { casts: false, still: true, mirrored: true });
  still('coals', all.coals.geometry(), coals, 'room', { casts: false, still: true, mirrored: true });
  still('panes', all.panes.geometry(), materials.glass({ tint: 0.1, clean: 0.55 }), 'room', clear);
  still('tea', all.tea.geometry(), materials.liquid({ murk: 1.3, stir: 0.03 }), 'room', clear);

  // A dish of nuts in one call, each its own shade.
  const nuts = new Many(nut().geometry(), materials.set(), 48, book);
  const r = dice(7);
  for (let i = 0; i < 48; i++) {
    const [a, away] = [i * 2.4, DISH.radius * 0.72 * Math.sqrt(r())];
    const lies = i < 30 || r() < 0.4;
    const pose = new Object3D();
    pose.position.set(DISH.x + Math.cos(a) * away, i < 30 ? 0.0115 : 0.02, DISH.z + Math.sin(a) * away);
    pose.rotation.set(lies ? (r() - 0.5) * 0.3 : 1.2 + r(), r() * 6, (r() - 0.5) * 0.4);
    pose.updateMatrix();
    nuts.put(pose.matrix, { paint_a: i % 7 === 0 ? 'brass' : i % 3 === 0 ? 'iron' : i % 3 === 1 ? 'steel' : 'zinc' });
  }
  nuts.name = 'nuts';
  named.set('nuts', nuts);
  stage.join(nuts, { still: true });
  regions.put('room', nuts);

  const car = new Object3D();
  car.add(
    new Mesh(all.car.body.geometry(), materials.set({ slots: { paint_a: 'red', paint_b: 'cream' }, grime: { dust: 0.16 } })),
    new Mesh(all.car.glass.geometry(), materials.glass({ tint: 0.3, clean: 0.8 })));
  car.position.set(CAR_AT.x, 0, CAR_AT.z);
  car.rotation.y = (CAR_AT.turn * Math.PI) / 180;
  car.name = 'car';
  named.set('car', car);
  stage.join(car);
  car.children[1]?.layers.disable(1);
  stage.shades.add({ object: car, at: [0, 0.56, 0], half: [0.36, 0, 1.36], radius: 0.46, strength: 0.96 });

  all.samples.forEach(({ name, at }) => {
    const mark = new Object3D();
    mark.position.set(...at);
    stage.scene.add(mark);
    named.set(name, mark);
    MARKS[name] = { p: [at[0] + 0.4, at[1] + 0.1, at[2] + 0.06], t: [at[0], at[1] - 0.005, at[2]], fov: 30 };
  });
  const shine = (light: Daylight) => {
    tubes.glow = light.inside.tubes.strength * 6;
    street.glow = light.outside.tubes.strength * 9;
    coals.glow = light.inside.fire.strength * 5;
  };
  return { named, shine };
}

async function boot(canvas: HTMLCanvasElement, loop: Loop): Promise<void> {
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const { camera } = stage;
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  window.addEventListener('resize', fit);
  fit();
  const place = cameraMarks(camera, MARKS);
  const [{ named, shine }] = await Promise.all([build(stage), stage.load()]);
  stage.moving = false;

  const known = <T extends string>(names: readonly T[], kind: string, wanted: string): T => {
    if (!(names as readonly string[]).includes(wanted)) throw new Error(`There is no ${kind} "${wanted}", only ${names.join(', ')}`);
    return wanted as T;
  };
  const light = (now: Daylight) => {
    stage.light = now;
    shine(now);
  };
  let from: Daylight = DAYLIGHT.noon;
  let to: Daylight = DAYLIGHT.noon;
  let turned = 1;
  const lightNow = (name: string) => {
    from = to = DAYLIGHT[known(LIGHTS, 'light', name)];
    turned = 1;
    stage.lamp.on = name === 'lamp';
    light(to);
    stage.blink();
    stage.settle();
  };
  const cam = (where: string | FreeCam) => {
    place(where);
    const mark = typeof where === 'string' ? MARKS[where] : where;
    stage.lens.lean = typeof where === 'string' && LEANING.has(where) ? 1 : 0;
    stage.blink();
    if (mark !== undefined) stage.lens.focus = Math.hypot(...mark.p.map((c, i) => c - (mark.t[i] as number)));
  };
  // Scripts wait for what these return, players for nothing.
  const quality = (name: string): Promise<void> => {
    const changing = stage.setQuality(known(QUALITIES, 'quality', name)).then(() => stage.settle());
    whenReady(changing, `quality ${name}`);
    return changing;
  };
  const look = (name: string): Promise<void> => {
    const wanted = LOOKS[name];
    if (wanted === undefined) throw new Error(`There is no look "${name}", only ${Object.keys(LOOKS).join(', ')}`);
    const changing = stage.setLook(wanted).then(() => stage.settle());
    whenReady(changing, `look ${name}`);
    return changing;
  };
  cam('wide');
  lightNow('noon');
  /** Makes everything that can move do so, to see what the worst frame costs. */
  let busy = false;
  let time = 0;

  // ---- Looking around, for people
  let drag = false;
  canvas.addEventListener('pointerdown', (event) => {
    drag = true;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', () => { drag = false; });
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
    const wanted = LIGHTS[Number(event.key) - 1];
    if (wanted !== undefined) {
      from = stage.light;
      to = DAYLIGHT[wanted];
      turned = 0;
      stage.lamp.on = wanted === 'lamp';
    }
    if (event.code === 'KeyL') look(stage.look.name === 'ink' ? 'film' : 'ink');
    if (event.code === 'KeyQ') quality(QUALITIES[(QUALITIES.indexOf(stage.quality) + 1) % QUALITIES.length] as QualityName);
  });
  const step = new Vector3();
  loop.on('sim', (dt) => {
    step.set(Number(held.has('KeyD')) - Number(held.has('KeyA')), 0, Number(held.has('KeyS')) - Number(held.has('KeyW')));
    if (step.lengthSq() > 0) camera.position.add(step.applyQuaternion(camera.quaternion).setY(0).normalize().multiplyScalar(dt * 1.6));
    if (turned < 1) {
      turned = Math.min(1, turned + dt / 2.5);
      light(mixDaylight(from, to, turned * turned * (3 - 2 * turned)));
    }
  });
  loop.on('view', () => {
    // Held in the right hand, a little below the eye.
    stage.lamp.at.set(0.26, -0.2, -0.1).applyQuaternion(camera.quaternion).add(camera.position);
    stage.lamp.to.set(-0.09 + (busy ? Math.sin(time * 5) * 0.2 : 0), 0.02, -1).applyQuaternion(camera.quaternion).normalize();
  });
  loop.on('render', (dt) => {
    time += dt;
    stage.moving = busy;
    stage.draw(dt);
  });

  provide({
    state: () => ({ light: LIGHTS.find((name) => DAYLIGHT[name] === to), quality: stage.quality, look: stage.look.name, materials: stage.materials.count }),
    cam, light: lightNow, quality,
    send: (what: unknown) => {
      const { look: name, busy: wanted } = what as { look?: string; busy?: boolean };
      if (wanted !== undefined) busy = wanted;
      else if (name === undefined) throw new Error('This page only knows { "look": "plain" or "ink" } and { "busy": true or false }');
      return name === undefined ? undefined : look(name);
    },
    look: counters(stage.renderer, loop),
    text: () => 'A dark workshop with samples of every material on the bench and a red car in the door.',
    hit: screenHit(camera, canvas, (name) => named.get(name)),
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('room.html has no canvas with the id "view"');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, loop), 'the room');
loop.start();
