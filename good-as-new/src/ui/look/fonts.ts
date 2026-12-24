/** The five hands and presses of the street. Files and licences are in `public/assets/fonts/`. */
const FONTS = [
  /** The sign painter: shutter, headings. */
  ['Shutter Sign', 'shutter-sign', '400'],
  /** Your own hand, with a pencil or a ballpoint. */
  ['Pencil', 'grapenuts', '400'],
  /** Anybody's hand with a felt pen or a piece of chalk. */
  ['Marker', 'mansalva', '400'],
  /** The printing house, and everything that has to be read at once. */
  ['Print', 'alegreyasans-500', '500'],
  ['Print', 'alegreyasans-800', '800'],
  /** The typewriter in the office of the estate, and the till. */
  ['Typed', 'courierprime', '700'],
] as const;

const root = import.meta.env?.DEV ? '/' : new URL(/* @vite-ignore */ '..', import.meta.url).href;

let loading: Promise<void> | null = null;

/** Resolves when all letters are there. A missing file is no reason not to play: another font steps in. */
export function loadFonts(): Promise<void> {
  loading ??= Promise.all(FONTS.map(async ([family, file, weight]) => {
    const face = new FontFace(family, `url("${root}assets/fonts/${file}.woff2")`, { weight, display: 'block' });
    document.fonts.add(face);
    await face.load();
  })).then(() => {}, (error: unknown) => {
    console.warn('A font did not load:', error);
  });
  return loading;
}
