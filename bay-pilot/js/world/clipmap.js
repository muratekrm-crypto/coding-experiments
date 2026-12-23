import * as THREE from '../../vendor/three.min.js';
import { U } from '../render/uniforms.js';
import { resetGL } from '../render/pass.js';
import { load } from '../core/net.js';

// Aerial imagery as a clipmap: a texture array where layer L holds a window of
// imagery at 2^L / 2 metres per texel, centred on the camera and addressed
// toroidally, so memory stays constant however far you fly.
// Alpha is the land mask: 1 on land, a 0..0.63 ramp over the last 60 m of
// water towards the shore, 0 in open water.
// The same machine also streams the fine relief of the ground (one grey channel, 2 m per texel).
const T = 256;

export class Clipmap {
  constructor(renderer, sources, base, { size = 2048, levels = 8, aniso = 8, cache = 8, loads = 3, keep = 96, fine = 0.5, grey = false, tex = U.tClip, info = U.uClip } = {}) {
    this.r = renderer; const gl = this.gl = renderer.getContext(); this.fine = fine; this.grey = grey; this.fmt = grey ? gl.RED : gl.RGBA;
    this.N = size; this.nT = size / T; this.levels = levels; this.base = base; this.mips = 6;
    this.tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, this.mips, grey ? gl.R8 : gl.SRGB8_ALPHA8, size, size, levels);
    const P = (k, v) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
    P(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); P(gl.TEXTURE_MAG_FILTER, gl.LINEAR); P(gl.TEXTURE_WRAP_S, gl.REPEAT); P(gl.TEXTURE_WRAP_T, gl.REPEAT); P(gl.TEXTURE_MAX_LEVEL, this.mips - 1);
    this.setAniso(aniso, true);
    this.fr = gl.createFramebuffer(); this.fd = gl.createFramebuffer();
    resetGL(renderer);
    tex.value = new THREE.ExternalTexture(this.tex);
    info.value.set((this.nT / 2 - 0.5) * T * 0.965 * fine, 1 / (size * fine), levels, size);
    this.slots = Array.from({ length: levels }, () => Array.from({ length: this.nT * this.nT }, () => null));
    this.src = new Map();   // resolution -> grid cell -> source image
    for (const s of sources) {
      let m = this.src.get(s.res); if (!m) this.src.set(s.res, m = new Map());
      s.span = s.res * (s.n || 2048); const gx = Math.floor(s.x / s.span + 1e-6), gz = Math.floor(s.z / s.span + 1e-6);
      s.ox = s.x - gx * s.span; s.oz = s.z - gz * s.span; m.set(`${gx},${gz}`, s);
    }
    this.cache = new Map(); this.cacheMax = cache; this.maxLoads = loads; this.files = new Map(); this.keep = keep * 1e6; this.kept = 0;   // open photos; files, up to `keep` MB
    this.queue = []; this.ready = []; this.active = this.loading = this.opened = this.failed = 0; this.eager = false;   // eager: do not wait for the next frame
  }
  res(l) { return this.fine * 2 ** l; }
  setAniso(n, bound) {
    const gl = this.gl, ax = gl.getExtension('EXT_texture_filter_anisotropic'); if (!ax) return; if (!bound) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); }
    gl.texParameterf(gl.TEXTURE_2D_ARRAY, ax.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(n, gl.getParameter(ax.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); if (!bound) resetGL(this.r);
  }
  findSource(r, wx, wz) {
    const m = this.src.get(r); if (!m) return null;
    const s0 = m.values().next().value;
    return m.get(`${Math.floor((wx - s0.ox) / s0.span)},${Math.floor((wz - s0.oz) / s0.span)}`) || null;
  }
  plan(l, tx, tz) {   // finest source that matches this level 1:1 or 2:1, 4:1 only for the outermost
    const r = this.res(l), w = T * r, x = (tx + 0.5) * w, z = (tz + 0.5) * w;
    const a = this.findSource(r, x, z), b = this.findSource(r / 2, x, z);
    return (r === 2 && !this.grey ? b || a : a || b) || (r > 128 ? this.findSource(r / 4, x, z) : null);
  }
  update(cx, cz) {
    let changed = false;
    for (let l = this.levels - 1; l >= 0; l--) {
      const w = T * this.res(l), x0 = Math.round(cx / w) - this.nT / 2, z0 = Math.round(cz / w) - this.nT / 2;
      for (let j = 0; j < this.nT; j++) for (let i = 0; i < this.nT; i++) {
        const tx = x0 + i, tz = z0 + j, si = ((tx % this.nT) + this.nT) % this.nT, sj = ((tz % this.nT) + this.nT) % this.nT, k = sj * this.nT + si, s = this.slots[l][k];
        if (s && s.tx === tx && s.tz === tz) continue;
        const n = this.slots[l][k] = { l, tx, tz, si, sj, src: this.plan(l, tx, tz), own: false, busy: false, retry: 0 };
        if (l < this.levels - 1) { this.fill(n); changed = true; } else if (this.grey) { this.wipe(n); changed = true; }
        if (n.src) this.queue.push(n);
      }
    }
    if (changed) resetGL(this.r);
    if (this.queue.length) {
      this.queue = this.queue.filter(s => this.slots[s.l][s.sj * this.nT + s.si] === s && !s.own);
      const pr = s => { const w = T * this.res(s.l); return Math.max(Math.abs((s.tx + 0.5) * w - cx), Math.abs((s.tz + 0.5) * w - cz)) / w - s.l * 1.2; };
      this.queue.sort((a, b) => pr(a) - pr(b));
    }
    this.pump();
  }
  // take the coarser level as a stand-in until real imagery arrives
  fill(s) {
    const gl = this.gl, N = this.N, H = T / 2, l = s.l + 1, sx = (((s.tx * H) % N) + N) % N, sy = (((s.tz * H) % N) + N) % N;
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fr); gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex, 0, l);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fd); gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex, 0, s.l);
    gl.blitFramebuffer(sx, sy, sx + H, sy + H, s.si * T, s.sj * T, (s.si + 1) * T, (s.sj + 1) * T, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    this.mipmap(s);
  }
  // nothing known here: level ground
  wipe(s) {
    const gl = this.gl; gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fd); gl.enable(gl.SCISSOR_TEST);
    for (let m = 0; m < this.mips; m++) { gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex, m, s.l); gl.scissor(s.si * T >> m, s.sj * T >> m, T >> m, T >> m); gl.clearBufferfv(gl.COLOR, 0, [128 / 255, 0, 0, 1]); }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  mipmap(s) {
    const gl = this.gl; let x = s.si * T, y = s.sj * T, w = T;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fr); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fd);
    for (let m = 1; m < this.mips; m++) {
      gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex, m - 1, s.l); gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex, m, s.l);
      gl.blitFramebuffer(x, y, x + w, y + w, x >> 1, y >> 1, (x + w) >> 1, (y + w) >> 1, gl.COLOR_BUFFER_BIT, gl.LINEAR); x >>= 1; y >>= 1; w >>= 1;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  cascade(s) {   // refresh finer stand-ins after a coarser tile got real pixels
    if (!s.l) return; const l = s.l - 1;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const tx = s.tx * 2 + i, tz = s.tz * 2 + j, si = ((tx % this.nT) + this.nT) % this.nT, sj = ((tz % this.nT) + this.nT) % this.nT, c = this.slots[l][sj * this.nT + si];
      if (c && c.tx === tx && c.tz === tz && !c.own) { this.fill(c); this.cascade(c); }
    }
  }
  // the photo files as they came, so that coming back to a place needs no second download
  file(f) {
    let e = this.files.get(f); if (e) { this.files.delete(f); this.files.set(f, e); return e.p; }
    e = { n: 0, p: load(this.base + f, 3).then(r => r.blob()) }; this.files.set(f, e);
    e.p.then(b => { e.n = b.size; this.kept += b.size; for (const [k, v] of this.files) { if (this.kept <= this.keep) break; if (v !== e && v.n) { this.kept -= v.n; this.files.delete(k); } } }, () => this.files.delete(f));
    return e.p;
  }
  // unpack a photo: 16 MB each, so only a few at a time
  open(src) {
    const e = { refs: 0, bmp: null }; this.cache.set(src.f, e); this.loading++; this.opened++;
    this.file(src.f).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
      .then(b => { e.bmp = b; src.retry = 0; }, err => { const q = this.files.get(src.f); if (q) { this.kept -= q.n; this.files.delete(src.f); } this.failed++; this.lastError = String(err); this.cache.delete(src.f); src.retry = performance.now() + 4000; })
      .finally(() => { this.loading--; if (this.eager) this.pump(); });
  }
  // room for one more photo: drops the one that has not been needed for longest
  room(wanted) {
    if (this.cache.size < this.cacheMax) return true;
    for (const [k, v] of this.cache) if (v.bmp && !v.refs && !wanted.has(k)) { v.bmp.close(); this.cache.delete(k); return true; }
    return false;
  }
  pump() {
    const now = performance.now(), idle = s => !s.busy && !s.own && s.retry <= now, wanted = new Set();
    for (const s of this.queue) {   // first every tile that the open photos can give
      const f = s.src.f, e = this.cache.get(f); if (!e || !idle(s)) continue; wanted.add(f);
      if (e.bmp && this.active < 10 && this.ready.length < 40) this.cut(s, e);
    }
    for (const s of this.queue) {   // then the next photos, the most important first
      if (this.loading >= this.maxLoads) break; if (!idle(s) || this.cache.has(s.src.f) || s.src.retry > now) continue;
      if (!this.room(wanted)) break; wanted.add(s.src.f); this.open(s.src);
    }
  }
  cut(s, e) {
    const src = s.src, w = T * this.res(s.l), px = w / src.res, sx = (s.tx * w - src.x) / src.res, sy = (s.tz * w - src.z) / src.res;
    s.busy = true; this.active++; e.refs++; this.cache.delete(src.f); this.cache.set(src.f, e);
    createImageBitmap(e.bmp, sx, sy, px, px, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(px !== T ? { resizeWidth: T, resizeHeight: T, resizeQuality: 'medium' } : {}) })
      .then(b => { this.ready.push([s, b]); }, err => { this.lastError = String(err); s.retry = performance.now() + 4000; s.busy = false; })
      .finally(() => { this.active--; e.refs--; if (this.eager) this.pump(); });
  }
  // upload finished tiles, a few per frame
  flush(max = 6) {
    if (!this.ready.length) return 0; const gl = this.gl; let n = 0;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    this.ready.sort((a, b) => b[0].l - a[0].l);
    while (this.ready.length && n < max) {
      const [s, b] = this.ready.shift();
      if (this.slots[s.l][s.sj * this.nT + s.si] === s) {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, s.si * T, s.sj * T, s.l, T, T, 1, this.fmt, gl.UNSIGNED_BYTE, b);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); gl.disable(gl.SCISSOR_TEST);
        s.own = true; this.mipmap(s); this.cascade(s); n++;
      }
      b.close();
    }
    resetGL(this.r); return n;
  }
  get pendingCount() { let n = this.ready.length; for (const s of this.queue) if (!s.own && !s.retry && !s.src.retry) n++; return n; }
  dispose() { this.queue = []; this.files.clear(); this.gl.deleteTexture(this.tex); this.gl.deleteFramebuffer(this.fr); this.gl.deleteFramebuffer(this.fd); for (const e of this.cache.values()) e.bmp?.close(); }
}

