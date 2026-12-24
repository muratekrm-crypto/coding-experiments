/**
 * Lantern Street and the harbour: everything one sees out of doors but our own house. It is built once from
 * data/specs/street.json, and again when a place of the town wakes up.
 */
import { BufferAttribute, BufferGeometry, Mesh, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { rooms, street as plan, town } from '../../data/index';
import type { PlaceId, TownHouse } from '../../data/types';
import type { Feet } from '../feet';
import type { Rgb } from '../lamps';
import { inkNumber } from '../material/inks';
import { LAMPS, type Materials } from '../material/materials';
import type { PassHook } from '../passes';
import type { Solids } from '../solids/solids';
import { buildGround } from './ground';
import { buildHarbour } from './harbour';
import { buildAlley, buildHill } from './hill';
import { buildHouse, isAcross, type HouseOptions } from './houses';
import { CREST } from './lie';
import { buildLoose } from './loose';
import type { LitPane } from './parts';
import { stampFrom } from './stamps';
import { createThings } from './things';
import { buildWay } from './ways';
import type { WideLight } from './windows';
import { Writer } from './writer';
import { nth } from './nth';

export interface Street {
  /** Wakes these places: their boards come down, their lamps burn. Cheap when nothing has changed. */
  wake(places: ReadonlySet<PlaceId>): void;
  /**
   * One picture further: `strength` is that of lamps now, 0 by day; `time` in seconds moves what moves out there; `windows`
   * are those of ours that are lit. `isQuiet`: nobody will come to us any more today, and the cat knows.
   */
  follow(now: { hour: number; strength: number; time: number; eye: PerspectiveCamera; isQuiet: boolean; windows: readonly WideLight[]; signs: readonly WideLight[] }): void;
  readonly triangles: number;
  dispose(): void;
}

export interface StreetOptions {
  materials: Materials;
  world: Scene;
  casters: Scene;
  passes: Set<PassHook>;
  solids: Solids;
  feet: Feet;
}

/** One mesh: what lies near each other is drawn together, and left out together when nobody looks there. */
interface Part {
  name: string;
  writer: Writer;
  lit: LitPane[];
  across: boolean;
  /** Whether it stops the sun. */
  casts: boolean;
}

export function createStreet({ materials, world, casters, passes, solids, feet }: StreetOptions): Street {
  const { shapes } = solids;
  const things = createThings(solids, feet);
  const look = { value: [0, 0, 1, 0] };
  const plain = materials.get({}, { uLook: look });
  const across = materials.get({ across: true }, { uLook: look });
  const depth = materials.get({ depth: true });
  let meshes: { name: string; mesh: Mesh<BufferGeometry>; lit: (LitPane & { isOn: boolean })[] }[] = [];
  let awake: ReadonlySet<PlaceId> = new Set();
  let shadows: Mesh<BufferGeometry>[] = [];
  let triangles = 0;
  const from = new Vector3();

  /** The far fronts throw their shadows only on themselves: for the rest of the world the sun looks over them. */
  const hook: PassHook = (camera, pass) => {
    if (pass === 'eye' || pass === 'mirror') {
      from.setFromMatrixPosition(camera.matrixWorld);
      for (const { mesh, name } of meshes) mesh.visible = !isHidden(name, from) && (pass === 'eye' || !isTooFarToMirror(name));
      return;
    }
    for (const mesh of shadows) mesh.visible = (pass === 'across') === (mesh.name === 'street far shadow');
  };
  passes.add(hook);

  function build(): void {
    clear();
    const parts = buildStreet(awake, (shape, isFar) => stampFrom(shapes, shape, isFar));
    for (const { name, writer, lit, across: isFar } of parts) {
      if (writer.triangles === 0) continue;
      const geometry = writer.build();
      const mesh = new Mesh(geometry, isFar ? across : plain);
      mesh.name = `street ${name}`;
      mesh.matrixAutoUpdate = false;
      world.add(mesh);
      meshes.push({ name, mesh, lit: lit.map((pane) => ({ ...pane, isOn: false })) });
      triangles += writer.triangles;
    }
    for (const isFar of [false, true]) {
      const casting = new Set(parts.filter((part) => part.casts && part.across === isFar).map(({ name }) => name));
      const shadow = new Mesh(outlineOf(meshes.filter(({ name }) => casting.has(name)).map(({ mesh }) => mesh.geometry)), depth);
      shadow.name = isFar ? 'street far shadow' : 'street shadow';
      shadow.matrixAutoUpdate = false;
      shadow.frustumCulled = false;
      casters.add(shadow);
      shadows.push(shadow);
    }
  }

  function clear(): void {
    for (const { mesh } of meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    for (const mesh of shadows) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    meshes = [];
    shadows = [];
    triangles = 0;
  }

  build();

  return {
    wake(places) {
      if (places.size === awake.size && [...places].every((place) => awake.has(place))) return;
      awake = new Set(places);
      build();
    },
    follow({ hour, strength, time, eye, isQuiet, windows, signs }) {
      look.value[1] = strength * 0.85;
      for (const { mesh, lit } of meshes) for (const pane of lit) turn(mesh.geometry, pane, strength > 0.02 && hour >= pane.hours[0] && hour < pane.hours[1]);
      const burns = (index: number) => nth(town.lamps, index).place === 'shop' || awake.has(nth(town.lamps, index).place as PlaceId);
      things.follow(time, hour, strength, burns, eye, isQuiet);
      const { uLampCount, uLamps, uWet } = materials.uniforms;
      uWet.value = dewAt(hour);
      let count = 0;
      const shine = (x: number, y: number, z: number, half: number, [r, g, b]: Rgb, kind: number) => {
        if (count === LAMPS) return;
        uLamps.value.set([x, y, z, half, r * strength, g * strength, b * strength, kind], count * 8);
        count++;
      };
      if (strength > 0.01) {
        for (const { x, y, z, half } of windows) shine(x, y, z, half, THROUGH_GLASS, 1);
        for (const { x, y, z, half } of signs) shine(x, y, z, half, SIGN, 0);
        things.flames.forEach(({ x, y, z }, index) => {
          if (burns(index)) shine(x, y, z, 0, GLOW, 0);
        });
      }
      uLampCount.value = count;
    },
    get triangles() {
      return triangles;
    },
    dispose() {
      things.dispose();
      passes.delete(hook);
      clear();
      plain.dispose();
      across.dispose();
      depth.dispose();
    },
  };
}

/** The light of a street lamp: gas that has been turned to electricity. */
const GLOW: Rgb = [13, 7.6, 3.1];
/** And what comes out of a shop window, for each square metre in front of it. */
const THROUGH_GLASS: Rgb = [5.2, 3.8, 2.1];
/** The lamps over the name of a shop shine on its board; what is left falls on the pavement. */
const SIGN: Rgb = [3.4, 2.3, 1.15];

/** In the evening the air from the sea lies down on the stones and makes them shine; the sun takes it away again. */
function dewAt(hour: number): number {
  const rise = Math.min(1, Math.max(0, (hour - 18.5) / 2.2));
  const fall = Math.min(1, Math.max(0, (8.5 - hour) / 2));
  return 0.62 * (hour > 12 ? rise : fall);
}
/** What cloth and glass look like when there is a lamp behind them. */
const WARM = { cloth: inkNumber('apricot'), glass: inkNumber('lamp') };

const old = new WeakMap<BufferGeometry, Int16Array>();

/** Lights a window or puts it out, by rewriting what its points say about themselves. */
function turn(geometry: BufferGeometry, pane: LitPane & { isOn: boolean }, isOn: boolean): void {
  if (pane.isOn === isOn) return;
  pane.isOn = isOn;
  const [mat, inks] = [geometry.getAttribute('mat') as BufferAttribute, geometry.getAttribute('iInks') as BufferAttribute];
  let before = old.get(geometry);
  if (!before) old.set(geometry, (before = (inks.array as Int16Array).slice()));
  for (let i = pane.first; i < pane.last; i++) {
    const flags = mat.getW(i);
    mat.setW(i, isOn ? flags | 2 : flags & ~2);
    // The first sheet is the dark room itself.
    const isGlass = i - pane.first < 4;
    inks.setX(i, isOn ? (isGlass ? WARM.glass : WARM.cloth) : nth(before, i * 4));
  }
  for (const attribute of [mat, inks]) {
    attribute.addUpdateRange(pane.first * 4, (pane.last - pane.first) * 4);
    attribute.needsUpdate = true;
  }
}

/** Several meshes as one without their looks: all that the sun has to know. */
export function outlineOf(geometries: readonly BufferGeometry[]): BufferGeometry {
  const count = geometries.reduce((sum, geometry) => sum + geometry.getAttribute('position').count, 0);
  const position = new Float32Array(count * 3);
  const corners: number[] = [];
  let first = 0;
  for (const geometry of geometries) {
    const points = geometry.getAttribute('position');
    position.set(points.array, first * 3);
    for (const corner of geometry.getIndex()?.array ?? []) corners.push(first + corner);
    first += points.count;
  }
  const outline = new BufferGeometry();
  outline.setAttribute('position', new BufferAttribute(position, 3));
  outline.setIndex(corners);
  return outline;
}

const LANE: ReadonlySet<TownHouse['row']> = new Set(['lane', 'backs', 'lane_end']);

/** Parts that cannot be seen from here, though they lie in front of the camera: our own house stands before them. */
export function isHidden(part: string, { x, z }: { x: number; z: number }): boolean {
  const corner = plan.sideStreet[0];
  const isBeforeYard = z > rooms.get('back').z[0];
  // From within the house one does not see the row it stands in.
  if (part === 'near left') return isBeforeYard && z < plan.pavement[0] && x > 0 && x < corner;
  // The lane behind it shows only down the side street, from two metres before the corner on.
  if (part === 'lane') return isBeforeYard && x < corner - 2;
  return false;
}

const FAR_OFF: ReadonlySet<string> = new Set(['harbour', 'town', 'hill', 'lane']);

/** Polished things show a tiny picture of what is around them. What stands down by the water would not fill a pixel of it. */
export function isTooFarToMirror(part: string): boolean {
  return FAR_OFF.has(part);
}

/** All of it as numbers, also for the tests. */
export function buildStreet(awake: ReadonlySet<PlaceId>, stampOf: HouseOptions['stampOf']): Part[] {
  const part = (name: string, isFar = false, casts = true): Part => ({ name, writer: new Writer(), lit: [], across: isFar, casts });
  const parts = {
    far: part('far', true),
    far_right: part('far right', true),
    far_left: part('far left', true),
    hill: part('hill', true),
    near_left: part('near left'),
    near_right: part('near right'),
    lane: part('lane', false, false),
    ground: part('ground', false, false),
    harbour: part('harbour', false, false),
    town: part('town', true, false),
  };
  const place = (house: TownHouse): Part => {
    if (house.row === 'far') return house.x[1] <= CREST ? parts.far_left : house.x[0] < 5 ? parts.far : parts.far_right;
    if (isAcross(house)) return parts.hill;
    if (LANE.has(house.row)) return parts.lane;
    return house.row === 'near' && house.x[1] < plan.sideStreet[0] ? parts.near_left : parts.near_right;
  };
  for (const house of town.houses) {
    const { writer, lit } = place(house);
    buildHouse(writer, house, { isAwake: house.place !== undefined && awake.has(house.place), lit, stampOf });
  }
  for (const [id, { writer }] of [['left', parts.near_left], ['right', parts.near_right], ['far_left', parts.far], ['far_right', parts.far_right]] as const) buildWay(writer, id);
  buildGround(parts.ground.writer);
  buildLoose(parts.ground.writer);
  buildHarbour(parts.harbour.writer, awake);
  buildHill(parts.town.writer, parts.town.lit);
  buildAlley(parts.hill.writer);
  return Object.values(parts);
}
