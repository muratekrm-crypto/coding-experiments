import { CELL } from '../../shared/grid';
import type { Content } from '../content';
import { keyed, list, nullOr, number, object, oneOf, optional, steps, text, type Report, type Rule } from '../rules';
import { STORAGE, type FurnitureSpec, type Level } from '../types';

/** The catalogue: every board inside its piece, every named colour an ink. */
export function checkFurniture(content: Content, report: Report): void {
  const side = steps(1, 0, 3);
  const offset = number(-4, 4);
  const place = object({ x: offset, y: number(0, 3), z: offset });
  const shape = object({
    name: text(24),
    price: nullOr(steps(5, 0, 1_000_000)),
    w: steps(CELL, CELL, 6), d: steps(CELL, CELL, 6), h: number(0.05, 3.2),
    stands: oneOf(['floor', 'wall', 'ceiling', 'hung']),
    bottom: optional(number(0.3, 3)),
    sight: number(0, 3.2),
    access: list(side, 0, 4),
    storage: optional(oneOf(STORAGE, 'storage')),
    levels: optional(
      list(
        object({
          side, y: number(0, 3), h: number(0.05, 3), w: number(0.1, 6), d: number(0.1, 6), front: offset,
          slots: optional(steps(1, 1, 12)), cartons: optional(steps(1, 1, 12)),
        }),
        1,
      ),
    ),
    points: optional(keyed(object({ x: offset, z: offset, rot: side }))),
    till: optional(object({
      belt: object({ x: offset, y: number(0, 1.5), z: offset, length: number(0.4, 4), width: number(0.2, 1), speed: number(0.05, 2) }), tray: place, bag: place, baskets: object({ customer: place, queue: place }), sign: place, hands: place,
    })),
    colours: optional(list(object({ part: text(20), inks: list(oneOf(Object.keys(content.palette), 'ink'), 1) }), 1, 3)),
    lamp: optional(object({ y: number(0, 3.2), reach: number(0.5, 10), strength: number(0.1, 5), shines: optional(oneOf(['down', 'around'])) })),
    radio: optional(place),
    watts: optional(number(1, 5000)),
    cards: optional(steps(1, 1, 500)),
  }) satisfies Rule;

  const seen = new Set<string>();
  for (const [group, kinds] of Object.entries(content.furniture)) {
    const at = `furniture.${group}`;
    keyed(shape)(kinds, at, report);
    for (const [id, piece] of Object.entries(kinds)) {
      if (seen.has(id)) report(`${at}.${id}`, 'exists twice');
      seen.add(id);
      checkPiece(piece, content, `${at}.${id}`, report);
    }
  }
}

function checkPiece(piece: Omit<FurnitureSpec, 'id' | 'group'>, content: Content, at: string, report: Report): void {
  const levels = piece.levels ?? [];
  if (piece.sight > piece.h) report(`${at}.sight`, 'is above the top of the piece');
  if ((piece.stands === 'hung') !== (piece.bottom !== undefined)) report(at, piece.bottom === undefined ? 'hangs on a wall and needs a bottom' : 'has a bottom, but does not hang on a wall');
  if ((piece.bottom ?? 0) + piece.h > content.ceiling) report(at, 'reaches above the ceiling');
  if (piece.lamp && (piece.lamp.y > content.ceiling || (piece.stands === 'ceiling' && piece.lamp.y < content.ceiling - piece.h))) report(`${at}.lamp.y`, 'lies outside the lamp');
  if (levels.length > 0 !== (piece.storage !== undefined)) report(at, 'needs both storage and levels, or neither');
  if (piece.till) {
    const { belt, tray, bag, sign, hands } = piece.till;
    const inside = (x: number, z: number) => Math.abs(x) <= piece.w / 2 && Math.abs(z) <= piece.d / 2;
    const corners: [number, number][] = [[belt.x - belt.length, belt.z - belt.width / 2], [belt.x, belt.z + belt.width / 2], [tray.x, tray.z], [bag.x, bag.z], [sign.x, sign.z], [hands.x, hands.z]];
    if (!corners.every(([x, z]) => inside(x, z))) report(`${at}.till`, 'sticks out of the piece');
    for (const point of ['operator', 'customer', 'queue']) if (!piece.points?.[point]) report(`${at}.points`, `has no ${point}, which a till needs`);
  }
  levels.forEach((level, i) => {
    const place = `${at}.levels[${i}]`;
    const [across, deep] = level.side % 2 === 0 ? [piece.w, piece.d] : [piece.d, piece.w];
    if (level.w > across) report(place, 'is wider than the piece');
    if (level.front > deep / 2 || level.front - level.d < -deep / 2) report(place, 'sticks out in front or behind');
    if (level.y + level.h > piece.h + 1e-6) report(place, 'reaches above the top of the piece');
    if (!piece.access.includes(level.side)) report(place, 'faces a side nobody can use');
    if ((level.cartons !== undefined) !== (piece.storage === 'carton') || (level.slots === undefined) === (level.cartons === undefined)) {
      report(place, piece.storage === 'carton' ? 'should have cartons and no slots' : 'should have slots and no cartons');
    }
    if (levels.slice(i + 1).some((other) => collide(level, other))) report(place, 'runs into another level');
  });
}

/** Two boards of the same side at the same height. Boards of opposite sides stand back to back. */
function collide(a: Level, b: Level): boolean {
  if (a.y >= b.y + b.h - 1e-6 || b.y >= a.y + a.h - 1e-6) return false;
  if (a.side === b.side) return a.front - a.d < b.front && b.front - b.d < a.front;
  return (a.side + b.side) % 2 === 0 && a.front - a.d + (b.front - b.d) < 0;
}
