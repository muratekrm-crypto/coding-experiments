/** Typefaces for labels: loaded when a brand needs them, measured without rounding. */

export type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface Face {
  /** Our own name for it, so that it never mixes with the type of the interface. */
  family: string;
  /** Address of the font file. */
  url: string;
  /** For files that hold many weights at once. */
  weight?: number;
  /** Set while it loads and ever after, so that it is loaded once. */
  loaded?: Promise<void>;
}

/** `url` is the address of the font file: `import lilita from '@fontsource/lilita-one/files/…woff2?url'`. */
export function face(name: string, url: string, weight?: number): Face {
  return { family: `label ${name}`, url, weight };
}

/** The page or the worker we are in. */
const fonts = (): FontFaceSet => ('fonts' in globalThis ? (globalThis as unknown as { fonts: FontFaceSet }).fonts : document.fonts);

export async function loadFaces(faces: readonly Face[]): Promise<void> {
  await Promise.all(
    faces.map((wanted) => {
      wanted.loaded ??= new FontFace(wanted.family, `url("${wanted.url}")`, wanted.weight ? { weight: '400 900' } : {}).load().then((font) => void fonts().add(font));
      return wanted.loaded;
    }),
  );
}

/** Type is measured and drawn at this size and scaled, because browsers round small sizes. */
export const EM = 100;

const fontOf = ({ family, weight }: Face, other = '') => `${weight ?? 400} ${EM}px "${family}"${other}`;

export function setFace(ctx: Context, used: Face): void {
  ctx.font = fontOf(used);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fontKerning = 'normal';
  ctx.textRendering = 'geometricPrecision';
}

/** Ink of a line of type, as shares of the size: how far it reaches from where it starts on the baseline. */
export interface Extent {
  left: number;
  right: number;
  up: number;
  down: number;
  /** Start of every letter, and where the next line would go on. */
  stops: number[];
}

/** Bent letters are printed in many strips and measured for each. */
const measured = new Map<string, Extent>();

/** `track` is extra space between letters, as a share of the size. The face must have been loaded. */
export function measure(ctx: Context, text: string, used: Face, track = 0): Extent {
  const key = `${used.family}/${used.weight ?? ''}/${track}/${text}`;
  let extent = measured.get(key);
  if (!extent) {
    // A player may type names all day.
    if (measured.size > 5000) measured.clear();
    measured.set(key, (extent = measureNow(ctx, text, used, track)));
  }
  return extent;
}

function measureNow(ctx: Context, text: string, used: Face, track: number): Extent {
  setFace(ctx, used);
  const letters = [...text];
  // From the whole word and not letter by letter, so that kerning counts.
  const stops = letters.map((_, i) => ctx.measureText(letters.slice(0, i).join('')).width / EM + track * i);
  const whole = ctx.measureText(text);
  const spread = track * Math.max(0, letters.length - 1);
  return {
    left: -whole.actualBoundingBoxLeft / EM,
    right: whole.actualBoundingBoxRight / EM + spread,
    up: whole.actualBoundingBoxAscent / EM,
    down: whole.actualBoundingBoxDescent / EM,
    stops: [...stops, whole.width / EM + spread],
  };
}

/** Breaks a text into lines no wider than `width` shares of the size. A line break in the text stays. */
export function wrapText(ctx: Context, text: string, used: Face, width: number, track = 0): string[] {
  const lines: string[] = [];
  for (const part of text.split('\n')) {
    let line = '';
    for (const word of part.split(' ')) {
      const longer = line ? `${line} ${word}` : word;
      const { stops } = measure(ctx, longer, used, track);
      if (line && (stops.at(-1) ?? 0) > width) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    lines.push(line);
  }
  return lines;
}

/** Letters a face does not have. Browsers draw them in some other face, which is seen by how wide they get. */
export function missingLetters(ctx: Context, text: string, used: Face): string[] {
  const widths = (other: string, letter: string) => {
    ctx.font = fontOf(used, `, ${other}`);
    return ctx.measureText(letter).width;
  };
  return [...new Set(text)].filter((letter) => widths('monospace', letter) !== widths('serif', letter));
}
