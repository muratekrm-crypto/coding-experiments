/** Banknotes of a country that prints them in one colour each, with a rosette and a line that no other printer can draw. */
import type { ColourName } from '../../world/render/palette.ts';
import type { Pen } from './sheet.ts';

/** The notes people have in their pockets, the largest first. */
export const NOTES: readonly { readonly worth: number; readonly colour: ColourName }[] = [
  { worth: 50, colour: 'turquoise' }, { worth: 20, colour: 'rag_red' }, { worth: 10, colour: 'olive' }, { worth: 5, colour: 'purple' },
];

/** As few of them as make up this sum. */
export function inNotes(sum: number): { worth: number; colour: ColourName }[] {
  const found: { worth: number; colour: ColourName }[] = [];
  for (const note of NOTES) for (; sum >= note.worth; sum -= note.worth) found.push(note);
  return found;
}

/** What is printed on one, round the middle of it. With its worth in two corners, if somebody is to read it. */
export function engraved(pen: Pen, width: number, height: number, u: number, colour: string, worth?: number): void {
  const s = height / 60;
  const [w, h] = [width / 2 - 6 * s, height / 2 - 6 * s];
  pen.strokeStyle = colour;
  pen.lineWidth = 1.2 * s * u;
  pen.strokeRect(-w * u, -h * u, 2 * w * u, 2 * h * u);
  for (let r = 5; r < 20; r += 4) {
    pen.beginPath();
    pen.ellipse((w - 30 * s) * u, 0, r * 1.1 * s * u, r * s * u, 0, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.beginPath();
  for (let x = -w + 6 * s; x < 0; x += 5 * s) pen.lineTo(x * u, Math.sin(x / s * 0.7) * (worth === undefined ? 9 : 6) * s * u + (worth === undefined ? 0 : 11 * s * u));
  pen.stroke();
  if (worth === undefined) return;
  pen.fillStyle = colour;
  pen.textBaseline = 'alphabetic';
  pen.font = `800 ${22 * s * u}px "Print"`;
  pen.fillText(String(worth), (-w + 6 * s) * u, -1 * s * u);
  const wide = pen.measureText(String(worth)).width;
  pen.font = `500 ${9 * s * u}px "Print"`;
  pen.fillText('LİRA', (-w + 8 * s) * u + wide, -2 * s * u);
  pen.font = `800 ${11 * s * u}px "Print"`;
  pen.textAlign = 'right';
  pen.fillText(String(worth), (w - 4 * s) * u, (h - 4 * s) * u);
  pen.textAlign = 'left';
}
