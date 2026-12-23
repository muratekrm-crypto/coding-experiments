import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { Builder, V } from './builder.js';
import { airliner } from '../aircraft/airliner.js';
import { RUNWAY_VERT, RUNWAY_FRAG } from './runway.js';
import { Airside } from './airside.js';
import { MAG_VAR } from '../core/geo.js';

// Runway surfaces with crisp painted markings laid exactly over the aerial
// photo, runway and approach lighting, PAPIs, windsocks and parked jets.
function glyphs() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 124px "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
  [...'0123456789LRC'].forEach((t, i) => { g.save(); g.translate(i * 78 + 39, 68); const w = g.measureText(t).width; g.scale(Math.min(1.3, 64 / w), 1.12); g.fillText(t, 0, 0); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.flipY = true; return t;
}
const code = id => { const n = id.match(/\d+/)[0], l = id.match(/[LRC]/); return [n.length > 1 ? +n[0] : 0, +n[n.length - 1], l ? { L: 10, R: 11, C: 12 }[l[0]] : -1]; };

export class Airports {
  constructor(engine, data, ground, S, lights) {
    this.items = []; this.runways = []; this.socks = []; const tex = glyphs(), mats = S.mats, L = []; this.S = S; this.e = engine;
    const geo = [0, 1, 2, 3].map(i => { const b = airliner(i), g = b.build(mats, null); return g.children[0].geometry; }); this.jets = geo; this.fields = [];
    const pairs = Object.values(data).flatMap(a => a.rwy.flatMap(r => [`${r[0]}-${r[1]}`, `${r[1]}-${r[0]}`])), side = this.side = new Airside(engine, S, [...new Set(pairs)]);
    for (const icao in data) {
      const ap = data[icao], R = [], fix = { edge: [], units: [], bars: [] };
      for (const [a, b, x0, z0, x1, z1, w] of ap.rwy) {
        const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, ox = (x0 + x1) / 2, oz = (z0 + z1) / 2, oy = ground(ox, oz), n = Math.ceil(len / 16), pos = [], st = [], ix = [];
        for (let i = 0; i <= n; i++) for (const t of [-w / 2, 0, w / 2]) { const s = len * i / n, x = x0 + ux * s - uz * t, z = z0 + uz * s + ux * t; pos.push(x - ox, ground(x, z) - oy, z - oz); st.push(s, t); } for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const q = i * 3 + k; ix.push(q, q + 1, q + 4, q, q + 4, q + 3); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aST', new THREE.BufferAttribute(new Float32Array(st), 2)); g.setIndex(ix); g.computeBoundingSphere(); const big = w > 40;
        const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: RUNWAY_VERT, fragmentShader: RUNWAY_FRAG, uniforms: env({ tGnd: U.tGnd, uGnd: U.uGnd, uDir: { value: new THREE.Vector2(ux, uz) }, uR: { value: new THREE.Vector4(len, w, 0, 0) }, uKind: { value: new THREE.Vector4(big ? 1 : 0, 0, 0, 0) }, uA: { value: new THREE.Vector3(...code(a)) }, uB: { value: new THREE.Vector3(...code(b)) }, uTone: { value: new THREE.Vector3(...(icao === 'KSFO' ? [0.105, 0.106, 0.108] : [0.09, 0.09, 0.092])) }, tGlyph: { value: tex }, uLL: engine.terrain.u.uLL }), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide }));
        m.renderOrder = 6; m.frustumCulled = true; engine.scene.add(m); this.items.push({ m, x: ox, y: oy, z: oz, r: len / 2 });
        for (const [id, sx, sz, dx, dz] of [[a, x0, z0, ux, uz], [b, x1, z1, -ux, -uz]]) this.runways.push({ icao, name: ap.name, id, x: sx, z: sz, dx, dz, len, w, elev: ground(sx, sz), hdg: Math.atan2(dx, -dz), other: id === a ? b : a, ils: big });
        const q = { x0, z0, x1, z1, ux, uz, len, w, big, a, b, icao }; R.push(q); this.lighting(L, ground, q, fix);
      }
      side.add(icao, R, ap.taxi, ground, L); side.fixtures(fix.edge, fix.units, fix.bars); this.field(R); side.bridges(ap.gates, ground); this.parked(engine, ap.gates, ground, geo, mats);
    }
    lights.add(L); this.vecs = [new THREE.Vector3(), new THREE.Vector3()];
  }
  // where the concrete slabs of this airfield lie and how large they are
  field(R) { const p = R.flatMap(r => [[r.x0, r.z0], [r.x1, r.z1]]), x = p.reduce((a, q) => a + q[0], 0) / p.length, z = p.reduce((a, q) => a + q[1], 0) / p.length, big = R.some(r => r.w > 40 && r.len > 2000); this.fields.push({ x, z, r: Math.max(...p.map(q => Math.hypot(q[0] - x, q[1] - z))) + (big ? 900 : 350), s: big ? 7.62 : 4.57, ux: R[0].ux, uz: R[0].uz }); }
  lighting(L, ground, r, fix) {
    const { x0, z0, ux, uz, len, w, big } = r, at = (s, t) => { const x = x0 + ux * s - uz * t, z = z0 + uz * s + ux * t; return [x, z, ground(x, z)]; }, h = w / 2 + 1.5;
    for (let s = 0; s <= len; s += len / Math.round(len / 60)) for (const t of [-h, h]) { const [x, z, y] = at(s, t), am = big && Math.min(s, len - s) < 600; fix.edge.push([x, y, z, 0]); L.push([x, y + 0.4, z, 1, am ? 0.72 : 0.95, am ? 0.3 : 0.82, big ? 1.1 : 0.6, 0, 0.2]); }
    if (big) for (let s = 30; s < len; s += 30) { const [x, z, y] = at(s, 0); L.push([x, y + 0.1, z, 1, 0.95, 0.85, 0.35, 0, 0.12]); }
    for (const e of [0, 1]) {
      const D = e ? [-ux, -uz] : [ux, uz], P = (s, t) => at(e ? len - s : s, e ? -t : t), id = e ? r.b : r.a; for (let t = -w / 2 + 1; t <= w / 2; t += big ? 3 : 4) { const [x, z, y] = P(-2, t); L.push([x, y + 0.3, z, 0.1, 1, 0.42, 1.4, 0, 0.2, -D[0], 0.05, -D[1], 0.2]); L.push([x, y + 0.3, z, 1, 0.05, 0.03, 0.9, 0, 0.2, D[0], 0.05, D[1], 0.2]); }
      const ps = big ? 330 : 200, set = [2.5, 2.83, 3.17, 3.5]; for (let i = 0; i < 4; i++) { const [x, z, y] = P(ps, -(w / 2 + 15 + (3 - i) * 9)); fix.units.push([x, y, z, Math.atan2(-D[0], -D[1])]); L.push([x, y + 0.72, z, 1, 1, 1, 26, 0, 0.16, -D[0], 0, -D[1], 2 + set[i], 1]); }
      const rows = { KSFO: { '28L': 24, '28R': 24, '19L': 14 }, KOAK: { 30: 24, '28R': 24, 12: 24 }, KHWD: { '28L': 14 } }[r.icao]?.[id]; if (rows) { // rows of approach lights
        const sea = (s, t) => { const q = P(s, t); return [q[0], q[1], Math.max(q[2], 1.2) + 2.2]; }, bar = (s, t, w) => { const [x, z, y] = sea(s, t); fix.bars.push([x, y, z, Math.atan2(-D[0], -D[1]), w]); };
        for (let k = 1; k <= rows; k++) { bar(-30.5 * k, 0, k === 10 ? 30.4 : 4.2); if (k < 10) for (const t of [-10.5, 10.5]) bar(-30.5 * k, t, 3); }
        for (let k = 1; k <= rows; k++) { const s = -30.5 * k; for (let t = -2; t <= 2; t += 1) { const [x, z, y] = sea(s, t * 1.05); L.push([x, y, z, 1, 0.93, 0.78, 3.2, 0, 0.25, -D[0], 0.05, -D[1], 0.55]); } if (k === 10) for (let t = -15; t <= 15; t += 1.6) { const [x, z, y] = sea(s, t); L.push([x, y, z, 1, 0.93, 0.78, 2.4, 0, 0.25, -D[0], 0.05, -D[1], 0.55]); } if (k > 9) { const [x, z, y] = sea(s, 0); L.push([x, y + 0.4, z, 0.85, 0.92, 1, 30, 0.5, 0.4, -D[0], 0.05, -D[1], 0.75, 1, (k - 9) / 15]); } }
        for (let k = 1; k <= 9; k++) for (const t of [-1, 1]) for (let j = 0; j < 3; j++) { const [x, z, y] = sea(-30.5 * k, t * (9 + j * 1.5)); L.push([x, y, z, 1, 0.06, 0.04, 1.6, 0, 0.25, -D[0], 0.05, -D[1], 0.55]); }
      }
      // windsock beside the touchdown zone
      const [x, z, y] = P(big ? 420 : 220, w / 2 + 32); this.sock(x, y, z);
    }
  }
  sock(x, y, z) { const b = new Builder(); b.color(0xd8d8d4, 1); b.tube(V(0, 0, 0), V(0, 7, 0), 0.07, 5); const it = this.S.add(b, x, y, z, { far: 3000, shadow: false }); const c = new Builder(); const n = 6; for (let i = 0; i < n; i++) { c.color(i & 1 ? 0xf3efe6 : 0xe2571f, 0); const r0 = 0.46 - 0.24 * i / n, r1 = 0.46 - 0.24 * (i + 1) / n, q = 12; for (let k = 0; k < q; k++) { const a = k / q * 6.283, e = (k + 1) / q * 6.283, z0 = i * 0.62, z1 = (i + 1) * 0.62; c.quad(V(Math.sin(a) * r0, Math.cos(a) * r0, z0), V(Math.sin(e) * r0, Math.cos(e) * r0, z0), V(Math.sin(e) * r1, Math.cos(e) * r1, z1), V(Math.sin(a) * r1, Math.cos(a) * r1, z1)); } } const s = this.S.add(c, x, y + 6.9, z, { far: 3000, shadow: false }); this.socks.push(s); }
  parked(engine, gates, ground, geo, mats) {
    if (!gates.length) return; const ox = gates[0][0], oz = gates[0][1], by = [[], [], [], []]; gates.forEach((g, i) => { by[i * 5 % 4].push(g[0] - ox, ground(g[0], g[1]), g[1] - oz, g[2]); });
    by.forEach((a, i) => { if (!a.length) return; const g = new THREE.InstancedBufferGeometry(); for (const k in geo[i].attributes) g.setAttribute(k, geo[i].attributes[k]); g.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3000); const m = new THREE.Mesh(g, mats.inst); m.frustumCulled = false; m.renderOrder = 1; engine.scene.add(m); const it = { m, x: ox, y: 0, z: oz, r: 1500, far: 14000, sh: [] }; for (const c of engine.shadows.c) if (c.i > 0) { const s = new THREE.Mesh(g, mats.instS); s.frustumCulled = false; c.scene.add(s); it.sh[c.i] = s; } this.items.push(it); });
  }
  update(dt, cam) {
    this.side.update(cam); let f = null, d = 1e12; for (const q of this.fields) { const e = Math.hypot(q.x - cam.x, q.z - cam.z) - q.r; if (e < d) { d = e; f = q; } } if (d < 6000) { U.uSlab.value.set(f.x, f.z, f.r, f.s); U.uSlabD.value.set(f.ux, f.uz); } else U.uSlab.value.z = 0;
    for (const i of this.items) { i.m.position.set(i.x - cam.x, i.y - cam.y, i.z - cam.z); const d = i.m.position.length(); i.m.visible = d < (i.far || 30000) + i.r; } const w = U.uWind.value, a = Math.atan2(w.x, w.y), v = Math.min(1, w.length() / 7.5), t = U.uTime.value; const dr = (1 - v) * 1.25;
    this.socks.forEach((s, i) => { s.g.rotation.set(dr + Math.sin(t * 3.1 + i) * 0.05, a + Math.sin(t * 1.3 + i * 2) * 0.09, 0, 'YXZ'); });
  }
  shadow(c, fr, cam) { for (const i of this.items) { const s = i.sh?.[c.i]; if (s) { s.position.set(i.x - cam.x, i.y - cam.y, i.z - cam.z); s.visible = s.position.length() < c.R + 2500; } } }
  // nearest runway end whose landing direction roughly matches a heading
  find(icao, id) { return this.runways.find(r => r.icao === icao && r.id === id); }
}
export const magHdg = h => ((h - MAG_VAR) * 180 / Math.PI + 720) % 360;
