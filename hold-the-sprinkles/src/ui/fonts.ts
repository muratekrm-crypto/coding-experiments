// No text before its face (docs/SPEC.md, "Type": "Do not fall back to system fonts"; D266). The page asks for
// every bundled face (src/content/type.ts) in every weight and every italic, both files of each (the sample
// holds Latin and the Turkish letters of Latin Extended), as soon as it starts, and shows no text until they
// are in: the title, the heads-up display and a message that WebGL is missing all wait for them, and the
// canvases' signs are drawn again once they are. The @font-face rules (src/ui/fonts.css) use font-display:
// block, so a text that shows before its face anyway is held invisible for a moment rather than drawn in a
// system face.

import { TYPE } from '../content/type.ts';

/** Text that needs both files of every face: Latin, the Turkish letters of Latin Extended, and the digits. */
export const FONT_SAMPLE = 'AaÇçĞğIıİiÖöŞşÜü 0123456789';

/**
 * How long the page waits for its faces before it shows its text anyway (ms): the browsers' own block period
 * for font-display: block, after which they show the fallback too. Bundled files come from where the game
 * came from, so in practice the wait is a few milliseconds; it is bounded for a host that stops answering.
 */
export const FONT_WAIT_MS = 3000;

/** Each bundled face, in each weight and each italic weight, as a CSS font that document.fonts.load can be asked for. */
export function faceFonts(): string[] {
  return Object.values(TYPE).flatMap((f) => [...f.weights.map((w) => `${w} 32px "${f.family}"`), ...(f.italics ?? []).map((w) => `italic ${w} 32px "${f.family}"`)]);
}

/**
 * Load every bundled face. Resolves true once every one is in, and false if one cannot be (a file blocked or
 * missing: the page then shows its text in the last resort, D266) or the browser has no font loading.
 */
export function loadFonts(set: FontFaceSet | undefined = typeof document === 'undefined' ? undefined : document.fonts): Promise<boolean> {
  if (!set) return Promise.resolve(false);
  return Promise.all(faceFonts().map((font) => set.load(font, FONT_SAMPLE))).then(
    (lists) => lists.every((faces) => faces.length > 0 && faces.every((face) => face.status === 'loaded')),
    () => false,
  );
}

/** Wait for the faces (a promise from loadFonts), but no longer than `ms`. */
export function fontsIn(loading: Promise<boolean>, ms = FONT_WAIT_MS): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
  });
  return Promise.race([loading, late]).finally(() => clearTimeout(timer));
}
