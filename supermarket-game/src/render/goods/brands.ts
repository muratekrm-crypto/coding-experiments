/** Lids, caps and the plain labels of a brand are in its own colour. */
import type { BrandId, Ink } from '../../data/types';

/** After the ideas for the brands in docs/content.md E. */
const COLOURS: Readonly<Record<BrandId, Ink>> = {
  vob: 'tomato', fennimore: 'teal', dunkerby: 'mustard', millrace: 'sea', bramble_end: 'berry', ridolina: 'tomato', tidewell: 'navy',
  ladle_and_co: 'coral', lollops: 'lamp', brasko: 'cocoa', olio_fronda: 'moss', dunmere: 'sky', pecklow_farm: 'clay', tolvey: 'mustard',
  perlman: 'plum', crackle_and_daughters: 'tomato', plosh: 'teal', orchard_and_ash: 'leaf', nilas: 'sea', tibbets: 'clay', sudswell: 'teal',
  barbule: 'lilac', gull_and_co: 'tomato', whiskerby: 'coral', selvane: 'leaf', dr_demir: 'bottle', mayblow: 'berry', hold_nine: 'cocoa',
};

export const colourOf = (brand: BrandId | null): Ink => (brand && COLOURS[brand]) || 'clay';
