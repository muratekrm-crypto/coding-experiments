// GPU FFT ocean (owner: T). Tessendorf waves on WebGL2 float render targets.
// Per frame: 1 spectrum-evolution pass (JONSWAP wind sea + narrow swell, 3 cascades stacked in one
// N×(N·C) target, MRT: 4 complex fields = 8 real fields), 2·log2(N) Stockham butterfly passes, and one
// finalize pass per cascade into an N×N×C array (RGBA16F, mipmapped, repeat):
//   disp  = (λ·Dx, Dy, λ·Dz, 0)            slope = (sx, sz, sx²+sz², Jacobian)
// The CPU keeps the same random numbers so getHeight() can sum the dominant components (boats).
import * as THREE from 'three';

const G = 9.81;

function gaussRng(seed) {
  let s = seed >>> 0;
  const u = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
  return () => { const a = u(), b = u(); const r = Math.sqrt(-2 * Math.log(a)); return [r * Math.cos(2 * Math.PI * b), r * Math.sin(2 * Math.PI * b)]; };
}

const VERT = /* glsl */ `
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const SPECTRUM_GLSL = /* glsl */ `
#define PI 3.14159265359
const float GRAV = 9.81;
// JONSWAP (Hasselmann 1973) in wavenumber space with cos^2s directional spreading.
float jonswapK(float k, float cosT, float U, float F, float spread) {
  if (k < 1e-5 || U < 0.3) return 0.0;
  float w = sqrt(GRAV * k);
  float alpha = 0.076 * pow(U * U / (F * GRAV), 0.22);
  float wp = 22.0 * pow(GRAV * GRAV / (U * F), 1.0 / 3.0);
  float sigma = w <= wp ? 0.07 : 0.09;
  float r = exp(-(w - wp) * (w - wp) / (2.0 * sigma * sigma * wp * wp));
  float S = alpha * GRAV * GRAV / pow(w, 5.0) * exp(-1.25 * pow(wp / w, 4.0)) * pow(3.3, r);
  float dwdk = GRAV / (2.0 * w);
  // frequency-dependent spreading (Hasselmann 1980 shape): narrow at the peak, nearly isotropic for the
  // short waves that carry most of the slope -> short-crested, non-streaky surface
  float wr = w / wp;
  float s = clamp(wr <= 1.0 ? spread * pow(wr, 4.0) : spread * pow(wr, -2.5), 1.0, spread);
  float D = pow(max(cosT, 0.0), 2.0 * s) / sqrt(PI / (s + 0.25));   // ∫dθ ≈ 1
  return S * dwdk / k * D * exp(-k * k * 0.0004);                    // tiny-wave damping
}
`;

const EVOLVE_FRAG = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uNoise;
uniform float uTime;
uniform int uN;
uniform vec4 uCasc[4];     // L, kLow, kHigh, fetch(m)
uniform vec4 uWind;        // dirX, dirZ, U10, spread
uniform vec4 uSwell;       // dirX, dirZ, kPeak, Hs
uniform float uSwellCascade;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
${SPECTRUM_GLSL}
vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 conj2(vec2 a) { return vec2(a.x, -a.y); }
vec2 mulI(vec2 a) { return vec2(-a.y, a.x); }
float spectrum(vec2 k, int c) {
  float kl = length(k);
  vec4 cp = uCasc[c];
  if (kl < cp.y || kl >= cp.z) return 0.0;
  float s = jonswapK(kl, dot(k / kl, uWind.xy), uWind.z, cp.w, uWind.w);
  if (float(c) == uSwellCascade && uSwell.w > 0.0) {
    float sk = 0.12 * uSwell.z;
    float e = uSwell.w * uSwell.w / 16.0;                             // m0 = Hs²/16
    float radial = exp(-0.5 * pow((kl - uSwell.z) / sk, 2.0)) / (sqrt(2.0 * PI) * sk);
    float c2 = max(dot(k / kl, uSwell.xy), 0.0);
    float dir = pow(c2, 16.0) / sqrt(PI / 8.25);                       // cos^16 (∫dθ ≈ 1): broad soft swell
    s += e * radial * dir / kl;
  }
  return s;
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int c = px.y / uN;
  int m = px.x, n = px.y - c * uN;
  int km = m < uN / 2 ? m : m - uN, kn = n < uN / 2 ? n : n - uN;
  float L = uCasc[c].x;
  float dk = 2.0 * PI / L;
  vec2 k = vec2(float(km), float(kn)) * dk;
  float kl = length(k);
  if (kl < 1e-6) { o0 = vec4(0.0); o1 = vec4(0.0); return; }
  ivec2 pm = ivec2((uN - m) % uN, c * uN + (uN - n) % uN);
  vec2 xi = texelFetch(uNoise, px, 0).xy, xim = texelFetch(uNoise, pm, 0).xy;
  vec2 h0 = xi * sqrt(spectrum(k, c) * 0.5) * dk;
  vec2 h0m = xim * sqrt(spectrum(-k, c) * 0.5) * dk;
  float w = sqrt(GRAV * kl);
  float ph = w * uTime;
  vec2 e = vec2(cos(ph), sin(ph));
  vec2 h = cmul(h0, e) + cmul(conj2(h0m), conj2(e));
  vec2 kh = k / kl;
  vec2 dx = -mulI(h) * kh.x, dz = -mulI(h) * kh.y;       // choppy displacement spectra (-i k^ h)
  vec2 dyx = mulI(h) * k.x, dyz = mulI(h) * k.y;          // slopes (i k h)
  vec2 dxx = h * (k.x * k.x / kl), dzz = h * (k.y * k.y / kl), dxz = h * (k.x * k.y / kl);
  o0 = vec4(dx + mulI(h), dz + mulI(dyx));                // (Dx + i Dy, Dz + i Dy_x)
  o1 = vec4(dyz + mulI(dxx), dzz + mulI(dxz));            // (Dy_z + i Dx_x, Dz_z + i Dx_z)
}
`;

