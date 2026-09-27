// Shared runtime helpers for the aircraft models (animation math, prop disc, gear config).
import * as THREE from 'three';
import { makeCanvas, canvasTex } from './core/materials.js';

/** Gear stroke / static fraction per type — mirrors G1's FDM config (fdm/types.js). */
export const GEAR_CFG = {
  c172: { nose: { stroke: 0.2, staticFrac: 0.35 }, main: { stroke: 0.25, staticFrac: 0.3 } },
  a320: { nose: { stroke: 0.40, staticFrac: 0.5 }, main: { stroke: 0.47, staticFrac: 0.55 } },
  f18: { nose: { stroke: 0.45, staticFrac: 0.45 }, main: { stroke: 0.6, staticFrac: 0.42 } },
};

/** Upward wheel displacement (m) relative to the def contact point for a wheel state. */
export function wheelLift(cfg, w) {
  const c = w && Number.isFinite(w.compression) ? w.compression : cfg.staticFrac;
  return (Math.min(1.05, Math.max(0, c)) - cfg.staticFrac) * cfg.stroke;
}

/** Piecewise-linear interpolation of detents -> values. */
export function interpDetents(x, detents, values) {
  if (!(x > detents[0])) return values[0];
  for (let i = 0; i < detents.length - 1; i++) {
    if (x <= detents[i + 1]) return values[i] + (values[i + 1] - values[i]) * (x - detents[i]) / (detents[i + 1] - detents[i]);
  }
  return values[values.length - 1];
}

export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

/**
 * Propeller blur disc: two single-sided discs (front: painted face colour, back: anti-glare black)
 * with a radial coverage alpha and tip stripes. Returns { group, update(rpm, angle) }.
 */
export function makePropDisc(o) {
  const R = o.radius, hub = o.hub ?? 0.2;
  const mk = (face) => {
    const c = makeCanvas(256, 256), g = c.getContext('2d');
    const img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const dx = (x + 0.5) / 128 - 1, dy = (y + 0.5) / 128 - 1;
      const r = Math.hypot(dx, dy) * R, a = Math.atan2(dy, dx);
      let al = 0, col = face === 'front' ? o.front : o.back;
      if (r > hub && r < R) {
        const chord = o.chord(r / R);
        al = Math.min(0.85, (o.blades * chord) / (2 * Math.PI * r) * 1.6);
        al *= 0.78 + 0.22 * Math.cos(o.blades * a);
        if (face === 'front' && o.tipBands) for (const [r0, r1, cc] of o.tipBands) if (r / R >= r0 && r / R < r1) { col = cc; al = Math.min(1, al * 1.9 + 0.08); }
        al *= Math.min(1, (R - r) / 0.02);
      }
      const i = (y * 256 + x) * 4;
      img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = al * 255;
    }
    g.putImageData(img, 0, 0);
    const tex = canvasTex(c, { srgb: true });
    const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.2, side: THREE.FrontSide });
    const geo = new THREE.CircleGeometry(R, 48);
    const mesh = new THREE.Mesh(geo, m);
    if (face === 'front') mesh.rotation.y = Math.PI; // CircleGeometry faces +Z; front must face -Z
    mesh.renderOrder = 5;
    return mesh;
  };
  const group = new THREE.Group();
  const front = mk('front'), back = mk('back');
  front.position.z = -0.004; back.position.z = 0.004;
  group.add(front, back);
  group.position.set(...o.position);
  let vis = -1;
  return {
    group,
    update(rpm, angle) {
      const k = Math.min(1, Math.max(0, (rpm - 220) / 240));
      if (k !== vis) {
        vis = k;
        group.visible = k > 0.01;
        front.material.opacity = back.material.opacity = k;
      }
      group.rotation.z = -angle * 0.013;
    },
    dispose() { for (const m of [front, back]) { m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); } },
  };
}
