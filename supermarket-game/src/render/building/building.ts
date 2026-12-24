/** The building: made from rooms.json and the state of the shop, and made again whenever a room or a surface changes. */
import { Mesh, type BufferGeometry, type Scene } from 'three';
import { finishes, floors, fronts, rooms, walls, CEILING } from '../../data/index';
import { wallBlocks } from '../../data/plot';
import type { Outside, RoomId } from '../../data/types';
import { runsAlongX, type Span } from '../../shared/grid';
import type { ShopState } from '../../sim/state/shop';
import type { Materials } from '../material/materials';
import type { WayIn, WaysIn } from '../sun';
import type { Alphabet } from '../writing/alphabet';
import { buildCasement } from './casement';
import { buildDoor, buildFronts, type Shell } from './front';
import { blockAt, gapsOf, isOutside, sidesOf, type House, type OurRoom } from './house';
import { MeshBuilder } from './mesh';
import { coverRoofs } from './outside';
import { buildPassage, buildRoom } from './rooms';
import { RECESS } from './shopfront';
import { buildWindow } from './window';
import { buildYard } from './yard';

export interface Building {
  /** Builds again if a room was bought or a surface changed, and says so. Cheap when nothing has. */
  follow(shop: ShopState): boolean;
  /** How strongly the lamps of the house shine on its front, and the one behind the curtain upstairs, 0 to 1. */
  setLamps(brightness: number, upstairs?: number): void;
  /** As it was last built. */
  readonly house: House;
  dispose(): void;
}

export interface BuildingOptions {
  materials: Materials;
  world: Scene;
  casters: Scene;
  /** Openings whose door comes as a model, so that no plain one is built. */
  doors?: ReadonlySet<string>;
  /** What the names over the shop and on its window are written with. */
  alphabet?: Alphabet | null;
}

export function createBuilding({ materials, world, casters, doors = new Set(), alphabet = null }: BuildingOptions): Building {
  const lamps = { value: [0, 0, 1, 0] };
  // Light that is painted on the house shines with the lamps.
  const painted = materials.get({}, { uLook: lamps });
  const landing = { value: [0, 0, 1, 0] };
  const lived = materials.get({}, { uLook: landing });
  const parts = {
    house: new Mesh<BufferGeometry>(undefined, painted),
    upstairs: new Mesh<BufferGeometry>(undefined, lived),
    glass: new Mesh<BufferGeometry>(undefined, materials.get({ glass: true })),
    shadow: new Mesh<BufferGeometry>(undefined, materials.get({ depth: true })),
  };
  for (const [name, mesh] of Object.entries(parts)) {
    mesh.name = `building ${name}`;
    mesh.matrixAutoUpdate = false;
    // The house is always in the picture, and it is one mesh, but for the floor above.
    mesh.frustumCulled = false;
    (name === 'shadow' ? casters : world).add(mesh);
  }

  /** What the house was built from, one entry per room and one for the front. */
  const known = new Map<string, string | null | undefined>();

  function hasChanged(shop: ShopState): boolean {
    let changed = known.get('front') !== shop.front;
    known.set('front', shop.front);
    for (const id of ids) {
      const room = shop.rooms[id];
      const floor = room ? room.floor : undefined;
      const wall = room ? room.wall : undefined;
      if (known.get(id) === floor && known.get(WALL_KEYS[id]) === wall && known.has(id)) continue;
      changed = true;
      known.set(id, floor);
      known.set(WALL_KEYS[id], wall);
    }
    return changed;
  }

  let house: House = { rooms: [], owned: () => false, front: fronts.get('as_found'), doors };

  function build(shop: ShopState): void {
    const here = new Set(ids.filter((id) => shop.rooms[id] !== undefined));
    const owned = (id: RoomId) => here.has(id);
    house = { rooms: ids.filter(owned).map((id) => describe(id, shop)), owned, front: fronts.get(shop.front), doors };
    const shell: Shell = { solid: new MeshBuilder(), upstairs: new MeshBuilder(), glass: new MeshBuilder(), casters: new MeshBuilder(), alphabet };
    buildHouse(shell, house);
    for (const [mesh, builder] of [[parts.house, shell.solid], [parts.upstairs, shell.upstairs as MeshBuilder], [parts.glass, shell.glass], [parts.shadow, shell.casters]] as const) {
      mesh.geometry.dispose();
      mesh.geometry = builder.build();
    }
  }

  return {
    follow(shop) {
      if (!hasChanged(shop)) return false;
      build(shop);
      return true;
    },
    setLamps(brightness, upstairs = brightness) {
      [lamps.value[1], landing.value[1]] = [brightness, upstairs];
    },
    get house() {
      return house;
    },
    dispose() {
      for (const mesh of Object.values(parts)) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
      painted.dispose();
      lived.dispose();
    },
  };
}

