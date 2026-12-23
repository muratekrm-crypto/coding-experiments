/**
 * A painted picture of a shop, as busy as the real one: strong light, deep shade, hundreds of coloured packs. The HUD
 * has to be read on it at noon and at night. Nothing in the game uses it.
 */
import { chance, createRng, pick, range } from '../../shared/rng';
import { inks } from '../tokens';
import type { Ink } from '../../data/types';
import type { OnScreen, Point3 } from '../world/pins';

/** The eye is at x 0, y 1.6, z 0 and looks along the aisle. */
export function project({ x, y, z }: Point3, out: OnScreen, width: number, height: number): void {
  const scale = (height * 0.9) / Math.max(0.01, z);
  out.x = width / 2 + x * scale;
  out.y = height * 0.47 + (1.6 - y) * scale;
  out.depth = z;
}

const PACKS: Ink[] = ['tomato', 'lamp', 'moss', 'sea', 'milk', 'coral', 'plum', 'butter', 'teal', 'berry', 'mint', 'sky'];

export function paintShop(canvas: HTMLCanvasElement, width: number, height: number, night: boolean): void {
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  if (!c) return;
  const rng = createRng(7);
  const out: OnScreen = { x: 0, y: 0, depth: 0 };
  /** A flat shape in the room. */
  const fill = (colour: string | CanvasGradient, ...points: [x: number, y: number, z: number][]) => {
    c.beginPath();
    for (const [x, y, z] of points) {
      project({ x, y, z }, out, width, height);
      c.lineTo(out.x, out.y);
    }
    c.fillStyle = colour;
    c.fill();
  };

  c.fillStyle = inks.oat;
  c.fillRect(0, 0, width, height);
  fill(inks.paper, [-2, 3, 0.4], [2, 3, 0.4], [2, 3, 9], [-2, 3, 9]);
  for (let z = 0.5; z < 9; z += 0.5) {
    for (let x = -2; x < 2; x += 0.5) {
      const dark = (Math.round(z * 2) + Math.round(x * 2)) % 2 === 0;
      fill(dark ? inks.bottle : inks.butter, [x, 0, z], [x + 0.5, 0, z], [x + 0.5, 0, z + 0.5], [x, 0, z + 0.5]);
    }
  }
  // The street behind the window.
  fill(night ? inks.navy : inks.sky, [-2, 0.6, 9], [2, 0.6, 9], [2, 2.6, 9], [-2, 2.6, 9]);
  fill(night ? inks.plum : inks.milk, [-1.6, 0.6, 9], [-0.3, 0.6, 9], [-0.3, 1.9, 9], [-1.6, 2.2, 9]);
  fill(night ? inks.lamp : inks.coral, [0.3, 0.6, 9], [1.5, 0.6, 9], [1.5, 1.8, 9], [0.3, 1.8, 9]);

  for (const side of [-1, 1]) {
    fill(inks.oak, [side * 1.1, 0, 0.6], [side * 1.1, 2.1, 0.6], [side * 1.1, 2.1, 8], [side * 1.1, 0, 8]);
    for (let shelf = 0; shelf < 5; shelf++) {
      const y = 0.15 + shelf * 0.4;
      fill(inks.cocoa, [side * 1.08, y, 0.6], [side * 1.08, y + 0.36, 0.6], [side * 1.08, y + 0.36, 8], [side * 1.08, y, 8]);
      for (let z = 7.9; z > 0.6; ) {
        const deep = range(rng, 0.1, 0.2);
        const tall = range(rng, 0.16, 0.32);
        const pack = inks[pick(rng, PACKS)];
        const x = side * range(rng, 1, 1.04);
        if (!chance(rng, 0.12)) {
          fill(pack, [x, y, z], [x, y + tall, z], [x, y + tall, z - deep], [x, y, z - deep]);
          fill(inks.milk, [x, y + tall * 0.35, z - deep * 0.15], [x, y + tall * 0.7, z - deep * 0.15], [x, y + tall * 0.7, z - deep * 0.85], [x, y + tall * 0.35, z - deep * 0.85]);
        }
        z -= deep + 0.01;
      }
      fill(inks.milk, [side * 0.98, y - 0.05, 0.6], [side * 0.98, y, 0.6], [side * 0.98, y, 8], [side * 0.98, y - 0.05, 8]);
    }
  }

  // Light: sun through the window, or two lamps in the dark.
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = night ? 0.88 : 0.35;
  c.fillStyle = night ? inks.navy : inks.walnut;
  c.fillRect(0, 0, width, height);
  c.globalCompositeOperation = 'color-dodge';
  const glow = (x: number, y: number, radius: number, colour: string, strength: number) => {
    const light = c.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, colour);
    light.addColorStop(1, inks.ink);
    c.globalAlpha = strength;
    c.fillStyle = light;
    c.fillRect(0, 0, width, height);
  };
  if (night) {
    glow(width * 0.5, height * 0.25, height * 0.6, inks.lamp, 0.6);
    glow(width * 0.82, height * 0.6, height * 0.45, inks.coral, 0.35);
  } else {
    glow(width * 0.5, height * 0.4, height * 0.8, inks.butter, 0.55);
    glow(width * 0.12, height * 0.1, height * 0.6, inks.milk, 0.6);
  }
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
}
