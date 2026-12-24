/** Where each piece of money lies: on the tray, in the open palm, between the fingers of a customer. And goods in a bag or basket. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Lying } from '../../render/people/contents';
import { isNote, type Piece as Money } from '../../shared/coins';

/** The dish of the tray, inside: half its width and depth, in metres. */
const DISH = { x: 0.122, z: 0.078 };
/** From one coin to the next in a row, and the thickness of one. */
const APART = { x: 0.0355, z: 0.0365 };
const HIGH = 0.0032;
const ROWS = 4;
/**
 * What is to be given lies in the open palm as on a small tray: from the ball of the hand over its hollow to the fingers,
 * askew as those are, and rising with them. Here is the middle of its lower edge, up is out of the hand, the fingers point away.
 */
const IN_HAND = new Matrix4().makeRotationZ(Math.PI)
  .multiply(new Matrix4().makeTranslation(0.02, 0.015, 0.045))
  .multiply(new Matrix4().makeRotationX(0.14))
  .multiply(new Matrix4().makeRotationY(0.36));
/** From one note to the next one on it, printed and folded as they are: with less the lower one shows through. */
const SHEET = 0.0022;
/** Radians by which each of them is turned in the palm, about the ball of the hand: a fan, the first one nearest to the thumb, and one can read them all. */
const FAN = [0.1, -0.1, -0.28, 0, -0.19];

/** Nobody lays things out with a ruler: −0.5 to 0.5, always the same for the same two whole numbers. */
export function askew(one: number, other: number): number {
  let n = Math.imul(one + 1, 374761393) ^ Math.imul(other + 1, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296 - 0.5;
}

/** Piece number `place` of all these on the tray: notes to the left, coins to the right of them in rows, further ones on top. */
export function onTray(pieces: readonly Money[], place: number, into: Matrix4): Matrix4 {
  const notes = pieces.filter(isNote).length;
  const before = pieces.slice(0, place).filter(isNote).length;
  if (isNote(pieces[place] as Money)) {
    const hasCoins = notes < pieces.length;
    const spread = Math.min(hasCoins ? 0.03 : 0.085, (notes - 1) * 0.04);
    const x = 0.038 - DISH.x + (notes > 1 ? (before / (notes - 1)) * spread : hasCoins ? 0.012 : 0.05);
    return into.makeRotationY(((before % 3) - 1) * 0.07 + 0.04).setPosition(x, 0.001 + before * SHEET, 0.004 - (before % 2) * 0.008);
  }
  const i = place - before;
  const left = notes === 0 ? 0.022 - DISH.x : 0.008 + Math.min(1, notes - 1) * 0.012;
  const columns = Math.max(1, Math.floor((DISH.x - 0.018 - left) / APART.x) + 1);
  const layer = Math.floor(i / (columns * ROWS));
  const [column, row] = [Math.floor((i % (columns * ROWS)) / ROWS), i % ROWS];
  const shift = layer % 2 ? 0.5 : 0;
  return into
    .makeRotationY(askew(i, 0))
    .setPosition(left + (column + shift * 0.6) * APART.x + askew(i, 1) * 0.007, 0.0006 + layer * HIGH, (row - (ROWS - 1) / 2 + shift * 0.4) * APART.z + askew(i, 2) * 0.007);
}

/** Piece number `slot` of its kind. The notes lie on the receipt, and on so many `notes` a small heap of coins. */
export function inPalm(piece: Money, slot: number, notes: number, into: Matrix4): Matrix4 {
  if (isNote(piece)) {
    const turn = FAN[slot % FAN.length] as number;
    into.makeRotationY(turn).setPosition(-Math.sin(turn) * 0.056, (slot + 1) * SHEET, -0.006 - Math.cos(turn) * 0.056);
  } else {
    const [layer, place] = [Math.floor(slot / 6), slot % 6];
    const turn = place * 1.257 + layer * 0.6;
    const far = place === 0 ? 0 : 0.021;
    into.makeRotationY(slot * 1.9).setPosition(Math.sin(turn) * far, notes * SHEET + 0.001 + layer * HIGH * 1.4 + (place > 0 ? 0.0024 : 0), Math.cos(turn) * far * 0.9 - 0.046);
  }
  return into.premultiply(IN_HAND);
}

export const slipInPalm = (into: Matrix4): Matrix4 => into.copy(IN_HAND);

/** Coins for whoever serves, in rows beside the tray, on the wood of the counter. */
export function inTips(place: number, into: Matrix4): Matrix4 {
  const [column, row] = [place % 3, Math.floor(place / 3)];
  return into.makeRotationY(place * 1.7).setPosition(0.51 + column * 0.0365 + askew(place, 1) * 0.004, 0.9207, 0.2 - row * 0.038 + askew(place, 2) * 0.004);
}

/** Change and receipt of somebody who had to go for a moment: on the counter before the tray, in its metres. */
export const ASIDE = { money: { x: 0.335, y: 0.9207, z: 0 }, slip: { x: 0.19, y: 0.9207, z: 0.03 } };

/** The desk with the picture keys: on the side of the right hand, in front of the belt. */
export const PICTURE_KEYS = { x: -0.375, y: 0.9207, z: -0.397 };

const ONE = new Vector3(1, 1, 1);
const [at, turn] = [new Vector3(), new Quaternion()];

/** In the metres of the bag or basket. What finds no place any more sinks between the others. */
export function inVessel(lying: Lying | null, into: Matrix4): Matrix4 {
  if (!lying) return into.identity().setPosition(0, 0.02, 0);
  const [x, y, z, w] = lying.turn;
  return into.compose(at.set(lying.x, lying.y, lying.z), turn.set(x, y, z, w), ONE);
}

/** The axes of the socket of a hand look out of the palm, back to the wrist and to the thumb. Flat under the fingers of one that pays, as it will lie on the tray; and flat on the palm of one that is held out. */
const UNDER_FINGERS = new Matrix4().set(0, -1, 0, 0.012, -1, 0, 0, -0.055, 0, 0, -1, 0.012, 0, 0, 0, 1);
const ON_PALM = new Matrix4().set(0, 1, 0, -0.012, 0, 0, -1, -0.03, -1, 0, 0, 0, 0, 0, 0, 1);
const aside = new Matrix4();

/** In the hand of a customer, against its socket: a few pieces, one on the other. `isOpen`: it is held out for them, and does not pay. */
export function inTheirs(place: number, isOpen: boolean, into: Matrix4): Matrix4 {
  return into.copy(isOpen ? ON_PALM : UNDER_FINGERS).multiply(aside.makeTranslation(((place % 3) - 1) * 0.006, (place % 6) * 0.0022, (place % 4) * 0.004));
}