const BUTTERFLY_FRAG = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uIn0;
uniform sampler2D uIn1;
uniform int uN;
uniform int uNs;
uniform int uHoriz;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int o = uHoriz == 1 ? px.x : px.y % uN;
  int base = uHoriz == 1 ? 0 : (px.y / uN) * uN;
  int Ns = uNs;
  int j = (o / (2 * Ns)) * Ns + (o % Ns);
  int r = (o / Ns) % 2;
  float ang = 6.28318530718 * float(o % Ns) / float(2 * Ns);
  vec2 w = vec2(cos(ang), sin(ang));
  ivec2 p0 = uHoriz == 1 ? ivec2(j, px.y) : ivec2(px.x, base + j);
  ivec2 p1 = uHoriz == 1 ? ivec2(j + uN / 2, px.y) : ivec2(px.x, base + j + uN / 2);
  vec4 a0 = texelFetch(uIn0, p0, 0), b0 = texelFetch(uIn0, p1, 0);
  vec4 a1 = texelFetch(uIn1, p0, 0), b1 = texelFetch(uIn1, p1, 0);
  b0 = vec4(cmul(b0.xy, w), cmul(b0.zw, w));
  b1 = vec4(cmul(b1.xy, w), cmul(b1.zw, w));
  float s = r == 0 ? 1.0 : -1.0;
  o0 = a0 + s * b0;
  o1 = a1 + s * b1;
}
`;

const FINAL_FRAG = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uIn0;
uniform sampler2D uIn1;
uniform int uN;
uniform int uCascade;
uniform float uChop;
layout(location = 0) out vec4 oDisp;
layout(location = 1) out vec4 oSlope;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy) + ivec2(0, uCascade * uN);
  vec4 a = texelFetch(uIn0, px, 0), b = texelFetch(uIn1, px, 0);
  float Dx = a.x, Dy = a.y, Dz = a.z, Dyx = a.w, Dyz = b.x, Dxx = b.y, Dzz = b.z, Dxz = b.w;
  float jxx = 1.0 + uChop * Dxx, jzz = 1.0 + uChop * Dzz, jxz = uChop * Dxz;
  float J = jxx * jzz - jxz * jxz;
  float sx = Dyx / max(jxx, 0.25), sz = Dyz / max(jzz, 0.25);
  oDisp = vec4(uChop * Dx, Dy, uChop * Dz, 0.0);
  oSlope = vec4(sx, sz, sx * sx + sz * sz, J);
}
`;

