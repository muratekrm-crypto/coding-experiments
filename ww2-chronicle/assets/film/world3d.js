/* WW2 Chronicle — 3D world for wide shots (three.js).
   A small scene toolkit: sky dome, fog, terrain, trees, ruins, water, fire/smoke/flare/tracer
   particles, billboard soldiers drawn by the 2D figure code, and procedural vehicles.
   Kits build a World once per scene and call world.render(t) every frame; the canvas is then
   composited by the 2D stage and graded by the film post-process. */
(function () {
  'use strict';
  const NF = window.NF;
  const W3 = (NF.W3 = { worlds: [] });
  let THREE = null;
  let R = null;
  const TAU = Math.PI * 2;

  W3.available = () => !!(NF.B3 && NF.B3.ready && NF.B3.THREE && NF.B3.THREE());
  function boot() {
    if (R) return R;
    THREE = NF.B3.THREE();
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 536;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: false, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    R = { canvas, renderer, tex: {} };
    return R;
  }

  // ------------------------------------------------------------------ noise
  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct = 5) {
    let s = 0, a = 0.5;
    for (let i = 0; i < oct; i++) {
      s += a * vnoise(x, y);
      x *= 2.03;
      y *= 2.03;
      a *= 0.5;
    }
    return s;
  }
  W3.fbm = fbm;
  const rng = (seed) => {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
  W3.rng = rng;

  // ------------------------------------------------------------------ textures
  function canvasTex(w, h, draw, opts = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    if (opts.repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    }
    t.needsUpdate = true;
    return t;
  }
  function tex(name) {
    const T = R.tex;
    if (T[name]) return T[name];
    if (name === 'puff')
      T[name] = canvasTex(128, 128, (g, w, h) => {
        // soft, lumpy smoke puff
        const img = g.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const dx = (x - w / 2) / (w / 2), dy = (y - h / 2) / (h / 2);
            const r = Math.sqrt(dx * dx + dy * dy);
            const n = fbm(x / 22 + 3.1, y / 22 + 7.7, 4);
            const a = Math.max(0, 1 - r * (1.05 + 0.5 * (1 - n))) ** 1.6;
            const i = (y * w + x) * 4;
            const v = 200 + n * 55;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
            img.data[i + 3] = Math.min(255, a * 255 * (0.6 + 0.6 * n));
          }
        g.putImageData(img, 0, 0);
      });
    else if (name === 'flame')
      T[name] = canvasTex(64, 128, (g, w, h) => {
        const img = g.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const u = (x - w / 2) / (w / 2), v = y / h; // v 0 top .. 1 bottom
            const width = 0.15 + 0.85 * Math.pow(v, 0.6);
            const r = Math.abs(u) / width;
            const n = fbm(x / 9, y / 14 + 5, 3);
            const a = Math.max(0, 1 - r) * Math.pow(v, 0.5) * (0.6 + 0.6 * n) * Math.min(1, (1 - v) * 6 + 0.2);
            const i = (y * w + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
            img.data[i + 3] = Math.min(255, a * 255);
          }
        g.putImageData(img, 0, 0);
      });
    else if (name === 'glow')
      T[name] = canvasTex(64, 64, (g, w, h) => {
        const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.2, 'rgba(255,255,255,0.55)');
        gr.addColorStop(0.5, 'rgba(255,255,255,0.12)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
      });
    else if (name === 'spark')
      T[name] = canvasTex(16, 16, (g, w, h) => {
        const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.5, 'rgba(255,255,255,0.4)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
      });
    else if (name === 'ground')
      T[name] = canvasTex(
        256,
        256,
        (g, w, h) => {
          const img = g.createImageData(w, h);
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
              // tileable-ish detail noise
              const n = fbm(x / 16, y / 16, 5) * 0.7 + vnoise(x / 3, y / 3) * 0.3;
              const i = (y * w + x) * 4;
              const v = 90 + n * 150;
              img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
              img.data[i + 3] = 255;
            }
          g.putImageData(img, 0, 0);
        },
        { repeat: true, linear: true }
      );
    return T[name];
  }
  W3.tex = (n) => (boot(), tex(n));

  // ------------------------------------------------------------------ sky dome
  const SKY = {
    night: { top: '#03050a', mid: '#0b1220', hor: '#1c2432', cloud: '#141a24', cloudAmt: 0.55, moon: true },
    moon: { top: '#050810', mid: '#101a2c', hor: '#2a3448', cloud: '#1c2432', cloudAmt: 0.5, moon: true },
    fire: { top: '#07050a', mid: '#1c0e0c', hor: '#6a2410', cloud: '#2a1410', cloudAmt: 0.7, glow: '#ff6a20' },
    dawn: { top: '#0c1220', mid: '#3a3040', hor: '#c0603a', cloud: '#4a3036', cloudAmt: 0.55, sun: '#ffb070' },
    dusk: { top: '#0a0c16', mid: '#2e2030', hor: '#a04a2a', cloud: '#3a2228', cloudAmt: 0.6, sun: '#ff9050' },
    overcast: { top: '#20252c', mid: '#3a4048', hor: '#5a6068', cloud: '#2a3038', cloudAmt: 0.85 },
    storm: { top: '#0c0f14', mid: '#1c2228', hor: '#343c44', cloud: '#161a20', cloudAmt: 0.95 },
    day: { top: '#3a4a60', mid: '#6a7a8c', hor: '#9aa4ae', cloud: '#8a9098', cloudAmt: 0.5, sun: '#fff0d0' },
    snow: { top: '#3a4450', mid: '#6a7480', hor: '#9aa2aa', cloud: '#7a828c', cloudAmt: 0.9 },
    desert: { top: '#3a4450', mid: '#8a8070', hor: '#c8a878', cloud: '#a09080', cloudAmt: 0.25, sun: '#fff0c8' },
    tropic: { top: '#1a2a3a', mid: '#4a5a60', hor: '#8a8a78', cloud: '#5a6060', cloudAmt: 0.6, sun: '#fff0c0' },
  };
  W3.SKY = SKY;
  function skyDome(world, preset, o = {}) {
    const S = Object.assign({}, SKY[preset] || SKY.night, o);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(S.top) },
        uMid: { value: new THREE.Color(S.mid) },
        uHor: { value: new THREE.Color(S.hor) },
        uCloud: { value: new THREE.Color(S.cloud) },
        uCloudAmt: { value: S.cloudAmt },
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(...(o.sunDir || [0.3, 0.12, -1])).normalize() },
        uSun: { value: new THREE.Color(S.sun || S.glow || '#000000') },
        uSunAmt: { value: S.sun ? 1 : S.glow ? 0.6 : 0 },
        uDisc: { value: S.sun ? 1 : 0 },
        uMoon: { value: S.moon ? 1 : 0 },
        uMoonDir: { value: new THREE.Vector3(...(o.moonDir || [-0.35, 0.32, -1])).normalize() },
        uGlowDir: { value: new THREE.Vector3(...(o.glowDir || [0, 0.02, -1])).normalize() },
        uSeed: { value: o.seed || 0 },
        uFogCol: { value: new THREE.Color().setStyle(o.horizonFog || '#000000', THREE.LinearSRGBColorSpace) },
        uFogAmt: { value: o.horizonFog ? (o.horizonFogAmt == null ? 1 : o.horizonFogAmt) : 0 },
        uFogH: { value: o.horizonFogH || 0.1 },
      },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
      fragmentShader: `
        varying vec3 vD;
        uniform vec3 uTop, uMid, uHor, uCloud, uSun, uSunDir, uMoonDir, uGlowDir, uFogCol; uniform float uCloudAmt, uTime, uSunAmt, uMoon, uSeed, uDisc, uFogAmt, uFogH;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<6;i++){ s+=a*vn(p); p*=2.02; a*=0.5; } return s; }
        void main(){
          vec3 d = normalize(vD);
          float e = d.y;
          vec3 col = mix(uHor, uMid, smoothstep(-0.02, 0.18, e));
          col = mix(col, uTop, smoothstep(0.18, 0.7, e));
          // clouds on a plane above
          if (e > -0.05) {
            vec2 uv = d.xz / max(0.06, e + 0.08) * 0.9 + vec2(uTime * 0.012, uSeed);
            float c = fbm(uv * 1.3);
            float cov = smoothstep(1.0 - uCloudAmt, 1.0 - uCloudAmt + 0.35, c);
            float shade = fbm(uv * 1.3 + vec2(0.08, 0.05));
            vec3 cc = uCloud * (0.7 + 0.6 * (c - shade) * 3.0);
            // back-lit edges toward the sun / glow
            float toS = pow(max(dot(d, uSunDir), 0.0), 14.0) * uSunAmt;
            cc += uSun * toS * (1.0 - cov * 0.7) * 0.6;
            col = mix(col, cc, cov * smoothstep(-0.05, 0.12, e) * 0.92);
          }
          // sun / glow
          float s = max(dot(d, uSunDir), 0.0);
          col += uSun * (smoothstep(0.99985, 0.99992, s) * 2.0 * uDisc + (pow(s, 60.0) * 0.18 + pow(s, 8.0) * 0.05) * uDisc) * uSunAmt;
          // horizon fire glow
          float g = max(dot(normalize(vec3(d.x, 0.0, d.z)), uGlowDir), 0.0);
          col += uSun * pow(g, 3.0) * smoothstep(0.25, -0.02, e) * (1.0 - uSunAmt) * 0.9;
          // moon
          if (uMoon > 0.5) {
            float m = max(dot(d, uMoonDir), 0.0);
            col += vec3(0.85, 0.9, 1.0) * (smoothstep(0.999962, 0.999972, m) * 1.2 + pow(m, 2000.0) * 0.18 + pow(m, 60.0) * 0.04);
            // stars
            vec2 sp = d.xz / (e + 0.3) * 60.0;
            float st = step(0.997, h2(floor(sp))) * smoothstep(0.05, 0.3, e);
            col += vec3(st) * 0.5 * (1.0 - uCloudAmt);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          // optional: melt the horizon into the scene fog (in display space, like three's fog)
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogCol, uFogAmt * smoothstep(uFogH, -0.01, e));
        }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), mat);
    dome.renderOrder = -10;
    world.scene.add(dome);
    world.on((t) => (mat.uniforms.uTime.value = t));
    world.sky = mat;
    world.skyPreset = S;
    return mat;
  }

  // ------------------------------------------------------------------ terrain
  function terrain(world, o = {}) {
    const size = o.size || 1400, seg = o.seg || 180;
    const amp = o.amp == null ? 6 : o.amp, freq = o.freq || 0.012, seed = o.seed || 1;
    const hfun = o.height || ((x, z) => {
      let h = (fbm(x * freq + seed, z * freq - seed, 5) - 0.5) * 2 * amp;
      if (o.dunes) h += Math.sin(x * 0.02 + z * 0.012 + fbm(x * 0.004, z * 0.004) * 6) * o.dunes;
      if (o.flatten) h *= Math.min(1, Math.max(0, (Math.hypot(x - (o.flatten[0] || 0), z - (o.flatten[1] || 0)) - o.flatten[2]) / 40));
      return h;
    });
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c0 = new THREE.Color(o.color || '#2a2620'), c1 = new THREE.Color(o.color2 || '#14120e');
    const tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const h = hfun(x, z);
      p.setY(i, h);
      const n = fbm(x * 0.03 + 11, z * 0.03 - 7, 3);
      tmp.copy(c0).lerp(c1, Math.min(1, Math.max(0, n * 1.4 - 0.2)));
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const gt = tex('ground').clone();
    gt.needsUpdate = true;
    gt.repeat.set(size / 18, size / 18);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough == null ? 0.95 : o.rough, metalness: 0, map: null, bumpMap: gt, bumpScale: o.bump == null ? 1.2 : o.bump });
    if (o.snow) mat.roughness = 0.75;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    world.scene.add(mesh);
    world.height = hfun;
    return mesh;
  }

  // ------------------------------------------------------------------ trees (instanced)
  /* Trees for the wide shots: spruce and pine (tapering trunks, whorls of drooping branch sprays on
     alpha-tested needle cards around a dense core, snow lying on the branches when it has snowed),
     broadleaf (forked limbs with clumped leaf cards and darker undersides; bare twigs in winter) and
     coconut palms (curved ringed trunks, drooping pinnate fronds; shell-shattered on battle beaches).
     Every species has a few geometry variants and a cheaper level of detail for distant trees; all
     of them are instanced. Foliage cards carry "volume" normals (pointing out of the crown) so a
     crown shades as one mass instead of a pile of flat cards. */
  function mergeColor(parts, colorOf) {
    let n = 0;
    const flatOf = (p) => (p.index ? p.toNonIndexed() : p);
    for (const p of parts) n += flatOf(p).attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    const c = new THREE.Color();
    parts.forEach((p, i) => {
      const q = flatOf(p);
      if (p.index || !q.attributes.normal) q.computeVertexNormals();
      const P = q.attributes.position, N = q.attributes.normal;
      for (let k = 0; k < P.count; k++) {
        pos[o * 3] = P.getX(k);
        pos[o * 3 + 1] = P.getY(k);
        pos[o * 3 + 2] = P.getZ(k);
        nor[o * 3] = N.getX(k);
        nor[o * 3 + 1] = N.getY(k);
        nor[o * 3 + 2] = N.getZ(k);
        c.set(colorOf(i, N.getY(k)));
        col[o * 3] = c.r;
        col[o * 3 + 1] = c.g;
        col[o * 3 + 2] = c.b;
        o++;
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }
  W3.mergeColor = (parts, fn) => mergeColor(parts, fn);

  /* Alpha-tested card textures: painted on a canvas (top of the canvas = v 1), copied into a
     DataTexture whose empty texels take the colour of the nearest painted one, with a mip chain
     whose alpha is rescaled so the cut-out coverage survives at a distance (foliage would otherwise
     thin out and grow dark fringes far from the camera). */
  function cardTex(name, w, h, draw, o = {}) {
    const TX = R.tex;
    if (TX[name]) return TX[name];
    let d;
    if (o.pixels) d = o.pixels;
    else {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      draw(g, w, h);
      const src = g.getImageData(0, 0, w, h).data;
      d = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++) d.set(src.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    }
    let filled = new Uint8Array(w * h);
    let ar = 0, ag = 0, ab = 0, an = 0;
    for (let i = 0; i < w * h; i++)
      if (d[i * 4 + 3] > 24) {
        filled[i] = 1;
        ar += d[i * 4];
        ag += d[i * 4 + 1];
        ab += d[i * 4 + 2];
        an++;
      }
    for (let pass = 0; pass < 10; pass++) {
      const nf = filled.slice();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (filled[i]) continue;
          let r = 0, gg = 0, b = 0, n = 0;
          const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
          for (const j of nb) {
            if (j < 0 || !filled[j]) continue;
            r += d[j * 4];
            gg += d[j * 4 + 1];
            b += d[j * 4 + 2];
            n++;
          }
          if (n) {
            d[i * 4] = r / n;
            d[i * 4 + 1] = gg / n;
            d[i * 4 + 2] = b / n;
            nf[i] = 1;
          }
        }
      filled = nf;
    }
    if (an)
      for (let i = 0; i < w * h; i++)
        if (!filled[i]) {
          d[i * 4] = ar / an;
          d[i * 4 + 1] = ag / an;
          d[i * 4 + 2] = ab / an;
        }
    const cut = (o.cut == null ? 0.42 : o.cut) * 255;
    const covOf = (a, n, s) => {
      let k = 0;
      for (let i = 0; i < n; i++) if (a[i * 4 + 3] * s > cut) k++;
      return k / n;
    };
    const cov0 = covOf(d, w * h, 1);
    const mips = [{ data: d, width: w, height: h }];
    let s0 = d, sw = w, sh = h;
    while (sw > 1 || sh > 1) {
      const dw = Math.max(1, sw >> 1), dh = Math.max(1, sh >> 1);
      const dst = new Uint8Array(dw * dh * 4);
      for (let y = 0; y < dh; y++)
        for (let x = 0; x < dw; x++) {
          let r = 0, gg = 0, b = 0, a = 0, ws = 0;
          for (let yy = 0; yy < 2; yy++)
            for (let xx = 0; xx < 2; xx++) {
              const i = (Math.min(sh - 1, y * 2 + yy) * sw + Math.min(sw - 1, x * 2 + xx)) * 4;
              const wt = s0[i + 3] + 8;
              r += s0[i] * wt;
              gg += s0[i + 1] * wt;
              b += s0[i + 2] * wt;
              ws += wt;
              a += s0[i + 3];
            }
          const q = (y * dw + x) * 4;
          dst[q] = r / ws;
          dst[q + 1] = gg / ws;
          dst[q + 2] = b / ws;
          dst[q + 3] = a / 4;
        }
      if (o.keepCoverage !== false && cov0 > 0) {
        let lo = 0.6, hi = 6;
        for (let it = 0; it < 14; it++) {
          const mid = (lo + hi) / 2;
          if (covOf(dst, dw * dh, mid) < cov0) lo = mid;
          else hi = mid;
        }
        for (let i = 0; i < dw * dh; i++) dst[i * 4 + 3] = Math.min(255, dst[i * 4 + 3] * hi);
      }
      mips.push({ data: dst, width: dw, height: dh });
      s0 = dst;
      sw = dw;
      sh = dh;
    }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
    t.mipmaps = mips;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return (TX[name] = t);
  }
  W3.cardTex = (...a) => (boot(), cardTex(...a));
  function rgb(r, g, b, a = 1) {
    return `rgba(${Math.max(0, Math.min(255, r)) | 0},${Math.max(0, Math.min(255, g)) | 0},${Math.max(0, Math.min(255, b)) | 0},${a})`;
  }
  /* needle strokes along a quadratic twig; top side lighter, underside darker */
  function needleTwig(g, R0, x0, y0, cx, cy, x1, y1, o) {
    const L = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(cx - x0, cy - y0) * 0.2;
    const n = Math.max(3, Math.floor(L / (o.step || 1.3)));
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
      const a = Math.atan2(dy, dx);
      const env = Math.min(1, t * 3 + 0.3) * (1 - Math.pow(t, 3) * 0.55);
      for (const s of o.sides || [-1, 1]) {
        const ll = o.len * env * (0.7 + R0() * 0.55);
        const aa = a + s * (o.spread || 1.05) * (0.8 + R0() * 0.4);
        const up = -Math.sin(aa); // canvas y is down: a needle pointing up is lit
        const k = 0.72 + R0() * 0.5 + up * 0.22 + (o.tipLight || 0) * t;
        g.strokeStyle = rgb(o.col[0] * k, o.col[1] * k, o.col[2] * k);
        g.lineWidth = o.width || 1.15;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(aa) * ll, y + Math.sin(aa) * ll);
        g.stroke();
      }
    }
    g.strokeStyle = rgb(o.col[0] * 0.55, o.col[1] * 0.5, o.col[2] * 0.45);
    g.lineWidth = o.twigW || 1.4;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx, cy, x1, y1);
    g.stroke();
  }
  /* snow lying along a twig: a lumpy ridge of blue-grey blobs with a shaded underside */
  function snowRidge(g, R0, pts, o) {
    for (const [x, y, s] of pts) {
      const rx = (o.rx || 5) * s * (0.7 + R0() * 0.6), ry = (o.ry || 2.8) * s * (0.7 + R0() * 0.5);
      g.fillStyle = rgb(118, 126, 138, 0.95);
      g.beginPath();
      g.ellipse(x, y + ry * 0.35, rx, ry * 0.9, 0, 0, TAU);
      g.fill();
      const v = 176 + R0() * 34;
      g.fillStyle = rgb(v, v + 6, v + 14, 1);
      g.beginPath();
      g.ellipse(x, y - ry * 0.12, rx * 0.92, ry * 0.8, 0, 0, TAU);
      g.fill();
    }
  }
  /* spruce: one branch in profile (base at u 0, tip at u 1), branchlets hanging from the main twig */
  function paintSpruce(g, w, h, snow) {
    const R0 = rng(snow ? 41 : 17);
    const col = [52, 66, 48];
    const y0 = h * 0.3;
    const main = (t) => [3 + t * (w - 8), y0 + t * t * h * 0.2 - Math.sin(t * Math.PI) * h * 0.035];
    const nb = 30;
    for (let i = 0; i < nb; i++) {
      const t = 0.03 + (i / nb) * 0.9 + (R0() - 0.5) * 0.02;
      const [x, y] = main(t);
      const env = Math.sin(Math.PI * Math.min(1, t * 1.08 + 0.05));
      const len = h * (0.14 + 0.46 * env) * (0.65 + R0() * 0.55);
      const ang = Math.PI * 0.5 - 0.25 - R0() * 0.75;
      const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
      needleTwig(g, R0, x, y, x + Math.cos(ang) * len * 0.5 + 3, y + Math.sin(ang) * len * 0.5 - 2, ex, ey, { len: 5.2, col, spread: 1.0, tipLight: 0.25 });
    }
    // short shoots on the upper side of the main twig
    for (let i = 0; i < 18; i++) {
      const t = 0.05 + (i / 18) * 0.85;
      const [x, y] = main(t);
      const len = h * 0.1 * (0.6 + R0() * 0.6) * (1 - t * 0.5);
      const ang = -0.55 - R0() * 0.5;
      needleTwig(g, R0, x, y, x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5, x + Math.cos(ang) * len, y + Math.sin(ang) * len, { len: 4.2, col, tipLight: 0.3 });
    }
    const [mx, my] = main(0.5), [ex, ey] = main(1);
    needleTwig(g, R0, 3, y0, mx, my - 2, ex, ey, { len: 6.5, col: [56, 70, 50], spread: 1.1, step: 1.1, twigW: 2.2 });
    if (snow) {
      const pts = [];
      for (let t = 0.02; t < 0.9; t += 0.012) {
        const [x, y] = main(t);
        pts.push([x, y - 3.2, 1.25 * (0.55 + Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.7)]);
      }
      snowRidge(g, R0, pts, { rx: 5.5, ry: 3.4 });
      for (let i = 0; i < 22; i++) {
        const t = 0.06 + R0() * 0.8;
        const [x, y] = main(t);
        const d = 4 + R0() * h * 0.25;
        const q = [];
        for (let k = 0; k < 4; k++) q.push([x + d * 0.3 + k * 2, y + d * (0.25 + k * 0.12), 0.55]);
        snowRidge(g, R0, q, { rx: 3.6, ry: 2.2 });
      }
    }
  }
  /* dense needles for the core of a spruce (tiles horizontally) */
  function paintNeedleMass(g, w, h, snow) {
    const R0 = rng(snow ? 7 : 5);
    for (let i = 0; i < 520; i++) {
      const x = R0() * w, y = 4 + R0() * (h - 10);
      const len = 8 + R0() * 16;
      const ang = Math.PI * 0.5 + (R0() - 0.5) * 1.6;
      for (const ox of [-w, 0, w]) {
        if (x + ox < -30 || x + ox > w + 30) continue;
        needleTwig(g, R0, x + ox, y, x + ox + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5, x + ox + Math.cos(ang) * len, y + Math.sin(ang) * len, { len: 4.5, col: [44, 56, 42], step: 1.6 });
      }
    }
    if (snow)
      for (let i = 0; i < 60; i++) {
        const x = R0() * w, y = R0() * h;
        snowRidge(g, R0, [[x, y, 0.8], [x + 4, y + 1, 0.7], [x + 8, y + 2, 0.5]], { rx: 4, ry: 2.4 });
      }
  }
  /* pine: a flat plate of needle tufts on the ends of twigs, seen from the side */
  function paintPine(g, w, h, snow) {
    const R0 = rng(snow ? 29 : 23);
    const tufts = [];
    for (let i = 0; i < 20; i++) {
      const u = (R0() - 0.5) * 2;
      tufts.push([w / 2 + u * w * 0.4, h * 0.5 + (R0() - 0.5) * h * 0.22 + Math.abs(u) * h * 0.06]);
    }
    tufts.sort((a, b) => a[1] - b[1]);
    g.lineCap = 'round';
    g.strokeStyle = rgb(36, 30, 24);
    g.lineWidth = 2;
    for (const [x, y] of tufts) {
      g.beginPath();
      g.moveTo(w / 2, h * 0.7);
      g.quadraticCurveTo((w / 2 + x) / 2, h * 0.66, x, y + 4);
      g.stroke();
    }
    for (const [x, y] of tufts.reverse()) {
      const n = 34;
      for (let k = 0; k < n; k++) {
        const a = -Math.PI / 2 + (R0() - 0.5) * 3.0;
        const l = 7 + R0() * 11;
        const up = -Math.sin(a);
        const kk = 0.62 + R0() * 0.35 + up * 0.3;
        g.strokeStyle = rgb(50 * kk, 62 * kk, 46 * kk);
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x, y + 3);
        g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + 3 + Math.sin(a) * l * 0.5 - 2, x + Math.cos(a) * l, y + 3 + Math.sin(a) * l);
        g.stroke();
      }
      if (snow && R0() < 0.6) snowRidge(g, R0, [[x - 3, y - 6, 0.6], [x + 2, y - 7, 0.7]], { rx: 4, ry: 2.2 });
    }
  }
  /* broadleaf: a spray of leaves on a few twigs, ragged at the edge; the lower part in its own shade */
  function paintLeaves(g, w, h, kind) {
    const R0 = rng(kind === 'jungle' ? 61 : kind === 'autumn' ? 53 : 47);
    const cx = w / 2, cy = h * 0.5;
    const base = kind === 'jungle' ? [62, 82, 50] : kind === 'autumn' ? [104, 86, 52] : [72, 84, 50];
    const jungle = kind === 'jungle';
    g.lineCap = 'round';
    // twigs radiating from below the centre
    const tips = [];
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (R0() - 0.5) * 3.4;
      const l = w * (0.26 + R0() * 0.2);
      const x1 = cx + Math.cos(a) * l, y1 = cy + 10 + Math.sin(a) * l * 0.85;
      g.strokeStyle = rgb(38, 32, 26);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, h * 0.8);
      g.quadraticCurveTo((cx + x1) / 2, (h * 0.8 + y1) / 2 + 8, x1, y1);
      g.stroke();
      tips.push([x1, y1, a]);
    }
    const leaves = [];
    const n = jungle ? 380 : 900;
    for (let i = 0; i < n; i++) {
      // leaves gather along the twigs, thinning toward a ragged edge
      const [tx, ty] = tips[i % tips.length];
      const t = Math.pow(R0(), 0.7);
      const lx = cx + (tx - cx) * t + (R0() - 0.5) * w * 0.2;
      const ly = cy + 10 + (ty - cy - 10) * t + (R0() - 0.5) * h * 0.2;
      const r = Math.hypot(lx - cx, (ly - cy) / 0.85);
      if (r > w * 0.47) continue;
      leaves.push([lx, ly]);
    }
    leaves.sort((a, b) => a[1] - b[1]);
    for (const [lx, ly] of leaves) {
      const L = (jungle ? 22 : 9) + R0() * (jungle ? 18 : 6);
      const ang = R0() * TAU;
      const shade = 1.2 - ((ly - (cy - h * 0.42)) / (h * 0.84)) * 0.6;
      const k = shade * (0.75 + R0() * 0.45);
      g.save();
      g.translate(lx, ly);
      g.rotate(ang);
      g.fillStyle = rgb(base[0] * k, base[1] * k, base[2] * k);
      g.beginPath();
      g.moveTo(-L / 2, 0);
      g.quadraticCurveTo(0, -L * (jungle ? 0.3 : 0.32), L / 2, 0);
      g.quadraticCurveTo(0, L * (jungle ? 0.3 : 0.32), -L / 2, 0);
      g.fill();
      if (jungle) {
        g.strokeStyle = rgb(base[0] * k * 0.7, base[1] * k * 0.7, base[2] * k * 0.7);
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(-L / 2, 0);
        g.lineTo(L / 2, 0);
        g.stroke();
      }
      g.restore();
    }
  }
  /* bare twigs of a winter tree: a fan of fine branches */
  function paintTwigs(g, w, h) {
    const R0 = rng(83);
    g.lineCap = 'round';
    const br = (x, y, a, l, wd, d) => {
      const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
      g.strokeStyle = rgb(40 + d * 4, 36 + d * 4, 32 + d * 3);
      g.lineWidth = wd;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo((x + x1) / 2 + (R0() - 0.5) * l * 0.3, (y + y1) / 2, x1, y1);
      g.stroke();
      if (d > 0) {
        const k = d > 3 ? 2 : 3;
        for (let i = 0; i < k; i++) br(x1, y1, a + (R0() - 0.5) * 1.3, l * (0.62 + R0() * 0.2), Math.max(0.6, wd * 0.62), d - 1);
      }
    };
    for (let i = 0; i < 4; i++) br(w / 2 + (R0() - 0.5) * 20, h, -Math.PI / 2 + (R0() - 0.5) * 1.2, h * 0.3, 3.2, 5);
  }
  /* half a coconut frond: rachis along the top edge (v 1), leaflets hanging toward the tip */
  function paintFrond(g, w, h, dead) {
    const R0 = rng(dead ? 97 : 91);
    g.lineCap = 'round';
    const top = 5;
    const n = 70;
    for (let i = 0; i < n; i++) {
      const t = 0.03 + (i / n) * 0.95;
      if (R0() < (dead ? 0.3 : 0.1)) continue;
      const x = t * w;
      const env = Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.05));
      const L = h * (0.25 + 0.72 * env) * (0.8 + R0() * 0.3) * (R0() < (dead ? 0.35 : 0.12) ? 0.45 : 1);
      const ang = Math.PI * 0.5 - (dead ? 0.15 : 0.55) - R0() * 0.2;
      const x1 = x + Math.cos(ang) * L, y1 = top + Math.sin(ang) * L;
      const k = 0.8 + R0() * 0.35;
      const c = dead ? [112 * k, 96 * k, 72 * k] : [88 * k, 96 * k, 62 * k];
      g.strokeStyle = rgb(c[0], c[1], c[2]);
      g.lineWidth = dead ? 3 : 4.2;
      g.beginPath();
      g.moveTo(x, top);
      g.quadraticCurveTo(x + Math.cos(ang) * L * 0.45 + 4, top + Math.sin(ang) * L * 0.45 - 3, x1, y1);
      g.stroke();
      g.strokeStyle = rgb(c[0] * 0.7, c[1] * 0.7, c[2] * 0.7);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, top);
      g.quadraticCurveTo(x + Math.cos(ang) * L * 0.45 + 4, top + Math.sin(ang) * L * 0.45 - 3, x1, y1);
      g.stroke();
    }
    g.strokeStyle = dead ? rgb(84, 70, 52) : rgb(70, 66, 44);
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, top);
    g.lineTo(w, top + 2);
    g.stroke();
  }
  function paintGrass(g, w, h, dry) {
    const straw = dry === 'straw';
    const R0 = rng(straw ? 17 : dry ? 13 : 11);
    g.lineCap = 'round';
    for (let i = 0; i < (straw ? 80 : 64); i++) {
      const x0 = w / 2 + (R0() - 0.5) * w * (straw ? 0.5 : 0.4);
      const a = -Math.PI / 2 + (R0() - 0.5) * (straw ? 1.1 : 1.5);
      const L = h * (0.3 + R0() * 0.65);
      const x1 = x0 + Math.cos(a) * L, y1 = h + Math.sin(a) * L;
      const k = 0.6 + R0() * 0.5;
      // summer steppe: straw-coloured feather grass with a few green blades among it
      const c = straw ? (R0() < 0.3 ? [96 * k, 100 * k, 60 * k] : [142 * k, 124 * k, 80 * k]) : dry ? [80 * k, 72 * k, 50 * k] : [56 * k, 64 * k, 36 * k];
      // blades darken toward the root
      const gr = g.createLinearGradient(0, h, 0, y1);
      gr.addColorStop(0, rgb(c[0] * 0.45, c[1] * 0.45, c[2] * 0.45));
      gr.addColorStop(1, rgb(c[0], c[1], c[2]));
      g.strokeStyle = gr;
      g.lineWidth = 0.8 + R0() * 0.9;
      const xe = x1 + (R0() - 0.5) * 10;
      g.beginPath();
      g.moveTo(x0, h);
      g.quadraticCurveTo(x0 + Math.cos(a) * L * 0.5, h + Math.sin(a) * L * 0.6, xe, y1);
      g.stroke();
      if (straw && R0() < 0.35) {
        // a seed head
        g.fillStyle = rgb(c[0] * 1.1, c[1] * 1.05, c[2] * 0.95);
        g.beginPath();
        g.ellipse(xe, y1 + 3, 1.3, 4.5, a + Math.PI / 2, 0, TAU);
        g.fill();
      }
    }
  }
  function barkTex(kind) {
    const name = 'bark_' + kind;
    if (R.tex[name]) return R.tex[name];
    const w = 128, h = 256;
    R.tex[name] = canvasTex(
      w,
      h,
      (g) => {
        const img = g.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            let v;
            if (kind === 'palm') {
              // growth rings: a dark groove every 8 px, fibres between
              const ring = (y + Math.sin(x * 0.2) * 1.5) % 8;
              v = 0.55 + 0.25 * fbm(x * 0.2, y * 0.05, 3) - (ring < 1.6 ? 0.35 : 0) + (ring > 5.5 ? 0.08 : 0);
            } else {
              // vertical fissured bark (tiles horizontally)
              const u = (x / w) * TAU;
              const f = fbm(Math.cos(u) * 3 + 11, y * 0.035 + Math.sin(u) * 3, 4);
              const fis = Math.abs(Math.sin(x * 0.19 + fbm(x * 0.05, y * 0.02, 3) * 6));
              v = 0.35 + f * 0.45 - (fis < 0.25 ? 0.22 : 0) + (kind === 'birch' ? 0.35 : 0);
            }
            const i = (y * w + x) * 4;
            const c = Math.max(0, Math.min(1, v)) * 255;
            img.data[i] = c * (kind === 'palm' ? 1.0 : 1.0);
            img.data[i + 1] = c * 0.94;
            img.data[i + 2] = c * 0.86;
            img.data[i + 3] = 255;
          }
        g.putImageData(img, 0, 0);
      },
      { repeat: true }
    );
    return R.tex[name];
  }
  function foliageTex(key) {
    switch (key) {
      case 'spruce':
      case 'spruceSnow':
        return cardTex(key, 256, 128, (g, w, h) => paintSpruce(g, w, h, key === 'spruceSnow'));
      case 'mass':
      case 'massSnow':
        return cardTex(key, 128, 128, (g, w, h) => paintNeedleMass(g, w, h, key === 'massSnow'), { repeat: true, cut: 0.4 });
      case 'pine':
      case 'pineSnow':
        return cardTex(key, 128, 128, (g, w, h) => paintPine(g, w, h, key === 'pineSnow'));
      case 'leaves':
      case 'jungle':
      case 'autumn':
        return cardTex(key, 256, 256, (g, w, h) => paintLeaves(g, w, h, key));
      case 'twigs':
        return cardTex(key, 256, 256, (g, w, h) => paintTwigs(g, w, h), { cut: 0.3 });
      case 'frond':
      case 'frondDead':
        return cardTex(key, 512, 128, (g, w, h) => paintFrond(g, w, h, key === 'frondDead'));
      case 'grass':
      case 'grassDry':
      case 'grassStraw':
        return cardTex(key, 128, 128, (g, w, h) => paintGrass(g, w, h, key === 'grassStraw' ? 'straw' : key === 'grassDry'), { cut: 0.35 });
    }
    return null;
  }
  W3.foliageTex = (k) => (boot(), foliageTex(k));

  /* foliage material: volume normals are not flipped on back faces; snow settles on the upward
     faces of the cards; light shining through thin leaves; a slow sway in the wind */
  function foliageMat(map, o = {}) {
    const key = 'fol|' + map.uuid + '|' + (o.snow || 0) + '|' + (o.color || '') + '|' + (o.sway || 0) + '|' + (o.spec == null ? 1 : o.spec);
    const C = R.mats || (R.mats = {});
    if (C[key]) return C[key];
    const m = new THREE.MeshStandardMaterial({ map, alphaTest: o.alphaTest || 0.42, side: THREE.DoubleSide, roughness: 0.88, metalness: 0, vertexColors: true, color: o.color || '#ffffff' });
    m.userData.uniforms = { uSnow: { value: o.snow || 0 }, uTime: { value: 0 }, uSway: { value: o.sway == null ? 0.05 : o.sway }, uTrans: { value: o.trans == null ? 0.25 : o.trans }, uSpec: { value: o.spec == null ? 1 : o.spec } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, m.userData.uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uSway; varying vec3 vWP;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          {
            float hgt = max(0.0, transformed.y);
            vec3 ip = vec3(0.0);
            #ifdef USE_INSTANCING
              ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
            #endif
            float ph = ip.x * 0.137 + ip.z * 0.071;
            float sw = uSway * hgt * hgt * 0.01;
            transformed.x += sw * (sin(uTime * 0.9 + ph) + 0.35 * sin(uTime * 2.3 + ph * 3.0 + transformed.z));
            transformed.z += sw * 0.6 * sin(uTime * 0.7 + ph * 1.7);
          }`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          {
            vec4 wq = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              wq = instanceMatrix * wq;
            #endif
            wq = modelMatrix * wq;
            vWP = wq.xyz;
          }`
        );
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uSnow; uniform float uTrans; uniform float uSpec; varying vec3 vWP;\nfloat fh2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }')
        .replace(
          '#include <alphatest_fragment>',
          `#include <alphatest_fragment>
          if (uSnow > 0.0) {
            // the upper face of a card (seen from above) collects snow in lumps
            vec3 fnW = normalize(cross(dFdx(vWP), dFdy(vWP)));
            float lump = fh2(floor(vWP.xz * 4.0) + floor(vWP.y * 3.0));
            float s = uSnow * smoothstep(0.35, 0.8, fnW.y) * (0.55 + 0.45 * lump);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.54, 0.6), clamp(s * 1.6, 0.0, 0.9));
          }`
        )
        .replace(
          '#include <normal_fragment_begin>',
          `float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
          vec3 normal = normalize( vNormal );
          vec3 nonPerturbedNormal = normal;`
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          // low plants shaded with an upward normal are seen edge-on: without this the grazing
          // Fresnel turns them into white sheets under a flare or a low sun
          reflectedLight.directSpecular *= uSpec;
          reflectedLight.indirectSpecular *= uSpec;
          #if NUM_DIR_LIGHTS > 0
          {
            // thin leaves glow when the sun is behind them
            vec3 Ld = directionalLights[0].direction;
            float back = pow(max(dot(-Ld, normalize(vViewPosition)), 0.0), 4.0);
            reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * back * uTrans * RECIPROCAL_PI;
          }
          #endif`
        );
    };
    m.customProgramCacheKey = () => 'foliage2';
    C[key] = m;
    return m;
  }
  function depthMatFor(map, cut) {
    const C = R.mats || (R.mats = {});
    const key = 'depth|' + map.uuid + '|' + cut;
    if (!C[key]) C[key] = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: cut || 0.42 });
    return C[key];
  }
  function barkMat(kind, snow) {
    const C = R.mats || (R.mats = {});
    const key = 'bark|' + kind + '|' + (snow ? 1 : 0);
    if (C[key]) return C[key];
    const bt = barkTex(kind);
    const m = new THREE.MeshStandardMaterial({ map: bt, bumpMap: bt, bumpScale: 2, roughness: 0.95, metalness: 0, vertexColors: true, color: kind === 'palm' ? '#8a847a' : kind === 'birch' ? '#9a968e' : '#5e5650' });
    C[key] = m;
    return m;
  }

  /* ---- geometry building blocks */
  class GB {
    constructor() {
      this.P = [];
      this.N = [];
      this.U = [];
      this.C = [];
      this.I = [];
    }
    v(p, n, u, v, c) {
      this.P.push(p.x, p.y, p.z);
      this.N.push(n.x, n.y, n.z);
      this.U.push(u, v);
      const cc = typeof c === 'number' ? [c, c, c] : c;
      this.C.push(cc[0], cc[1], cc[2]);
      return this.P.length / 3 - 1;
    }
    q(a, b, c, d) {
      this.I.push(a, b, c, a, c, d);
    }
    geo() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
      g.setIndex(this.I);
      g.computeBoundingSphere();
      return g;
    }
  }
  const _up = () => new THREE.Vector3(0, 1, 0);
  /* a tapering tube through points [Vector3] with radii; v runs along the length */
  function tube(b, pts, radii, seg, o = {}) {
    const n = pts.length;
    let prevN = null;
    let len = 0;
    const rings = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const tg = (i < n - 1 ? pts[i + 1].clone().sub(p) : p.clone().sub(pts[i - 1])).normalize();
      if (i > 0) len += p.distanceTo(pts[i - 1]);
      let N;
      if (!prevN) {
        const ref = Math.abs(tg.y) < 0.95 ? _up() : new THREE.Vector3(1, 0, 0);
        N = new THREE.Vector3().crossVectors(tg, ref).normalize();
      } else N = prevN.clone().sub(tg.clone().multiplyScalar(prevN.dot(tg))).normalize();
      prevN = N;
      const B = new THREE.Vector3().crossVectors(tg, N).normalize();
      const ring = [];
      const c = o.color ? o.color(i / (n - 1), p) : 1;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * TAU;
        const d = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
        const r = radii[i] * (o.wobble ? 1 + (hash(i * 7.1 + j * 3.3 + (o.seed || 0)) - 0.5) * o.wobble : 1);
        ring.push(b.v(p.clone().addScaledVector(d, r), d, (j / seg) * (o.uRep || 1), len * (o.vScale || 0.25), c));
      }
      rings.push(ring);
    }
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < seg; j++) b.q(rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]);
    if (o.cap) {
      // close the top (broken-off trunks)
      const top = rings[n - 1];
      const cidx = b.v(pts[n - 1].clone().add(new THREE.Vector3(0, radii[n - 1] * 0.6, 0)), _up(), 0.5, len * (o.vScale || 0.25), o.capColor || 0.5);
      for (let j = 0; j < seg; j++) b.I.push(top[j], top[j + 1], cidx);
    }
  }
  /* a card that follows a curve: pts [Vector3], sideways vector per point (card half-width
     direction), widths; u runs along the curve (u0..u1), v across (v0..v1, v0 at -side) */
  function cardStrip(b, pts, sides, widths, o) {
    const n = pts.length;
    const top = [], bot = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const u = o.u0 + (o.u1 - o.u0) * t;
      const p = pts[i], s = sides[i];
      const pa = p.clone().addScaledVector(s, widths[i] * (1 - o.vc));
      const pb = p.clone().addScaledVector(s, -widths[i] * o.vc);
      const na = o.normal(pa), nb = o.normal(pb);
      const ca = o.color(t, pa), cb = o.color(t, pb) * (o.lowShade == null ? 0.8 : o.lowShade);
      top.push(b.v(pa, na, u, o.v1, ca));
      bot.push(b.v(pb, nb, u, o.v0, cb));
    }
    for (let i = 0; i < n - 1; i++) b.q(bot[i], bot[i + 1], top[i + 1], top[i]);
  }
  const crownNormal = (cx, cy, cz, sy, up = 0.35) => (p) => {
    const d = new THREE.Vector3(p.x - cx, (p.y - cy) * sy, p.z - cz);
    if (d.lengthSq() < 1e-4) d.set(0, 1, 0);
    d.normalize();
    d.y += up;
    return d.normalize();
  };

  /* an upright card: u runs along sv (left to right), v along up (bottom to top) */
  function upCard(b, c, sv, up, hw, hh, o) {
    const pts = [c.clone().addScaledVector(sv, -hw), c.clone().addScaledVector(sv, hw)];
    cardStrip(b, pts, [up, up], [2 * hh, 2 * hh], { u0: 0, u1: 1, v0: 0, v1: 1, vc: 0.5, normal: o.normal, color: o.color, lowShade: o.lowShade == null ? 1 : o.lowShade });
  }

  /* ---- spruce */
  function spruceGeo(seed, lod, snow) {
    const R0 = rng(seed * 7919 + 13);
    const H = 16 + R0() * 5;
    const wood = new GB(), fol = new GB(), core = new GB();
    const crownBase = H * (0.05 + R0() * 0.14);
    const maxL = H * (0.19 + R0() * 0.04);
    const lean = new THREE.Vector3((R0() - 0.5) * 0.04, 0, (R0() - 0.5) * 0.04);
    const axis = (y) => new THREE.Vector3(lean.x * y, y, lean.z * y);
    // trunk
    const tp = [], tr = [];
    const nT = lod ? 3 : 6;
    for (let i = 0; i <= nT; i++) {
      const y = -0.4 + ((H * 0.96 + 0.4) * i) / nT;
      tp.push(axis(y));
      tr.push(0.34 * Math.pow(1 - i / nT, 1.1) + 0.03 + (i === 0 ? 0.12 : 0));
    }
    tube(wood, tp, tr, lod ? 5 : 7, { vScale: 0.12, color: (t) => 0.55 + 0.45 * t });
    // dead twigs on the bare lower trunk
    if (!lod)
      for (let i = 0; i < 10; i++) {
        const y = 1.5 + R0() * Math.max(0.5, crownBase - 1.5);
        if (y > crownBase) continue;
        const a = R0() * TAU, l = 0.4 + R0() * 0.9;
        const p0 = axis(y), d = new THREE.Vector3(Math.cos(a), -0.15 - R0() * 0.3, Math.sin(a)).normalize();
        tube(wood, [p0, p0.clone().addScaledVector(d, l)], [0.035, 0.01], 3, { color: () => 0.5 });
      }
    const norm = (p) => {
      const c = axis(p.y);
      const d = new THREE.Vector3(p.x - c.x, 0, p.z - c.z);
      if (d.lengthSq() < 1e-4) d.set(1, 0, 0);
      d.normalize();
      return new THREE.Vector3(d.x, 0.42, d.z).normalize();
    };
    // whorls of branches
    const nW = lod ? 12 : 17;
    const lenAt = (hf) => maxL * Math.pow(Math.max(0, 1 - hf), 0.9) + 0.25;
    for (let w = 0; w < nW; w++) {
      const f = w / nW;
      const y = crownBase + (H * 0.95 - crownBase) * Math.pow(f, 0.92) + (R0() - 0.5) * 0.25;
      const hf = (y - crownBase) / (H - crownBase);
      const nb = lod ? 4 : 5 + Math.floor(R0() * 3);
      const az0 = R0() * TAU;
      for (let k = 0; k < nb; k++) {
        if (!lod && R0() < 0.08) continue;
        const az = az0 + (k / nb) * TAU + (R0() - 0.5) * 0.9;
        const L = lenAt(hf) * (0.75 + R0() * 0.5) * (lod ? 1.12 : 1);
        const D = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
        const base = axis(y);
        const rise = 0.08 + 0.25 * hf + (R0() - 0.5) * 0.1;
        const droop = (0.22 + 0.4 * (1 - hf)) * (0.7 + R0() * 0.6);
        const S = lod ? 2 : 3;
        const pts = [];
        for (let i = 0; i <= S; i++) {
          const t = i / S;
          pts.push(base.clone().addScaledVector(D, L * t).add(new THREE.Vector3(0, L * (rise * t - droop * t * t), 0)));
        }
        const cards = lod || hf > 0.62 ? [0] : [0, 1];
        for (const cIdx of cards) {
          // card 0: near-vertical profile card; card 1: near-horizontal spray
          const roll = cIdx === 0 ? (R0() - 0.5) * 0.5 : Math.PI / 2 + (R0() - 0.5) * 0.7;
          const sides = pts.map((p, i) => {
            const tg = i < S ? pts[i + 1].clone().sub(p) : p.clone().sub(pts[i - 1]);
            tg.normalize();
            let sv = _up().sub(tg.clone().multiplyScalar(tg.y)).normalize();
            sv.applyAxisAngle(tg, roll);
            return sv;
          });
          const wd = L * (cIdx === 0 ? 0.5 : 0.42);
          cardStrip(fol, pts, sides, pts.map(() => wd), {
            u0: 0,
            u1: 1,
            v0: 0,
            v1: 1,
            vc: 0.7,
            normal: norm,
            color: (t) => (0.34 + 0.66 * Math.pow(t, 0.8)) * (0.72 + 0.28 * hf),
            lowShade: 0.72,
          });
        }
      }
    }
    // leader at the top
    {
      const top = axis(H * 0.93), tip = axis(H * 1.03);
      const sv = new THREE.Vector3(1, 0, 0);
      for (const a of [0, Math.PI / 2]) {
        const s = sv.clone().applyAxisAngle(_up(), a);
        const pts = [top, tip];
        cardStrip(fol, pts, pts.map(() => s), [0.5, 0.2], { u0: 0.55, u1: 1, v0: 0.2, v1: 0.8, vc: 0.5, normal: norm, color: () => 0.9 });
      }
    }
    // the dense core: a ragged cone of needle mass inside the branches
    {
      const seg = lod ? 5 : 8, rows = lod ? 3 : 6;
      const ring = [];
      for (let r = 0; r <= rows; r++) {
        const hf = r / rows;
        const y = crownBase + 0.3 + (H * 0.9 - crownBase - 0.3) * hf;
        const rad = lenAt(hf) * 0.5 + 0.2;
        const row = [];
        for (let j = 0; j <= seg; j++) {
          const a = (j / seg) * TAU;
          const c = axis(y);
          const p = new THREE.Vector3(c.x + Math.cos(a) * rad, y, c.z + Math.sin(a) * rad);
          row.push(core.v(p, new THREE.Vector3(Math.cos(a), 0.45, Math.sin(a)).normalize(), (j / seg) * 3, y * 0.28, (0.3 + 0.35 * hf) * 0.9));
        }
        ring.push(row);
      }
      for (let r = 0; r < rows; r++) for (let j = 0; j < seg; j++) core.q(ring[r][j], ring[r][j + 1], ring[r + 1][j + 1], ring[r + 1][j]);
    }
    return { parts: [{ geo: wood.geo(), mat: 'bark:spruce' }, { geo: core.geo(), mat: snow ? 'fol:massSnow' : 'fol:mass' }, { geo: fol.geo(), mat: snow ? 'fol:spruceSnow' : 'fol:spruce' }], H };
  }

  /* ---- scots pine: tall bare trunk, an irregular crown of needle tufts on spreading limbs */
  function pineGeo(seed, lod, snow) {
    const R0 = rng(seed * 6007 + 5);
    const H = 20 + R0() * 6;
    const wood = new GB(), fol = new GB();
    const bend = new THREE.Vector3((R0() - 0.5) * 1.6, 0, (R0() - 0.5) * 1.6);
    const axis = (y) => new THREE.Vector3(bend.x * Math.pow(y / H, 2), y, bend.z * Math.pow(y / H, 2));
    const tp = [], tr = [];
    for (let i = 0; i <= 5; i++) {
      const y = -0.4 + ((H * 0.97 + 0.4) * i) / 5;
      tp.push(axis(y));
      tr.push(0.32 * (1 - (i / 5) * 0.8) + (i === 0 ? 0.08 : 0));
    }
    tube(wood, tp, tr, lod ? 5 : 7, { vScale: 0.12, color: (t) => 0.6 + 0.4 * t });
    const crown0 = H * (0.46 + R0() * 0.14);
    const cy = crown0 + (H - crown0) * 0.55;
    const cA = axis(cy);
    const norm = crownNormal(cA.x, cy, cA.z, 1.2, 0.05);
    const shade = (q) => 0.3 + 0.55 * Math.max(0, Math.min(1, (q.y - crown0) / (H - crown0)));
    const tuft = (p, sz, n) => {
      const a0 = R0() * Math.PI;
      for (let k = 0; k < n; k++) {
        const a = a0 + (k * Math.PI) / n;
        const sv = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        const up = new THREE.Vector3((R0() - 0.5) * 0.4, 1, (R0() - 0.5) * 0.4).normalize();
        upCard(fol, p, sv, up, sz * 0.72, sz * 0.4, { normal: norm, color: (t, q) => shade(q), lowShade: 0.6 });
      }
      if (!lod) {
        // a flat card on top so the tuft is not hollow from below
        const sv = new THREE.Vector3(Math.cos(a0), 0, Math.sin(a0));
        const fw = new THREE.Vector3(-sv.z, 0, sv.x);
        upCard(fol, p.clone().add(new THREE.Vector3(0, sz * 0.1, 0)), sv, fw, sz * 0.5, sz * 0.5, { normal: norm, color: (t, q) => shade(q) * 0.8 });
      }
    };
    const nL = lod ? 8 : 15;
    for (let i = 0; i < nL; i++) {
      const hf = i / nL;
      const y = crown0 + (H * 0.93 - crown0) * hf + (R0() - 0.5) * 0.5;
      const a = i * 2.4 + R0() * 0.8;
      const L = (3.2 + R0() * 2.6) * (0.55 + 0.45 * Math.sin(Math.PI * (0.25 + hf * 0.75)));
      const p0 = axis(y);
      const d = new THREE.Vector3(Math.cos(a), 0.2 + R0() * 0.45, Math.sin(a)).normalize();
      const p1 = p0.clone().addScaledVector(d, L);
      const pm = p0.clone().addScaledVector(d, L * 0.55).add(new THREE.Vector3(0, 0.25, 0));
      tube(wood, [p0, pm, p1], [0.11, 0.07, 0.035], 4, { color: () => 0.7 });
      tuft(p1.clone().add(new THREE.Vector3(0, 0.35, 0)), 3.0 + R0() * 1.2, lod ? 2 : 3);
      if (!lod || R0() < 0.4) tuft(pm.clone().add(new THREE.Vector3(0, 0.45, 0)), 2.0 + R0() * 0.8, 2);
    }
    tuft(axis(H * 0.98), 2.8, lod ? 2 : 3);
    return { parts: [{ geo: wood.geo(), mat: 'bark:pine' }, { geo: fol.geo(), mat: snow ? 'fol:pineSnow' : 'fol:pine', vertical: true }], H };
  }

  /* ---- broadleaf: a leader with spiralling limbs, clumps of leaves along them (twigs in winter) */
  function broadGeo(seed, lod, o = {}) {
    const R0 = rng(seed * 4099 + 3);
    const bare = !!o.bare, jungle = !!o.jungle;
    const H = (jungle ? 20 : 14) + R0() * 5;
    const wood = new GB(), fol = new GB();
    const crownBase = H * (jungle ? 0.45 : 0.24 + R0() * 0.12);
    const Rmax = H * (jungle ? 0.36 : 0.38) * (0.85 + R0() * 0.3);
    const cyc = (crownBase + H) / 2;
    const radAt = (y) => Rmax * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (y - crownBase + 1.5) / (H - crownBase + 1.5))))), 0.65);
    const lean = new THREE.Vector3((R0() - 0.5) * 0.8, 0, (R0() - 0.5) * 0.8);
    const lp = [], lr = [];
    for (let i = 0; i <= 5; i++) {
      const f = i / 5;
      const y = -0.4 + (H * 0.88 + 0.4) * f;
      lp.push(new THREE.Vector3(lean.x * f * f + (i ? (R0() - 0.5) * 0.5 : 0), y, lean.z * f * f + (i ? (R0() - 0.5) * 0.5 : 0)));
      lr.push(0.44 * (1 - f * 0.85) + (i === 0 ? 0.1 : 0));
    }
    tube(wood, lp, lr, lod ? 5 : 8, { vScale: 0.15, color: (t) => 0.5 + 0.45 * t });
    const axisAt = (y) => {
      const f = Math.max(0, Math.min(1, (y + 0.4) / (H * 0.88 + 0.4))) * 5;
      const i = Math.min(4, Math.floor(f));
      return lp[i].clone().lerp(lp[i + 1], f - i);
    };
    const clumps = [], twigEnds = [];
    const nB = lod ? 9 : bare ? 12 : 13;
    for (let i = 0; i < nB; i++) {
      const hf = (i + 0.5) / nB;
      const y = crownBase + (H * 0.86 - crownBase) * hf;
      const a = i * 2.39996 + R0() * 0.6;
      const L = Math.max(1.2, radAt(y) * (0.8 + R0() * 0.35));
      const p0 = axisAt(y);
      const d = new THREE.Vector3(Math.cos(a), (jungle ? 0.25 : 0.45) + R0() * 0.4 + hf * 0.3, Math.sin(a)).normalize();
      const p1 = p0.clone().addScaledVector(d, L);
      const pm = p0.clone().addScaledVector(d, L * 0.5).add(new THREE.Vector3(0, L * 0.08, 0));
      tube(wood, [p0, pm, p1], [lr[1] * 0.45 * (1 - hf * 0.5), 0.09, 0.04], lod ? 4 : 5, { vScale: 0.2, color: () => 0.62 });
      clumps.push(p1, pm.clone().add(new THREE.Vector3(0, 0.6, 0)));
      twigEnds.push(p1);
      if (!lod) {
        for (let k = 0; k < (bare ? 3 : 2); k++) {
          const t0 = 0.35 + R0() * 0.5;
          const q0 = p0.clone().lerp(p1, t0);
          const d2 = d.clone().add(new THREE.Vector3((R0() - 0.5) * 1.4, 0.3 + R0() * 0.4, (R0() - 0.5) * 1.4)).normalize();
          const q1 = q0.clone().addScaledVector(d2, L * (0.35 + R0() * 0.25));
          tube(wood, [q0, q1], [0.05, 0.02], 3, { color: () => 0.7 });
          clumps.push(q1);
          twigEnds.push(q1);
        }
      }
    }
    // crown top and fillers inside the volume, so the crown reads as a mass and not a net
    for (let k = 0; k < (lod ? 2 : 4); k++) clumps.push(axisAt(H * 0.9).add(new THREE.Vector3((R0() - 0.5) * 2.5, 0.8 + R0() * 1.2, (R0() - 0.5) * 2.5)));
    if (!bare)
      for (let k = 0; k < (lod ? 3 : 7); k++) {
        const y = crownBase + 1 + R0() * (H - crownBase - 2);
        const a = R0() * TAU, r = radAt(y) * (0.35 + R0() * 0.4);
        const c = axisAt(y);
        clumps.push(new THREE.Vector3(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r));
      }
    const cc = axisAt(cyc);
    const norm = crownNormal(cc.x, cyc, cc.z, 1.3, 0.2);
    if (bare) {
      for (const e of twigEnds) {
        const n = lod ? 1 : 2;
        const out = new THREE.Vector3(e.x - cc.x, 0, e.z - cc.z).normalize();
        for (let k = 0; k < n; k++) {
          const a = Math.atan2(out.z, out.x) + Math.PI / 2 + (k * Math.PI) / n + (R0() - 0.5) * 0.6;
          const sv = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
          const up = out.clone().multiplyScalar(0.5).add(_up()).normalize();
          const sz = (2.6 + R0() * 1.4) * (lod ? 1.3 : 1);
          upCard(fol, e.clone().addScaledVector(up, sz * 0.35), sv, up, sz * 0.5, sz * 0.5, { normal: norm, color: () => 0.8 });
        }
      }
    } else {
      const csz = jungle ? 4.4 : 3.0;
      for (const e0 of clumps) {
        const per = lod ? 2 : 4;
        const e = e0.clone();
        const outV = new THREE.Vector3(e.x - cc.x, (e.y - cyc) * 0.5, e.z - cc.z);
        const outer = Math.min(1, outV.length() / (Rmax * 0.9));
        const hf = Math.max(0, Math.min(1, (e.y - crownBase) / (H - crownBase)));
        const a0 = R0() * Math.PI;
        for (let k = 0; k < per; k++) {
          const a = a0 + (k * Math.PI) / per;
          const sv = new THREE.Vector3(Math.cos(a), (R0() - 0.5) * 0.5, Math.sin(a)).normalize();
          const up = _up().add(new THREE.Vector3((R0() - 0.5) * 0.7, 0, (R0() - 0.5) * 0.7)).normalize();
          const sz = csz * (0.65 + R0() * 0.7) * (lod ? 1.45 : 1);
          const ep = e.clone().add(new THREE.Vector3((R0() - 0.5) * sz * 0.6, (R0() - 0.5) * sz * 0.4, (R0() - 0.5) * sz * 0.6));
          upCard(fol, ep, sv, up, sz * 0.5, sz * 0.5, { normal: norm, color: (t, q) => (0.35 + 0.65 * (0.45 * hf + 0.55 * outer)) * (0.75 + 0.25 * Math.min(1, Math.max(0, (q.y - ep.y) / sz + 0.5))) });
        }
      }
    }
    const leafTex = bare ? 'twigs' : jungle ? 'jungle' : o.autumn ? 'autumn' : 'leaves';
    return { parts: [{ geo: wood.geo(), mat: 'bark:broad' }, { geo: fol.geo(), mat: 'fol:' + leafTex, vertical: true }], H };
  }

  /* ---- coconut palm: curved ringed trunk, a crown of arching fronds; or a shattered stump */
  function palmGeo(seed, lod, o = {}) {
    const R0 = rng(seed * 3571 + 7);
    const shot = !!o.shot;
    const H = shot ? 5 + R0() * 6 : 13 + R0() * 7;
    const wood = new GB(), fol = new GB(), dead = new GB();
    const leanA = R0() * TAU, lean = 0.08 + R0() * 0.28;
    const curve = (t) => {
      // leans out, then curves back toward the vertical near the crown
      const off = H * lean * (t * 1.1 - t * t * 0.55);
      return new THREE.Vector3(Math.cos(leanA) * off, t * H, Math.sin(leanA) * off);
    };
    const tp = [], tr = [];
    const nS = lod ? 5 : 10;
    for (let i = 0; i <= nS; i++) {
      const t = i / nS;
      tp.push(curve(t).add(new THREE.Vector3(0, i === 0 ? -0.5 : 0, 0)));
      tr.push(0.24 + 0.2 * Math.exp(-t * 9) - t * 0.04);
    }
    tube(wood, tp, tr, lod ? 5 : 7, { vScale: 0.5, uRep: 1, color: (t) => 0.62 + 0.38 * t, cap: shot, capColor: 0.8, wobble: shot ? 0 : 0.05, seed });
    const crown = curve(1);
    if (shot) {
      // splintered top: a few slivers and one or two dead fronds hanging from it
      for (let k = 0; k < 5; k++) {
        const a = R0() * TAU;
        const p0 = crown.clone().add(new THREE.Vector3(Math.cos(a) * 0.12, -0.2, Math.sin(a) * 0.12));
        tube(wood, [p0, p0.clone().add(new THREE.Vector3(Math.cos(a) * 0.15, 0.6 + R0() * 1.4, Math.sin(a) * 0.15))], [0.07, 0.01], 3, { color: () => 0.8 });
      }
    }
    const nF = shot ? (R0() < 0.5 ? 2 : 0) : lod ? 9 : 17;
    const norm = crownNormal(crown.x, crown.y - 0.5, crown.z, 1.0, 0.4);
    for (let k = 0; k < nF; k++) {
      const deadF = shot || (k >= nF - 3 && !lod && R0() < 0.8);
      const az = (k / nF) * TAU * 2.618 + R0() * 0.5;
      const D = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
      const L = (deadF ? 4.2 : 5.6) + R0() * 1.6;
      const elev = deadF ? -1.15 - R0() * 0.3 : 0.25 + R0() * 0.85 - (k / nF) * 0.45;
      const S = lod ? 4 : 7;
      const pts = [];
      for (let i = 0; i <= S; i++) {
        const t = i / S;
        const h = L * (Math.sin(elev) * t) - L * 0.8 * t * t * (deadF ? 0.2 : 1);
        pts.push(crown.clone().addScaledVector(D, L * Math.cos(elev) * t + 0.15).add(new THREE.Vector3(0, h - 0.1, 0)));
      }
      // two halves of leaflets hanging to each side of the rachis (inverted V)
      for (const s of [-1, 1]) {
        const sides = pts.map((p, i) => {
          const tg = (i < S ? pts[i + 1].clone().sub(p) : p.clone().sub(pts[i - 1])).normalize();
          const side = new THREE.Vector3().crossVectors(tg, _up()).normalize().multiplyScalar(s);
          return side.add(new THREE.Vector3(0, deadF ? -0.3 : -1.0, 0)).normalize();
        });
        const widths = pts.map((p, i) => (deadF ? 0.7 : 1.35) * Math.sin(Math.PI * Math.min(1, (i / S) * 1.05 + 0.08)) + 0.05);
        cardStrip(deadF ? dead : fol, pts, sides, widths, { u0: 0, u1: 1, v0: 0.97, v1: 0, vc: 0, normal: norm, color: (t) => 0.5 + 0.5 * t, lowShade: 1.15 });
      }
    }
    if (!shot && !lod) {
      // coconuts under the crown
      for (let k = 0; k < 6; k++) {
        const a = R0() * TAU;
        const p = crown.clone().add(new THREE.Vector3(Math.cos(a) * 0.3, -0.35 - R0() * 0.2, Math.sin(a) * 0.3));
        tube(wood, [p.clone().add(new THREE.Vector3(0, -0.12, 0)), p, p.clone().add(new THREE.Vector3(0, 0.12, 0))], [0.02, 0.14, 0.02], 5, { color: () => 0.45 });
      }
    }
    const parts = [{ geo: wood.geo(), mat: 'bark:palm' }];
    if (fol.P.length) parts.push({ geo: fol.geo(), mat: 'fol:frond' });
    if (dead.P.length) parts.push({ geo: dead.geo(), mat: 'fol:frondDead' });
    return { parts, H };
  }

  /* shell-shattered conifer: a broken trunk with a few ragged branches left */
  function snagGeo(seed, lod, snow) {
    const R0 = rng(seed * 2311 + 1);
    const H = 5 + R0() * 8;
    const wood = new GB(), fol = new GB();
    const tp = [], tr = [];
    for (let i = 0; i <= 3; i++) {
      tp.push(new THREE.Vector3((R0() - 0.5) * 0.1 * i, -0.4 + ((H + 0.4) * i) / 3, (R0() - 0.5) * 0.1 * i));
      tr.push(0.32 - i * 0.05);
    }
    tube(wood, tp, tr, 6, { vScale: 0.12, cap: true, capColor: 0.9, color: (t) => 0.55 + 0.45 * t });
    const top = tp[3];
    for (let k = 0; k < 5; k++) {
      const a = R0() * TAU;
      const p0 = top.clone().add(new THREE.Vector3(Math.cos(a) * 0.15, -0.3, Math.sin(a) * 0.15));
      tube(wood, [p0, p0.clone().add(new THREE.Vector3(Math.cos(a) * 0.2, 0.5 + R0() * 1.3, Math.sin(a) * 0.2))], [0.08, 0.01], 3, { color: () => 0.85 });
    }
    const norm = (p) => new THREE.Vector3(p.x, 0.5, p.z).normalize();
    for (let k = 0; k < (lod ? 2 : 5); k++) {
      const y = H * (0.35 + R0() * 0.5), az = R0() * TAU, L = 1 + R0() * 1.8;
      const D = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
      const pts = [new THREE.Vector3(0, y, 0), new THREE.Vector3(0, y, 0).addScaledVector(D, L * 0.5).add(new THREE.Vector3(0, -0.2 * L, 0)), new THREE.Vector3(0, y, 0).addScaledVector(D, L).add(new THREE.Vector3(0, -0.5 * L, 0))];
      const sides = pts.map(() => _up());
      cardStrip(fol, pts, sides, pts.map(() => L * 0.45), { u0: 0, u1: 1, v0: 0, v1: 1, vc: 0.7, normal: norm, color: (t) => 0.4 + 0.5 * t });
    }
    return { parts: [{ geo: wood.geo(), mat: 'bark:spruce' }, { geo: fol.geo(), mat: snow ? 'fol:spruceSnow' : 'fol:spruce' }], H };
  }

  function treeGeo(species, variant, lod, o) {
    const C = R.treeGeo || (R.treeGeo = {});
    const key = [species, variant, lod, o.snow ? 1 : 0, o.bare ? 1 : 0, o.jungle ? 1 : 0, o.autumn ? 1 : 0].join('|');
    if (C[key]) return C[key];
    const seed = variant * 31 + 7 + species.length * 101;
    let g;
    if (species === 'spruce') g = spruceGeo(seed, lod, o.snow);
    else if (species === 'pine') g = pineGeo(seed, lod, o.snow);
    else if (species === 'snag') g = snagGeo(seed, lod, o.snow);
    else if (species === 'palm') g = palmGeo(seed, lod, {});
    else if (species === 'palmShot') g = palmGeo(seed, lod, { shot: true });
    else g = broadGeo(seed, lod, { bare: o.bare, jungle: o.jungle, autumn: o.autumn });
    return (C[key] = g);
  }
  function partMat(spec, o) {
    const [kind, name] = spec.split(':');
    if (kind === 'bark') return barkMat(name, o.snow);
    const tx = foliageTex(name);
    const cut = name === 'twigs' ? 0.3 : 0.42;
    const snowAmt = o.snow ? (/Snow/.test(name) ? 0.35 : name === 'twigs' ? 0.15 : 0.5) : 0;
    return foliageMat(tx, { snow: snowAmt, alphaTest: cut, sway: name === 'frond' || name === 'frondDead' ? 0.12 : name === 'mass' || name === 'massSnow' ? 0.02 : 0.05, trans: /leaves|jungle|autumn|frond/.test(name) ? 0.35 : 0.12 });
  }

  /* Distant trees are drawn as two crossed cards carrying a picture of the tree: the cheap level of
     detail is rendered once, unlit, into a texture (then given the same coverage-keeping mips as
     the foliage cards). */
  function impostor(species, variant, gopt) {
    const key = ['imp', species, variant, gopt.snow ? 1 : 0, gopt.bare ? 1 : 0, gopt.jungle ? 1 : 0, gopt.autumn ? 1 : 0].join('|');
    const C = R.imp || (R.imp = {});
    if (C[key]) return C[key];
    const tg = treeGeo(species, variant, 1, gopt);
    const box = new THREE.Box3();
    for (const part of tg.parts) {
      part.geo.computeBoundingBox();
      box.union(part.geo.boundingBox);
    }
    const half = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) * 1.02;
    const y0 = box.min.y, y1 = box.max.y + 0.2;
    const TW = 128, TH = Math.min(512, Math.max(128, Math.round((TW * (y1 - y0)) / (2 * half) / 64) * 64));
    const sc = new THREE.Scene();
    for (const part of tg.parts) {
      const src = partMat(part.mat, gopt);
      const m = new THREE.MeshBasicMaterial({ map: src.map, color: src.color, vertexColors: true, alphaTest: src.alphaTest || 0, side: THREE.DoubleSide });
      sc.add(new THREE.Mesh(part.geo, m));
    }
    const cam = new THREE.OrthographicCamera(-half, half, y1, y0, 0.1, 200);
    cam.position.set(0, 0, 100);
    cam.lookAt(0, 0, 0);
    // orthographic lookAt keeps y up; the frustum's top/bottom are in view space, which equals world y here
    const rt = new THREE.WebGLRenderTarget(TW, TH, { depthBuffer: true });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const r = R.renderer;
    const prevT = r.getRenderTarget();
    const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    const tm = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(rt);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, true);
    r.render(sc, cam);
    const px = new Uint8Array(TW * TH * 4);
    r.readRenderTargetPixels(rt, 0, 0, TW, TH, px);
    r.setRenderTarget(prevT);
    r.setClearColor(cc, ca);
    r.toneMapping = tm;
    rt.dispose();
    sc.traverse((m) => m.material && m.material.dispose());
    // readRenderTargetPixels rows start at the bottom: already v-up; paint into a canvas-free card texture
    const tex = cardTexFromPixels(key, px, TW, TH, 0.42);
    // one card, turned toward the camera when placed; normals model the visible half of the crown
    const b = new GB();
    const nrm = (sx, up) => new THREE.Vector3(sx * 0.7, up, 0.75).normalize();
    const nx = 4;
    const rows = [];
    for (let r = 0; r <= 1; r++) {
      const row = [];
      for (let c = 0; c <= nx; c++) {
        const f = c / nx;
        row.push(b.v(new THREE.Vector3(-half + 2 * half * f, r ? y1 : y0, 0), nrm(f * 2 - 1, r ? 0.45 : 0.2), f, r, r ? 1 : 0.85));
      }
      rows.push(row);
    }
    for (let c = 0; c < nx; c++) b.q(rows[0][c], rows[0][c + 1], rows[1][c + 1], rows[1][c]);
    return (C[key] = { geo: b.geo(), tex, half, h: y1 - y0 });
  }
  function cardTexFromPixels(name, d, w, h, cutA) {
    return cardTex(name, w, h, null, { cut: cutA, pixels: d });
  }

  /* A function (x, y, z, r) → visible, true when a sphere is inside the view at any sampled moment of
     the camera path; kits pass it to trees() so trees that never appear are not drawn at all. */
  W3.viewCull = function (world, dur, o = {}) {
    const cam = world.camera.clone();
    cam.aspect = NF.W / NF.H;
    const frs = [];
    const n = o.samples || 6;
    for (let i = 0; i <= n; i++) {
      const t = ((dur || 10) * i) / n;
      if (world.camFn) world.camFn(t, cam);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      frs.push(new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)));
    }
    const sph = new THREE.Sphere();
    const pad = o.margin || 1.25;
    return (x, y, z, r) => {
      sph.center.set(x, y, z);
      sph.radius = r * pad + 1;
      for (const f of frs) if (f.intersectsSphere(sph)) return true;
      return false;
    };
  };

  /* a function (x, z, r) → true when a tree of radius r would stand in the camera's way */
  W3.camClear = function (world, dur, rad = 7) {
    const cam = world.camera.clone();
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      if (world.camFn) world.camFn(((dur || 10) * i) / 8, cam);
      pts.push([cam.position.x, cam.position.z]);
    }
    return (x, z, r) => {
      for (const [px, pz] of pts) if (Math.hypot(x - px, z - pz) < rad + (r || 0)) return true;
      return false;
    };
  };
  function trees(world, o = {}) {
    const kind = o.kind || 'conifer';
    const n = o.count || 400;
    const R0 = rng(o.seed || 3);
    const cam = o.cam || [0, 0, 0];
    const lodNear = o.lodNear == null ? 45 : o.lodNear;
    const lodFar = o.lodFar == null ? 125 : o.lodFar;
    const x0 = o.x0 == null ? -600 : o.x0, x1 = o.x1 == null ? 600 : o.x1;
    const z0 = o.z0 == null ? -600 : o.z0, z1 = o.z1 == null ? 100 : o.z1;
    const cull = o.cull || world.treeCull || null;
    const buckets = new Map();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
    const col = new THREE.Color();
    let k = 0;
    const bare = kind === 'broadleaf' && (o.bare != null ? o.bare : !!o.snow);
    const gopt = { snow: !!o.snow, bare, jungle: !!o.jungle, autumn: !!o.autumn };
    for (let i = 0; i < n * 4 && k < n; i++) {
      const x = x0 + R0() * (x1 - x0);
      const z = z0 + R0() * (z1 - z0);
      const rA = R0(), rB = R0(), rC = R0(), rD = R0(), rE = R0();
      if (o.avoid && o.avoid(x, z)) continue;
      if (o.density && fbm(x * 0.01 + 5, z * 0.01) < 1 - o.density) continue;
      k++;
      let species;
      if (kind === 'palm') species = rD < (o.damaged || 0) ? 'palmShot' : 'palm';
      else if (kind === 'broadleaf') species = 'broad';
      else species = rD < (o.snags || 0) ? 'snag' : rD < (o.snags || 0) + (o.pine == null ? 0.2 : o.pine) ? 'pine' : 'spruce';
      const variant = Math.floor(rE * 2);
      const sc = (o.scale || 1) * (0.7 + rA * 0.7) * (species === 'palm' || species === 'palmShot' ? 0.75 : 0.62);
      const y = world.height ? world.height(x, z) - 0.15 : 0;
      const hApprox = sc * (species === 'palm' ? 18 : species === 'broad' ? 17 : species === 'snag' ? 10 : 21);
      if (cull && !cull(x, y + hApprox * 0.5, z, hApprox * 0.6)) continue;
      const clear = o.clear || world.treeClear;
      if (clear && clear(x, z, hApprox * (species === 'broad' || species === 'palm' ? 0.28 : 0.18))) continue;
      const dist = Math.hypot(x - cam[0], z - cam[2]);
      const lod = dist < lodNear ? 0 : dist < lodFar || o.noImpostors ? 1 : 2;
      const key = species + '|' + variant + '|' + lod;
      if (!buckets.has(key)) buckets.set(key, { species, variant, lod, list: [] });
      p.set(x, y, z);
      e.set((rC - 0.5) * 0.05, lod === 2 ? Math.atan2(cam[0] - x, cam[2] - z) : rB * TAU, (rA - 0.5) * 0.05);
      q.setFromEuler(e);
      s.set(sc, sc * (0.88 + rC * 0.3), sc);
      m.compose(p, q, s);
      const v = 0.82 + hash(i * 3.7 + 1) * 0.36;
      col.setRGB(v * (0.95 + hash(i * 1.3) * 0.1), v, v * (0.95 + hash(i * 2.9) * 0.1));
      buckets.get(key).list.push({ m: m.clone(), c: col.clone() });
    }
    const group = new THREE.Group();
    const addInst = (geo, mat, list, shadow) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => {
        im.setMatrixAt(i, it.m);
        im.setColorAt(i, it.c);
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      group.add(im);
      if (mat.userData && mat.userData.uniforms) {
        const U = mat.userData.uniforms;
        world.on((t) => (U.uTime.value = t));
      }
      return im;
    };
    for (const b of buckets.values()) {
      if (b.lod === 2) {
        const imp = impostor(b.species, b.variant, gopt);
        const mat = foliageMat(imp.tex, { alphaTest: 0.42, sway: 0.02, trans: 0.1, snow: 0 });
        addInst(imp.geo, mat, b.list);
        continue;
      }
      const tg = treeGeo(b.species, b.variant, b.lod, gopt);
      for (const part of tg.parts) addInst(part.geo, partMat(part.mat, gopt), b.list);
      if (b.lod === 0 && o.shadows !== false) {
        // shadows from the cheaper geometry, drawn only into the shadow map (layer 1)
        const tg1 = treeGeo(b.species, b.variant, 1, gopt);
        for (const part of tg1.parts) {
          const mat = partMat(part.mat, gopt);
          const im = new THREE.InstancedMesh(part.geo, mat, b.list.length);
          b.list.forEach((it, i) => im.setMatrixAt(i, it.m));
          im.instanceMatrix.needsUpdate = true;
          im.castShadow = true;
          im.receiveShadow = false;
          im.layers.set(1);
          if (part.mat.startsWith('fol:')) im.customDepthMaterial = depthMatFor(mat.map, mat.alphaTest);
          im.computeBoundingSphere();
          group.add(im);
        }
      }
    }
    world.scene.add(group);
    group.userData.count = k;
    return group;
  }

  // ------------------------------------------------------------------ particles: fire, smoke, sparks
  /* A pool of camera-facing quads rendered in one draw call. Each particle is
     a function of time only (seekable): life cycle, position, size, colour. */
  function particles(world, o) {
    const n = o.count;
    const geo = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    const pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    const sz = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    const col = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    const rot = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    for (const a of [pos, sz, col, rot]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', pos);
    geo.setAttribute('iSize', sz);
    geo.setAttribute('iCol', col);
    geo.setAttribute('iRot', rot);
    geo.instanceCount = n;
    const additive = !!o.additive;
    // additive light is not mixed toward the fog colour; with fogFade it is absorbed by the air instead
    const fade = additive && o.fogFade ? o.fogFade : 0;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: !additive || fade > 0,
      uniforms: Object.assign({ uTex: { value: o.texture || texAny(o.tex || 'puff') }, uSoft: { value: o.soft == null ? 1 : o.soft }, uFade: { value: fade } }, THREE.UniformsLib.fog),
      vertexShader: `
        attribute vec3 iPos; attribute vec2 iSize; attribute vec4 iCol; attribute float iRot;
        varying vec2 vUv; varying vec4 vCol;
        #include <fog_pars_vertex>
        void main(){
          vUv = uv; vCol = iCol;
          vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
          float c = cos(iRot), s = sin(iRot);
          vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * iSize;
          mv.xy += q;
          gl_Position = projectionMatrix * mv;
          vec4 mvPosition = mv;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform sampler2D uTex; uniform float uFade; varying vec2 vUv; varying vec4 vCol;
        #include <fog_pars_fragment>
        void main(){
          vec4 t = texture2D(uTex, vUv);
          gl_FragColor = vec4(vCol.rgb * t.rgb, vCol.a * t.a);
          if (gl_FragColor.a < 0.004) discard;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          ${fade > 0 ? `#ifdef USE_FOG
            #ifdef FOG_EXP2
              float fogK = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
            #else
              float fogK = smoothstep( fogNear, fogFar, vFogDepth );
            #endif
            gl_FragColor.rgb *= 1.0 - fogK * uFade;
          #endif` : '#include <fog_fragment>'}
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = o.order || 10;
    world.scene.add(mesh);
    const P = pos.array, S = sz.array, C = col.array, RT = rot.array;
    const out = { x: 0, y: 0, z: 0, w: 1, h: 1, r: 1, g: 1, b: 1, a: 1, rot: 0 };
    world.on((t) => {
      for (let i = 0; i < n; i++) {
        out.a = 0;
        o.fn(i, t, out);
        P[i * 3] = out.x;
        P[i * 3 + 1] = out.y;
        P[i * 3 + 2] = out.z;
        S[i * 2] = out.w;
        S[i * 2 + 1] = out.h;
        C[i * 4] = out.r;
        C[i * 4 + 1] = out.g;
        C[i * 4 + 2] = out.b;
        C[i * 4 + 3] = out.a;
        RT[i] = out.rot;
      }
      pos.needsUpdate = sz.needsUpdate = col.needsUpdate = rot.needsUpdate = true;
    });
    return mesh;
  }
  W3.particles = particles;
  // fire colour ramp by age 0..1
  function fireCol(k, out, inten) {
    const r = 1, g = Math.max(0, 0.85 - k * 1.1), b = Math.max(0, 0.45 - k * 1.6);
    out.r = r * 3.2 * inten;
    out.g = g * 2.4 * inten;
    out.b = b * 1.6 * inten;
  }
  /* sources: [{x,y,z,size,inten, wide}] — flames + glow + a point light per group.
     wide > 1 spreads a fire along the ground (a burning house or a line of scrub seen from afar) */
  function fires(world, sources, o = {}) {
    const per = o.per || 22;
    const n = sources.length * per;
    particles(world, {
      count: n,
      tex: 'flame',
      additive: true,
      order: 12,
      fogFade: o.fogFade,
      fn: (i, t, out) => {
        const s = sources[Math.floor(i / per)], j = i % per;
        const life = 0.55 + hash(i * 3.1) * 0.5;
        const ph = ((t + hash(i * 7.7) * life) % life) / life;
        const sz = s.size || 3;
        const wide = s.wide || 1;
        const spread = sz * 0.55 * wide;
        out.x = s.x + (hash(i * 1.3) - 0.5) * spread + Math.sin(t * 3 + i) * 0.15 * sz * ph;
        out.z = s.z + (hash(i * 2.9) - 0.5) * spread * 0.6;
        // a wide fire has tongues of different heights along it
        const tall = wide > 1 ? 0.35 + 0.65 * hash(Math.floor(hash(i * 1.3) * 5) + s.x) : 1;
        out.y = s.y + ph * sz * (0.9 + hash(i * 5.1) * 0.8) * tall;
        const k = 1 - ph;
        out.w = sz * (0.35 + 0.5 * hash(i * 9.3)) * (0.5 + 0.7 * k);
        out.h = out.w * 1.9 * (wide > 1 ? 0.55 + 0.45 * tall : 1);
        fireCol(ph, out, (s.inten == null ? 1 : s.inten) * (j < 4 ? 1.3 : 1));
        if (s.warm) {
          // seen through smoke and distance a fire is red-orange, never a white lamp
          out.g *= 1 - 0.4 * s.warm;
          out.b *= 1 - 0.75 * s.warm;
        }
        out.a = Math.min(1, ph * 8) * k * 0.9;
        out.rot = (hash(i * 4.4) - 0.5) * 0.4;
      },
    });
    // glows
    particles(world, {
      count: sources.length,
      tex: 'glow',
      additive: true,
      order: 11,
      fogFade: o.fogFade,
      fn: (i, t, out) => {
        const s = sources[i], sz = (s.size || 3) * 4.5 * Math.sqrt(s.wide || 1);
        const fl = 0.75 + 0.25 * Math.sin(t * 9 + i) * Math.sin(t * 5.3 + i * 2);
        out.x = s.x;
        out.y = s.y + (s.size || 3) * 0.6;
        out.z = s.z;
        out.w = out.h = sz;
        out.r = 1.4 * fl;
        out.g = 0.55 * fl;
        out.b = 0.18 * fl;
        out.a = 0.55 * (s.inten == null ? 1 : s.inten) * (o.glow == null ? 1 : o.glow);
      },
    });
    // lights: a few point lights for the largest fires
    const lights = (o.inOrder ? sources.slice() : sources.slice().sort((a, b) => (b.size || 3) - (a.size || 3))).slice(0, o.lights == null ? 3 : o.lights);
    for (const s of lights) {
      const base = (s.inten == null ? 1 : s.inten) * (o.power || 60) * (s.size || 3) * (s.size || 3);
      const L = new THREE.PointLight(o.color || '#ff8a3c', base, 0, 2);
      L.position.set(s.x, s.y + (s.size || 3) * 0.8, s.z);
      world.scene.add(L);
      world.on((t) => (L.intensity = base * (0.8 + 0.2 * Math.sin(t * 11 + s.x) * Math.sin(t * 7 + s.z))));
    }
  }
  /* smoke columns: [{x,y,z,size,rise,dark,lit}] */
  function smoke(world, cols, o = {}) {
    const per = o.per || 26;
    const n = cols.length * per;
    const wind = o.wind || [6, 0, -2];
    const litC = new THREE.Color(o.lit || '#ff6a28');
    particles(world, {
      count: n,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const c = cols[Math.floor(i / per)];
        const life = (c.life || 14) * (0.8 + hash(i * 1.7) * 0.4);
        const ph = ((t * (o.speed || 1) + hash(i * 3.3) * life) % life) / life;
        const rise = c.rise || 60;
        const sz = c.size || 10;
        out.x = c.x + (hash(i * 2.1) - 0.5) * sz * 0.5 + wind[0] * ph * life * 0.6 + Math.sin(ph * 5 + i) * sz * 0.2;
        out.z = c.z + (hash(i * 4.2) - 0.5) * sz * 0.5 + wind[2] * ph * life * 0.6;
        out.y = c.y + ph * rise;
        out.w = out.h = sz * (0.5 + ph * 2.4) * (0.8 + 0.4 * hash(i * 5.5));
        const dark = c.dark == null ? 0.06 : c.dark;
        // underside lit by the fire below, fading with height
        const li = c.lit ? Math.max(0, 1 - ph * 3) * c.lit : 0;
        out.r = dark + litC.r * li;
        out.g = dark + litC.g * li;
        out.b = dark * 1.1 + litC.b * li;
        out.a = Math.sin(Math.PI * Math.min(1, ph * 1.3)) * (c.alpha || 0.8);
        out.rot = hash(i * 8.8) * TAU + ph * 0.6;
      },
    });
  }
  /* explosions at scheduled times: [{t, x,y,z, size}] — flash, fireball, debris sparks, smoke */
  function explosions(world, list, o = {}) {
    const n = list.length;
    // fireball + flash
    particles(world, {
      count: n * 6,
      tex: 'glow',
      additive: true,
      order: 13,
      fn: (i, t, out) => {
        const e = list[Math.floor(i / 6)], j = i % 6;
        const age = t - e.t;
        if (age < 0 || age > 1.6) return;
        const k = age / 1.6;
        const sz = e.size || 8;
        out.x = e.x + (hash(i) - 0.5) * sz * 0.6;
        out.y = e.y + sz * 0.3 + k * sz * 0.8 * (j / 6);
        out.z = e.z + (hash(i * 3) - 0.5) * sz * 0.6;
        out.w = out.h = sz * (j === 0 ? 2.4 * (1 - k) : 0.9 + k * 1.8);
        const f = j === 0 ? Math.max(0, 1 - age / 0.25) : Math.max(0, 1 - k * 1.3);
        out.r = 1.6 * f;
        out.g = 0.8 * f * (1 - k * 0.6);
        out.b = 0.25 * f * (1 - k);
        out.a = f * (j === 0 ? 0.7 : 0.9);
      },
    });
    // sparks / debris
    particles(world, {
      count: n * 24,
      tex: 'spark',
      additive: true,
      order: 13,
      fn: (i, t, out) => {
        const e = list[Math.floor(i / 24)];
        const age = t - e.t;
        if (age < 0 || age > 2.2) return;
        const sz = e.size || 8;
        const a = hash(i * 1.1) * TAU, el = 0.3 + hash(i * 2.3) * 1.1, sp = sz * (2 + hash(i * 3.3) * 4);
        out.x = e.x + Math.cos(a) * Math.cos(el) * sp * age;
        out.z = e.z + Math.sin(a) * Math.cos(el) * sp * age;
        out.y = e.y + Math.sin(el) * sp * age - 9.8 * age * age * 0.9;
        out.w = out.h = sz * 0.12;
        const f = Math.max(0, 1 - age / 2.2);
        out.r = 2.2 * f;
        out.g = 1.2 * f;
        out.b = 0.4 * f;
        out.a = f;
      },
    });
    // smoke that lingers
    smoke(
      world,
      list.map((e) => ({ x: e.x, y: e.y, z: e.z, size: (e.size || 8) * 0.9, rise: (e.size || 8) * 5, life: 9, alpha: 0.75, lit: 0.8, start: e.t })),
      { per: 6, speed: 1 }
    );
    // flash light
    const L = new THREE.PointLight('#ffb060', 0, 0, 2);
    world.scene.add(L);
    world.on((t) => {
      let best = 0, e0 = null;
      for (const e of list) {
        const age = t - e.t;
        if (age >= 0 && age < 0.5) {
          const f = (1 - age / 0.5) * (e.size || 8);
          if (f > best) {
            best = f;
            e0 = e;
          }
        }
      }
      L.intensity = best * best * (o.power || 60);
      if (e0) L.position.set(e0.x, e0.y + 4, e0.z);
    });
    world.flashAt = (t) => {
      let f = 0;
      for (const e of list) {
        const age = t - e.t;
        if (age >= 0 && age < 0.3) f = Math.max(f, (1 - age / 0.3) * Math.min(1, (e.size || 8) / 14));
      }
      return f;
    };
  }
  /* parachute flares: [{t0, x, z, y0}] drifting down with a strong light */
  function flares(world, list, o = {}) {
    if (o.trail) {
      // the smoke the flare leaves as it sinks under its parachute, lit by it from below
      const per = 14;
      const wind = o.wind || [1.2, 0, 0];
      particles(world, {
        count: list.length * per,
        tex: 'puff',
        order: 13,
        fn: (i, t, out) => {
          const f = list[Math.floor(i / per)], j = i % per;
          const age = t - (f.t0 || 0);
          const back = (j + hash(i * 1.7)) * 0.55;
          const a0 = age - back;
          if (a0 < 0 || age < 0) return;
          const y = f.y0 - a0 * (f.fall || 2.2);
          out.x = f.x + Math.sin(a0 * 0.7) * 2 + wind[0] * back + (hash(i * 2.3) - 0.5) * 0.8;
          out.z = f.z + wind[2] * back;
          out.y = y + back * 0.25;
          out.w = out.h = 0.9 + back * 0.8;
          const lit = 1 / (1 + back * 2.6);
          out.r = 0.06 + 0.5 * lit;
          out.g = 0.06 + 0.47 * lit;
          out.b = 0.07 + 0.42 * lit;
          out.a = (o.trailA || 0.3) * Math.min(1, back * 2) * Math.max(0, 1 - back / (per * 0.55));
          out.rot = hash(i * 3.1) * TAU;
        },
      });
    }
    particles(world, {
      count: list.length * 2,
      tex: 'glow',
      additive: true,
      order: 14,
      fogFade: o.fogFade,
      fn: (i, t, out) => {
        const f = list[i >> 1];
        const age = t - (f.t0 || 0);
        if (age < 0) return;
        out.x = f.x + Math.sin(age * 0.7) * 2;
        out.z = f.z;
        out.y = f.y0 - age * (f.fall || 2.2);
        const big = i & 1;
        out.w = out.h = big ? o.halo || 60 : o.core || 6;
        const fl = 0.85 + 0.15 * Math.sin(t * 23 + i);
        out.r = (big ? 0.5 : 3) * fl;
        out.g = (big ? 0.45 : 2.8) * fl;
        out.b = (big ? 0.35 : 2.2) * fl;
        out.a = big ? (o.haloA == null ? 0.5 : o.haloA) : 1;
      },
    });
    if (o.lights === 1) {
      // one light for all of them, on the brightest (newest) flare in the air
      const L = new THREE.PointLight(o.color || '#fff0d8', 0, 0, 2);
      world.scene.add(L);
      world.on((t) => {
        let best = null;
        for (const f of list) {
          const age = t - (f.t0 || 0);
          const y = f.y0 - age * (f.fall || 2.2);
          if (age >= 0 && y > 5 && (!best || f.t0 > best.t0)) best = f;
        }
        L.intensity = best ? (o.power || 9000) * (0.85 + 0.15 * Math.sin(t * 23)) : 0;
        if (best) {
          const age = t - (best.t0 || 0);
          L.position.set(best.x + Math.sin(age * 0.7) * 2, best.y0 - age * (best.fall || 2.2), best.z);
        }
      });
      return;
    }
    for (const f of list) {
      const L = new THREE.PointLight(o.color || '#fff0d8', o.power || 9000, 0, 2);
      L.castShadow = !!o.shadows;
      if (L.castShadow) {
        L.shadow.mapSize.set(512, 512);
        L.shadow.bias = -0.002;
      }
      world.scene.add(L);
      world.on((t) => {
        const age = t - (f.t0 || 0);
        L.visible = age >= 0;
        L.position.set(f.x + Math.sin(age * 0.7) * 2, f.y0 - Math.max(0, age) * (f.fall || 2.2), f.z);
        L.intensity = (o.power || 9000) * (0.85 + 0.15 * Math.sin(t * 23));
      });
    }
  }
  /* tracer streams: [{from:[x,y,z], dir:[x,y,z], rate, color}] */
  function tracers(world, list) {
    particles(world, {
      count: list.length * 10,
      tex: 'spark',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const s = list[Math.floor(i / 10)], j = i % 10;
        const period = 1 / (s.rate || 6);
        const age = (t + j * period * 0.97 + hash(i) * 0.05) % (period * 10);
        const sp = s.speed || 160;
        const d = s.dir;
        out.x = s.from[0] + d[0] * sp * age;
        out.y = s.from[1] + d[1] * sp * age;
        out.z = s.from[2] + d[2] * sp * age;
        out.w = 0.5;
        out.h = 0.5;
        const c = new THREE.Color(s.color || '#ffc060');
        out.r = c.r * 4;
        out.g = c.g * 4;
        out.b = c.b * 4;
        out.a = age < period * 10 * 0.7 ? 1 : 0;
      },
    });
  }
  function precip(world, o = {}) {
    const n = o.count || 3000;
    const snow = o.kind !== 'rain';
    particles(world, {
      count: n,
      tex: 'spark',
      additive: false,
      order: 20,
      soft: 0,
      fn: (i, t, out) => {
        const cam = world.camera.position;
        const box = o.box || 90;
        const sp = snow ? 2.2 : 40;
        const ox = hash(i * 1.1) * box * 2 - box, oz = hash(i * 2.2) * box * 2 - box * 1.5;
        const fall = (hash(i * 3.3) * box + t * sp * (0.6 + hash(i * 4.4) * 0.6)) % box;
        out.x = cam.x + ox + (snow ? Math.sin(t * 0.8 + i) * 1.5 : 0) + t * (o.wind || 0);
        out.z = cam.z - box * 0.6 + oz;
        out.y = cam.y + box * 0.5 - fall;
        out.w = snow ? 0.18 + hash(i * 5) * 0.2 : 0.05;
        out.h = snow ? out.w : 1.6;
        const v = snow ? 0.9 : 0.6;
        out.r = out.g = out.b = v;
        out.a = snow ? 0.8 : 0.35;
      },
    });
  }

  // ------------------------------------------------------------------ billboard soldiers (2D figures in 3D)
  const ATLAS = new Map();
  /* atlas of animation frames for a figure + pose, drawn with the 2D figure code */
  function figureAtlas(who, pose, frames = 8) {
    const key = who + '|' + pose;
    if (ATLAS.has(key)) return ATLAS.get(key);
    const fw = 128, fh = 256;
    const c = document.createElement('canvas');
    c.width = fw * frames;
    c.height = fh;
    const g = c.getContext('2d');
    const cyc = pose === 'run' ? 0.62 : 1.05; // seconds per gait cycle of the 2D walk
    for (let f = 0; f < frames; f++) {
      g.save();
      g.translate(f * fw + fw / 2, fh - 8);
      try {
        NF.drawFigure(g, who, { x: 0, y: 0, s: 0.62, face: 1, pose, t: (f / frames) * cyc, seed: 3, body: '#ffffff', tiny: false });
      } catch (e) {
        g.fillStyle = '#fff';
        g.fillRect(-12, -200, 24, 200);
      }
      g.restore();
    }
    // measure the drawn figure: top-most and bottom-most opaque rows of the first frame
    let top = fh, bot = 0;
    {
      const d = g.getImageData(0, 0, fw, fh).data;
      for (let y = 0; y < fh; y++)
        for (let x = 0; x < fw; x++)
          if (d[(y * fw + x) * 4 + 3] > 128) {
            if (y < top) top = y;
            if (y > bot) bot = y;
          }
      if (bot <= top) {
        top = 0;
        bot = fh - 1;
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    const A = { tex: t, frames, cyc, aspect: fw / fh, frac: (bot - top) / fh, foot: (fh - bot) / fh };
    ATLAS.set(key, A);
    return A;
  }
  /* soldiers: list of {x, z, dir(+1 walking to +x), speed, phase, scale} — one instanced draw per figure/pose */
  function soldiers(world, who, pose, list, o = {}) {
    const A = figureAtlas(who, pose);
    const n = list.length;
    const geo = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.translate(0, 0.5, 0);
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    const ip = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    const iinfo = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); // frame, flip, scale
    ip.setUsage(THREE.DynamicDrawUsage);
    iinfo.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', ip);
    geo.setAttribute('iInfo', iinfo);
    geo.instanceCount = n;
    const H = o.height || 1.85;
    const mat = new THREE.ShaderMaterial({
      transparent: false,
      fog: true,
      uniforms: Object.assign(
        {
          uTex: { value: A.tex },
          uFrames: { value: A.frames },
          uH: { value: H },
          uAspect: { value: A.aspect },
          uFrac: { value: A.frac },
          uFoot: { value: A.foot },
          uBody: { value: new THREE.Color(o.body || '#050507') },
          uRim: { value: new THREE.Color(o.rim || '#ff9a50') },
          uRimAmt: { value: o.rimAmt == null ? 1.2 : o.rimAmt },
          uRimDir: { value: new THREE.Vector2(...(o.rimDir || [1, 0.3])) },
        },
        THREE.UniformsLib.fog
      ),
      vertexShader: `
        attribute vec3 iPos; attribute vec3 iInfo;
        uniform float uH; uniform float uAspect; uniform float uFrac; uniform float uFoot;
        varying vec2 vUv; varying float vFrame; varying float vFlip;
        #include <fog_pars_vertex>
        void main(){
          vUv = uv; vFrame = iInfo.x; vFlip = iInfo.y;
          vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
          float h = uH * iInfo.z / uFrac;
          mv.xy += vec2(position.x * h * uAspect, (position.y - uFoot) * h);
          gl_Position = projectionMatrix * mv;
          vec4 mvPosition = mv;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform sampler2D uTex; uniform float uFrames; uniform vec3 uBody; uniform vec3 uRim; uniform float uRimAmt; uniform vec2 uRimDir;
        varying vec2 vUv; varying float vFrame; varying float vFlip;
        #include <fog_pars_fragment>
        float A(vec2 uv){ uv.x = clamp(uv.x, 0.0, 1.0); return texture2D(uTex, vec2((uv.x + vFrame) / uFrames, uv.y)).a; }
        void main(){
          vec2 uv = vUv; if (vFlip > 0.5) uv.x = 1.0 - uv.x;
          float a = A(uv);
          if (a < 0.5) discard;
          // rim: silhouette edge facing the light
          vec2 d = normalize(uRimDir) * vec2(0.012, 0.005);
          if (vFlip > 0.5) d.x = -d.x;
          float edge = clamp(a - A(uv + d), 0.0, 1.0);
          vec3 col = uBody + uRim * edge * uRimAmt;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    world.scene.add(mesh);
    const P = ip.array, I = iinfo.array;
    world.on((t) => {
      for (let i = 0; i < n; i++) {
        const s = list[i];
        const x = s.x + (s.dir || 0) * (s.speed || 0) * t;
        const z = s.z + (s.dz || 0) * t;
        P[i * 3] = x;
        P[i * 3 + 1] = world.height ? world.height(x, z) - 0.05 : 0;
        P[i * 3 + 2] = z;
        const moving = (s.speed || 0) > 0 && pose !== 'stand' && pose !== 'aim';
        I[i * 3] = moving ? Math.floor(((t / A.cyc + (s.phase || 0)) % 1) * A.frames) : Math.floor((s.phase || 0) * A.frames);
        // flip so the figure faces its walking direction relative to the camera
        const camRight = world.camRight ? world.camRight : 1;
        I[i * 3 + 1] = (s.dir || 1) * camRight < 0 ? 1 : 0;
        I[i * 3 + 2] = s.scale || 1;
      }
      ip.needsUpdate = iinfo.needsUpdate = true;
    });
    world.soldierMats = (world.soldierMats || []).concat([mat]);
    return mesh;
  }

  // ------------------------------------------------------------------ vehicles
  function steel(color, rough = 0.75) {
    return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.35 });
  }
  function box(w, h, d, mat, x = 0, y = 0, z = 0, bevel = 0) {
    const g = bevel ? roundedBox(w, h, d, bevel) : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  function roundedBox(w, h, d, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return g;
  }
  function cyl(r0, r1, h, mat, seg = 12) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  /* tank: light|panzer|tiger|panther|t34|sherman|matilda|chiha; +x forward, ~4.6–7 m long.
     Track loops with a link pattern, road wheels, sprocket and idler, fenders and skirts, a sloped
     or boxy hull, the turret of its type with mantlet, gun and muzzle brake, cupola, exhausts,
     tools and spare links. Hull and turret are each merged per material (a few draw calls). */
  const TANKS = {
    light: { L: 4.6, W: 2.3, H: 1.05, clear: 0.38, wheels: 4, wr: 0.33, ret: 2, slope: 0.25, tur: 'box', tw: 1.45, tl: 1.7, th: 0.75, gun: 1.5, gr: 0.05, brake: 0, cup: 1, tx: 0.1 },
    panzer: { L: 5.9, W: 2.9, H: 1.2, clear: 0.42, wheels: 8, wr: 0.27, ret: 4, slope: 0.3, tur: 'box', tw: 1.95, tl: 2.4, th: 0.92, gun: 3.3, gr: 0.075, brake: 1, cup: 1, skirt: 1, sponson: 1, tx: 0.05 },
    tiger: { L: 6.3, W: 3.6, H: 1.45, clear: 0.46, wheels: 8, wr: 0.4, inter: 1, slope: 0.18, tur: 'tiger', tw: 2.95, tl: 3.1, th: 1.1, gun: 5.0, gr: 0.1, brake: 1.3, cup: 1, sponson: 1, tx: -0.05 },
    panther: { L: 6.9, W: 3.3, H: 1.4, clear: 0.5, wheels: 8, wr: 0.43, inter: 1, slope: 0.95, tur: 'panther', tw: 2.4, tl: 3.0, th: 0.98, gun: 5.4, gr: 0.09, brake: 1.1, cup: 1, skirt: 1, sponson: 1, tx: -0.15 },
    t34: { L: 5.95, W: 3.0, H: 1.3, clear: 0.42, wheels: 5, wr: 0.41, ret: 0, slope: 1.0, tur: 'hex', tw: 2.25, tl: 2.6, th: 0.9, gun: 3.5, gr: 0.085, brake: 0, cup: 0.4, tx: 0.55, links: 1 },
    sherman: { L: 5.85, W: 2.62, H: 1.55, clear: 0.46, wheels: 6, wr: 0.28, bogie: 1, ret: 3, slope: 0.72, tur: 'cast', tw: 2.1, tl: 2.4, th: 1.0, gun: 3.0, gr: 0.08, brake: 0, cup: 1, tx: 0.05, links: 1 },
    matilda: { L: 5.6, W: 2.6, H: 1.55, clear: 0.34, wheels: 0, skirtFull: 1, slope: 0.3, tur: 'cast', tw: 1.75, tl: 2.0, th: 0.85, gun: 1.6, gr: 0.05, brake: 0, cup: 0.6, tx: 0.2 },
    chiha: { L: 5.5, W: 2.3, H: 1.2, clear: 0.4, wheels: 6, wr: 0.27, bogie: 1, ret: 2, slope: 0.4, tur: 'round', tw: 1.5, tl: 1.7, th: 0.78, gun: 1.2, gr: 0.06, brake: 0, cup: 0.5, tx: 0.1 },
  };
  function trackTex() {
    if (R.tex.links) return R.tex.links;
    R.tex.links = canvasTex(
      256,
      32,
      (g, w, h) => {
        g.fillStyle = '#2e2c28';
        g.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 16) {
          g.fillStyle = '#4a4640';
          g.fillRect(x + 1, 2, 11, h - 4);
          g.fillStyle = '#1a1816';
          g.fillRect(x + 12, 0, 4, h);
          g.fillStyle = 'rgba(255,255,255,0.08)';
          g.fillRect(x + 2, 3, 9, 3);
        }
      },
      { repeat: true }
    );
    return R.tex.links;
  }
  function grimeTex() {
    if (R.tex.grime) return R.tex.grime;
    R.tex.grime = canvasTex(
      256,
      256,
      (g, w, h) => {
        const img = g.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const n = tfbm(x / 32, y / 32, 8, 4), n2 = tfbm(x / 8 + 3, y / 8, 32, 2);
            const streak = Math.max(0, tfbm(x / 6, y / 90, 42, 2) - 0.55) * 1.5;
            const v = 0.78 + (n - 0.5) * 0.35 + (n2 - 0.5) * 0.12 - streak * 0.25 - (hash2(x, y) < 0.004 ? 0.4 : 0);
            const i = (y * w + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v * 255));
            img.data[i + 3] = 255;
          }
        g.putImageData(img, 0, 0);
      },
      { repeat: true }
    );
    return R.tex.grime;
  }
  function tank(type = 'panzer', color = '#3a3c34') {
    const S = TANKS[type] || TANKS.panzer;
    const g = new THREE.Group();
    const grime = grimeTex();
    const M = new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.3, map: grime });
    const D = new THREE.MeshStandardMaterial({ color: '#1c1b18', roughness: 0.85, metalness: 0.35 });
    const lt = trackTex().clone();
    lt.needsUpdate = true;
    lt.repeat.set(1 / 4, 1);
    const Tm = new THREE.MeshStandardMaterial({ map: lt, color: '#8a8680', roughness: 0.9, metalness: 0.4 });
    const hullM = [], hullD = [], hullT = [], turM = [], turD = [];
    const L = S.L, Wd = S.W, tkw = type === 'light' || type === 'chiha' ? 0.4 : type === 'tiger' ? 0.72 : 0.55;
    const B = (w, h, d, x, y, z, arr, rx, ry, rz) => {
      const b = new THREE.BoxGeometry(w, h, d);
      if (rx) b.rotateX(rx);
      if (ry) b.rotateY(ry);
      if (rz) b.rotateZ(rz);
      b.translate(x, y, z);
      arr.push(b);
      return b;
    };
    const Cy = (r0, r1, h, seg, x, y, z, arr, axis) => {
      const c = new THREE.CylinderGeometry(r0, r1, h, seg);
      if (axis === 'z') c.rotateX(Math.PI / 2);
      if (axis === 'x') c.rotateZ(Math.PI / 2);
      c.translate(x, y, z);
      arr.push(c);
      return c;
    };
    // ---- running gear
    const topY = S.clear + (S.wr || 0.3) * 2 + 0.12;
    for (const s of [-1, 1]) {
      const zc = s * (Wd / 2 - tkw / 2);
      // track loop: side profile extruded across the track width
      const sh = new THREE.Shape();
      const fr = 0.34, rr = 0.3;
      sh.moveTo(-L / 2 + 0.55, 0);
      sh.lineTo(L / 2 - 0.75, 0);
      sh.quadraticCurveTo(L / 2 - 0.1, 0.02, L / 2, topY * 0.62);
      sh.quadraticCurveTo(L / 2 + 0.02, topY * 0.95, L / 2 - fr, topY);
      sh.lineTo(-L / 2 + rr, topY - 0.04);
      sh.quadraticCurveTo(-L / 2 - 0.02, topY * 0.9, -L / 2 + 0.02, topY * 0.5);
      sh.quadraticCurveTo(-L / 2 + 0.1, 0.02, -L / 2 + 0.55, 0);
      const tg = new THREE.ExtrudeGeometry(sh, { depth: tkw, bevelEnabled: false, curveSegments: 5 });
      tg.translate(0, 0, zc - tkw / 2);
      hullT.push(tg);
      const zo = zc + s * (tkw / 2 + 0.02);
      if (S.wheels) {
        const n = S.wheels;
        for (let i = 0; i < n; i++) {
          const x = -L / 2 + 0.95 + (i * (L - 1.9)) / (n - 1);
          if (S.bogie && i % 2 === 1) continue;
          if (S.bogie) {
            // VVSS bogie: two small wheels and a bracket
            for (const dx of [-0.32, 0.32]) Cy(S.wr, S.wr, 0.2, 12, x + dx + (L - 1.9) / (n - 1) / 2, S.wr + 0.04, zo, hullD, 'z');
            B(0.9, 0.5, 0.16, x + (L - 1.9) / (n - 1) / 2, S.wr + 0.35, zo - s * 0.05, hullD);
            continue;
          }
          const inter = S.inter && i % 2 === 1 ? -s * 0.14 : 0;
          Cy(S.wr, S.wr, 0.16, 14, x, S.wr + 0.06, zo + inter, hullD, 'z');
          Cy(S.wr * 0.35, S.wr * 0.35, 0.2, 8, x, S.wr + 0.06, zo + inter + s * 0.03, hullM, 'z');
        }
        for (let i = 0; i < (S.ret || 0); i++) Cy(0.1, 0.1, 0.12, 8, -L / 2 + 1.3 + (i * (L - 2.6)) / Math.max(1, S.ret - 1), topY - 0.14, zo - s * 0.08, hullD, 'z');
      }
      // sprocket and idler
      Cy(0.34, 0.34, 0.2, 12, L / 2 - 0.4, topY * 0.62, zo - s * 0.05, hullD, 'z');
      Cy(0.3, 0.3, 0.18, 12, -L / 2 + 0.38, topY * 0.55, zo - s * 0.05, hullD, 'z');
      // fender and skirts
      B(L - 0.1, 0.05, tkw + 0.1, 0.05, topY + 0.07, zc, hullM);
      if (S.skirt)
        for (let k = 0; k < 5; k++) B((L - 1.2) / 5 - 0.06, 0.55, 0.03, -L / 2 + 0.7 + ((k + 0.5) * (L - 1.2)) / 5, topY - 0.22, zc + s * (tkw / 2 + 0.12), hullM, 0, 0, (hash(k + s) - 0.5) * 0.06);
      if (S.skirtFull) {
        B(L - 0.9, topY - 0.25, 0.08, 0.05, topY * 0.55 + 0.05, zc + s * (tkw / 2 + 0.06), hullM);
        for (let k = 0; k < 5; k++) B(0.28, 0.2, 0.1, -L / 2 + 1 + k * ((L - 2) / 4), topY * 0.35, zc + s * (tkw / 2 + 0.12), hullD);
      }
    }
    // ---- hull: side profile extruded across the width between the tracks, plus sponsons
    const hw = S.sponson ? Wd - 0.1 : Wd - 2 * tkw + 0.1;
    const y0 = S.clear + 0.05, y1 = S.clear + S.H;
    const hs = new THREE.Shape();
    const front = L / 2 + 0.05, rear = -L / 2 + 0.1;
    const gl = S.slope; // 0 vertical .. 1 long glacis
    hs.moveTo(rear, y0 + 0.15);
    hs.lineTo(rear + 0.25, y0);
    hs.lineTo(front - 0.35 - gl * 0.4, y0);
    hs.lineTo(front, y0 + (y1 - y0) * (0.3 - gl * 0.15));
    hs.lineTo(front - 0.25 - gl * 1.25, y1);
    hs.lineTo(rear + 0.35, y1);
    hs.lineTo(rear, y1 - 0.25);
    const hg = new THREE.ExtrudeGeometry(hs, { depth: hw, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
    hg.translate(0, 0, -hw / 2);
    hullM.push(hg);
    if (!S.sponson) {
      // upper hull over the tracks (fender boxes)
      for (const s of [-1, 1]) B(L * 0.62, 0.34, tkw - 0.05, -L * 0.08, y1 - 0.2, s * (Wd / 2 - tkw / 2), hullM);
    }
    // engine deck, exhausts, tools, lights, hull MG, spare links
    B(L * 0.34, 0.06, hw * 0.7, -L / 2 + L * 0.2, y1 + 0.03, 0, hullD);
    for (const s of [-1, 1]) {
      Cy(0.07, 0.07, 0.5, 8, rear - 0.05, y1 - 0.35, s * hw * 0.25, hullD, 'x');
      B(1.2, 0.05, 0.08, -L * 0.1, y1 + 0.03, s * (hw / 2 - 0.1), hullD);
    }
    Cy(0.06, 0.06, 0.18, 8, front - 0.25 - gl * 0.3, y1 - 0.25 + gl * 0.1, hw * 0.3, hullD, 'x');
    if (S.links) for (let k = 0; k < 5; k++) B(0.08, 0.04, 0.5, front - 0.35 - gl * 0.6 + k * 0.03, y0 + (y1 - y0) * 0.55 + k * 0.02, -0.6 + k * 0.3, hullD, 0, 0, gl * 0.8);
    // ---- turret
    const tur = new THREE.Group();
    tur.position.set(L * S.tx, y1, 0);
    const tw = S.tw, tl = S.tl, th = S.th;
    if (S.tur === 'box' || S.tur === 'tiger' || S.tur === 'panther') {
      // plan view outline, extruded upward, sides slightly sloped by scaling the top
      const p = new THREE.Shape();
      const nose = S.tur === 'panther' ? 0.35 : S.tur === 'tiger' ? 0.1 : 0.2;
      p.moveTo(-tl / 2, -tw / 2 * 0.9);
      p.lineTo(tl / 2 - 0.2, -tw / 2 * (1 - nose));
      p.lineTo(tl / 2, -tw / 2 * (1 - nose) * 0.8);
      p.lineTo(tl / 2, tw / 2 * (1 - nose) * 0.8);
      p.lineTo(tl / 2 - 0.2, tw / 2 * (1 - nose));
      p.lineTo(-tl / 2, tw / 2 * 0.9);
      const tg = new THREE.ExtrudeGeometry(p, { depth: th, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 });
      tg.rotateX(-Math.PI / 2);
      // taper: pull the top in
      const pa = tg.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const k = pa.getY(i) / th;
        pa.setX(i, pa.getX(i) * (1 - k * 0.06));
        pa.setZ(i, pa.getZ(i) * (1 - k * (S.tur === 'panther' ? 0.16 : 0.08)));
      }
      tg.computeVertexNormals();
      turM.push(tg);
      if (S.tur === 'panther') {
        const mt = new THREE.CylinderGeometry(0.42, 0.42, 1.0, 12, 1, false, 0, Math.PI);
        mt.rotateX(Math.PI / 2);
        mt.rotateY(-Math.PI / 2);
        mt.translate(tl / 2, th * 0.45, 0);
        turM.push(mt);
      } else B(0.3, th * 0.7, tw * (S.tur === 'tiger' ? 0.55 : 0.4), tl / 2 + 0.12, th * 0.45, 0, turM);
      if (S.tur !== 'panther') for (const s of [-1, 1]) B(0.6, 0.35, 0.05, -tl * 0.05, th * 0.55, s * (tw / 2 * 0.92), turD);
      if (S.tur === 'tiger' || S.tur === 'box') B(0.9, th * 0.7, tw * 0.7, -tl / 2 - 0.3, th * 0.5, 0, turM);
    } else if (S.tur === 'hex') {
      // T-34: a low hexagonal turret, long overhanging front
      const hx = new THREE.CylinderGeometry(tw * 0.5, tw * 0.58, th, 6);
      hx.rotateY(Math.PI / 6);
      hx.scale(tl / tw, 1, 1);
      hx.translate(0.15, th / 2, 0);
      turM.push(hx);
      B(0.35, th * 0.6, tw * 0.45, tl / 2 + 0.05, th * 0.42, 0, turM);
      Cy(0.3, 0.33, 0.25, 10, -0.2, th + 0.1, tw * 0.18, turM);
    } else {
      // cast, rounded turrets (Sherman, Matilda, Chi-Ha)
      const dm = new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2);
      dm.scale(tl / 2, th * 1.15, tw / 2);
      dm.translate(0, 0.02, 0);
      turM.push(dm);
      B(0.28, th * 0.55, tw * 0.5, tl / 2 - 0.05, th * 0.42, 0, turM);
      if (type === 'sherman') B(0.8, th * 0.55, tw * 0.55, -tl / 2 - 0.1, th * 0.35, 0, turM);
    }
    // gun, muzzle brake, coax
    const gy = S.tur === 'hex' ? th * 0.42 : th * 0.45;
    const gx0 = tl / 2 + (S.tur === 'panther' ? 0.3 : 0.2);
    const gun = new THREE.CylinderGeometry(S.gr * 0.85, S.gr * 1.2, S.gun, 10);
    gun.rotateZ(-Math.PI / 2);
    gun.translate(gx0 + S.gun / 2, gy, 0);
    turD.push(gun);
    if (S.brake) Cy(S.gr * 1.9, S.gr * 1.9, 0.32 * S.brake, 10, gx0 + S.gun + 0.12, gy, 0, turD, 'x');
    // cupola and hatches
    if (S.cup) {
      Cy(0.32 * S.cup + 0.1, 0.34 * S.cup + 0.1, 0.32, 12, -tl * 0.22, th + 0.15, -tw * 0.18, turM);
      B(0.5, 0.05, 0.4, -tl * 0.05, th + 0.03, tw * 0.2, turD);
    }
    // antenna
    Cy(0.008, 0.012, 2.2, 4, -tl * 0.4, th + 1.1, tw * 0.3, turD);
    // ---- assemble: merged per material
    const add = (list, mat, parent) => {
      if (!list.length) return;
      const m = new THREE.Mesh(mergeGeos(list.map((q) => (q.attributes.uv ? q : q))), mat);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
    };
    add(hullM, M, g);
    add(hullD, D, g);
    add(hullT, Tm, g);
    add(turM, M, tur);
    add(turD, D, tur);
    g.add(tur);
    g.userData.turret = tur;
    g.userData.len = L;
    g.userData.muzzle = [gx0 + S.gun + (S.brake ? 0.3 : 0.05), gy, 0];
    return g;
  }
  W3.tank = (t, c) => (boot(), tank(t, c));
  /* LCVP "Higgins boat": plywood hull, open well, steel bow ramp hinged at the bottom (ramp: 0 up .. 1 down); bow +x */
  function lcvp(o = {}) {
    const g = new THREE.Group();
    const hullC = o.color || '#4a5048';
    const P = new THREE.MeshStandardMaterial({ color: hullC, roughness: 0.85, metalness: 0.1, map: grimeTex(), side: THREE.DoubleSide });
    const Ds = new THREE.MeshStandardMaterial({ color: '#2a2e2c', roughness: 0.7, metalness: 0.5, map: grimeTex() });
    const L = 10.9, Bm = 3.2, Hh = 1.9;
    const parts = [], dark = [];
    const B = (w, h, d, x, y, z, arr) => {
      const b = new THREE.BoxGeometry(w, h, d);
      b.translate(x, y, z);
      arr.push(b);
    };
    // the hull skin lofted through stations from the transom to the ramp: flared sides, a hard
    // chine, a shallow vee that flattens toward the bow, the sheer rising a little forward
    const xs = [];
    for (let i = 0; i <= 12; i++) xs.push(-L / 2 + (i / 12) * (L - 0.9));
    const sect = (x) => {
      const u = (x + L / 2) / (L - 0.9);
      const hb = (Bm / 2) * (u < 0.12 ? 0.9 + (u / 0.12) * 0.1 : 1);
      const yg = Hh - 0.45 + 0.12 * Math.max(0, (u - 0.6) / 0.4);
      const yk = -0.62 + 0.22 * u;
      return [[-hb, yg], [-hb * 0.84, -0.28], [0, yk], [hb * 0.84, -0.28], [hb, yg]];
    };
    const sk = [];
    for (let i = 0; i < xs.length - 1; i++) {
      const A = sect(xs[i]), Bq = sect(xs[i + 1]);
      for (let k = 0; k < 4; k++) {
        const a0 = [xs[i], A[k][1], A[k][0]], a1 = [xs[i], A[k + 1][1], A[k + 1][0]];
        const b0 = [xs[i + 1], Bq[k][1], Bq[k][0]], b1 = [xs[i + 1], Bq[k + 1][1], Bq[k + 1][0]];
        sk.push(...a0, ...b0, ...a1, ...a1, ...b0, ...b1);
      }
    }
    // the transom
    const TS = sect(-L / 2);
    for (let k = 0; k < 4; k++) sk.push(-L / 2, TS[k][1], TS[k][0], -L / 2, TS[k + 1][1], TS[k + 1][0], -L / 2, Hh - 0.45, 0);
    const skin = new THREE.BufferGeometry();
    skin.setAttribute('position', new THREE.Float32BufferAttribute(sk, 3));
    skin.computeVertexNormals();
    parts.push(skin);
    B(L - 1.2, 0.08, Bm - 0.5, -0.5, -0.24, 0, parts); // the well deck
    for (const s of [-1, 1]) {
      // gunwale capping and a rubbing strake along the side
      B(L - 1.1, 0.1, 0.3, -0.55, Hh - 0.42, s * (Bm / 2 - 0.1), dark);
      B(L - 1.4, 0.12, 0.08, -0.6, Hh - 0.85, s * (Bm / 2 + 0.03), dark);
    }
    B(1.5, 0.35, 1.7, -L / 2 + 1.0, Hh - 0.55, -0.1, parts); // engine hatch
    B(0.9, 0.95, 0.9, -L / 2 + 1.25, Hh - 0.1, 0.9, parts); // coxswain's station
    B(0.05, 0.35, 0.8, -L / 2 + 1.7, Hh + 0.45, 0.9, dark); // its screen
    // gun tubs at the stern
    for (const s of [-1, 1]) {
      const tub = new THREE.CylinderGeometry(0.42, 0.42, 0.7, 10, 1, true);
      tub.translate(-L / 2 + 2.2, Hh - 0.1, s * 1.0);
      dark.push(tub);
      const mg = new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5);
      mg.rotateZ(Math.PI / 2 - 0.2);
      mg.translate(-L / 2 + 2.6, Hh + 0.35, s * 1.0);
      dark.push(mg);
    }
    const hull = new THREE.Mesh(mergeGeos(parts), P);
    const hd = new THREE.Mesh(mergeGeos(dark), Ds);
    for (const m of [hull, hd]) {
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    // the ramp, hinged at the bottom of the bow
    const hinge = new THREE.Group();
    hinge.position.set(L / 2 - 0.9, -0.45, 0);
    const rg = new THREE.BoxGeometry(0.14, Hh + 0.1, Bm - 0.1);
    rg.translate(0, (Hh + 0.1) / 2, 0);
    const ramp = new THREE.Mesh(rg, Ds);
    ramp.castShadow = ramp.receiveShadow = true;
    hinge.add(ramp);
    hinge.rotation.z = -(o.ramp || 0) * 1.35;
    g.add(hinge);
    g.userData.ramp = hinge;
    g.userData.L = L;
    return g;
  }
  W3.lcvp = (o) => (boot(), lcvp(o));
  /* LVT amphibious tractor: boxy hull on tracks, open troop well, gun shields; +x forward */
  function lvt(o = {}) {
    const g = new THREE.Group();
    const M = new THREE.MeshStandardMaterial({ color: o.color || '#4a4e3e', roughness: 0.8, metalness: 0.3, map: grimeTex() });
    const lt = trackTex().clone();
    lt.needsUpdate = true;
    lt.repeat.set(1 / 4, 1);
    const Tm = new THREE.MeshStandardMaterial({ map: lt, color: '#8a8680', roughness: 0.9, metalness: 0.4 });
    const L = 7.9, Wd = 3.2;
    const hs = new THREE.Shape();
    hs.moveTo(-L / 2, 0.3);
    hs.lineTo(L / 2 - 1.3, 0.3);
    hs.lineTo(L / 2, 1.3);
    hs.lineTo(L / 2 - 0.2, 2.3);
    hs.lineTo(-L / 2, 2.3);
    const hg = new THREE.ExtrudeGeometry(hs, { depth: Wd - 0.9, bevelEnabled: false });
    hg.translate(0, 0, -(Wd - 0.9) / 2);
    const parts = [hg];
    const tr = [];
    for (const s of [-1, 1]) {
      const ts = new THREE.Shape();
      ts.moveTo(-L / 2 + 0.3, 0);
      ts.lineTo(L / 2 - 1.5, 0);
      ts.lineTo(L / 2 - 0.1, 1.25);
      ts.lineTo(L / 2 - 0.4, 1.55);
      ts.lineTo(-L / 2 + 0.2, 1.55);
      ts.lineTo(-L / 2, 0.8);
      const tg = new THREE.ExtrudeGeometry(ts, { depth: 0.45, bevelEnabled: false });
      tg.translate(0, 0, s * (Wd / 2 - 0.225) - 0.225);
      tr.push(tg);
      const sp = new THREE.BoxGeometry(L - 0.8, 0.8, 0.12);
      sp.translate(-0.2, 1.9, s * (Wd / 2 - 0.5));
      parts.push(sp);
    }
    // gun shields at the front of the well
    for (const s of [-1, 1]) {
      const sh = new THREE.BoxGeometry(0.1, 0.6, 0.7);
      sh.translate(L / 2 - 1.8, 2.6, s * 0.7);
      parts.push(sh);
      const gun = new THREE.CylinderGeometry(0.035, 0.035, 1.2, 5);
      gun.rotateZ(Math.PI / 2 - 0.15);
      gun.translate(L / 2 - 1.2, 2.75, s * 0.7);
      parts.push(gun);
    }
    const hm = new THREE.Mesh(mergeGeos(parts), M);
    const tm = new THREE.Mesh(mergeGeos(tr), Tm);
    for (const m of [hm, tm]) {
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    g.userData.L = L;
    return g;
  }
  W3.lvt = (o) => (boot(), lvt(o));
  /* the line of breaking surf: a strip of foam bands running up the sand */
  function surf(world, o = {}) {
    const U = Object.assign({ uTime: { value: 0 }, uCol: { value: new THREE.Color(o.color || '#c8ccc8') }, uAmt: { value: o.amount || 0.7 } }, THREE.UniformsLib.fog);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: U,
      vertexShader: `varying vec2 vUv; varying vec3 vW;
        #include <fog_pars_vertex>
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uTime, uAmt; uniform vec3 uCol; varying vec2 vUv; varying vec3 vW;
        #include <fog_pars_fragment>
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        void main(){
          // v: 0 seaward .. 1 up the beach; bands roll shoreward and fade as they run out
          float n = vn(vec2(vW.x * 0.08, uTime * 0.1)) * 0.6 + vn(vW.xz * 0.5) * 0.4;
          float ph = vUv.y * 3.0 - uTime * 0.18 + n * 0.8;
          float band = smoothstep(0.75, 0.97, fract(ph)) * (1.0 - smoothstep(0.97, 1.0, fract(ph)));
          float lace = smoothstep(0.35, 0.7, vn(vW.xz * 1.7 + uTime * 0.2)) * 0.5;
          float a = (band + lace * band) * uAmt * smoothstep(0.0, 0.2, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
          gl_FragColor = vec4(uCol, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const g = new THREE.PlaneGeometry(o.len || 1200, o.width || 22, 60, 1);
    g.rotateX(-Math.PI / 2);
    // uv.y runs from the sea edge (0) up the beach (1): plane v goes +z→-z after rotation
    const m = new THREE.Mesh(g, mat);
    m.position.set(o.x || 0, o.y == null ? 0.08 : o.y, o.z);
    m.renderOrder = 3;
    world.scene.add(m);
    world.on((t) => (U.uTime.value = t));
    return m;
  }
  W3.surf = surf;

  /* tileable textures for the surf: a ripple normal map (sum of periodic waves) and a foam lace
     (the borders of Worley cells: bright threads around dark holes) */
  function surfTex(name) {
    if (R.tex[name]) return R.tex[name];
    const N = 256;
    if (name === 'ripple')
      R.tex[name] = canvasTex(N, N, (g) => {
        const R1 = rng(71);
        const waves = [];
        for (let i = 0; i < 56; i++) {
          const m = 3 + Math.floor(Math.pow(R1(), 1.6) * 34);
          const a = R1() * TAU;
          const nx = Math.round(Math.cos(a) * m), ny = Math.round(Math.sin(a) * m);
          if (!nx && !ny) continue;
          waves.push([nx, ny, 1 / Math.pow(Math.hypot(nx, ny), 1.25), R1() * TAU]);
        }
        const img = g.createImageData(N, N);
        const gx = new Float32Array(N * N), gy = new Float32Array(N * N);
        let mx = 0;
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            let sx = 0, sy = 0;
            for (const [nx, ny, a, ph] of waves) {
              const c = Math.cos((TAU * (nx * x + ny * y)) / N + ph) * a;
              sx += c * nx;
              sy += c * ny;
            }
            gx[y * N + x] = sx;
            gy[y * N + x] = sy;
            mx = Math.max(mx, Math.abs(sx), Math.abs(sy));
          }
        for (let i = 0; i < N * N; i++) {
          img.data[i * 4] = 128 + (gx[i] / mx) * 127;
          img.data[i * 4 + 1] = 128 + (gy[i] / mx) * 127;
          img.data[i * 4 + 2] = 255;
          img.data[i * 4 + 3] = 255;
        }
        g.putImageData(img, 0, 0);
      }, { repeat: true, linear: true });
    else if (name === 'lace')
      R.tex[name] = canvasTex(N, N, (g) => {
        const img = g.createImageData(N, N);
        const val = new Float32Array(N * N);
        for (const [cells, w, seed] of [[9, 0.6, 3], [19, 0.4, 5]]) {
          const R1 = rng(seed);
          const pts = [];
          for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + R1()) / cells, (j + R1()) / cells]);
          for (let y = 0; y < N; y++)
            for (let x = 0; x < N; x++) {
              const u = x / N, v = y / N;
              let f1 = 9, f2 = 9;
              const ci = Math.floor(u * cells), cj = Math.floor(v * cells);
              for (let dj = -1; dj <= 1; dj++)
                for (let di = -1; di <= 1; di++) {
                  const ii = (ci + di + cells) % cells, jj = (cj + dj + cells) % cells;
                  const pt = pts[jj * cells + ii];
                  // the neighbour across the tile edge is the wrapped cell's point, shifted by one tile
                  const dx = u - (pt[0] + (ci + di - ii) / cells), dy = v - (pt[1] + (cj + dj - jj) / cells);
                  const d = Math.hypot(dx, dy) * cells;
                  if (d < f1) {
                    f2 = f1;
                    f1 = d;
                  } else if (d < f2) f2 = d;
                }
              // threads along the cell borders, thicker where three cells meet
              val[y * N + x] += w * Math.pow(Math.max(0, 1 - (f2 - f1) * 2.2), 2.2);
            }
        }
        for (let i = 0; i < N * N; i++) {
          const v = Math.min(255, val[i] * 255 * 1.1);
          img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
          img.data[i * 4 + 3] = 255;
        }
        g.putImageData(img, 0, 0);
      }, { repeat: true, linear: true });
    return R.tex[name];
  }

  /* The sea in the surf zone of a landing beach. The depth comes from the ground under the water
     (sand showing through the shallows, green-black further out); a low swell runs up the beach, so
     the waterline itself comes and goes; breakers and their foam where the water shoals, lace at the
     edge, choppy ripples, the sky in the reflections and the sun's glitter. Colours are display
     colours (the sky dome is not tone-mapped either), so reflections match the sky.
     o: shore (z of the mean waterline; the sea lies toward +z), deep, shallow, foam, foamCol, sunDir,
        sunCol, glitter, swell (m), breakReach (m from the shore where waves still break), reach.
     Returns { mesh, at(x, z, t) } — the water level, for things that float. */
  function shallows(world, o = {}) {
    const shore = o.shore == null ? -24 : o.shore;
    const S = world.skyPreset || SKY.overcast;
    const X0 = o.x0 == null ? -320 : o.x0, X1 = o.x1 == null ? 320 : o.x1;
    const Z0 = shore - 60, Z1 = shore + (o.reach || 420);
    const N = 256, DMAX = 12;
    const data = new Uint8Array(N * N * 4);
    const hf = world.height || (() => -DMAX);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = X0 + ((i + 0.5) / N) * (X1 - X0), z = Z0 + ((j + 0.5) / N) * (Z1 - Z0);
        const d = Math.min(DMAX, Math.max(0, -hf(x, z)));
        const k = (j * N + i) * 4;
        data[k] = Math.round(Math.sqrt(d / DMAX) * 255); // finer steps in the shallows
        data[k + 3] = 255;
      }
    const dtex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    dtex.magFilter = dtex.minFilter = THREE.LinearFilter;
    dtex.wrapS = dtex.wrapT = THREE.ClampToEdgeWrapping;
    dtex.needsUpdate = true;
    const depthJS = (x, z) => Math.min(DMAX, Math.max(0, -hf(x, z)));
    const SW = o.swell == null ? 0.14 : o.swell;
    // the swell: two trains running shoreward; smaller where the water is very shallow
    const swellAt = (x, z, t, d) => {
      const a = SW * (0.45 + 0.55 * Math.min(1, Math.max(0, (d - 0.3) / 2.7)));
      return a * (Math.sin(0.2856 * (z - shore) + 1.65 * t + 0.3 * Math.sin(x * 0.01) + (o.phase || 0)) * 0.7 + Math.sin(0.483 * (z * 0.94 + x * 0.34) + 2.2 * t) * 0.3);
    };
    const U = Object.assign(
      {
        uTime: { value: 0 }, uShore: { value: shore }, uSwell: { value: SW },
        uDepth: { value: dtex }, uRect: { value: new THREE.Vector4(X0, Z0, 1 / (X1 - X0), 1 / (Z1 - Z0)) },
        uHor: { value: new THREE.Color(o.hor || S.hor) }, uMid: { value: new THREE.Color(o.mid || S.mid) }, uTop: { value: new THREE.Color(o.top || S.top) },
        uDeep: { value: new THREE.Color(o.deep || '#0b1414') }, uShallow: { value: new THREE.Color(o.shallow || '#4e5446') },
        uFoamCol: { value: new THREE.Color(o.foamCol || '#b4b8b4') }, uFoam: { value: o.foam == null ? 0.8 : o.foam },
        uSunDir: { value: new THREE.Vector3(...(o.sunDir || [0.4, 0.4, -1])).normalize() }, uSunCol: { value: new THREE.Color(o.sunCol || '#fff0d8') },
        uGlitter: { value: o.glitter == null ? 1 : o.glitter }, uBreak: { value: o.breakReach == null ? 60 : o.breakReach },
        uRip: { value: surfTex('ripple') }, uLace: { value: surfTex('lace') },
        uLand: { value: new THREE.Color(o.land || '#2e2a26') }, uLandH: { value: o.landH == null ? 0.06 : o.landH }, uPhase: { value: o.phase || 0 },
      },
      THREE.UniformsLib.fog
    );
    const COMMON = `
      uniform float uTime, uShore, uSwell, uPhase; uniform sampler2D uDepth; uniform vec4 uRect;
      float depthAt(vec2 xz) {
        vec2 uv = (xz - uRect.xy) * uRect.zw;
        if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 12.0;
        float v = texture2D(uDepth, uv).r;
        return v * v * 12.0;
      }
      float swellH(vec3 p, float d) {
        float a = uSwell * (0.45 + 0.55 * clamp((d - 0.3) / 2.7, 0.0, 1.0));
        return a * (sin(0.2856 * (p.z - uShore) + 1.65 * uTime + 0.3 * sin(p.x * 0.01) + uPhase) * 0.7 + sin(0.483 * (p.z * 0.94 + p.x * 0.34) + 2.2 * uTime) * 0.3);
      }`;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      fog: true,
      toneMapped: false,
      uniforms: U,
      vertexShader: `${COMMON}
        varying vec3 vW; varying float vD;
        #include <fog_pars_vertex>
        void main(){
          vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
          float d = depthAt(p.xz);
          p.y += swellH(p, d);
          vW = p; vD = d;
          vec4 mvPosition = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `${COMMON}
        uniform vec3 uHor, uMid, uTop, uDeep, uShallow, uFoamCol, uSunDir, uSunCol; uniform float uFoam, uGlitter, uBreak;
        uniform sampler2D uRip, uLace; uniform vec3 uLand; uniform float uLandH;
        varying vec3 vW; varying float vD;
        #include <fog_pars_fragment>
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        // one train of chop: amplitude a, wavelength L, direction angle th from shoreward
        vec2 chop(vec2 p, float a, float L, float th, float ph, float fade) {
          float k = 6.2831853 / L; vec2 dir = vec2(sin(th), -cos(th));
          float w = sqrt(9.8 * k);
          return dir * (a * k * cos(k * dot(dir, p) + w * uTime + ph)) * fade;
        }
        void main(){
          float d = max(depthAt(vW.xz), 0.0);
          vec3 V = normalize(cameraPosition - vW);
          float dist = length(cameraPosition - vW);
          // choppy surface: fine trains fade out with distance before they can alias
          vec2 p = vW.xz;
          vec2 g = vec2(0.0);
          float calm = 0.35 + 0.65 * smoothstep(0.0, 1.2, d);
          g += chop(p, 0.10, 7.0, 0.25, 0.0, 1.0);
          g += chop(p, 0.06, 4.3, -0.5, 1.3, 1.0 / (1.0 + dist * 0.004));
          g += chop(p, 0.035, 2.6, 0.9, 2.1, 1.0 / (1.0 + dist * 0.01));
          g += chop(p, 0.02, 1.5, -1.2, 0.7, 1.0 / (1.0 + dist * 0.025));
          g += chop(p, 0.012, 0.9, 0.4, 4.2, 1.0 / (1.0 + dist * 0.05));
          g += chop(p, 0.007, 0.55, -0.8, 5.1, 1.0 / (1.0 + dist * 0.1));
          // fine ripples from the tiled normal map, two scales drifting apart
          vec2 r1 = texture2D(uRip, p * 0.19 + vec2(0.013, -0.031) * uTime).xy * 2.0 - 1.0;
          vec2 r2 = texture2D(uRip, p * 0.53 + vec2(-0.027, -0.019) * uTime).xy * 2.0 - 1.0;
          g += (r1 * 0.5 + r2 * 0.38) / (1.0 + dist * 0.012);
          g *= calm;
          vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
          float NV = max(dot(N, V), 0.0);
          float F = 0.02 + 0.98 * pow(1.0 - NV, 5.0);
          vec3 R = reflect(-V, N);
          float ry = max(R.y, 0.0);
          vec3 sky = mix(uHor, uMid, smoothstep(0.0, 0.22, ry));
          sky = mix(sky, uTop, smoothstep(0.22, 0.8, ry));
          // low reflections toward the land show the beach and what stands behind it, dark
          float landH = uLandH * smoothstep(0.1, -0.6, R.z);
          sky = mix(uLand, sky, smoothstep(landH * 0.5, landH * 1.3 + 0.004, ry));
          // the water itself: sand through the shallows, dark green-black where it deepens
          float lit = 0.55 + 0.45 * clamp(uSunDir.y * 2.0, 0.0, 1.0);
          vec3 body = mix(uShallow, uDeep, 1.0 - exp(-d * 0.85)) * lit;
          body *= 0.85 + 0.3 * vn(p * 0.08 + 3.0);
          vec3 col = mix(body, sky, F);
          // glitter of the sun or moon
          float sp = max(dot(R, uSunDir), 0.0);
          col += uSunCol * (pow(sp, 420.0) * 2.5 + pow(sp, 40.0) * 0.12) * uGlitter;
          // breakers: where the swell shoals it spills over in a line of white that runs shoreward
          float ph = 0.2856 * (vW.z - uShore) + 1.65 * uTime + 0.3 * sin(vW.x * 0.01) + uPhase;
          float s1 = sin(ph);
          float brk = smoothstep(1.9, 0.9, d) * smoothstep(0.04, 0.35, d) * (1.0 - smoothstep(uBreak, uBreak + 25.0, vW.z - uShore));
          float ns = vn(vec2(vW.x * 0.35, vW.z * 1.2 + uTime * 0.4)) * 0.6 + vn(vW.xz * 1.6 + vec2(0.0, uTime)) * 0.4;
          // the crest breaks in stretches, not along the whole beach at once
          float crest = smoothstep(0.86, 0.995, s1) * smoothstep(0.42, 0.72, ns + 0.08 * sin(vW.x * 0.05 + ph * 0.3));
          // the whitewater left behind the crest, thinning into streaks
          float trail = smoothstep(0.55, 0.98, sin(ph - 0.75)) * smoothstep(0.5, 0.8, ns) * 0.4;
          float foam = (crest + trail) * brk;
          // lace where the last of each wave runs up the sand
          float edge = smoothstep(0.16, 0.015, d) * (0.55 + 0.45 * (0.5 + 0.5 * s1));
          foam = max(foam, edge * smoothstep(0.4, 0.75, vn(vW.xz * 1.1 + vec2(uTime * 0.3, 0.0)) * 0.65 + vn(vW.xz * 4.0) * 0.35));
          // scattered patches of old foam further out
          foam = max(foam, smoothstep(0.72, 0.9, vn(vW.xz * 0.22 + vec2(0.0, uTime * 0.05)) * vn(vW.xz * 0.9)) * 0.35 * (1.0 - smoothstep(60.0, 260.0, vW.z - uShore)));
          foam = clamp(foam * uFoam * (1.0 - smoothstep(150.0, 600.0, dist)), 0.0, 1.0);
          // the foam is a lace of threads that fills in where it is thick
          float lace = texture2D(uLace, p * 0.16 + vec2(0.0, uTime * 0.02) + g * 0.05).r * 0.65 + texture2D(uLace, p * 0.41 - vec2(uTime * 0.01, 0.0)).r * 0.35;
          // close to the lens the foam must not read as flat paint: it opens into threads and holes
          float nearF = 1.0 - smoothstep(10.0, 60.0, dist);
          float fm = smoothstep(1.0 - foam * (1.0 - 0.3 * nearF), 1.12 - foam * (0.85 - 0.35 * nearF), lace + foam * (0.35 - 0.2 * nearF));
          fm = mix(fm, foam, smoothstep(80.0, 300.0, dist));
          // thick foam is brighter than thin lace; the grain of the surface shades it
          float thick = smoothstep(0.3, 0.95, lace + foam * 0.3);
          vec3 fc = uFoamCol * (0.5 + 0.22 * N.y + 0.2 * thick) * (0.82 + 0.3 * vn(p * 0.9 + g * 2.0)) * lit;
          col = mix(col, fc, fm * (0.9 - 0.15 * nearF));
          foam = fm;
          // the thinnest water at the edge lets the wet sand show
          float a = mix(0.45, 1.0, smoothstep(0.02, 0.45, d));
          a = max(a, foam);
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    // a grid fine near the beach and coarse toward the horizon
    const seg = o.seg || 170, kw = 0.05;
    const gw = (u) => Math.sign(u) * (kw * Math.abs(u) + (1 - kw) * Math.pow(Math.abs(u), 3));
    const cx = o.cx || 0, cz = shore + (o.cz == null ? 30 : o.cz);
    const SX = 4000, SN = 4000, SF = 70;
    const n1 = seg + 1;
    const pos = new Float32Array(n1 * n1 * 3);
    for (let j = 0; j < n1; j++)
      for (let i = 0; i < n1; i++) {
        const u = (i / seg) * 2 - 1, v = (j / seg) * 2 - 1;
        const k = (j * n1 + i) * 3;
        pos[k] = cx + SX * gw(u);
        pos[k + 1] = 0;
        pos[k + 2] = cz + (v < 0 ? SF * (v < 0 ? -Math.pow(-v, 1.2) : 0) : SN * gw(v));
      }
    const idx = [];
    for (let j = 0; j < seg; j++)
      for (let i = 0; i < seg; i++) {
        const a = j * n1 + i, b = a + 1, c = a + n1, e = c + 1;
        idx.push(a, c, b, b, c, e);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    world.scene.add(mesh);
    world.on((t) => (U.uTime.value = t));
    return { mesh, at: (x, z, t) => swellAt(x, z, t, depthJS(x, z)), depth: depthJS };
  }
  W3.shallows = shallows;
  /* a 3-ton army lorry (Opel Blitz, Bedford, ZiS-5 alike): bonnet and wings, a boxy cab with its
     windscreen, a dropside bed under a canvas tilt on bows, dual rear wheels. +x forward, ground y = 0 */
  function truck(color = '#3a3a30') {
    const g = new THREE.Group();
    const M = steel(color, 0.85), D = steel('#0e0e0e', 0.9);
    const Cv = new THREE.MeshStandardMaterial({ color: '#4a4636', roughness: 1, side: THREE.DoubleSide });
    const body = [], dark = [], canvas = [];
    const bx = (list, w, h, d, x, y, z, rz = 0) => {
      const q = new THREE.BoxGeometry(w, h, d);
      if (rz) q.rotateZ(rz);
      q.translate(x, y, z);
      list.push(q);
    };
    bx(dark, 5.5, 0.22, 0.9, -0.2, 0.72, 0); // chassis rails
    bx(body, 1.35, 0.78, 1.05, 2.3, 1.22, 0); // bonnet
    bx(body, 0.5, 0.3, 1.05, 2.25, 1.66, 0, 0.12);
    bx(dark, 0.08, 0.66, 0.9, 3.0, 1.18, 0); // grille
    for (const sd of [-1, 1]) {
      bx(body, 1.25, 0.1, 0.42, 2.35, 1.02, sd * 0.86, -0.08); // front wings
      bx(body, 0.35, 0.1, 0.42, 2.95, 0.84, sd * 0.86, -0.7);
      bx(dark, 0.22, 0.2, 0.2, 3.0, 1.28, sd * 0.62); // lamps
    }
    bx(body, 1.25, 1.3, 1.95, 1.05, 1.72, 0); // cab
    bx(body, 1.35, 0.08, 2.0, 1.05, 2.4, 0); // cab roof
    bx(dark, 0.06, 0.52, 1.7, 1.69, 2.02, 0); // windscreen
    for (const sd of [-1, 1]) bx(dark, 0.62, 0.46, 0.04, 1.05, 2.05, sd * 0.98); // side windows
    bx(body, 3.5, 0.12, 2.2, -1.25, 1.02, 0); // bed floor
    for (const sd of [-1, 1]) bx(body, 3.5, 0.5, 0.07, -1.25, 1.33, sd * 1.08); // dropsides
    bx(body, 0.07, 0.5, 2.2, -3.0, 1.33, 0); // tailgate
    // the tilt: a canvas half-tube over bows, a little slack between them
    const tilt = new THREE.CylinderGeometry(1.1, 1.1, 3.4, 12, 4, true, 0, Math.PI);
    tilt.rotateZ(Math.PI / 2);
    tilt.scale(1, 0.72, 1);
    const tp = tilt.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const x = tp.getX(i), y = tp.getY(i);
      const sag = 0.05 * Math.abs(Math.sin(((x + 1.7) / 3.4) * Math.PI * 4));
      tp.setY(i, y - sag * Math.max(0, y / 0.8));
    }
    tilt.translate(-1.25, 1.55, 0);
    canvas.push(tilt);
    bx(canvas, 0.05, 0.78, 2.18, -2.95, 1.93, 0); // rear flap, rolled half down
    // wheels: singles in front, doubled at the back
    const wheel = (x, z, wd) => {
      const w = new THREE.CylinderGeometry(0.46, 0.46, wd, 14);
      w.rotateX(Math.PI / 2);
      w.translate(x, 0.46, z);
      dark.push(w);
      const hub = new THREE.CylinderGeometry(0.2, 0.2, wd + 0.04, 8);
      hub.rotateX(Math.PI / 2);
      hub.translate(x, 0.46, z);
      body.push(hub);
    };
    for (const sd of [-1, 1]) {
      wheel(2.3, sd * 0.84, 0.26);
      wheel(-1.35, sd * 0.78, 0.5);
    }
    for (const [list, mat] of [[body, M], [dark, D], [canvas, Cv]]) {
      const m = new THREE.Mesh(mergeGeos(list), mat);
      g.add(m);
    }
    return g;
  }
  function fieldGun(color = '#34362e') {
    const g = new THREE.Group();
    const M = steel(color), D = steel('#111', 0.9);
    const b = cyl(0.1, 0.13, 3.6, D, 8);
    b.rotation.z = Math.PI / 2 - 0.35;
    b.position.set(1.2, 1.5, 0);
    g.add(b);
    g.add(box(1.2, 1.1, 1.8, M, 0, 1.0, 0, 0.05)); // shield
    for (const s of [-1, 1]) {
      const w = cyl(0.6, 0.6, 0.18, D, 14);
      w.rotation.x = Math.PI / 2;
      w.position.set(-0.2, 0.6, s * 0.9);
      g.add(w);
      const trail = box(3, 0.18, 0.18, M, -1.8, 0.35, s * 0.45);
      trail.rotation.y = s * 0.25;
      g.add(trail);
    }
    g.userData.barrel = b;
    return g;
  }
  W3.truck = () => (boot(), truck());
  W3.fieldGun = () => (boot(), fieldGun());

  // ------------------------------------------------------------------ battlefield ground
  /* The ground of the battle and landing shots: a height field whose grid is fine near the action
     (under a metre) and coarse toward the horizon, shell craters with thrown-out earth, trenches,
     tank ruts, wet patches that turn glossy, and a tiled detail texture (sampled at two scales so it
     does not visibly repeat) chosen by the kind of ground: snow, mud, grass, steppe, sand, rock,
     rubble, jungle or beach. Snow glints where the light catches it. */
  function tnoise(x, y, P) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const w = (a) => ((a % P) + P) % P;
    const a = hash2(w(ix), w(iy)), b = hash2(w(ix + 1), w(iy)), c = hash2(w(ix), w(iy + 1)), d = hash2(w(ix + 1), w(iy + 1));
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function tfbm(x, y, P, oct) {
    let s = 0, a = 0.5;
    for (let i = 0; i < oct; i++) {
      s += a * tnoise(x, y, P);
      x *= 2;
      y *= 2;
      P *= 2;
      a *= 0.5;
    }
    return s;
  }
  /* detail textures: albedo (linear, mean ≈ 0.5, multiplied by the vertex colour) and relief */
  function groundDetail(kind) {
    const key = 'gd_' + kind;
    if (R.tex[key]) return R.tex[key];
    const S = 512;
    const alb = new Float32Array(S * S * 3), hgt = new Float32Array(S * S);
    const R0 = rng(kind.length * 977 + kind.charCodeAt(0));
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = x / S, v = y / S;
        const i = y * S + x;
        const n1 = tfbm(u * 8, v * 8, 8, 5), n2 = tfbm(u * 32 + 5, v * 32 + 9, 32, 3);
        let a = 0.5, h = n1 * 0.5 + n2 * 0.5, r = 1, g = 1, b = 1;
        if (kind === 'snow') {
          // wind-packed snow: soft drifts and fine sastrugi ripples
          const warp = tfbm(u * 4, v * 4, 4, 3);
          const rip = Math.sin((u * 0.8 + v * 0.3) * TAU * 9 + warp * 14) * Math.sin((u * 0.3 - v * 0.9) * TAU * 5 + warp * 7);
          const rm = Math.max(0, tfbm(u * 6 + 2, v * 6 + 7, 6, 3) - 0.45) * 2;
          h = n1 * 0.7 + rip * 0.035 * rm + n2 * 0.18;
          a = 0.5 + (n1 - 0.5) * 0.16 + rip * 0.006 * rm + (n2 - 0.5) * 0.07;
          b = 1.03;
        } else if (kind === 'mud') {
          const clod = Math.pow(tfbm(u * 64 + 3, v * 64, 64, 2), 3) * 2.2;
          h = n1 * 0.6 + clod * 0.5 + n2 * 0.2;
          a = 0.45 + (n1 - 0.5) * 0.35 + clod * 0.25 + (n2 - 0.5) * 0.15;
          r = 1.04;
          b = 0.94;
        } else if (kind === 'grass' || kind === 'steppe') {
          const blade = hash2(x * 1.7 + 3, y * 0.37 + (kind === 'steppe' ? 0 : x * 0.9)) - 0.5;
          const patch = tfbm(u * 6 + 1, v * 6, 6, 4);
          h = n2 * 0.6 + blade * 0.3;
          a = 0.5 + blade * 0.35 + (patch - 0.5) * 0.3;
          g = kind === 'steppe' ? 1.0 : 1.04;
          b = kind === 'steppe' ? 0.9 : 0.94;
        } else if (kind === 'sand' || kind === 'beach') {
          const wv = tfbm(u * 3, v * 3, 3, 3);
          const rip = Math.sin((u + wv * 0.25) * TAU * 30 + v * 5 + tfbm(u * 8, v * 8, 8, 2) * 3);
          const rm = Math.max(0, tfbm(u * 5 + 3, v * 5, 5, 3) - 0.4) * 1.6;
          h = n1 * 0.45 + (rip * 0.5 + 0.5) * (kind === 'sand' ? 0.22 : 0.1) * rm + n2 * 0.18;
          a = 0.5 + (n1 - 0.5) * 0.16 + rip * (kind === 'sand' ? 0.012 : 0.006) * rm + (hash2(x, y) - 0.5) * 0.08;
        } else if (kind === 'rock') {
          h = n1 * 0.4 + n2 * 0.6;
          a = 0.48 + (n2 - 0.5) * 0.4 + (n1 - 0.5) * 0.2;
        } else if (kind === 'rubble') {
          h = n1 * 0.4 + n2 * 0.4;
          a = 0.5 + (n2 - 0.5) * 0.35;
        } else if (kind === 'jungle') {
          h = n1 * 0.5 + n2 * 0.4;
          a = 0.45 + (n1 - 0.5) * 0.3 + (n2 - 0.5) * 0.2;
          g = 1.02;
        }
        alb[i * 3] = a * r;
        alb[i * 3 + 1] = a * g;
        alb[i * 3 + 2] = a * b;
        hgt[i] = h;
      }
    // painted details: stones, clods, bricks, leaves, footprints (wrapped at the edges)
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d');
    const img = g.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      img.data[i * 4] = Math.max(0, Math.min(255, alb[i * 3] * 255));
      img.data[i * 4 + 1] = Math.max(0, Math.min(255, alb[i * 3 + 1] * 255));
      img.data[i * 4 + 2] = Math.max(0, Math.min(255, alb[i * 3 + 2] * 255));
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const hc = document.createElement('canvas');
    hc.width = hc.height = S;
    const hg = hc.getContext('2d');
    const himg = hg.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      const v = Math.max(0, Math.min(255, hgt[i] * 255));
      himg.data[i * 4] = himg.data[i * 4 + 1] = himg.data[i * 4 + 2] = v;
      himg.data[i * 4 + 3] = 255;
    }
    hg.putImageData(himg, 0, 0);
    const wrap = (fn) => {
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(ox, oy);
    };
    const blob = (x, y, rx, ry, rot, col, hcol) => {
      wrap((ox, oy) => {
        if (x + ox < -rx * 2 || x + ox > S + rx * 2 || y + oy < -rx * 2 || y + oy > S + rx * 2) return;
        g.fillStyle = col;
        g.beginPath();
        g.ellipse(x + ox, y + oy, rx, ry, rot, 0, TAU);
        g.fill();
        if (hcol) {
          hg.fillStyle = hcol;
          hg.beginPath();
          hg.ellipse(x + ox, y + oy, rx, ry, rot, 0, TAU);
          hg.fill();
        }
      });
    };
    if (kind === 'rock' || kind === 'mud' || kind === 'rubble' || kind === 'beach') {
      const n = kind === 'rock' ? 900 : kind === 'rubble' ? 1400 : kind === 'beach' ? 260 : 420;
      for (let i = 0; i < n; i++) {
        const x = R0() * S, y = R0() * S, r = (kind === 'rubble' ? 2 : 1.5) + R0() * (kind === 'rock' ? 7 : 5);
        let c;
        if (kind === 'rubble') {
          const t = R0();
          c = t < 0.35 ? rgb(150, 92, 72) : t < 0.6 ? rgb(170, 165, 155) : t < 0.8 ? rgb(95, 92, 88) : rgb(60, 56, 52);
        } else {
          const v = 70 + R0() * 110;
          c = rgb(v, v * 0.97, v * 0.92);
        }
        blob(x, y, r, r * (0.5 + R0() * 0.5), R0() * TAU, c, rgb(200 + R0() * 55, 200, 200));
        blob(x + r * 0.2, y + r * 0.35, r * 0.9, r * 0.35, 0, 'rgba(0,0,0,0.25)', null);
      }
    }
    if (kind === 'jungle') {
      for (let i = 0; i < 1600; i++) {
        const x = R0() * S, y = R0() * S, l = 4 + R0() * 9;
        const v = 70 + R0() * 90;
        blob(x, y, l, l * 0.35, R0() * TAU, rgb(v, v * 0.95, v * 0.7), rgb(150 + R0() * 60, 0, 0));
      }
    }
    if (kind === 'mud' || kind === 'snow') {
      // boot prints
      for (let i = 0; i < (kind === 'snow' ? 60 : 90); i++) {
        const x = R0() * S, y = R0() * S, a = R0() * TAU;
        blob(x, y, 6, 2.6, a, kind === 'snow' ? 'rgba(90,96,110,0.18)' : 'rgba(0,0,0,0.2)', 'rgba(40,40,40,0.5)');
      }
    }
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.NoColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    const bump = new THREE.CanvasTexture(hc);
    bump.colorSpace = THREE.NoColorSpace;
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.anisotropy = 4;
    return (R.tex[key] = { map, bump });
  }
  W3.groundDetail = (k) => (boot(), groundDetail(k));

  const GROUND = {
    snow: { c: ['#96a0ac', '#848e9c', '#4e4640'], rough: 0.82, tile: 3.2, bump: 0.7 },
    mud: { c: ['#4a4034', '#3a3228', '#221c16'], rough: 0.95, tile: 3, bump: 2.2 },
    grass: { c: ['#44482c', '#343622', '#3a3024'], rough: 0.95, tile: 2.5, bump: 1.2 },
    steppe: { c: ['#6a6244', '#56503a', '#3e3426'], rough: 0.95, tile: 2.5, bump: 1.0 },
    sand: { c: ['#9a8660', '#86744f', '#5e4e36'], rough: 0.92, tile: 3.5, bump: 0.8 },
    beach: { c: ['#8a7a5c', '#6e6048', '#3e3426'], rough: 0.9, tile: 3, bump: 1.2 },
    rock: { c: ['#5a5650', '#46433e', '#2e2a26'], rough: 0.92, tile: 3, bump: 2.0 },
    rubble: { c: ['#6e675e', '#5a544b', '#302a26'], rough: 0.95, tile: 2.2, bump: 2.4 },
    jungle: { c: ['#34301e', '#262416', '#1c1810'], rough: 0.9, tile: 2.5, bump: 1.5 },
  };
  W3.GROUND = GROUND;

  function segDist(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const L2 = dx * dx + dz * dz || 1;
    let t = ((px - ax) * dx + (pz - az) * dz) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - px, qz = az + dz * t - pz;
    return Math.sqrt(qx * qx + qz * qz);
  }
  function polyDist(px, pz, pts) {
    let d = 1e9;
    for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
    return d;
  }

  /* o: kind, base(x,z) height, craters [{x,z,r,d}], trenches [{pts,w,d}], roads [{pts,w}],
        ruts [{pts}], wet (0..1 overall wetness), snowCover (0..1 on non-snow kinds), size, seg, centre */
  function field(world, o = {}) {
    const kind = o.kind || 'mud';
    const G = Object.assign({}, GROUND[kind] || GROUND.mud, o.look || {});
    const cx = o.cx || 0, cz = o.cz == null ? -30 : o.cz;
    const SX = o.sx || 900, SF = o.sf || 900, SN = o.sn || 200;
    const seg = o.seg || 190, kw = o.kw || 0.065;
    const base = o.base || ((x, z) => (fbm(x * 0.012 + 3.7, z * 0.012 - 1.3, 5) - 0.5) * 2 * (o.amp == null ? 2 : o.amp));
    const craters = o.craters || [], trenches = o.trenches || [], roads = o.roads || [], ruts = o.ruts || [], mounds = o.mounds || [];
    const drifts = kind === 'snow' ? (o.drifts == null ? 0.8 : o.drifts) : 0;
    // spatial binning of craters for speed
    const cell = 24, bins = new Map();
    craters.forEach((c, i) => {
      const r = c.r * 2.4;
      for (let gx = Math.floor((c.x - r) / cell); gx <= Math.floor((c.x + r) / cell); gx++)
        for (let gz = Math.floor((c.z - r) / cell); gz <= Math.floor((c.z + r) / cell); gz++) {
          const k = gx + ',' + gz;
          if (!bins.has(k)) bins.set(k, []);
          bins.get(k).push(i);
        }
    });
    const near = (x, z) => bins.get(Math.floor(x / cell) + ',' + Math.floor(z / cell)) || [];
    // info at a point: height and surface attributes (disturbance, scorch, wet, road)
    const info = { h: 0, dist: 0, scorch: 0, wet: 0, road: 0, trench: 0 };
    const sample = (x, z) => {
      let h = base(x, z);
      let dist = 0, scorch = 0, wet = 0, road = 0, tr = 0;
      if (drifts) {
        const dn = fbm(x * 0.05 + 11, z * 0.14 - 3, 3);
        h += Math.pow(Math.max(0, dn - 0.35), 1.6) * 2.2 * drifts;
      }
      for (const R2 of roads) {
        const d = polyDist(x, z, R2.pts);
        const w = R2.w || 6;
        if (d < w) {
          const k = 1 - Math.max(0, (d - w * 0.6) / (w * 0.4));
          h = h * (1 - k * 0.7) - k * 0.08;
          road = Math.max(road, k);
        }
      }
      for (const m of mounds) {
        const dx = x - m.x, dz = z - m.z;
        if (dx > m.r || dx < -m.r) continue;
        if (Math.abs(dx) > m.r || Math.abs(dz) > m.r) continue;
        const q = Math.sqrt(dx * dx + dz * dz) / m.r;
        if (q >= 1) continue;
        h += m.h * Math.pow(1 - q * q, 1.3) * (0.75 + 0.5 * fbm(x * 0.3 + m.x, z * 0.3, 2));
        dist = Math.max(dist, (1 - q) * 0.9);
      }
      for (const c of near(x, z).map((i) => craters[i])) {
        const q = Math.hypot(x - c.x, z - c.z) / c.r;
        if (q > 2.4) continue;
        const d = c.d == null ? c.r * 0.35 : c.d;
        if (q < 1) h -= d * Math.pow(1 - q * q, 1.4);
        h += d * 0.32 * Math.exp(-Math.pow((q - 1.02) / 0.22, 2));
        const ang = Math.atan2(z - c.z, x - c.x);
        const ray = 0.6 + 0.4 * Math.sin(ang * 7 + c.x) * Math.sin(ang * 3 + c.z);
        dist = Math.max(dist, q < 1.15 ? 1 : Math.max(0, 1 - (q - 1.15) / (0.9 * ray + 0.2)));
        if (q < 0.8) scorch = Math.max(scorch, 1 - q / 0.8);
        if (q < 0.55 && c.water) wet = Math.max(wet, 1);
      }
      for (const T2 of trenches) {
        const d = polyDist(x, z, T2.pts);
        const w = (T2.w || 1.3) / 2, dp = T2.d || 1.7;
        if (d < w) {
          h -= dp * (1 - Math.pow(d / w, 6));
          tr = 1;
        } else if (d < w + 2.2) {
          const k = (d - w) / 2.2;
          h += 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (1 - k * 0.3);
          dist = Math.max(dist, 1 - k);
        }
      }
      for (const R3 of ruts) {
        const d = polyDist(x, z, R3.pts);
        const g = Math.abs(d - (R3.gauge || 1.35));
        if (g < 0.45) {
          h -= 0.1 * (1 - g / 0.45);
          dist = Math.max(dist, 0.6 * (1 - g / 0.45));
          if (kind === 'mud' || o.wet) wet = Math.max(wet, 0.8 * (1 - g / 0.45));
        }
      }
      info.h = h;
      info.dist = dist;
      info.scorch = scorch;
      info.wet = wet;
      info.road = road;
      info.trench = tr;
      return info;
    };
    const height = (x, z) => sample(x, z).h;
    // warped grid: fine at the centre, coarse at the edges
    const gw = (u) => Math.sign(u) * (kw * Math.abs(u) + (1 - kw) * Math.pow(Math.abs(u), 3));
    const n1 = seg + 1;
    const pos = new Float32Array(n1 * n1 * 3), colA = new Float32Array(n1 * n1 * 3), uvA = new Float32Array(n1 * n1 * 2), wetA = new Float32Array(n1 * n1);
    const c0 = new THREE.Color(G.c[0]), c1 = new THREE.Color(G.c[1]), cD = new THREE.Color(G.c[2]);
    const scorchC = new THREE.Color(o.scorch || (kind === 'snow' ? '#1e1a16' : '#262220'));
    const roadC = new THREE.Color(o.roadColor || (kind === 'snow' ? '#6a6c70' : kind === 'sand' ? '#7a6a50' : '#3a3228'));
    const snowC = new THREE.Color('#8a94a2');
    const tmp = new THREE.Color();
    const wetBase = o.wet || 0;
    for (let j = 0; j < n1; j++)
      for (let i = 0; i < n1; i++) {
        const u = (i / seg) * 2 - 1, v = (j / seg) * 2 - 1;
        const x = cx + SX * gw(u);
        const z = cz + (v < 0 ? SF : SN) * gw(v);
        const I = sample(x, z);
        const k = j * n1 + i;
        pos[k * 3] = x;
        pos[k * 3 + 1] = I.h;
        pos[k * 3 + 2] = z;
        uvA[k * 2] = x / G.tile;
        uvA[k * 2 + 1] = z / G.tile;
        const nz = fbm(x * 0.035 + 11, z * 0.035 - 7, 3);
        tmp.copy(c0).lerp(c1, Math.min(1, Math.max(0, nz * 1.5 - 0.25)));
        if (o.snowCover) {
          const sc = Math.min(1, Math.max(0, (fbm(x * 0.02 + 4, z * 0.02, 4) - (1 - o.snowCover)) * 3));
          tmp.lerp(snowC, sc * (1 - I.dist * 0.8));
        }
        if (o.tint) {
          // a second cover the caller lays over parts of the ground (grass on a bluff above the sand)
          const r = o.tint(x, z, I.h);
          if (r) tmp.lerp(r[0], r[1]);
        }
        if (I.road) tmp.lerp(roadC, I.road * 0.8);
        if (I.dist) tmp.lerp(cD, I.dist * (0.55 + 0.45 * fbm(x * 0.4, z * 0.4, 2)));
        if (I.scorch) tmp.lerp(scorchC, I.scorch * 0.7);
        if (I.trench) tmp.lerp(cD, 0.8).multiplyScalar(0.7);
        colA[k * 3] = tmp.r;
        colA[k * 3 + 1] = tmp.g;
        colA[k * 3 + 2] = tmp.b;
        const wn = wetBase ? Math.max(0, fbm(x * 0.05 - 3, z * 0.05 + 8, 3) - (1 - wetBase)) * 2 : 0;
        wetA[k] = Math.min(1, Math.max(I.wet, wn, I.scorch * (o.wet ? 0.8 : 0)));
      }
    const idx = [];
    for (let j = 0; j < seg; j++)
      for (let i = 0; i < seg; i++) {
        const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colA, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvA, 2));
    geo.setAttribute('aWet', new THREE.BufferAttribute(wetA, 1));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const D = groundDetail(kind);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: D.map, bumpMap: D.bump, bumpScale: G.bump * (o.bump || 1), roughness: G.rough, metalness: 0 });
    const U = { uTile2: { value: 0.061 }, uSnow: { value: kind === 'snow' || o.snowCover ? 1 : 0 }, uWetCol: { value: new THREE.Color(o.wetTint || '#6a7078') } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aWet; varying float vWet; varying vec3 vFW;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWet = aWet; vFW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTile2; uniform float uSnow; uniform vec3 uWetCol; varying float vWet; varying vec3 vFW;\nfloat gh2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            float fd = smoothstep(40.0, 220.0, length(vFW - cameraPosition));
            vec3 d2 = texture2D(map, vFW.xz * uTile2 + vec2(0.37, 0.71)).rgb;
            diffuseColor.rgb *= 2.0;
            diffuseColor.rgb *= mix(d2 * 2.0, vec3(1.0), 0.35 + 0.4 * fd);
          }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.16, vWet);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.55 * uWetCol, vWet * 0.8);`
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          // dry sand and earth scatter a low sun instead of mirroring it into a glare
          reflectedLight.directSpecular *= mix(uSnow > 0.5 ? 0.6 : 0.3, 1.0, vWet);
          if (uSnow > 0.5) {
            // glints: a few crystals catch the key light, depending on where the eye is
            vec3 Vw = normalize(cameraPosition - vFW);
            vec2 cellc = floor(vFW.xz * 22.0);
            float hh = gh2(cellc);
            float hv = gh2(cellc + floor(Vw.xz * 7.0 + Vw.y * 11.0) * 17.0);
            vec2 f = fract(vFW.xz * 22.0) - vec2(gh2(cellc + 3.1), gh2(cellc + 7.7));
            float dot0 = smoothstep(0.2, 0.05, length(f));
            float g = step(0.965, hh) * step(0.55, hv) * dot0 * (1.0 - smoothstep(12.0, 45.0, length(cameraPosition - vFW)));
            #if NUM_DIR_LIGHTS > 0
              reflectedLight.directSpecular += g * directionalLights[0].color * 0.9;
            #endif
          }`
        );
    };
    mat.customProgramCacheKey = () => 'field1';
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    world.scene.add(mesh);
    world.height = height;
    world.groundAt = sample;
    world.ground = { kind, mesh, G };
    return mesh;
  }
  W3.field = field;

  /* crater list for a battlefield: fresh and old shell holes, some filled with water */
  W3.craterField = function (seed, o = {}) {
    const R0 = rng(seed);
    const out = [];
    const n = o.count || 40;
    for (let i = 0; i < n * 3 && out.length < n; i++) {
      const x = (o.x0 == null ? -120 : o.x0) + R0() * ((o.x1 == null ? 120 : o.x1) - (o.x0 == null ? -120 : o.x0));
      const z = (o.z0 == null ? -200 : o.z0) + R0() * ((o.z1 == null ? -10 : o.z1) - (o.z0 == null ? -200 : o.z0));
      if (o.avoid && o.avoid(x, z)) continue;
      const big = R0() < (o.big || 0.15);
      const r = big ? 4 + R0() * 4 : 1.4 + R0() * 2.4;
      out.push({ x, z, r, d: r * (0.3 + R0() * 0.15), water: o.water ? R0() < o.water : false });
    }
    return out;
  };

  /* standing water: flat pools with a sky reflection (shell holes, puddles, rivers).
     list: [{x, z, r, y, sx, sz, rot}] or a single rectangle with o.rect = [x, z, w, d] */
  function water(world, list, o = {}) {
    const S = world.skyPreset || SKY.overcast;
    const U = Object.assign(
      {
        uHor: { value: new THREE.Color(o.hor || S.hor) },
        uMid: { value: new THREE.Color(o.mid || S.mid) },
        uTop: { value: new THREE.Color(o.top || S.top) },
        uDeep: { value: new THREE.Color(o.deep || '#0b0c0c') },
        uSun: { value: new THREE.Color(o.sunCol || S.sun || S.glow || '#9aa0a8') },
        uSunDir: { value: new THREE.Vector3(...(o.sunDir || [0.3, 0.12, -1])).normalize() },
        uTime: { value: 0 },
        uRain: { value: o.rain ? 1 : 0 },
        uFlow: { value: new THREE.Vector2(...(o.flow || [0, 0])) },
        uBright: { value: o.bright == null ? 1 : o.bright },
      },
      THREE.UniformsLib.fog
    );
    const mat = new THREE.ShaderMaterial({
      fog: true,
      transparent: !!o.soft,
      depthWrite: true,
      uniforms: U,
      vertexShader: `varying vec3 vW; varying vec2 vUv;
        #include <fog_pars_vertex>
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform vec3 uHor, uMid, uTop, uDeep, uSun, uSunDir; uniform float uTime, uRain, uBright; uniform vec2 uFlow;
        varying vec3 vW; varying vec2 vUv;
        #include <fog_pars_fragment>
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          vec2 q = vW.xz * 1.3 + uFlow * uTime;
          vec3 N = normalize(vec3((vn(q) - 0.5) * 0.08 + (vn(q * 3.7 + 9.0) - 0.5) * 0.04, 1.0, (vn(q + 5.3) - 0.5) * 0.08 + (vn(q * 3.7 + 2.0) - 0.5) * 0.04));
          if (uRain > 0.5) {
            // expanding rings of rain drops
            vec2 c = floor(vW.xz * 2.0); vec2 f = fract(vW.xz * 2.0) - 0.5;
            float ph = fract(uTime * 1.3 + h2(c) * 7.0);
            float ring = sin((length(f) - ph * 0.5) * 60.0) * smoothstep(0.5, 0.0, abs(length(f) - ph * 0.5) * 8.0) * (1.0 - ph);
            N = normalize(N + vec3(f.x, 0.0, f.y) * ring * 0.4);
          }
          float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 Rv = reflect(-V, N);
          vec3 sky = mix(uHor, uMid, smoothstep(0.0, 0.2, Rv.y));
          sky = mix(sky, uTop, smoothstep(0.2, 0.7, Rv.y));
          float s = max(dot(Rv, uSunDir), 0.0);
          sky += uSun * (pow(s, 300.0) * 2.0 + pow(s, 20.0) * 0.25);
          vec3 col = mix(uDeep, sky * uBright, fres);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const meshes = [];
    if (o.rect) {
      const [x, z, w, d] = o.rect;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 1, 1), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, o.y || 0, z);
      world.scene.add(m);
      meshes.push(m);
    }
    if (list && list.length) {
      // irregular pools merged into one mesh
      const P = [], I = [], UV = [];
      for (const p of list) {
        const seg = 14, base = P.length / 3;
        P.push(p.x, p.y, p.z);
        UV.push(0.5, 0.5);
        for (let k = 0; k <= seg; k++) {
          const a = (k / seg) * TAU;
          const rr = p.r * (0.75 + 0.35 * hash(k * 3.1 + p.x * 0.7 + p.z));
          P.push(p.x + Math.cos(a) * rr * (p.sx || 1), p.y, p.z + Math.sin(a) * rr * (p.sz || 1));
          UV.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
          if (k > 0) I.push(base, base + k + 1, base + k);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      g.setIndex(I);
      const m = new THREE.Mesh(g, mat);
      world.scene.add(m);
      meshes.push(m);
    }
    world.on((t) => (U.uTime.value = t));
    return { mat, meshes };
  }
  W3.water = water;

  /* instanced low plants on crossed cards: grass tufts, dry stalks through snow, scrub */
  function tufts(world, o = {}) {
    const n = o.count || 1500;
    const R0 = rng(o.seed || 5);
    const tex = foliageTex(o.straw ? 'grassStraw' : o.dry ? 'grassDry' : 'grass');
    const b = new GB();
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      const sv = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      upCard(b, new THREE.Vector3(0, 0.5, 0), sv, _up(), 0.5, 0.5, { normal: () => new THREE.Vector3(0, 1, 0), color: (t, q) => 0.45 + 0.55 * q.y, lowShade: 1 });
    }
    const geo = b.geo();
    const mat = foliageMat(tex, { alphaTest: 0.35, sway: 0.6, trans: 0.06, color: o.color || '#ffffff', spec: 0 });
    const list = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const col = new THREE.Color();
    for (let i = 0; i < n * 3 && list.length < n; i++) {
      const x = (o.x0 == null ? -60 : o.x0) + R0() * ((o.x1 == null ? 60 : o.x1) - (o.x0 == null ? -60 : o.x0));
      const z = (o.z0 == null ? -80 : o.z0) + R0() * ((o.z1 == null ? 5 : o.z1) - (o.z0 == null ? -80 : o.z0));
      const r1 = R0(), r2 = R0(), r3 = R0();
      if (o.avoid && o.avoid(x, z)) continue;
      if (fbm(x * 0.06 + 3, z * 0.06, 3) < 1 - (o.density == null ? 0.7 : o.density)) continue;
      if (world.groundAt) {
        const I = world.groundAt(x, z);
        if (I.dist > 0.5 || I.road > 0.3 || I.trench) continue;
      }
      const sc = (o.size || 0.7) * (0.5 + r1 * 0.9);
      p.set(x, world.height ? world.height(x, z) - 0.05 : 0, z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r2 * TAU);
      s.set(sc * (0.8 + r3 * 0.6), sc, sc * (0.8 + r3 * 0.6));
      m.compose(p, q, s);
      const v = 0.75 + r3 * 0.45;
      col.setRGB(v, v * (0.96 + r1 * 0.08), v * 0.95);
      list.push({ m: m.clone(), c: col.clone() });
    }
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => {
      im.setMatrixAt(i, it.m);
      im.setColorAt(i, it.c);
    });
    im.receiveShadow = true;
    im.castShadow = false;
    world.scene.add(im);
    const U = mat.userData.uniforms;
    world.on((t) => (U.uTime.value = t));
    return im;
  }
  W3.tufts = tufts;

  /* battlefield litter: stones and clods, planks, crates, jerrycans, drums, helmets, shell cases.
     o: {x0,x1,z0,z1, count, kinds:{stones, planks, crates, cans, drums, helmets, shells}, color} */
  function debris(world, o = {}) {
    const R0 = rng(o.seed || 9);
    const K = Object.assign({ stones: 300, planks: 14, crates: 8, cans: 10, drums: 6, helmets: 6, shells: 40 }, o.kinds || {});
    const area = () => [(o.x0 == null ? -50 : o.x0) + R0() * ((o.x1 == null ? 50 : o.x1) - (o.x0 == null ? -50 : o.x0)), (o.z0 == null ? -70 : o.z0) + R0() * ((o.z1 == null ? 0 : o.z1) - (o.z0 == null ? -70 : o.z0))];
    const place = (geo, mat, n, fn) => {
      if (!n) return;
      const im = new THREE.InstancedMesh(geo, mat, n);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        let [x, z] = area();
        if (o.near && R0() < 0.6) {
          // gather near craters and the foreground
          const t = o.near[Math.floor(R0() * o.near.length)];
          const a = R0() * TAU, r = t.r * (0.8 + R0() * 1.4);
          x = t.x + Math.cos(a) * r;
          z = t.z + Math.sin(a) * r;
        }
        const r = fn(i, e, s, c);
        p.set(x, (world.height ? world.height(x, z) : 0) + (r || 0) * s.y, z);
        q.setFromEuler(e);
        m.compose(p, q, s);
        im.setMatrixAt(i, m);
        im.setColorAt(i, c);
      }
      im.castShadow = geo.type !== 'OctahedronGeometry' && geo.type !== 'CylinderGeometry';
      im.receiveShadow = true;
      world.scene.add(im);
    };
    const stoneCol = new THREE.Color(o.stone || '#5a534a');
    const white = '#ffffff';
    place(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: white, roughness: 1, flatShading: true }), K.stones, (i, e, s, c) => {
      const sc = 0.3 + Math.pow(R0(), 2) * 2.2;
      s.set(sc * (0.8 + R0() * 0.6), sc * 0.55, sc);
      e.set(R0() * 3, R0() * 3, R0() * 3);
      c.copy(stoneCol).multiplyScalar(0.65 + R0() * 0.6);
      return 0.05;
    });
    const wood = new THREE.MeshStandardMaterial({ color: white, roughness: 0.95 });
    place(new THREE.BoxGeometry(2.2, 0.05, 0.2), wood, K.planks, (i, e, s, c) => {
      s.set(0.5 + R0() * 0.9, 1, 1);
      e.set((R0() - 0.5) * 0.3, R0() * TAU, (R0() - 0.5) * 0.4);
      c.set('#4a3c2c').multiplyScalar(0.6 + R0() * 0.5);
      return 0.03;
    });
    place(new THREE.BoxGeometry(0.9, 0.36, 0.45), wood, K.crates, (i, e, s, c) => {
      s.set(1, 1, 1);
      e.set(0, R0() * TAU, R0() < 0.3 ? Math.PI / 2 : 0);
      c.set('#3e3a2a').multiplyScalar(0.6 + R0() * 0.5);
      return 0.18;
    });
    const metal = new THREE.MeshStandardMaterial({ color: white, roughness: 0.6, metalness: 0.5 });
    place(new THREE.BoxGeometry(0.35, 0.47, 0.16), metal, K.cans, (i, e, s, c) => {
      s.set(1, 1, 1);
      e.set(R0() < 0.5 ? Math.PI / 2 : 0, R0() * TAU, 0);
      c.set(o.canCol || '#3a3e30').multiplyScalar(0.6 + R0() * 0.5);
      return 0.12;
    });
    place(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 12), metal, K.drums, (i, e, s, c) => {
      s.set(1, 1, 1);
      const lying = R0() < 0.5;
      e.set(lying ? Math.PI / 2 : 0, R0() * TAU, 0);
      c.set(R0() < 0.5 ? '#2e3028' : '#4a3a2a').multiplyScalar(0.5 + R0() * 0.5);
      return lying ? 0.29 : 0.44;
    });
    place(new THREE.SphereGeometry(0.15, 10, 5, 0, TAU, 0, Math.PI / 2), metal, K.helmets, (i, e, s, c) => {
      s.set(1.05, 0.8, 1.2);
      e.set((R0() - 0.5) * 0.8, R0() * TAU, (R0() - 0.5) * 0.8);
      c.set(o.helmetCol || '#3a3e34').multiplyScalar(0.7 + R0() * 0.3);
      return 0;
    });
    place(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 6), new THREE.MeshStandardMaterial({ color: white, roughness: 0.35, metalness: 0.9 }), K.shells, (i, e, s, c) => {
      s.set(1, 1, 1);
      e.set(Math.PI / 2, R0() * TAU, 0);
      c.set('#8a6a3a').multiplyScalar(0.7 + R0() * 0.4);
      return 0.04;
    });
  }
  W3.debris = debris;

  /* barbed wire: posts with sagging strands and concertina coils, drawn as fine lines
     lines: [{pts: [[x,z],...], h (post height), strands, coil}] */
  function wire(world, lines, o = {}) {
    const P = [];
    const posts = [];
    const H = (x, z) => (world.height ? world.height(x, z) : 0);
    for (const L of lines) {
      const pts = L.pts;
      const h = L.h || 1.1, ns = L.strands == null ? 4 : L.strands;
      let prev = null;
      for (let i = 0; i < pts.length; i++) {
        const [x, z] = pts[i];
        const lean = (hash(x * 3.1 + z) - 0.5) * 0.3;
        const top = [x + lean * 0.3, H(x, z) + h * (0.85 + hash(x + z * 1.7) * 0.25), z];
        posts.push({ x, z, y: H(x, z), h: top[1] - H(x, z), lean });
        if (prev) {
          for (let k = 0; k < ns; k++) {
            const f = (k + 1) / (ns + 0.2);
            const ya = prev[1] - (prev[1] - prev[3]) * (1 - f), yb = top[1] - (top[1] - H(x, z)) * (1 - f);
            const seg = 8;
            for (let sgi = 0; sgi < seg; sgi++) {
              const t0 = sgi / seg, t1 = (sgi + 1) / seg;
              const sag0 = Math.sin(Math.PI * t0) * 0.12, sag1 = Math.sin(Math.PI * t1) * 0.12;
              P.push(prev[0] + (top[0] - prev[0]) * t0, ya + (yb - ya) * t0 - sag0, prev[2] + (z - prev[2]) * t0);
              P.push(prev[0] + (top[0] - prev[0]) * t1, ya + (yb - ya) * t1 - sag1, prev[2] + (z - prev[2]) * t1);
            }
            // barbs
            for (let bi = 0; bi < 10; bi++) {
              const t = (bi + 0.5) / 10;
              const bx = prev[0] + (top[0] - prev[0]) * t, by = ya + (yb - ya) * t - Math.sin(Math.PI * t) * 0.12, bz = prev[2] + (z - prev[2]) * t;
              P.push(bx - 0.03, by - 0.03, bz, bx + 0.03, by + 0.03, bz + 0.02);
            }
          }
        }
        prev = [top[0], top[1], z, H(x, z)];
      }
      if (L.coil) {
        // concertina coil along the line, at the foot of the posts
        const r = L.coil === true ? 0.45 : L.coil;
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
          const len = Math.hypot(bx - ax, bz - az);
          const turns = Math.floor(len / 0.35);
          const dx = (bx - ax) / len, dz = (bz - az) / len;
          const steps = turns * 10;
          let last = null;
          for (let k = 0; k <= steps; k++) {
            const t = k / steps, a = (k / 10) * TAU;
            const along = t * len;
            const px = ax + dx * along + -dz * Math.cos(a) * r, pz = az + dz * along + dx * Math.cos(a) * r;
            const py = H(px, pz) + r + Math.sin(a) * r * 0.95;
            if (last) P.push(last[0], last[1], last[2], px, py, pz);
            last = [px, py, pz];
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const lm = new THREE.LineBasicMaterial({ color: o.color || '#0c0b0a', transparent: true, opacity: o.opacity || 0.85, fog: true });
    const lines3 = new THREE.LineSegments(g, lm);
    world.scene.add(lines3);
    // posts: thin stakes (iron pickets or timber)
    if (posts.length) {
      const pg = new THREE.CylinderGeometry(0.035, 0.05, 1, 5);
      pg.translate(0, 0.5, 0);
      const im = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: o.postColor || '#2a241e', roughness: 0.9 }), posts.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
      posts.forEach((pp, i) => {
        q.setFromEuler(new THREE.Euler(0, 0, pp.lean));
        s.set(1, pp.h + 0.2, 1);
        p.set(pp.x, pp.y - 0.2, pp.z);
        m.compose(p, q, s);
        im.setMatrixAt(i, m);
      });
      im.castShadow = im.receiveShadow = true;
      world.scene.add(im);
    }
    return lines3;
  }
  W3.wire = wire;

  /* tank tracks: two treaded bands pressed into the ground along a path [[x,z],...] */
  function ruts(world, paths, o = {}) {
    const tex =
      R.tex.tread ||
      (R.tex.tread = canvasTex(
        64,
        256,
        (g, w, h) => {
          g.clearRect(0, 0, w, h);
          for (let y = 0; y < h; y += 16) {
            g.fillStyle = 'rgba(0,0,0,0.75)';
            g.fillRect(4, y, w - 8, 9);
            g.fillStyle = 'rgba(0,0,0,0.35)';
            g.fillRect(0, y + 9, w, 7);
          }
        },
        { repeat: true }
      ));
    const P = [], UV = [], I = [];
    for (const path of paths) {
      const gauge = path.gauge || 1.35, wdt = path.w || 0.55;
      for (const side of [-1, 1]) {
        let vlen = 0;
        const base = P.length / 3;
        const pts = path.pts;
        for (let i = 0; i < pts.length; i++) {
          const [x, z] = pts[i];
          const [nx, nz] = i < pts.length - 1 ? pts[i + 1] : pts[i];
          const [px, pz] = i > 0 ? pts[i - 1] : pts[i];
          let dx = nx - px, dz = nz - pz;
          const l = Math.hypot(dx, dz) || 1;
          dx /= l;
          dz /= l;
          if (i > 0) vlen += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
          for (const e of [-1, 1]) {
            const ox = x + -dz * (side * gauge + e * wdt * 0.5), oz = z + dx * (side * gauge + e * wdt * 0.5);
            P.push(ox, (world.height ? world.height(ox, oz) : 0) + 0.03, oz);
            UV.push(e < 0 ? 0 : 1, vlen / 1.6);
          }
          if (i > 0) {
            const a = base + (i - 1) * 2;
            I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: o.color || '#ffffff', transparent: true, opacity: o.opacity || 0.55, depthWrite: false, roughness: o.wet ? 0.3 : 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.renderOrder = 1;
    world.scene.add(m);
    return m;
  }
  W3.ruts = ruts;

  // ------------------------------------------------------------------ mountain ranges
  /* Ranges behind the battlefield: a ridged height field rising out of the plain, shaded by slope
     and height (rock with strata on the steep faces, scrub on the gentle ones, snow above a ragged
     snow line and only where it can lie), with their own aerial haze so they stay readable at
     kilometres while the scene fog keeps the foreground murky.
     o: z0, z1 (near and far edge), x0, x1, height, rise (m over which the foothills rise), seed,
        snowLine (m, null = none), rock, rock2, veg, snow colours, haze, hazeDensity, peaks [{x,z,h,r}] */
  function ridged(x, z, oct) {
    let s = 0, a = 0.5, w = 1, f = 1;
    for (let i = 0; i < oct; i++) {
      let n = 1 - Math.abs(vnoise(x * f, z * f) * 2 - 1);
      n = n * n * w;
      w = Math.min(1, n * 2);
      s += n * a;
      a *= 0.5;
      f *= 2.02;
    }
    return s;
  }
  function mountains(world, o = {}) {
    const x0 = o.x0 == null ? -2600 : o.x0, x1 = o.x1 == null ? 2600 : o.x1;
    const z0 = o.z0 == null ? -520 : o.z0, z1 = o.z1 == null ? -2800 : o.z1;
    const Hm = o.height || 420, rise = o.rise || 600, seed = o.seed || 1;
    const fr = o.freq || 0.0011;
    const peaks = o.peaks || [];
    const hfun = (x, z) => {
      const d = z0 - z;
      const k = Math.min(1, Math.max(0, d / rise));
      const e = k * k * (3 - 2 * k);
      const wx = x + fbm(x * 0.0007 + seed, z * 0.0007, 3) * 500;
      const wz = z + fbm(x * 0.0009 - 4, z * 0.0009 + seed, 3) * 300;
      let h = Hm * e * (0.14 + 0.86 * ridged(wx * fr + seed * 3.1, wz * fr * 1.3 - seed, 8));
      // gullies and crags
      h += (ridged(wx * 0.006 + 1.7, wz * 0.006, 4) - 0.35) * 38 * e + (fbm(x * 0.02, z * 0.02, 3) - 0.5) * 10 * e;
      for (const p of peaks) {
        const r = Math.hypot(x - p.x, (z - p.z) * (p.sz || 1));
        h += p.h * e * Math.exp(-Math.pow(r / p.r, p.pow || 1.6)) * (0.85 + 0.3 * ridged(x * 0.004 + 7, z * 0.004, 4));
      }
      return h + (o.base || 0);
    };
    const nx = o.segX || 340, nz = o.segZ || 120;
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
    for (let j = 0; j <= nz; j++) {
      const v = j / nz;
      const z = z0 + (z1 - z0) * Math.pow(v, 1.6);
      for (let i = 0; i <= nx; i++) {
        const x = x0 + ((x1 - x0) * i) / nx;
        const k = (j * (nx + 1) + i) * 3;
        pos[k] = x;
        pos[k + 1] = hfun(x, z);
        pos[k + 2] = z;
      }
    }
    const idx = [];
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    // cavity: how far a vertex lies below its neighbours (gullies darken, crests catch light)
    const cav = new Float32Array((nx + 1) * (nz + 1) * 3);
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const k = j * (nx + 1) + i;
        const hy = pos[k * 3 + 1];
        let sum = 0, c = 0;
        for (const [di, dj] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]]) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii > nx || jj > nz) continue;
          sum += pos[(jj * (nx + 1) + ii) * 3 + 1];
          c++;
        }
        const d = hy - sum / Math.max(1, c);
        const v = Math.max(0.45, Math.min(1.15, 0.9 + d * 0.025));
        cav[k * 3] = cav[k * 3 + 1] = cav[k * 3 + 2] = v;
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cav, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const U = {
      uRock: { value: new THREE.Color(o.rock || '#948c80') },
      uRock2: { value: new THREE.Color(o.rock2 || '#5e5850') },
      uVeg: { value: new THREE.Color(o.veg || '#4a4a36') },
      uSnowC: { value: new THREE.Color(o.snow || '#9aa4b0') },
      uSnowLine: { value: o.snowLine == null ? 1e5 : o.snowLine },
      uVegLine: { value: o.vegLine == null ? 250 : o.vegLine },
      uVegAmt: { value: o.vegAmt == null ? 0.6 : o.vegAmt },
      uHaze: { value: new THREE.Color().setStyle(o.haze || '#6a7480', THREE.LinearSRGBColorSpace) },
      uHazeD: { value: o.hazeDensity == null ? 0.00045 : o.hazeDensity },
      uHazeMax: { value: o.hazeMax == null ? 0.85 : o.hazeMax },
    };
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0, fog: false, vertexColors: true });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMW; varying vec3 vMN;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMW = (modelMatrix * vec4(transformed, 1.0)).xyz; vMN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uRock, uRock2, uVeg, uSnowC, uHaze; uniform float uSnowLine, uVegLine, uVegAmt, uHazeD, uHazeMax;
          varying vec3 vMW; varying vec3 vMN;
          float mh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
          float mn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mh(i),mh(i+vec2(1,0)),f.x), mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x), f.y); }
          float mf(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*mn(p); p*=2.03; a*=0.5; } return s; }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            vec3 N = normalize(vMN);
            float slope = 1.0 - N.y;
            float n1 = mf(vMW.xz * 0.012), n2 = mf(vMW.xz * 0.07 + 3.0);
            // strata across the steep faces
            float strata = mn(vec2(vMW.y * 0.09 + n1 * 3.0, vMW.x * 0.002));
            vec3 rock = mix(uRock2, uRock, clamp((strata - 0.5) * 1.6 * smoothstep(0.25, 0.6, slope) + n1 * 0.9 + (n2 - 0.5) * 0.6 - 0.1, 0.0, 1.0));
            rock *= 0.72 + 0.5 * mn(vMW.xz * 0.35 + vMW.y * 0.2) * mn(vMW.xz * 0.05 - vMW.y * 0.03);
            float veg = uVegAmt * smoothstep(0.55, 0.25, slope) * smoothstep(uVegLine + 60.0, uVegLine - 60.0, vMW.y + n1 * 90.0) * smoothstep(0.35, 0.6, n2 + n1 * 0.4);
            vec3 col = mix(rock, uVeg * (0.7 + 0.5 * n2), veg);
            float sl = uSnowLine + (n1 - 0.5) * 160.0 + (n2 - 0.5) * 40.0;
            float snow = smoothstep(sl - 10.0, sl + 30.0, vMW.y) * smoothstep(0.72, 0.42, slope + (n2 - 0.5) * 0.25);
            col = mix(col, uSnowC * (0.9 + 0.15 * n2), snow);
            diffuseColor.rgb *= col;
          }`
        )
        .replace(
          '#include <fog_fragment>',
          `{
            float d = length(vMW - cameraPosition);
            float hz = min(uHazeMax, 1.0 - exp(-d * uHazeD));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, hz);
          }`
        );
    };
    mat.customProgramCacheKey = () => 'mountains1';
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    world.scene.add(mesh);
    mesh.userData.height = hfun;
    return mesh;
  }
  W3.mountains = mountains;
  W3.ridged = ridged;

  /* a large pale monastery on a hilltop (Monte Cassino): long wings round courtyards, rows of
     small windows, a basilica with a dome; seen from kilometres away */
  function monastery(o = {}) {
    const g = new THREE.Group();
    const M = new THREE.MeshStandardMaterial({ color: o.color || '#b8b0a2', roughness: 0.95 });
    const Wm = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 1 });
    const L = o.len || 200, D = o.depth || 100, Hh = o.h || 22;
    const walls = [
      [0, -D / 2, L, 12],
      [0, D / 2, L, 12],
      [-L / 2, 0, 12, D],
      [L / 2, 0, 12, D],
      [0, 0, 10, D],
      [-L / 4, 0, 10, D * 0.9],
      [L / 4, 0, 10, D * 0.9],
    ];
    if (o.ruined) {
      // after the bombing: the wings broken into stumps of wall of every height, roofs gone
      const R0 = rng(o.seed || 7);
      const parts = [];
      for (const [x, z, w, d] of walls) {
        const along = w >= d, len = along ? w : d;
        const n = Math.max(2, Math.round(len / 14));
        for (let i = 0; i < n; i++) {
          if (R0() < 0.12) continue;
          const f = Math.pow(R0(), 0.7);
          const h = Hh * (0.3 + 0.75 * f);
          const c = -len / 2 + (i + 0.5) * (len / n);
          const sw = (len / n) * (0.75 + R0() * 0.3);
          const gx = along ? x + c : x, gz = along ? z : z + c;
          const bg = new THREE.BoxGeometry(along ? sw : w, h, along ? d : sw);
          bg.translate(gx, h / 2, gz);
          parts.push(bg);
          // a jagged top: a smaller block on part of the stump
          if (R0() < 0.6) {
            const h2 = Hh * 0.2 * R0();
            const b2 = new THREE.BoxGeometry((along ? sw : w) * (0.3 + R0() * 0.4), h2, (along ? d : sw) * (0.5 + R0() * 0.5));
            b2.translate(gx + (R0() - 0.5) * sw * 0.4, h + h2 / 2, gz);
            parts.push(b2);
          }
        }
      }
      g.add(new THREE.Mesh(mergeGeos(parts), M));
    } else {
      for (const [x, z, w, d] of walls) {
        const b = box(w, Hh, d, M, x, Hh / 2, z);
        g.add(b);
      }
      // roofs
      for (const [x, z, w, d] of walls) {
        const r = box(w + 1, 2.5, d + 1, new THREE.MeshStandardMaterial({ color: '#6a5a4c', roughness: 1 }), x, Hh + 1.25, z);
        g.add(r);
      }
    }
    // rows of small windows on the long front (facing +z)
    const win = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 3, 0.4), Wm, 3 * 40);
    let k = 0;
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 40; c++) {
        win.setMatrixAt(k++, new THREE.Matrix4().makeTranslation(-L / 2 + 6 + c * ((L - 12) / 39), 5 + r * 6, D / 2 + 6.1));
      }
    g.add(win);
    // basilica and dome (in ruins: a broken shell and the stump of the drum)
    if (o.ruined) {
      g.add(box(30, Hh + 4, 8, M, 0, (Hh + 4) / 2, -32));
      g.add(box(6, Hh + 8, 60, M, -12, (Hh + 8) / 2, -5));
      g.add(box(6, Hh * 0.7, 40, M, 12, (Hh * 0.7) / 2, 5));
      const drum = cyl(9, 9, 4, M, 16);
      drum.position.set(0, Hh + 6, -15);
      g.add(drum);
    } else {
      g.add(box(30, Hh + 10, 60, M, 0, (Hh + 10) / 2, -5));
      const dome = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 8, 0, TAU, 0, Math.PI / 2), M);
      dome.position.set(0, Hh + 14, -15);
      g.add(dome);
      const drum = cyl(9, 9, 6, M, 16);
      drum.position.set(0, Hh + 11, -15);
      g.add(drum);
    }
    // terraced substructure falling away down the slope
    g.add(box(L + 20, 16, D + 20, new THREE.MeshStandardMaterial({ color: '#8a8274', roughness: 1 }), 0, -7, 0));
    g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    return g;
  }
  W3.monastery = (o) => (boot(), monastery(o));

  // ------------------------------------------------------------------ ruined city
  /* Streets of gutted buildings for city fighting: every block is a real shell — four walls with
     window openings, shell holes and a stepped, broken top, the stumps of floors hanging inside,
     beams sticking out, soot above the windows, rubble spilling into the street — built from the
     brick and plaster materials of the street kit, merged per material so a whole district is a few
     draw calls. */
  function ruinMaterials() {
    const S3 = NF.STREET3D;
    let M;
    if (S3 && S3.materials) {
      M = S3.materials({});
      M.concrete = S3.surfMat('plaster', 0.35, { bump: 0.9, mat: { vertexColors: true, roughness: 0.96 } });
      M.stone = S3.surfMat('ashlar', 0.5, { bump: 1.1, mat: { vertexColors: true, roughness: 0.92 } });
    } else {
      const f = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
      M = { brick: f(), plaster: f(), concrete: f(), stone: f() };
    }
    M.wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    M.steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.5 });
    return M;
  }
  function tintAll(geo, col, jit, seed) {
    const c = new THREE.Color(col);
    const n = geo.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = jit ? 1 + (hash(i * 0.37 + (seed || 0)) - 0.5) * jit : 1;
      a[i * 3] = c.r * v;
      a[i * 3 + 1] = c.g * v;
      a[i * 3 + 2] = c.b * v;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return geo;
  }
  /* merge geometries (position, normal, uv, color) into one non-indexed geometry */
  function mergeGeos(list) {
    let n = 0;
    const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
    for (const g of flat) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3);
    let o = 0;
    for (const g of flat) {
      const c = g.attributes.position.count;
      if (!g.attributes.normal) g.computeVertexNormals();
      P.set(g.attributes.position.array, o * 3);
      N.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
      if (g.attributes.color) C.set(g.attributes.color.array, o * 3);
      else C.fill(1, o * 3, (o + c) * 3);
      o += c;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(P, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    out.setAttribute('color', new THREE.BufferAttribute(C, 3));
    out.computeBoundingSphere();
    return out;
  }
  W3.mergeGeos = mergeGeos;
  /* the broken top of a wall: points from x = L back to x = 0, in brick-course steps */
  function jagProfile(L, H, dmg, R0) {
    const notches = [];
    const nn = Math.floor(dmg * 2.6 + R0() * dmg * 2.6);
    for (let k = 0; k < nn; k++) notches.push({ c: R0() * L, w: 2.5 + R0() * L * 0.5, depth: H * (0.3 + R0() * 0.62) * dmg });
    const n = Math.max(4, Math.round(L / 1.1));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const x = L - (L * i) / n;
      let top = H - dmg * H * 0.12 * R0();
      for (const nt of notches) {
        const d = Math.abs(x - nt.c) / (nt.w / 2);
        if (d < 1) top -= nt.depth * (1 - d * d * 0.7);
      }
      top += (R0() - 0.5) * 1.4 * dmg;
      top = Math.max(1.4, Math.min(H, top));
      top = Math.round(top / 0.42) * 0.42;
      pts.push([x, top]);
      if (i < n) pts.push([x - (L / n) * (0.25 + R0() * 0.5), top + (R0() < 0.3 ? (R0() - 0.5) * 0.84 : 0)]);
    }
    return pts;
  }
  /* one wall slab (shape in x 0..L, y 0..top; extruded T along +z) with windows and shell holes */
  function ruinWallGeo(L, H, T, R0, o) {
    const prof = jagProfile(L, H, o.dmg, R0);
    const topAt = (x) => {
      let best = H;
      for (let i = 0; i < prof.length - 1; i++) {
        const [xa, ya] = prof[i], [xb, yb] = prof[i + 1];
        if ((x <= xa && x >= xb) || (x >= xa && x <= xb)) best = Math.min(best, Math.min(ya, yb));
      }
      return best;
    };
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(L, 0);
    for (const [x, y] of prof) shape.lineTo(Math.max(0, Math.min(L, x)), y);
    shape.lineTo(0, 0);
    const rects = [];
    const bays = Math.max(1, Math.round(L / (o.bay || 3.3)));
    const bw = L / bays;
    for (let f = 0; f < o.floors; f++) {
      const gh = o.gh || o.fh;
      const y0 = f === 0 ? 0 : gh + (f - 1) * o.fh;
      const fh = f === 0 ? gh : o.fh;
      for (let b = 0; b < bays; b++) {
        if (o.blind && R0() < o.blind) continue;
        let ww = Math.min(bw * 0.5, o.winW || 1.3), wh = fh * (o.winH || 0.52);
        let wy = y0 + fh * 0.3;
        if (f === 0 && o.ground === 'shop' && R0() < 0.7) {
          ww = bw * 0.72;
          wh = fh * 0.66;
          wy = y0 + 0.45;
        } else if (f === 0 && o.ground === 'door' && b === Math.floor(bays / 2)) {
          ww = 1.6;
          wh = Math.min(fh - 0.6, 3);
          wy = 0.15;
        }
        const wx = b * bw + (bw - ww) / 2;
        if (wy + wh + 0.45 > Math.min(topAt(wx), topAt(wx + ww), topAt(wx + ww / 2))) continue;
        rects.push({ x: wx, y: wy, w: ww, h: wh, arch: o.arch && f > 0 });
      }
    }
    const holes = [];
    const nh = Math.floor(o.dmg * (L / 7) * (0.4 + R0()));
    for (let i = 0; i < nh * 3 && holes.length < nh; i++) {
      const r = 0.7 + R0() * 1.7;
      const cx = r + 0.4 + R0() * Math.max(0.1, L - 2 * r - 0.8), cy = r + 0.4 + R0() * (H * 0.75);
      if (cy + r + 0.6 > topAt(cx) || cy + r + 0.6 > topAt(cx - r) || cy + r + 0.6 > topAt(cx + r)) continue;
      const hit = (x, y, w, h) => cx + r + 0.35 > x && cx - r - 0.35 < x + w && cy + r + 0.35 > y && cy - r - 0.35 < y + h;
      if (rects.some((q) => hit(q.x, q.y, q.w, q.h))) continue;
      if (holes.some((q) => Math.hypot(q.x - cx, q.y - cy) < q.r + r + 0.4)) continue;
      holes.push({ x: cx, y: cy, r });
    }
    for (const q of rects) {
      const p = new THREE.Path();
      p.moveTo(q.x, q.y);
      p.lineTo(q.x + q.w, q.y);
      if (q.arch) {
        p.lineTo(q.x + q.w, q.y + q.h - q.w / 2);
        p.absarc(q.x + q.w / 2, q.y + q.h - q.w / 2, q.w / 2, 0, Math.PI, false);
      } else p.lineTo(q.x + q.w, q.y + q.h);
      p.lineTo(q.x, q.y + q.h);
      p.closePath();
      shape.holes.push(p);
    }
    for (const q of holes) {
      const p = new THREE.Path();
      const k = 7 + Math.floor(R0() * 4);
      for (let i = 0; i < k; i++) {
        const a = (i / k) * TAU;
        const rr = q.r * (0.55 + R0() * 0.5);
        const x = q.x + Math.cos(a) * rr, y = q.y + Math.sin(a) * rr;
        if (i === 0) p.moveTo(x, y);
        else p.lineTo(x, y);
      }
      p.closePath();
      shape.holes.push(p);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 5 });
    return { geo, rects, holes, topAt };
  }
  /* a gutted building: footprint x 0..w, z -d..0, facade on z = 0 facing +z */
  function ruinShell(o, R0) {
    const T = o.T || 0.5;
    const out = { brick: [], plaster: [], concrete: [], stone: [], wood: [], steel: [], windows: [], fires: [], height: 0 };
    const H = (o.gh || o.fh) + (o.floors - 1) * o.fh + (o.parapet || 0.9);
    out.height = H;
    const matOf = (face) => (o.mat === 'mixed' ? (face === 0 ? 'plaster' : 'brick') : o.mat || 'brick');
    const tintFor = (m) => (m === 'brick' ? o.brickTint || '#8a6a58' : m === 'stone' ? o.stoneTint || '#a49c8e' : o.tint || '#9a948a');
    const faces = [
      { L: o.w, place: (g) => g.translate(0, 0, -T) },
      { L: o.w, place: (g) => g.rotateY(Math.PI).translate(o.w, 0, -o.d + T) },
      { L: o.d - 2 * T, place: (g) => g.rotateY(-Math.PI / 2).translate(T, 0, -o.d + T) },
      { L: o.d - 2 * T, place: (g) => g.rotateY(Math.PI / 2).translate(o.w - T, 0, -T) },
    ];
    faces.forEach((F, fi) => {
      if (o.missing && o.missing.includes(fi)) return;
      const dm = Math.min(1, (o.dmg || 0.5) * (fi === 0 ? o.frontDmg || 1 : 1.15));
      const W = ruinWallGeo(F.L, H * (fi === 0 ? 1 : 0.92 + R0() * 0.08), T, R0, Object.assign({}, o, { dmg: dm, ground: fi === 0 ? o.ground : null, blind: o.blindAll ? 1 : fi >= 2 ? 0.75 : fi === 1 ? 0.35 : 0 }));
      const m = matOf(fi);
      tintAll(W.geo, tintFor(m), 0.12, fi + (o.seed || 0));
      F.place(W.geo);
      out[m].push(W.geo);
      if (fi === 0) {
        for (const q of W.rects) out.windows.push({ x: q.x + q.w / 2, y: q.y + q.h / 2, w: q.w, h: q.h, z: 0 });
        // string courses and sills where the wall still stands
        const gh0 = o.gh || o.fh;
        for (let f = 1; f < (o.plain ? 0 : o.floors); f++) {
          const y = gh0 + (f - 1) * o.fh - 0.05;
          let x = 0;
          while (x < o.w - 0.3) {
            let x2 = x;
            while (x2 < o.w && W.topAt(x2 + 0.3) > y + 0.5) x2 += 0.3;
            if (x2 - x > 0.8) {
              const bg = new THREE.BoxGeometry(x2 - x, 0.16, 0.14);
              bg.translate((x + x2) / 2, y, 0.07);
              tintAll(bg, o.tint || '#9a948a', 0.05, f);
              out.plaster.push(bg);
            }
            x = x2 + 0.3;
          }
        }
        if (!o.plain) for (const q of W.rects)
          if (q.y > 1) {
            const sg = new THREE.BoxGeometry(q.w + 0.2, 0.07, 0.16);
            sg.translate(q.x + q.w / 2, q.y - 0.035, 0.08);
            tintAll(sg, o.tint || '#9a948a', 0.05, 1);
            out.plaster.push(sg);
          }
      }
    });
    // floors: stumps of slabs hanging from the walls, some collapsed onto the one below
    // (noSlabs for vaulted masonry buildings, whose floors fell with the vaults)
    const gh = o.gh || o.fh;
    for (let f = 1; f < (o.noSlabs ? 0 : o.floors); f++) {
      const y = gh + (f - 1) * o.fh;
      if (R0() < (o.dmg || 0.5) * 0.45) continue;
      const depth = o.d * (0.25 + R0() * 0.6);
      const s = new THREE.Shape();
      s.moveTo(T, -o.d + T);
      s.lineTo(o.w - T, -o.d + T);
      const n = 7;
      for (let i = 0; i <= n; i++) {
        const x = o.w - T - ((o.w - 2 * T) * i) / n;
        s.lineTo(x, -o.d + T + depth * (0.4 + R0() * 0.8));
      }
      s.lineTo(T, -o.d + T);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: false });
      // shape is in x/y: rotate so shape y becomes world z
      g.rotateX(Math.PI / 2);
      g.translate(0, y + 0.28, 0);
      if (R0() < 0.3) {
        // collapsed: hinge down about the back wall
        g.translate(0, -(y + 0.14), o.d - T);
        g.rotateX(0.25 + R0() * 0.45);
        g.translate(0, y + 0.14, -o.d + T);
      }
      tintAll(g, '#7a7670', 0.15, f);
      out.concrete.push(g);
      // beams sticking out of the broken edge
      for (let k = 0; k < 3; k++) {
        if (R0() < 0.4) continue;
        const bx = T + R0() * (o.w - 2 * T);
        const len = 1.2 + R0() * 2.5;
        const bg = new THREE.BoxGeometry(0.16, 0.22, len);
        bg.translate(0, 0, len / 2);
        bg.rotateX(R0() * 0.6);
        bg.translate(bx, y + 0.1, -o.d + T + depth * 0.6);
        tintAll(bg, o.steelBeams ? '#3a3632' : '#2a221a', 0.1, k);
        (o.steelBeams ? out.steel : out.wood).push(bg);
      }
    }
    // charred rafters on some
    if (R0() < 0.35) {
      for (let k = 0; k < 4; k++) {
        const len = o.d * (0.4 + R0() * 0.5);
        const rg = new THREE.BoxGeometry(0.18, 0.2, len);
        rg.translate(0, 0, -len / 2);
        rg.rotateX(0.35 + R0() * 0.3);
        rg.translate(1 + R0() * (o.w - 2), H - 0.5 - R0(), -0.3);
        tintAll(rg, '#1a1612', 0.1, k);
        out.wood.push(rg);
      }
    }
    return out;
  }
  /* a factory hall: tall brick walls with big windows, steel trusses half fallen, a chimney */
  function hallShell(o, R0) {
    const out = ruinShell(Object.assign({}, o, { floors: 1, gh: o.h || 11, fh: o.h || 11, winW: 2.6, winH: 0.62, bay: 4.5, parapet: 1.2, mat: 'brick', ground: null }), R0);
    const nT = Math.floor(o.w / 6);
    for (let i = 1; i < nT; i++) {
      if (R0() < 0.35) continue;
      const x = (i * o.w) / nT;
      const fallen = R0() < 0.35;
      const parts = [];
      // chords and diagonals of a truss spanning the depth
      const span = o.d - 1, h0 = (o.h || 11) + 0.3, rise = 2.4;
      const bar = (z0, y0, z1, y1) => {
        const L = Math.hypot(z1 - z0, y1 - y0);
        const g = new THREE.BoxGeometry(0.14, 0.14, L);
        g.rotateX(-Math.atan2(y1 - y0, z1 - z0));
        g.translate(0, (y0 + y1) / 2, (z0 + z1) / 2);
        parts.push(g);
      };
      bar(-0.5, h0, -span - 0.5, h0);
      bar(-0.5, h0, -span / 2 - 0.5, h0 + rise);
      bar(-span / 2 - 0.5, h0 + rise, -span - 0.5, h0);
      for (let k = 1; k < 6; k++) {
        const z = -0.5 - (span * k) / 6;
        const yt = h0 + rise * (1 - Math.abs((k / 6) * 2 - 1));
        bar(z, h0, z, yt);
        if (k < 5) bar(z, h0, -0.5 - (span * (k + 1)) / 6, h0 + rise * (1 - Math.abs(((k + 1) / 6) * 2 - 1)));
      }
      for (const g of parts) {
        if (fallen) {
          g.translate(0, -h0, 0);
          g.rotateX(0.5 + R0() * 0.4);
          g.rotateZ((R0() - 0.5) * 0.4);
          g.translate(0, h0 - 1, 0);
        }
        g.translate(x, 0, 0);
        tintAll(g, '#2e2a26', 0.1, i);
        out.steel.push(g);
      }
    }
    return out;
  }
  /* soot streaks: dark smudges licking up from window heads */
  function sootTex() {
    return (
      R.tex.soot ||
      (R.tex.soot = canvasTex(64, 128, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        for (let i = 0; i < 26; i++) {
          const x = w / 2 + (hash(i * 3.1) - 0.5) * w * 0.7, top = h * (0.05 + hash(i * 7.7) * 0.5);
          const gr = g.createLinearGradient(0, h, 0, top);
          gr.addColorStop(0, 'rgba(8,6,5,0.55)');
          gr.addColorStop(1, 'rgba(8,6,5,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.moveTo(x - 6 - hash(i) * 8, h);
          g.quadraticCurveTo(x + (hash(i * 5.5) - 0.5) * 10, (h + top) / 2, x, top);
          g.quadraticCurveTo(x + 4, (h + top) / 2, x + 6 + hash(i * 2) * 8, h);
          g.fill();
        }
      }))
    );
  }

  /* A ruined street. o: seed, width, z0, z1, style ('soviet'|'italian'|'dutch'|'german'|'factory'),
     cross (z of a cross street), dmg; returns {fires, smokes, windows, mounds, bounds} for the kit. */
  const RSTYLE = {
    soviet: { mats: ['plaster', 'brick', 'mixed', 'plaster'], tints: ['#a8a090', '#9a9282', '#b0a894', '#8c867a'], brick: ['#8a5e4c', '#7a5444', '#946a56'], floors: [3, 5], fh: 3.3, gh: 3.8, ground: 'shop' },
    german: { mats: ['plaster', 'plaster', 'mixed', 'stone'], tints: ['#a49e92', '#96908a', '#aaa294', '#8e8a82'], brick: ['#7a5a4a', '#6a4e40'], floors: [4, 5], fh: 3.5, gh: 4.2, ground: 'shop', arch: true },
    italian: { mats: ['plaster', 'stone', 'plaster', 'plaster'], tints: ['#b8a07c', '#a8946e', '#c0a888', '#9a8a70'], brick: ['#8a6a50'], floors: [2, 4], fh: 3.2, gh: 3.6, ground: 'door', arch: true },
    dutch: { mats: ['brick', 'brick', 'brick', 'mixed'], tints: ['#9a948a', '#a09a8e'], brick: ['#6a4234', '#5e3a2e', '#7a4c3a'], floors: [2, 4], fh: 3.0, gh: 3.4, ground: 'shop' },
  };
  function ruinedStreet(world, o = {}) {
    const R0 = rng(o.seed || 1);
    const M = world.ruinM || (world.ruinM = ruinMaterials());
    const st = RSTYLE[o.style] || RSTYLE.soviet;
    const width = o.width || 22;
    const z0 = o.z0 == null ? 10 : o.z0, z1 = o.z1 == null ? -240 : o.z1;
    const accN = { brick: [], plaster: [], concrete: [], stone: [], wood: [], steel: [] };
    const accF = { brick: [], plaster: [], concrete: [], stone: [], wood: [], steel: [] };
    const res = { fires: [], smokes: [], windows: [], mounds: [], shells: [] };
    const soot = [];
    const nearZ = o.nearZ == null ? -150 : o.nearZ;
    const add = (sh, mtx) => {
      const zc = new THREE.Vector3().setFromMatrixPosition(mtx).z;
      const acc = zc > nearZ ? accN : accF;
      for (const k of Object.keys(acc)) for (const g of sh[k]) acc[k].push(g.applyMatrix4(mtx));
    };
    const cross = o.cross == null ? -95 : o.cross;
    const place = (side, zStart, w, d, dmg, extra = {}) => {
      const floors = extra.floors || st.floors[0] + Math.floor(R0() * (st.floors[1] - st.floors[0] + 1));
      const mat = extra.mat || st.mats[Math.floor(R0() * st.mats.length)];
      const factory = extra.hall;
      const so = Object.assign(
        { w, d, floors, fh: st.fh, gh: st.gh, dmg, mat, seed: Math.floor(R0() * 1000), tint: st.tints[Math.floor(R0() * st.tints.length)], brickTint: st.brick[Math.floor(R0() * st.brick.length)], ground: st.ground, arch: st.arch && R0() < 0.5, steelBeams: R0() < 0.3, missing: (() => { const r = R0(); return r < 0.28 ? [1, 2, 3] : r < 0.5 ? [2 + Math.floor(R0() * 2)] : null; })(), h: extra.h },
        extra
      );
      const sh = factory ? hallShell(so, R0) : ruinShell(so, R0);
      const mtx = new THREE.Matrix4();
      const off = extra.setback || 0;
      if (side < 0) mtx.makeRotationY(Math.PI / 2).setPosition(-width / 2 - off, 0, zStart);
      else mtx.makeRotationY(-Math.PI / 2).setPosition(width / 2 + off, 0, zStart - w);
      add(sh, mtx);
      const v = new THREE.Vector3();
      for (const wn of sh.windows) {
        v.set(wn.x, wn.y, wn.z).applyMatrix4(mtx);
        res.windows.push({ x: v.x, y: v.y, z: v.z, w: wn.w, h: wn.h, side, floor: Math.floor((wn.y - st.gh) / st.fh) + 1 });
        if (wn.y > 2.5 && R0() < 0.35) soot.push({ x: v.x - side * 0.02, y: wn.y + wn.h / 2 + 1.1, z: v.z, w: wn.w * 1.5, h: 2.6, side });
      }
      // rubble spilling out in front, a mound inside
      const mid = new THREE.Vector3(w / 2, 0, -d / 2).applyMatrix4(mtx);
      const front = new THREE.Vector3(w * (0.2 + R0() * 0.6), 0, 2 + R0() * 2).applyMatrix4(mtx);
      if (!extra.plain) {
        res.mounds.push({ x: mid.x, z: mid.z, r: Math.min(w, d) * 0.4, h: 1.5 + dmg * 3, n: 22 });
        if (R0() < 0.7 * dmg + 0.2) res.mounds.push({ x: front.x, z: front.z, r: 2.5 + R0() * 3, h: 1 + R0() * 1.6, n: 26 });
      }
      res.shells.push({ x: mid.x, z: mid.z, w, d, h: sh.height, side });
      if (R0() < 0.28) res.fires.push({ x: mid.x, y: 1 + R0() * sh.height * 0.5, z: mid.z, size: 2 + R0() * 3 });
      if (R0() < 0.22) res.smokes.push({ x: mid.x, y: sh.height * 0.6, z: mid.z });
    };
    for (const side of [-1, 1]) {
      let z = z0 - R0() * 6;
      while (z > z1) {
        const w = 12 + R0() * 16;
        if (Math.abs(z - w / 2 - cross) < w / 2 + 11) {
          z = cross - 11;
          continue;
        }
        if (R0() < (o.gaps == null ? 0.14 : o.gaps)) {
          res.mounds.push({ x: side * (width / 2 + 6), z: z - w / 2, r: w * 0.45, h: 2.5 + R0() * 2, n: 40 });
          z -= w;
          continue;
        }
        const factory = o.style === 'factory' && R0() < 0.7;
        if (factory) place(side, z, 30 + R0() * 20, 24 + R0() * 10, o.dmg || 0.7, { hall: true, h: 10 + R0() * 4, setback: 2 + R0() * 6 });
        else place(side, z, w, 12 + R0() * 5, (o.dmg || 0.65) * (0.7 + R0() * 0.5));
        z -= (factory ? 40 : w) + (R0() < 0.3 ? 2 + R0() * 5 : 0.15);
      }
    }
    // a second row seen through the gaps, and the far skyline of broken walls
    for (const side of [-1, 1]) {
      let z = z0 - 10;
      while (z > z1 - 40) {
        const w = 14 + R0() * 18;
        place(side, z, w, 12, 0.8, { setback: 20 + R0() * 6, floors: 3 + Math.floor(R0() * 3), blindAll: true, plain: true, missing: [1, 2, 3] });
        z -= w + 4 + R0() * 10;
      }
    }
    // merged meshes, one per material
    const meshes = [];
    for (const [acc, cast] of [[accN, true], [accF, false]])
      for (const k of Object.keys(acc)) {
        if (!acc[k].length) continue;
        const g = mergeGeos(acc[k]);
        const mesh = new THREE.Mesh(g, M[k]);
        mesh.castShadow = cast;
        mesh.receiveShadow = true;
        world.scene.add(mesh);
        meshes.push(mesh);
      }
    // skyline: silhouettes of broken blocks fading into the smoke
    ruinSkyline(world, { seed: (o.seed || 1) + 77, z0: z1 - 60, z1: z1 - 320, n: 46, chimneys: o.skylineChimneys || 0, color: o.skyline });
    // soot decals
    if (soot.length) {
      const sm = new THREE.MeshStandardMaterial({ map: sootTex(), transparent: true, depthWrite: false, roughness: 1, color: '#ffffff', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), sm, soot.length);
      soot.forEach((s, i) => {
        const m4 = new THREE.Matrix4().compose(new THREE.Vector3(s.x + (s.side < 0 ? 0.03 : -0.03), s.y, s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.side < 0 ? Math.PI / 2 : -Math.PI / 2), new THREE.Vector3(s.w, s.h, 1));
        im.setMatrixAt(i, m4);
      });
      im.renderOrder = 2;
      world.scene.add(im);
    }
    res.width = width;
    res.meshes = meshes;
    return res;
  }
  W3.ruinedStreet = ruinedStreet;
  function ruinSkyline(world, o = {}) {
    const R0 = rng(o.seed || 3);
    const skyM = new THREE.MeshStandardMaterial({ color: o.color || '#3a3632', roughness: 1 });
    const sk = [];
    const n = o.n || 40, x0 = o.x0 == null ? -540 : o.x0, x1 = o.x1 == null ? 540 : o.x1;
    for (let i = 0; i < n; i++) {
      const w = 16 + R0() * 30, h = 10 + R0() * 22;
      const g = ruinWallGeo(w, h, 1, R0, { floors: Math.max(1, Math.floor(h / 3.4)), fh: 3.4, dmg: 0.8 }).geo;
      g.translate(-w / 2, 0, 0);
      g.rotateY((R0() - 0.5) * 0.6);
      g.translate(x0 + ((x1 - x0) * (i + R0() * 0.8)) / n, -1, o.z0 + R0() * (o.z1 - o.z0));
      sk.push(g);
    }
    for (let i = 0; i < (o.chimneys || 0); i++) {
      const c = new THREE.CylinderGeometry(1.4, 2.2, 40 + R0() * 25, 10);
      c.translate(x0 * 0.4 + R0() * (x1 - x0) * 0.4, 20, o.z0 - 20 + R0() * (o.z1 - o.z0));
      sk.push(c);
    }
    const skm = new THREE.Mesh(mergeGeos(sk), skyM);
    world.scene.add(skm);
    return skm;
  }
  W3.ruinSkyline = ruinSkyline;
  W3.ruinShell = (o, seed) => (boot(), ruinShell(o, rng(seed || 1)));
  W3.ruinMaterials = () => (boot(), ruinMaterials());

  /* chunks of masonry, bricks and splintered timber lying in heaps: [{x, z, r, h, n}] */
  function rubbleHeaps(world, list, o = {}) {
    const S3 = NF.STREET3D;
    const mkMat = (name, rep) => (S3 && S3.surfMat ? S3.surfMat(name, rep, { bump: 1.2, mat: { roughness: 1 } }) : new THREE.MeshStandardMaterial({ roughness: 1 }));
    const lump = new THREE.OctahedronGeometry(0.5, 0);
    const slab = new THREE.BoxGeometry(1, 1, 1);
    const sets = [
      { geo: lump, mat: mkMat('plaster', 1.2), pal: o.plaster || ['#8e8a82', '#a49e94', '#6e6a64', '#5a5650'], share: 0.45 },
      { geo: slab, mat: mkMat('brick', 1.0), pal: o.brick || ['#8a6252', '#7a584a', '#9a7a68', '#5e4a40'], share: 0.35 },
      { geo: lump, mat: mkMat('brick', 1.6), pal: o.brick || ['#8a6252', '#6e5244', '#9a7a68'], share: 0.2 },
    ];
    const total = list.reduce((a, q) => a + (q.n || 60), 0);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
    const col = new THREE.Color();
    sets.forEach((st, si) => {
      const n = Math.ceil(total * st.share);
      const im = new THREE.InstancedMesh(st.geo, st.mat, n);
      let k = 0;
      list.forEach((mnd, j) => {
        const cnt = Math.ceil((mnd.n || 60) * st.share);
        for (let i = 0; i < cnt && k < n; i++) {
          const hi = i * 3 + si * 1000 + j * 7;
          const a = hash(hi * 1.7 + 0.3) * TAU, rr = Math.sqrt(hash(hi * 2.3 + 0.7)) * mnd.r;
          const hgt = (mnd.h || 1.5) * Math.pow(Math.max(0, 1 - rr / mnd.r), 1.1);
          const big = hash(hi * 5.7) < 0.2;
          const sc = big ? 0.9 + hash(hi * 3.1) * 1.4 : 0.25 + hash(hi * 3.1) * 0.55;
          e.set(hash(hi) * 3, hash(hi * 2) * 3, hash(hi * 3) * 3);
          if (st.geo === slab) e.set((hash(hi) - 0.5) * 0.9, hash(hi * 2) * 3, (hash(hi * 3) - 0.5) * 0.9);
          q.setFromEuler(e);
          const x = mnd.x + Math.cos(a) * rr, z = mnd.z + Math.sin(a) * rr;
          v.set(x, (world.height ? world.height(x, z) : 0) + hgt * (0.55 + 0.45 * hash(hi * 5.3)), z);
          if (st.geo === slab) s.set(sc * (1 + hash(hi * 7) * 1.5), sc * 0.28, sc * (0.6 + hash(hi * 9) * 0.6));
          else s.set(sc * (1 + hash(hi * 7) * 0.8), sc * 0.6, sc);
          m4.compose(v, q, s);
          im.setMatrixAt(k, m4);
          col.set(st.pal[Math.floor(hash(hi * 11) * st.pal.length)]).multiplyScalar(0.7 + hash(hi * 13) * 0.45);
          im.setColorAt(k, col);
          k++;
        }
      });
      im.count = k;
      im.castShadow = !!o.shadows;
      im.receiveShadow = true;
      world.scene.add(im);
    });
  }
  W3.rubbleHeaps = rubbleHeaps;

  // ------------------------------------------------------------------ battle effects
  function fxTex(name) {
    if (R.tex[name]) return R.tex[name];
    if (name === 'streak')
      R.tex[name] = canvasTex(128, 16, (g, w, h) => {
        const img = g.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const u = x / (w - 1), v = (y - (h - 1) / 2) / (h / 2);
            const along = Math.pow(u, 0.6) * Math.min(1, (1 - u) * 12);
            const a = along * Math.exp(-v * v * 6);
            const i = (y * w + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
            img.data[i + 3] = Math.min(255, a * 255);
          }
        g.putImageData(img, 0, 0);
      });
    else if (name === 'star')
      R.tex[name] = canvasTex(64, 64, (g, w, h) => {
        const img = g.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const dx = (x - w / 2) / (w / 2), dy = (y - h / 2) / (h / 2);
            const r = Math.hypot(dx, dy), a0 = Math.atan2(dy, dx);
            const spikes = Math.pow(Math.abs(Math.cos(a0 * 2.5)), 8) * Math.max(0, 1 - r) * 0.8;
            const a = Math.max(0, Math.exp(-r * r * 14) + spikes * Math.exp(-r * 2.5));
            const i = (y * w + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
            img.data[i + 3] = Math.min(255, a * 255);
          }
        g.putImageData(img, 0, 0);
      });
    else if (name === 'clod')
      R.tex[name] = canvasTex(32, 32, (g, w, h) => {
        const img = g.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const dx = (x - w / 2) / (w / 2), dy = (y - h / 2) / (h / 2);
            const r = Math.hypot(dx, dy) * (0.8 + 0.4 * vnoise(x * 0.4, y * 0.4));
            const i = (y * w + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
            img.data[i + 3] = r < 0.7 ? 255 : r < 0.9 ? 255 * (0.9 - r) * 5 : 0;
          }
        g.putImageData(img, 0, 0);
      });
    return R.tex[name];
  }
  const texAny = (name) => (['streak', 'star', 'clod'].includes(name) ? fxTex(name) : tex(name));

  /* tracer rounds as streaks drawn along their flight, in bursts.
     list: [{from:[x,y,z], dir:[x,y,z], speed, rate (rounds/s), color, spread, burst:[on,off], len, life}] */
  function streaks(world, list, o = {}) {
    const per = o.per || 10;
    const tmp = new THREE.Vector3();
    const cols = list.map((s) => new THREE.Color(s.color || '#ffb050'));
    const cp = new THREE.Vector3();
    particles(world, {
      count: list.length * per,
      tex: 'streak',
      additive: true,
      order: 14,
      fogFade: o.fogFade == null ? 0.8 : o.fogFade,
      fn: (i, t, out) => {
        const si = Math.floor(i / per), s = list[si], j = i % per;
        const rate = s.rate || 8;
        const period = per / rate;
        const tt = t + (s.phase || 0) + j / rate;
        const k = Math.floor(tt / period);
        const age = tt - k * period;
        const life = s.life || 1.1;
        if (age > life) return;
        if (s.burst) {
          const cyc = s.burst[0] + s.burst[1];
          const fired = t + (s.phase || 0) - age;
          if ((((fired % cyc) + cyc) % cyc) > s.burst[0]) return;
        }
        const sp = s.spread == null ? 0.012 : s.spread;
        const dx = s.dir[0] + (hash(si * 31.7 + k * 7.7 + j) - 0.5) * sp, dy = s.dir[1] + (hash(si * 13.3 + k * 3.1 + j) - 0.5) * sp, dz = s.dir[2] + (hash(si * 5.9 + k * 9.3 + j) - 0.5) * sp;
        const v = s.speed || 240;
        const L = s.len || 10;
        const d = v * age;
        out.x = s.from[0] + dx * (d - L * 0.5);
        out.y = s.from[1] + dy * (d - L * 0.5) - (s.drop ? 4.9 * age * age : 0);
        out.z = s.from[2] + dz * (d - L * 0.5);
        tmp.set(dx, dy, dz).transformDirection(world.camera.matrixWorldInverse);
        out.w = Math.max(0.3, L * Math.hypot(tmp.x, tmp.y));
        // a thin line of light near to, not a bar: the width shrinks as the round comes close
        const dcam = cp.set(out.x, out.y, out.z).distanceTo(world.camera.position);
        out.h = (s.width || 0.3) * Math.min(1, 0.25 + dcam / 80);
        out.rot = Math.atan2(tmp.y, tmp.x);
        const c = cols[si];
        // a round passing close to the lens is a blur, not a bar of light across the frame
        const near = Math.min(1, Math.max(0, (cp.set(out.x, out.y, out.z).distanceTo(world.camera.position) - 6) / 14));
        const f = (s.bright || 5) * Math.min(1, (life - age) * 4) * near;
        if (f <= 0) return;
        out.r = c.r * f;
        out.g = c.g * f;
        out.b = c.b * f;
        out.a = 1;
      },
    });
  }
  W3.streaks = streaks;

  /* muzzle flashes: [{x,y,z | at(t)->[x,y,z], rate, duty, size, phase}] — brief star-shaped flashes
     and one light that jumps to the brightest of them */
  function muzzle(world, list, o = {}) {
    const P = new THREE.Vector3();
    const flashAt = (s, t) => {
      const f = t * (s.rate || 2.5) + (s.phase || 0);
      const k = Math.floor(f);
      const a = f - k;
      if (hash(k * 13.13 + (s.seed || 0) * 7.1) > (s.duty == null ? 0.55 : s.duty)) return 0;
      const len = s.len || 0.28;
      return a < len ? 1 - a / len : 0;
    };
    const posOf = (s, t, out) => {
      if (s.at) {
        const p = s.at(t);
        out.set(p[0], p[1], p[2]);
      } else out.set(s.x, s.y, s.z);
      return out;
    };
    // a small hot star and a soft orange bloom around it, absorbed by the haze with distance
    particles(world, {
      count: list.length * 2,
      tex: 'star',
      additive: true,
      order: 15,
      fogFade: o.fogFade == null ? 0.85 : o.fogFade,
      fn: (i, t, out) => {
        const s = list[i >> 1];
        const f = flashAt(s, t);
        if (!f) return;
        posOf(s, t, P);
        out.x = P.x;
        out.y = P.y;
        out.z = P.z;
        const big = i & 1;
        out.w = out.h = (big ? 1.5 : 0.6) * (s.size || 1) * (0.5 + 0.5 * f);
        out.rot = hash(i + Math.floor(t * 24)) * TAU;
        out.r = (big ? 0.9 : 3.2) * f;
        out.g = (big ? 0.45 : 2.4) * f;
        out.b = (big ? 0.14 : 1.2) * f;
        out.a = 1;
      },
    });
    if (o.light !== false) {
      const L = new THREE.PointLight(o.color || '#ffb060', 0, 0, 2);
      world.scene.add(L);
      world.on((t) => {
        let best = 0;
        for (const s of list) {
          const f = flashAt(s, t) * (s.size || 1) * (s.lightW == null ? 1 : s.lightW);
          if (f > best) {
            best = f;
            posOf(s, t, L.position);
            if (s.fwd) L.position.add(P.set(s.fwd[0], s.fwd[1], s.fwd[2]));
          }
        }
        L.intensity = best * (o.power || 120);
      });
    }
  }
  W3.muzzle = muzzle;

  /* searchlight beams: soft additive cones sweeping the sky. list: [{x,y,z, az, el, sweep, speed, len, r}] */
  function beams(world, list, o = {}) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uCol: { value: new THREE.Color(o.color || '#c8d4e8') }, uAmt: { value: o.amount || 0.35 } },
      vertexShader: `varying float vL; varying vec3 vN; varying vec3 vV;
        void main(){ vL = uv.y; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uCol; uniform float uAmt; varying float vL; varying vec3 vN; varying vec3 vV;
        void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); float a = pow(1.0 - vL, 1.3) * e * uAmt; gl_FragColor = vec4(uCol * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    for (const b of list) {
      const len = b.len || 900, r = b.r || 26;
      const g = new THREE.CylinderGeometry(r, 1.2, len, 20, 1, true);
      g.translate(0, len / 2, 0);
      // uv.y: 0 at the lamp, 1 at the far end
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
      const m = new THREE.Mesh(g, mat);
      m.position.set(b.x, b.y || 0, b.z);
      m.renderOrder = 12;
      m.frustumCulled = false;
      world.scene.add(m);
      world.on((t) => {
        const az = (b.az || 0) + Math.sin(t * (b.speed || 0.12) + (b.phase || 0)) * (b.sweep || 0.3);
        const el = b.el || 1.1;
        m.rotation.set(0, 0, 0);
        m.rotateY(az);
        m.rotateX(-(Math.PI / 2 - el));
      });
      if (o.glow !== false) {
        const sp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex('glow'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffffff' }));
        sp.scale.set(6, 6, 1);
        sp.position.set(b.x, (b.y || 0) + 1, b.z);
        world.scene.add(sp);
        world.on(() => sp.quaternion.copy(world.camera.quaternion));
      }
    }
  }
  W3.beams = beams;

  /* banks of smoke or dust drifting low over the ground */
  function haze(world, o = {}) {
    const n = o.count || 36;
    const x0 = o.x0 == null ? -150 : o.x0, x1 = o.x1 == null ? 150 : o.x1;
    const z0 = o.z0 == null ? -220 : o.z0, z1 = o.z1 == null ? -30 : o.z1;
    const c = new THREE.Color(o.color || '#6a6660');
    const wind = o.wind || 1.2;
    particles(world, {
      count: n,
      tex: 'puff',
      order: 7,
      fn: (i, t, out) => {
        const span = x1 - x0;
        let x = x0 + hash(i * 3.3) * span + wind * t;
        x = x0 + ((((x - x0) % span) + span) % span);
        const z = z0 + hash(i * 7.1) * (z1 - z0);
        const sz = (o.size || 26) * (0.6 + hash(i * 5.5) * 0.8);
        out.x = x;
        out.z = z;
        out.y = (world.height ? world.height(x, z) : 0) + sz * (o.lift || 0.18);
        out.w = sz * 1.6;
        out.h = sz * 0.7;
        const v = 0.8 + hash(i * 9.9) * 0.4;
        out.r = c.r * v;
        out.g = c.g * v;
        out.b = c.b * v;
        out.a = (o.alpha || 0.28) * Math.min(1, Math.min(x - x0, x1 - x) / 30);
        out.rot = hash(i) * 0.4 - 0.2;
      },
    });
  }
  W3.haze = haze;

  /* shell bursts that throw up the ground: flash, fireball, a fountain of earth (or snow, sand,
     brick dust), clods on ballistic paths, and a cloud that lingers and drifts.
     list: [{t, x, y, z, size, kind}] ; o.power for the flash light */
  function blasts(world, list, o = {}) {
    const n = list.length;
    // the colours of the thrown-up stuff as it looks in daylight (o.shade darkens it for the hour)
    const KC = { earth: ['#44392e', '#62543f'], mud: ['#342c24', '#4e4232'], snow: ['#c8ccd2', '#5a544c'], sand: ['#8a7456', '#6a5a44'], rubble: ['#6a625a', '#8a8278'], water: ['#aab4bc', '#8a949c'], ash: ['#2e2c2a', '#4a4745'] };
    // o.shade: how much light falls on the dirt and spray (low at night, where white spray would glare)
    const shade = o.shade == null ? 1 : o.shade;
    const colsA = list.map((e) => new THREE.Color((KC[e.kind] || KC.earth)[0]).multiplyScalar(shade));
    const colsB = list.map((e) => new THREE.Color((KC[e.kind] || KC.earth)[1]).multiplyScalar(shade));
    // flash and fireball: a few frames of light low in the burst, then only a glow inside the dirt
    // (drawn before the fountain, so the earth thrown up hides most of it)
    particles(world, {
      count: n * 4,
      tex: 'glow',
      additive: true,
      order: 11,
      fogFade: o.fogFade == null ? 0.8 : o.fogFade,
      fn: (i, t, out) => {
        const e = list[i >> 2], j = i & 3;
        const age = t - e.t;
        const life = j === 0 ? 0.12 : 0.5;
        if (age < 0 || age > life) return;
        const sz = e.size || 8;
        const k = age / life;
        out.x = e.x + (hash(i) - 0.5) * sz * 0.35;
        out.y = e.y + sz * (0.12 + k * 0.35 * (j / 3));
        out.z = e.z + (hash(i * 3) - 0.5) * sz * 0.35;
        out.w = sz * (j === 0 ? 1.7 * (1 - k * 0.5) : 0.55 + k * 0.6);
        out.h = out.w * (j === 0 ? 0.75 : 0.9);
        const f = (j === 0 ? 1 - k : (1 - k) * (1 - k)) * (o.glow == null ? 1 : o.glow);
        out.r = (j === 0 ? 1.3 : 0.8) * f;
        out.g = (j === 0 ? 0.72 : 0.3) * f;
        out.b = (j === 0 ? 0.28 : 0.06) * f;
        out.a = f;
      },
    });
    // earth fountain: dense dark jets rising in a cone, falling back
    const perJ = 22;
    particles(world, {
      count: n * perJ,
      tex: 'puff',
      order: 12,
      fn: (i, t, out) => {
        const ei = Math.floor(i / perJ), e = list[ei];
        const age = t - e.t;
        if (age < 0 || age > 3.2) return;
        const sz = e.size || 8;
        const a = hash(i * 1.3) * TAU, spread = 0.12 + hash(i * 2.7) * 0.3;
        // thrown up ten or fifteen metres at most, the heavier part falling back at once
        const v0 = Math.min(sz, 9) * (1.0 + hash(i * 3.9) * 0.8);
        const up = v0 * age - 9.8 * age * age * 0.5;
        const h = Math.max(0, up);
        out.x = e.x + Math.cos(a) * spread * v0 * age * 0.6;
        out.z = e.z + Math.sin(a) * spread * v0 * age * 0.6;
        out.y = e.y + h;
        out.w = out.h = sz * (0.26 + age * 0.36) * (0.7 + hash(i * 5.1) * 0.6);
        out.rot = hash(i * 7.7) * TAU + age;
        const c = hash(i * 8.1) < 0.6 ? colsA[ei] : colsB[ei];
        const lit = Math.max(0, 1 - age * 3) * 0.6 * Math.min(1, shade * 1.5);
        out.r = c.r + lit;
        out.g = c.g + lit * 0.5;
        out.b = c.b + lit * 0.15;
        out.a = Math.min(1, age * 20) * Math.max(0, 1 - age / 3.2) * (up < -2 ? 0.25 : 0.8) * (0.6 + 0.4 * Math.max(0, 1 - h / 14));
      },
    });
    // clods and stones
    const perC = 8;
    particles(world, {
      count: n * perC,
      tex: 'clod',
      order: 13,
      fn: (i, t, out) => {
        const ei = Math.floor(i / perC), e = list[ei];
        const age = t - e.t;
        if (age < 0 || age > 1.8) return;
        const sz = e.size || 8;
        const a = hash(i * 1.1) * TAU, el = 0.6 + hash(i * 2.3) * 0.9, sp = sz * (1.0 + hash(i * 3.3) * 2.0);
        const y = e.y + Math.sin(el) * sp * age - 9.8 * age * age * 0.5;
        if (y < e.y - 0.5) return;
        out.x = e.x + Math.cos(a) * Math.cos(el) * sp * age;
        out.z = e.z + Math.sin(a) * Math.cos(el) * sp * age;
        out.y = y;
        out.w = out.h = sz * 0.035 * (0.5 + hash(i * 4.4));
        const c = colsA[ei];
        out.r = c.r * 0.6;
        out.g = c.g * 0.6;
        out.b = c.b * 0.6;
        out.a = 1;
        out.rot = age * 6 + i;
      },
    });
    // the lingering cloud
    const perS = 7;
    particles(world, {
      count: n * perS,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const ei = Math.floor(i / perS), e = list[ei];
        const age = t - e.t - 0.25;
        // spray from a shell in the water falls back as a brief mist; earth and smoke hang for a while
        const wet = e.kind === 'water';
        const lifeS = wet ? 3.5 : 14;
        if (age < 0 || age > lifeS) return;
        const sz = (e.size || 8) * (wet ? 0.6 : 1);
        const k = age / lifeS;
        out.x = e.x + (hash(i * 2.1) - 0.5) * sz + (o.wind ? o.wind[0] : 1.5) * age;
        out.z = e.z + (hash(i * 4.2) - 0.5) * sz * 0.6 + (o.wind ? o.wind[2] : 0) * age;
        out.y = e.y + sz * 0.4 + Math.sqrt(age) * sz * (wet ? 0.3 : 0.55) * (0.5 + hash(i * 5.3));
        out.w = out.h = sz * (0.8 + Math.sqrt(age) * 0.9) * (0.8 + hash(i * 6.6) * 0.4);
        const c = colsB[ei];
        const lit = Math.max(0, 1 - age * 1.5) * 0.5 * Math.min(1, shade * 1.5);
        out.r = c.r * 0.7 + 0.06 * shade + lit;
        out.g = c.g * 0.7 + 0.06 * shade + lit * 0.45;
        out.b = c.b * 0.7 + 0.07 * shade + lit * 0.12;
        out.a = Math.min(1, age * 3) * (1 - k) * 0.62;
        out.rot = hash(i * 8.8) * TAU + age * 0.1;
      },
    });
    // flash light
    const L = new THREE.PointLight('#ffb060', 0, 0, 2);
    world.scene.add(L);
    world.on((t) => {
      let best = 0, e0 = null;
      for (const e of list) {
        const age = t - e.t;
        if (age >= 0 && age < 0.16) {
          const f = (1 - age / 0.16) * (e.size || 8);
          if (f > best) {
            best = f;
            e0 = e;
          }
        }
      }
      L.intensity = best * best * (o.power || 60);
      if (e0) L.position.set(e0.x, e0.y + 5, e0.z);
    });
    const prev = world.flashAt;
    world.flashAt = (t) => {
      let f = prev ? prev(t) : 0;
      for (const e of list) {
        const age = t - e.t;
        if (age >= 0 && age < 0.3) {
          const dist = world.camera.position.distanceTo(new THREE.Vector3(e.x, e.y, e.z));
          f = Math.max(f, (1 - age / 0.3) * Math.min(1, (e.size || 8) / 12) * Math.min(1, 60 / Math.max(20, dist)));
        }
      }
      return f;
    };
  }
  W3.blasts = blasts;

  // ------------------------------------------------------------------ ruins and buildings
  function ruinWall(w, h, seed, mat) {
    const R0 = rng(seed);
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    const n = 8;
    for (let i = 0; i <= n; i++) s.lineTo(-w / 2 + (w * i) / n, h * (0.35 + R0() * 0.65));
    s.lineTo(w / 2, 0);
    // window holes
    const cols = Math.max(1, Math.floor(w / 3.2));
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < cols; c++) {
        const x = -w / 2 + 1.2 + c * 3.2, y = 1.6 + r * 3.6;
        if (y + 2 > h * 0.4 || R0() < 0.25) continue;
        const hole = new THREE.Path();
        hole.moveTo(x, y);
        hole.lineTo(x + 1.2, y);
        hole.lineTo(x + 1.2, y + 2);
        hole.lineTo(x, y + 2);
        s.holes.push(hole);
      }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false });
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  W3.ruinWall = (w, h, s, m) => (boot(), ruinWall(w, h, s, m));

  // ------------------------------------------------------------------ world
  class World {
    constructor(o = {}) {
      boot();
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(o.fov || 36, NF.W / NF.H, 0.3, 5000);
      this.fns = [];
      this.t = 0;
      this.flashAt = () => 0;
      this.camRight = 1;
      if (o.fog) this.scene.fog = new THREE.FogExp2(new THREE.Color(o.fog), o.fogDensity || 0.004);
      this.hemi = new THREE.HemisphereLight(o.skyLight || '#8090a8', o.groundLight || '#201a14', o.hemi == null ? 0.25 : o.hemi);
      this.scene.add(this.hemi);
    }
    on(fn) {
      this.fns.push(fn);
    }
    sun(dir, color, intensity, o = {}) {
      const L = new THREE.DirectionalLight(color, intensity);
      L.position.set(dir[0] * 400, dir[1] * 400, dir[2] * 400);
      L.target.position.set(o.tx || 0, 0, o.tz || 0);
      this.scene.add(L);
      this.scene.add(L.target);
      if (o.shadows) {
        L.castShadow = true;
        L.shadow.camera.layers.enable(1);
        L.shadow.mapSize.set(o.map || 2048, o.map || 2048);
        const s = o.extent || 120;
        Object.assign(L.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 10, far: 1200 });
        L.shadow.bias = -0.0006;
        L.shadow.normalBias = 0.4;
      }
      this.key = L;
      return L;
    }
    render(t, pw, ph) {
      const r = R.renderer;
      if (R.canvas.width !== pw || R.canvas.height !== ph) {
        r.setSize(pw, ph, false);
      }
      this.camera.aspect = pw / ph;
      this.camera.updateProjectionMatrix();
      if (this.camFn) this.camFn(t, this.camera);
      this.camera.updateMatrixWorld();
      // camera right vector, projected: used to flip billboard figures
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
      this.camRight = right.x >= 0 ? 1 : -1;
      for (const fn of this.fns) fn(t, this);
      r.render(this.scene, this.camera);
      return R.canvas;
    }
    dispose() {
      this.scene.traverse((m) => {
        if (m.geometry) m.geometry.dispose();
        if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose && x.dispose());
      });
    }
  }
  W3.World = World;
  W3.skyDome = skyDome;
  W3.terrain = terrain;
  W3.trees = trees;
  W3.fires = fires;
  W3.smoke = smoke;
  W3.explosions = explosions;
  W3.flares = flares;
  W3.tracers = tracers;
  W3.precip = precip;
  W3.soldiers = soldiers;
  W3.box = box;
  W3.cyl = cyl;
  W3.steel = steel;
  W3.T = () => (boot(), THREE);
  W3.renderer = () => (boot(), R.renderer);
  W3.hash = hash;

  /* Keep at most two worlds alive (current and previous scene). */
  W3.cached = function (key, build) {
    const L = W3.worlds;
    const hit = L.find((w) => w.key === key);
    if (hit) return hit.world;
    const world = build();
    L.push({ key, world });
    while (L.length > 2) {
      const old = L.shift();
      old.world.dispose();
    }
    return world;
  };
  W3.boot = boot;
})();
