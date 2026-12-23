/** The plan itself, from the ground up: street, rooms, walls, furniture with its stock, cartons, people. */
import { slotPacking } from '../../data/fitting';
import { CEILING, furniture, products, rooms, street, walls } from '../../data/index';
import { isThere, openingArea, type Owned } from '../../data/plot';
import type { FurnitureSpec, Ink } from '../../data/types';
import { CELL, footprint, isInside, runsAlongX, toTurn, toWorld, type Placed, type Point, type Rect } from '../../shared/grid';
import { forward, headingOfTurn, headingTo } from '../../shared/heading';
import type { Body } from '../../sim/state/people';
import { hangs } from '../../sim/systems/placing';
import { cartonsInRacks, insideOf, slotId, type Carton, type Piece } from '../../sim/state/shop';
import type { Derived, WorldState } from '../../sim/types';
import { markOf } from './goods';
import type { Pen } from './pen';

const GROUP_INK: Record<FurnitureSpec['group'], Ink> = {
  shelving: 'mint', display: 'butter', counters: 'apricot', storage: 'sand', light: 'lamp', signs: 'coral', comfort: 'leaf', cold: 'sky',
};
const ROLE_INK: Record<Body['role'], Ink> = { shopper: 'berry', staff: 'bottle', pedestrian: 'clay' };

/** Sight as in design.md 2.1: metres, and radians from edge to edge. */
const SIGHT = { reach: 4.5, angle: (120 * Math.PI) / 180 };

export function drawGround(pen: Pen, area: Rect): void {
  pen.rect({ x: area.x, z: street.pavement }, { fill: 'oat' });
  pen.rect({ x: area.x, z: [street.cobbles[0], Math.max(street.cobbles[0], area.z[1])] }, { fill: 'steel', alpha: 0.4 });
  pen.rect({ x: street.sideStreet, z: [area.z[0], street.pavement[0]] }, { fill: 'steel', alpha: 0.25 });
  pen.text('Lantern Street', { x: (area.x[0] + area.x[1]) / 2, z: 2.9 }, { size: 13, ink: 'clay' });
  pen.text('Side street', { x: (street.sideStreet[0] + street.sideStreet[1]) / 2, z: -3 }, { size: 13, ink: 'clay' });
}

/** Rooms that belong to us have a floor with a grid; the others say with which step they come. */
export function drawRooms(pen: Pen, owned: Owned): void {
  for (const room of rooms.all) {
    const middle = { x: (room.x[0] + room.x[1]) / 2, z: (room.z[0] + room.z[1]) / 2 };
    if (owned(room.id)) {
      pen.rect(room, { fill: 'milk' });
      drawGrid(pen, room);
    } else {
      pen.rect(room, room.use === 'outside' ? { line: 'clay', dash: [4, 4] } : { fill: 'oat', alpha: 0.6 });
      pen.text(room.name, middle, { size: 13, ink: 'clay' });
      pen.text(`${room.id}, step ${room.step}`, { x: middle.x, z: middle.z + 15 / pen.scale }, { ink: 'clay' });
    }
  }
}

/** In the corner at the lower left, where they are seldom in the way. */
export function drawRoomNames(pen: Pen, owned: Owned): void {
  for (const room of rooms.all.filter(({ id }) => owned(id))) {
    const square = (room.x[1] - room.x[0]) * (room.z[1] - room.z[0]);
    const corner = { x: room.x[0] + 7 / pen.scale, z: room.z[1] - 10 / pen.scale };
    pen.text(`${room.name}  (${room.id}, ${square} m²)`, corner, { size: 12, bold: true, ink: 'clay', align: 'left' });
  }
}

