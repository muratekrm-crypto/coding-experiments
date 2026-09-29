/* WW2 Chronicle — sea for the 3D world: Gerstner-wave ocean with sky reflection and
   moon/sun glitter, procedural ships (battleship, cruiser, destroyer, carrier, merchant,
   U-boat, landing craft, small boats), gun flashes, shell splashes and wakes. */
(function () {
  'use strict';
  const NF = window.NF;
  const W3 = NF.W3;
  const TAU = Math.PI * 2;
  let THREE = null;
  const T = () => (THREE = THREE || W3.T());

  // ------------------------------------------------------------------ ocean
  // wave set: [dirX, dirZ, wavelength, steepness, speed factor]
  const WAVES = [
    [1, 0.3, 70, 0.16, 1],
    [0.7, -0.7, 37, 0.14, 1],
    [0.2, 1, 19, 0.12, 1],
    [-0.6, 0.8, 9.5, 0.1, 1],
    [0.9, 0.5, 5.3, 0.08, 1],
  ];
  function gerstnerJS(x, z, t, amp) {
    // height only (for floating objects)
    let y = 0;
    for (const [dx, dz, L, st] of WAVES) {
      const l = Math.hypot(dx, dz);
      const k = TAU / L, c = Math.sqrt(9.8 / k);
      const f = k * ((dx / l) * x + (dz / l) * z - c * t);
      y += (st / k) * Math.sin(f) * amp;
    }
    return y;
  }
  W3.seaHeight = gerstnerJS;
  function ocean(world, o = {}) {
    T();
    const amp = o.amp == null ? 1 : o.amp;
    const S = world.skyPreset || W3.SKY.night;
    const size = o.size || 1600;
    const geo = new THREE.PlaneGeometry(size, size, o.seg || 420, o.seg || 420);
    geo.rotateX(-Math.PI / 2);
    const U = Object.assign(
      {
        uTime: { value: 0 },
        uAmp: { value: amp },
        uHor: { value: new THREE.Color(o.hor || S.hor) },
        uTop: { value: new THREE.Color(o.top || S.mid) },
        uDeep: { value: new THREE.Color(o.deep || '#03070a') },
        uLightDir: { value: new THREE.Vector3(...(o.lightDir || [-0.35, 0.3, -1])).normalize() },
        uLightCol: { value: new THREE.Color(o.lightCol || '#c8d4e8') },
        uGlitter: { value: o.glitter == null ? 1 : o.glitter },
        uFoam: { value: o.foam == null ? 0.5 : o.foam },
        uWaves: { value: WAVES.map((w) => new THREE.Vector4(w[0], w[1], w[2], w[3])) },
      },
      THREE.UniformsLib.fog
    );
    const mat = new THREE.ShaderMaterial({
      fog: true,
      uniforms: U,
      vertexShader: `
        uniform float uTime; uniform float uAmp; uniform vec4 uWaves[5];
        varying vec3 vW; varying vec3 vN; varying float vCrest;
        #include <fog_pars_vertex>
        void main(){
          vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
          vec3 disp = vec3(0.0); vec3 tx = vec3(1.0, 0.0, 0.0); vec3 tz = vec3(0.0, 0.0, 1.0);
          float crest = 0.0;
          for (int i = 0; i < 5; i++) {
            vec4 w = uWaves[i];
            vec2 d = normalize(w.xy);
            float k = 6.2831853 / w.z; float c = sqrt(9.8 / k);
            float a = w.w / k * uAmp;
            float f = k * (dot(d, p.xz) - c * uTime);
            float s = sin(f), co = cos(f);
            disp += vec3(d.x * a * co, a * s, d.y * a * co);
            tx += vec3(-d.x * d.x * w.w * uAmp * s, d.x * w.w * uAmp * co, -d.x * d.y * w.w * uAmp * s);
            tz += vec3(-d.x * d.y * w.w * uAmp * s, d.y * w.w * uAmp * co, -d.y * d.y * w.w * uAmp * s);
            crest += s * w.w;
          }
          p += disp;
          vN = normalize(cross(tz, tx));
          vW = p; vCrest = crest;
          vec4 mvPosition = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform vec3 uHor, uTop, uDeep, uLightDir, uLightCol; uniform float uGlitter, uFoam, uTime, uAmp;
        varying vec3 vW; varying vec3 vN; varying float vCrest;
        #include <fog_pars_fragment>
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          // small ripples
          vec2 q = vW.xz * 0.9 + vec2(uTime * 0.6, uTime * 0.4);
          float dist = length(cameraPosition - vW);
          float rip = 0.18 * (1.0 - smoothstep(60.0, 500.0, dist));
          vec3 N = normalize(vN + (vec3(vn(q) - 0.5, 0.0, vn(q + 31.7) - 0.5) + vec3(vn(q * 3.1) - 0.5, 0.0, vn(q * 3.1 + 9.1) - 0.5) * 0.5) * rip);
          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 R = reflect(-V, N);
          vec3 sky = mix(uHor, uTop, smoothstep(0.0, 0.35, R.y));
          vec3 col = mix(uDeep, sky, fres);
          // glitter path of the moon / sun
          float sp = max(dot(R, uLightDir), 0.0);
          col += uLightCol * (pow(sp, 700.0) * 3.0 + pow(sp, 50.0) * 0.25) * uGlitter;
          // foam on crests
          float foam = smoothstep(0.45, 0.85, vCrest * uAmp * 1.3 + vn(vW.xz * 0.35 + uTime * 0.1) * 0.3) * uFoam;
          col = mix(col, vec3(0.3, 0.33, 0.35) * (0.35 + 0.65 * uLightCol), foam * 0.45);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(o.x || 0, 0, o.z == null ? -size / 2 + 150 : o.z);
    mesh.receiveShadow = false;
    world.scene.add(mesh);
    // far water to the horizon: same shader, coarse, beyond the detailed patch
    const far = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000, 60, 60).rotateX(-Math.PI / 2), mat);
    far.position.set(0, -0.6, -6000 - size + 150);
    world.scene.add(far);
    world.on((t) => (U.uTime.value = t));
    world.sea = { amp, mat };
    world.height = world.height || ((x, z) => 0);
    return mesh;
  }
  W3.ocean = ocean;

  // ------------------------------------------------------------------ ships
  const steelMat = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.35 });
  /* ---------------------------------------------------------------- ships
     Hulls are lofted from cross-sections (flat bottom, bilge, flared sides, a raked or clipper
     stem, a cruiser or transom stern) and carry a painted plating texture: red below the
     waterline, a black boot-topping band, rust runs from the scuppers and hawse pipes, plate
     seams, and rows of portholes that can be lit at night. Superstructures are stepped blocks with
     bridge windows, funnels with caps, tripod, pole, tower and pagoda masts, turrets with long
     barrels, secondary and AA mounts, boats and derricks, merged per material. +x is the bow, y = 0
     the waterline. userData: L, B, F (freeboard), turrets, lights (points for lanterns). */
  const TEXC = new Map();
  function mkc(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function hullTex(key, o) {
    if (TEXC.has(key)) return TEXC.get(key);
    const W = 1024, H = 256;
    const c = mkc(W, H), g = c.getContext('2d');
    const e = mkc(W, H), ge = e.getContext('2d');
    ge.fillStyle = '#000';
    ge.fillRect(0, 0, W, H);
    const R = W3.rng(o.seed || 11);
    const wl = H * (1 - o.wl); // canvas y of the waterline (v = 0 at the keel → bottom of canvas)
    g.fillStyle = o.hull;
    g.fillRect(0, 0, W, wl);
    g.fillStyle = o.anti || '#4a2620';
    g.fillRect(0, wl, W, H - wl);
    g.fillStyle = o.boot || '#141414';
    g.fillRect(0, wl - H * o.bootH, W, H * o.bootH + 3);
    // plate seams
    g.globalAlpha = 0.18;
    g.fillStyle = '#000';
    const ph = Math.max(3, H * 0.06);
    for (let y = wl - ph; y > 0; y -= ph) g.fillRect(0, y, W, 1);
    for (let x = 0; x < W; x += W / (o.L / 6)) g.fillRect(x + R() * 3, 0, 1, wl);
    g.globalAlpha = 1;
    // weathering: streaks and blotches
    for (let i = 0; i < o.L * 0.9; i++) {
      const x = R() * W, y0 = R() * wl * 0.4, l = 20 + R() * wl * 0.8, w = 1 + R() * 3;
      const gr = g.createLinearGradient(0, y0, 0, y0 + l);
      const rust = R() < (o.rust || 0.4);
      gr.addColorStop(0, rust ? `rgba(110,60,30,${0.25 + R() * 0.35})` : `rgba(0,0,0,${0.1 + R() * 0.15})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x, y0, w, l);
    }
    for (let i = 0; i < 40; i++) {
      const x = R() * W, y = R() * wl, r = 10 + R() * 60;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.04 + R() * 0.05})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // rows of portholes
    for (const row of o.ports || []) {
      const y = H * (1 - row.v);
      const n = Math.floor(o.L / (row.gap || 3));
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        if (u < (row.u0 || 0.08) || u > (row.u1 || 0.9)) continue;
        if (R() < (row.skip || 0.1)) continue;
        const x = u * W;
        const r = Math.max(1.2, (row.r || 1.6));
        g.fillStyle = '#0a0c0e';
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
        if (R() < (row.lit == null ? 0.5 : row.lit)) {
          const v = 0.5 + R() * 0.5;
          ge.fillStyle = `rgba(255,${200 * v | 0},${120 * v | 0},1)`;
          ge.beginPath();
          ge.arc(x, y, r, 0, Math.PI * 2);
          ge.fill();
        }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const te = new THREE.CanvasTexture(e);
    te.colorSpace = THREE.SRGBColorSpace;
    const out = { map: t, emap: te };
    TEXC.set(key, out);
    return out;
  }
  /* windows on superstructure blocks: a tiling texture, 1 tile = 3 m x 2.6 m (one deck) */
  function winTex(key, o) {
    if (TEXC.has(key)) return TEXC.get(key);
    // 8 bays (24 m) by 2 decks (5.2 m) per tile, windows lit at random
    const W = 512, H = 256, NB = 8, ND = 2;
    const c = mkc(W, H), g = c.getContext('2d');
    const e = mkc(W, H), ge = e.getContext('2d');
    g.fillStyle = o.col;
    g.fillRect(0, 0, W, H);
    ge.fillStyle = '#000';
    ge.fillRect(0, 0, W, H);
    const R = W3.rng(o.seed || 5);
    const bw = W / NB, dh = H / ND;
    for (let d = 0; d < ND; d++) {
      const y0 = d * dh;
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(0, y0 + dh - 5, W, 3);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(0, y0 + dh - 8, W, 3);
      for (let b = 0; b < NB; b++) {
        for (let k = 0; k < (o.n || 1); k++) {
          if (!o.civil && R() < 0.55) continue;
          const ww = o.ww || 14, wh = o.wh || 18;
          const x = b * bw + (k + 0.5) * (bw / (o.n || 1)) - ww / 2;
          const y = y0 + dh * 0.3;
          g.fillStyle = '#0c0e10';
          if (o.round) {
            g.beginPath();
            g.arc(x + ww / 2, y + wh / 2, Math.min(ww, wh) * 0.4, 0, Math.PI * 2);
            g.fill();
          } else g.fillRect(x, y, ww, wh);
          if (R() < (o.litK == null ? 0.4 : o.litK)) {
            ge.fillStyle = `rgba(255,${190 + R() * 40 | 0},${110 + R() * 40 | 0},1)`;
            if (o.round) {
              ge.beginPath();
              ge.arc(x + ww / 2, y + wh / 2, Math.min(ww, wh) * 0.4, 0, Math.PI * 2);
              ge.fill();
            } else ge.fillRect(x + 1, y + 1, ww - 2, wh - 2);
          }
        }
      }
    }
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(0,0,0,${R() * 0.08})`;
      g.fillRect(R() * W, R() * H, 2 + R() * 6, 6 + R() * 40);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    const te = new THREE.CanvasTexture(e);
    te.colorSpace = THREE.SRGBColorSpace;
    te.wrapS = te.wrapT = THREE.RepeatWrapping;
    const out = { map: t, emap: te };
    TEXC.set(key, out);
    return out;
  }
  function deckTex() {
    if (TEXC.has('deck')) return TEXC.get('deck');
    const c = mkc(256, 256), g = c.getContext('2d');
    g.fillStyle = '#8a8070';
    g.fillRect(0, 0, 256, 256);
    const R = W3.rng(3);
    for (let y = 0; y < 256; y += 8) {
      const v = 0.85 + R() * 0.3;
      g.fillStyle = `rgba(${120 * v | 0},${110 * v | 0},${95 * v | 0},1)`;
      g.fillRect(0, y, 256, 7);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(0, y + 7, 256, 1);
      for (let x = R() * 60; x < 256; x += 40 + R() * 60) g.fillRect(x, y, 1, 7);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    TEXC.set('deck', t);
    return t;
  }
  /* hull from sections. o: fine (bow sharpness), sheer, flare, stem (rake m), clipper, transom,
     keelRise (aft), knuckle, tumble */
  function hullGeo2(L, B, F, D, o = {}) {
    const N = 48;
    const secP = []; // per station: [ [z, y] ... ] from deck edge (starboard) down to the keel
    const xs = [];
    const bowStart = 1 - (o.bowLen || 0.24), sternLen = o.sternLen || 0.12;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      let x = (u - 0.5) * L;
      // plan shape at the waterline and the deck
      let hbW, hbD;
      if (u > bowStart) {
        const k = (u - bowStart) / (1 - bowStart);
        hbW = Math.pow(Math.max(0, 1 - k), o.fine || 0.62);
        hbD = Math.pow(Math.max(0, 1 - k), (o.fine || 0.62) * 0.75) * (1 + (o.flare || 0.08) * k);
      } else if (u < sternLen) {
        const k = 1 - u / sternLen;
        hbW = o.transom ? 1 - 0.25 * k * k : 1 - 0.55 * k * k;
        hbD = o.transom ? 1 - 0.12 * k : 1 - 0.3 * k * k;
      } else {
        hbW = 1;
        hbD = 1;
      }
      hbW *= B / 2;
      hbD *= B / 2;
      const sheer = (o.sheer || 0.06) * F * (Math.pow(Math.max(0, u - 0.55) / 0.45, 2) * 2.2 + Math.pow(Math.max(0, 0.18 - u) / 0.18, 2) * 0.6);
      const top = F + sheer + (o.fcsl && u > o.fcsl ? o.fcslH || 2.4 : 0) + (o.poop && u < o.poop ? o.poopH || 2.2 : 0);
      // keel: rises at the forefoot and under the counter
      let keel = -D;
      if (u > 0.9) keel = -D * (1 - Math.pow((u - 0.9) / 0.1, 1.6) * 0.85);
      if (u < (o.keelRise || 0.07)) keel = -D * (0.35 + 0.65 * (u / (o.keelRise || 0.07)));
      // the stem: rake / clipper, pull the bow sections forward with height
      const stemK = u > 0.97 ? (u - 0.97) / 0.03 : 0;
      const pts = [];
      const M = 9;
      for (let k = 0; k <= M; k++) {
        const s = k / M; // 0 deck edge .. 1 keel centre
        let z, y;
        if (s < 0.45) {
          const q = s / 0.45;
          y = top + (0 - top) * q;
          z = hbD + (hbW - hbD) * q;
          if (o.tumble) z -= Math.sin(q * Math.PI) * B * 0.03;
        } else if (s < 0.8) {
          const q = (s - 0.45) / 0.35;
          const a = q * Math.PI / 2;
          y = 0 + (keel * 0.85) * Math.sin(a) * (1 - 0.05 * q);
          z = hbW * (1 - 0.18 * (1 - Math.cos(a)) * (1 - 0.5 * q));
        } else {
          const q = (s - 0.8) / 0.2;
          y = keel * 0.85 + (keel - keel * 0.85) * Math.sin(q * Math.PI / 2);
          z = hbW * 0.82 * (1 - q);
        }
        pts.push([z, y]);
      }
      secP.push(pts);
      const rake = (o.stem || 0.4) * (1 + (o.clipper ? 1.8 : 0));
      xs.push({ x, rake: stemK > 0 ? rake : 0, stemK, top });
    }
    const pos = [], uv = [], idx = [];
    const M1 = secP[0].length; // points per half section
    const RW = M1 * 2 - 1; // full section (starboard deck edge → keel → port deck edge)
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const { x } = xs[i];
      const pts = secP[i];
      for (let k = 0; k < RW; k++) {
        const side = k < M1 ? 1 : -1;
        const pk = k < M1 ? pts[k] : pts[RW - 1 - k];
        const y = pk[1];
        // stem rake: sections at the bow move forward with height
        const xr = x + (u > 0.9 ? (y + D) / (F + D) * (o.stem || 1.5) * Math.pow((u - 0.9) / 0.1, 2) * (o.clipper ? 3 : 1) : 0) + (u < 0.05 && !o.transom ? -(y + D) / (F + D) * 1.2 * (1 - u / 0.05) : 0);
        pos.push(xr, y, side * pk[0]);
        uv.push(u, (y + D) / (F + D + 4));
      }
    }
    for (let i = 0; i < N; i++)
      for (let k = 0; k < RW - 1; k++) {
        const a = i * RW + k, b = (i + 1) * RW + k;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    // transom / stern cap
    const c0 = pos.length / 3;
    pos.push(xs[0].x - 0.5, xs[0].top * 0.5, 0);
    uv.push(0, 0.5);
    for (let k = 0; k < RW - 1; k++) idx.push(c0, k + 1, k);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // deck
    const dp = [], du = [], di = [];
    for (let i = 0; i <= N; i++) {
      const pts = secP[i];
      const x = xs[i].x + (i === N ? (o.stem || 1.5) * (o.clipper ? 3 : 1) * ((pts[0][1] + D) / (F + D)) : 0);
      dp.push(x, pts[0][1] + 0.02, pts[0][0], x, pts[0][1] + 0.02, -pts[0][0]);
      du.push(x / 4, pts[0][0] / 4, x / 4, -pts[0][0] / 4);
    }
    for (let i = 0; i < N; i++) {
      const a = i * 2, b = (i + 1) * 2;
      di.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
    dg.setAttribute('uv', new THREE.Float32BufferAttribute(du, 2));
    dg.setIndex(di);
    dg.computeVertexNormals();
    return { hull: g, deck: dg, topAt: (u) => xs[Math.max(0, Math.min(N, Math.round(u * N)))].top, halfAt: (u) => secP[Math.max(0, Math.min(N, Math.round(u * N)))][0][0] };
  }
  /* box with UVs in metres on each face (for tiling window textures) */
  function boxM(w, h, d, x, y, z) {
    const g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    const ao = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i) < 0 ? 0.62 : 1.0;
      ao[i * 3] = ao[i * 3 + 1] = ao[i * 3 + 2] = k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(ao, 3));
    for (let i = 0; i < p.count; i++) {
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
      if (ny > 0.5) uv.setXY(i, px / 24, pz / 24);
      else if (nx > 0.5) uv.setXY(i, pz / 24, (py + h / 2) / 5.2);
      else uv.setXY(i, px / 24, (py + h / 2) / 5.2);
    }
    g.translate(x, y + h / 2, z);
    return g;
  }
  function cylG(r0, r1, h, x, y, z, seg = 14) {
    const g = new THREE.CylinderGeometry(r0, r1, h, seg);
    g.translate(x, y + h / 2, z);
    return g;
  }
  function beamG(a, b, r) {
    const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b);
    const d = Bv.clone().sub(A);
    const len = d.length();
    const g = new THREE.CylinderGeometry(r, r, len, 6);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate(A.x, A.y, A.z);
    return g;
  }
  /* ship presets: L, B, F (freeboard), D (draught), hull options, colours and a superstructure plan */
  const SHIPS = {
    battleship: { L: 230, B: 32, F: 9, D: 9, hull: { fine: 0.7, sheer: 0.12, flare: 0.1 }, hullC: '#5e6468', supC: '#6a7074', plan: 'bb' },
    kgv: { L: 227, B: 31, F: 9.5, D: 9.5, hull: { fine: 0.7, sheer: 0.08, flare: 0.14 }, hullC: '#5a6066', supC: '#687076', plan: 'bb', turrets: [[0.78, 4], [0.68, 2, 3.5], [0.2, 4, 0, 1]], funnels: [0.52, 0.4], tower: 'block' },
    hood: { L: 262, B: 32, F: 9.5, D: 9, hull: { fine: 0.72, sheer: 0.1, flare: 0.12 }, hullC: '#5c6268', supC: '#6a7076', plan: 'bb', turrets: [[0.8, 2], [0.72, 2, 3], [0.24, 2, 3, 1], [0.17, 2, 0, 1]], funnels: [0.55, 0.47], tower: 'tall' },
    bismarck: { L: 251, B: 36, F: 9, D: 9.3, hull: { fine: 0.75, sheer: 0.1, flare: 0.14, clipper: true }, hullC: '#6a7074', supC: '#767c80', plan: 'bb', turrets: [[0.81, 2], [0.73, 2, 3], [0.25, 2, 3, 1], [0.17, 2, 0, 1]], funnels: [0.5], cap: true, tower: 'tower', splinter: true },
    scharnhorst: { L: 235, B: 30, F: 8.5, D: 9.1, hull: { fine: 0.78, sheer: 0.12, flare: 0.16, clipper: true }, hullC: '#6a7074', supC: '#767c80', plan: 'bb', turrets: [[0.8, 3], [0.72, 3, 3], [0.2, 3, 0, 1]], funnels: [0.5], cap: true, tower: 'tower' },
    royaloak: { L: 190, B: 27, F: 8, D: 8.7, hull: { fine: 0.65, sheer: 0.1, flare: 0.06 }, hullC: '#5a6066', supC: '#686e74', plan: 'bb', turrets: [[0.8, 2], [0.72, 2, 3], [0.26, 2, 3, 1], [0.18, 2, 0, 1]], funnels: [0.55], tower: 'tripod' },
    warspite: { L: 196, B: 32, F: 8.5, D: 9, hull: { fine: 0.66, sheer: 0.1, flare: 0.08 }, hullC: '#5a6066', supC: '#686e74', plan: 'bb', turrets: [[0.8, 2], [0.72, 2, 3], [0.26, 2, 3, 1], [0.18, 2, 0, 1]], funnels: [0.5], tower: 'tall' },
    arizona: { L: 185, B: 29.6, F: 8, D: 8.8, hull: { fine: 0.65, sheer: 0.08 }, hullC: '#5c6264', supC: '#6a7072', plan: 'bb', turrets: [[0.8, 3], [0.71, 3, 3], [0.28, 3, 3, 1], [0.19, 3, 0, 1]], funnels: [0.52], tower: 'tripodUS' },
    yamato: { L: 263, B: 38.9, F: 10, D: 10.4, hull: { fine: 0.8, sheer: 0.16, flare: 0.14, bowLen: 0.28 }, hullC: '#5e6468', supC: '#6a7076', plan: 'bb', turrets: [[0.78, 3, 0, 0, 1.35], [0.69, 3, 4, 0, 1.35], [0.27, 3, 0, 1, 1.35]], funnels: [0.47], rake: 0.4, tower: 'yamato', big: 1.3 },
    kongo: { L: 222, B: 31, F: 8.5, D: 9.7, hull: { fine: 0.75, sheer: 0.12, flare: 0.1 }, hullC: '#5e6468', supC: '#6a7076', plan: 'bb', turrets: [[0.8, 2], [0.72, 2, 3], [0.3, 2, 0, 1], [0.2, 2, 0, 1]], funnels: [0.55, 0.45], tower: 'pagoda' },
    roma: { L: 240, B: 32.8, F: 9, D: 9.6, hull: { fine: 0.75, sheer: 0.08, flare: 0.1 }, hullC: '#747a7e', supC: '#80868a', plan: 'bb', turrets: [[0.79, 3], [0.7, 3, 4], [0.25, 3, 0, 1]], funnels: [0.5, 0.42], tower: 'tower' },
    strasbourg: { L: 215, B: 31, F: 9, D: 8.7, hull: { fine: 0.75, sheer: 0.1, flare: 0.12, clipper: true }, hullC: '#6a7074', supC: '#767c80', plan: 'bb', turrets: [[0.78, 4, 0, 0, 1.1], [0.68, 4, 3, 0, 1.1]], funnels: [0.45], cap: true, tower: 'tower' },
    bretagne: { L: 166, B: 27, F: 7.5, D: 9, hull: { fine: 0.6, sheer: 0.06 }, hullC: '#646a6e', supC: '#70767a', plan: 'bb', turrets: [[0.82, 2], [0.72, 2, 3], [0.5, 2], [0.28, 2, 3, 1], [0.18, 2, 0, 1]], funnels: [0.62, 0.4], tower: 'tripod' },
    cruiser: { L: 185, B: 20, F: 8, D: 6.5, hull: { fine: 0.7, sheer: 0.12, flare: 0.1 }, hullC: '#5e6468', supC: '#6a7076', plan: 'ca', turrets: [[0.8, 3], [0.72, 3, 2.6], [0.22, 3, 0, 1]], funnels: [0.52, 0.42] },
    county: { L: 192, B: 20.8, F: 9.5, D: 6.3, hull: { fine: 0.7, sheer: 0.1, flare: 0.06 }, hullC: '#5c6266', supC: '#6a7074', plan: 'ca', turrets: [[0.82, 2], [0.75, 2, 2.5], [0.25, 2, 2.5, 1], [0.18, 2, 0, 1]], funnels: [0.56, 0.49, 0.42], tall: 1 },
    leander: { L: 169, B: 17, F: 7, D: 5.8, hull: { fine: 0.72, sheer: 0.12, flare: 0.1 }, hullC: '#6a7074', supC: '#767c80', plan: 'ca', turrets: [[0.8, 2], [0.73, 2, 2.4], [0.26, 2, 2.4, 1], [0.19, 2, 0, 1]], funnels: [0.5], trunk: 1 },
    hipper: { L: 202, B: 21.3, F: 8, D: 7.2, hull: { fine: 0.75, sheer: 0.1, flare: 0.14, clipper: true }, hullC: '#6a7074', supC: '#767c80', plan: 'ca', turrets: [[0.8, 2], [0.73, 2, 2.6], [0.26, 2, 2.6, 1], [0.19, 2, 0, 1]], funnels: [0.5], cap: true, tower: 'tower' },
    grafspee: { L: 186, B: 21.6, F: 7.5, D: 7.3, hull: { fine: 0.72, sheer: 0.1, flare: 0.1 }, hullC: '#6a7074', supC: '#767c80', plan: 'ca', turrets: [[0.76, 3, 0, 0, 1.1], [0.24, 3, 0, 1, 1.1]], funnels: [0.5], tower: 'tower' },
    myoko: { L: 203, B: 20.7, F: 8, D: 6.4, hull: { fine: 0.78, sheer: 0.18, flare: 0.1 }, hullC: '#5e6468', supC: '#6a7076', plan: 'ca', turrets: [[0.82, 2], [0.75, 2, 2.2], [0.68, 2, 4.4], [0.27, 2, 2.4, 1], [0.2, 2, 0, 1]], funnels: [0.52, 0.45], rake: 0.35, tower: 'jbridge' },
    portland: { L: 186, B: 20, F: 8.5, D: 6.4, hull: { fine: 0.72, sheer: 0.1 }, hullC: '#5c6264', supC: '#6a7072', plan: 'ca', turrets: [[0.78, 3], [0.7, 3, 2.6], [0.22, 3, 0, 1]], funnels: [0.52, 0.44], tower: 'tripodUS' },
    destroyer: { L: 110, B: 11, F: 5.5, D: 3.6, hull: { fine: 0.8, sheer: 0.22, flare: 0.14, transom: true, fcsl: 0.62, fcslH: 2.2 }, hullC: '#5e6468', supC: '#6a7076', plan: 'dd', funnels: [0.55, 0.43] },
    tribal: { L: 115, B: 11.1, F: 5.8, D: 3.9, hull: { fine: 0.8, sheer: 0.22, flare: 0.14, transom: true, fcsl: 0.62, fcslH: 2.2 }, hullC: '#5e6468', supC: '#6a7076', plan: 'dd', funnels: [0.52, 0.42], twinMounts: 1 },
    fletcher: { L: 115, B: 12, F: 5.2, D: 4, hull: { fine: 0.8, sheer: 0.12, flare: 0.12, transom: true }, hullC: '#58606a', supC: '#646c76', plan: 'dd', funnels: [0.55, 0.45] },
    fourstack: { L: 96, B: 9.4, F: 5, D: 2.8, hull: { fine: 0.8, sheer: 0.1, transom: true, fcsl: 0.68, fcslH: 2 }, hullC: '#5e6468', supC: '#6a7076', plan: 'dd', funnels: [0.6, 0.53, 0.46, 0.39], thin: 1 },
    carrier: { L: 250, B: 28, F: 14, D: 8, hull: { fine: 0.62, sheer: 0.04, flare: 0.1 }, hullC: '#5a6068', supC: '#646c74', plan: 'cv', island: 1, deckC: '#6a6258', flag: 'us' },
    illustrious: { L: 230, B: 29, F: 14, D: 8.5, hull: { fine: 0.62, sheer: 0.04, flare: 0.1 }, hullC: '#6a7074', supC: '#767c80', plan: 'cv', island: 1, deckC: '#5a5a58', flag: 'uk', closedBow: 1 },
    jcarrier: { L: 250, B: 29, F: 13, D: 8.5, hull: { fine: 0.62, sheer: 0.04, flare: 0.1 }, hullC: '#5e6468', supC: '#6a7076', plan: 'cv', island: -1, deckC: '#9a7e52', flag: 'jp', sideFunnel: 1 },
    shoho: { L: 205, B: 20, F: 12, D: 6.6, hull: { fine: 0.62, sheer: 0.04 }, hullC: '#5e6468', supC: '#6a7076', plan: 'cv', island: 0, deckC: '#9a7e52', flag: 'jp', sideFunnel: 1 },
    escort: { L: 156, B: 20, F: 11, D: 6.3, hull: { fine: 0.55, sheer: 0.04, transom: true }, hullC: '#5a6068', supC: '#646c74', plan: 'cv', island: 1, small: 1, deckC: '#5e5a54', flag: 'us' },
    merchant: { L: 130, B: 17, F: 7, D: 7, hull: { fine: 0.5, sheer: 0.14, transom: false, fcsl: 0.9, fcslH: 2.4, poop: 0.1, poopH: 2.4 }, hullC: '#2a2a2c', supC: '#8a8474', plan: 'mer', rust: 0.7 },
    liberty: { L: 135, B: 17.3, F: 7.5, D: 8.5, hull: { fine: 0.5, sheer: 0.08, fcsl: 0.9, fcslH: 2.4 }, hullC: '#5a6064', supC: '#666c70', plan: 'mer', rust: 0.5 },
    tanker: { L: 150, B: 20, F: 5.5, D: 8.5, hull: { fine: 0.5, sheer: 0.08, fcsl: 0.9, fcslH: 2.6, poop: 0.14, poopH: 2.8 }, hullC: '#2a2a2c', supC: '#8a8474', plan: 'tank', rust: 0.7 },
    liner: { L: 208, B: 23.6, F: 11, D: 7, hull: { fine: 0.62, sheer: 0.06, flare: 0.06 }, hullC: '#5a5c5e', supC: '#7a7c7a', plan: 'liner', rust: 0.35 },
    gustloff: { L: 208, B: 23.6, F: 11.5, D: 7, hull: { fine: 0.64, sheer: 0.05, flare: 0.06 }, hullC: '#4a4e52', supC: '#72767a', plan: 'gustloff', rust: 0.3 },
    rawalpindi: { L: 167, B: 21.9, F: 10, D: 8.5, hull: { fine: 0.6, sheer: 0.08 }, hullC: '#1c1c1e', supC: '#b0a488', plan: 'liner', funnels2: 1, rust: 0.4 },
    kormoran: { L: 164, B: 20.2, F: 8, D: 8.5, hull: { fine: 0.5, sheer: 0.12, fcsl: 0.9, fcslH: 2.4, poop: 0.1, poopH: 2.2 }, hullC: '#2c2a28', supC: '#7a7060', plan: 'mer', rust: 0.8 },
    transport: { L: 120, B: 16, F: 7, D: 6.5, hull: { fine: 0.5, sheer: 0.16, fcsl: 0.9, fcslH: 2.4, poop: 0.1, poopH: 2.2 }, hullC: '#3a3a36', supC: '#5a5a50', plan: 'mer', rust: 0.6 },
    coaster: { L: 60, B: 9, F: 3.5, D: 3.5, hull: { fine: 0.5, sheer: 0.18, fcsl: 0.88, fcslH: 1.6, poop: 0.14, poopH: 1.8 }, hullC: '#262626', supC: '#6a6458', plan: 'coast', rust: 0.8 },
    corvette: { L: 62, B: 10, F: 4.5, D: 3.5, hull: { fine: 0.6, sheer: 0.3, flare: 0.14, fcsl: 0.6, fcslH: 2.2 }, hullC: '#6a6e70', supC: '#7a7e80', plan: 'corv' },
    uboat: { L: 67, B: 6.2, F: 1.4, D: 4.7, hull: { fine: 0.9, sheer: 0.5, stem: 1.2 }, hullC: '#4a5054', supC: '#565c60', plan: 'sub', anti: '#3a3c3c' },
    pt: { L: 24, B: 6, F: 1.6, D: 1.2, hull: { fine: 0.8, sheer: 0.3, transom: true }, hullC: '#2a3a30', supC: '#34443a', plan: 'pt' },
    eboat: { L: 35, B: 5.3, F: 1.8, D: 1.6, hull: { fine: 0.85, sheer: 0.4, transom: true }, hullC: '#5a6064', supC: '#666c70', plan: 'eboat' },
    fishing: { L: 13, B: 4.2, F: 1.3, D: 1.4, hull: { fine: 0.6, sheer: 0.5, stem: 0.6 }, hullC: '#3a3024', supC: '#5a4a38', plan: 'fish', anti: '#2a2420', boot: '#1a1612', wood: 1 },
    schooner: { L: 30, B: 7, F: 2.2, D: 2.4, hull: { fine: 0.6, sheer: 0.45, stem: 1.2 }, hullC: '#2e2820', supC: '#4a3e30', plan: 'schooner', anti: '#2a2420', boot: '#1a1612', wood: 1 },
    lifeboat: { L: 8.5, B: 2.7, F: 0.8, D: 0.6, hull: { fine: 0.7, sheer: 0.4, bowLen: 0.4, sternLen: 0.35 }, hullC: '#d8d4c8', supC: '#d8d4c8', plan: 'none', anti: '#d8d4c8', boot: '#d8d4c8' },
    smallboat: { L: 9, B: 2.8, F: 0.9, D: 0.7, hull: { fine: 0.7, sheer: 0.35 }, hullC: '#3a3a36', supC: '#4a4a44', plan: 'launch' },
    daihatsu: { L: 14.8, B: 3.4, F: 1.4, D: 0.8, hull: { fine: 0.3, sheer: 0.2, transom: true }, hullC: '#4a4c44', supC: '#565850', plan: 'none' },
    paddle: { L: 70, B: 9, F: 3.5, D: 2.2, hull: { fine: 0.6, sheer: 0.1 }, hullC: '#1c1c1c', supC: '#d0ccc0', plan: 'paddle' },
    lst: { L: 100, B: 15, F: 7, D: 3, hull: { fine: 0.28, sheer: 0.04, transom: true, bowLen: 0.1 }, hullC: '#4a5054', supC: '#565c60', plan: 'lst' },
    lct: { L: 58, B: 9.4, F: 2.2, D: 1.2, hull: { fine: 0.1, sheer: 0.02, transom: true, bowLen: 0.05 }, hullC: '#4a5054', supC: '#565c60', plan: 'lct' },
    lcvp: { L: 11, B: 3.2, F: 1.6, D: 0.6, hull: { fine: 0.05, sheer: 0.02, transom: true, bowLen: 0.05 }, hullC: '#4a5048', supC: '#565c54', plan: 'lcvp' },
    hulk: { L: 110, B: 15, F: 5, D: 6, hull: { fine: 0.5, sheer: 0.1 }, hullC: '#2a2622', supC: '#3a3430', plan: 'hulk', rust: 1 },
  };
  const ALIASES = { yamato: 'yamato', musashi: 'yamato', boat: 'smallboat', freighter: 'merchant', cargo: 'merchant' };
  function turret2(M, barrels, big, o = {}) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4 * big, 3.8 * big, 2.2 * big, 18), M);
    base.position.y = 1.1 * big;
    g.add(base);
    // gunhouse: sloped front
    const s = new THREE.Shape();
    s.moveTo(-4.2 * big, 0);
    s.lineTo(4.6 * big, 0);
    s.lineTo(3.4 * big, 2.8 * big);
    s.lineTo(-4.2 * big, 3.0 * big);
    s.closePath();
    const hw = (barrels > 2 ? 3.9 : 3.3) * big * (barrels > 3 ? 1.15 : 1);
    const hg = new THREE.ExtrudeGeometry(s, { depth: hw * 2, bevelEnabled: true, bevelSize: 0.25 * big, bevelThickness: 0.25 * big, bevelSegments: 1 });
    hg.translate(0, 1.9 * big, -hw);
    const house = new THREE.Mesh(hg, M);
    g.add(house);
    const rf = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * big, 0.35 * big, 2 * big, 8).rotateZ(Math.PI / 2), M);
    rf.position.set(-3.6 * big, 5.1 * big, 0);
    g.add(rf);
    const bl = o.barrel || 16;
    for (let i = 0; i < barrels; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * big, 0.48 * big, bl * big, 8), M);
      b.rotation.z = -Math.PI / 2 + (o.elev || 0.03);
      b.position.set((4.2 + bl / 2) * big, 3.4 * big, (i - (barrels - 1) / 2) * (barrels > 3 ? 1.5 : 1.8) * big);
      g.add(b);
    }
    g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    return g;
  }
  function ship(type = 'destroyer', o = {}) {
    T();
    const key = SHIPS[type] ? type : SHIPS[ALIASES[type]] ? ALIASES[type] : 'destroyer';
    const P = SHIPS[key];
    const { L, B, F, D } = P;
    const g = new THREE.Group();
    const hullC = o.color || P.hullC, supC = o.sup || P.supC;
    const lit = o.lit || 0;
    // ---- materials
    const ports = [];
    const civil = /mer|tank|liner|coast|schooner|fish|paddle|gustloff/.test(P.plan);
    const lin = P.plan === 'liner' || P.plan === 'gustloff';
    if (civil) ports.push({ v: (D + F * 0.72) / (F + D + 4), gap: lin ? 2.6 : 4, lit: 0.35, r: 1.6, u0: 0.12, u1: 0.9 });
    if (lin) ports.push({ v: (D + F * 0.45) / (F + D + 4), gap: 3, lit: 0.25, r: 1.5, u0: 0.1, u1: 0.92 });
    if (P.plan === 'gustloff') ports.push({ v: (D + F * 0.2) / (F + D + 4), gap: 3.4, lit: 0.12, r: 1.4, u0: 0.14, u1: 0.88 });
    if (/bb|ca/.test(P.plan)) ports.push({ v: (D + F * 0.7) / (F + D + 4), gap: 4.5, lit: 0.2, r: 1.2, u0: 0.1, u1: 0.8, skip: 0.3 });
    const ht = hullTex('hull|' + key + '|' + hullC, { hull: hullC, anti: P.anti || '#4a2620', boot: P.boot || '#161616', bootH: 0.035, wl: D / (F + D + 4), L, ports, rust: P.rust || 0.3, seed: L | 0 });
    const HM = new THREE.MeshStandardMaterial({ map: ht.map, color: '#ffffff', roughness: 0.78, metalness: 0.2, emissiveMap: ht.emap, emissive: new THREE.Color(lit ? '#ffb070' : '#000000'), emissiveIntensity: lit ? 0.8 * lit : 0 });
    const wt = winTex('win|' + (civil ? 'civ' : 'war') + '|' + supC, { col: supC, civil, n: civil ? (lin ? 3 : 2) : 1, ww: civil ? 12 : 10, wh: civil ? 20 : 10, round: !civil, litK: civil ? 0.45 : 0.25 });
    // the enclosed promenade deck of a liner: one long run of big windows
    let PM = null;
    if (P.plan === 'gustloff') {
      const pt = winTex('prom|' + supC, { col: supC, civil: true, n: 1, ww: 50, wh: 64, litK: 0.3, seed: 9 });
      const pmap = pt.map.clone(), pem = pt.emap.clone();
      pmap.needsUpdate = pem.needsUpdate = true;
      PM = new THREE.MeshStandardMaterial({ map: pmap, color: '#ffffff', vertexColors: true, roughness: 0.6, metalness: 0.25, emissiveMap: pem, emissive: new THREE.Color(lit ? '#ffb070' : '#000000'), emissiveIntensity: lit ? 0.55 * lit : 0 });
    }
    const BM = new THREE.MeshStandardMaterial({ color: o.boatC || '#a4a6a2', roughness: 0.6, metalness: 0.1 });
    const wmap = wt.map.clone(), wem = wt.emap.clone();
    wmap.needsUpdate = wem.needsUpdate = true;
    const SM = new THREE.MeshStandardMaterial({ map: wmap, color: '#ffffff', vertexColors: true, roughness: 0.72, metalness: 0.2, emissiveMap: wem, emissive: new THREE.Color(lit ? '#ffb070' : '#000000'), emissiveIntensity: lit ? 0.55 * lit : 0 });
    const GM = new THREE.MeshStandardMaterial({ color: supC, roughness: 0.7, metalness: 0.25 });
    const DKc = P.deckC || (P.wood ? '#5a4a38' : /bb|ca/.test(P.plan) ? '#7a7264' : '#4a4642');
    const dt = deckTex().clone();
    dt.needsUpdate = true;
    const DM = new THREE.MeshStandardMaterial({ map: dt, color: DKc, roughness: 0.92 });
    const BK = new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.6, metalness: 0.2 });
    const acc = { s: [], g: [], k: [], d: [], p: [], b: [] }; // superstructure (windows), gear (plain), black, deck, promenade, boats
    // ---- hull
    const H0 = hullGeo2(L, B, F, D, Object.assign({}, P.hull || {}));
    const hullM = new THREE.Mesh(H0.hull, HM);
    g.add(hullM);
    const deckM = new THREE.Mesh(H0.deck, DM);
    g.add(deckM);
    const X = (u) => (u - 0.5) * L;
    const top = (u) => H0.topAt(u);
    const big = P.big || 1;
    const turrets = [];
    const lights = [];
    const addTurret = (u, barrels, lift = 0, aft = 0, sc = 1) => {
      const bs = (P.plan === 'ca' ? 0.72 : P.plan === 'dd' ? 0.4 : 1.12) * sc * big;
      const t = turret2(GM, barrels, bs, { barrel: P.plan === 'ca' ? 12 : P.plan === 'dd' ? 9 : 17 });
      t.position.set(X(u), top(u) + lift, 0);
      if (aft) t.rotation.y = Math.PI;
      if (lift) acc.g.push(cylG(3.4 * bs, 3.8 * bs, lift, X(u), top(u), 0, 16));
      g.add(t);
      turrets.push(t);
    };
    const funnel = (u, r, h, o2 = {}) => {
      const x = X(u), y = top(u);
      const fg = new THREE.CylinderGeometry(r * (o2.oval ? 1 : 1), r * 1.05, h, 16);
      fg.scale(1.45, 1, 1);
      fg.translate(0, h / 2, 0);
      if (P.rake) fg.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, 0).multiply(new THREE.Matrix4().set(1, -P.rake, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)));
      fg.translate(x, y, 0);
      acc.g.push(fg);
      const cap = new THREE.CylinderGeometry(r * 1.02, r * 1.02, h * 0.12, 16);
      cap.scale(1.45, 1, 1);
      cap.translate(x - (P.rake || 0) * h, y + h * 0.95, 0);
      acc.k.push(cap);
      if (P.cap) {
        const c2 = new THREE.CylinderGeometry(r * 1.5, r * 1.3, 0.5, 16);
        c2.scale(1.4, 1, 1);
        c2.translate(x, y + h + 0.3, 0);
        acc.k.push(c2);
      }
    };
    const tops = [];
    const mastPole = (x, y, h, r = 0.4) => {
      acc.g.push(cylG(r * 0.6, r, h, x, y, 0, 6));
      acc.g.push(new THREE.BoxGeometry(0.3, 0.3, h * 0.35).translate(x, y + h * 0.78, 0));
      tops.push([x, y + h, 0], [x, y + h * 0.78, h * 0.17], [x, y + h * 0.78, -h * 0.17]);
    };
    const tripod = (x, y, h) => {
      tops.push([x, y + h, 0]);
      acc.g.push(cylG(0.5, 0.9, h, x, y, 0, 8));
      acc.g.push(beamG([x - h * 0.28, y, h * 0.2], [x, y + h * 0.85, 0], 0.45), beamG([x - h * 0.28, y, -h * 0.2], [x, y + h * 0.85, 0], 0.45));
      acc.g.push(new THREE.BoxGeometry(0.3, 0.3, h * 0.4).translate(x, y + h * 0.72, 0));
      acc.s.push(boxM(4, 2.6, 4, x, y + h * 0.82, 0));
    };
    const aa = (n, u0, u1, y0) => {
      for (let i = 0; i < n; i++) {
        const u = u0 + (u1 - u0) * (i / Math.max(1, n - 1));
        for (const sd of [1, -1]) {
          const x = X(u), hb = H0.halfAt(u) * 0.75;
          acc.g.push(cylG(0.9, 1.0, 1, x, (y0 || top(u)), sd * hb, 8));
          acc.g.push(beamG([x, (y0 || top(u)) + 1.2, sd * hb], [x + 2.2, (y0 || top(u)) + 2.2, sd * hb], 0.1));
        }
      }
    };
    const boats = (u0, u1, y, off) => {
      for (let u = u0; u <= u1; u += 0.04)
        for (const sd of [1, -1]) {
          const bg = new THREE.CapsuleGeometry(0.9, 6, 3, 8);
          bg.rotateZ(Math.PI / 2);
          bg.scale(1, 0.6, 1);
          bg.translate(X(u), y + 0.8, sd * off);
          acc.s.push(bg);
        }
    };
    // ---- superstructure plans
    const plan = P.plan;
    if (plan === 'bb') {
      const T0 = P.turrets || [[0.78, 3], [0.69, 3, 3.5], [0.24, 3, 0, 1]];
      for (const [u, b, lift, aft, sc] of T0) addTurret(u, b, lift || 0, aft || 0, sc || 1);
      const fU = P.funnels || [0.5];
      const bu = Math.max(...T0.filter((q) => !q[3]).map((q) => q[0])) - 0.13 - (T0.filter((q) => !q[3]).length > 1 ? 0.0 : 0);
      const aftU = Math.min(...fU) - 0.08;
      const y0 = top(0.5);
      // citadel superstructure
      acc.s.push(boxM(L * (bu - aftU), 3.2 * big, B * 0.52, X((bu + aftU) / 2), y0, 0));
      acc.s.push(boxM(L * (bu - aftU) * 0.8, 3.0 * big, B * 0.42, X((bu + aftU) / 2 + 0.01), y0 + 3.2 * big, 0));
      // bridge tower
      const tw = P.tower || 'block';
      const tx = X(bu - 0.01);
      if (tw === 'pagoda' || tw === 'yamato') {
        const hT = tw === 'yamato' ? 32 : 36;
        for (let k = 0; k < 7; k++) acc.s.push(boxM((tw === 'yamato' ? 12 : 10) - k * 0.9, hT / 7, (tw === 'yamato' ? 11 : 9) - k * (tw === 'yamato' ? 0.9 : 0.6) + (k % 2 ? 1.2 : 0), tx, y0 + 6 * big + (k * hT) / 7, 0));
        acc.g.push(new THREE.BoxGeometry(3, 1.2, tw === 'yamato' ? 15 : 12).translate(tx, y0 + 6 * big + hT + 0.8, 0));
        acc.g.push(cylG(0.4, 0.6, 10, tx - 2, y0 + 6 * big + hT, 0, 6));
      } else if (tw === 'tripod' || tw === 'tripodUS') {
        acc.s.push(boxM(12, 5, 12, tx, y0 + 6 * big, 0));
        tripod(tx - 3, y0 + 11, 22);
        if (tw === 'tripodUS') tripod(X(aftU - 0.05), y0 + 3, 20);
      } else if (tw === 'tower' || tw === 'tall') {
        const hT = tw === 'tall' ? 22 : 18;
        acc.s.push(boxM(14, hT * 0.45, 10, tx, y0 + 6 * big, 0));
        acc.s.push(boxM(9, hT * 0.4, 7.5, tx - 1, y0 + 6 * big + hT * 0.45, 0));
        acc.s.push(boxM(6, hT * 0.25, 5, tx - 1.5, y0 + 6 * big + hT * 0.85, 0));
        acc.g.push(cylG(2.6, 2.6, 2, tx - 1.5, y0 + 6 * big + hT * 1.1, 0, 12));
        acc.g.push(new THREE.BoxGeometry(1.4, 1.2, 9).translate(tx - 1.5, y0 + 6 * big + hT * 1.1 + 2.4, 0));
        mastPole(tx - 4, y0 + 6 * big + hT * 0.8, 16);
      } else {
        acc.s.push(boxM(16, 7, 14, tx, y0 + 6 * big, 0));
        acc.s.push(boxM(10, 6, 9, tx - 1, y0 + 13 * big, 0));
        acc.g.push(new THREE.BoxGeometry(2, 1.4, 11).translate(tx - 1, y0 + 19.8 * big, 0));
        tripod(tx - 6, y0 + 16, 18);
      }
      // funnels and after structure
      for (const fu of fU) funnel(fu, 3.6 * big, 14 * big + (P.tall ? 3 : 0));
      acc.s.push(boxM(14, 5, 10, X(aftU - 0.03), y0 + 6 * big, 0));
      mastPole(X(aftU - 0.05), y0 + 11, 18, 0.5);
      // secondary turrets and AA
      for (const u of [0.58, 0.46, 0.36]) for (const sd of [1, -1]) {
        const st2 = turret2(GM, 2, 0.42, { barrel: 7 });
        st2.position.set(X(u), y0 + 3.2 * big, sd * B * 0.3);
        st2.rotation.y = sd > 0 ? -0.6 : 0.6;
        g.add(st2);
      }
      aa(4, 0.4, 0.62, y0 + 6.4 * big);
      boats(0.36, 0.44, y0 + 6.2 * big, B * 0.2);
    } else if (plan === 'ca') {
      const T0 = P.turrets || [[0.8, 3], [0.72, 3, 2.6], [0.22, 3, 0, 1]];
      for (const [u, b, lift, aft, sc] of T0) addTurret(u, b, lift || 0, aft || 0, sc || 1);
      const fwdU = Math.max(...T0.filter((q) => !q[3]).map((q) => q[0])) - 0.1 - (T0.filter((q) => !q[3]).length > 2 ? 0.02 : 0);
      const fU = P.funnels || [0.5];
      const y0 = top(0.5);
      const aftU = Math.min(...fU) - 0.1;
      acc.s.push(boxM(L * (fwdU - aftU), 2.8, B * 0.5, X((fwdU + aftU) / 2), y0, 0));
      const tx = X(fwdU);
      if (P.tower === 'jbridge') {
        for (let k = 0; k < 5; k++) acc.s.push(boxM(12 - k * 1.2, 3.2, 12 - k * 1.3, tx - k * 0.5, y0 + 2.8 + k * 3.2, 0));
        tripod(tx - 7, y0 + 12, 16);
      } else if (P.tower === 'tower') {
        acc.s.push(boxM(10, 8, 9, tx, y0 + 2.8, 0));
        acc.s.push(boxM(7, 6, 6, tx - 1, y0 + 10.8, 0));
        acc.g.push(cylG(2.2, 2.2, 1.8, tx - 1, y0 + 16.8, 0, 12));
        mastPole(tx - 4, y0 + 14, 14);
      } else if (P.tower === 'tripodUS') {
        acc.s.push(boxM(11, 6, 10, tx, y0 + 2.8, 0));
        tripod(tx - 2, y0 + 8, 18);
        tripod(X(aftU), y0 + 2.8, 15);
      } else {
        acc.s.push(boxM(11, 7, 10, tx, y0 + 2.8, 0));
        acc.s.push(boxM(7, 4, 7, tx - 1, y0 + 9.8, 0));
        tripod(tx - 5, y0 + 10, 16);
      }
      for (const fu of fU) funnel(fu, (P.trunk ? 3.4 : 2.4), (P.tall ? 15 : 11));
      mastPole(X(aftU - 0.04), y0 + 2.8, 16, 0.4);
      aa(3, 0.4, 0.58, y0 + 2.9);
      boats(0.42, 0.5, y0 + 2.8, B * 0.2);
      // catapult and floatplane amidships
      acc.g.push(new THREE.BoxGeometry(16, 0.5, 1.2).translate(X(Math.min(...fU) - 0.07), y0 + 3.2, 0).rotateY(0));
    } else if (plan === 'dd') {
      const y0 = top(0.5);
      const fcY = top(0.8);
      const mounts = P.twinMounts ? [[0.85, 2, 0], [0.77, 2, 1.8], [0.2, 2, 1.2, 1], [0.12, 2, 0, 1]] : [[0.86, 1, 0], [0.78, 1, 1.8], [0.22, 1, 1.2, 1], [0.13, 1, 0, 1]];
      for (const [u, b, lift, aft] of mounts) {
        const tt = new THREE.Group();
        tt.add(new THREE.Mesh(boxM(4.6, 2.4, 3.8, 0.6, 0, 0), GM));
        for (let i = 0; i < b; i++) {
          const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 6, 6), GM);
          bb.rotation.z = -Math.PI / 2 + 0.05;
          bb.position.set(4.6, 1.5, (i - (b - 1) / 2) * 1.0);
          tt.add(bb);
        }
        tt.position.set(X(u), top(u) + (lift || 0), 0);
        if (lift) acc.g.push(cylG(1.8, 1.8, lift, X(u), top(u), 0, 10));
        if (aft) tt.rotation.y = Math.PI;
        g.add(tt);
        turrets.push(tt);
      }
      const bu = 0.7;
      acc.s.push(boxM(12, 3.2, 7, X(bu), fcY, 0));
      acc.s.push(boxM(7, 3, 6, X(bu) - 1, fcY + 3.2, 0));
      acc.g.push(new THREE.BoxGeometry(2.4, 1.2, 7.6).translate(X(bu) - 1, fcY + 6.4, 0));
      const fU = P.funnels || [0.55, 0.43];
      for (const fu of fU) funnel(fu, P.thin ? 0.9 : 1.7, P.thin ? 8 : 7.5);
      mastPole(X(bu) - 6, fcY + 3, 15, 0.3);
      // torpedo tubes
      for (const u of [0.48, 0.36]) acc.g.push(new THREE.CylinderGeometry(0.35, 0.35, 7, 8).rotateZ(Math.PI / 2).translate(X(u), y0 + 1.3, 0.5), new THREE.CylinderGeometry(0.35, 0.35, 7, 8).rotateZ(Math.PI / 2).translate(X(u), y0 + 1.3, -0.5), cylG(1.2, 1.2, 0.8, X(u), y0, 0, 10));
      acc.s.push(boxM(8, 2.6, 5, X(0.3), y0, 0));
      aa(2, 0.4, 0.5, y0 + 0.2);
    } else if (plan === 'cv') {
      const fy = F + 1.5;
      const fd = new THREE.BoxGeometry(L * (P.closedBow ? 0.94 : 0.98), 1.2, B * (P.small ? 1.1 : 1.3));
      fd.translate(P.closedBow ? -L * 0.03 : 0, fy, 0);
      // flight deck with markings (canvas)
      const fdTex = flightDeckTex(key, P);
      const fdM = new THREE.MeshStandardMaterial({ map: fdTex, roughness: 0.85, color: '#ffffff' });
      const fdMesh = new THREE.Mesh(fd, [GM, GM, fdM, GM, GM, GM]);
      g.add(fdMesh);
      acc.s.push(boxM(L * 0.88, fy - F, B * 1.02, -L * 0.02, F, 0));
      // supports under the deck overhang
      for (let u = 0.1; u < 0.95; u += 0.06) for (const sd of [1, -1]) acc.g.push(beamG([X(u), F, sd * B * 0.5], [X(u), fy - 0.6, sd * B * 0.62], 0.3));
      if (P.island) {
        const iz = P.island * B * 0.55;
        const ix = X(0.56);
        acc.s.push(boxM(P.small ? 10 : 24, P.small ? 6 : 9, P.small ? 5 : 7, ix, fy + 0.6, iz));
        acc.s.push(boxM(P.small ? 6 : 14, 5, P.small ? 4 : 6, ix + 1, fy + (P.small ? 6.6 : 9.6), iz));
        const fg = new THREE.CylinderGeometry(3, 3.4, 9, 12);
        fg.scale(1.5, 1, 1);
        fg.translate(ix - 5, fy + 13, iz);
        acc.g.push(fg);
        acc.k.push(new THREE.CylinderGeometry(3.05, 3.05, 1, 12).scale(1.5, 1, 1).translate(ix - 5, fy + 17.2, iz));
        tripod(ix + 3, fy + 14.6, 12);
      }
      if (P.sideFunnel) {
        const fg = new THREE.CylinderGeometry(2.4, 2.4, 12, 10);
        fg.rotateX(P.island < 0 ? -1.1 : 1.1);
        fg.translate(X(0.5), F - 1, (P.island < 0 ? 1 : -1) * B * 0.62);
        acc.k.push(fg);
      }
      // parked aircraft at the stern of the deck
      if (o.planes !== false) {
        const pg = new THREE.BoxGeometry(9, 0.8, 1.2), wg = new THREE.BoxGeometry(2.2, 0.25, 12);
        const n = P.small ? 8 : 14;
        for (let i = 0; i < n; i++) {
          const x = X(0.12) + Math.floor(i / 3) * 11, z = ((i % 3) - 1) * 11;
          acc.g.push(pg.clone().translate(x, fy + 1.2, z), wg.clone().translate(x + 1, fy + 1.1, z));
        }
      }
    } else if (plan === 'mer' || plan === 'tank' || plan === 'coast') {
      const y0 = top(0.5);
      const bu = plan === 'tank' ? 0.62 : plan === 'coast' ? 0.3 : 0.5;
      const sc = plan === 'coast' ? 0.55 : 1;
      acc.s.push(boxM(18 * sc, 3.2, B * 0.8, X(bu), y0, 0));
      acc.s.push(boxM(13 * sc, 2.8, B * 0.7, X(bu) - 1, y0 + 3.2, 0));
      acc.s.push(boxM(7 * sc, 2.6, B * 0.55, X(bu), y0 + 6, 0));
      acc.g.push(new THREE.BoxGeometry(2 * sc, 0.4, B * 0.95).translate(X(bu) + 3, y0 + 8.6, 0));
      const fu = plan === 'tank' ? 0.1 : bu - 0.07;
      if (plan === 'tank') acc.s.push(boxM(16, 3, B * 0.8, X(0.1), top(0.1), 0));
      const fg = new THREE.CylinderGeometry(2.1 * sc, 2.3 * sc, 9 * sc, 14);
      fg.scale(1.3, 1, 1);
      fg.translate(X(fu), (plan === 'tank' ? top(0.1) + 3 : y0 + 3.2) + 4.5 * sc, 0);
      acc.g.push(fg);
      acc.k.push(new THREE.CylinderGeometry(2.15 * sc, 2.15 * sc, 1.6 * sc, 14).scale(1.3, 1, 1).translate(X(fu), (plan === 'tank' ? top(0.1) + 3 : y0 + 3.2) + 8.4 * sc, 0));
      if (plan === 'tank') {
        acc.g.push(new THREE.BoxGeometry(L * 0.5, 0.3, 1.6).translate(X(0.35), top(0.35) + 2.2, 0));
        for (let u = 0.2; u < 0.85; u += 0.05) acc.g.push(cylG(0.15, 0.15, 2.2, X(u), top(u), 0, 5));
        mastPole(X(0.86), top(0.86), 14, 0.3);
      } else {
        for (const u of plan === 'coast' ? [0.75] : [0.8, 0.22]) {
          mastPole(X(u), top(u), 17 * sc, 0.4);
          acc.g.push(beamG([X(u), top(u) + 1, 0], [X(u) + (u > 0.5 ? -9 : 9) * sc, top(u) + 7 * sc, 0], 0.18));
          acc.g.push(beamG([X(u) - 1, top(u) + 1, 0], [X(u) + (u > 0.5 ? -9 : 9) * sc, top(u) + 7 * sc, 2], 0.14));
        }
        for (const u of plan === 'coast' ? [0.62, 0.5] : [0.86, 0.72, 0.3, 0.16]) acc.d.push(boxM(9 * sc, 1.2, B * 0.5, X(u), top(u), 0));
        if (o.cargo !== false && plan !== 'coast') for (const u of [0.72, 0.3]) acc.g.push(boxM(6, 2, 4, X(u) + 2, top(u) + 1.2, 1.5));
      }
      boats(bu - 0.02, bu + 0.02, y0 + 3.2, B * 0.38);
    } else if (plan === 'liner') {
      const y0 = top(0.5);
      const decks = 4;
      for (let k = 0; k < decks; k++) acc.s.push(boxM(L * (0.62 - k * 0.07), 2.7, B * (0.96 - k * 0.06), X(0.48 + k * 0.01), y0 + k * 2.7, 0));
      acc.s.push(boxM(10, 3, B * 0.5, X(0.72), y0 + decks * 2.7, 0));
      acc.g.push(new THREE.BoxGeometry(3, 0.4, B * 0.98).translate(X(0.74), y0 + decks * 2.7 + 3.2, 0));
      const fl = P.funnels2 ? [0.52, 0.4] : [0.47];
      for (const fu of fl) {
        const fg = new THREE.CylinderGeometry(3.3, 3.6, 12, 16);
        fg.scale(1.5, 1, 1);
        fg.translate(X(fu), y0 + decks * 2.7 + 6, 0);
        acc.g.push(fg);
        acc.k.push(new THREE.CylinderGeometry(3.35, 3.35, 2, 16).scale(1.5, 1, 1).translate(X(fu), y0 + decks * 2.7 + 11.2, 0));
      }
      mastPole(X(0.84), top(0.84), 22, 0.45);
      mastPole(X(0.16), top(0.16), 18, 0.4);
      // lifeboats in davits along the boat deck
      for (let u = 0.26; u < 0.7; u += 0.035)
        for (const sd of [1, -1]) {
          const bg = new THREE.CapsuleGeometry(1.0, 6.5, 3, 8);
          bg.rotateZ(Math.PI / 2);
          bg.scale(1, 0.7, 1);
          bg.translate(X(u), y0 + decks * 2.7 + 1.2, sd * B * 0.47);
          acc.d.push(bg);
          acc.g.push(beamG([X(u) - 2.5, y0 + (decks - 1) * 2.7, sd * B * 0.45], [X(u) - 2.5, y0 + decks * 2.7 + 2.6, sd * B * 0.5], 0.15));
        }
      lights.push([X(0.84), top(0.84) + 22, 0], [X(0.16), top(0.16) + 18, 0]);
    } else if (plan === 'gustloff') {
      // Wilhelm Gustloff (1937): a long flush superstructure, the promenade deck glazed end to end,
      // the boat deck above with twenty-two boats in davits, one raked oval funnel, two masts
      const y0 = top(0.5);
      const a0 = 0.2, a1 = 0.77, len = L * (a1 - a0), xc = X((a0 + a1) / 2);
      acc.p.push(boxM(len, 2.9, B * 0.97, xc, y0, 0));
      acc.s.push(boxM(len * 0.97, 2.7, B * 0.8, xc + len * 0.01, y0 + 2.9, 0));
      acc.g.push(new THREE.BoxGeometry(len * 0.98, 0.25, B * 0.99).translate(xc, y0 + 2.9 + 0.12, 0));
      acc.s.push(boxM(len * 0.5, 2.5, B * 0.52, X(0.53), y0 + 5.6, 0));
      // the bridge: stepped front, wheelhouse and wings
      const bx = X(a1) - 5;
      acc.s.push(boxM(9, 2.6, B * 0.74, bx, y0 + 5.6, 0));
      acc.s.push(boxM(6.5, 2.5, B * 0.5, bx - 0.8, y0 + 8.2, 0));
      acc.g.push(new THREE.BoxGeometry(2.4, 0.3, B * 1.0).translate(bx + 2.8, y0 + 8.25, 0));
      acc.g.push(new THREE.BoxGeometry(0.4, 1.1, B * 0.74).translate(bx + 4.6, y0 + 8.2 + 0.55, 0));
      // the funnel
      const fx = X(0.5), fb = y0 + 8.1, fh = 11.5, rk = 0.14;
      const shear = new THREE.Matrix4().set(1, -rk, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
      const fg = new THREE.CylinderGeometry(3.1, 3.5, fh, 24).scale(1.6, 1, 1).translate(0, fh / 2, 0);
      fg.applyMatrix4(shear);
      fg.translate(fx, fb, 0);
      acc.g.push(fg);
      const cp = new THREE.CylinderGeometry(3.14, 3.18, 1.8, 24).scale(1.6, 1, 1).translate(0, fh - 0.9, 0);
      cp.applyMatrix4(shear);
      cp.translate(fx, fb, 0);
      acc.k.push(cp);
      const lip = new THREE.CylinderGeometry(3.35, 3.2, 0.3, 24).scale(1.6, 1, 1).translate(0, fh + 0.1, 0);
      lip.applyMatrix4(shear);
      lip.translate(fx, fb, 0);
      acc.k.push(lip);
      acc.g.push(new THREE.CylinderGeometry(4.2, 4.4, 1.2, 24).scale(1.5, 1, 1).translate(fx, fb, 0));
      // ventilator cowls and a few deck houses
      for (const [u, sd] of [[0.44, 1], [0.44, -1], [0.58, 1], [0.58, -1], [0.3, 1], [0.3, -1]]) {
        acc.g.push(cylG(0.5, 0.55, 2.2, X(u), y0 + 5.6, sd * B * 0.2, 8));
        acc.k.push(new THREE.SphereGeometry(0.75, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).translate(X(u) + 0.2, y0 + 8.1, sd * B * 0.2));
      }
      acc.s.push(boxM(10, 2.6, B * 0.4, X(0.86), top(0.86), 0));
      acc.s.push(boxM(12, 2.6, B * 0.45, X(0.13), top(0.13), 0));
      for (const u of [0.83, 0.91, 0.16, 0.08]) acc.d.push(boxM(6, 0.9, B * 0.35, X(u), top(u), 0));
      mastPole(X(0.87), top(0.87) + 2.6, 22, 0.45);
      mastPole(X(0.12), top(0.12) + 2.6, 19, 0.4);
      // lifeboats hanging in davits along the edge of the boat deck
      const by = y0 + 5.6;
      for (let i = 0; i < 11; i++) {
        const u = a0 + 0.035 + i * ((a1 - a0 - 0.13) / 10);
        for (const sd of [1, -1]) {
          const bg = new THREE.CapsuleGeometry(1.05, 6.6, 4, 12);
          bg.rotateZ(Math.PI / 2);
          bg.scale(1, 0.62, 0.95);
          bg.translate(X(u), by + 1.2, sd * B * 0.455);
          acc.b.push(bg);
          acc.b.push(new THREE.BoxGeometry(7.6, 0.18, 2.1).translate(X(u), by + 1.62, sd * B * 0.455));
          for (const dx of [-3.4, 3.4]) {
            acc.g.push(beamG([X(u) + dx, by, sd * B * 0.39], [X(u) + dx, by + 3.1, sd * B * 0.43], 0.13));
            acc.g.push(beamG([X(u) + dx, by + 3.1, sd * B * 0.43], [X(u) + dx, by + 2.8, sd * B * 0.48], 0.11));
          }
        }
      }
      lights.push([X(0.87), top(0.87) + 24.6, 0], [X(0.12), top(0.12) + 21.6, 0]);
    } else if (plan === 'corv') {
      const y0 = top(0.5), fc = top(0.75);
      acc.s.push(boxM(9, 3, 6, X(0.62), fc, 0));
      acc.s.push(boxM(6, 2.4, 5, X(0.62) - 0.6, fc + 3, 0));
      mastPole(X(0.66), fc + 5, 12, 0.3);
      funnel(0.48, 1.6, 7);
      const gn = new THREE.Group();
      gn.add(new THREE.Mesh(boxM(2.4, 1.8, 2.4, 0, 0, 0), GM));
      const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4, 6), GM);
      bb.rotation.z = -Math.PI / 2;
      bb.position.set(2.4, 1.1, 0);
      gn.add(bb);
      gn.position.set(X(0.83), top(0.83), 0);
      g.add(gn);
      acc.g.push(boxM(4, 1.6, 3, X(0.2), top(0.2), 0));
      lights.push([X(0.62), fc + 5.6, 1.2]);
    } else if (plan === 'sub') {
      // conning tower with bridge and bandstand, deck gun, net cutter
      const ct = new THREE.Shape();
      ct.moveTo(-5, 0);
      ct.lineTo(4.5, 0);
      ct.quadraticCurveTo(5.5, 1.5, 4.2, 3.2);
      ct.lineTo(-3.8, 3.4);
      ct.lineTo(-6.8, 1.6);
      ct.closePath();
      const cg = new THREE.ExtrudeGeometry(ct, { depth: 3.2, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 2 });
      cg.translate(0.5, F, -1.6);
      acc.g.push(cg);
      acc.g.push(new THREE.BoxGeometry(6, 0.3, 4.2).translate(-3, F + 1.8, 0));
      acc.g.push(cylG(0.12, 0.14, 4.5, 1.5, F + 3.3, 0, 6), cylG(0.1, 0.1, 3.5, 0.4, F + 3.3, 0, 6));
      acc.g.push(new THREE.CylinderGeometry(0.12, 0.14, 4, 6).rotateZ(-Math.PI / 2 + 0.05).translate(11.5, F + 1.3, 0), cylG(0.5, 0.6, 1.2, 9.5, F, 0, 8));
      acc.g.push(beamG([L * 0.46, F + 0.5, 0], [2, F + 4.5, 0], 0.05));
      acc.g.push(new THREE.BoxGeometry(L * 0.7, 0.35, 2.4).translate(-1, F + 0.15, 0));
      lights.push([1, F + 4, 0]);
    } else if (plan === 'pt' || plan === 'eboat') {
      acc.s.push(boxM(plan === 'pt' ? 5 : 6, 1.4, 2.6, plan === 'pt' ? 1 : 2, F, 0));
      acc.g.push(new THREE.BoxGeometry(2, 0.8, 2).translate(plan === 'pt' ? 2.5 : 4, F + 1.8, 0));
      for (const sd of [1, -1]) acc.g.push(new THREE.CylinderGeometry(0.28, 0.28, 6, 8).rotateZ(Math.PI / 2).translate(plan === 'pt' ? -2 : 8, F + 0.5, sd * (B * 0.34)));
      acc.g.push(cylG(0.06, 0.08, 4, plan === 'pt' ? 0 : 1, F + 1.4, 0, 5));
    } else if (plan === 'fish' || plan === 'schooner') {
      const wh = plan === 'fish' ? [3, 2, 2.4, -2.8] : [5, 2.2, 3.4, -7];
      acc.s.push(boxM(wh[0], wh[1], wh[2], wh[3], top(0.2), 0));
      const mh = plan === 'fish' ? 7 : 14;
      acc.g.push(cylG(0.1, 0.16, mh, plan === 'fish' ? 1.5 : 5, top(0.6), 0, 6));
      if (plan === 'schooner') acc.g.push(cylG(0.1, 0.15, 11, -3, top(0.4), 0, 6), beamG([5, top(0.6) + 2, 0], [-4, top(0.6) + 3, 0], 0.08));
      acc.g.push(beamG([L * 0.5, F + 0.8, 0], [plan === 'fish' ? 1.5 : 5, top(0.6) + mh * 0.95, 0], 0.02));
      // bulwark
      for (const sd of [1, -1]) acc.d.push(new THREE.BoxGeometry(L * 0.8, 0.7, 0.12).translate(-L * 0.05, F + 0.35 + 0.2, sd * B * 0.47));
      lights.push([plan === 'fish' ? 1.5 : 5, top(0.6) + mh * 0.75, 0]);
    } else if (plan === 'launch') {
      acc.s.push(boxM(3, 1.2, 2, -0.5, F, 0));
    } else if (plan === 'paddle') {
      const y0 = top(0.5);
      acc.s.push(boxM(L * 0.5, 2.6, B * 0.8, 0, y0, 0));
      acc.g.push(new THREE.CylinderGeometry(4, 4, 3, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(0, y0, B * 0.6), new THREE.CylinderGeometry(4, 4, 3, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(0, y0, -B * 0.6));
      funnel(0.5, 1.4, 8);
      mastPole(X(0.8), top(0.8), 12, 0.25);
    } else if (plan === 'lst' || plan === 'lct') {
      if (plan === 'lst') {
        acc.s.push(boxM(14, 7, B * 0.8, X(0.12), top(0.12), 0));
        acc.s.push(boxM(8, 3, B * 0.5, X(0.12), top(0.12) + 7, 0));
        mastPole(X(0.12), top(0.12) + 10, 8, 0.25);
        for (let u = 0.3; u < 0.8; u += 0.1) acc.g.push(boxM(6, 2.2, 3, X(u), top(u), (u * 17) % 2 > 1 ? 3 : -3));
      } else {
        acc.s.push(boxM(5, 4, 5, X(0.08), top(0.08), -1.5));
        for (const sd of [1, -1]) acc.d.push(new THREE.BoxGeometry(L * 0.85, 1.8, 0.4).translate(X(0.5), top(0.5) + 0.9, sd * B * 0.48));
      }
    } else if (plan === 'lcvp') {
      acc.g.push(new THREE.BoxGeometry(0.3, 2.2, B).translate(L / 2 - 0.2, F * 0.6, 0));
      for (const sd of [1, -1]) acc.d.push(new THREE.BoxGeometry(L * 0.8, 1.4, 0.2).translate(-0.4, F + 0.5, sd * B * 0.48));
    } else if (plan === 'hulk') {
      // a sunken blockship: bridge, funnel and masts standing out of the water at an angle
      acc.s.push(boxM(14, 5, B * 0.7, X(0.45), top(0.45), 0));
      acc.g.push(cylG(2, 2.2, 8, X(0.38), top(0.45) + 5, 0, 10));
      mastPole(X(0.75), top(0.75), 16, 0.35);
      mastPole(X(0.2), top(0.2), 13, 0.3);
    }
    // ---- railings along the deck edges and rigging from the mast tops
    if (!/cv|lcvp|none|launch|sub|hulk/.test(plan) && L > 20) {
      const LP = [];
      const N = Math.floor(L / 3);
      for (const sd of [1, -1]) {
        let prev = null;
        for (let i = 0; i <= N; i++) {
          const u = 0.04 + (0.92 * i) / N;
          const x = X(u), y = top(u), z = sd * H0.halfAt(u) * 0.98;
          const cur = [x, y + 1.1, z];
          if (prev) LP.push(...prev, ...cur);
          LP.push(x, y, z, x, y + 1.1, z);
          prev = cur;
        }
      }
      const mt = tops.filter((q) => q[2] === 0).sort((a2, b2) => b2[0] - a2[0]);
      if (mt.length > 1) for (let i = 0; i < mt.length - 1; i++) LP.push(...mt[i], ...mt[i + 1]);
      for (const q of tops) if (q[2] !== 0) LP.push(...q, q[0] - 3, q[1] - 7, q[2] * 1.4);
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3));
      const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: o.lineCol || '#26282a', transparent: true, opacity: 0.55 }));
      g.add(lines);
    }
    // small fittings on the decks: lockers, vents, ready-use boxes
    if (/bb|ca|dd|mer|tank|corv|liner/.test(plan)) {
      const R0 = W3.rng((L * 13) | 0);
      const nf = Math.floor(L / 6);
      for (let i = 0; i < nf; i++) {
        const u = 0.08 + R0() * 0.84, sd = R0() < 0.5 ? 1 : -1;
        const x = X(u), y = top(u), z = sd * H0.halfAt(u) * (0.55 + R0() * 0.3);
        if (R0() < 0.5) acc.g.push(new THREE.BoxGeometry(0.8 + R0() * 1.5, 0.6 + R0() * 1.2, 0.6 + R0()).translate(x, y + 0.5, z));
        else acc.g.push(cylG(0.25, 0.3, 1 + R0() * 1.5, x, y, z, 6), new THREE.CylinderGeometry(0.4, 0.4, 0.3, 8).translate(x, y + 2.2, z));
      }
    }
    // ---- merge per material
    const put = (list, mat) => {
      if (!list.length) return null;
      const m = new THREE.Mesh(W3.mergeGeos(list.map((q) => (q.attributes.uv ? q : (q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)), q)))), mat);
      g.add(m);
      return m;
    };
    put(acc.s, SM);
    if (PM) put(acc.p, PM);
    put(acc.b, BM);
    put(acc.g, GM);
    put(acc.k, BK);
    put(acc.d, DM);
    g.traverse((m) => {
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    g.userData.L = L;
    g.userData.B = B;
    g.userData.F = F;
    g.userData.D = D;
    g.userData.turrets = turrets;
    g.userData.lights = lights;
    g.userData.mats = { HM, SM, GM, DM, BK, PM };
    g.userData.setLit = (k) => {
      for (const M of [HM, SM, PM]) {
        if (!M) continue;
        M.emissive.set(k > 0 ? '#ffb070' : '#000000');
        M.emissiveIntensity = (M === HM ? 0.8 : 0.55) * k;
      }
    };
    return g;
  }
  function flightDeckTex(key, P) {
    const k = 'fd|' + key;
    if (TEXC.has(k)) return TEXC.get(k);
    const c = mkc(1024, 128), g = c.getContext('2d');
    g.fillStyle = P.deckC || '#6a6258';
    g.fillRect(0, 0, 1024, 128);
    const R = W3.rng(9);
    for (let y = 0; y < 128; y += 3) {
      g.fillStyle = `rgba(0,0,0,${0.05 + R() * 0.08})`;
      g.fillRect(0, y, 1024, 1);
    }
    for (let i = 0; i < 200; i++) {
      g.fillStyle = `rgba(0,0,0,${R() * 0.1})`;
      g.fillRect(R() * 1024, R() * 128, 10 + R() * 60, 2 + R() * 6);
    }
    g.fillStyle = 'rgba(220,220,210,0.75)';
    if (P.flag === 'jp') {
      g.fillRect(0, 62, 1024, 3);
      g.fillStyle = 'rgba(160,26,20,0.95)';
      g.beginPath();
      g.arc(860, 64, 30, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(230,230,220,0.9)';
      for (let x = 40; x < 1000; x += 120) g.fillRect(x, 10, 3, 108);
    } else {
      for (let x = 20; x < 1000; x += 40) g.fillRect(x, 62, 20, 3);
      g.fillRect(0, 8, 1024, 2);
      g.fillRect(0, 118, 1024, 2);
      g.font = 'bold 60px sans-serif';
      g.fillStyle = 'rgba(230,230,220,0.8)';
      g.save();
      g.translate(930, 64);
      g.rotate(Math.PI / 2);
      g.textAlign = 'center';
      g.fillText(P.flag === 'uk' ? '' : '8', 0, 20);
      g.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    // BoxGeometry top face: u along x, v along z
    TEXC.set(k, t);
    return t;
  }
  W3.ship = ship;
  W3.shipSpec = (type) => SHIPS[type] || SHIPS[ALIASES[type]] || null;

  /* ships afloat: [{type, x, z, heading, speed, list (roll), sink:{t0, dur, bowUp}}] */
  W3.fleet = function (world, list) {
    T();
    const out = list.map((s) => {
      const m = ship(s.type, s);
      world.scene.add(m);
      return { m, s };
    });
    const amp = world.sea ? world.sea.amp : 1;
    world.on((t) => {
      for (const { m, s } of out) {
        const hd = s.heading || 0;
        const d = (s.speed || 0) * t;
        const x = s.x + Math.cos(hd) * d, z = s.z - Math.sin(hd) * d;
        const L = m.userData.L || 100;
        const yb = gerstnerJS(x + Math.cos(hd) * L * 0.4, z - Math.sin(hd) * L * 0.4, t, amp);
        const ys = gerstnerJS(x - Math.cos(hd) * L * 0.4, z + Math.sin(hd) * L * 0.4, t, amp);
        const yp = gerstnerJS(x + Math.sin(hd) * 8, z + Math.cos(hd) * 8, t, amp), yq = gerstnerJS(x - Math.sin(hd) * 8, z - Math.cos(hd) * 8, t, amp);
        let y = (yb + ys) / 2 - (s.sit || 0);
        let pitch = Math.atan2(yb - ys, L * 0.8);
        let roll = Math.atan2(yp - yq, 16) * 0.6 + (s.list || 0);
        if (s.sink) {
          const k = Math.max(0, Math.min(1, (t - s.sink.t0) / s.sink.dur));
          const e = k * k;
          y -= e * (m.userData.F + 12) * 1.2;
          pitch += (s.sink.bowUp ? 1 : -1) * e * 0.35;
          roll += e * 0.25;
        }
        m.position.set(x, y, z);
        m.rotation.set(roll, hd, pitch, 'YXZ');
        m.rotation.order = 'YZX';
        m.rotation.set(roll, hd, pitch);
      }
    });
    return out;
  };

  /* white water columns from shell hits: [{t, x, z, size}] */
  W3.splashes = function (world, list) {
    T();
    W3.particles(world, {
      count: list.length * 14,
      tex: 'puff',
      order: 11,
      fn: (i, t, out) => {
        const e = list[Math.floor(i / 14)], j = i % 14;
        const age = t - e.t;
        if (age < 0 || age > 5) return;
        const sz = e.size || 6;
        const up = Math.min(1, age / 0.7);
        const colH = sz * 7 * (1 - Math.pow(1 - up, 2.5)) - Math.max(0, age - 1.4) * sz * 2.2;
        out.x = e.x + (W3.hash(i) - 0.5) * sz * 0.5;
        out.z = e.z + (W3.hash(i * 3) - 0.5) * sz * 0.5;
        out.y = Math.max(0, colH * (j / 14));
        out.w = sz * (0.7 + age * 0.45) * (1 - j / 20);
        out.h = out.w * 1.8;
        const v = 0.55;
        out.r = out.g = out.b = v;
        out.a = Math.max(0, 1 - age / 5) * 0.9;
        out.rot = W3.hash(i * 7) * TAU;
      },
    });
  };
  /* muzzle flashes of a ship's guns: [{t, obj, off:[x,y,z], size}] */
  W3.gunFlashes = function (world, list) {
    T();
    const tmp = new THREE.Vector3();
    W3.particles(world, {
      count: list.length * 3,
      tex: 'glow',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const f = list[Math.floor(i / 3)];
        const age = t - f.t;
        if (age < 0 || age > 0.5) return;
        tmp.set(f.off[0], f.off[1], f.off[2]);
        f.obj.localToWorld(tmp);
        const k = 1 - age / 0.5;
        out.x = tmp.x + (i % 3) * 4;
        out.y = tmp.y;
        out.z = tmp.z;
        out.w = out.h = (f.size || 20) * (0.6 + (i % 3) * 0.5) * (0.5 + k);
        out.r = 3 * k;
        out.g = 1.9 * k;
        out.b = 0.9 * k;
        out.a = k;
      },
    });
    const L = new THREE.PointLight('#ffb070', 0, 0, 2);
    world.scene.add(L);
    world.on((t) => {
      let best = 0;
      for (const f of list) {
        const age = t - f.t;
        if (age >= 0 && age < 0.35) {
          const k = 1 - age / 0.35;
          if (k > best) {
            best = k;
            tmp.set(f.off[0], f.off[1], f.off[2]);
            f.obj.localToWorld(tmp);
            L.position.copy(tmp);
          }
        }
      }
      L.intensity = best * 900000;
    });
    const prev = world.flashAt;
    world.flashAt = (t) => {
      let f0 = prev ? prev(t) : 0;
      for (const f of list) {
        const age = t - f.t;
        if (age >= 0 && age < 0.25) f0 = Math.max(f0, (1 - age / 0.25) * 0.6);
      }
      return f0;
    };
  };
  /* wakes: foam trails behind moving ships */
  W3.wakes = function (world, fleetOut) {
    T();
    const per = 30;
    const n = fleetOut.length * per;
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: 8,
      fn: (i, t, out) => {
        const { m, s } = fleetOut[Math.floor(i / per)];
        if (!s.speed) return;
        const j = i % per;
        const age = (j / per) * 12;
        const hd = s.heading || 0;
        const L = m.userData.L || 100;
        const bx = m.position.x - Math.cos(hd) * (L * 0.5 + age * s.speed * 0.9);
        const bz = m.position.z + Math.sin(hd) * (L * 0.5 + age * s.speed * 0.9);
        const side = (j % 2 ? 1 : -1) * (2 + age * 1.6);
        out.x = bx + Math.sin(hd) * side;
        out.z = bz + Math.cos(hd) * side;
        out.y = 0.3;
        out.w = out.h = 6 + age * 2.5;
        out.r = out.g = out.b = 0.5;
        out.a = Math.max(0, 0.5 - age / 24);
        out.rot = W3.hash(i) * TAU;
      },
    });
  };
})();
