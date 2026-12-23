/** The flight towards a window, as plain numbers. Pure. Distances are measured from the frame; the world inside lies 1 behind it. */

/** Where the world behind the window goes: its middle on the screen, the scale of its picture, and the zoom of its own camera. */
export interface Lens {
  x: number;
  y: number;
  scale: number;
  zoom: number;
  /** Scale of the frame. The big bus outside grows as much: by `hole / size`, about (x, y). */
  hole: number;
}

/** From here one starts. */
export const FAR = 9;
const EASE = 0.12;

/** Distance to the frame at t 0..1: every moment the window grows by the same factor, and at the end one is in it. */
export const approachHole = (t: number): number => (FAR + EASE) * Math.pow(EASE / (FAR + EASE), t) - EASE;

/** How large something looks that lies `depth` behind the frame. 1 for the frame itself at the start. */
export const lens = (distance: number, depth: number): number => FAR / Math.max(1e-3, distance + depth);
