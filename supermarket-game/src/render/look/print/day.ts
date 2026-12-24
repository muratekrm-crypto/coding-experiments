/** The inks of an hour: a few of them written down by hand, and a smooth way between. */
import { Vector3 } from 'three';
import { linear } from '../../material/inks';
import type { HourNow } from '../hours';

interface Hour {
  at: number;
  /** What a white surface in the middle of the shop has from all sides, and one in the street. */
  level: number;
  street: number;
  /** White paper in the sun, in the light of the room, and in the shade. */
  sun: string;
  room: string;
  shade: string;
  /** The sky above and behind the harbour. */
  high: string;
  low: string;
}

const HOURS: readonly Hour[] = [
  { at: 5, level: 0.3, street: 0.1, sun: '#F0A27A', room: '#C9C4DE', shade: '#A9A9D0', high: '#232B5E', low: '#7A5E94' },
  { at: 6.2, level: 0.2, street: 0.25, sun: '#FFB27E', room: '#EBD9D6', shade: '#D8CDE6', high: '#5F72AC', low: '#F3A78A' },
  { at: 7.2, level: 0.24, street: 0.45, sun: '#FFD694', room: '#FBEDE0', shade: '#F6EEF6', high: '#8FB6D2', low: '#FFD9A8' },
  { at: 9, level: 0.38, street: 0.6, sun: '#FFE7A8', room: '#FFF6EA', shade: '#FFFFFF', high: '#8CC2D8', low: '#F8ECCB' },
  { at: 13, level: 0.46, street: 0.65, sun: '#FFF3C6', room: '#FFFAF0', shade: '#FCFFFF', high: '#7DBDDA', low: '#E9F3E4' },
  { at: 16, level: 0.42, street: 0.6, sun: '#FFE4A2', room: '#FFF4E4', shade: '#FFFAFA', high: '#84BED6', low: '#F9EBC8' },
  { at: 17.5, level: 0.38, street: 0.55, sun: '#FFC880', room: '#FFEBD6', shade: '#FFF0F2', high: '#8AB4CC', low: '#FFDCA6' },
  { at: 18.6, level: 0.36, street: 0.5, sun: '#FFB47E', room: '#F8D9CC', shade: '#F4DCE6', high: '#8292BE', low: '#FFB07A' },
  { at: 19.6, level: 0.34, street: 0.35, sun: '#F7A07C', room: '#DDBEC8', shade: '#D2BEDC', high: '#54569A', low: '#F47F62' },
  { at: 20.4, level: 0.36, street: 0.16, sun: '#EE9A80', room: '#C4BAD6', shade: '#AAA6D0', high: '#2B2F68', low: '#A2608A' },
  { at: 23, level: 0.36, street: 0.13, sun: '#EE9A80', room: '#BEB8D8', shade: '#A0A0CE', high: '#171C42', low: '#3A3F7E' },
];
const LAMP = linear('#FFDC8C');

/** What the shader is told: see shade.ts. */
export const day = {
  uOwnLevel: { value: new Vector3(0.4, 0.6, 0) },
  uOwnSunInk: { value: new Vector3(1, 0.9, 0.6) },
  uOwnRoomInk: { value: new Vector3(1, 1, 1) },
  uOwnShadeInk: { value: new Vector3(1, 1, 1) },
  uOwnHigh: { value: new Vector3() },
  uOwnLow: { value: new Vector3() },
  uOwnCut: { value: new Vector3() },
  uOwnLampInk: { value: new Vector3(...LAMP) },
};

const rows = HOURS.map(({ level, street, sun, room, shade, high, low }) => [level, street, 0, ...[sun, room, shade, high, low].flatMap(linear)]);

/** Runs in every picture, so it makes nothing new. */
export function turnTo(hour: number, { lamps, sunward }: HourNow): void {
  let i = 0;
  while (i < HOURS.length - 2 && hour >= (HOURS[i + 1] as Hour).at) i++;
  const [from, to] = [(HOURS[i] as Hour).at, (HOURS[i + 1] as Hour).at];
  const t = Math.min(1, Math.max(0, (hour - from) / (to - from)));
  const share = t * t * (3 - 2 * t);
  const [a, b] = [rows[i] as number[], rows[i + 1] as number[]];
  const mix = (target: Vector3, at: number) => {
    for (let k = 0; k < 3; k++) target.setComponent(k, (a[at + k] as number) + ((b[at + k] as number) - (a[at + k] as number)) * share);
  };
  mix(day.uOwnLevel.value, 0);
  day.uOwnLevel.value.z = lamps;
  // In the morning the sun stands at the right and the cut falls to the right, in the evening to the left.
  day.uOwnCut.value.set(2.6, 0.16, (-0.28 * sunward.x) / (Math.abs(sunward.x) + 0.3));
  mix(day.uOwnSunInk.value, 3);
  mix(day.uOwnRoomInk.value, 6);
  mix(day.uOwnShadeInk.value, 9);
  mix(day.uOwnHigh.value, 12);
  mix(day.uOwnLow.value, 15);
}
