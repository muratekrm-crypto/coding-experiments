// Pictures without dependencies: PNG in and out, the drawn mouse pointer, and contact sheets (ImageMagick).
import zlib from 'node:zlib';
import fs from 'node:fs';
import { spawn } from 'node:child_process';

// ---------------------------------------------------------------- PNG

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function readChunks(png) {
  if (!png.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG');
  const idat = [];
  let head = null;
  for (let at = 8; at < png.length;) {
    const size = png.readUInt32BE(at);
    const type = png.toString('latin1', at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') {
      head = { width: data.readUInt32BE(0), height: data.readUInt32BE(4), depth: data[8], color: data[9], interlace: data[12] };
    } else if (type === 'IDAT') idat.push(data);
    at += size + 12;
  }
  const bpp = head.color === 6 ? 4 : head.color === 2 ? 3 : 0;
  if (!bpp || head.depth !== 8 || head.interlace) throw new Error('unsupported PNG kind');
  return { ...head, bpp, rows: zlib.inflateSync(Buffer.concat(idat)) };
}

function chunk(type, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(zlib.crc32(out.subarray(4, 8 + data.length)) >>> 0, 8 + data.length);
  return out;
}

function writePng({ width, height, color, rows }, level) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head[8] = 8;
  head[9] = color;
  return Buffer.concat([SIGNATURE, chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows, { level })), chunk('IEND', Buffer.alloc(0))]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

// Undoes the row filters. raw has no filter bytes.
function unfilter(rows, width, height, bpp) {
  const stride = width * bpp;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const kind = rows[y * (stride + 1)];
    const from = y * (stride + 1) + 1;
    const to = y * stride;
    const up = to - stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? raw[to + i - bpp] : 0;
      const b = y ? raw[up + i] : 0;
      let add = 0;
      if (kind === 1) add = a;
      else if (kind === 2) add = b;
      else if (kind === 3) add = (a + b) >> 1;
      else if (kind === 4) add = paeth(a, b, y && i >= bpp ? raw[up + i - bpp] : 0);
      raw[to + i] = rows[from + i] + add;
    }
  }
  return raw;
}

export function decodePng(png) {
  const { width, height, bpp, rows } = readChunks(png);
  const raw = unfilter(rows, width, height, bpp);
  const rgba = Buffer.alloc(width * height * 4, 255);
  for (let i = 0; i < width * height; i++) raw.copy(rgba, i * 4, i * bpp, i * bpp + bpp);
  return { width, height, rgba };
}

export function encodePng({ width, height, rgba }) {
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) rgba.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return writePng({ width, height, color: 6, rows }, 6);
}

// Draws a sprite into a PNG at x, y (its hot spot), enlarged by a whole number.
export function stampPng(png, sprite, x, y, zoom = 1) {
  const image = readChunks(png);
  const { width, height, bpp, rows } = image;
  const stride = width * bpp;
  const left = Math.round(x) - sprite.hotX * zoom;
  const top = Math.round(y) - sprite.hotY * zoom;
  const y0 = Math.max(0, top), y1 = Math.min(height, top + sprite.height * zoom);
  if (y0 >= y1 || left >= width || left + sprite.width * zoom <= 0) return png;
  const raw = unfilter(rows, width, Math.min(height, y1 + 1), bpp);
  for (let py = y0; py < y1; py++) {
    for (let px = Math.max(0, left); px < Math.min(width, left + sprite.width * zoom); px++) {
      const s = (Math.floor((py - top) / zoom) * sprite.width + Math.floor((px - left) / zoom)) * 4;
      const alpha = sprite.rgba[s + 3] / 255;
      const at = py * stride + px * bpp;
      for (let c = 0; c < 3; c++) raw[at + c] = Math.round(raw[at + c] * (1 - alpha) + sprite.rgba[s + c] * alpha);
    }
  }
  // Only the rows that changed, and the one below them, need new bytes: "Up" filter for each.
  for (let py = y0; py < Math.min(height, y1 + 1); py++) {
    const to = py * (stride + 1);
    rows[to] = 2;
    for (let i = 0; i < stride; i++) rows[to + 1 + i] = raw[py * stride + i] - (py ? raw[(py - 1) * stride + i] : 0);
  }
  return writePng(image, 2);
}