function drawGrid(pen: Pen, room: Rect): void {
  for (let i = room.x[0] / CELL + 1; i < room.x[1] / CELL; i++) {
    const x = i * CELL;
    pen.path([{ x, z: room.z[0] }, { x, z: room.z[1] }], { line: 'sand', width: 1, alpha: i % 2 === 0 ? 0.55 : 0.25 });
  }
  for (let i = room.z[0] / CELL + 1; i < room.z[1] / CELL; i++) {
    const z = i * CELL;
    pen.path([{ x: room.x[0], z }, { x: room.x[1], z }], { line: 'sand', width: 1, alpha: i % 2 === 0 ? 0.55 : 0.25 });
  }
}

/** Solid parts are dark, window sills light blue. Doors stand open into the first room they belong to. */
export function drawWalls(pen: Pen, derived: Derived, owned: Owned): void {
  for (const block of derived.walls) {
    if (block.y[0] === 0) pen.rect(block, { fill: block.y[1] === CEILING ? 'soot' : 'sky', line: 'soot' });
  }
  for (const wall of walls.all) {
    for (const opening of wall.openings) {
      if (!isThere(opening, owned)) continue;
      const area = openingArea(wall, opening);
      const upright = !runsAlongX(wall);
      const middle = { x: (area.x[0] + area.x[1]) / 2, z: (area.z[0] + area.z[1]) / 2 };
      if (opening.kind !== 'window') pen.rect(area, { fill: 'milk' });
      if (opening.kind === 'door' && owned(opening.joins[0])) drawDoorLeaf(pen, area, upright, rooms.get(opening.joins[0]));
      pen.text(opening.id.replaceAll('_', ' '), middle, { size: 10, on: opening.kind === 'window' ? 'sky' : 'milk', upright });
    }
  }
}

function drawDoorLeaf(pen: Pen, area: Rect, upright: boolean, room: Rect): void {
  const width = upright ? area.z[1] - area.z[0] : area.x[1] - area.x[0];
  // The hinge is on the lower side of the opening, at the face of the wall that belongs to the room.
  const hinge = upright
    ? { x: room.x[0] >= area.x[1] ? area.x[1] : area.x[0], z: area.z[0] }
    : { x: area.x[0], z: room.z[0] >= area.z[1] ? area.z[1] : area.z[0] };
  const inwards = upright ? (room.x[0] >= area.x[1] ? 1 : 3) : room.z[0] >= area.z[1] ? 0 : 2;
  const across = headingOfTurn(upright ? 0 : 1);
  const heading = headingOfTurn(inwards);
  const between = Math.atan2(Math.sin(across) + Math.sin(heading), Math.cos(across) + Math.cos(heading));
  pen.sector(hinge, width, between, Math.PI / 2, { fill: 'milk', line: 'clay', dash: [3, 3], alpha: 0.9 });
  const step = forward(heading);
  pen.path([hinge, { x: hinge.x + step.x * width, z: hinge.z + step.z * width }], { line: 'cocoa', width: 3 });
}

/** One stretch along the piece's side `turn`, from a to b (metres from its middle) and as deep as c to d (from the edge). */
function strip(at: Placed, half: number, a: number, b: number, c: number, d: number): Rect {
  const one = toWorld({ x: a, z: half - c }, at);
  const other = toWorld({ x: b, z: half - d }, at);
  return { x: [Math.min(one.x, other.x), Math.max(one.x, other.x)], z: [Math.min(one.z, other.z), Math.max(one.z, other.z)] };
}

