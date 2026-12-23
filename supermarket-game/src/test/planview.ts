/**
 * The shop on paper, for developers: `?plan=1`, or `node tools/shot.mjs --plan`. It shows what is in the state and
 * needs no 3D, so that simulation work can be seen. `?plan=plot` shows all twelve rooms, `?plan=<layer>` adds a
 * layer from plan/layers.ts, `?plan=near:3:-2:6` shows only the 6 m around x 3, z −2, without the lists; several
 * words are joined by commas.
 */
import type { Ctx, Module } from '../app';
import { furniture, palette, rooms, street } from '../data/index';
import { clockText, seasonOf, weekdayOf } from '../shared/calendar';
import type { Rect } from '../shared/grid';
import { capitalise, plural } from '../shared/text';
import type { WorldState } from '../sim/types';
import {
  countStock, drawCartons, drawFurniture, drawGround, drawLight, drawPeople, drawRoomNames, drawRooms, drawWalls,
} from './plan/floor';
import { drawFronts } from './plan/fronts';
import { markOf } from './plan/goods';
import { layers } from './plan/layers';
import { createPen, writeText, type Box, type Pen } from './plan/pen';

const DAYS = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const MARGIN = 24;
const RULER = 26;

let canvas: HTMLCanvasElement | null = null;

export const planView: Module = {
  id: 'plan_view',
  init({ root }) {
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'display: block; width: 100%; height: 100%';
    root.append(canvas);
  },
  frame(ctx) {
    if (canvas) drawPlan(canvas, ctx, (new URLSearchParams(location.search).get('plan') ?? '').split(','));
  },
};

function drawPlan(on: HTMLCanvasElement, { sim: { state, derived } }: Ctx, words: string[]): void {
  const sharpness = window.devicePixelRatio;
  const [width, height] = [window.innerWidth, window.innerHeight];
  on.width = width * sharpness;
  on.height = height * sharpness;
  const sheet = on.getContext('2d');
  if (!sheet) return;
  sheet.scale(sharpness, sharpness);
  sheet.fillStyle = palette.paper;
  sheet.fillRect(0, 0, width, height);

  const owned = (id: string) => id in state.shop.rooms;
  const near = words.find((word) => word.startsWith('near:'))?.split(':').slice(1).map(Number);
  const area = near ? areaNear(near, width / (height - 64 - RULER)) : words.includes('plot') ? plotArea() : areaOf(rooms.all.filter(({ id, use }) => owned(id) && use !== 'outside'));
  const top = 64;
  const shape = (area.x[1] - area.x[0]) / (area.z[1] - area.z[0]);
  const planHeight = height - top - MARGIN - RULER;
  const planWidth = Math.min(planHeight * shape, near ? width - 2 * MARGIN : width * 0.62);
  const box: Box = { x: MARGIN + RULER, y: top + RULER, w: planWidth, h: planHeight };

  drawTitle(sheet, state);
  const pen = createPen(sheet, area, box);
  sheet.save();
  sheet.beginPath();
  sheet.rect(box.x, box.y, box.w, box.h);
  sheet.clip();
  drawGround(pen, area);
  drawRooms(pen, owned);
  drawWalls(pen, derived, owned);
  drawLight(pen, state);
  drawRoomNames(pen, owned);
  drawFurniture(pen, state);
  drawCartons(pen, state);
  const chosen = layers.filter(({ id }) => words.includes(id));
  for (const layer of chosen) if (!layer.over) layer.draw(pen, state, derived);
  drawPeople(pen, state);
  for (const layer of chosen) if (layer.over) layer.draw(pen, state, derived);
  sheet.restore();
  drawRulers(pen, area);
  if (near) return;

  const side: Box = { x: box.x + box.w + 32, y: top, w: 0, h: height - top - MARGIN };
  side.w = width - side.x - MARGIN;
  const isWide = side.w > 640;
  const over = chosen.flatMap(({ front }) => front?.(state, derived) ?? []);
  const below = drawFronts(sheet, { ...side, h: side.h - (isWide ? 240 : Math.min(480, side.h / 2)) }, state, over) + 34;
  const endOfList = drawStockList(sheet, side.x, below, height - MARGIN, state);
  const notes = chosen.flatMap(({ notes: write }) => (write ? [write(state, derived)] : []));
  if (isWide) drawKey(sheet, side.x + 340, below, height, state, notes);
  else drawKey(sheet, side.x, endOfList + 26, height, state, notes);
}

function areaOf(list: readonly Rect[]): Rect {
  const edge = (pick: (r: Rect) => number, best: (...all: number[]) => number) => best(...list.map(pick));
  return {
    x: [edge((r) => r.x[0], Math.min) - 0.75, edge((r) => r.x[1], Math.max) + 0.75],
    z: [edge((r) => r.z[0], Math.min) - 0.75, street.pavement[1] + 0.25],
  };
}

