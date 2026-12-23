/** Loads the typefaces before the first word is set, so that nothing moves when they arrive. src/ui/make/fonts.py makes them. */

const FILES: [family: string, file: string, weight: string][] = [
  ['Caprasimo', 'caprasimo', '400'],
  ['Schibsted Grotesk', 'schibsted-grotesk', '400 800'],
  ['Courier Prime', 'courier-prime-400', '400'],
  ['Courier Prime', 'courier-prime-700', '700'],
  ['Covered By Your Grace', 'covered-by-your-grace', '400'],
];

let loading: Promise<void> | undefined;

/** Resolves when all are there, also for canvas drawing. Rejects if one cannot be had: the stand-ins in css/base.css then stay. */
export function loadFonts(): Promise<void> {
  loading ??= Promise.all(
    FILES.map(async ([family, file, weight]) => {
      const face = new FontFace(family, `url("${import.meta.env.BASE_URL}fonts/${file}.woff2")`, { weight, display: 'block' });
      document.fonts.add(face);
      await face.load();
    }),
  ).then(() => undefined);
  return loading;
}