// ---------------------------------------------------------------- pointer pictures

// # black, o white, the rest is see-through.
const ART = {
  arrow: [0, 0, `
#
##
#o#
#oo#
#ooo#
#oooo#
#ooooo#
#oooooo#
#ooooooo#
#oooooooo#
#ooooooooo#
#oooooooooo#
#oooooo#####
#ooo#oo#
#oo##oo#
#o#  #oo#
##   #oo#
#     #oo#
      #oo#
       ##`],
  hand: [5, 0, `
     ##
    #oo#
    #oo#
    #oo#
    #oo#
    #oo###
    #oo#oo###
    #oo#oo#oo##
    #oo#oo#oo#o#
 ## #oo#oo#oo#oo#
#oo##oooooooo#oo#
#ooo#ooooooooooo#
 #oo#ooooooooooo#
  #oooooooooooo#
  #oooooooooooo#
   #ooooooooooo#
   #oooooooooo#
    #oooooooo#
    #oooooooo#
    ##########`],
  open: [8, 8, `
       ##
   ## #oo###
  #oo##oo#oo#
  #oo##oo#oo# #
   #oo#oo#oo##o#
   #oo#oo#oo#oo#
 ## #oooooooooo#
#oo##oooooooooo#
#ooo#ooooooooo#
 #ooooooooooo#
  #oooooooooo#
   #ooooooooo#
    #ooooooo#
     #oooooo#
     ########`],
  fist: [8, 6, `
    ## ## ##
   #oo#oo#oo##
   #oo#oo#oo#o#
    #oooooooooo#
   ##oooooooooo#
  #oooooooooooo#
  #oooooooooooo#
   #oooooooooo#
    #ooooooooo#
     #ooooooo#
     #ooooooo#
     #########`],
  cross: [8, 8, `
       ooo
       o#o
       o#o
       o#o
       o#o
       o#o
       ooo
ooooooo   ooooooo
o#####o # o#####o
ooooooo   ooooooo
       ooo
       o#o
       o#o
       o#o
       o#o
       o#o
       ooo`],
  text: [4, 8, `
ooo   ooo
o##o o##o
ooo#o#ooo
   o#o
   o#o
   o#o
   o#o
   o#o
   o#o
   o#o
   o#o
   o#o
   o#o
ooo#o#ooo
o##o o##o
ooo   ooo`],
  move: [8, 8, `
        #
       #o#
      #ooo#
     #ooooo#
      ##o##
   #   #o#   #
  #o#  #o#  #o#
 #oo####o####oo#
#ooooooooooooooo#
 #oo####o####oo#
  #o#  #o#  #o#
   #   #o#   #
      ##o##
     #ooooo#
      #ooo#
       #o#
        #`],
  no: [7, 7, `
     #####
   ##ooooo##
  #oo#####oo#
 #ooo#   #oo#
 #oooo#   #oo#
#oo#ooo#   #oo#
#oo##ooo#  #oo#
#oo# #ooo# #oo#
#oo#  #ooo##oo#
#oo#   #ooo#oo#
 #oo#   #oooo#
 #oo#   #ooo#
  #oo#####oo#
   ##ooooo##
     #####`],
};

const sprites = {};
for (const [name, [hotX, hotY, art]] of Object.entries(ART)) {
  const lines = art.split('\n').slice(1);
  const width = Math.max(...lines.map((l) => l.length));
  const rgba = Buffer.alloc(width * lines.length * 4);
  lines.forEach((line, y) => [...line].forEach((ch, x) => {
    if (ch === '#') rgba.writeUInt32BE(0x000000ff, (y * width + x) * 4);
    if (ch === 'o') rgba.writeUInt32BE(0xffffffff, (y * width + x) * 4);
  }));
  sprites[name] = { name, width, height: lines.length, hotX, hotY, rgba };
}

