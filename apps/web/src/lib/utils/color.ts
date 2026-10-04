/**
 * WCAG 2.x contrast helpers for text drawn on user- or peer-chosen colors (team colors,
 * collaborator colors). Returns black or white, whichever contrasts more — one of them always
 * reaches at least 4.58:1, so the result meets WCAG AA for normal text on any color.
 */
const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function relativeLuminance(hex: string): number | null {
  if (!HEX_RE.test(hex)) return null;
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const channel = (i: number) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

export function contrastRatio(a: string, b: string): number | null {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  if (la === null || lb === null) return null;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export const DARK_TEXT = '#000000';
export const LIGHT_TEXT = '#ffffff';

/** Text color for content on `background`; unknown formats (CSS variables) get white. */
export function readableTextColor(background: string | null | undefined): string {
  if (!background || !HEX_RE.test(background)) return LIGHT_TEXT;
  const light = contrastRatio(background, LIGHT_TEXT) ?? 0;
  const dark = contrastRatio(background, DARK_TEXT) ?? 0;
  return light >= dark ? LIGHT_TEXT : DARK_TEXT;
}
