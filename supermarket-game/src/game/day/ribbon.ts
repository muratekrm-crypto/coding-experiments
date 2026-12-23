/** The strip of paper that grows out of the till while the day sheet prints: up, over, and down again by its own weight. */
import { Mesh, type BufferGeometry, type Matrix4 } from 'three';
import { MeshBuilder, type Vec3 } from '../../render/building/mesh';
import type { View } from '../../render/view';

export interface Ribbon {
  /** `share` of it is out, 0 to 1. null: it is not there. */
  show(at: Matrix4 | null, share: number): void;
}

/** Metres. */
const WIDE = 0.056;
const LONG = 0.34;
const STEP = 0.012;
/** Between two printed lines, and how high they are. */
const EVERY = 0.009;
const HIGH = 0.0032;
/** How much of the strip a line fills, one after the other. */
const FILLS = [0.82, 0.6, 0.78, 0.42];
/** Radians per metre: how soon it bows. */
const BOWS = 13;
const ABOVE = 0.0006;

/** A place on the strip, so far from its free end or from the till. */
function pointAt(length: number): { y: number; z: number; ny: number; nz: number } {
  let [y, z] = [0, 0];
  const steps = Math.max(1, Math.ceil(length / 0.01));
  let angle = 1.45;
  for (let i = 0; i < steps; i++) {
    angle = Math.max(-1.35, 1.45 - BOWS * (((i + 0.5) / steps) * length) ** 1.15);
    y += (Math.sin(angle) * length) / steps;
    z += (Math.cos(angle) * length) / steps;
  }
  return { y, z, ny: Math.cos(angle), nz: -Math.sin(angle) };
}

function build(share: number): BufferGeometry {
  const mesh = new MeshBuilder();
  const length = Math.max(STEP, share * LONG);
  const band = (from: number, to: number, half: number, ink: 'milk' | 'soot', lift: number) => {
    const [a, b] = [pointAt(from), pointAt(to)];
    for (const side of ink === 'milk' ? [1, -1] : [1]) {
      const corner = (p: ReturnType<typeof pointAt>, x: number): number => {
        const at: Vec3 = [x, p.y + p.ny * lift, p.z + p.nz * lift];
        return mesh.vertex(at, [0, p.ny * side, p.nz * side], 1, [x, p.y], { material: 'paper', ink });
      };
      const corners = [corner(a, -half), corner(a, half), corner(b, half), corner(b, -half)] as const;
      if (side === 1) mesh.quad(corners[1], corners[0], corners[3], corners[2]);
      else mesh.quad(corners[0], corners[1], corners[2], corners[3]);
    }
  };
  for (let from = 0; from < length - 1e-6; from += STEP) band(from, Math.min(length, from + STEP), WIDE / 2, 'milk', 0);
  for (let line = 1; line * EVERY + HIGH < length; line++) {
    // Counted from the free end: what is printed moves on with the paper.
    const from = length - line * EVERY - HIGH;
    band(from, from + HIGH, (WIDE / 2) * (FILLS[line % FILLS.length] ?? 1), 'soot', ABOVE);
  }
  return mesh.build();
}

export function createRibbon(view: View): Ribbon {
  const mesh = new Mesh<BufferGeometry>(undefined, view.materials.get({}));
  mesh.name = 'day sheet in the till';
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  mesh.frustumCulled = false;
  view.world.add(mesh);
  let shown = -1;

  return {
    show(at, share) {
      mesh.visible = at !== null && share > 0;
      if (!mesh.visible || !at) return;
      mesh.matrixWorld.copy(at);
      if (share === shown) return;
      shown = share;
      mesh.geometry.dispose();
      mesh.geometry = build(share);
    },
  };
}