const KEYWORDS = {
  none: null, pointer: 'hand', grab: 'open', grabbing: 'fist', crosshair: 'cross', cell: 'cross',
  text: 'text', 'vertical-text': 'text', move: 'move', 'all-scroll': 'move', 'not-allowed': 'no', 'no-drop': 'no',
};

// The sprite for a CSS cursor keyword; null when the page hides the cursor.
export function spriteFor(keyword) {
  const name = keyword in KEYWORDS ? KEYWORDS[keyword] : 'arrow';
  return name && sprites[name];
}

// ---------------------------------------------------------------- contact sheets

const FONT = ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'].find((f) => fs.existsSync(f));

function run(program, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let said = '';
    child.stderr.on('data', (d) => { said += d; });
    child.on('error', reject);
    child.on('close', (code) => (code ? reject(new Error(`${program} failed: ${said.slice(0, 300)}`)) : resolve()));
  });
}

// tiles: [{ file, label, view:{width,height}, crop?, pointer?: {x, y, file, hotX, hotY}, path?: [[x,y],...] }]
// view is the page size in page pixels; pointer and path are in page pixels too.
export async function contactSheet(out, tiles, { cols, tile }) {
  const { crop } = tiles[0];
  const biggest = tiles.reduce((a, t) => Math.max(a, t.view.width), 0);
  cols ??= tiles.length <= 2 ? tiles.length : Math.ceil(Math.sqrt(tiles.length));
  tile ??= Math.min(crop ? Math.max(crop.width, 480) : biggest, Math.max(240, Math.floor(1920 / cols)));
  const heightOf = (t) => Math.max(1, Math.round((tile * (crop ?? t.view).height) / (crop ?? t.view).width));
  const bar = 22;
  const args = ['-limit', 'thread', '1', '-background', '#202020'];
  for (let row = 0; row < tiles.length; row += cols) {
    const group = tiles.slice(row, row + cols);
    const tall = Math.max(...group.map(heightOf));
    args.push('(');
    for (const t of group) {
      const cut = crop ?? { x: 0, y: 0, ...t.view };
      const zoom = tile / cut.width;
      const place = (x, y) => [(x - cut.x) * zoom, (y - cut.y) * zoom];
      args.push('(', t.file);
      if (crop) {
        args.push('-resize', `${t.view.width}x${t.view.height}!`, '-crop', `${cut.width}x${cut.height}+${cut.x}+${cut.y}`, '+repage');
      }
      args.push('-resize', `${tile}x${heightOf(t)}!`);
      if (t.path?.length > 1) {
        const points = t.path.map(([x, y]) => place(x, y).map((v) => v.toFixed(1)).join(',')).join(' ');
        args.push('-fill', 'none', '-stroke', '#ffffffb0', '-strokewidth', '4', '-draw', `polyline ${points}`);
        args.push('-stroke', '#e0202080', '-strokewidth', '2', '-draw', `polyline ${points}`, '-stroke', 'none');
      }
      if (t.pointer) {
        const [x, y] = place(t.pointer.x, t.pointer.y);
        const at = (v) => (v < 0 ? '-' : '+') + Math.abs(Math.round(v));
        args.push('-gravity', 'NorthWest', t.pointer.file, '-geometry', at(x - t.pointer.hotX) + at(y - t.pointer.hotY), '-composite');
      }
      args.push('-gravity', 'NorthWest', '-extent', `${tile}x${tall}`, '-gravity', 'SouthWest', '-splice', `0x${bar}`);
      if (FONT) args.push('-font', FONT);
      const room = Math.floor(tile / 7.2);
      const label = t.label.length > room ? `${t.label.slice(0, room - 2)}..` : t.label;
      args.push('-pointsize', '13', '-fill', '#f0f0f0', '-annotate', '+5+4', ` ${label.replace(/\\/g, '\\\\').replace(/%/g, '%%')}`);
      args.push('-bordercolor', '#202020', '-border', '2', ')');
    }
    args.push('+append', ')');
  }
  args.push('-append', out);
  await run('convert', args);
}