/** What hangs is a small circle on top. */
export function drawFurniture(pen: Pen, { shop }: WorldState): void {
  const inRacks = cartonsInRacks(shop);
  const pieces = Object.values(shop.furniture).map((piece) => ({ piece, spec: furniture.get(piece.kind) }));
  for (const { piece, spec } of pieces.filter((entry) => !hangs(entry.piece))) {
    pen.rect(footprint(spec, piece), { fill: GROUP_INK[spec.group], line: 'ink', width: 1.5 });
    for (const side of spec.access) {
      const at = { ...piece, rot: toTurn(piece.rot + side) };
      const half = (side % 2 === 0 ? spec.d : spec.w) / 2;
      const tip = (x: number, out: number) => toWorld({ x, z: half + out }, at);
      pen.path([tip(-0.07, 0.03), tip(0.07, 0.03), tip(0, 0.12)], { fill: 'clay' });
      drawStock(pen, piece, spec, side, at, half, inRacks);
    }
    const back = spec.access.length === 1 && spec.levels ? toWorld({ x: 0, z: 0.06 - spec.d / 2 }, piece) : piece;
    const hasRoomForName = !spec.levels && spec.w * pen.scale > 100;
    pen.text(hasRoomForName ? `${piece.id} ${spec.name}` : String(piece.id), back, { size: hasRoomForName ? 12 : 10, bold: true, on: GROUP_INK[spec.group] });
    drawPoints(pen, piece, spec);
  }
  for (const { piece } of pieces.filter((entry) => hangs(entry.piece))) {
    pen.circle(piece, 9 / pen.scale, { fill: piece.on ? 'lamp' : 'milk', line: 'ink' });
    pen.text(String(piece.id), piece, { size: 10, bold: true });
  }
}

/** Lamps that are on fill the part of their room that they reach. */
export function drawLight(pen: Pen, { shop }: WorldState): void {
  for (const piece of Object.values(shop.furniture)) {
    const { lamp } = furniture.get(piece.kind);
    const room = rooms.all.find((candidate) => isInside(candidate, piece));
    if (!lamp || !room) continue;
    pen.within(room, () => {
      if (piece.on) pen.circle(piece, lamp.reach, { fill: 'lamp', alpha: 0.08 });
      pen.circle(piece, lamp.reach, { line: 'mustard', dash: [2, 5] });
    });
  }
}

/** One row per board, the lowest next to the edge, filled from the left as far as the board is full. */
function drawStock(pen: Pen, piece: Piece, spec: FurnitureSpec, side: number, at: Placed, half: number, inRacks: Map<string, Carton>): void {
  const boards = (spec.levels ?? []).flatMap((board, level) => (board.side === side ? [{ board, level }] : []));
  if (boards.length === 0) return;
  const back = spec.access.length === 1 ? 2 * half - 0.13 : half - 0.08;
  const row = (back - 0.02) / boards.length;
  boards.toSorted((a, b) => a.board.y - b.board.y).forEach(({ board, level }, k) => {
    const stretches = board.slots ?? board.cartons ?? 1;
    const width = board.w / stretches;
    for (let index = 0; index < stretches; index++) {
      const left = index * width - board.w / 2;
      const place = (from: number, to: number) => strip(at, half, left + from, left + to, 0.02 + k * row, 0.02 + (k + 1) * row);
      const slot = piece.slots[level]?.[index];
      const carton = inRacks.get(slotId(piece.id, level, index));
      const product = slot?.product ?? carton?.product;
      let full = carton ? 1 : 0;
      if (slot?.product) full = slot.count / slotPacking(piece.kind, level, slot.product).capacity;
      pen.rect(place(0, width), { fill: 'milk' });
      if (product && full > 0) pen.rect(place(0, width * full), { fill: markOf(product).ink });
      pen.rect(place(0, width), { line: product ? markOf(product).ink : 'soot', width: product ? 1 : 0.5 });
    }
  });
}

/** Where people stand to use it. */
function drawPoints(pen: Pen, piece: Piece, spec: FurnitureSpec): void {
  for (const [name, point] of Object.entries(spec.points ?? {})) {
    const at = toWorld(point, piece);
    const step = forward(headingOfTurn(toTurn(piece.rot + point.rot)));
    pen.circle(at, 0.16, { line: 'clay', dash: [2, 2] });
    pen.path([at, { x: at.x + step.x * 0.26, z: at.z + step.z * 0.26 }], { line: 'clay' });
    // The name stands behind the person.
    const behind = { x: at.x - step.x * 0.22, z: at.z - step.z * 0.28 };
    pen.text(name, behind, { size: 10, ink: 'clay', on: 'milk', align: step.x > 0.5 ? 'right' : step.x < -0.5 ? 'left' : 'center' });
  }
}

