// Wheels: Lightyear racing slick + 5-lug steel wheel + brake rotor (spinning group, one geometry) and caliper (static).
// Geometry is built with its outer face toward +X and a per-vertex `aPart` id consumed by the multi-part material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAR } from '../data/dims.js';
import { FONT } from './logos.js';

export const PART = { TYRE: 0, RIM: 1, CHROME: 2, ROTOR: 3, CALIPER: 4, BLACK: 5, BODY: 6, EXHAUST: 7, SPOILER: 8, NUT: 9 };

function tag(geo, part) {
  const n = geo.attributes.position.count;
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  if (geo.index) geo = geo.toNonIndexed();
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'aPart'].includes(k)) geo.deleteAttribute(k);
  return geo;
}
export { tag as tagPart };

// revolve a profile [(x, r)] around the X axis; v from profile arc length; u from angle (u = 1 - theta/2pi)
function revolve(profile, segs, { flipNormals = false, vRange = [0, 1], closed = true } = {}) {
  const n = profile.length;
  const arc = [0]; for (let i = 1; i < n; i++) arc.push(arc[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const L = arc[n - 1] || 1;
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= segs; j++) {
    const th = (j / segs) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
    for (let i = 0; i < n; i++) {
      const [x, r] = profile[i];
      pos.push(x, r * c, r * s);
      uv.push(1 - j / segs, vRange[0] + (vRange[1] - vRange[0]) * (arc[i] / L));
    }
  }
  for (let j = 0; j < segs; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = (j + 1) * n + i, c2 = a + 1, d = b + 1;
    if (flipNormals) idx.push(a, b, c2, b, d, c2); else idx.push(a, c2, b, b, c2, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // fix the seam normals (first/last ring identical positions)
  const N = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    const a = i, b = segs * n + i;
    const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1;
    N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

// ------------------------------------------------------------------ tyre sidewall texture (shared)
let tyreTex = null;
export function tyreTexture() {
  if (tyreTex) return tyreTex;
  const W = 2048, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  // v layout (canvas y top = v 1): outer sidewall v 0..0.3 (bottom of canvas), tread 0.3..0.7, inner sidewall 0.7..1
  g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, W, H);
  // tread: scuffed rubber with fine graining and marbles at the edges
  const yT0 = H * 0.3, yT1 = H * 0.7;
  g.fillStyle = '#202020'; g.fillRect(0, yT0, W, yT1 - yT0);
  let s = 99;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,70,70' : '8,8,8'},${0.08 + r() * 0.12})`; g.fillRect(r() * W, yT0 + r() * (yT1 - yT0), 2 + r() * 10, 1); }
  // sidewall (outer): subtle concentric bands + LIGHTYEAR lettering twice + small print
  const yS0 = H * 0.7, yS1 = H; // outer sidewall occupies canvas bottom (v 0..0.3)
  const grd = g.createLinearGradient(0, yS0, 0, yS1); grd.addColorStop(0, '#242424'); grd.addColorStop(0.5, '#1c1c1c'); grd.addColorStop(1, '#141414');
  g.fillStyle = grd; g.fillRect(0, yS0, W, yS1 - yS0);
  g.fillStyle = '#2c2c2c'; g.fillRect(0, yS0 + 6, W, 3); g.fillRect(0, yS1 - 22, W, 2);
  const word = (x, text, size, color) => {
    g.save(); g.font = `italic 900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.translate(x, (yS0 + yS1) / 2 - 2); g.scale(1.0, 1.0);
    g.lineWidth = 6; g.strokeStyle = '#0c0c0c'; g.strokeText(text, 0, 0);
    g.fillStyle = color; g.fillText(text, 0, 0); g.restore();
  };
  for (const x of [W * 0.25, W * 0.75]) word(x, 'LIGHTYEAR', 50, '#f2c200');
  g.font = `bold 15px ${FONT}`; g.fillStyle = '#9a9a9a'; g.textAlign = 'center';
  for (const x of [W * 0.5, W * 0.0, W * 1.0]) g.fillText('RACING SLICK · PISTON CUP SERIES', x, (yS0 + yS1) / 2);
  // inner sidewall plain (canvas top)
  const grd2 = g.createLinearGradient(0, 0, 0, yT0); grd2.addColorStop(0, '#141414'); grd2.addColorStop(1, '#222');
  g.fillStyle = grd2; g.fillRect(0, 0, W, yT0);
  tyreTex = new THREE.CanvasTexture(c);
  tyreTex.colorSpace = THREE.SRGBColorSpace; tyreTex.anisotropy = 8; tyreTex.wrapS = THREE.RepeatWrapping;
  return tyreTex;
}

// ------------------------------------------------------------------ geometry
const R = CAR.wheelRadius, TW = CAR.tireWidth, RIM = CAR.rimRadius;
const LV = { hi: { seg: 72, rimSeg: 48, holes: 8 }, mid: { seg: 40, rimSeg: 28, holes: 8 }, lo: { seg: 18, rimSeg: 12, holes: 0 } };
const cache = new Map();

export function wheelGeometry(level = 'hi') {
  const k = 'wheel:' + level;
  if (cache.has(k)) return cache.get(k);
  const L = LV[level];
  const hw = TW / 2;
  // tyre profile from outer bead (x>0) over the tread to the inner bead
  const half = [[hw * 0.84, RIM + 0.006], [hw * 0.93, RIM + 0.02], [hw * 0.985, RIM + 0.05], [hw, RIM + 0.075], [hw * 0.985, R - 0.03], [hw * 0.94, R - 0.012], [hw * 0.84, R - 0.003], [hw * 0.6, R]];
  const prof = [...half, [0, R + 0.0015], ...half.slice().reverse().map(([x, r]) => [-x, r])];
  const parts = [];
  // tyre: v 0 (outer bead) .. 1 (inner bead) ; texture outer sidewall at v 0..0.3
  const tyre = revolve(prof, L.seg);
  parts.push(tag(tyre, PART.TYRE));
  // rim: outer flange lip + barrel inner surface + dish face with vent holes
  const fl = hw * 0.84;
  const lip = revolve([[fl - 0.012, RIM + 0.008], [fl + 0.004, RIM + 0.012], [fl + 0.01, RIM + 0.0], [fl + 0.004, RIM - 0.012], [fl - 0.02, RIM - 0.016]], L.rimSeg, { flipNormals: true });
  parts.push(tag(lip, PART.RIM));
  const faceX = 0.045;
  const barrel = revolve([[fl - 0.02, RIM - 0.016], [faceX + 0.01, RIM - 0.02]], L.rimSeg, { flipNormals: true });
  parts.push(tag(barrel, PART.RIM));
  // inner barrel half (visible from the inside, dark)
  const barrelIn = revolve([[faceX - 0.01, RIM - 0.02], [-fl, RIM - 0.016]], L.rimSeg, { flipNormals: true });
  parts.push(tag(barrelIn, PART.BLACK));
  // dish face: shape with holes in the (y,z) plane, then dished along x
  const shape = new THREE.Shape(); shape.absarc(0, 0, RIM - 0.018, 0, Math.PI * 2, false);
  const hub = new THREE.Path(); hub.absarc(0, 0, 0.034, 0, Math.PI * 2, true); shape.holes.push(hub);
  for (let i = 0; i < L.holes; i++) {
    const a = (i / L.holes) * Math.PI * 2 + Math.PI / L.holes, h = new THREE.Path();
    h.absellipse(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.034, 0.03, 0, Math.PI * 2, true, a);
    shape.holes.push(h);
  }
  const fg = new THREE.ShapeGeometry(shape, level === 'lo' ? 4 : 10);
  const dish = (geo, dx, flip) => {
    const p = geo.attributes.position, out = [];
    for (let i = 0; i < p.count; i++) {
      const y = p.getX(i), z = p.getY(i), rr = Math.hypot(y, z);
      const x = faceX + dx - 0.03 * Math.pow(Math.min(1, rr / (RIM - 0.02)), 2) + (rr < 0.09 ? 0.012 * (1 - rr / 0.09) : 0);
      out.push(x, y, z);
    }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    const idx = Array.from(geo.index.array); if (flip) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
    g2.setIndex(idx); g2.computeVertexNormals(); return g2;
  };
  // ShapeGeometry lies in XY facing +Z; we mapped shape (x,y) -> (y,z) and need the face to point +X: orientation check via winding
  parts.push(tag(dish(fg, 0, false), PART.RIM));
  parts.push(tag(dish(fg, -0.004, true), PART.RIM));
  // lug nuts + centre cap
  if (level !== 'lo') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const nut = new THREE.CylinderGeometry(0.0115, 0.0125, 0.024, 6); nut.rotateZ(-Math.PI / 2);
      nut.translate(faceX + 0.012 - 0.03 * Math.pow(0.0635 / (RIM - 0.02), 2) + 0.012 * (1 - 0.0635 / 0.09), Math.cos(a) * 0.0635, Math.sin(a) * 0.0635);
      parts.push(tag(nut, PART.NUT));
    }
    const cap = new THREE.CylinderGeometry(0.03, 0.038, 0.03, 16); cap.rotateZ(-Math.PI / 2); cap.translate(faceX + 0.022, 0, 0);
    parts.push(tag(cap, PART.CHROME));
    const nut = new THREE.CylinderGeometry(0.022, 0.022, 0.02, 6); nut.rotateZ(-Math.PI / 2); nut.translate(faceX + 0.045, 0, 0);
    parts.push(tag(nut, PART.NUT));
  }
  // brake rotor + hat (behind the face)
  if (level !== 'lo') {
    const rotor = revolve([[-0.035, 0.105], [-0.035, 0.172], [0.0, 0.172], [0.0, 0.105]], L.rimSeg, { flipNormals: true });
    parts.push(tag(rotor, PART.ROTOR));
    const hat = revolve([[0.0, 0.105], [0.03, 0.09], [0.03, 0.0]], L.rimSeg, { flipNormals: true });
    parts.push(tag(hat, PART.ROTOR));
  } else {
    const disc = new THREE.CircleGeometry(RIM - 0.02, L.rimSeg); disc.rotateY(Math.PI / 2); disc.translate(faceX - 0.01, 0, 0);
    parts[parts.length - 1] = parts[parts.length - 1];
    parts.push(tag(disc, PART.RIM));
  }
  const geo = mergeGeometries(parts, false);
  geo.computeBoundingSphere();
  // caliper (static, at the rear-top of the rotor, inner side of the rim)
  let cal = null;
  if (level !== 'lo') {
    const cs = new THREE.Shape();
    const a0 = Math.PI * 0.5 - 0.42, a1 = Math.PI * 0.5 + 0.42; // in (y,z) plane: angle from +y toward -z (rear)
    const r0 = 0.125, r1 = 0.19;
    cs.absarc(0, 0, r1, a0, a1, false); cs.absarc(0, 0, r0, a1, a0, true);
    const cg = new THREE.ExtrudeGeometry(cs, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 8 });
    // shape (x,y) -> wheel (y,z): rotate so shape plane is the YZ plane, extrude along X
    cg.rotateY(Math.PI / 2); // shape XY -> ZY, extrusion along +Z -> +X? (rotateY(90): x->-z, z->x)
    cg.translate(-0.065, 0, 0);
    cal = mergeGeometries([tag(cg, PART.CALIPER)], false);
    cal.computeBoundingSphere();
  }
  const res = { geo, cal };
  cache.set(k, res);
  return res;
}
