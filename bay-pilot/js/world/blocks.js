import * as THREE from '../../vendor/three.min.js';
import { resetGL } from '../render/pass.js';

// GPU store for "one texel per primitive" data plus per-view lists of visible
// blocks. Culling happens on whole blocks on the CPU, everything else on the GPU.
export const TW = 1024, BLOCK = 64;
export class BlockStore {
  constructor(renderer, rows, comps, stride) {
    const gl = this.gl = renderer.getContext(); this.r = renderer; this.rows = rows; this.comps = comps; this.stride = stride;
    this.fmt = comps === 4 ? gl.RGBA_INTEGER : gl.RG_INTEGER; this.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, comps === 4 ? gl.RGBA32UI : gl.RG32UI, TW, rows); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, null); resetGL(renderer);
    this.uniform = { value: new THREE.ExternalTexture(this.tex) }; this.free = [[0, rows]]; this.files = new Map();
  }
  alloc(n) { for (const f of this.free) if (f[1] >= n) { const y = f[0]; f[0] += n; f[1] -= n; return y; } return -1; }
  add(key, d, keep) {
    const per = TW / BLOCK, rows = Math.ceil(d.count / per); if (!rows) { this.files.set(key, { y: 0, rows: 0, count: 0, blocks: d.blocks, data: d.data }); return true; }
    const y = this.alloc(rows); if (y < 0) return false; const gl = this.gl, need = rows * TW * this.comps; let a = d.data; if (a.length < need) { a = new Uint32Array(need); a.set(d.data); }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, TW, rows, this.fmt, gl.UNSIGNED_INT, a, 0); gl.bindTexture(gl.TEXTURE_2D, null); resetGL(this.r);
    this.files.set(key, { y, rows, count: d.count, blocks: d.blocks, data: keep ? d.data : null }); return true;
  }
  remove(key) {
    const f = this.files.get(key); if (!f) return; this.files.delete(key); if (!f.rows) return; this.free.push([f.y, f.rows]); this.free.sort((a, b) => a[0] - b[0]);
    for (let i = this.free.length - 1; i > 0; i--) if (this.free[i - 1][0] + this.free[i - 1][1] === this.free[i][0]) { this.free[i - 1][1] += this.free[i][1]; this.free.splice(i, 1); }
    this.free = this.free.filter(q => q[1] > 0); if (!this.free.length) this.free.push([this.rows, 0]);
  }
  // mesh whose instances are blocks; geo has 64 copies of one primitive
  view(geo, mat, max) {
    const g = new THREE.InstancedBufferGeometry(); if (geo.index) g.setIndex(geo.index); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    const inst = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aInst', inst); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere();
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.inst = inst; m.max = max; return m;
  }
  // rule(distance², isFar) -> how many of a block's primitives to draw (0 = none)
  select(mesh, frustum, cam, rule, curve = 1 / 12742000) {
    const m4 = mesh.max * 4; if (TMP.length < m4) { TMP = new Float32Array(m4); KEY = new Uint8Array(mesh.max); } const out = TMP, P = planes(frustum), st = this.stride, o0 = st === 10 ? 4 : 3, cx = cam.x, cy = cam.y, cz = cam.z, per = TW / BLOCK; let n = 0, prims = 0;
    for (const f of this.files.values()) {
      const b = f.blocks, base = f.y * per;
      for (let i = 0, p = 0; i < f.count; i++, p += st) {
        const x0 = b[p + o0] - cx, y0 = b[p + o0 + 1] - cy, z0 = b[p + o0 + 2] - cz, x1 = b[p + o0 + 3] - cx, y1 = b[p + o0 + 4] - cy, z1 = b[p + o0 + 5] - cz;
        const dx = x0 > 0 ? x0 : x1 < 0 ? -x1 : 0, dz = z0 > 0 ? z0 : z1 < 0 ? -z1 : 0, d2 = dx * dx + dz * dz; const c = rule(d2, st === 10 ? b[p + 3] : 0, b[p + 2]); if (!c) continue;
        const drop = d2 * curve; let ok = true;
        for (let k = 0; k < 24; k += 4) { const a = P[k], bb = P[k + 1], cc = P[k + 2]; if (a * (a > 0 ? x1 : x0) + bb * (bb > 0 ? y1 : y0 - drop) + cc * (cc > 0 ? z1 : z0) + P[k + 3] < 0) { ok = false; break; } }
        if (!ok) continue; if (n >= mesh.max) break; const o = n * 4; KEY[n++] = Math.min(255, Math.sqrt(d2) / 70); out[o] = b[p]; out[o + 1] = b[p + 1]; out[o + 2] = base + i; out[o + 3] = c; prims += c;
      }
    }
    // near blocks first: what stands behind them is then not painted in vain
    AT.fill(0); for (let i = 0; i < n; i++) AT[KEY[i] + 1]++; for (let i = 1; i < 256; i++) AT[i] += AT[i - 1]; const to = mesh.inst.array; for (let i = 0; i < n; i++) { const o = i * 4, q = AT[KEY[i]]++ * 4; to[q] = out[o]; to[q + 1] = out[o + 1]; to[q + 2] = out[o + 2]; to[q + 3] = out[o + 3]; }
    mesh.geometry.instanceCount = n; mesh.visible = n > 0; if (n) { mesh.inst.clearUpdateRanges(); mesh.inst.addUpdateRange(0, n * 4); mesh.inst.needsUpdate = true; } mesh.prims = prims; return n;
  }
}
let TMP = new Float32Array(0), KEY = new Uint8Array(0); const AT = new Uint32Array(257);
const PL = new Float64Array(24);
export function planes(fr) { for (let i = 0; i < 6; i++) { const p = fr.planes[i]; PL[i * 4] = p.normal.x; PL[i * 4 + 1] = p.normal.y; PL[i * 4 + 2] = p.normal.z; PL[i * 4 + 3] = p.constant; } return PL; }
export const FETCH = /* glsl */`uniform highp usampler2D tData; in vec4 aInst;
uvec4 prim(int k){ int i=int(aInst.z)*${BLOCK}+k; return texelFetch(tData,ivec2(i&${TW - 1},i>>${Math.log2(TW)}),0); }`;
