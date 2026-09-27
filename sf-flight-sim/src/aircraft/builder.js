// Model builder: collects parts (geometry + colour + material swatch/region + bone), then merges
// them into ONE SkinnedMesh per layer that all share a single skeleton. Every moving part
// (control surfaces, gear legs, wheels, props, doors...) is a Bone pivot, so the whole exterior
// is ~1–2 draw calls while still being a proper pivot hierarchy.
import * as THREE from 'three';
import { ensureIndexed } from './geometry.js';

const _c = new THREE.Color();

export class ModelBuilder {
  /** @param {import('./atlas.js').Atlas} atlas */
  constructor(atlas) {
    this.atlas = atlas;
    this.bones = [];
    this.byName = {};
    this.parts = { ext: [], glass: [], int: [] };
    this.bone('root', [0, 0, 0], null);
  }

  /** Create a bone pivot at model-space rest position `pivot` under `parent` (name). */
  bone(name, pivot, parent = 'root') {
    const b = new THREE.Bone();
    b.name = name;
    const rest = new THREE.Vector3(...pivot);
    b.userData.rest = rest.clone();
    if (parent) {
      const p = this.byName[parent];
      if (!p) throw new Error(`bone parent ${parent} missing`);
      b.position.copy(rest).sub(p.userData.rest);
      p.add(b);
    } else {
      b.position.copy(rest);
    }
    b.userData.restPos = b.position.clone();
    b.userData.index = this.bones.length;
    this.bones.push(b);
    this.byName[name] = b;
    return b;
  }

  /**
   * Add a part.
   * opts.bone      bone name (default root)
   * opts.color     hex / Color / (pos, nrm) => hex|Color  (vertex colour, multiplied with the map)
   * opts.swatch    material preset name (see atlas SWATCHES) — uv collapses to a flat swatch
   * opts.region    atlas region name — the geometry's own uv (0..1) is mapped into it
   * opts.layer     'ext' (opaque exterior) | 'glass' | 'int' (cockpit interior)
   */
  add(geo, { bone = 'root', color = 0xffffff, swatch = 'paint', region = null, layer = 'ext' } = {}) {
    const g = ensureIndexed(geo);
    // strip unknown attributes so merging works
    for (const k of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    }
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const P = g.attributes.position;
    const N = g.attributes.normal;
    const p = new THREE.Vector3();
    const nn = new THREE.Vector3();
    if (typeof color === 'function') {
      for (let i = 0; i < n; i++) {
        p.fromBufferAttribute(P, i);
        nn.fromBufferAttribute(N, i);
        _c.set(color(p, nn, i));
        col[i * 3] = _c.r;
        col[i * 3 + 1] = _c.g;
        col[i * 3 + 2] = _c.b;
      }
    } else {
      _c.set(color);
      for (let i = 0; i < n; i++) {
        col[i * 3] = _c.r;
        col[i * 3 + 1] = _c.g;
        col[i * 3 + 2] = _c.b;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const uv = g.attributes.uv;
    if (region) {
      const r = this.atlas.regionUV(region);
      for (let i = 0; i < n; i++) uv.setXY(i, r.x + uv.getX(i) * r.w, r.y + uv.getY(i) * r.h);
    } else {
      const [su, sv] = this.atlas.swatchUV(swatch);
      for (let i = 0; i < n; i++) uv.setXY(i, su, sv);
    }
    const bi = this.byName[bone];
    if (!bi) throw new Error(`unknown bone ${bone}`);
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[i * 4] = bi.userData.index;
      sw[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    this.parts[layer].push(g);
    return g;
  }

  /** Merge each layer into one SkinnedMesh bound to the shared skeleton. */
  build(materials) {
    const group = new THREE.Group();
    const root = this.byName.root;
    group.add(root);
    group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(this.bones);
    const meshes = {};
    let tris = 0;
    for (const layer of Object.keys(this.parts)) {
      const list = this.parts[layer];
      if (!list.length) continue;
      const geo = mergeSkinned(list);
      tris += geo.index.count / 3;
      const mesh = new THREE.SkinnedMesh(geo, materials[layer]);
      mesh.name = `aircraft-${layer}`;
      geo.computeBoundingSphere();
      geo.boundingSphere.radius *= 1.25;
      mesh.boundingSphere = geo.boundingSphere.clone();
      geo.computeBoundingBox();
      mesh.boundingBox = geo.boundingBox.clone();
      group.add(mesh);
      mesh.bind(skeleton, new THREE.Matrix4());
      meshes[layer] = mesh;
    }
    this.parts = { ext: [], glass: [], int: [] };
    return { group, meshes, skeleton, bones: this.byName, triangles: tris };
  }
}

function mergeSkinned(list) {
  let vc = 0;
  let ic = 0;
  for (const g of list) {
    vc += g.attributes.position.count;
    ic += g.index.count;
  }
  const out = new THREE.BufferGeometry();
  const attrs = {
    position: [3, Float32Array],
    normal: [3, Float32Array],
    uv: [2, Float32Array],
    color: [3, Float32Array],
    skinIndex: [4, Uint16Array],
    skinWeight: [4, Float32Array],
  };
  const arrays = {};
  for (const [k, [size, T]] of Object.entries(attrs)) arrays[k] = new T(vc * size);
  const idx = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic);
  let vo = 0;
  let io = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    for (const [k, [size]] of Object.entries(attrs)) {
      const a = g.attributes[k];
      arrays[k].set(a.array.subarray(0, n * size), vo * size);
    }
    const gi = g.index.array;
    for (let k = 0; k < g.index.count; k++) idx[io + k] = gi[k] + vo;
    vo += n;
    io += g.index.count;
  }
  for (const [k, [size]] of Object.entries(attrs)) out.setAttribute(k, new THREE.BufferAttribute(arrays[k], size));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** Rotate a bone about a model-space (rest-frame) axis by angle (radians). */
const _q = new THREE.Quaternion();
export function setRot(bone, axis, angle) {
  bone.quaternion.setFromAxisAngle(axis, angle);
}
export function setRot2(bone, axisA, a, axisB, b) {
  bone.quaternion.setFromAxisAngle(axisA, a);
  _q.setFromAxisAngle(axisB, b);
  bone.quaternion.multiply(_q);
}
/** Offset a bone from its rest position by a model-space vector scaled by t. */
export function setOffset(bone, dir, t) {
  bone.position.copy(bone.userData.restPos).addScaledVector(dir, t);
}
export function setVisible(bone, v) {
  bone.scale.setScalar(v ? 1 : 1e-4);
}

/** Hinge axis (unit) from two model-space points, oriented so its X (or Y for fins) is positive. */
export function hinge(a, b, prefer = 'x') {
  const ax = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).normalize();
  if ((prefer === 'x' && ax.x < 0) || (prefer === 'y' && ax.y < 0)) ax.negate();
  return ax;
}
