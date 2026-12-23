import { CarSet, CARC, CARC_GLSL, sortOf } from './carmodel.js';
import { mix32 } from './plan.js';
import { SEG, CELL as BIN, CN } from './streetdata.js';
import { U } from '../render/uniforms.js';

// Cars standing along the kerbs and in the parking lots. Where one stands follows from the number of
// the street and of the place along it, so the models near the eye and the paint that the street
// shader puts down further off (parkedAt) agree on every car.
export const PITCH = 1024 / 168, STALL = 1024 / 386, AISLE = 3.125;
const CELL = 128;
export const PARK_GLSL = CARC_GLSL + /* glsl */`
uint pmix(uint x){ x=(x^(x>>16))*0x45d9f3bu; x=(x^(x>>16))*0x45d9f3bu; return x^(x>>16); }
// how much of the pixel is a parked car, and its colour; a: size of a pixel
float parkedAt(int k,float d,float s,float j,float hw,float sw,float id,bool one,float a,out vec3 col){
  uint u=uint(id*31.+.5),sd=d>0.?1u:0u; col=vec3(0.);
  if(k>=2&&k<=5){ if(sw<.7||hw<(one?3.4:4.4)) return 0.; float n=floor(s/${PITCH.toFixed(6)}),x=s-(n+.5)*${PITCH.toFixed(6)}; uint h=pmix(uint(n)*2u+sd+u*977u); if(float(h&255u)>=(110.+float(u%7u)*17.)||j<8.5) return 0.; x-=(float((h>>8)&15u)/15.-.5)*.9; float y=abs(d)-(hw-1.12); col=CARC[(h>>12)&15u]; vec2 q=vec2(2.3,.9)-abs(vec2(x,y)); col*=mix(1.,.35,step(.35,q.x)*step(abs(abs(x+.2)-1.05),.32)*step(a,.5)); q=clamp(q/a+.5,0.,1.); return q.x*q.y; }
  if(k==6&&abs(hw-${AISLE})<.05){ float e=abs(d)-hw,n=floor(s/${STALL.toFixed(6)}),x=s-(n+.5)*${STALL.toFixed(6)}; uint h=pmix(uint(n)*2u+sd+u*977u+7u); if(float(h&255u)>=(90.+float(u%5u)*28.)) return 0.; col=CARC[(h>>12)&15u]; vec2 q=vec2(.9,2.25)-abs(vec2(x,e-2.55)); q=clamp(q/a+.5,0.,1.); return q.x*q.y; }
  return 0.;
}
`;

