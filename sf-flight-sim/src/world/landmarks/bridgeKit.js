// Shared helpers for the bridge builders.
import * as THREE from 'three';

export const UPV = new THREE.Vector3(0, 1, 0);

/** Straight bridge frame: origin o {x,z}, unit axis u {x,z}; lateral v points to the right of u. */
export function frame(o, u) {
  const v = { x: -u.z, z: u.x };
  const U = new THREE.Vector3(u.x, 0, u.z);
  const V = new THREE.Vector3(v.x, 0, v.z);
  return {
    o,
    u,
    v,
    U,
    V,
    P: (s, lat, y) => new THREE.Vector3(o.x + u.x * s + v.x * lat, y, o.z + u.z * s + v.z * lat),
    toFrame: (x, z) => ({ s: (x - o.x) * u.x + (z - o.z) * u.z, lat: (x - o.x) * v.x + (z - o.z) * v.z }),
  };
}

export function frameBetween(a, b) {
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  return frame(a, { x: (b.x - a.x) / L, z: (b.z - a.z) / L });
}

/** Point at lateral offset `lat` (right of the tangent) from a path sample {x, z, tx, tz}. */
export function side(sm, lat, y) {
  return new THREE.Vector3(sm.x - sm.tz * lat, y, sm.z + sm.tx * lat);
}

/**
 * Box-girder deck along path samples [{x, z, tx, tz, y}] (y = road surface).
 * Adds render geometry (girder + road slab + barriers) and collision boxes.
 */
export function deckChain(kit, obs, name, samples, { width = 20, depth = 5, key = 'concrete', road = 'asphalt', barrier = key, i0 = 0, i1 = samples.length - 1 } = {}) {
  for (let i = i0; i < i1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const lat = new THREE.Vector3(-(a.tz + b.tz) / 2, 0, (a.tx + b.tx) / 2).normalize();
    const ga = new THREE.Vector3(a.x, a.y - 0.4 - depth / 2, a.z);
    const gb = new THREE.Vector3(b.x, b.y - 0.4 - depth / 2, b.z);
    kit.beam(key, ga, gb, width - 2, depth, lat);
    kit.beam(road, new THREE.Vector3(a.x, a.y - 0.2, a.z), new THREE.Vector3(b.x, b.y - 0.2, b.z), width, 0.4, lat);
    for (const sd of [-1, 1]) {
      kit.beam(barrier, side(a, (sd * width) / 2 - sd * 0.3, a.y + 0.5), side(b, (sd * width) / 2 - sd * 0.3, b.y + 0.5), 0.5, 1.1, lat);
    }
    const ca = new THREE.Vector3(a.x, a.y + 1.5 - (depth + 2) / 2, a.z);
    const cb = new THREE.Vector3(b.x, b.y + 1.5 - (depth + 2) / 2, b.z);
    obs.beam(name, ca, cb, width + 1, depth + 2);
  }
}

/** Resample a Path into samples every `step` m with a height function y(t). */
export function samplePath(path, step, yOf) {
  const out = [];
  const n = Math.max(1, Math.ceil(path.length / step));
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * path.length;
    const p = path.at(t);
    out.push({ t, x: p.x, z: p.z, tx: p.tx, tz: p.tz, y: yOf(t, p) });
  }
  return out;
}

/** Parabolic cable between two tower tops with sag down to yLow at mid-span. */
export function parabola(s0, s1, yTop0, yTop1, yLow) {
  return (s) => {
    const t = (s - s0) / (s1 - s0);
    const lin = yTop0 + (yTop1 - yTop0) * t;
    const sag = (Math.min(yTop0, yTop1) - yLow) * 4 * t * (1 - t);
    return lin - sag;
  };
}