const ids = rooms.all.map(({ id }) => id as RoomId);
const WALL_KEYS = Object.fromEntries(ids.map((id) => [id, `${id} wall`])) as Record<RoomId, string>;

function describe(id: RoomId, shop: ShopState): OurRoom {
  const state = shop.rooms[id];
  return {
    spec: rooms.get(id),
    floor: state?.floor ? floors.get(state.floor) : null,
    wall: state?.wall ? finishes.get(state.wall) : null,
  };
}

/** The whole house without the street, from what belongs to us and how it is painted. */
export function buildHouse(shell: Shell, house: House): void {
  const gaps = gapsOf(house.owned);
  const isOurs = (sides: readonly string[]) => sides.some((side) => rooms.has(side) && house.owned(side as RoomId));
  for (const room of house.rooms) if (room.spec.use !== 'outside') buildRoom(shell, room, sidesOf(room.spec, gaps));
  for (const gap of gaps) {
    const { kind, id, joins } = gap.opening;
    const paint = { material: house.front.material, ink: isOurs(joins) ? house.front.ink : 'cocoa' } as const;
    if (kind === 'window' && !joins.some(isOutside)) buildCasement(shell, gap);
    else if (kind === 'window') buildWindow(shell, gap, paint, isOurs(joins));
    else if (kind === 'passage') buildPassage(shell.solid, gap);
    else if (isOurs(joins) || joins.some(isOutside)) {
      const isInner = joins.every((side) => !isOutside(side) && house.owned(side));
      buildDoor(shell, gap, isInner ? { material: 'wood_paint_milk' } : paint, isOurs(joins), !isInner && !house.doors.has(id));
    }
  }
  buildFronts(shell, house, gaps);
  if (!house.owned('yard')) buildYard(shell);
  buildShadows(shell, house);
}

const THIN = 0.045;
/** Shopfronts stand in a recess of this side. */
const STREET_SIDE = 0.5;

/** Walls and roofs as the sun meets them. */
function buildShadows(shell: Shell, house: House): void {
  const { casters } = shell;
  const paint = { material: 'plaster' } as const;
  // A little thinner than the walls: plaster and boards lie behind the plane of the wall and still get their sun.
  const alongX = walls.all.filter(runsAlongX);
  const thinner = ([from, to]: Span): Span => [from + THIN, to - (to === STREET_SIDE ? RECESS + 0.02 : THIN)];
  for (const { x: wide, y: [bottom, top], z: deep } of wallBlocks(house.owned)) {
    const runs = alongX.some((wall) => wall.z[0] === deep[0] && wall.z[1] === deep[1] && wide[0] >= wall.x[0] && wide[1] <= wall.x[1]);
    const [x, z] = runs ? [wide, thinner(deep)] : [thinner(wide), deep];
    // They go on above the ceiling, or a low sun would look over them.
    const y: Span = [bottom, top === CEILING ? CEILING + 0.4 : top];
    casters.face({ axis: 2, sign: 1, at: z[1], x, y, paint });
    casters.face({ axis: 2, sign: -1, at: z[0], x, y, paint });
    casters.face({ axis: 0, sign: 1, at: x[1], y, z, paint });
    casters.face({ axis: 0, sign: -1, at: x[0], y, z, paint });
    if (y[0] > 0) casters.face({ axis: 1, sign: -1, at: y[0], x, z, paint });
    if (y[1] < CEILING) casters.face({ axis: 1, sign: 1, at: y[1], x, z, paint });
  }
  const open = house.rooms.filter(({ spec }) => spec.roof === 'glass').map(({ spec }) => ({ x: spec.x, z: spec.z }));
  coverRoofs(shell, open, CEILING);
}

/** Every way for the sun into our rooms. */
export function waysIn({ owned, rooms: ours }: House): WaysIn {
  const from = (street: Outside) => gapsOf(owned).flatMap((gap): WayIn[] => {
    const { opening: { sill, top }, sides, span, wall } = gap;
    const inner = isOutside(sides[1]) ? 0 : 1;
    const room = sides[inner];
    if (!sides.includes(street) || isOutside(room) || !owned(room)) return [];
    return [blockAt(gap, span, [sill, top], [wall[inner], wall[inner]])];
  });
  const above = ours.filter(({ spec }) => spec.roof === 'glass').map(({ spec: { x, z } }): WayIn => ({ x, y: [CEILING, CEILING], z }));
  return { front: from('street'), above, beside: from('side_street') };
}
