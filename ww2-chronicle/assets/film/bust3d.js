/* WW2 Chronicle — 3D busts for close-ups.
   Head-and-shoulders mesh from the MakeHuman hm08 base mesh and its morph targets (CC0,
   see assets/film/heads/README.txt), shaded by a custom "noir" shader (hard key light with
   shadow map, wrap/subsurface terminator, oily specular, coloured rim lights) and rendered
   with three.js into an offscreen canvas that the 2D stage composites like any other layer.
   NF.B3.ready is false until NF.B3.init() resolves; callers fall back to the 2D busts. */
(function () {
  'use strict';
  const NF = window.NF;
  const B3 = (NF.B3 = { ready: false, failed: false, looks: {} });
  let THREE = null;
  let DATA = null; // { meta, buf, base: Float32Array, tris, targets: Map }
  let R = null; // renderer bundle

  // ------------------------------------------------------------------ loading
  B3.init = function (base) {
    if (B3._p) return B3._p;
    base = base == null ? NF.assetBase || '' : base;
    const abs = (p) => new URL(base + p, document.baseURI).href;
    // a binary file, or (where a host serves no .bin files) the same bytes as base64 text next to it
    const bin = (p) =>
      fetch(abs(p))
        .then((r) => {
          // a host may answer a missing file with its page instead of a 404
          if (!r.ok || /html/.test(r.headers.get('content-type') || '')) throw new Error(String(r.status));
          return r.arrayBuffer();
        })
        .catch(() =>
          fetch(abs(p + '.b64.txt'))
            .then((r) => {
              if (!r.ok) throw new Error(String(r.status));
              return r.text();
            })
            .then((t) => {
              const s = atob(t.trim());
              const u = new Uint8Array(s.length);
              for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
              return u.buffer;
            })
        );
    B3._p = Promise.all([
      import(abs('assets/vendor/three.min.mjs')),
      fetch(abs('assets/film/heads/mh.json')).then((r) => r.json()),
      bin('assets/film/heads/mh.bin'),
      new Promise((res) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => res(null);
        im.src = abs('assets/film/heads/eye.jpg');
      }),
      fetch(abs('assets/film/heads/body.json')).then((r) => r.json()).catch(() => null),
      bin('assets/film/heads/body.bin').catch(() => null),
      fetch(abs('assets/film/heads/body_hi.json')).then((r) => r.json()).catch(() => null),
      bin('assets/film/heads/body_hi.bin').catch(() => null),
    ])
      .then(([mod, meta, buf, eyeImg, bodyMeta, bodyBuf, hiMeta, hiBuf]) => {
        THREE = mod;
        DATA = unpack(meta, buf);
        DATA.eyeImg = eyeImg;
        if (bodyMeta && bodyBuf) B3.body = { meta: bodyMeta, buf: bodyBuf };
        // a denser body for the few people seen up close in rooms
        if (hiMeta && hiBuf) B3.bodyHi = { meta: hiMeta, buf: hiBuf };
        setup();
        B3.ready = true;
      })
      .catch((e) => {
        console.warn('3D busts unavailable, using 2D', e);
        B3.failed = true;
      });
    return B3._p;
  };

  function unpack(meta, buf) {
    const sec = (name) => {
      const [off, count, type] = meta.sections[name];
      const T = type === 'float32' ? Float32Array : type === 'uint16' ? Uint16Array : type === 'int16' ? Int16Array : Uint8Array;
      return new T(buf, off, count);
    };
    const targets = new Map();
    for (const name in meta.targets) {
      const [o1, o2, k, scale] = meta.targets[name];
      targets.set(name, { idx: new Uint16Array(buf, o1, k), d: new Int8Array(buf, o2, k * 3), s: scale / 127 });
    }
    const D = {
      meta,
      n: meta.n,
      base: sec('pos'),
      tris: sec('tris'),
      helper: {},
      targets,
      eye: { ref: sec('eye_ref'), w: sec('eye_w'), off: sec('eye_off'), uv: sec('eye_uv'), tris: sec('eye_tris') },
    };
    // the high-poly eyes carry a cornea shell mapped to a small UV patch: split it off
    {
      const uv = D.eye.uv, t = D.eye.tris, ball = [], cornea = [];
      const isC = (i) => uv[i * 2] > 0.84 && uv[i * 2 + 1] < 0.16;
      for (let i = 0; i < t.length; i += 3) (isC(t[i]) && isC(t[i + 1]) && isC(t[i + 2]) ? cornea : ball).push(t[i], t[i + 1], t[i + 2]);
      D.eye.ball = Uint16Array.from(ball);
      D.eye.cornea = Uint16Array.from(cornea);
    }
    for (const g of ['helper-l-eye', 'helper-r-eye', 'helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue']) if (meta.sections['tris_' + g]) D.helper[g] = sec('tris_' + g);
    // vertex adjacency (for cavity shading and shell smoothing)
    const n = D.n, nb = Array.from({ length: n }, () => new Set());
    const t = D.tris;
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i], b = t[i + 1], c = t[i + 2];
      nb[a].add(b).add(c);
      nb[b].add(a).add(c);
      nb[c].add(a).add(b);
    }
    D.nb = nb.map((s) => Uint16Array.from(s));
    return D;
  }

  // ------------------------------------------------------------------ morphing
  function applyTarget(pos, name, w) {
    if (!w) return;
    const T = DATA.targets.get(name);
    if (!T) return;
    const k = T.s * w, idx = T.idx, d = T.d;
    for (let i = 0; i < idx.length; i++) {
      const j = idx[i] * 3;
      pos[j] += d[i * 3] * k;
      pos[j + 1] += d[i * 3 + 1] * k;
      pos[j + 2] += d[i * 3 + 2] * k;
    }
  }
  // MakeHuman macro model: ethnic × gender × age targets plus universal muscle/weight targets
  function macroWeights(o) {
    const gender = o.gender == null ? 1 : o.gender; // 1 = male
    const years = o.age || 45;
    const age = years <= 25 ? 0.5 : 0.5 + (0.5 * (Math.min(90, years) - 25)) / 65;
    const A = { young: age >= 0.5 ? 1 - (age - 0.5) / 0.5 : 1, old: age >= 0.5 ? (age - 0.5) / 0.5 : 0 };
    const G = { male: gender, female: 1 - gender };
    const eth = o.ethnic || { caucasian: 1 };
    const W = {};
    for (const e in eth) for (const g in G) for (const a in A) {
      const w = eth[e] * G[g] * A[a];
      if (w > 1e-3) W[`macrodetails/${e}-${g}-${a}`] = (W[`macrodetails/${e}-${g}-${a}`] || 0) + w;
    }
    const mu = o.muscle == null ? 0.5 : o.muscle, we = o.weight == null ? 0.5 : o.weight;
    const M = { minmuscle: Math.max(0, (0.5 - mu) * 2), maxmuscle: Math.max(0, (mu - 0.5) * 2) };
    M.averagemuscle = 1 - M.minmuscle - M.maxmuscle;
    const WW = { minweight: Math.max(0, (0.5 - we) * 2), maxweight: Math.max(0, (we - 0.5) * 2) };
    WW.averageweight = 1 - WW.minweight - WW.maxweight;
    // muscle and weight blended along the edges of the MakeHuman grid (corner targets are not shipped)
    for (const g in G) for (const a in A) {
      const ga = G[g] * A[a];
      if (ga < 1e-3) continue;
      for (const m of ['minmuscle', 'maxmuscle']) if (M[m] > 1e-3) W[`macrodetails/universal-${g}-${a}-${m}-averageweight`] = ga * M[m];
      for (const w of ['minweight', 'maxweight']) if (WW[w] > 1e-3) W[`macrodetails/universal-${g}-${a}-averagemuscle-${w}`] = ga * WW[w];
    }
    return W;
  }
  // signed slider helper: +v uses the "max" target, -v the "min" one
  function slide(W, group, name, v, minS, maxS) {
    if (!v) return;
    const key = `${group}/${name}-${v > 0 ? maxS : minS}`;
    W[key] = (W[key] || 0) + Math.abs(v);
  }
  B3.slide = slide;

  // ------------------------------------------------------------------ shaders
  const NOISE = `
    float h13(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float vnoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
      return mix(mix(mix(h13(i+vec3(0,0,0)),h13(i+vec3(1,0,0)),f.x), mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x), mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y), f.z); }
    float fbm3(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise(p); p*=2.03; a*=0.5; } return s; }
  `;
  const COMMON_V = `
    attribute float cav;
    varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vCav; varying vec4 vL;
    uniform mat4 uLightMat;
    void main(){
      vec4 w = modelMatrix * vec4(position,1.0);
      vW = w.xyz; vO = position; vN = normalize(mat3(modelMatrix) * normal); vCav = cav;
      vL = uLightMat * (w + vec4(normalize(mat3(modelMatrix) * normal) * 0.035, 0.0));
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const LIGHT_F = `
    uniform vec3 uCam; uniform vec3 uKeyDir; uniform vec3 uKeyCol; uniform vec3 uFillDir; uniform vec3 uFillCol;
    uniform vec3 uRimDir1; uniform vec3 uRimCol1; uniform vec3 uRimDir2; uniform vec3 uRimCol2; uniform vec3 uAmb;
    uniform sampler2D uShadow; uniform float uShadowOn; uniform float uCrisp; uniform vec4 uSpot;
    float spotF(vec3 w){ return mix(0.12, 1.0, smoothstep(uSpot.w * 2.4, uSpot.w * 0.8, distance(w, uSpot.xyz))); }
    float shadowAt(vec4 lp, float nl){
      if (uShadowOn < 0.5) return 1.0;
      vec3 p = lp.xyz / lp.w * 0.5 + 0.5;
      if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
      float bias = 0.003 + 0.008 * (1.0 - clamp(nl, 0.0, 1.0));
      float s = 0.0; vec2 tx = vec2(1.0/2048.0);
      float a0 = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
      for (int i=0;i<16;i++){
        float fi = float(i);
        float r = sqrt((fi + 0.5) / 16.0) * 4.5;
        float a = a0 + fi * 2.39996;
        float d = texture2D(uShadow, p.xy + vec2(cos(a), sin(a)) * r * tx).r;
        s += (p.z - bias) > d ? 0.0 : 1.0;
      }
      return smoothstep(0.05, 0.95, s / 16.0);
    }
    float rimTerm(vec3 N, vec3 V, vec3 L, float pw){
      float f = pow(1.0 - clamp(dot(N,V),0.0,1.0), pw + 1.2);
      return f * smoothstep(0.0, 0.6, dot(N, L));
    }`;

  function skinMaterial() {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: Object.assign(lightUniforms(), {
        uSkin: { value: new THREE.Color('#c99a7e') },
        uBlush: { value: new THREE.Color('#b25a4a') },
        uStubble: { value: 0.0 },
        uAgeLines: { value: 0.3 },
        uSeed: { value: 0 },
      }),
      vertexShader: COMMON_V.replace('attribute float cav;', 'attribute float cav; attribute vec4 tint; varying vec4 vTint;').replace('vCav = cav;', 'vCav = cav; vTint = tint;'),
      fragmentShader: `
        ${NOISE}
        ${LIGHT_F}
        uniform vec3 uSkin; uniform vec3 uBlush; uniform float uStubble; uniform float uAgeLines; uniform float uSeed;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vCav; varying vec4 vL; varying vec4 vTint;
        void main(){
          vec3 V = normalize(uCam - vW);
          vec3 N = normalize(vN);
          if (!gl_FrontFacing) { // inside of the mouth
            gl_FragColor = vec4(vec3(0.05,0.012,0.01) * (0.4 + 0.6*clamp(dot(-N, uKeyDir),0.0,1.0)), 1.0); return;
          }
          vec3 o = vO;
          // micro relief: pores + age lines
          float e = 0.012;
          vec3 q = o * 38.0 + uSeed;
          float n0 = fbm3(q);
          vec3 g = vec3(fbm3(q + vec3(e*38.0,0,0)) - n0, fbm3(q + vec3(0,e*38.0,0)) - n0, fbm3(q + vec3(0,0,e*38.0)) - n0);
          // forehead lines (horizontal ridges) grow with age
          float fore = smoothstep(7.62, 7.78, o.y) * (1.0 - smoothstep(7.95, 8.1, o.y)) * smoothstep(0.9, 1.25, o.z);
          float lines = sin(o.y * 150.0 + fbm3(o*6.0)*4.0) * fore * uAgeLines;
          // crow's feet and cheek folds
          float crow = smoothstep(0.55, 0.72, abs(o.x)) * (1.0 - smoothstep(0.78, 0.9, abs(o.x))) * smoothstep(7.05, 7.18, o.y) * (1.0 - smoothstep(7.35, 7.5, o.y)) * smoothstep(0.7, 1.0, o.z);
          lines += sin(atan(o.y - 7.28, abs(o.x) - 0.45) * 26.0) * crow * uAgeLines * 0.8;
          N = normalize(N - g * 0.16 + vec3(0.0, lines * 0.07, 0.0));
          // albedo
          vec3 alb = uSkin * (0.9 + 0.2 * fbm3(o * 9.0 + uSeed));
          float cheeks = exp(-pow(length(vec2(abs(o.x) - 0.52, o.y - 6.98)) / 0.22, 2.0)) * smoothstep(0.9, 1.3, o.z);
          float nose = exp(-pow(length(vec2(o.x, o.y - 6.95)) / 0.16, 2.0)) * smoothstep(1.35, 1.6, o.z);
          float ears = smoothstep(0.78, 0.88, abs(o.x)) * smoothstep(6.8, 7.0, o.y) * (1.0 - smoothstep(7.5, 7.6, o.y));
          float lips = exp(-pow(length(vec2(o.x * 0.62, (o.y - 6.6) * 1.2)) / 0.075, 2.0)) * smoothstep(1.3, 1.45, o.z);
          alb = mix(alb, uBlush, clamp(cheeks * 0.35 + nose * 0.3 + ears * 0.35 + lips * 0.45, 0.0, 0.7));
          // beard shadow
          float jaw = smoothstep(6.95, 6.7, o.y) * smoothstep(5.95, 6.25, o.y) * smoothstep(0.45, 0.9, o.z + abs(o.x) * 0.4);
          alb = mix(alb, alb * vec3(0.55, 0.58, 0.62), jaw * uStubble * (0.6 + 0.4 * vnoise(o * 90.0)));
          // hair / brow / moustache roots darken the skin beneath
          alb = mix(alb, vTint.rgb * (0.5 + 0.5 * vnoise(o * 160.0)), clamp(vTint.a, 0.0, 1.0) * 0.92);
          // film stock: a little desaturated
          alb = mix(vec3(dot(alb, vec3(0.3, 0.55, 0.15))), alb, 0.78);
          // lighting
          float nl = dot(N, uKeyDir);
          float wrap = clamp((nl + 0.28) / 1.28, 0.0, 1.0);
          float crisp = smoothstep(0.0, 0.1, nl);
          float diff = mix(wrap * wrap, crisp, uCrisp);
          float sh = shadowAt(vL, nl) * spotF(vW);
          diff *= mix(0.08, 1.0, sh);
          float term = (smoothstep(-0.35, 0.05, nl) - smoothstep(0.05, 0.45, nl)) * sh;
          vec3 H = normalize(uKeyDir + V);
          float oily = 0.35 + 0.65 * (fore * 0.7 + nose * 1.2 + exp(-pow(length(vec2(abs(o.x)-0.45, o.y-7.05))/0.2,2.0))*0.5);
          float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.32 * oily * sh + pow(max(dot(N, H), 0.0), 8.0) * 0.035 * sh;
          float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          float cav = clamp(1.0 - vCav, 0.25, 1.0);
          vec3 col = alb * uKeyCol * diff + uKeyCol * spec * (0.6 + fres) * (1.0 - vTint.a * 0.8) + vec3(0.5, 0.14, 0.08) * uKeyCol * term * 0.12;
          col += alb * uFillCol * clamp(dot(N, uFillDir) * 0.5 + 0.5, 0.0, 1.0) * cav;
          col += alb * uAmb * cav;
          col += uRimCol1 * rimTerm(N, V, uRimDir1, 2.2) + uRimCol2 * rimTerm(N, V, uRimDir2, 3.0);
          col *= mix(1.0, cav, 0.3);
          gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);
        }`,
    });
  }
  function clothMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: Object.assign(lightUniforms(), { uCloth: { value: new THREE.Color('#2a2a2e') }, uWeave: { value: 1 }, uSheen: { value: 0.35 }, uFold: { value: 1 } }),
      vertexShader: COMMON_V,
      fragmentShader: `
        ${NOISE}
        ${LIGHT_F}
        uniform vec3 uCloth; uniform float uWeave; uniform float uSheen; uniform float uFold;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vCav; varying vec4 vL;
        // fold relief (base space, dm): stress folds from the armpits, drape below the chest,
        // bunching on the sleeves, and a soft undulation everywhere
        float foldH(vec3 p){
          float nz = fbm3(p * 1.3);
          float h = (nz - 0.5) * 0.7;
          float ax = abs(p.x);
          // stress folds fanning from the armpit (|x| 1.52, y 4.7) across the front of the chest
          vec2 d = vec2(1.52 - ax, p.y - 4.7);
          float r = length(d);
          float ang = atan(d.y, d.x);
          float wA = smoothstep(1.05, 0.4, r) * smoothstep(0.1, 0.32, r) * smoothstep(0.2, 0.6, p.z) * smoothstep(-1.2, -0.2, ang) * smoothstep(1.3, 0.5, ang);
          h += wA * (1.0 - abs(sin(ang * 7.0 + nz * 2.0 + r * 1.5))) * 0.9;
          // drape: soft vertical folds below the chest
          float below = smoothstep(4.35, 3.8, p.y) * smoothstep(1.35, 1.0, ax) * smoothstep(0.1, 0.5, p.z);
          h += below * (1.0 - abs(sin(p.x * 3.4 + nz * 2.4))) * 0.7;
          // sleeves: soft, irregular bunching across the upper arm (arm axis runs down and out)
          float s2 = dot(vec2(ax - 1.6, 5.3 - p.y), vec2(0.54, 0.84));
          float arm = smoothstep(1.5, 1.8, ax);
          float nz2 = fbm3(p * 3.1 + vec3(4.0));
          h += arm * (1.0 - abs(sin(s2 * (4.5 + 3.0 * nz2) + nz * 5.0))) * 0.45 * smoothstep(0.3, 0.7, nz2);
          return h;
        }
        vec3 bumpN(vec3 N, vec3 P, float h){
          vec3 dpx = dFdx(P), dpy = dFdy(P);
          float dhx = dFdx(h), dhy = dFdy(h);
          vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
          float det = dot(dpx, r1);
          vec3 g = sign(det) * (dhx * r1 + dhy * r2);
          return normalize(abs(det) * N - g);
        }
        void main(){
          vec3 V = normalize(uCam - vW);
          vec3 N = normalize(vN);
          if (!gl_FrontFacing) N = -N;
          // wool cloth: weave, fold relief (bump from screen derivatives) and occlusion in the folds
          float w = vnoise(vO * vec3(40.0, 4.0, 40.0)) * 0.5 + vnoise(vO * vec3(4.0, 40.0, 4.0)) * 0.5;
          float twill = sin(dot(vO, vec3(70.0, 70.0, 30.0))) * 0.5 + 0.5;
          float fh = foldH(vO);
          N = bumpN(N, vW, fh * 0.04 * uFold);
          float occl = mix(0.72, 1.0, smoothstep(0.0, 0.9, fh + 0.35));
          vec3 alb = uCloth * (0.9 + 0.12 * w * uWeave + 0.04 * twill * uWeave) * occl;
          float nl = dot(N, uKeyDir);
          float sh = shadowAt(vL, nl) * spotF(vW);
          float diff = mix(clamp((nl + 0.2) / 1.2, 0.0, 1.0), smoothstep(0.0, 0.15, nl), uCrisp) * mix(0.1, 1.0, sh);
          float sheen = pow(1.0 - max(dot(N, V), 0.0), 3.0) * uSheen;
          vec3 H = normalize(uKeyDir + V);
          float spec = pow(max(dot(N, H), 0.0), 14.0) * 0.08 * sh;
          float cav = clamp(1.0 - vCav, 0.3, 1.0);
          vec3 col = alb * uKeyCol * diff + uKeyCol * spec + alb * uAmb * cav + alb * uFillCol * clamp(dot(N, uFillDir)*0.5+0.5,0.0,1.0) * cav;
          col += (uRimCol1 * rimTerm(N, V, uRimDir1, 2.0) + uRimCol2 * rimTerm(N, V, uRimDir2, 2.6)) * (0.55 + sheen);
          gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);
        }`,
    });
  }
  function eyeMaterial(tex) {
    return new THREE.ShaderMaterial({
      uniforms: Object.assign(lightUniforms(), { uTex: { value: tex || R.eyeTex } }),
      vertexShader: `
        attribute vec2 uv2x; attribute float cav;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vCav; varying vec4 vL; varying vec2 vUv;
        uniform mat4 uLightMat;
        void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW=w.xyz; vO=position; vN=normalize(mat3(modelMatrix)*normal); vCav=cav; vL=uLightMat*(w+vec4(normalize(mat3(modelMatrix)*normal)*0.035,0.0)); vUv=uv;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        ${LIGHT_F}
        uniform sampler2D uTex;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vCav; varying vec4 vL; varying vec2 vUv;
        void main(){
          vec3 V = normalize(uCam - vW); vec3 N = normalize(vN);
          vec3 alb = texture2D(uTex, vUv).rgb * 0.8;
          float nl = dot(N, uKeyDir);
          float sh = shadowAt(vL, nl);
          vec3 H = normalize(uKeyDir + V);
          float spec = pow(max(dot(N,H),0.0), 160.0) * 2.2 * sh;
          vec3 col = alb * uKeyCol * clamp(nl*0.5+0.5,0.0,1.0) * mix(0.15,1.0,sh) + alb * uAmb + uKeyCol * spec;
          col += (uRimCol1 + uRimCol2) * pow(max(dot(N, H), 0.0), 60.0) * 0.2;
          gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);
        }`,
    });
  }
  function flatMaterial(color, rough) {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: Object.assign(lightUniforms(), { uCol: { value: new THREE.Color(color) }, uGloss: { value: rough == null ? 0.2 : rough } }),
      vertexShader: COMMON_V,
      fragmentShader: `
        ${LIGHT_F}
        uniform vec3 uCol; uniform float uGloss;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vCav; varying vec4 vL;
        void main(){
          vec3 V = normalize(uCam - vW); vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
          float nl = dot(N, uKeyDir); float sh = shadowAt(vL, nl) * spotF(vW);
          vec3 H = normalize(uKeyDir + V);
          float spec = pow(max(dot(N,H),0.0), mix(8.0, 120.0, uGloss)) * uGloss * 1.4 * sh;
          vec3 col = uCol * uKeyCol * mix(clamp((nl+0.2)/1.2,0.0,1.0), smoothstep(0.0,0.12,nl), uCrisp) * mix(0.1,1.0,sh) + uKeyCol * spec + uCol * uAmb;
          col += (uRimCol1 * rimTerm(N, V, uRimDir1, 2.0) + uRimCol2 * rimTerm(N, V, uRimDir2, 2.6)) * 0.7;
          gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);
        }`,
    });
  }
  function lightUniforms() {
    return {
      uCam: { value: new THREE.Vector3() },
      uKeyDir: { value: new THREE.Vector3(0, 0, 1) },
      uKeyCol: { value: new THREE.Color(1, 1, 1) },
      uFillDir: { value: new THREE.Vector3(0, 0, 1) },
      uFillCol: { value: new THREE.Color(0, 0, 0) },
      uRimDir1: { value: new THREE.Vector3(1, 0, 0) },
      uRimCol1: { value: new THREE.Color(0, 0, 0) },
      uRimDir2: { value: new THREE.Vector3(-1, 0, 0) },
      uRimCol2: { value: new THREE.Color(0, 0, 0) },
      uAmb: { value: new THREE.Color(0.02, 0.02, 0.025) },
      uShadow: { value: null },
      uShadowOn: { value: 1 },
      uLightMat: { value: new THREE.Matrix4() },
      uCrisp: { value: 0.45 },
      uSpot: { value: new THREE.Vector4(0, 7.2, 0.6, 2.6) },
    };
  }
  B3.mats = () => ({ skinMaterial, clothMaterial, eyeMaterial, flatMaterial, lightUniforms });

  // ------------------------------------------------------------------ renderer
  function setup() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 720;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: false });
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = true;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(20, 1, 1, 80);
    const shadowRT = new THREE.WebGLRenderTarget(2048, 2048, { depthBuffer: true });
    shadowRT.depthTexture = new THREE.DepthTexture(2048, 2048);
    const lightCam = new THREE.OrthographicCamera(-3.4, 3.4, 3.4, -3.4, 0.5, 30);
    const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    const eyeTex = DATA.eyeImg ? new THREE.Texture(DATA.eyeImg) : null;
    if (eyeTex) {
      eyeTex.needsUpdate = true;
      eyeTex.colorSpace = THREE.SRGBColorSpace;
    }
    R = { canvas, renderer, scene, camera, shadowRT, lightCam, depthMat, eyeTex, cache: new Map(), size: 720 };
  }

  // per-character rig: static morph, meshes, and dynamic update
  function buildRig(id, look) {
    const n = DATA.n;
    const W = Object.assign(macroWeights(look), look.targets || {});
    const stat = Float32Array.from(DATA.base);
    for (const k in W) applyTarget(stat, k, W[k]);
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(Float32Array.from(stat), 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('cav', new THREE.BufferAttribute(new Float32Array(n), 1));
    const tint = new Float32Array(n * 4);
    geo.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
    geo.setIndex(new THREE.BufferAttribute(DATA.tris, 1));
    const group = new THREE.Group();
    const skin = skinMaterial();
    skin.uniforms.uSkin.value.set(look.skin || '#c49a80');
    skin.uniforms.uBlush.value.set(look.blush || '#b05848');
    skin.uniforms.uStubble.value = look.stubble == null ? 0.35 : look.stubble;
    skin.uniforms.uAgeLines.value = NF.clamp(((look.age || 45) - 25) / 45) * 0.9;
    skin.uniforms.uSeed.value = (NF.seedOf ? NF.seedOf(id) : 1) % 97;
    const head = new THREE.Mesh(geo, skin);
    group.add(head);
    // teeth and tongue helpers
    const helperGeo = (name) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', posAttr);
      g.setAttribute('cav', geo.getAttribute('cav'));
      g.setIndex(new THREE.BufferAttribute(DATA.helper[name], 1));
      return g;
    };
    const teethMat = flatMaterial('#bdb2a0', 0.5);
    const teeth = [helperGeo('helper-upper-teeth'), helperGeo('helper-lower-teeth')].map((g) => new THREE.Mesh(g, teethMat));
    teeth.forEach((m) => group.add(m));
    const tongue = new THREE.Mesh(helperGeo('helper-tongue'), flatMaterial('#5a1e1a', 0.3));
    group.add(tongue);
    // eyes
    const E = DATA.eye, ne = E.ref.length / 3;
    const eg = new THREE.BufferGeometry();
    const ep = new THREE.BufferAttribute(new Float32Array(ne * 3), 3);
    ep.setUsage(THREE.DynamicDrawUsage);
    eg.setAttribute('position', ep);
    eg.setAttribute('uv', new THREE.BufferAttribute(E.uv, 2));
    eg.setAttribute('cav', new THREE.BufferAttribute(new Float32Array(ne), 1));
    eg.setIndex(new THREE.BufferAttribute(E.ball, 1));
    const eyes = new THREE.Mesh(eg, eyeMaterial(R.eyeTex));
    group.add(eyes);
    // wet cornea: specular only, drawn over the iris
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', ep);
    cg.setAttribute('uv', eg.getAttribute('uv'));
    cg.setAttribute('cav', eg.getAttribute('cav'));
    cg.setIndex(new THREE.BufferAttribute(E.cornea, 1));
    const corneaMat = eyeMaterial(null);
    corneaMat.transparent = true;
    corneaMat.depthWrite = false;
    corneaMat.fragmentShader = corneaMat.fragmentShader.replace('vec3 alb = texture2D(uTex, vUv).rgb * 0.8;', 'vec3 alb = vec3(0.0);').replace(
      'gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);',
      'gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), clamp(max(col.r, max(col.g, col.b)) * 1.2, 0.0, 1.0));'
    );
    const cornea = new THREE.Mesh(cg, corneaMat);
    cornea.renderOrder = 5;
    group.add(cornea);
    const rig = { tint, id, look, stat, dyn: new Float32Array(stat.length), geo, posAttr, head, eyes, eg, ep, group, mats: [skin, teethMat, tongue.material, eyes.material, corneaMat], extras: [], lastKey: '' };
    if (B3.dress) B3.dress(rig, look, THREE); // hair, brows, clothes, hats, glasses (bust3d_style.js)
    updateRig(rig, { mouth: 0, blink: 0, brow: 0, gazeX: 0, gazeY: 0 }, true);
    computeCavity(rig);
    return rig;
  }

  function computeCavity(rig) {
    const p = rig.posAttr.array, nrm = rig.geo.getAttribute('normal').array, nb = DATA.nb, n = DATA.n;
    const cav = rig.geo.getAttribute('cav').array;
    for (let i = 0; i < n; i++) {
      const L = nb[i];
      if (!L.length) continue;
      let cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < L.length; k++) {
        cx += p[L[k] * 3];
        cy += p[L[k] * 3 + 1];
        cz += p[L[k] * 3 + 2];
      }
      cx = cx / L.length - p[i * 3];
      cy = cy / L.length - p[i * 3 + 1];
      cz = cz / L.length - p[i * 3 + 2];
      cav[i] = (cx * nrm[i * 3] + cy * nrm[i * 3 + 1] + cz * nrm[i * 3 + 2]) * 16;
    }
    // two smoothing passes, keep only concavity
    const tmp = new Float32Array(n);
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < n; i++) {
        const L = nb[i];
        let s = cav[i];
        for (let k = 0; k < L.length; k++) s += cav[L[k]];
        tmp[i] = s / (L.length + 1);
      }
      cav.set(tmp);
    }
    for (let i = 0; i < n; i++) cav[i] = NF.clamp(cav[i] * 1.2, 0, 0.75);
    rig.geo.getAttribute('cav').needsUpdate = true;
  }

  const DYN = {
    mouth: ['expression/units/caucasian/mouth-open'],
    blink: ['expression/units/caucasian/eye-left-closure', 'expression/units/caucasian/eye-right-closure'],
    frown: ['expression/units/caucasian/eyebrows-left-down', 'expression/units/caucasian/eyebrows-right-down'],
    raise: ['expression/units/caucasian/eyebrows-left-inner-up', 'expression/units/caucasian/eyebrows-right-inner-up'],
    press: ['expression/units/caucasian/mouth-compression'],
    sad: ['expression/units/caucasian/mouth-depression'],
    smile: ['expression/units/caucasian/mouth-elevation'],
  };
  function updateRig(rig, st, force) {
    const key = [st.mouth, st.blink, st.brow, st.press, st.sad, st.smile, st.gazeX, st.gazeY].map((v) => Math.round((v || 0) * 40)).join(',');
    if (!force && key === rig.lastKey) return;
    rig.lastKey = key;
    const p = rig.dyn;
    p.set(rig.stat);
    const lk = rig.look;
    for (const nm of DYN.mouth) applyTarget(p, nm, (st.mouth || 0) * 0.55);
    for (const nm of DYN.blink) applyTarget(p, nm, Math.min(1, (st.blink || 0) + (lk.lids || 0)));
    if (st.brow > 0) for (const nm of DYN.raise) applyTarget(p, nm, st.brow * 0.8);
    if (st.brow < 0) for (const nm of DYN.frown) applyTarget(p, nm, -st.brow * 0.8);
    for (const nm of DYN.frown) applyTarget(p, nm, lk.frown || 0);
    for (const nm of DYN.press) applyTarget(p, nm, (st.press || 0) + (lk.press || 0));
    for (const nm of DYN.sad) applyTarget(p, nm, (st.sad || 0) + (lk.sad || 0));
    for (const nm of DYN.smile) applyTarget(p, nm, (st.smile || 0) + (lk.smile || 0));
    rig.posAttr.array.set(p);
    rig.posAttr.needsUpdate = true;
    rig.geo.computeVertexNormals();
    placeEyes(rig, st);
    if (rig.onUpdate) rig.onUpdate(p, rig.geo.getAttribute('normal').array);
  }
  function placeEyes(rig, st) {
    const E = DATA.eye, p = rig.posAttr.array, out = rig.ep.array, ne = E.ref.length / 3;
    const sc = DATA.meta.eyeScale;
    const sx = Math.abs(p[sc.x[0] * 3] - p[sc.x[1] * 3]) / sc.x[2];
    const sy = Math.abs(p[sc.y[0] * 3 + 1] - p[sc.y[1] * 3 + 1]) / sc.y[2];
    const sz = Math.abs(p[sc.z[0] * 3 + 2] - p[sc.z[1] * 3 + 2]) / sc.z[2];
    for (let i = 0; i < ne; i++) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 3; k++) {
        const r = E.ref[i * 3 + k] * 3, w = E.w[i * 3 + k];
        x += p[r] * w;
        y += p[r + 1] * w;
        z += p[r + 2] * w;
      }
      out[i * 3] = x + E.off[i * 3] * sx;
      out[i * 3 + 1] = y + E.off[i * 3 + 1] * sy;
      out[i * 3 + 2] = z + E.off[i * 3 + 2] * sz;
    }
    // gaze: rotate each eyeball about its centre
    const gx = st.gazeX || 0, gy = st.gazeY || 0;
    if (gx || gy) {
      for (const side of [0, 1]) {
        let cx = 0, cy = 0, cz = 0, cnt = 0;
        for (let i = 0; i < ne; i++) if ((out[i * 3] > 0) === (side === 0)) {
          cx += out[i * 3];
          cy += out[i * 3 + 1];
          cz += out[i * 3 + 2];
          cnt++;
        }
        if (!cnt) continue;
        cx /= cnt;
        cy /= cnt;
        cz /= cnt;
        const ca = Math.cos(gx), sa = Math.sin(gx), cb = Math.cos(gy), sb = Math.sin(gy);
        for (let i = 0; i < ne; i++) if ((out[i * 3] > 0) === (side === 0)) {
          let x = out[i * 3] - cx, y = out[i * 3 + 1] - cy, z = out[i * 3 + 2] - cz;
          // yaw then pitch
          const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
          const y2 = y * cb - z1 * sb, z2 = y * sb + z1 * cb;
          out[i * 3] = x1 + cx;
          out[i * 3 + 1] = y2 + cy;
          out[i * 3 + 2] = z2 + cz;
        }
      }
    }
    rig.ep.needsUpdate = true;
    rig.eg.computeVertexNormals();
  }

  // who: character id, or a spec object {id, hat, outfit, glasses, glassesCol, acc} whose fields
  // override the look (stills use this; the films pass hat and outfit)
  const OVR = ['hat', 'outfit', 'glasses', 'glassesCol', 'shades', 'acc'];
  function rigFor(who) {
    const id = typeof who === 'string' ? who : (who && who.id) || 'anon';
    const key = typeof who === 'string' ? id : id + '|' + OVR.map((k) => (who[k] == null ? '' : JSON.stringify(who[k]))).join('|');
    let rig = R.cache.get(key);
    if (!rig) {
      const look = B3.lookFor ? B3.lookFor(id) : { age: 45 };
      if (typeof who !== 'string' && who) for (const k of OVR) if (who[k]) look[k] = who[k];
      rig = buildRig(id, look);
      R.cache.set(key, rig);
      if (R.cache.size > 24) {
        // drop the oldest rig to bound GPU memory
        const k0 = R.cache.keys().next().value;
        const old = R.cache.get(k0);
        R.cache.delete(k0);
        old.group.traverse((m) => {
          if (m.geometry) m.geometry.dispose();
          if (m.material && m.material.dispose) m.material.dispose();
        });
      }
    }
    return rig;
  }
  B3.rigFor = (id) => (B3.ready ? rigFor(id) : null);

  const tmpV = () => new THREE.Vector3();
  // camera-relative light direction -> world
  function camDir(cam, v) {
    const r = tmpV().setFromMatrixColumn(cam.matrixWorld, 0), u = tmpV().setFromMatrixColumn(cam.matrixWorld, 1), f = tmpV().setFromMatrixColumn(cam.matrixWorld, 2);
    return r.multiplyScalar(v[0]).add(u.multiplyScalar(v[1])).add(f.multiplyScalar(v[2])).normalize();
  }
  const col3 = (c, k) => {
    const C = new THREE.Color(c || '#000');
    return C.multiplyScalar(k == null ? 1 : k);
  };

  /* Render a bust. o = { who, face(+1 looks right of frame, -1 left), yaw, pitch, roll, t,
       mouth 0..1, blink 0..1, brow -1..1, gazeX, gazeY, size (px),
       key:{dir:[x,y,z] camera space, color, amt}, fill:{…}, rim1:{…}, rim2:{…}, amb, crisp,
       frame: 'close'|'medium'|'wide' }
     Returns the canvas (square) with a transparent background. */
  B3.render = function (o) {
    if (!B3.ready) return null;
    const rig = rigFor(o.who);
    // width = size; the frame is taller than wide (aspect) so the torso runs off the bottom
    const size = Math.max(256, Math.min(1400, Math.round(o.size || 720)));
    const aspect = o.aspect || 1;
    const hgt = Math.round(size * aspect);
    if (R.size !== size || R.hgt !== hgt) {
      R.renderer.setSize(size, hgt, false);
      R.size = size;
      R.hgt = hgt;
    }
    R.camera.aspect = 1 / aspect;
    // keep the horizontal field fixed (20 deg at aspect 1): widen the vertical field for tall frames
    R.camera.fov = (2 * Math.atan(Math.tan((10 * Math.PI) / 180) * aspect) * 180) / Math.PI;
    R.camera.updateProjectionMatrix();
    updateRig(rig, o);
    const scene = R.scene;
    scene.clear();
    scene.add(rig.group);
    // pose: head/body yaw — face +1 means the subject faces screen-right
    const face = o.face || 1;
    const yaw = (o.yaw != null ? o.yaw : 0.52) * face;
    rig.group.rotation.set(0, 0, 0);
    rig.group.rotation.y = yaw;
    if (rig.neck) {
      rig.neck.rotation.set(o.pitch || 0, o.headYaw || 0, o.roll || 0);
    }
    // framing
    const frame = o.frame || 'close';
    const tgt = frame === 'close' ? new THREE.Vector3(0, 7.05, 0.55) : frame === 'medium' ? new THREE.Vector3(0, 6.55, 0.5) : new THREE.Vector3(0, 6.1, 0.4);
    let dist = frame === 'close' ? 13.6 : frame === 'medium' ? 17.5 : 22;
    // stills may set their own framing
    if (o.tgtY != null) tgt.y = o.tgtY;
    if (o.dist != null) dist = o.dist;
    // frame half-height at the target plane is 2.4 dm at aspect 1; extra height goes below
    tgt.y -= 2.4 * ((o.aspect || 1) - 1);
    const cam = R.camera;
    const camYawOff = o.camYaw || 0;
    cam.position.set(Math.sin(camYawOff) * dist, tgt.y + (o.camY || 0.25), tgt.z + Math.cos(camYawOff) * dist);
    cam.lookAt(tgt);
    cam.updateMatrixWorld();
    // lights (camera-relative)
    const key = o.key || {};
    const kd = camDir(cam, key.dir || [-0.65 * face, 0.45, 0.55]);
    const fill = o.fill || {};
    const fd = camDir(cam, fill.dir || [0.7 * face, -0.1, 0.6]);
    const r1 = o.rim1 || {}, r2 = o.rim2 || {};
    const rd1 = camDir(cam, r1.dir || [0.9 * face, 0.35, -0.55]);
    const rd2 = camDir(cam, r2.dir || [-0.9 * face, 0.2, -0.6]);
    const U = {
      uCam: cam.position,
      uKeyDir: kd,
      uKeyCol: col3(key.color || '#ffe2c0', key.amt == null ? 1.25 : key.amt),
      uFillDir: fd,
      uFillCol: col3(fill.color || '#3a4a60', fill.amt == null ? 0.18 : fill.amt),
      uRimDir1: rd1,
      uRimCol1: col3(r1.color || '#9fc4ff', r1.amt == null ? 0.75 : r1.amt),
      uRimDir2: rd2,
      uRimCol2: col3(r2.color || '#ffb070', r2.amt == null ? 0.35 : r2.amt),
      uAmb: col3(o.amb || '#1a1d24', 1),
      uCrisp: o.crisp == null ? 0.45 : o.crisp,
    };
    // shadow pass
    const lc = R.lightCam;
    lc.position.copy(tgt).addScaledVector(kd, 14);
    lc.lookAt(tgt);
    lc.updateMatrixWorld();
    lc.updateProjectionMatrix();
    const lightMat = new THREE.Matrix4().multiplyMatrices(lc.projectionMatrix, lc.matrixWorldInverse);
    scene.overrideMaterial = R.depthMat;
    R.renderer.setRenderTarget(R.shadowRT);
    R.renderer.clear();
    R.renderer.render(scene, lc);
    scene.overrideMaterial = null;
    R.renderer.setRenderTarget(null);
    const mats = rig.mats.concat(rig.extras.map((m) => m.material).filter(Boolean));
    for (const m of mats) {
      const u = m.uniforms;
      if (!u) continue;
      for (const k in U) if (u[k]) {
        if (u[k].value && u[k].value.copy) u[k].value.copy(U[k]);
        else u[k].value = U[k];
      }
      u.uShadow.value = R.shadowRT.depthTexture;
      u.uLightMat.value.copy(lightMat);
    }
    R.renderer.render(scene, cam);
    return R.canvas;
  };
  B3.canvas = () => (R ? R.canvas : null);
  B3.THREE = () => THREE;
  B3.data = () => DATA;
  B3.applyTarget = applyTarget;
})();
