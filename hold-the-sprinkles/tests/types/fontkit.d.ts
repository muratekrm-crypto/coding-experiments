// The small part of fontkit the content tests use (the package ships no types).
declare module 'fontkit' {
  export interface GlyphPosition {
    xAdvance: number;
  }
  export interface GlyphRun {
    positions: GlyphPosition[];
  }
  export interface Font {
    /** The OpenType layout features the font offers (GSUB and GPOS), by tag. */
    availableFeatures: string[];
    hasGlyphForCodePoint(codePoint: number): boolean;
    /** Shape a string, with the features given by tag switched on. */
    layout(text: string, features?: string[]): GlyphRun;
  }
  export function openSync(path: string): Font;
}
