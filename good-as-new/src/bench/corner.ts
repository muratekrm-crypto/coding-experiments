/**
 * The corner of the shop that the look of the game is chosen by: room, Keklik, engine, Sabri, hand,
 * cameras and light. It says nothing about the look and nobody acts in it: that is up to the pages
 * that use it (docs/tasks/0.09.md).
 *
 *     const corner = await buildCorner(stage);       // after or beside stage.load()
 *     corner.light('evening');
 *     corner.cam('bay');
 *     corner.run(dt, 13);                            // the engine turns 13 times a second
 *
 * Things to move: `corner.sabri`, `corner.hand`, `corner.body`, `corner.bay` are models with
 * `find` and `pose`; `corner.lamps` are what glows.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { FreeCam } from '../test/api.ts';
import { Bunch } from '../world/render/bunch.ts';
import { Sight } from '../world/render/detail.ts';
import type { SceneMaterial } from '../world/render/materials.ts';
import { mergeStill } from '../world/render/merge.ts';
import { Models, Seams } from '../world/render/model.ts';
import type { Model, PackPart } from '../world/render/model.ts';
import { Place, loadBaked } from '../world/render/place.ts';
import { CASTS_STILL } from '../world/render/shadows.ts';
import { Regions } from '../world/render/regions.ts';
import type { Stage } from '../world/render/stage.ts';
import { craftIndex } from '../world/render/vertex.ts';
import { Belt } from './corner/belt.ts';
import type { Pulley } from './corner/belt.ts';
import { LIGHTS, LIGHT_NAMES } from './corner/lights.ts';
import type { LightName } from './corner/lights.ts';
import { layMarks } from './corner/marks.ts';
import { street } from './corner/street.ts';
import { block } from './room/shape.ts';

export { LIGHTS, LIGHT_NAMES };
export type { LightName };

/** The room of 0.08c, in the coordinates of docs/shop.md. */
const ROOM = { left: -2.6, right: 2.9, back: -5.2, front: 5, wall: 0.28, top: 4 };
const DOOR = { left: -1.9, right: 1.5, top: 3.2 };

export const CAMERAS = {
  wide: { p: [-1.9, 1.55, -4.6], t: [0.5, 0.95, 0.2], fov: 60 },
  bay: { p: [0.1, 1.55, -2.75], t: [0, 0.72, -1.45], fov: 50 },
  man: { p: [0.7, 1.35, -0.9], t: [1.95, 1.05, 0.75], fov: 45 },
} as const satisfies Record<string, FreeCam>;
export type CameraName = keyof typeof CAMERAS;

/** He looks over to the engine; turned like this, his own dock `man` is the camera of the same name. */
const SABRI = { at: [1.9, 0, 0.6], turn: 25.2 } as const;
/** Where the player's hand is, seen from the eye, while they work in the bay. */
const HAND = { at: [0.25, -0.16, -0.5], turn: [0.45, 0.42, 0.15] } as const;
/** The wandering lamp: by day it lies beside the pit, in the evening it hangs under the bonnet. */
const LAMP = { at: [0.2, 1.27, -1.05], to: [-0.12, 0.62, -1.38] } as const;

/** Glass that gives light, by its name in the pack, with how bright its component makes it. */
const LAMPS = { 'tube-light-lit': ['tubes', 9], 'bare-bulb-glass': ['fire', 14], 'bench-lamp-bulb': ['fire', 14] } as const;

const LIGHT = 'assets/light/';
/** The pack's puddles have a hard edge: marks.ts has soft ones. */
const HIDDEN: ReadonlySet<string> = new Set(['floor-spills']);

export interface Corner {
  readonly models: Models;
  /** Both hang on `car`. */
  readonly body: Model;
  readonly bay: Model;
  readonly car: Object3D;
  readonly sabri: Model;
  /** Follows the camera as long as it is visible. */
  readonly hand: Model;
  /** Meshes of the still set, by region, and the glowing glass by its name in the pack. */
  readonly still: ReadonlyMap<string, Mesh<BufferGeometry, SceneMaterial>>;
  /** Any of it by name, for scripts. */
  find(name: string): Object3D | undefined;
  light(name: LightName): void;
  cam(name: CameraName | FreeCam): void;
  /** Lets the engine turn for `dt` seconds. */
  run(dt: number, turnsPerSecond: number): void;
  /** Once per frame before `stage.draw`. */
  update(): void;
}