/** In their true size. The label says product: units; those of a stack stand above each other. */
export function drawCartons(pen: Pen, { shop }: WorldState): void {
  for (const carton of Object.values(shop.cartons)) {
    const { product, count, at, open } = carton;
    if (at.where !== 'floor' && at.where !== 'pavement') continue;
    const { w, d, h } = insideOf(carton);
    const along = forward(at.heading);
    const corner = (x: number, z: number): Point => ({ x: at.x + x * along.z + z * along.x, z: at.z - x * along.x + z * along.z });
    const outline = [corner(-w / 2, -d / 2), corner(w / 2, -d / 2), corner(w / 2, d / 2), corner(-w / 2, d / 2)];
    pen.path(outline, { fill: 'sand' });
    pen.path([...outline, corner(-w / 2, -d / 2)], { line: 'cocoa', width: 1.5 });
    if (!open) pen.path([corner(-w / 2, 0), corner(w / 2, 0)], { line: 'cocoa' });
    const { number, ink } = markOf(product);
    const inStack = Math.round(at.y / h);
    const label = { x: at.x + Math.max(w, d) / 2 + 7 / pen.scale, z: at.z - (inStack * 15) / pen.scale };
    pen.text(`${number}: ${count}`, label, { size: 10, bold: true, on: ink, align: 'left' });
  }
}

export function drawPeople(pen: Pen, { bodies, player }: WorldState): void {
  // More than a few of these fans and names hide everything else.
  const isCrowd = Object.keys(bodies).length > 5;
  for (const body of Object.values(bodies)) {
    const ink = ROLE_INK[body.role];
    const target = body.gesture?.target;
    if (!isCrowd) {
      pen.sector(body, SIGHT.reach, body.heading, SIGHT.angle, { fill: ink, alpha: 0.08 });
      pen.sector(body, SIGHT.reach, body.heading, SIGHT.angle, { line: ink, alpha: 0.35 });
    }
    if (target) pen.path([body, target], { line: ink, dash: [3, 3] });
    pen.circle(body, body.radius, { fill: ink, line: 'ink' });
    drawNose(pen, body, target ? headingTo(body, target) : body.heading, body.radius);
    const words = isCrowd ? '' : [body.person ?? body.look, body.gesture?.kind].filter(Boolean).join(', ');
    pen.text(`${body.id} ${words}`.trim(), { x: body.x, z: body.z + body.radius + 9 / pen.scale }, { size: 10, on: 'milk' });
  }
  pen.circle(player, 0.28, { fill: 'sea', line: 'ink' });
  drawNose(pen, player, player.heading, 0.28);
  pen.text('player', { x: player.x, z: player.z + 0.28 + 9 / pen.scale }, { size: 10, bold: true, on: 'milk' });
}

function drawNose(pen: Pen, at: Point, heading: number, radius: number): void {
  const to = (turn: number, far: number) => ({ x: at.x + Math.sin(heading + turn) * far, z: at.z + Math.cos(heading + turn) * far });
  pen.path([to(-0.5, radius * 0.9), to(0, radius * 1.6), to(0.5, radius * 0.9)], { fill: 'ink' });
}

/** Units of every product on shelves and in cartons. */
export function countStock({ shop }: WorldState): { product: string; name: string; onShelves: number; inCartons: number }[] {
  const slots = Object.values(shop.furniture).flatMap((piece) => piece.slots.flat());
  const cartons = Object.values(shop.cartons);
  const sum = (list: { product: string | null; count: number }[], id: string) =>
    list.reduce((total, { product, count }) => total + (product === id ? count : 0), 0);
  return products.all
    .map(({ id, name }) => ({ product: id, name, onShelves: sum(slots, id), inCartons: sum(cartons, id) }))
    .filter(({ onShelves, inCartons }) => onShelves + inCartons > 0);
}
