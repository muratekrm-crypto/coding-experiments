import { CELL, cellsOf, isOnGrid, overlaps, runsAlongX, type Rect, type Span } from '../../shared/grid';
import type { Content } from '../content';
import { keyed, list, number, object, oneOf, optional, steps, text, type Report } from '../rules';
import type { Opening, RoomSpec } from '../types';

const OUTSIDE = ['street', 'side_street', 'lane', 'flat'];

/** Rooms, walls and openings: everything on the grid, nothing overlapping, no gap in the walls. */
export function checkHouse(content: Content, report: Report): void {
  const span = list(steps(CELL, -30, 30), 2, 2);
  const roomIds = Object.keys(content.rooms);
  number(2.4, 5)(content.ceiling, 'ceiling', report);
  const metres = list(number(-40, 60), 2, 2);
  const lane = object({ x: list(steps(CELL, -40, 60), 2, 2), z: span, arch: metres, way: object({ x: metres, z: metres }) });
  object({
    pavement: span, cobbles: span, farPavement: span, farFronts: number(5, 40), sideStreet: span, backLane: span,
    lanes: object({ left: lane, right: lane, far_left: lane, far_right: lane }),
  })(content.street, 'street', report);
  for (const [id, { x, z, arch, way }] of Object.entries(content.street.lanes)) {
    const at = `street.lanes.${id}`;
    if (arch[0] < x[0] || arch[1] > x[1] || arch[1] - arch[0] < 1) report(`${at}.arch`, 'should be an opening of a metre or more in the wall at the end of the lane');
    const wall = way.z[1] <= z[0] ? z[0] - way.z[1] : way.z[0] - z[1];
    if (wall < 0.1 || wall > 0.5) report(`${at}.way`, 'does not begin behind the wall with the arch');
    if (way.x[1] < x[1] + 2) report(`${at}.way`, 'does not turn far enough to hide anybody');
  }
  keyed(
    object({
      name: text(24), x: span, z: span, use: oneOf(['sales', 'storage', 'either', 'outside']),
      roof: oneOf(['ceiling', 'glass', 'beams', 'vault', 'sky']), step: steps(1, 0, 20),
    }),
  )(content.rooms, 'rooms', report);
  const openingOf = (kinds: Opening['kind'][]) => object({
    id: text(24), kind: oneOf(kinds), from: number(-30, 30), to: number(-30, 30),
    sill: number(0, 2), top: number(1, content.ceiling), joins: list(oneOf([...roomIds, ...OUTSIDE], 'room'), 2, 2),
  });
  keyed(object({ x: span, z: span, openings: list(openingOf(['window', 'door', 'passage'])), lights: optional(list(openingOf(['window']))) }))(content.walls, 'walls', report);

  const rooms = Object.entries(content.rooms);
  const walls = Object.entries(content.walls);
  const areas: [string, Rect][] = [...rooms.map(([id, r]): [string, Rect] => [`rooms.${id}`, r]), ...walls.map(([id, w]): [string, Rect] => [`walls.${id}`, w])];
  areas.forEach(([at, area], i) => {
    if (!isOnGrid(area)) report(at, 'does not lie on the half-metre grid');
    for (const [other, otherArea] of areas.slice(i + 1)) if (overlaps(area, otherArea)) report(at, `overlaps ${other}`);
  });

  const openingIds = new Set<string>();
  for (const [id, wall] of walls) {
    const along = runsAlongX(wall) ? wall.x : wall.z;
    const across = runsAlongX(wall) ? wall.z : wall.x;
    if (Math.abs(across[1] - across[0] - CELL) > 1e-6) report(`walls.${id}`, 'is not one cell thick');
    const all = [...wall.openings, ...(wall.lights ?? [])];
    all.forEach((opening, i) => {
      const at = `walls.${id}.${opening.id}`;
      if (openingIds.has(opening.id)) report(at, 'exists twice');
      openingIds.add(opening.id);
      const width = opening.to - opening.from;
      if (opening.from < along[0] || opening.to > along[1]) report(at, 'reaches beyond the end of its wall');
      if (opening.sill >= opening.top) report(at, 'has its sill above its top');
      if (opening.kind !== 'window' && opening.sill !== 0) report(at, 'cannot be walked through: its sill is not 0');
      if (width < 0.9) report(at, `is only ${width.toFixed(2)} m wide`);
      if (opening.kind === 'passage' && (width < 2 || width > 3)) report(at, 'is a passage, which should be 2 to 3 m wide');
      if (all.slice(i + 1).some((other) => other.from < opening.to && other.to > opening.from)) report(at, 'overlaps another opening');
      for (const side of opening.joins) {
        const room = content.rooms[side];
        if (room && !opensInto(opening, runsAlongX(wall) ? [room.x, room.z] : [room.z, room.x], across)) {
          report(at, `does not lie on a side of the room ${side}`);
        }
      }
    });
  }

  const inside = (room: Omit<RoomSpec, 'id'>) => room.use !== 'outside';
  const filled = new Set(areas.flatMap(([, area]) => cellsOf(area).map(String)));
  for (const [id, room] of rooms.filter(([, r]) => inside(r))) {
    const around: Rect = { x: [room.x[0] - CELL, room.x[1] + CELL], z: [room.z[0] - CELL, room.z[1] + CELL] };
    const gap = cellsOf(around).find((cell) => !filled.has(String(cell)));
    if (gap) report(`rooms.${id}`, `has a gap in its walls at x ${gap[0] * CELL}, z ${gap[1] * CELL}`);
  }
}

/** The room lies directly behind the wall and is as wide as the opening at least. */
function opensInto(opening: Opening, [along, depth]: [Span, Span], wall: Span): boolean {
  const touches = Math.abs(depth[0] - wall[1]) < 1e-6 || Math.abs(depth[1] - wall[0]) < 1e-6;
  return touches && opening.from >= along[0] - 1e-6 && opening.to <= along[1] + 1e-6;
}
