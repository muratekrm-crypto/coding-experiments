// Shared helpers for model files. Models are authored in "ground coordinates" (y = height above
// the runway with the gear down, z = metres aft of the nose, x = right) and shifted so the CG is
// the origin (body frame: nose -Z, up +Y, right +X).
import * as THREE from 'three';
import * as G from '../geometry.js';

export function kit(builder, cgY, cgZ) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  /** ground coords -> model coords */
  const P = (x, y, z) => new THREE.Vector3(x, y - cgY, z - cgZ);
  const T = (g) => g.translate(0, -cgY, -cgZ);
  /** add a part authored in ground coords */
  const add = (g, opts) => builder.add(T(g), opts);
  /** add a part and its X-mirrored twin (opts.boneL / opts.bone for the right one) */
  const addSym = (g, opts = {}, optsL = null) => {
    const gm = G.mirrorX(g);
    builder.add(T(g), opts);
    builder.add(T(gm), optsL || opts);
  };
  const bone = (name, x, y, z, parent = 'root') => builder.bone(name, [x, y - cgY, z - cgZ], parent);
  /** mirrored colour function helper */
  return { V, P, T, add, addSym, bone };
}

/** Plane with uv v flipped (v = 0 at the top edge) so atlas regions map upright. Faces +Z. */
export function panelPlane(w, h) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  return g;
}

/** Orient + place a geometry: rotate by euler (radians) then translate. */
export function place(g, pos, rot = [0, 0, 0]) {
  g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')));
  g.translate(pos.x ?? pos[0], pos.y ?? pos[1], pos.z ?? pos[2]);
  return g;
}

/**
 * Propeller blade (or fan blade) geometry. hub: Vector3, radial: unit Vector3 in the prop plane,
 * spinDir: unit tangential direction of motion, axis: unit thrust axis (towards the tail, +Z),
 * r0..r1 radii, chord(r), pitch (m) for the twist.
 */
export function blade({ hub, radial, spinDir, axis, r0, r1, chord, pitch, t = 0.08, n = 7, steps = 6, camber = 0.03 }) {
  const stations = [];
  for (let i = 0; i <= steps; i++) {
    const r = r0 + ((r1 - r0) * i) / steps;
    const beta = Math.atan(pitch / (2 * Math.PI * Math.max(r, 0.05)));
    const cd = spinDir.clone().multiplyScalar(-Math.cos(beta)).addScaledVector(axis, Math.sin(beta)).normalize();
    let up = new THREE.Vector3().crossVectors(radial, cd).normalize();
    if (up.dot(axis) > 0) up.negate(); // cambered side faces forward
    const c = chord(r);
    const le = hub.clone().addScaledVector(radial, r).addScaledVector(cd, -0.35 * c);
    stations.push({ le, chord: c, t, chordDir: cd, upDir: up });
  }
  return G.wing(stations, { n, camber, round: 0 });
}
