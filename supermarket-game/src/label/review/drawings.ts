/** Every drawing of the studio as a small poster, each in inks that suit it. */
import type { Ink } from '../../data/types';
import type { Area } from '../area';
import { print } from '../library';
import { pictures, type PictureName } from '../pictures';

type Inks = readonly [ground: Ink, main: Ink, dark: Ink, light: Ink];

const inks: Record<PictureName, Inks> = {
  apple: ['blush', 'tomato', 'bottle', 'paper'],
  pear: ['teal', 'butter', 'bottle', 'paper'],
  lemon: ['sky', 'lamp', 'bottle', 'paper'],
  slice: ['navy', 'apricot', 'ink', 'milk'],
  plum: ['mustard', 'plum', 'ink', 'blush'],
  cherries: ['ice', 'berry', 'bottle', 'milk'],
  strawberry: ['mint', 'tomato', 'bottle', 'paper'],
  currants: ['lilac', 'plum', 'ink', 'milk'],
  tomato: ['oat', 'tomato', 'bottle', 'paper'],
  cob: ['leaf', 'lamp', 'bottle', 'milk'],
  bean: ['bottle', 'butter', 'moss', 'milk'],
  pod: ['paper', 'leaf', 'bottle', 'milk'],
  carrot: ['navy', 'apricot', 'leaf', 'paper'],
  mushroom: ['moss', 'oat', 'cocoa', 'milk'],
  onion: ['plum', 'coral', 'soot', 'paper'],
  ear: ['sea', 'lamp', 'navy', 'milk'],
  loaf: ['paper', 'clay', 'cocoa', 'butter'],
  biscuit: ['tomato', 'pine', 'cocoa', 'milk'],
  bowl: ['mustard', 'tomato', 'cocoa', 'paper'],
  cup: ['clay', 'milk', 'cocoa', 'lamp'],
  coffeeBean: ['coral', 'cocoa', 'ink', 'apricot'],
  sardine: ['lamp', 'navy', 'ink', 'milk'],
  mackerel: ['sky', 'bottle', 'ink', 'milk'],
  tuna: ['coral', 'ink', 'soot', 'paper'],
  gull: ['tomato', 'milk', 'ink', 'lamp'],
  hen: ['mint', 'cocoa', 'ink', 'tomato'],
  cow: ['leaf', 'milk', 'ink', 'blush'],
  hare: ['lamp', 'cocoa', 'ink', 'milk'],
  cat: ['teal', 'ink', 'navy', 'lamp'],
  dog: ['butter', 'oak', 'cocoa', 'milk'],
  bee: ['sky', 'lamp', 'ink', 'milk'],
  sunFace: ['berry', 'lamp', 'plum', 'coral'],
  moonFace: ['navy', 'butter', 'ink', 'apricot'],
  laugh: ['tomato', 'apricot', 'ink', 'milk'],
  profile: ['mustard', 'blush', 'cocoa', 'tomato'],
  sea: ['paper', 'sea', 'navy', 'ice'],
  field: ['apricot', 'moss', 'bottle', 'butter'],
  wheel: ['oat', 'sea', 'navy', 'milk'],
  windmill: ['sky', 'coral', 'plum', 'milk'],
  daisy: ['leaf', 'milk', 'mustard', 'butter'],
  tulip: ['milk', 'tomato', 'bottle', 'blush'],
  rose: ['ice', 'berry', 'bottle', 'blush'],
  olive: ['oat', 'leaf', 'bottle', 'plum'],
  feather: ['lilac', 'milk', 'navy', 'berry'],
};

const SIDE = 124;
const square: Area = { map: 'face', w: SIDE, h: SIDE, tall: SIDE, front: { x: 0, y: 0, w: SIDE, h: SIDE }, read: { x: 0, y: 0, w: SIDE, h: SIDE }, sides: [], quiet: [] };

/** Fills the sheet with all of them, or with those named. */
export function drawAll(ctx: CanvasRenderingContext2D, width: number, height: number, only: readonly string[] = []): void {
  const names = (Object.keys(pictures) as PictureName[]).filter((name) => only.length === 0 || only.includes(name));
  let columns = 1;
  while (Math.ceil(names.length / columns) * (width / columns) > height) columns++;
  const side = Math.floor(width / columns);
  names.forEach((name, i) => {
    const [ground, main, dark, light] = inks[name];
    const { canvas } = print(square, { inks: [main, dark, light], paper: ground, name }, { width: side, height: side }, (press) =>
      press.move({ x: SIDE / 2, y: SIDE / 2 }, () => pictures[name](press, { main, dark, light, screen: { pitch: 2.6 } })),
    );
    ctx.drawImage(canvas, (i % columns) * side, Math.floor(i / columns) * side);
  });
}
