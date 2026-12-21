// The live instances for the performance overlay: every instance of every
// instanced draw that is visible in the scenes given (the sprinkle pieces of
// the near field, the particles, the beacons, the counters' digits and the
// rest). An instanced draw that is switched off is not visited (the pools that
// have nothing alive hide their mesh), so this is what goes to the GPU this
// frame. It only reads the scene graph; it runs only while the overlay is on,
// and allocates nothing (one bound visitor, reused).

import type { BufferGeometry, Object3D } from 'three';

interface MaybeInstanced {
  isMesh?: boolean;
  isInstancedMesh?: boolean;
  count?: number;
  geometry?: BufferGeometry & { isInstancedBufferGeometry?: boolean; instanceCount?: number; _maxInstanceCount?: number };
}

export class InstanceCount {
  /** Instances in the last count. */
  n = 0;
  private readonly visit = (o: Object3D): void => {
    const m = o as Object3D & MaybeInstanced;
    if (m.isInstancedMesh) {
      this.n += m.count ?? 0;
      return;
    }
    const g = m.geometry;
    if (!g || !g.isInstancedBufferGeometry) return;
    const k = g.instanceCount ?? 0;
    // an instance count left at Infinity means "as many as the instanced attributes hold" (three.js)
    this.n += Number.isFinite(k) ? k : (g._maxInstanceCount ?? 0);
  };

  count(a: Object3D, b?: Object3D): void {
    this.n = 0;
    a.traverseVisible(this.visit);
    b?.traverseVisible(this.visit);
  }
}