// Imagery lookup with explicit gradients, blending to the next level near the window edge
export const CLIP_GLSL = /* glsl */`
uniform sampler2DArray tClip; uniform vec4 uClip;
// the photo as surface colour: takes the bright veil of a printed photo out, so that asphalt is dark and concrete light
vec3 photo(vec3 c){ float l=dot(c,vec3(.3,.59,.11)),s=1.-min(c.r,min(c.g,c.b))/max(max(c.r,max(c.g,c.b)),1e-3); return mix(vec3(l),c,mix(1.18,.72,smoothstep(.28,.72,s))*mix(.45,1.,smoothstep(.004,.05,l)))*vec3(.90,.89,.91)*mix(.46,.78,smoothstep(.05,.62,l)); }
vec4 clipTex(vec2 w,vec2 dx,vec2 dy){
  dx*=.8; dy*=.8; // a little finer than the rule book, the picture is sharpened anyway
  vec2 q=abs(w-uCam.xz); float m=max(q.x,q.y)/uClip.x, l=ceil(max(0.,log2(max(m,1e-4)))), s=uClip.y*exp2(-l);
  l=min(l,uClip.z-1.); vec4 c=textureGrad(tClip,vec3(w*s,l),dx*s,dy*s); float t=smoothstep(.8,1.,m*exp2(-l));
  if(t>0.&&l<uClip.z-1.) c=mix(c,textureGrad(tClip,vec3(w*s*.5,l+1.),dx*s*.5,dy*s*.5),t);
  return c;
}
`;

