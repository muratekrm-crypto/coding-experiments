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
      },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
      fragmentShader: `
        varying vec3 vD;
        uniform vec3 uTop, uMid, uHor, uCloud, uSun, uSunDir, uMoonDir, uGlowDir; uniform float uCloudAmt, uTime, uSunAmt, uMoon, uSeed, uDisc;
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
  function coniferGeo(snow) {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.18, 0.28, 3, 6);
    trunk.translate(0, 1.5, 0);
    parts.push(trunk);
    for (let i = 0; i < 4; i++) {
      const r = 2.3 - i * 0.48, h = 3.2 - i * 0.35;
      const c = new THREE.ConeGeometry(r, h, 9, 1, true);
      c.translate(0, 2.2 + i * 1.7 + h / 2, 0);
      parts.push(c);
    }
    return mergeColor(parts, (i, y) => (snow && i > 0 ? (y > 0 ? '#c8d0d8' : '#1c2420') : i === 0 ? '#1a130e' : '#15201a'));
  }
  function broadleafGeo() {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.2, 0.35, 4, 6);
    trunk.translate(0, 2, 0);
    parts.push(trunk);
    const R0 = rng(7);
    for (let i = 0; i < 6; i++) {
      const s = new THREE.IcosahedronGeometry(1.4 + R0() * 1.1, 1);
      s.translate((R0() - 0.5) * 3, 4.5 + R0() * 2.5, (R0() - 0.5) * 3);
      parts.push(s);
    }
    return mergeColor(parts, (i) => (i === 0 ? '#1a130e' : '#1a2016'));
  }
  function palmGeo() {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.16, 0.26, 9, 6, 4);
    const tp = trunk.attributes.position;
    for (let i = 0; i < tp.count; i++) tp.setX(i, tp.getX(i) + Math.pow((tp.getY(i) + 4.5) / 9, 2) * 1.2);
    trunk.translate(0, 4.5, 0);
    parts.push(trunk);
    for (let k = 0; k < 8; k++) {
      const f = new THREE.PlaneGeometry(4.2, 0.9, 6, 1);
      const fp = f.attributes.position;
      for (let i = 0; i < fp.count; i++) fp.setY(i, fp.getY(i) - Math.pow(Math.abs(fp.getX(i) + 2.1) / 4.2, 2) * 1.6);
      f.translate(2.1, 0, 0);
      f.rotateY((k / 8) * TAU);
      f.translate(1.2, 9, 0);
      parts.push(f);
    }
    return mergeColor(parts, (i) => (i === 0 ? '#1e1812' : '#16201a'));
  }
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
  function trees(world, o = {}) {
    const kind = o.kind || 'conifer';
    const geo = kind === 'palm' ? palmGeo() : kind === 'broadleaf' ? broadleafGeo() : coniferGeo(o.snow);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, flatShading: kind !== 'palm' });
    const n = o.count || 400;
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    const R0 = rng(o.seed || 3);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i < n * 4 && k < n; i++) {
      const x = (o.x0 == null ? -600 : o.x0) + R0() * ((o.x1 == null ? 600 : o.x1) - (o.x0 == null ? -600 : o.x0));
      const z = (o.z0 == null ? -600 : o.z0) + R0() * ((o.z1 == null ? 100 : o.z1) - (o.z0 == null ? -600 : o.z0));
      if (o.avoid && o.avoid(x, z)) continue;
      if (o.density && fbm(x * 0.01 + 5, z * 0.01) < 1 - o.density) continue;
      const sc = (o.scale || 1) * (0.7 + R0() * 0.7);
      p.set(x, world.height ? world.height(x, z) - 0.3 : 0, z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R0() * TAU);
      s.set(sc, sc * (0.85 + R0() * 0.4), sc);
      m.compose(p, q, s);
      mesh.setMatrixAt(k++, m);
    }
    mesh.count = k;
    mesh.castShadow = !!o.shadows;
    mesh.receiveShadow = true;
    world.scene.add(mesh);
    return mesh;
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
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: !additive,
      uniforms: Object.assign({ uTex: { value: tex(o.tex || 'puff') }, uSoft: { value: o.soft == null ? 1 : o.soft } }, THREE.UniformsLib.fog),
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
        uniform sampler2D uTex; varying vec2 vUv; varying vec4 vCol;
        #include <fog_pars_fragment>
        void main(){
          vec4 t = texture2D(uTex, vUv);
          gl_FragColor = vec4(vCol.rgb * t.rgb, vCol.a * t.a);
          if (gl_FragColor.a < 0.004) discard;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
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
  /* sources: [{x,y,z,size,inten}] — flames + glow + a point light per group */
  function fires(world, sources, o = {}) {
    const per = o.per || 22;
    const n = sources.length * per;
    particles(world, {
      count: n,
      tex: 'flame',
      additive: true,
      order: 12,
      fn: (i, t, out) => {
        const s = sources[Math.floor(i / per)], j = i % per;
        const life = 0.55 + hash(i * 3.1) * 0.5;
        const ph = ((t + hash(i * 7.7) * life) % life) / life;
        const sz = s.size || 3;
        const spread = sz * 0.55;
        out.x = s.x + (hash(i * 1.3) - 0.5) * spread + Math.sin(t * 3 + i) * 0.15 * sz * ph;
        out.z = s.z + (hash(i * 2.9) - 0.5) * spread * 0.6;
        out.y = s.y + ph * sz * (0.9 + hash(i * 5.1) * 0.8);
        const k = 1 - ph;
        out.w = sz * (0.35 + 0.5 * hash(i * 9.3)) * (0.5 + 0.7 * k);
        out.h = out.w * 1.9;
        fireCol(ph, out, (s.inten == null ? 1 : s.inten) * (j < 4 ? 1.3 : 1));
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
      fn: (i, t, out) => {
        const s = sources[i], sz = (s.size || 3) * 4.5;
        const fl = 0.75 + 0.25 * Math.sin(t * 9 + i) * Math.sin(t * 5.3 + i * 2);
        out.x = s.x;
        out.y = s.y + (s.size || 3) * 0.6;
        out.z = s.z;
        out.w = out.h = sz;
        out.r = 1.4 * fl;
        out.g = 0.55 * fl;
        out.b = 0.18 * fl;
        out.a = 0.55 * (s.inten == null ? 1 : s.inten);
      },
    });
    // lights: a few point lights for the largest fires
    const lights = sources.slice().sort((a, b) => (b.size || 3) - (a.size || 3)).slice(0, o.lights == null ? 3 : o.lights);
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
    particles(world, {
      count: list.length * 2,
      tex: 'glow',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const f = list[i >> 1];
        const age = t - (f.t0 || 0);
        if (age < 0) return;
        out.x = f.x + Math.sin(age * 0.7) * 2;
        out.z = f.z;
        out.y = f.y0 - age * (f.fall || 2.2);
        const big = i & 1;
        out.w = out.h = big ? 60 : 6;
        const fl = 0.85 + 0.15 * Math.sin(t * 23 + i);
        out.r = (big ? 0.5 : 3) * fl;
        out.g = (big ? 0.45 : 2.8) * fl;
        out.b = (big ? 0.35 : 2.2) * fl;
        out.a = big ? 0.5 : 1;
      },
    });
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
  /* tank: type panzer|tiger|panther|t34|sherman|matilda|light|chiha; length ~6.5 m, +x forward */
  function tank(type = 'panzer', color = '#3a3c34') {
    const g = new THREE.Group();
    const M = steel(color), D = steel('#141412', 0.9);
    const big = type === 'tiger' || type === 'panther';
    const L = type === 'light' || type === 'chiha' ? 4.6 : big ? 7 : 6;
    const Wd = big ? 3.5 : type === 'light' ? 2.2 : 3;
    // tracks
    for (const s of [-1, 1]) {
      const tr = box(L, 1.0, 0.55, D, 0, 0.55, s * (Wd / 2 - 0.28), 0.45);
      g.add(tr);
      for (let i = 0; i < 5; i++) {
        const wh = cyl(0.36, 0.36, 0.6, D, 10);
        wh.rotation.x = Math.PI / 2;
        wh.position.set(-L / 2 + 0.7 + (i * (L - 1.4)) / 4, 0.4, s * (Wd / 2 - 0.28));
        g.add(wh);
      }
    }
    // hull: sloped front for t34/panther
    const sloped = type === 't34' || type === 'panther' || type === 'sherman';
    const hs = new THREE.Shape();
    const hl = L * 0.98, hh = big ? 1.25 : 1.05;
    hs.moveTo(-hl / 2, 0);
    hs.lineTo(hl / 2 - (sloped ? 0.9 : 0.2), 0);
    hs.lineTo(hl / 2, sloped ? hh * 0.25 : hh * 0.4);
    hs.lineTo(hl / 2 - (sloped ? 1.3 : 0.4), hh);
    hs.lineTo(-hl / 2 + 0.3, hh);
    hs.lineTo(-hl / 2, hh * 0.6);
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: Wd - 0.9, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }), M);
    hull.geometry.translate(0, 0, -(Wd - 0.9) / 2);
    hull.position.y = 0.75;
    hull.castShadow = hull.receiveShadow = true;
    g.add(hull);
    // turret
    const tur = new THREE.Group();
    tur.position.set(type === 't34' ? L * 0.1 : -L * 0.02, 0.75 + hh, 0);
    const tw = big ? 2.6 : 2.0;
    if (type === 'sherman' || type === 't34') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(tw * 0.55, 18, 10, 0, TAU, 0, Math.PI / 2), M);
      dome.scale.set(1.15, 0.75, 1);
      dome.castShadow = true;
      tur.add(dome);
    } else tur.add(box(tw * 1.1, big ? 1.1 : 0.85, tw * 0.95, M, 0, big ? 0.55 : 0.43, 0, 0.12));
    const barrel = cyl(0.09, 0.11, big ? 5.2 : type === 'light' || type === 'chiha' ? 1.8 : 3.4, D, 8);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set((big ? 5.2 : 3.4) / 2 + tw * 0.45, big ? 0.55 : 0.43, 0);
    tur.add(barrel);
    if (big) {
      const mb = cyl(0.2, 0.2, 0.5, D, 10);
      mb.rotation.z = Math.PI / 2;
      mb.position.set(5.2 + tw * 0.45 + 0.1, 0.55, 0);
      tur.add(mb);
    }
    tur.add(box(0.5, 0.35, 0.5, M, -0.3, (big ? 1.1 : 0.85) + 0.15, 0.3)); // cupola
    g.add(tur);
    g.userData.turret = tur;
    g.userData.len = L;
    return g;
  }
  W3.tank = (t, c) => (boot(), tank(t, c));
  function truck(color = '#3a3a30') {
    const g = new THREE.Group();
    const M = steel(color, 0.85), D = steel('#101010', 0.9);
    g.add(box(2.0, 1.4, 2.1, M, 2.0, 1.4, 0, 0.12)); // cab
    const bed = box(3.6, 1.6, 2.3, new THREE.MeshStandardMaterial({ color: '#3c3a2c', roughness: 1 }), -0.9, 1.6, 0, 0.3); // canvas top
    g.add(bed);
    for (const x of [2.2, -0.2, -1.8])
      for (const s of [-1, 1]) {
        const w = cyl(0.45, 0.45, 0.35, D, 12);
        w.rotation.x = Math.PI / 2;
        w.position.set(x, 0.45, s * 1.05);
        g.add(w);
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
