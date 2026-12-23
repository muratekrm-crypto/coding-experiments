import { contains, footprint, isInside, isOnGrid, overlaps, rotate, type Placed, type Rect } from '../../shared/grid';
import { pack, packCarton, slotSpace } from '../../shared/packing';
import type { Content } from '../content';
import { doorZone } from '../plot';
import type { Report } from '../rules';
import type { FurnitureSpec, ShopStart, StartPiece } from '../types';

/** Beginnings and test situations: a shop the player could have built, holding goods that fit. */
export function checkStarts(content: Content, report: Report): void {
  for (const [id, start] of Object.entries(content.starts)) checkStart(content, start, `starts.${id}`, report);
}

function checkStart(content: Content, start: ShopStart, at: string, report: Report): void {
  const kinds = Object.assign({}, ...Object.values(content.furniture)) as Record<string, FurnitureSpec>;
  const packageOf = (id: string) => content.packages[content.products.find((product) => product.id === id)?.package ?? ''];
  const known = (rows: { id: string }[], id: string | null) => id === null || rows.some((row) => row.id === id);

  const owned: Rect[] = [];
  for (const [id, { floor, wall }] of Object.entries(start.rooms)) {
    const room = content.rooms[id];
    if (room) owned.push(room);
    else report(`${at}.rooms.${id}`, 'does not exist');
    if (!known(content.floors, floor)) report(`${at}.rooms.${id}`, `has the unknown floor ${floor}`);
    if (!known(content.finishes, wall)) report(`${at}.rooms.${id}`, `has the unknown wall finish ${wall}`);
  }
  if (!known(content.fronts, start.front)) report(`${at}.front`, `is the unknown shopfront ${start.front}`);

  const doorways = Object.values(content.walls).flatMap((wall) =>
    wall.openings.filter((opening) => opening.kind === 'door').map((door) => doorZone(wall, door)),
  );

  const placed: { at: string; area: Rect; lamp: boolean; hangs: boolean; low: number; high: number }[] = [];
  start.furniture.forEach((piece, i) => {
    const place = `${at}.furniture[${i}]`;
    const spec = kinds[piece.kind];
    if (!spec) return report(place, `is the unknown kind ${piece.kind}`);
    const pose: Placed = { x: piece.x, z: piece.z, rot: piece.rot ?? 0 };
    const area = footprint(spec, pose);
    const lamp = spec.stands === 'ceiling';
    const hangs = lamp || spec.stands === 'hung';
    const [low, high] = [spec.bottom ?? 0, (spec.bottom ?? 0) + spec.h];
    const room = owned.find((candidate) => contains(candidate, area));
    if (!isOnGrid(area)) report(place, `(${piece.kind}) does not lie on the grid`);
    if (!room) report(place, `(${piece.kind}) does not stand in one of the rooms`);
    else if ((spec.stands === 'wall' || spec.stands === 'hung') && !backsOnto(room, area, pose)) report(place, `(${piece.kind}) does not stand with its back to a wall`);
    if (!hangs && doorways.some((doorway) => overlaps(doorway, area))) report(place, `(${piece.kind}) blocks a door`);
    for (const other of placed) {
      if (other.lamp === lamp && low < other.high && other.low < high && overlaps(other.area, area)) report(place, `(${piece.kind}) overlaps ${other.at}`);
    }
    placed.push({ at: place, area, lamp, hangs, low, high });
    checkStock(piece, spec, packageOf, place, report);
  });

  const taken = new Set<string>();
  start.cartons.forEach((carton, i) => {
    const place = `${at}.cartons[${i}]`;
    const product = content.products.find(({ id }) => id === carton.product);
    const shape = packageOf(carton.product);
    if (!product || !shape) return report(place, `holds the unknown product ${carton.product}`);
    if ((carton.count ?? 0) > product.carton) report(place, `holds more than ${product.carton} units`);
    if ('rack' in carton) {
      const rack = start.furniture[carton.rack];
      const level = rack && kinds[rack.kind]?.levels?.[carton.level];
      if (!level?.cartons || carton.index >= level.cartons) return report(place, 'names a place no rack has');
      const id = `${carton.rack}:${carton.level}:${carton.index}`;
      if (taken.has(id)) report(place, 'lies where another carton lies');
      taken.add(id);
      return;
    }
    const { w, d } = packCarton(shape, product.carton);
    const area: Rect = { x: [carton.x - w / 2, carton.x + w / 2], z: [carton.z - d / 2, carton.z + d / 2] };
    if (carton.z < 0.5 && !owned.some((room) => isInside(room, carton))) report(place, 'lies neither in a room nor on the pavement');
    if (placed.some((other) => !other.hangs && overlaps(other.area, area))) report(place, 'lies inside a piece of furniture');
  });
}

/** The side opposite the front lies on the edge of the room. */
function backsOnto(room: Rect, area: Rect, { rot }: Placed): boolean {
  const back = rotate({ x: 0, z: -1 }, rot);
  if (back.x !== 0) return back.x < 0 ? area.x[0] === room.x[0] : area.x[1] === room.x[1];
  return back.z < 0 ? area.z[0] === room.z[0] : area.z[1] === room.z[1];
}

function checkStock(piece: StartPiece, spec: FurnitureSpec, packageOf: (id: string) => Content['packages'][string] | undefined, at: string, report: Report): void {
  for (const [slot, [product, count, pulled = 0]] of Object.entries(piece.goods ?? {})) {
    const [level = -1, index = -1] = slot.split(':').map(Number);
    const board = spec.levels?.[level];
    const shape = packageOf(product);
    const place = `${at}.goods.${slot}`;
    if (!board?.slots || index < 0 || index >= board.slots) report(place, `names a slot that ${piece.kind} does not have`);
    else if (!shape) report(place, `holds the unknown product ${product}`);
    else {
      const { capacity } = pack(slotSpace(board), shape);
      if (count + pulled > capacity) report(place, `holds ${count} and ${pulled} gone, but has room for ${capacity}`);
    }
  }
}
