/** What goes from the hose to the hand: it hangs while nobody pulls, and is straight as soon as somebody does. */
import { Mesh, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { MaterialId } from '../../sim/index.ts';
import { FRESH, lookNow } from '../../world/car/patches/age.ts';
import { BANDS } from '../../world/car/patches/bands.ts';
import { Clay } from '../../world/car/patches/clay.ts';
import { CORDS, sweep } from '../../world/car/patches/cords.ts';
import type { Way } from '../../world/car/patches/handwork.ts';
import type { Stage } from '../../world/render/stage.ts';
import type { Between } from './strokes.ts';

const PIECES = 9;
/** Share of its length by which it hangs through if nobody pulls at all, and the metres it stays close to what it comes off. */
const [SAGS, LEAVES] = [0.3, 0.012];

export class Strand {
  readonly #mesh: Mesh<BufferGeometry>;

  constructor(stage: Stage) {
    this.#mesh = new Mesh(new Clay().done(), stage.materials.set({ twoSided: true }));
    this.#mesh.name = 'what the hand leads';
    this.#mesh.frustumCulled = false;
    this.#mesh.visible = false;
    stage.join(this.#mesh);
    stage.scene.add(this.#mesh);
  }

  hide(): void {
    this.#mesh.visible = false;
  }

  show(stuff: MaterialId, way: Way, { from, out, to, pull }: Between): void {
    const long = from.distanceTo(to);
    this.#mesh.visible = long > 0.006;
    if (!this.#mesh.visible) return;
    const band = way === 'wrap' ? BANDS[stuff] : undefined;
    const cord = CORDS[stuff] ?? CORDS['rope']!;
    const middle = from.clone().lerp(to, 0.5).addScaledVector(out, LEAVES);
    middle.y -= SAGS * long * (1 - pull) ** 1.5;
    const points = Array.from({ length: PIECES }, (_, i) => {
      const t = i / (PIECES - 1);
      return from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(middle, 2 * t * (1 - t)).addScaledVector(to, t * t);
    });
    const clay = new Clay();
    const wide = band === undefined ? cord.radius : (band.wide / 2) * (1 - 0.6 * band.narrows * pull);
    sweep(clay, {
      points, outs: points.map(() => new Vector3().copy(out)), radius: () => wide, sides: band === undefined ? cord.sides : 4,
      look: () => lookNow(stuff, FRESH), worn: { open: 0.9 }, ...(band !== undefined && { flat: [1, Math.max(0.04, band.thick / band.wide)] as const }),
    });
    this.#mesh.geometry = clay.done(this.#mesh.geometry);
  }
}
