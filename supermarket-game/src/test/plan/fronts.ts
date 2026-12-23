/** Every shelf seen from the front, with each unit where pack() puts it. */
import { cartonPacking, slotPacking } from '../../data/fitting';
import { furniture, packages, products } from '../../data/index';
import type { FurnitureSpec } from '../../data/types';
import type { Rect } from '../../shared/grid';
import { takenPlaces, type Place } from '../../shared/packing';
import { cartonsInRacks, frontOf, slotId, type Carton, type Piece, type Slot } from '../../sim/state/shop';
import type { WorldState } from '../../sim/types';
import { EYE_CROUCHED, EYE_STANDING } from '../../sim/systems/player';
import { markOf } from './goods';
import type { FrontSlot } from './layers';
import { createPen, writeText, type Box, type Pen } from './pen';

const SIDES = ['front', 'right', 'back', 'left'];
/** Pixels between two of them, and for the name above each. */
const MARGIN = 18;
const HEADING = 30;
/** Metres below a board for its label. */
const LABEL = 0.1;
/** Pixels per metre: the first one with which all of them fit, or else the last. */
const SCALES = [118, 96, 80, 64, 50];

interface View {
  piece: Piece;
  spec: FurnitureSpec;
  side: number;
  /** Metres. */
  w: number;
}

/** `over` draws over every slot. Returns how far down they reach. */
export function drawFronts(sheet: CanvasRenderingContext2D, box: Box, { shop }: WorldState, over: readonly ((pen: Pen, slot: FrontSlot) => void)[]): number {
  const inRacks = cartonsInRacks(shop);
  const views = Object.values(shop.furniture).flatMap((piece): View[] => {
    const spec = furniture.get(piece.kind);
    const sides = new Set((spec.levels ?? []).map(({ side }) => side));
    return [...sides].map((side) => ({ piece, spec, side, w: side % 2 === 0 ? spec.w : spec.d }));
  });
  const pages = SCALES.map((scale) => ({ scale, ...arrange(views, scale, box) }));
  const page = pages.find(({ places }) => places.length === views.length) ?? (pages.at(-1) as (typeof pages)[number]);

  for (const { piece, spec, side, w, x, y } of page.places) {
    const pen = createPen(sheet, { x: [-w / 2, w / 2], z: [-spec.h, 0] }, { x, y: y + HEADING, w: w * page.scale, h: spec.h * page.scale });
    writeText(sheet, w * page.scale > 100 ? `${piece.id} ${spec.name}` : `${piece.id}`, x, y + 6, { align: 'left', bold: true });
    if (spec.access.length > 1) writeText(sheet, SIDES[side] ?? '', x, y + 20, { align: 'left', size: 10, ink: 'clay' });
    drawFront(pen, piece, spec, side, w, inRacks);
    if (over.length > 0) for (const slot of slotsOf(piece, spec, side)) for (const draw of over) draw(pen, slot);
  }
  const missing = views.length - page.places.length;
  if (missing > 0) writeText(sheet, `and ${missing} more`, box.x, page.bottom + 14, { align: 'left', ink: 'clay' });
  return page.bottom;
}

/** Side by side in rows, as many as there is room for. */
function arrange(views: View[], scale: number, box: Box): { places: (View & { x: number; y: number })[]; bottom: number } {
  const places: (View & { x: number; y: number })[] = [];
  let [x, y, bottom] = [box.x, box.y, box.y];
  for (const view of views) {
    if (x + view.w * scale > box.x + box.w) [x, y] = [box.x, bottom + MARGIN];
    const end = y + HEADING + view.spec.h * scale;
    if (end > box.y + box.h) break;
    places.push({ ...view, x, y });
    bottom = Math.max(bottom, end);
    x += view.w * scale + MARGIN;
  }
  return { places, bottom };
}

/** Heights are drawn upwards, that is with a negative z. */
function drawFront(pen: Pen, piece: Piece, spec: FurnitureSpec, side: number, w: number, inRacks: Map<string, Carton>): void {
  pen.rect({ x: [-w / 2, w / 2], z: [-spec.h, 0] }, { fill: 'oat', line: 'soot' });
  spec.levels?.forEach((board, level) => {
    if (board.side !== side) return;
    pen.rect({ x: [-board.w / 2, board.w / 2], z: [-board.y, 0.03 - board.y] }, { fill: 'oak' });
    pen.text(String(level), { x: w / 2 + 7 / pen.scale, z: -board.y }, { size: 9, ink: 'clay' });
    const stretches = board.slots ?? board.cartons ?? 1;
    for (let index = 0; index < stretches; index++) {
      const middle = ((index + 0.5) / stretches - 0.5) * board.w;
      const slot = piece.slots[level]?.[index];
      const carton = inRacks.get(slotId(piece.id, level, index));
      if (slot?.product) drawUnits(pen, piece, level, slot, middle);
      if (carton) drawCarton(pen, carton, middle, board.y);
    }
  });
  for (const eye of [EYE_STANDING, EYE_CROUCHED]) {
    if (eye < spec.h) pen.path([{ x: -w / 2, z: -eye }, { x: w / 2, z: -eye }], { line: 'tomato', dash: [4, 3] });
  }
}

function slotsOf(piece: Piece, { h, levels = [] }: FurnitureSpec, side: number): FrontSlot[] {
  return levels.flatMap((board, level) => {
    const slots = board.side === side ? (board.slots ?? 0) : 0;
    const above = Math.min(h, ...levels.filter((other) => other.side === side && other.y > board.y).map(({ y }) => y - LABEL));
    const w = board.w / Math.max(1, slots);
    return Array.from({ length: slots }, (_, index): FrontSlot => ({
      id: slotId(piece.id, level, index),
      area: { x: [index * w - board.w / 2, (index + 1) * w - board.w / 2], z: [-above, -board.y] },
    }));
  });
}

/** The farthest first; what stands further back is paler. */
function drawUnits(pen: Pen, piece: Piece, level: number, { product, pulled, count }: Slot, middle: number): void {
  if (!product) return;
  const packing = slotPacking(piece.kind, level, product);
  const { w, h } = packages.get(products.get(product).package);
  const { ink, number } = markOf(product);
  const { y } = frontOf(piece, level, 0);
  for (const i of takenPlaces(packing, pulled, count).toReversed()) {
    const place = packing.places[i] as Place;
    const area: Rect = { x: [middle + place.x - w / 2, middle + place.x + w / 2], z: [-y - place.y - h, -y - place.y] };
    pen.rect(area, { fill: 'milk' });
    pen.rect(area, { fill: ink, alpha: 1 + place.z * 1.6 });
    pen.rect(area, { line: 'soot', width: 0.5 });
  }
  const isWide = packing.columns * w * pen.scale > 36;
  pen.text(isWide ? `${number}: ${count}/${packing.capacity}` : String(number), { x: middle, z: 0.055 - y }, { size: 9, on: 'oat' });
}

function drawCarton(pen: Pen, { product, count, open }: Carton, middle: number, y: number): void {
  const { w, h } = cartonPacking(product);
  const { number, ink } = markOf(product);
  pen.rect({ x: [middle - w / 2, middle + w / 2], z: [-y - h, -y] }, { fill: 'sand', line: 'cocoa' });
  const isWide = w * pen.scale > 28;
  pen.text(isWide ? `${number}: ${count}${open ? ', open' : ''}` : String(number), { x: middle, z: -y - h / 2 }, { size: 10, bold: true, on: ink });
}