export class OceanFFT {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {{N:number, cascades:{L:number,kLow:number,kHigh:number,fetch:number,chop:number}[], anisotropy:number}} o
   */
  constructor(renderer, { N = 256, cascades, anisotropy = 4, seed = 1234 } = {}) {
    this.renderer = renderer; this.N = N; this.cascades = cascades; this.C = cascades.length;
    const C = this.C, logN = Math.round(Math.log2(N));
    this.logN = logN;
    // noise (complex gaussian per k), kept on the CPU for getHeight()
    const noise = new Float32Array(N * N * C * 4), g = gaussRng(seed);
    for (let i = 0; i < N * N * C; i++) { const [a, b] = g(); noise[i * 4] = a / Math.SQRT2; noise[i * 4 + 1] = b / Math.SQRT2; }
    this.noise = noise;
    this.noiseTex = new THREE.DataTexture(noise, N, N * C, THREE.RGBAFormat, THREE.FloatType);
    this.noiseTex.minFilter = this.noiseTex.magFilter = THREE.NearestFilter; this.noiseTex.needsUpdate = true;
    const fopt = { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, count: 2 };
    this.ping = new THREE.WebGLRenderTarget(N, N * C, fopt);
    this.pong = new THREE.WebGLRenderTarget(N, N * C, fopt);
    const out = new THREE.WebGLArrayRenderTarget(N, N, C, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, stencilBuffer: false, generateMipmaps: true, count: 2, anisotropy });
    // three's RenderTarget clones textures[1..] from a plain Texture before the array texture replaces [0]
    const t1 = out.texture.clone();
    t1.source = new THREE.TextureSource({ width: N, height: N, depth: C, data: null });
    t1.isRenderTargetTexture = true; t1.renderTarget = out;
    out.textures[1] = t1;
    this.out = out;
    this.disp = out.textures[0]; this.slope = out.textures[1];
    this.disp.name = 'T-ocean-disp'; this.slope.name = 'T-ocean-slope';

    const casc = [];
    for (let c = 0; c < 4; c++) { const k = cascades[Math.min(c, C - 1)]; casc.push(new THREE.Vector4(k.L, k.kLow, k.kHigh, k.fetch)); }
    this.u = {
      uNoise: { value: this.noiseTex }, uTime: { value: 0 }, uN: { value: N }, uCasc: { value: casc },
      uWind: { value: new THREE.Vector4(1, 0, 6, 8) }, uSwell: { value: new THREE.Vector4(0.94, 0.34, 0.028, 1.5) }, uSwellCascade: { value: 0 },
    };
    const mk = (frag, uniforms) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.evolveMat = mk(EVOLVE_FRAG, this.u);
    this.bfMat = mk(BUTTERFLY_FRAG, { uIn0: { value: null }, uIn1: { value: null }, uN: { value: N }, uNs: { value: 1 }, uHoriz: { value: 1 } });
    this.finMat = mk(FINAL_FRAG, { uIn0: { value: null }, uIn1: { value: null }, uN: { value: N }, uCascade: { value: 0 }, uChop: { value: 1 } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.evolveMat);
    this.quad.frustumCulled = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.params = { windDir: new THREE.Vector2(1, 0), windSpeed: 6, swellDir: new THREE.Vector2(0.94, 0.34), swellK: 0.028, swellHs: 1.0, spread: 6 };
    this._cpuDirty = true;
    this.components = null;
  }