/** `size` metres from top to bottom, as wide as the picture. */
function areaNear([x = 0, z = 0, size = 6]: number[], shape: number): Rect {
  return { x: [x - (size * shape) / 2, x + (size * shape) / 2], z: [z - size / 2, z + size / 2] };
}

function plotArea(): Rect {
  const { x, z } = areaOf(rooms.all);
  return { x: [x[0], street.sideStreet[1]], z };
}

function drawTitle(sheet: CanvasRenderingContext2D, state: WorldState): void {
  const { day, time, phase } = state.clock;
  const title = `Day ${day}, ${DAYS[weekdayOf(day)]}, ${seasonOf(day)}  ·  ${clockText(time)}  ·  ${capitalise(phase)}`;
  const pieces = Object.keys(state.shop.furniture).length;
  const people = Object.keys(state.bodies).length;
  const facts = [
    `seed ${state.seed}`, `tick ${state.tick}`, plural(pieces, 'piece of furniture', 'pieces of furniture'),
    plural(Object.keys(state.shop.cartons).length, 'carton'), plural(people, 'person', 'people'),
  ];
  writeText(sheet, title, MARGIN, 26, { size: 20, bold: true, align: 'left' });
  writeText(sheet, facts.join('  ·  '), MARGIN, 48, { size: 12, ink: 'cocoa', align: 'left' });
}

/** World coordinates in metres, x along the top and z down the side. */
function drawRulers(pen: Pen, area: Rect): void {
  for (let x = Math.ceil(area.x[0]); x <= area.x[1]; x++) {
    pen.path([{ x, z: area.z[0] }, { x, z: area.z[0] - 6 / pen.scale }], { line: 'clay' });
    pen.text(x === 0 ? 'x 0' : String(x).replace('-', '−'), { x, z: area.z[0] - 14 / pen.scale }, { size: 10, ink: 'clay' });
  }
  for (let z = Math.ceil(area.z[0]); z <= area.z[1]; z++) {
    pen.path([{ x: area.x[0], z }, { x: area.x[0] - 6 / pen.scale, z }], { line: 'clay' });
    pen.text(z === 0 ? 'z 0' : String(z).replace('-', '−'), { x: area.x[0] - 9 / pen.scale, z }, { size: 10, ink: 'clay', align: 'right' });
  }
}

/** Returns how far down it reaches. */
function drawStockList(sheet: CanvasRenderingContext2D, x: number, y: number, bottom: number, state: WorldState): number {
  const [onShelvesAt, inCartonsAt] = [x + 235, x + 305];
  const heading = { align: 'right', bold: true } as const;
  writeText(sheet, 'Product', x + 26, y, { ...heading, align: 'left' });
  writeText(sheet, 'on shelves', onShelvesAt, y, heading);
  writeText(sheet, 'in cartons', inCartonsAt, y, heading);
  const stock = countStock(state);
  const lines = Math.max(1, Math.floor((bottom - y) / 18) - 2);
  let line = y + 2;
  for (const { product, name, onShelves, inCartons } of stock.slice(0, lines)) {
    line += 18;
    const { number, ink } = markOf(product);
    writeText(sheet, String(number).padStart(2, '\u2007'), x + 9, line, { bold: true, on: ink });
    writeText(sheet, name, x + 26, line, { align: 'left', size: 12 });
    writeText(sheet, String(onShelves), onShelvesAt, line, { align: 'right', size: 12 });
    writeText(sheet, String(inCartons), inCartonsAt, line, { align: 'right', size: 12 });
  }
  if (stock.length > lines) writeText(sheet, `and ${stock.length - lines} more`, x + 26, (line += 18), { align: 'left', ink: 'clay' });
  return line;
}

/** What the layers have to say comes first. */
function drawKey(sheet: CanvasRenderingContext2D, x: number, y: number, bottom: number, state: WorldState, notes: readonly string[][]): void {
  const others = Object.values(state.shop.furniture).filter(({ kind }) => !furniture.get(kind).levels);
  const lists: [string, string[]][] = [
    ...notes.map(([title = '', ...lines]): [string, string[]] => [title, lines]),
    ['Other furniture', others.map(({ id, kind }) => `${id} ${furniture.get(kind).name}`)],
    [
      'How to read the plan',
      [
        'Shelves show one bar per board, the lowest at the edge.',
        'Triangles mark the sides that can be used.',
        'Labels say product: units, on fronts also the room for them.',
        'The number beside a board is its level.',
        'Red lines are eye heights, standing and crouched.',
        'Dotted circles are the reach of lamps; a white lamp is off.',
        'Fans show where people look: 4.5 m, 60° to each side.',
      ],
    ],
  ];
  let line = y;
  for (const [title, items] of lists) {
    if (line + items.length * 16 + 10 > bottom) break;
    writeText(sheet, title, x, line, { align: 'left', bold: true });
    for (const item of items) writeText(sheet, item, x, (line += 16), { align: 'left', ink: 'soot' });
    line += 26;
  }
}
