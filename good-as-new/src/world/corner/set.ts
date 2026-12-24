/**
 * The corner of the shop where the first week happens: walls, door, yard, bench, everything that
 * lies about, and Sabri on his stool. In the coordinates of docs/shop.md. No car stands in it.
 *
 *     const corner = await buildSet(stage);          // after or beside stage.load()
 *     corner.light(DAYLIGHT.evening);
 *
 * Nobody acts in it: that is up to the scene.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Matrix4, Mesh, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { oneMouth } from '../people/one-mouth.ts';
import { toned } from '../people/puppet-skin.ts';
import { Bunch } from '../render/bunch.ts';
import type { Daylight } from '../render/daylight.ts';
import { Sight } from '../render/detail.ts';
import type { SceneMaterial } from '../render/materials.ts';
import { mergeStill } from '../render/merge.ts';
import { Models, Seams } from '../render/model.ts';
import type { Model, PackPart } from '../render/model.ts';
import { Place, loadBaked } from '../render/place.ts';
import { Regions } from '../render/regions.ts';
import type { Stage } from '../render/stage.ts';
import { craftIndex } from '../render/vertex.ts';
import { layMarks } from './marks.ts';
import { all, block } from './shape.ts';
import type { Shape } from './shape.ts';
import { street } from './street.ts';

export const ROOM = { left: -2.6, right: 2.9, back: -5.2, front: 5, wall: 0.28, top: 4 } as const;
export const DOOR = { left: -1.9, right: 1.5, top: 3.2 } as const;

/** He looks over to the engine. */
export const SABRI = { at: [1.9, 0, 0.6], turn: 25.2 } as const;

/** Glass that gives light, by its name in the pack, with how bright its component makes it. */
const LAMPS = { 'tube-light-lit': ['tubes', 9], 'bare-bulb-glass': ['fire', 14], 'bench-lamp-bulb': ['fire', 14] } as const;

const LIGHT = 'assets/light/';
/** The pack's puddles have a hard edge: marks.ts has soft ones. The name of the shop is painted on the street's side of the shutter only. */
const HIDDEN: ReadonlySet<string> = new Set(['floor-spills', 'shutter-sign']);

export interface CornerSet {
  readonly models: Models;
  readonly sabri: Model;
  /** The tea in his glass. */
  readonly tea: SceneMaterial;
  /** Meshes of the still set, by region, and the glowing glass by its name in the pack. */
  readonly still: ReadonlyMap<string, Mesh<BufferGeometry, SceneMaterial>>;
  /** Where something in the room stands, by its name in the pack. */
  at(name: string): Matrix4;
  light(light: Daylight): void;
  /** Once per frame, after the camera has moved: takes coarser copies where nobody can tell. */
  refine(): void;
}

export interface SetOptions {
  /** Called with a share from 0 to 1 while things arrive. */
  arrived?(share: number): void;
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

/**
 * The bead between the tiles and the plaster above them. In the pack both end at the same height and
 * no sharper than a trowel leaves them: up to nine millimetres of bright sky stood between the two,
 * a thin line along the wall, and once more in everything polished.
 */
function bead(): BufferGeometry {
  const [deep, low, high] = [0.05, 1.46, 1.511];
  const [l, r, b, f] = [ROOM.left - 0.0038, ROOM.right + 0.0038, ROOM.back - 0.0038, ROOM.front + 0.0038];
  const along = (x0: number, x1: number, z0: number, z1: number): Shape =>
    block(x1 - x0, high - low, z1 - z0, { round: 0.002, bow: 0 }).at((x0 + x1) / 2, (low + high) / 2, (z0 + z1) / 2).of('plaster', 'grey_warm');
  return all(
    along(l - deep, l, b, f), along(r, r + deep, b, f), along(l, r, b - deep, b),
    along(l, DOOR.left - 0.05, f, f + deep), along(DOOR.right + 0.05, r, f, f + deep),
  ).geometry();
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

export async function buildSet(stage: Stage, { arrived }: SetOptions = {}): Promise<CornerSet> {
  const { materials, book } = stage;
  const models = new Models(materials, book);
  let here = 0;
  const wanted = 5;
  const told = <T>(coming: Promise<T>): Promise<T> => coming.then((what) => {
    arrived?.(++here / wanted);
    return what;
  });
  const [room, sabriMould, baked, seams, ink] = await Promise.all([
    told(models.load('corner_room')), told(models.load('sabri_sits')),
    told(loadBaked(stage.pictures, LIGHT, 'corner')), told(Seams.load(LIGHT, 'corner')), told(stage.pictures.grey('assets/tex/decal/marks.webp')),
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
  put('bead', bead(), materials.set({ still: true }), 'room', { casts: false });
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

  // ---- Who sits there
  const sabri = sabriMould.make({ slots: toned(sabriMould) });
  sabri.position.set(...SABRI.at);
  sabri.rotation.y = (SABRI.turn * Math.PI) / 180;
  sabri.pose('calm');
  oneMouth(sabri);
  // Strong tea: a small glass of it is as dark as a hand's depth of water.
  const tea = materials.liquid({ murk: 14, stir: 0.03 });
  (sabri.meshOf('tea.tea') as Mesh).material = tea;
  stage.join(sabri);
  stage.shades.add({ object: sabri, at: [0, 0.42, 0], half: [0, 0.22, 0.05], radius: 0.24 });

  return {
    models, sabri, tea, still,
    at(name) {
      panes.updateMatrixWorld(true);
      return new Matrix4().copy(panes.find(name).matrixWorld);
    },
    light(light) {
      stage.light = light;
      for (const [glass, [component, power]] of Object.entries(LAMPS)) {
        (still.get(glass) as Mesh<BufferGeometry, SceneMaterial>).material.glow = light.inside[component].strength * power;
      }
    },
    refine() {
      const { camera, quality, renderer } = stage;
      sabri.refine(camera, renderer.domElement.height, quality);
      things.refine(new Sight(camera, renderer.domElement.height, quality));
    },
  };
}
