// One InstancedMesh per vehicle model; instances are re-packed every frame (only visible ones drawn).
import * as THREE from 'three';

const DEG = Math.PI / 180;
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const RANGE = Symbol('ambientRange');
const linearCache = new Map();

/** Linear-space RGB of an sRGB hex, memoised (no per-frame colour-space conversion). */
export function linearRGB(hex) {
  let c = linearCache.get(hex);
  if (!c) {
    _c.setHex(hex);
    c = new Float32Array([_c.r, _c.g, _c.b]);
    linearCache.set(hex, c);
  }
  return c;
}

/** Flags the first `count` elements of a buffer attribute for upload — reusing one range object. */
export function markRange(attr, count) {
  let r = attr[RANGE];
  if (!r) r = attr[RANGE] = { start: 0, count: 0 };
  r.count = count;
  attr.clearUpdateRanges();
  attr.updateRanges.push(r);
  attr.needsUpdate = true;
}

/**
 * Writes the body→world matrix for (position, heading/pitch/roll in degrees, uniform scale) into `out`.
 * Heading 0 = north (−Z), pitch + = nose up, roll + = right wing down (see CONTRACTS.md body frame).
 */
export function composeBodyMatrix(out, x, y, z, headingDeg, pitchDeg, rollDeg, scale = 1) {
  _e.set(pitchDeg * DEG, -headingDeg * DEG, -rollDeg * DEG, 'YXZ');
  out.makeRotationFromEuler(_e);
  if (scale !== 1) out.scale(_s.set(scale, scale, scale));
  out.elements[12] = x;
  out.elements[13] = y;
  out.elements[14] = z;
  return out;
}

export class InstancedFleet {
  /**
   * @param {THREE.BufferGeometry} geometry built by GeoBuilder
   * @param {{material: THREE.Material, depth?: THREE.Material}} mats
   * @param {number} capacity
   * @param {{castShadow?: boolean, name?: string}} [opts]
   */
  constructor(geometry, mats, capacity, { castShadow = false, name = 'fleet' } = {}) {
    this.capacity = capacity;
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.state.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('iState', this.state);
    const mesh = new THREE.InstancedMesh(geometry, mats.material, capacity);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; // instances span the whole Bay; bounds change every frame
    mesh.castShadow = castShadow;
    mesh.receiveShadow = false;
    if (mats.depth) mesh.customDepthMaterial = mats.depth;
    mesh.count = 0;
    this.mesh = mesh;
    this.n = 0;
    this.matrix = new THREE.Matrix4();
  }

  begin() {
    this.n = 0;
  }

  /**
   * Adds one instance. Returns the matrix used (valid until the next add) so callers can place lights.
   * @returns {THREE.Matrix4 | null}
   */
  add(x, y, z, heading, pitch, roll, scale, s0, s1, s2, s3, colorHex) {
    if (this.n >= this.capacity) return null;
    const i = this.n++;
    const m = composeBodyMatrix(this.matrix, x, y, z, heading, pitch, roll, scale);
    m.toArray(this.mesh.instanceMatrix.array, i * 16);
    const st = this.state.array;
    st[i * 4] = s0;
    st[i * 4 + 1] = s1;
    st[i * 4 + 2] = s2;
    st[i * 4 + 3] = s3;
    const lin = linearRGB(colorHex);
    const ca = this.mesh.instanceColor.array;
    ca[i * 3] = lin[0];
    ca[i * 3 + 1] = lin[1];
    ca[i * 3 + 2] = lin[2];
    return m;
  }

  end() {
    const n = this.n;
    const mesh = this.mesh;
    mesh.count = n;
    if (n > 0) {
      markRange(mesh.instanceMatrix, n * 16);
      markRange(this.state, n * 4);
      markRange(mesh.instanceColor, n * 3);
    }
    mesh.visible = n > 0;
  }
}