  /** Update spectrum parameters (cheap; the spectrum is evaluated on the GPU every frame). */
  setConditions(windDirX, windDirZ, windSpeed, swellDirX, swellDirZ, swellPeriod, swellHs) {
    const p = this.params;
    const wl = Math.hypot(windDirX, windDirZ) || 1;
    const ndx = windDirX / wl, ndz = windDirZ / wl;
    const sk = swellPeriod > 0 ? (2 * Math.PI / swellPeriod) ** 2 / G : 0;
    if (Math.abs(p.windSpeed - windSpeed) > 0.25 || Math.abs(p.windDir.x - ndx) + Math.abs(p.windDir.y - ndz) > 0.02 ||
        Math.abs(p.swellHs - swellHs) > 0.05 || Math.abs(p.swellK - sk) > 1e-4) this._cpuDirty = true;
    p.windDir.set(ndx, ndz); p.windSpeed = windSpeed; p.swellK = sk; p.swellHs = swellHs;
    const sl = Math.hypot(swellDirX, swellDirZ) || 1; p.swellDir.set(swellDirX / sl, swellDirZ / sl);
    this.u.uWind.value.set(ndx, ndz, Math.max(0.3, windSpeed), p.spread);
    this.u.uSwell.value.set(p.swellDir.x, p.swellDir.y, sk, swellHs);
  }

  render(time) {
    const r = this.renderer, N = this.N;
    const prevRT = r.getRenderTarget(), prevAuto = r.autoClear, prevXR = r.xr.enabled;
    const prevShadow = r.shadowMap.autoUpdate;
    r.autoClear = false; r.xr.enabled = false; r.shadowMap.autoUpdate = false;
    this.u.uTime.value = time;
    // evolve
    this.quad.material = this.evolveMat;
    r.setRenderTarget(this.ping); r.render(this.quad, this.cam);
    // butterflies: horizontal then vertical
    let src = this.ping, dst = this.pong;
    const bu = this.bfMat.uniforms;
    this.quad.material = this.bfMat;
    for (let pass = 0; pass < 2 * this.logN; pass++) {
      bu.uHoriz.value = pass < this.logN ? 1 : 0;
      bu.uNs.value = 1 << (pass % this.logN);
      bu.uIn0.value = src.textures[0]; bu.uIn1.value = src.textures[1];
      r.setRenderTarget(dst); r.render(this.quad, this.cam);
      const t = src; src = dst; dst = t;
    }
    // finalize into the array (one layer per cascade)
    const fu = this.finMat.uniforms;
    fu.uIn0.value = src.textures[0]; fu.uIn1.value = src.textures[1];
    this.quad.material = this.finMat;
    for (let c = 0; c < this.C; c++) {
      fu.uCascade.value = c; fu.uChop.value = this.cascades[c].chop;
      r.setRenderTarget(this.out, c); r.render(this.quad, this.cam);
    }
    r.setRenderTarget(prevRT); r.autoClear = prevAuto; r.xr.enabled = prevXR; r.shadowMap.autoUpdate = prevShadow;
    void N;
  }