export class Parked {
  constructor(engine, world) {
    this.e = engine; this.w = world; this.cells = new Map(); this.set = new CarSet(engine, engine.touch ? [140, 1200, 3000] : [320, 3000, 7000], { casts: engine.touch ? [[1]] : [[1], [2], [2]] }); this.at = { x: 1e9, y: 0, z: 1e9 }; this.dirty = true; this.wait = 0;
  }
  get pendingCount() { return this.wait; }
  // all cars of one 128 m square, eight numbers each: place, heading, colour, sort + pitch
  fill(cx, cz) {
    const S = this.e.streets, x0 = cx * CELL, z0 = cz * CELL, L = S && S.need(x0, z0, x0 + CELL, z0 + CELL); if (!L) return null; const out = [], g = this.w.ground, seen = new Set(), near = [];
    for (const [a, b, f] of L) { const c = v => Math.max(0, Math.min(CN - 1, v)), u = c(Math.floor((x0 + CELL / 2 - a * 8192) / BIN) + 3), v = c(Math.floor((z0 + CELL / 2 - b * 8192) / BIN) + 3); for (let i = f.start[v * CN + u]; i < f.start[v * CN + u + 1]; i++) { const o = f.list[i] * SEG, p = f.seg, k = p[o] + ',' + p[o + 1] + ',' + p[o + 2] + ',' + p[o + 3]; if (seen.has(k)) continue; seen.add(k); near.push([p, o]); } }
    const put = (x, z, h, c, sort) => {
      const s = Math.sin(h) * 1.5, q = Math.cos(h) * 1.5, y0 = g(x - s, z - q), y1 = g(x + s, z + q), y = (y0 + y1) / 2; if (y < .6 || this.e.city.topAt(x, z, y + 2) > y + 1) return; out.push(x, y + .02, z, h, c[0], c[1], c[2], sort + .5 + Math.max(-.45, Math.min(.45, Math.atan2(y1 - y0, 3)))); };
    const free = (x, z, me, r) => { for (const [p, o] of near) { if (o === me[1] && p === me[0]) continue; const k = p[o + 7] & 15; if (k > 6 || p[o + 7] >> 7 & 3) continue; const dx = p[o + 2] - p[o], dz = p[o + 3] - p[o + 1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p[o]) * dx + (z - p[o + 1]) * dz) / l2)); if (Math.hypot(x - p[o] - dx * t, z - p[o + 1] - dz * t) < p[o + 5] + r) return false; } return true; };
    for (const me of near) {
      const [p, o] = me, f = p[o + 7], k = f & 15, hw = p[o + 5], sw = p[o + 6], one = !!(f & 16), id = f >> 9 & 31; if (f & 64 || k < 2 || k > 6 || f >> 7 & 3) continue; const ax = p[o], az = p[o + 1], dx = p[o + 2] - ax, dz = p[o + 3] - az, l = Math.hypot(dx, dz); if (l < .5) continue; const ux = dx / l, uz = dz / l, s0 = p[o + 4], h0 = Math.atan2(ux, uz);
      const own = (x, z) => x >= x0 && x < x0 + CELL && z >= z0 && z < z0 + CELL;
      if (k <= 5) {
        if (sw < .7 || hw < (one ? 3.4 : 4.4)) continue;
        for (let n = Math.ceil(s0 / PITCH - .5); (n + .5) * PITCH < s0 + l; n++) for (let sd = 0; sd < 2; sd++) {
          const t = (n + .5) * PITCH - s0, h = mix32(Math.imul(n % 168, 2) + sd + id * 977); if (t < 0 || (h & 255) >= 110 + id % 7 * 17 || Math.min(p[o + 8] + t, p[o + 9] + l - t) < 8.5) continue;
          const t2 = t + ((h >>> 8 & 15) / 15 - .5) * .9, d = (sd ? 1 : -1) * (hw - 1.12), x = ax + ux * t2 - uz * d, z = az + uz * t2 + ux * d; if (!own(x, z)) continue; const r = mix32(h); put(x, z, h0 + (sd || one ? 0 : Math.PI) + ((r & 15) / 15 - .5) * .05, CARC[h >>> 12 & 15], sortOf((r >>> 8 & 255) / 255)); }
      } else if (Math.abs(hw - AISLE) < .05) {
        for (let n = Math.ceil(s0 / STALL - .5); (n + .5) * STALL < s0 + l; n++) for (let sd = 0; sd < 2; sd++) {
          const t = (n + .5) * STALL - s0, h = mix32(Math.imul(n % 386, 2) + sd + id * 977 + 7); if (t < 0 || (h & 255) >= 90 + id % 5 * 28) continue; const d = (sd ? 1 : -1) * (hw + 2.55), x = ax + ux * t - uz * d, z = az + uz * t + ux * d; if (!own(x, z) || !free(x, z, me, 1.2)) continue; const r = mix32(h); put(x, z, h0 + Math.PI / 2 + (r & 1 ? Math.PI : 0) + ((r >>> 1 & 15) / 15 - .5) * .06, CARC[h >>> 12 & 15], sortOf((r >>> 8 & 255) / 255)); }
      } else if (hw < 1.9 && l > 7) { const h = mix32(Math.round(ax * 8) * 31 + Math.round(az * 8)); if ((h & 255) > 105) continue; const t = Math.min(l - 3, 4 + (h >>> 8 & 7) * .4), x = ax + ux * t, z = az + uz * t; if (own(x, z) && free(x, z, me, 1)) put(x, z, h0 + (h & 512 ? Math.PI : 0), CARC[h >>> 12 & 15], sortOf((h >>> 16 & 255) / 255)); }
    }
    return new Float32Array(out);
  }
  update(dt, cam, e) {
    const q = e.q, R = q.carR; U.uParked.value = e.streets ? R * .97 : 1e9; if (!e.streets || cam.y - Math.max(0, this.w.ground(cam.x, cam.z)) > R * 1.3) { this.set.hide(); this.wait = 0; this.at.x = 1e9; return; }
    const c0 = Math.floor((cam.x - R) / CELL), c1 = Math.floor((cam.x + R) / CELL), r0 = Math.floor((cam.z - R) / CELL), r1 = Math.floor((cam.z + R) / CELL), todo = [];
    for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { const d = Math.hypot(Math.max(i * CELL - cam.x, 0, cam.x - (i + 1) * CELL), Math.max(j * CELL - cam.z, 0, cam.z - (j + 1) * CELL)); if (d < R && !this.cells.has(i + ',' + j)) todo.push([d, i, j]); }
    todo.sort((a, b) => a[0] - b[0]); this.wait = todo.length; let n = e.warm ? 40 : 2; for (const [, i, j] of todo) { if (n-- <= 0) break; const c = this.fill(i, j); if (!c) break; this.cells.set(i + ',' + j, c); this.wait--; this.dirty = true; }
    if (this.cells.size > 400) for (const k of this.cells.keys()) { const [i, j] = k.split(',').map(Number); if (Math.max(Math.abs((i + .5) * CELL - cam.x), Math.abs((j + .5) * CELL - cam.z)) > R + 500) this.cells.delete(k); }
    if (this.dirty || Math.abs(cam.x - this.at.x) + Math.abs(cam.z - this.at.z) > q.carNear * .16 || Math.abs(cam.y - this.at.y) > 25) {
      const O = this.at; O.x = cam.x; O.y = cam.y; O.z = cam.z; this.dirty = false; const S = this.set, N = q.carNear, R2 = R * R; S.begin();
      for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { const c = this.cells.get(i + ',' + j); if (c) for (let o = 0; o < c.length; o += 8) { const x = c[o] - O.x, y = c[o + 1] - O.y, z = c[o + 2] - O.z, d = x * x + z * z; if (d < R2) S.put(CarSet.far(d + y * y, N), x, y, z, c[o + 3], c[o + 4], c[o + 5], c[o + 6], c[o + 7]); } } S.end();
    }
    this.set.off.value.set(this.at.x - cam.x, this.at.y - cam.y, this.at.z - cam.z);
  }
}
