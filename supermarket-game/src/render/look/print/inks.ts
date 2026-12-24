/** The second ink of everything: what lies in the shade has a partner chosen by hand, never the same colour with black in it. */
import type { Ink } from '../../../data/types';
import { linear } from '../../material/inks';

/** An ink as GLSL. */
export const glsl = (hex: string): string => `vec3(${linear(hex).map((part) => part.toFixed(4)).join(', ')})`;

/** Where hardly any light gets, all things are printed with this one: corners, the inside of shelves, the night. */
export const DEEP = '#20264D';
/** What it turns into far away, where a printer takes one ink out. */
export const FAR = '#666AA0';
/** The same after sunset. */
export const DUSK = '#484F98';
/** Where light touches: the paper itself, a little warm. */
export const PAPER = '#FFF4DA';

export const shades: Readonly<Record<Ink, string>> = {
  ink: '#1B1D33', soot: '#2A2A48', cocoa: '#3F2C4A', clay: '#6A4B5E', sand: '#9A88A0', oat: '#B3A6BE', paper: '#BFB5CA', milk: '#CEC8DA',
  tomato: '#9C2A4A', coral: '#B85070', apricot: '#BE7076', lamp: '#C47F5A', mustard: '#B4743A', butter: '#C0A084',
  moss: '#2F4E58', leaf: '#46706C', mint: '#6F9DAE', bottle: '#1A3A58',
  teal: '#1D5478', sea: '#2A4A8A', sky: '#90A8D0', navy: '#1C2650', ice: '#AAB8DA',
  plum: '#4A2456', berry: '#742A62', blush: '#C08088', lilac: '#8A7CBC',
  steel: '#6C7899', brass: '#94685A', oak: '#87585E', walnut: '#4C3350', pine: '#AC8590',
  bulk_blue: '#40587F', hazard: '#B89A50',
};

/** Skin from light to dark: how bright its ink is, then its shade, the red seam where the light ends, and what it is in the sun. */
export const skins: readonly (readonly [ink: string, light: string, shade: string, seam: string, sun: string])[] = [
  ['#5A3F30', '#704C39', '#55363E', '#83383A', '#AB724B'],
  ['#8C6A50', '#96704F', '#6E434C', '#99463C', '#C9966A'],
  ['#B98550', '#C28B58', '#99595A', '#BB6243', '#EDB272'],
  ['#C9AE86', '#D3AF85', '#B98074', '#CB7A58', '#F3D09C'],
  ['#EDB9A4', '#F1BDA6', '#D8958A', '#E37F6C', '#FFDFC2'],
];
