/** Something to lie the papers on: a dim shop in a few strokes, or any picture given in the address. */
import { PALETTE } from '../../world/render/palette.ts';
import type { ColourName } from '../../world/render/palette.ts';

const colour = (name: ColourName) => `#${PALETTE[name]}`;

/** Where the drawn things are, as shares of the picture, with the names a tag would show. */
export const THINGS = [
  { name: 'Battery', left: 0.36, top: 0.44, right: 0.46, bottom: 0.56 },
  { name: 'Distributor cap', left: 0.47, top: 0.5, right: 0.53, bottom: 0.6 },
  { name: 'Belt of the alternator', left: 0.54, top: 0.44, right: 0.62, bottom: 0.62 },
] as const;

export function drawShop(canvas: HTMLCanvasElement, light: string, picture: CanvasImageSource | null): void {
  const [w, h] = [window.innerWidth, window.innerHeight];
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d')!;
  if (picture !== null) {
    const { width, height } = picture as HTMLImageElement;
    const scale = Math.max(w / width, h / height);
    pen.drawImage(picture, (w - width * scale) / 2, (h - height * scale) / 2, width * scale, height * scale);
    return;
  }
  const day = light !== 'lamp';
  const box = (name: ColourName, x: number, y: number, across: number, tall: number) => {
    pen.fillStyle = colour(name);
    pen.fillRect(x * w, y * h, across * w, tall * h);
  };
  box(day ? 'cream' : 'brown', 0, 0, 1, 0.66);
  box(day ? 'sanayi_blue' : 'navy', 0, 0.42, 1, 0.24);
  box('charcoal', 0, 0.66, 1, 0.34);
  box(day ? 'white' : 'soot', 0.72, 0.08, 0.2, 0.46);
  box('mustard', 0.24, 0.36, 0.5, 0.36);
  box('soot', 0.3, 0.42, 0.38, 0.22);
  box('grey_dark', 0.36, 0.44, 0.1, 0.12);
  box('bakelite_brown', 0.47, 0.5, 0.06, 0.1);
  box('zinc', 0.54, 0.44, 0.08, 0.18);
  const lamp = pen.createRadialGradient(w * 0.45, h * 0.1, 0, w * 0.45, h * 0.1, w * 0.75);
  lamp.addColorStop(0, day ? 'rgba(255,240,210,.35)' : 'rgba(255,190,110,.5)');
  lamp.addColorStop(1, day ? 'rgba(20,14,10,.25)' : 'rgba(10,8,6,.85)');
  pen.fillStyle = lamp;
  pen.fillRect(0, 0, w, h);
}

export async function pictureFrom(address: string | null): Promise<HTMLImageElement | null> {
  if (address === null) return null;
  const image = new Image();
  image.src = address;
  await image.decode();
  return image;
}
