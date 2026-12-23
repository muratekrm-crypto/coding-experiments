/** How a drawing is inked and shaded. */
import type { Ink } from '../../data/types';
import type { Box } from '../area';
import type { Press, Screen } from '../press';
import { svg } from '../shape';

export interface Tones {
  main: Ink;
  /** Shadows, gaps, leaves. */
  dark: Ink;
  /** Where the light falls. */
  light: Ink;
  /** Halftone for the shade; without it a drawing stays flat. */
  screen?: Screen;
}

/** Shade on something round, lit from the upper left: dots of the dark ink that grow towards the lower right. `turn` is that of the drawing, so that the light stays where it is. */
export function roundShade(press: Press, { dark, screen }: Tones, shape: Path2D, over: Box, strength = 0.75, turn = 0): void {
  if (!screen) return;
  const [cx, cy] = [over.x + over.w / 2, over.y + over.h / 2];
  // Distance from a point towards the light; the shade is a sickle, not a slope.
  const [lightX, lightY] = [Math.cos(turn) * 0.34 + Math.sin(turn) * 0.38, Math.cos(turn) * 0.38 - Math.sin(turn) * 0.34];
  press.tone(dark, shape, over, screen, (x, y) => {
    const [dx, dy] = [(x - cx) / (over.w / 2), (y - cy) / (over.h / 2)];
    return (Math.hypot(dx + lightX, dy + lightY) - 1.02) * 1.6 * strength;
  });
}

/** The window that shines on something round: a sickle inside the upper left of a circle of radius `r`. */
export function gleam(press: Press, ink: Ink, x: number, y: number, r: number): void {
  press.move({ x, y, scale: r / 50 }, () => {
    press.fill(ink, svg('M-37 -6 C-37 -22 -24 -36 -8 -37 C0 -37 0 -29 -7 -28 C-19 -26 -27 -18 -28 -6 C-29 1 -37 1 -37 -6 Z'));
  });
}