// fine relief in metres, on top of the coarse height grid
export const REL_GLSL = /* glsl */`
uniform sampler2DArray tRel; uniform vec4 uRel;
float relDec(float c){ c=(c*255.-128.)/127.; return c*abs(c)*24.; }
float relAt(vec2 w,float l,float lod){ return relDec(textureLod(tRel,vec3(w*uRel.y*exp2(-l),l),lod).r); }
float relief(vec2 w){ vec2 q=abs(w-uCam.xz); float m=max(q.x,q.y)/uRel.x,r=0.; if(m<2.) r=relAt(w,1.,0.)*smoothstep(2.,1.75,m); if(m<1.) r=mix(r,relAt(w,0.,0.),smoothstep(1.,.88,m)); return r; }
// slope of the relief, over at least one texel or the size of a pixel (foot, metres)
vec2 relSlope(vec2 w,float foot){
  vec2 q=abs(w-uCam.xz); float m=max(q.x,q.y)/uRel.x; if(m>=2.) return vec2(0.); vec2 g=vec2(0.); float k=smoothstep(1.,.88,m);
  if(k<1.){ float o=max(0.,log2(foot*.25)),e=4.*exp2(o); g=vec2(relAt(w-vec2(e,0.),1.,o)-relAt(w+vec2(e,0.),1.,o),relAt(w-vec2(0.,e),1.,o)-relAt(w+vec2(0.,e),1.,o))/(2.*e)*smoothstep(2.,1.75,m); }
  if(k>0.){ float o=max(0.,log2(foot*.5)),e=2.*exp2(o); g=mix(g,vec2(relAt(w-vec2(e,0.),0.,o)-relAt(w+vec2(e,0.),0.,o),relAt(w-vec2(0.,e),0.,o)-relAt(w+vec2(0.,e),0.,o))/(2.*e),k); }
  return g; // points downhill, like the xz of a normal
}
`;
