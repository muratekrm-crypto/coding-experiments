/** Lids, caps and the plain labels of a brand are in its own colour. */
import type { BrandId, Ink } from '../../data/types';

/** After the ideas for the brands in docs/content.md E. */
const COLOURS: Readonly<Record<BrandId, Ink>> = {
  osk: 'tomato', fennimore: 'teal', kettleby: 'mustard', millrace: 'sea', bramble_end: 'berry', nonna_pia: 'tomato', tidewell: 'navy',
  ladle_and_co: 'coral', hoppers: 'lamp', brasko: 'cocoa', olio_vesta: 'moss', dunmere: 'sky', holloway_farm: 'clay', tolly: 'mustard',
  perlman: 'plum', crackle_and_daughters: 'tomato', plim: 'teal', orchard_and_ash: 'leaf', floe: 'sea', tibbets: 'clay', sudswell: 'teal',
  plume: 'lilac', gull_and_co: 'tomato', whiskerby: 'coral', olivane: 'leaf', dr_demir: 'bottle', blom: 'berry', moen: 'cocoa',
};

export const colourOf = (brand: BrandId | null): Ink => (brand && COLOURS[brand]) || 'clay';
