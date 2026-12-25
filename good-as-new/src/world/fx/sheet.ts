/**
 * A strip of the Scribbler in the hand, on the bench or on the wall.
 *
 *   const sheet = new Sheet(stage.materials, strip);
 *   sheet.write('Pencil');                      // the words of the strip, in this hand
 *   sheet.curl = 26;                            // as it comes off the machine; then it calms down
 *   sheet.step(dt);
 *   sheet.over(other, 12);                      // the other strip shines through it, moved by 12 mm
 *
 * It lies in its own space along X, the first moment on the left, with the dots at the bottom,
 * and looks to +Z. The middle of the strip is the origin.
 */
import { CanvasTexture, LinearFilter, Object3D, Vector3 } from 'three';
import type { Texture } from 'three';
import type { Materials, SceneMaterial } from '../render/materials.ts';
import { Leaf, inkLeaf, inkMaterial, inkTexture, paperMaterial, steps } from './leaf.ts';
import type { Line } from './leaf.ts';
import { WIDE, inked, torn } from './strip.ts';
import type { Strip } from './strip.ts';

const mm = 0.001;
/** Dots of a picture in a millimetre of words. */
const SHARP = 9;
const DOWN = new Vector3(0, -1, 0);

/** What lies on the paper: a mesh, its material and its picture. */
interface Layer { leaf: Leaf; material: SceneMaterial; picture: Texture }

export class Sheet extends Object3D {
  readonly strip: Strip;
  /** How tightly it curls just now, one over metres. What it was rolled up on is what it wants to go back to. */
  curl = 3.5;
  /** Where the curl comes to rest. 0 is pressed flat, under glass or between pages. */
  rest = 3.5;
  readonly #materials: Materials;
  readonly #paper: Leaf;
  readonly #ink: Layer;
  readonly #jag: (row: number, across: number) => number;
  readonly #rows: readonly number[];
  #words: Layer | null = null;
  #ghost: Layer | null = null;
  #speed = 0;
  #laid = NaN;

  constructor(materials: Materials, strip: Strip, { fine = 8 }: { fine?: number } = {}) {
    super();
    this.name = 'strip';
    this.strip = strip;
    this.#materials = materials;
    const half = (strip.long * mm) / 2;
    const last = Math.max(6, Math.ceil(strip.long / 7));
    // Closer together where it is torn, or the jags would pull on the paper far inside.
    const rows = (this.#rows = [-half, ...steps(-half + 0.004, half - 0.004, last), half]);
    this.#jag = (row, across) => (row === 0 ? torn(across, strip.luck + 2.3) : row === rows.length - 1 ? torn(across, strip.luck) : 0) * mm;
    const columns = steps(-WIDE / 2, WIDE / 2, 34);
    this.#paper = new Leaf(paperMaterial(materials), rows, columns, () => 'paper', { jag: this.#jag });
    const ink = inked(strip, fine);
    const picture = inkTexture(ink);
    const material = inkMaterial(materials, picture);
    this.#ink = { leaf: inkLeaf(material, rows, (along) => (along + half) / (half * 2), ink, undefined, { lift: 0.0002 }), material, picture };
    this.add(this.#paper.mesh, this.#ink.leaf.mesh);
    this.step(0);
  }

  /** Its springs. Paper that comes off a roll swings a few times before it hangs still. */
  step(dt: number): void {
    for (let left = dt; left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      this.#speed += ((this.rest - this.curl) * 210 - this.#speed * 7.5) * h;
      this.curl += this.#speed * h;
    }
    if (Math.abs(this.curl - this.#laid) < 0.01 && Math.abs(this.#speed) < 0.1) return;
    this.#laid = this.curl;
    for (const leaf of [this.#paper, this.#ink.leaf, this.#words?.leaf, this.#ghost?.leaf]) leaf?.lay(this.#line, DOWN);
  }

  /** Flat in the middle, where a hand holds it, and rolling up towards its ends. */
  readonly #line: Line = (s, p, n) => {
    const half = (this.strip.long * mm) / 2;
    const many = 12;
    let [x, z, turn] = [0, 0, 0];
    const h = s / many;
    for (let i = 0; i < many; i++) {
      const at = Math.abs((i + 0.5) * h) / half;
      const bend = this.curl * (0.2 + 1.6 * at * at) * h;
      turn += bend / 2;
      x += Math.cos(turn) * h;
      z += Math.sin(turn) * h;
      turn += bend / 2;
    }
    p.set(x, 0, z);
    n.set(-Math.sin(turn), 0, Math.cos(turn));
  };

  /** Puts the words of the strip on it, in a hand of `src/ui/look/fonts.ts`. */
  write(font: string): void {
    this.#words = this.#drop(this.#words);
    const { words, long } = this.strip;
    if (words.length === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(long * SHARP);
    canvas.height = Math.ceil(WIDE * SHARP);
    const pen = canvas.getContext('2d') as CanvasRenderingContext2D;
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = '#e8e8e8';
    for (const { text, at, across, tall } of words) {
      pen.font = `${tall * 1.35 * SHARP}px "${font}"`;
      pen.setTransform(1, -0.025, 0, 1, at * SHARP, (across + WIDE / 2) * SHARP);
      pen.fillText(text, 0, 0);
    }
    const picture = new CanvasTexture(canvas);
    picture.flipY = false;
    picture.minFilter = LinearFilter;
    picture.generateMipmaps = false;
    const material = inkMaterial(this.#materials, picture);
    const half = (long * mm) / 2;
    this.#words = { leaf: new Leaf(material, this.#rows, [-WIDE / 2, 0, WIDE / 2], () => 'grey_dark', { lift: 0.0003, ink: (along, across) => [(along + half) / (2 * half), across / WIDE + 0.5] }), material, picture };
    this.#show(this.#words);
  }

  /** Lays it over another one, against the light: what is written on that one shines through. Null takes it away. */
  over(other: Strip | null, by = 0): void {
    this.#ghost = this.#drop(this.#ghost);
    this.#paper.mesh.material.glow = other === null ? 0 : 0.55;
    if (other === null) return;
    const ink = inked(other, 6, 0.42);
    const picture = inkTexture(ink);
    const material = inkMaterial(this.#materials, picture);
    const half = (this.strip.long * mm) / 2;
    const [from, to] = [Math.max(-half, -half + by * mm), Math.min(half, -half + (by + other.long) * mm)];
    if (to <= from) return;
    const leaf = inkLeaf(material, steps(from, to, Math.max(4, Math.ceil((to - from) / 0.007))), (along) => (along + half - by * mm) / (other.long * mm), ink, ['grey_cool', 'mustard'], { lift: 0.0001 });
    this.#ghost = { leaf, material, picture };
    this.#show(this.#ghost);
  }

  #show(layer: Layer): void {
    this.add(layer.leaf.mesh);
    layer.leaf.mesh.layers.mask = this.#ink.leaf.mesh.layers.mask;
    layer.leaf.lay(this.#line, DOWN);
  }

  #drop(layer: Layer | null): null {
    layer?.leaf.dispose();
    layer?.material.dispose();
    layer?.picture.dispose();
    return null;
  }

  override dispose(): void {
    this.removeFromParent();
    this.#drop(this.#words);
    this.#drop(this.#ghost);
    this.#drop(this.#ink);
    this.#paper.dispose();
    this.#paper.mesh.material.dispose();
  }
}