/**
 * Packs paint shade and dirt into the points of walls and floor, metres apart. Baked light does the
 * shade better, so only a breath of both is left on the big faces.
 */
function cleaned(part: PackPart): PackPart {
  const big = [craftIndex('plaster'), craftIndex('concrete')];
  const mat = part.geometry.getAttribute('mat');
  const mask = (part.geometry.getAttribute('mask') as BufferAttribute).clone();
  for (let i = 0; i < mask.count; i++) {
    if (!big.includes(mat.getX(i))) continue;
    mask.setXYZW(i, 1 - (1 - mask.getX(i)) * 0.25, mask.getY(i), mask.getZ(i) * 0.3, mask.getW(i) * 0.3);
  }
  const geometry = new BufferGeometry();
  for (const [name, attribute] of Object.entries(part.geometry.attributes)) geometry.setAttribute(name, attribute);
  return { ...part, geometry: geometry.setAttribute('mask', mask).setIndex(part.geometry.index) };
}

/** Plates behind the walls, over the roof and round the door. */
function shell(): BufferGeometry {
  const [l, r, b, f, t] = [ROOM.left - 0.09, ROOM.right + 0.09, ROOM.back - 0.09, ROOM.front + 0.12, ROOM.top + 0.12];
  const plates: readonly (readonly [number, number, number, number, number, number])[] = [
    [l, -1.5, b, l + 0.03, t, f], [r - 0.03, -1.5, b, r, t, f], [l, -1.5, b, r, t, b + 0.03], [l, t, b, r, t + 0.03, f + 0.1],
    [l, 0, f, DOOR.left - 0.06, t, f + 0.03], [DOOR.right + 0.06, 0, f, r, t, f + 0.03], [l, DOOR.top + 0.06, f, r, t, f + 0.03],
    [l, -1.5, f, r, -0.08, f + 0.03],
  ];
  const boxes = plates.map(([x0, y0, z0, x1, y1, z1]) => new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  return mergeGeometries(boxes);
}

export async function buildCorner(stage: Stage): Promise<Corner> {
  const { materials, book } = stage;
  const models = new Models(materials, book);
  const [room, bodyMould, bayMould, sabriMould, handMould, baked, seams, ink] = await Promise.all([
    models.load('corner_room'), models.load('keklik_body'), models.load('keklik_bay'), models.load('sabri_first'), models.load('hand_first'),
    loadBaked(stage.pictures, LIGHT, 'corner'), Seams.load(LIGHT, 'corner'), stage.pictures.grey('assets/tex/decal/marks.webp'),
  ]);
  const lightmap = baked.maps.get('corner');
  if (baked.volume === null || lightmap === undefined) throw new Error(`${LIGHT}corner.json lacks the volume or the map`);

  stage.room = new Place('corner', {
    // Only the front opens to the street: the light of the room gives way within the thickness of that wall.
    low: [ROOM.left - 1, -2.5, ROOM.back - 1], high: [ROOM.right + 1, ROOM.top + 1, ROOM.front + ROOM.wall], fade: 0.3,
    // What the half open shutter leaves of the door.
    opening: { left: DOOR.left, right: DOOR.right, bottom: 0, top: 2.35, z: ROOM.front + ROOM.wall },
    mirrorAt: [-0.3, 1.45, -2.4], mirrorBox: [[ROOM.left, 0, ROOM.back], [ROOM.right, ROOM.top, ROOM.front]],
  }, baked.volume);
  stage.outside.mirrorAt.set(-0.2, 1.5, 7.2);
  stage.outside.mirrorBox[0].set(-12, 0, ROOM.front);
  stage.outside.mirrorBox[1].set(12, 12, 19.8);
  stage.shadows.focus(new Vector3(0, 1.2, 0.8), 6.6, 26);
  const regions = new Regions(
    [{ name: 'room', low: [ROOM.left, -2, ROOM.back], high: [ROOM.right, ROOM.top + 0.5, ROOM.front] }, { name: 'street', low: [-60, -1, ROOM.front], high: [60, 60, 60] }],
    [{ between: ['room', 'street'], low: [DOOR.left, 0, ROOM.front], high: [DOOR.right, DOOR.top, ROOM.front + ROOM.wall] }],
  );
  stage.regions = regions;

  // ---- What stands still
  const still = new Map<string, Mesh<BufferGeometry, SceneMaterial>>();
  const put = (name: string, what: BufferGeometry | Bunch, material: SceneMaterial, region: string, { casts = true, mirrored = true } = {}): void => {
    const mesh = what instanceof Bunch ? what : new Mesh(what, material);
    mesh.name = name;
    still.set(name, mesh);
    stage.join(mesh, { casts, mirrored, still: true });
    regions.put(region, mesh);
  };
  const { lit, rest } = seams.sort(room.still((name) => !(name in LAMPS) && !HIDDEN.has(name)));
  const isYard = ({ name }: PackPart) => name === 'yard';
  const light = materials.set({ lightmap });
  put('room', mergeStill(lit.filter((part) => !isYard(part)).map(cleaned), book), light, 'room');
  put('yard', mergeStill(lit.filter(isYard), book), materials.set({ still: true }), 'street');
  put('street', street(), materials.set({ still: true }), 'street', { casts: false });
  // The drain of the pack has no bottom: through its grid one would see the sky below.
  const sump = { levels: [{ error: 0, geometry: block(1.3, 0.05, 1.3, { round: 0, bow: 0 }).at(1.1, -0.16, -3.3).of('concrete', 'soot').geometry() }] };
  // What has its light in the map has to keep its shape. All else may be coarser where it is far away.
  const loose = rest.map(({ node, matrix, slots }) => ({ levels: room.levels(node), ...(matrix && { matrix }), ...(slots && { slots }) }));
  const things = new Bunch([...loose, sump], book, materials.set({ still: true }));
  put('things', things, things.material, 'room', { mirrored: false });
  put('marks', layMarks(lit, seams, book), materials.decal({ ink, lightmap }), 'room', { casts: false });
  for (const name of Object.keys(LAMPS)) put(name, mergeStill(room.still((n) => n === name), book), materials.set(), 'room', { casts: false });

  // Walls and roof of the pack are a skin seen from inside: this keeps the sun from shining through the joints.
  const back = new Mesh(shell(), light);
  stage.join(back, { still: true });
  back.layers.disable(0);

  // Panes, jars, the tea on the tray. The milky roof keeps the sun out, small glass lets it through.
  const panes = room.make();
  panes.name = 'panes';
  const glass = new Set(room.pack.nodes.filter(({ draw }) => draw !== 'set').map(({ name }) => name));
  for (const { name } of room.pack.nodes) if (!glass.has(name)) panes.meshOf(name)?.removeFromParent();
  stage.join(panes, { casts: false, still: true });
  panes.meshOf('roof-milky')?.layers.enable(1);
  regions.put('room', panes);

  // ---- What moves
  const car = new Object3D();
  car.name = 'car';
  const body = bodyMould.make({ slots: { paint_a: 'cream', paint_b: 'cream' }, grime: { dust: 0.05 } });
  const bay = bayMould.make({ slots: { paint_a: 'cream' }, grime: { dust: 0.03, oil: 0.05 } });
  body.bundle();
  const belt = new Belt(bay.meshOf('slot:belt') as Mesh, bay.props('slot:belt').pulleys as readonly Pulley[]);
  bay.bundle(['slot:belt']);
  car.add(body, bay);
  // It is parked: only fan and belt move, and nobody misses their shadows.
  stage.join(car, { still: true });
  for (const model of [body, bay]) {
    model.traverse((child) => {
      if (child instanceof Mesh && (child.material as SceneMaterial).kind !== 'set') child.layers.disable(CASTS_STILL);
    });
  }
  stage.shades.add({ object: car, at: [0, 0.6, 0.05], half: [0.36, 0, 1.44], radius: 0.46, strength: 0.96 });

  const sabri = sabriMould.make();
  sabri.position.set(...SABRI.at);
  sabri.rotation.y = (SABRI.turn * Math.PI) / 180;
  sabri.pose('calm');
  // Strong tea: a small glass of it is as dark as a hand's depth of water.
  (sabri.meshOf('tea.tea') as Mesh).material = materials.liquid({ murk: 14, stir: 0.03 });
  stage.join(sabri);
  stage.shades.add({ object: sabri, at: [0, 0.42, 0], half: [0, 0.22, 0.05], radius: 0.24 });

  const hand = handMould.make();
  hand.pose('grip');
  hand.visible = false;
  stage.join(hand);
  const inEye = new Matrix4().compose(new Vector3(...HAND.at), new Quaternion().setFromEuler(new Object3D().rotation.set(...HAND.turn)), new Vector3(1, 1, 1));

  const spin = (name: string, angle: number) => bay.find(name).rotateZ(angle);
  const pulleyOf = (slot: string) => (bay.props('slot:belt').pulleys as readonly Pulley[]).find((p) => p.slot === slot)?.r ?? 1;
  const [crank, pump, alternator] = [pulleyOf('crank_pulley'), pulleyOf('water_pump'), pulleyOf('alternator')];
  let time = 0;

  const lamp = stage.lamp;
  lamp.at.set(...LAMP.at);
  lamp.to.set(...LAMP.to).sub(lamp.at).normalize();

  const named = (name: string): Object3D | undefined => {
    for (const model of [bay, body, sabri, hand]) if (model.has(name)) return model.find(name);
    return still.get(name) ?? stage.scene.getObjectByName(name);
  };

  const update = () => {
    const { camera } = stage;
    camera.updateMatrixWorld();
    if (hand.visible) new Matrix4().multiplyMatrices(camera.matrixWorld, inEye).decompose(hand.position, hand.quaternion, hand.scale);
    stage.scene.updateMatrixWorld();
    const { height } = stage.renderer.domElement;
    for (const model of [body, bay, sabri, hand]) model.refine(camera, height, stage.quality);
    things.refine(new Sight(camera, height, stage.quality));
  };

  return {
    models, body, bay, car, sabri, hand, still, find: named,
    light(name) {
      const light = LIGHTS[name];
      stage.light = light;
      for (const [glass, [component, power]] of Object.entries(LAMPS)) {
        (still.get(glass) as Mesh<BufferGeometry, SceneMaterial>).material.glow = light.inside[component].strength * power;
      }
      Object.assign(lamp, { on: name === 'evening' || name === 'lamp', colour: '#ffcf96', strength: 1.5, angle: 1.05, reach: 5 });
      stage.blink();
      stage.settle();
    },
    cam(name) {
      const { p, t, fov }: FreeCam = typeof name === 'string' ? CAMERAS[name] : name;
      stage.camera.position.set(...p);
      stage.camera.lookAt(...t);
      stage.camera.fov = fov;
      stage.camera.updateProjectionMatrix();
      hand.visible = name === 'bay';
      stage.lens.lean = { wide: 0, bay: 0.35, man: 0.5 }[name as CameraName] ?? 0;
      stage.lens.focus = Math.hypot(...p.map((c, i) => c - (t[i] as number)));
      stage.blink();
      update();
    },
    run(dt, turnsPerSecond) {
      time += dt;
      const turn = -turnsPerSecond * dt * 2 * Math.PI;
      spin('crank_pulley', turn);
      spin('pump_pulley', (turn * crank) / pump);
      spin('slot:fan', (turn * crank) / pump);
      spin('alternator_pulley', (turn * crank) / alternator);
      bay.find('slot:rotor').rotateY(turn / 2);
      belt.run(turn * crank, turnsPerSecond > 0 ? 0.0012 : 0, time);
    },
    update,
  };
}