  // ---- CPU evaluation of the dominant components (for boats / ditching) ----
  _spectrumCPU(kx, kz, c) {
    const k = Math.hypot(kx, kz), cp = this.cascades[c], p = this.params;
    if (k < cp.kLow || k >= cp.kHigh || k < 1e-5) return 0;
    const U = Math.max(0.3, p.windSpeed), F = cp.fetch;
    const w = Math.sqrt(G * k), alpha = 0.076 * Math.pow((U * U) / (F * G), 0.22), wp = 22 * Math.pow((G * G) / (U * F), 1 / 3);
    const sigma = w <= wp ? 0.07 : 0.09, r = Math.exp(-((w - wp) ** 2) / (2 * sigma * sigma * wp * wp));
    let S = (alpha * G * G) / w ** 5 * Math.exp(-1.25 * (wp / w) ** 4) * Math.pow(3.3, r);
    const cosT = Math.max(0, (kx * p.windDir.x + kz * p.windDir.y) / k);
    const wr = w / wp, sp = Math.min(p.spread, Math.max(1, wr <= 1 ? p.spread * wr ** 4 : p.spread * wr ** -2.5));
    const D = Math.pow(cosT, 2 * sp) / Math.sqrt(Math.PI / (sp + 0.25));
    S = S * (G / (2 * w)) / k * D * Math.exp(-k * k * 0.0004);
    if (c === 0 && p.swellHs > 0 && p.swellK > 0) {
      const sk = 0.12 * p.swellK, e = p.swellHs ** 2 / 16;
      const radial = Math.exp(-0.5 * ((k - p.swellK) / sk) ** 2) / (Math.sqrt(2 * Math.PI) * sk);
      const c2 = Math.max(0, (kx * p.swellDir.x + kz * p.swellDir.y) / k);
      S += (e * radial * Math.pow(c2, 16) / Math.sqrt(Math.PI / 8.25)) / k;
    }
    return S;
  }
  /** Recompute the list of dominant spectral components (on condition changes). */
  _buildComponents(maxComp = 48) {
    const N = this.N, list = [];
    for (let c = 0; c < Math.min(2, this.C); c++) {
      const L = this.cascades[c].L, dk = (2 * Math.PI) / L;
      const lim = Math.min(N / 2, 48);
      for (let n = -lim; n < lim; n++) for (let m = 0; m < lim; m++) {
        if (m === 0 && n <= 0) continue;            // half plane (pairs k, -k)
        const kx = m * dk, kz = n * dk;
        const s1 = this._spectrumCPU(kx, kz, c), s2 = this._spectrumCPU(-kx, -kz, c);
        if (s1 + s2 <= 0) continue;
        const mi = m, ni = (n + N) % N, mm = (N - mi) % N, nm = (N - ni) % N;
        const o1 = ((c * N + ni) * N + mi) * 4, o2 = ((c * N + nm) * N + mm) * 4;
        const a = Math.sqrt(s1 * 0.5) * dk, b = Math.sqrt(s2 * 0.5) * dk;
        const h0 = [this.noise[o1] * a, this.noise[o1 + 1] * a], h0m = [this.noise[o2] * b, this.noise[o2 + 1] * b];
        const amp = Math.hypot(...h0) + Math.hypot(...h0m);
        list.push({ c, kx, kz, w: Math.sqrt(G * Math.hypot(kx, kz)), h0r: h0[0], h0i: h0[1], hmr: h0m[0], hmi: h0m[1], amp });
      }
    }
    list.sort((a, b) => b.amp - a.amp);
    this.components = list.slice(0, maxComp);
    this._cpuDirty = false;
  }
  /** Height (m) of cascade-scaled waves at (x,z,t): scale[c] per cascade. Allocation-free after setup. */
  heightAt(x, z, t, s0, s1) {
    if (this._cpuDirty || !this.components) this._buildComponents();
    let h = 0;
    const cs = this.components;
    for (let n = 0; n < cs.length; n++) {
      const q = cs[n];
      const ph = q.w * t, ce = Math.cos(ph), se = Math.sin(ph);
      // h(k,t) = h0 e^{iwt} + conj(h0m) e^{-iwt}
      const hr = q.h0r * ce - q.h0i * se + q.hmr * ce - q.hmi * se;
      const hi = q.h0r * se + q.h0i * ce - q.hmr * se - q.hmi * ce;
      const a = q.kx * x + q.kz * z;
      h += 2 * (hr * Math.cos(a) - hi * Math.sin(a)) * (q.c === 0 ? s0 : s1);
    }
    return h;
  }

  dispose() {
    this.ping.dispose(); this.pong.dispose(); this.out.dispose(); this.noiseTex.dispose();
    this.evolveMat.dispose(); this.bfMat.dispose(); this.finMat.dispose(); this.quad.geometry.dispose();
  }
}
