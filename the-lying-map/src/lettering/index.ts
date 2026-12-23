// Everything written in this game. `set` makes strokes from text, `lay` puts them on a canvas (as far as a hand has come),
// `Writings` does both once and keeps the picture. Sizes are cap heights in pixels.
export { lay, type LayOptions } from './lay.ts';
export { flourish, quills } from './ornament.ts';
export { charsOf, measure, set, setAlong, setSpread, type AlongOptions, type SetOptions, type Spot } from './set.ts';
export type { Letter, Nib, Setting } from './setting.ts';
export { lookOf, type Style, type StyleName } from './styles.ts';
export { title, type Title, type TitleOptions } from './title.ts';
export { PEOPLE, type PersonName } from './writers.ts';
export { Writings, type Written, type WritingOptions } from './writings.ts';
