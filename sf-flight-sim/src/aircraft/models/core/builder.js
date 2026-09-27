// ModelBuilder: collects geometry per material and per bone, then emits ONE SkinnedMesh per
// material sharing one Skeleton. Moving parts (control surfaces, gear legs, wheels, doors, prop,
// fans...) are bones, so a whole aircraft renders in ~8-10 draw calls (and the same number of
// shadow-map draws) instead of 60-100 separate meshes.
//
// Bones are defined in model (body) space by a pivot and an orientation (local X = hinge axis,
// local Y ~ up hint). Animate with setRot()/setOffset()/setScale() below (relative to rest).

import * as THREE from 'three';

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _v = new THREE.Vector3();

export class ModelBuilder {
  constructor() {
    this.bones = [{ name: 'root', parent: -1, world: new THREE.Matrix4() }];
    this.boneIndex = { root: 0 };
    this.buckets = new Map();
  }

  /**
   * @param {string} name
   * @param {{parent?:string, pivot?:number[]|THREE.Vector3, axis?:number[]|THREE.Vector3, up?:number[]|THREE.Vector3}} o
   */
  addBone(name, o = {}) {
    if (this.boneIndex[name] !== undefined) return this.boneIndex[name];
    const piv = o.pivot ? (o.pivot.isVector3 ? o.pivot : new THREE.Vector3(...o.pivot)) : new THREE.Vector3();
    const x = o.axis ? (o.axis.isVector3 ? o.axis.clone() : new THREE.Vector3(...o.axis)).normalize() : new THREE.Vector3(1, 0, 0);
    let y = o.up ? (o.up.isVector3 ? o.up.clone() : new THREE.Vector3(...o.up)) : new THREE.Vector3(0, 1, 0);
    if (Math.abs(y.dot(x)) > 0.99) y = Math.abs(x.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, -1);
    y.addScaledVector(x, -y.dot(x)).normalize();
    const z = new THREE.Vector3().crossVectors(x, y).normalize();
    const world = new THREE.Matrix4().makeBasis(x, y, z).setPosition(piv);
    const parent = this.boneIndex[o.parent || 'root'];
    this.bones.push({ name, parent, world });
    this.boneIndex[name] = this.bones.length - 1;
    return this.bones.length - 1;
  }

  /** Add model-space geometry to material bucket `mat`, rigidly bound to `bone`. */
  add(mat, geom, bone = 'root', matrix = null) {
    if (!geom) return;
    const bi = this.boneIndex[bone];
    if (bi === undefined) throw new Error(`unknown bone ${bone}`);
    let b = this.buckets.get(mat);
    if (!b) { b = { pos: [], nor: [], uv: [], bone: [], idx: [] }; this.buckets.set(mat, b); }
    const g = matrix ? geom.clone().applyMatrix4(matrix) : geom;
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    const base = b.pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      b.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      if (n) b.nor.push(n.getX(i), n.getY(i), n.getZ(i)); else b.nor.push(0, 1, 0);
      if (u) b.uv.push(u.getX(i), u.getY(i)); else b.uv.push(0, 0);
      b.bone.push(bi);
    }
    if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i++) b.idx.push(ix[i] + base); }
    else for (let i = 0; i < p.count; i++) b.idx.push(base + i);
  }

  /** Like add(), but chooses the bone per vertex: boneOf(x, y, z) -> bone name. */
  addSplit(mat, geom, boneOf) {
    const before = this.buckets.get(mat)?.bone.length || 0;
    this.add(mat, geom, 'root');
    const b = this.buckets.get(mat);
    for (let i = before; i < b.bone.length; i++) {
      const n = boneOf(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]);
      const bi = this.boneIndex[n];
      if (bi !== undefined) b.bone[i] = bi;
    }
  }

  /**
   * Emit meshes. materials: {key: Material}. Returns { group, meshes, bones, skeleton }.
   * opts: { radius (bounding sphere), shadow: {key: bool}, order: {key: renderOrder} }
   */
  build(materials, opts = {}) {
    const group = new THREE.Group();
    const bones = this.bones.map((d) => { const b = new THREE.Bone(); b.name = d.name; return b; });
    const inv = new THREE.Matrix4();
    this.bones.forEach((d, i) => {
      const local = d.parent < 0 ? d.world.clone() : inv.copy(this.bones[d.parent].world).invert().multiply(d.world);
      local.decompose(bones[i].position, bones[i].quaternion, bones[i].scale);
      bones[i].userData.rp = bones[i].position.clone();
      bones[i].userData.rq = bones[i].quaternion.clone();
      if (d.parent < 0) group.add(bones[i]); else bones[d.parent].add(bones[i]);
    });
    group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    const meshes = {};
    const sphere = new THREE.Sphere(new THREE.Vector3(), opts.radius || 30);
    for (const [key, b] of this.buckets) {
      const mat = materials[key];
      if (!mat) { console.warn('[aircraft-model] missing material', key); continue; }
      const g = new THREE.BufferGeometry();
      const nv = b.pos.length / 3;
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
      for (let i = 0; i < nv; i++) { si[i * 4] = b.bone[i]; sw[i * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
      g.computeBoundingBox();                       // accurate rest-pose bounds (camera framing)
      g.boundingSphere = sphere.clone();            // generous sphere for culling (moving parts)
      const mesh = new THREE.SkinnedMesh(g, mat);
      mesh.name = key;
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.boundingSphere = sphere.clone();
      mesh.boundingBox = g.boundingBox.clone();
      const sh = opts.shadow?.[key] ?? !mat.transparent;
      mesh.castShadow = sh; mesh.receiveShadow = !mat.transparent;
      if (opts.order?.[key] !== undefined) mesh.renderOrder = opts.order[key];
      group.add(mesh);
      meshes[key] = mesh;
    }
    const byName = {};
    bones.forEach((b) => { byName[b.name] = b; });
    return { group, meshes, bones: byName, skeleton };
  }
}

/** Rotate a bone relative to its rest orientation (local Euler XYZ, radians). */
export function setRot(bone, x = 0, y = 0, z = 0) {
  if (!bone) return;
  _e.set(x, y, z, 'XYZ');
  bone.quaternion.copy(bone.userData.rq).multiply(_q.setFromEuler(_e));
}

/** Offset a bone from its rest position, expressed in the bone's rest-local axes. */
export function setOffset(bone, x = 0, y = 0, z = 0) {
  if (!bone) return;
  _v.set(x, y, z).applyQuaternion(bone.userData.rq);
  bone.position.copy(bone.userData.rp).add(_v);
}

/**
 * Sign so that a positive rotation about the bone axis moves point `p` (body space) along `dir`.
 * Use: setRot(bone, teSign(...) * angle) to get sign-correct control-surface motion.
 */
export function teSign(pivot, axis, p, dir) {
  const r = new THREE.Vector3().subVectors(p, pivot);
  const v = new THREE.Vector3().crossVectors(axis, r);
  return v.dot(dir) >= 0 ? 1 : -1;
}

/** Hide (s=0) / show (s=1) a bone subtree by scaling. */
export function setScale(bone, s) {
  if (!bone) return;
  const k = s <= 0 ? 1e-5 : s;
  if (bone.scale.x !== k) bone.scale.setScalar(k);
}

export { _m as __tmpMatrix };
