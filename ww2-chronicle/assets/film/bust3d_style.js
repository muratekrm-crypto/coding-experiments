/* WW2 Chronicle — wardrobe and likeness for the 3D busts: hair, brows, moustaches,
   clothes, uniforms, hats, glasses and props, all generated procedurally on top of the
   morphed MakeHuman mesh, plus the per-character look table. */
(function () {
  'use strict';
  const NF = window.NF;
  const B3 = NF.B3;
  const D2R = Math.PI / 180;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const HC = [0, 7.5, 0.5]; // head centre in base-mesh space
  function sph(x, y, z) {
    const dx = x - HC[0], dy = y - HC[1], dz = z - HC[2];
    return { el: Math.atan2(dy, Math.hypot(dx, dz)) / D2R, az: Math.atan2(dx, dz) / D2R, r: Math.hypot(dx, dy, dz) };
  }
  function interp(tab, x) {
    if (x <= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) return lerp(tab[i - 1][1], tab[i][1], (x - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0]));
    return tab[tab.length - 1][1];
  }
  // hash noise for procedural masks
  const hsh = (x, y, z) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };

  // ------------------------------------------------------------------ materials
  let THREE = null;
  function hairMaterial(color, o = {}) {
    const M = B3.mats();
    const U = Object.assign(M.lightUniforms(), {
      uHair: { value: new THREE.Color(color) },
      uSpec: { value: o.spec == null ? 0.45 : o.spec },
      uStrand: { value: o.strand == null ? 30 : o.strand },
      uSeed: { value: o.seed || 1 },
      uCoarse: { value: o.coarse || 0 },
      uLayer: { value: o.layer || 0 },
      uLayers: { value: o.layers || 1 },
    });
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: U,
      vertexShader: `
        attribute float cav; attribute float fade; attribute vec3 flow; attribute vec3 bpos;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vCav; varying vec4 vL; varying float vFade; varying vec3 vT; varying vec3 vB;
        uniform mat4 uLightMat;
        void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; vO=position; vB=bpos; vN=normalize(mat3(modelMatrix)*normal); vCav=cav; vFade=fade;
          vec3 fl = dot(flow,flow) < 1e-6 ? vec3(0.0,-1.0,0.0) : flow; vT = normalize(mat3(modelMatrix)*fl);
          vL = uLightMat*(w+vec4(vN*0.035,0.0)); gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `
        float h13(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float vnoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x), mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x), mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y), f.z); }
        uniform vec3 uCam; uniform vec3 uKeyDir; uniform vec3 uKeyCol; uniform vec3 uFillDir; uniform vec3 uFillCol;
        uniform vec3 uRimDir1; uniform vec3 uRimCol1; uniform vec3 uRimDir2; uniform vec3 uRimCol2; uniform vec3 uAmb;
        uniform sampler2D uShadow; uniform float uShadowOn; uniform float uCrisp; uniform vec4 uSpot;
        uniform vec3 uHair; uniform float uSpec; uniform float uStrand; uniform float uSeed; uniform float uCoarse; uniform float uLayer; uniform float uLayers;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vCav; varying vec4 vL; varying float vFade; varying vec3 vT; varying vec3 vB;
        float shadowAt(vec4 lp){
          vec3 p = lp.xyz/lp.w*0.5+0.5; if (p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0) return 1.0;
          float s=0.0; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ float d=texture2D(uShadow,p.xy+vec2(float(i),float(j))/700.0).r; s += (p.z-0.006)>d?0.0:1.0; }
          return s/9.0; }
        void main(){
          vec3 T = normalize(vT);
          vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
          // strands: noise compressed along the flow direction
          vec3 b = vB + T * uLayer * 0.05;
          vec3 p = b - T * dot(b, T) * 0.9;
          float st = vnoise(p * uStrand + uSeed) * 0.6 + vnoise(p * uStrand * 2.3 + 7.0) * 0.4;
          float clump = vnoise(p * uStrand * 0.2 + 3.0);
          float dens = st * 0.75 + clump * 0.35;
          // shell texturing: outer layers keep only the densest strands
          if (uLayers > 1.5 && dens < uLayer * 0.72 + 0.12 * (1.0 - vFade)) discard;
          float a = vFade * 1.8 * mix(0.6, 1.2, st);
          float r = fract(sin(dot(gl_FragCoord.xy + uSeed + uLayer * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
          if (a < r * 0.85) discard;
          vec3 V = normalize(uCam - vW);
          vec3 L = uKeyDir; vec3 H = normalize(L + V);
          float sh = shadowAt(vL);
          float nl = dot(N, L);
          float diff = mix(clamp((nl + 0.3) / 1.3, 0.0, 1.0), smoothstep(0.0, 0.14, nl), uCrisp) * mix(0.12, 1.0, sh);
          float th = dot(T, H);
          float spec = pow(sqrt(max(0.0, 1.0 - th * th)), 70.0) * pow(max(dot(N, H), 0.0), 8.0) * uSpec * 2.0 * sh * smoothstep(-0.1, 0.3, nl) * (0.4 + st);
          float th2 = dot(T, normalize(H + N * 0.25));
          float spec2 = pow(sqrt(max(0.0, 1.0 - th2 * th2)), 20.0) * pow(max(dot(N, H), 0.0), 3.0) * uSpec * 0.5 * sh * smoothstep(-0.1, 0.3, nl);
          vec3 alb = uHair * mix(0.55, 1.2, st) * mix(1.0, 0.7, uCoarse * clump);
          vec3 col = alb * uKeyCol * diff + uKeyCol * spec + alb * uKeyCol * spec2 + alb * uAmb * 1.4 + alb * uFillCol * clamp(dot(N,uFillDir)*0.5+0.5,0.0,1.0);
          float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.0);
          col += (uRimCol1 * smoothstep(-0.2, 0.5, dot(N, uRimDir1)) + uRimCol2 * smoothstep(-0.2, 0.5, dot(N, uRimDir2))) * fr * (0.5 + st * 0.6);
          col *= mix(1.0, 0.55, clamp(vCav, 0.0, 1.0));
          col *= mix(0.45, 1.0, uLayer); // self-shadowing toward the roots
          gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);
        }`,
    });
  }
  const cloth = (color, o = {}) => {
    const m = B3.mats().clothMaterial();
    m.uniforms.uCloth.value.set(color);
    if (o.weave != null) m.uniforms.uWeave.value = o.weave;
    if (o.sheen != null) m.uniforms.uSheen.value = o.sheen;
    return m;
  };
  const flat = (color, gloss) => B3.mats().flatMaterial(color, gloss);

  // ------------------------------------------------------------------ shells on the morphed mesh
  /* mask(x,y,z) on base coordinates -> {w: 0..1 visibility, th: thickness (dm), flow?: [x,y,z]} or null */
  function shell(rig, mask, material, o = {}) {
    const D = B3.data(), base = D.base, n = D.n, tris = D.tris;
    const W = new Float32Array(n), TH = new Float32Array(n), FL = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = mask(base[i * 3], base[i * 3 + 1], base[i * 3 + 2], i);
      if (r && r.w > 0) {
        W[i] = r.w;
        TH[i] = r.th;
        if (r.flow) {
          FL[i * 3] = r.flow[0];
          FL[i * 3 + 1] = r.flow[1];
          FL[i * 3 + 2] = r.flow[2];
        }
      }
    }
    const map = new Int32Array(n).fill(-1), src = [], idx = [];
    const need = o.need || 1;
    for (let t = 0; t < tris.length; t += 3) {
      const a = tris[t], b = tris[t + 1], c = tris[t + 2];
      const k = (W[a] > 0) + (W[b] > 0) + (W[c] > 0);
      if (k < need) continue;
      for (const v of [a, b, c]) {
        if (map[v] < 0) {
          map[v] = src.length;
          src.push(v);
        }
        idx.push(map[v]);
      }
    }
    if (!idx.length) return null;
    const m = src.length;
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(m * 3), 3);
    pos.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pos);
    const fade = new Float32Array(m), flow = new Float32Array(m * 3), cav = new Float32Array(m);
    for (let j = 0; j < m; j++) {
      fade[j] = W[src[j]];
      flow[j * 3] = FL[src[j] * 3];
      flow[j * 3 + 1] = FL[src[j] * 3 + 1];
      flow[j * 3 + 2] = FL[src[j] * 3 + 2];
    }
    const bpos = new Float32Array(m * 3);
    for (let j = 0; j < m; j++) {
      bpos[j * 3] = base[src[j] * 3];
      bpos[j * 3 + 1] = base[src[j] * 3 + 1];
      bpos[j * 3 + 2] = base[src[j] * 3 + 2];
    }
    geo.setAttribute('bpos', new THREE.BufferAttribute(bpos, 3));
    geo.setAttribute('fade', new THREE.BufferAttribute(fade, 1));
    geo.setAttribute('flow', new THREE.BufferAttribute(flow, 3));
    geo.setAttribute('cav', new THREE.BufferAttribute(cav, 1));
    geo.setIndex(idx.length > 65535 ? idx : new THREE.BufferAttribute(Uint16Array.from(idx), 1));
    const mesh = new THREE.Mesh(geo, material);
    mesh.renderOrder = o.order || 1;
    const taper = o.taper == null ? 0.65 : o.taper;
    const push = o.push || 0;
    // drape: cloth hangs over the hollows of the body instead of hugging its anatomy.
    // Laplacian smoothing of the offset surface, projected back outside the body each pass;
    // the displacement is shared (rig.drapeOff) so patches laid on the jacket follow it.
    let DR = null;
    if (o.drape) {
      const sets = Array.from({ length: m }, () => new Set());
      const edges = new Map();
      for (let k = 0; k < idx.length; k += 3) {
        const t3 = [idx[k], idx[k + 1], idx[k + 2]];
        for (let e = 0; e < 3; e++) {
          const u = t3[e], v = t3[(e + 1) % 3];
          sets[u].add(v);
          sets[v].add(u);
          const key = u < v ? u * 70000 + v : v * 70000 + u;
          edges.set(key, (edges.get(key) || 0) + 1);
        }
      }
      const pinned = new Uint8Array(m);
      edges.forEach((c, key) => {
        if (c === 1) {
          pinned[Math.floor(key / 70000)] = 1;
          pinned[key % 70000] = 1;
        }
      });
      DR = { nb: sets.map((q) => Int32Array.from(q)), pinned, a0: new Float32Array(m * 3), tmp: new Float32Array(m * 3) };
      if (!rig.drapeOff) rig.drapeOff = new Float32Array(n * 3);
    }
    const upd = (p, nrm) => {
      const a = pos.array;
      for (let j = 0; j < m; j++) {
        const s = src[j];
        const th = (TH[s] * (1 - taper + taper * W[s]) + push) * (o.scaleTh == null ? 1 : o.scaleTh);
        a[j * 3] = p[s * 3] + nrm[s * 3] * th;
        a[j * 3 + 1] = p[s * 3 + 1] + nrm[s * 3 + 1] * th;
        a[j * 3 + 2] = p[s * 3 + 2] + nrm[s * 3 + 2] * th;
      }
      if (DR) {
        const { nb, pinned, a0, tmp } = DR;
        a0.set(a.subarray(0, m * 3));
        const iters = o.drape.iters || 14, lam = o.drape.lam || 0.55;
        for (let it = 0; it < iters; it++) {
          for (let j = 0; j < m; j++) {
            const N = nb[j], q = j * 3;
            if (pinned[j] || !N.length) {
              tmp[q] = a[q];
              tmp[q + 1] = a[q + 1];
              tmp[q + 2] = a[q + 2];
              continue;
            }
            let sx = 0, sy = 0, sz = 0;
            for (let k = 0; k < N.length; k++) {
              const r = N[k] * 3;
              sx += a[r];
              sy += a[r + 1];
              sz += a[r + 2];
            }
            const inv = 1 / N.length;
            tmp[q] = a[q] + lam * (sx * inv - a[q]);
            tmp[q + 1] = a[q + 1] + lam * (sy * inv - a[q + 1]);
            tmp[q + 2] = a[q + 2] + lam * (sz * inv - a[q + 2]);
          }
          // never inside the body: at least the cloth thickness above the skin
          for (let j = 0; j < m; j++) {
            const s = src[j], q = j * 3, b = s * 3;
            const minT = TH[s] * (o.drape.keep == null ? 0.85 : o.drape.keep);
            const d = (tmp[q] - p[b]) * nrm[b] + (tmp[q + 1] - p[b + 1]) * nrm[b + 1] + (tmp[q + 2] - p[b + 2]) * nrm[b + 2];
            if (d < minT) {
              const k = minT - d;
              tmp[q] += nrm[b] * k;
              tmp[q + 1] += nrm[b + 1] * k;
              tmp[q + 2] += nrm[b + 2] * k;
            }
          }
          a.set(tmp.subarray(0, m * 3));
        }
        const off = rig.drapeOff;
        for (let j = 0; j < m; j++) {
          const s = src[j] * 3, q = j * 3;
          off[s] = a[q] - a0[q];
          off[s + 1] = a[q + 1] - a0[q + 1];
          off[s + 2] = a[q + 2] - a0[q + 2];
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      if (o.cavFrom) for (let j = 0; j < m; j++) cav[j] = o.cavFrom[src[j]];
    };
    rig.group.add(mesh);
    rig.extras.push(mesh);
    rig.updaters.push(upd);
    if (o.tint) {
      // darken the skin under hair so gaps between strands read as scalp, not bare skin
      const c = new THREE.Color(o.tint[0]);
      const T = rig.tint;
      for (let i = 0; i < n; i++) if (W[i] > 0) {
        const a = Math.min(1, W[i] * o.tint[1]);
        if (a > T[i * 4 + 3]) {
          T[i * 4] = c.r;
          T[i * 4 + 1] = c.g;
          T[i * 4 + 2] = c.b;
          T[i * 4 + 3] = a;
        }
      }
    }
    return mesh;
  }

  // ------------------------------------------------------------------ hair
  // hairline elevation threshold (deg) by |azimuth| for a standard male hairline
  const HAIRLINE = [[0, 30], [25, 29], [45, 21], [62, 12], [72, 2], [80, -9], [86, -2], [95, 7], [110, -6], [130, -22], [155, -36], [180, -41]];
  function hairMask(style, fl) {
    fl = fl || 0;
    return (x, y, z) => {
      const s = sph(x, y, z);
      const a = Math.abs(s.az);
      if (s.r < 0.3) return null;
      let thr = interp(HAIRLINE, a);
      let th = 0.09, w;
      // flow: default combed back
      let flow = [0, -0.25, -1];
      const top = smooth(20, 70, s.el);
      switch (style) {
        case 'crop':
          th = 0.035 + 0.02 * top;
          thr += a < 60 ? 3 : 0;
          flow = [x * 0.2, -1, -0.3];
          break;
        case 'short':
          th = 0.06 + 0.06 * top;
          flow = [x > 0 ? 0.6 : -0.6, -0.4, -0.7];
          break;
        case 'sidepart': {
          // part on the subject's left (+x) at about 30 degrees azimuth, combed across to the right
          th = 0.07 + 0.08 * top;
          const partAz = 32;
          const side = s.az > partAz ? 1 : -1;
          flow = side > 0 ? [1, -0.35, -0.25] : [-1, -0.25, 0.15];
          if (Math.abs(s.az - partAz) < 3 && s.el > 30) return null;
          // a lock falling over the right side of the forehead (deeper with look.forelock)
          if (s.az < 5 && s.az > -35 && s.el > 14 && s.el < 32) {
            thr = 14 + Math.max(0, s.az + 20) * 0.5;
            flow = [-0.7, -1, 0.2];
          }
          if (fl > 0 && s.az < 12 && s.az > -42 && s.el < 34) {
            // diagonal: lowest towards the right temple, rising to the parting
            thr = Math.min(thr, 20 - 14 * fl + Math.max(0, s.az + 34) * 0.42);
            th = Math.max(th, 0.1);
            flow = [-0.8, -1, 0.25];
          }
          break;
        }
        case 'swept':
          th = 0.12 + 0.2 * top * smooth(-20, 60, -s.az * 0) ;
          th = 0.12 + 0.18 * smooth(10, 60, s.el) * (a < 120 ? 1 : 0.6);
          thr += 2;
          flow = [0, 0.1, -1];
          break;
        case 'receding':
          th = 0.05 + 0.05 * top;
          thr = a < 55 ? Math.max(thr, 52 - a * 0.25) : thr;
          flow = [0, -0.3, -1];
          break;
        case 'wisps':
          // almost bald: thin fringe at the back and sides, a few wisps on top
          th = 0.03;
          if (s.el > 12 && a < 120) {
            if (s.el < 55 || hsh(x * 9, y * 9, z * 9) > 0.35) return null;
            return { w: 0.35, th: 0.02, flow: [0, -0.2, -1] };
          }
          flow = [x > 0 ? 0.3 : -0.3, -0.5, -1];
          break;
        case 'bald':
          th = 0.025;
          if (s.el > 8 && a < 150) return null;
          if (s.el > 16) return null;
          flow = [0, -1, 0];
          break;
        case 'wavy':
          th = 0.12 + 0.1 * top;
          flow = [Math.sin(y * 18) * 0.6, -0.3, -1];
          break;
        case 'wild':
          th = 0.16 + 0.14 * top + 0.06 * hsh(x * 7, y * 7, z * 7);
          flow = [hsh(x * 3, y, z) - 0.5, 0.4, -0.6];
          break;
        case 'bob':
          th = 0.18 + 0.1 * top;
          if (a > 60 && s.el < thr && s.el > -38) thr = -38;
          flow = [x * 0.4, -1, -0.2];
          break;
        case 'bun':
          th = 0.08 + 0.04 * top;
          flow = [0, 0.3, -1];
          break;
        default:
          th = 0.06 + 0.05 * top;
      }
      if (s.el < thr) return null;
      w = smooth(thr, thr + 7, s.el);
      if (w <= 0) return null;
      return { w, th, flow };
    };
  }
  function addHair(rig, look) {
    const h = look.hair || { style: 'short', color: '#2a2018' };
    if (!h.style || h.style === 'none') return;
    const seed = (NF.seedOf ? NF.seedOf(rig.id) : 3) % 50;
    const N = h.style === 'bald' || h.style === 'wisps' ? 3 : 6;
    const full = hairMask(h.style, h.forelock);
    const capped = look.hat && look.hat !== 'none' && look.hat !== 'garrison';
    const mask = !capped
      ? full
      : (x, y, z) => {
          const r = full(x, y, z);
          if (!r) return null;
          const q = sph(x, y, z);
          // the band covers the head down to ~4 deg above the ear line (lower at the nape)
          const lim = 4 - 10 * smooth(90, 160, Math.abs(q.az));
          if (q.el > lim) return null;
          r.th = Math.min(r.th, 0.045);
          return r;
        };
    let mat = null;
    for (let i = 0; i < N; i++) {
      const layer = N > 1 ? i / (N - 1) : 1;
      mat = hairMaterial(h.color || '#241c16', { spec: h.spec, seed, coarse: h.coarse, strand: h.strand || 26, layer, layers: N });
      shell(rig, mask, mat, { taper: 1.0, order: 2 + i * 0.01, scaleTh: 0.2 + 0.8 * layer, tint: i === 0 ? [h.color || '#241c16', 0.9] : null });
    }
    if (h.style === 'bun') {
      const g = new THREE.SphereGeometry(0.34, 20, 14);
      const bun = new THREE.Mesh(g, mat);
      rig.attach.push({ mesh: bun, at: 'top', off: [0, -0.55, -0.62] });
    }
  }
  // brows, moustaches, beards
  function faceHair(rig, look) {
    const col = (look.brows && look.brows.color) || (look.hair && look.hair.color) || '#1c1510';
    const bw = (look.brows && look.brows.thick) || 1;
    const mat = hairMaterial(col, { spec: 0.08, strand: 60, seed: 11, layer: 1, layers: 1 });
    const eL = [0.308, 7.284, 1.245];
    shell(
      rig,
      (x, y, z) => {
        if (z < 0.95) return null;
        const side = x > 0 ? 1 : -1;
        const dx = (x - eL[0] * side) * side; // + toward temple
        const dy = y - eL[1];
        if (dx < -0.2 || dx > 0.3) return null;
        const arch = 0.14 + 0.05 * Math.sin(clamp((dx + 0.2) / 0.5) * Math.PI) - dx * 0.08 * (look.browSlope || 0);
        const halfH = 0.035 * bw * (1 - 0.5 * smooth(0.05, 0.3, dx));
        const d = Math.abs(dy - arch);
        if (d > halfH) return null;
        const w = (1 - smooth(halfH * 0.5, halfH, d)) * smooth(-0.2, -0.13, dx) * (1 - smooth(0.22, 0.3, dx));
        return { w, th: 0.018 * bw, flow: [side, 0.25, 0] };
      },
      mat,
      { taper: 1.0, order: 3, tint: [col, 0.8] }
    );
    const st = look.stache;
    if (st && st !== 'none') {
      const mY = 6.555; // mouth line
      const stMask = (x, y, z) => {
          if (z < 1.1) return null;
          const ax = Math.abs(x);
          let x1, y0, y1, th;
          if (st === 'toothbrush') {
            // as wide as the nose, from the nostrils to the lip
            x1 = 0.165;
            y0 = 6.615;
            y1 = 6.79;
            th = 0.06;
          } else if (st === 'walrus') {
            x1 = 0.34;
            y0 = 6.565 - 0.07 * smooth(0.12, 0.34, ax);
            y1 = 6.79 - 0.035 * smooth(0.1, 0.32, ax);
            th = 0.075;
          } else if (st === 'lenin') {
            // trimmed, its ends turning down to meet the beard
            x1 = 0.29;
            y0 = 6.585 - 0.1 * smooth(0.16, 0.29, ax);
            y1 = 6.77 - 0.04 * smooth(0.1, 0.28, ax);
            th = 0.05;
          } else if (st === 'thin') {
            x1 = 0.2;
            y0 = 6.672;
            y1 = 6.708;
            th = 0.015;
          } else {
            // 'small': trimmed brush
            x1 = 0.19;
            y0 = 6.65;
            y1 = 6.735 - 0.02 * smooth(0.08, 0.2, ax);
            th = 0.03;
          }
          if (ax > x1 || y < y0 || y > y1) return null;
          const w = smooth(x1, x1 * 0.8, ax) * smooth(y0, y0 + 0.02, y) * smooth(y1, y1 - 0.02, y);
          return { w, th, flow: [x > 0 ? 0.35 : -0.35, -1, 0.2] };
        };
      for (let i = 0; i < 4; i++) {
        const layer = i / 3;
        const smat = hairMaterial(look.stacheColor || col, { spec: 0.1, strand: 45, seed: 17, coarse: 0.4, layer, layers: 4 });
        shell(rig, stMask, smat, { taper: 0.9, order: 3 + i * 0.01, scaleTh: 0.25 + 0.75 * layer, tint: i === 0 ? [look.stacheColor || col, 0.9] : null });
      }
    }
    if (look.beard === 'lenin') {
      const bmat = hairMaterial(look.stacheColor || col, { spec: 0.15, strand: 55, seed: 29, coarse: 0.5 });
      for (let i = 0; i < 3; i++) {
        const layer = i / 2;
        shell(
          rig,
          (x, y, z) => {
            const ax = Math.abs(x);
            if (z < 0.55 || y > 6.62) return null;
            // the chin: down to a blunt point under the middle of the jaw
            const bottom = 5.93 + 0.13 * smooth(0, 0.34, ax);
            if (y < bottom) return null;
            if (ax > 0.4) return null;
            // keep the lower lip clear; join the moustache at the corners of the mouth
            if (y > 6.47 && ax < 0.21) return null;
            if (y > 6.5 && z > 1.25 && ax < 0.26) return null;
            const w = smooth(0.4, 0.3, ax) * smooth(bottom, bottom + 0.05, y) * smooth(6.62, 6.55, y);
            return { w, th: 0.075 * (1 - 0.35 * smooth(0.15, 0.38, ax)), flow: [x * 0.4, -1, 0.35] };
          },
          bmat,
          { taper: 0.85, order: 3 + i * 0.01, scaleTh: 0.3 + 0.7 * layer, tint: i === 0 ? [look.stacheColor || col, 0.85] : null }
        );
      }
    }
    if (look.beard === 'goatee' || look.beard === 'full') {
      const full = look.beard === 'full';
      const bmat = hairMaterial(look.stacheColor || col, { spec: 0.2, strand: 50, seed: 23, coarse: 0.6 });
      shell(
        rig,
        (x, y, z) => {
          const ax = Math.abs(x);
          if (full) {
            if (y > 6.75 || y < 5.95 || z < 0.25) return null;
            if (y > 6.45 && ax < 0.25 && z > 1.3) return null; // keep lips clear
            const w = smooth(6.75, 6.6, y) * smooth(5.95, 6.1, y);
            return { w, th: 0.12, flow: [0, -1, 0.3] };
          }
          if (ax > 0.16 || y > 6.5 || y < 6.05 || z < 1.1) return null;
          return { w: smooth(0.16, 0.1, ax) * smooth(6.5, 6.45, y), th: 0.07, flow: [0, -1, 0.3] };
        },
        bmat,
        { taper: 0.9, order: 3, tint: [look.stacheColor || col, 0.85] }
      );
    }
  }

  // ------------------------------------------------------------------ clothes
  const NECK_Y = 5.62; // front of the neck base
  function necklineY(x, z) {
    // collar line rises toward the back of the neck
    const back = smooth(0.7, -0.3, z);
    return NECK_Y + back * 0.42 + Math.abs(x) * 0.08;
  }
  // nearest base vertex (body only) to a point
  function nearestV(x, y, z, maxI) {
    const D = B3.data(), b = D.base, n = Math.min(maxI || 13380, D.n);
    let best = 0, bd = 1e9;
    for (let i = 0; i < n; i++) {
      const dx = b[i * 3] - x, dy = b[i * 3 + 1] - y, dz = b[i * 3 + 2] - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }
  // project a base-space point to the surface: nearest vertices blended by distance
  function surfPoint(x, y, z) {
    const D = B3.data(), b = D.base, n = Math.min(13380, D.n);
    const best = [[1e9, 0], [1e9, 0], [1e9, 0]];
    for (let i = 0; i < n; i++) {
      const dx = b[i * 3] - x, dy = b[i * 3 + 1] - y, dz = b[i * 3 + 2] - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best[2][0]) {
        best[2] = [d, i];
        best.sort((a, c) => a[0] - c[0]);
      }
    }
    const w = best.map(([d]) => 1 / (Math.sqrt(d) + 1e-3));
    const sw = w[0] + w[1] + w[2];
    return { idx: best.map((q) => q[1]), w: w.map((v) => v / sw) };
  }
  /* A ribbon laid on the morphed surface along a curve of base-space points.
     width(i, u) -> [a, b] offsets along the in-surface side direction; lift(i) above the surface. */
  function ribbon(rig, pts, material, o = {}) {
    const S = pts.map((p) => surfPoint(p[0], p[1], p[2]));
    const n = S.length, cols = o.cols || 2;
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(n * cols * 3), 3);
    pos.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pos);
    geo.setAttribute('cav', new THREE.BufferAttribute(new Float32Array(n * cols), 1));
    const idx = [];
    for (let i = 0; i < n - 1 + (o.closed ? 1 : 0); i++) {
      const i2 = (i + 1) % n;
      for (let c = 0; c < cols - 1; c++) {
        const a = i * cols + c, b = i2 * cols + c;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, material);
    mesh.renderOrder = o.order || 2;
    const P = [], N = [];
    rig.updaters.push((p, nrm) => {
      for (let i = 0; i < n; i++) {
        const s = S[i];
        let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0;
        for (let k = 0; k < 3; k++) {
          const j = s.idx[k] * 3, w = s.w[k];
          x += p[j] * w;
          y += p[j + 1] * w;
          z += p[j + 2] * w;
          nx += nrm[j] * w;
          ny += nrm[j + 1] * w;
          nz += nrm[j + 2] * w;
        }
        const l = Math.hypot(nx, ny, nz) || 1;
        const DO = rig.drapeOff;
        if (DO) for (let k = 0; k < 3; k++) {
          const j = s.idx[k] * 3, w = s.w[k];
          x += DO[j] * w;
          y += DO[j + 1] * w;
          z += DO[j + 2] * w;
        }
        P[i] = [x, y, z];
        N[i] = [nx / l, ny / l, nz / l];
      }
      // smooth the curve a little
      const Q = P.map((q, i) => {
        if (!o.closed && (i === 0 || i === n - 1)) return q;
        const a = P[(i - 1 + n) % n], c = P[(i + 1) % n];
        return [(a[0] + 2 * q[0] + c[0]) / 4, (a[1] + 2 * q[1] + c[1]) / 4, (a[2] + 2 * q[2] + c[2]) / 4];
      });
      const arr = pos.array;
      for (let i = 0; i < n; i++) {
        const a = Q[Math.max(0, i - 1)], c = Q[Math.min(n - 1, i + 1)];
        let tx = c[0] - a[0], ty = c[1] - a[1], tz = c[2] - a[2];
        if (o.closed) {
          const a2 = Q[(i - 1 + n) % n], c2 = Q[(i + 1) % n];
          tx = c2[0] - a2[0];
          ty = c2[1] - a2[1];
          tz = c2[2] - a2[2];
        }
        const nn = N[i];
        // side = normal x tangent
        let sx = nn[1] * tz - nn[2] * ty, sy = nn[2] * tx - nn[0] * tz, sz = nn[0] * ty - nn[1] * tx;
        const sl = Math.hypot(sx, sy, sz) || 1;
        sx /= sl;
        sy /= sl;
        sz /= sl;
        if (o.side) {
          sx *= o.side;
          sy *= o.side;
          sz *= o.side;
        }
        for (let c2 = 0; c2 < cols; c2++) {
          const u = c2 / (cols - 1);
          const [w0, w1] = o.width(i / (n - 1), u);
          const w = lerp(w0, w1, u);
          const lift = o.lift ? o.lift(i / (n - 1), u) : 0.05;
          const k = (i * cols + c2) * 3;
          arr[k] = Q[i][0] + sx * w + nn[0] * lift;
          arr[k + 1] = Q[i][1] + sy * w + nn[1] * lift;
          arr[k + 2] = Q[i][2] + sz * w + nn[2] * lift;
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    });
    rig.group.add(mesh);
    rig.extras.push(mesh);
    return mesh;
  }
  // project (x, y) onto the front of the torso along -z: blend of the nearest front vertices
  function frontPoint(x, y, zmin = 0.2) {
    const D = B3.data(), b = D.base, n = Math.min(13380, D.n);
    const cand = [];
    for (let i = 0; i < n; i++) {
      const dx = b[i * 3] - x, dy = b[i * 3 + 1] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 0.02 && b[i * 3 + 2] > zmin) cand.push([d2, i, b[i * 3 + 2]]);
    }
    if (!cand.length) return surfPoint(x, y, 1.0);
    const zmax = Math.max(...cand.map((c) => c[2]));
    const front = cand.filter((c) => c[2] > zmax - 0.2).sort((a, c) => a[0] - c[0]).slice(0, 4);
    const w = front.map((c) => 1 / (Math.sqrt(c[0]) + 0.004));
    const sw = w.reduce((a, c) => a + c, 0);
    return { idx: front.map((c) => c[1]), w: w.map((v) => v / sw) };
  }
  /* a grid patch laid on the front of the body: rows x cols of (x, y) base points */
  function patch(rig, grid, material, lift, o = {}) {
    const rows = grid.length, cols = grid[0].length;
    const S = grid.map((row) => row.map(([x, y, z]) => (z == null ? frontPoint(x, y) : surfPoint(x, y, z))));
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(rows * cols * 3), 3);
    pos.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pos);
    geo.setAttribute('cav', new THREE.BufferAttribute(new Float32Array(rows * cols), 1));
    const idx = [];
    for (let r = 0; r < rows - 1; r++)
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c, b = (r + 1) * cols + c;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, material);
    mesh.renderOrder = o.order || 2;
    rig.updaters.push((p, nrm) => {
      const arr = pos.array;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const s = S[r][c];
          let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0;
          for (let k = 0; k < s.idx.length; k++) {
            const j = s.idx[k] * 3, w = s.w[k];
            x += p[j] * w;
            y += p[j + 1] * w;
            z += p[j + 2] * w;
            nx += nrm[j] * w;
            ny += nrm[j + 1] * w;
            nz += nrm[j + 2] * w;
          }
          const l = Math.hypot(nx, ny, nz) || 1;
          const L = lift(r / (rows - 1), c / (cols - 1));
          const q = (r * cols + c) * 3;
          const DO = rig.drapeOff;
          if (DO) for (let k = 0; k < s.idx.length; k++) {
            const j = s.idx[k] * 3, w = s.w[k];
            x += DO[j] * w;
            y += DO[j + 1] * w;
            z += DO[j + 2] * w;
          }
          arr[q] = x + (nx / l) * L;
          arr[q + 1] = y + (ny / l) * L;
          arr[q + 2] = z + (nz / l) * L;
        }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    });
    rig.group.add(mesh);
    rig.extras.push(mesh);
    return mesh;
  }
  // neck loop at the collar line: points around the neck (base space)
  function neckLoop(lift = 0, n = 40, gap = 0) {
    const pts = [];
    const cz = 0.2, rx = 0.52, rz = 0.5;
    for (let i = 0; i < n; i++) {
      const a = gap + (i / (n - 1)) * (Math.PI * 2 - 2 * gap); // 0 = front
      const x = Math.sin(a) * rx, z = cz + Math.cos(a) * rz;
      pts.push([x, necklineY(x, z) + lift, z]);
    }
    return pts;
  }
  function addClothes(rig, look) {
    const o = look.outfit || 'suit';
    const col = look.cloth || '#26262a';
    const high = o === 'tunic_high' || o === 'naval_white';
    const coat = o === 'greatcoat' || o === 'overcoat' || o === 'cape';
    const vOpen = !high && o !== 'sweater' && o !== 'dress';
    const vDepth = o === 'morning' ? 4.3 : coat ? 4.55 : o === 'tunic' || o === 'raf' || o === 'ike' || o === 'naval' ? 4.85 : 4.5;
    const vTop = NECK_Y + 0.1;
    const halfV = (y) => 0.04 + clamp((y - vDepth) / (vTop - vDepth)) * (coat ? 0.42 : 0.3);
    const jacketTh = coat ? 0.19 : o === 'sweater' ? 0.06 : 0.1;
    const jm = cloth(col, { weave: o === 'sweater' ? 1.8 : 1.1, sheen: o === 'flightjacket' ? 0.45 : 0.18 });
    // skin under the clothes takes the cloth colour so no gap can show bare skin
    {
      const D = B3.data(), b = D.base, T = rig.tint, c = new THREE.Color(col);
      for (let i = 0; i < D.n; i++) {
        const x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2];
        const lim = necklineY(x, z) + (high ? 0.38 : 0.2);
        if (y < lim) {
          T[i * 4] = c.r;
          T[i * 4 + 1] = c.g;
          T[i * 4 + 2] = c.b;
          T[i * 4 + 3] = Math.max(T[i * 4 + 3], smooth(lim, lim - 0.12, y));
        }
      }
    }
    // jacket / tunic body: one closed shell up to the neckline
    shell(
      rig,
      (x, y, z) => {
        const ny = necklineY(x, z) + (coat ? 0.16 : 0) + (high ? 0.05 : -0.02);
        if (y > ny) return null;
        const th = jacketTh + 0.05 * smooth(0.9, 1.5, Math.abs(x)) * smooth(5.0, 5.5, y); // padded shoulders
        return { w: 1, th };
      },
      jm,
      { taper: 0, order: 1, need: 3, drape: { iters: 16, lam: 0.55, keep: 0.8 } }
    );
    const shirtCol = look.shirt || (o === 'tunic' || o === 'ike' ? '#7a7058' : o === 'raf' ? '#8494aa' : '#dcd7cb');
    const lift0 = jacketTh + 0.012;
    if (vOpen) {
      // shirt front: a V-shaped panel laid over the jacket
      const R_ = 12, C_ = 7, grid = [];
      for (let r = 0; r < R_; r++) {
        const y = lerp(vTop + 0.08, vDepth, r / (R_ - 1));
        const hw = halfV(Math.min(y, vTop)) + 0.07;
        grid.push(Array.from({ length: C_ }, (_, c) => [lerp(-hw, hw, c / (C_ - 1)), y]));
      }
      patch(rig, grid, cloth(shirtCol, { weave: 0.35, sheen: 0.1 }), () => lift0, { order: 2 });
      // lapels rolled over the edges of the opening
      const wide = coat ? 0.46 : o === 'tunic' || o === 'naval' ? 0.3 : 0.36;
      for (const side of [-1, 1]) {
        const lg = [];
        for (let r = 0; r < 16; r++) {
          const t = r / 15;
          const y = lerp(vDepth - 0.05, vTop + 0.14, t);
          const x0 = halfV(Math.min(y, vTop)) * (y > vTop ? 1 + (y - vTop) * 4 : 1);
          const w = wide * (0.3 + 0.7 * Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.8));
          lg.push(Array.from({ length: 5 }, (_, c) => [side * (x0 + (c / 4) * w), y]));
        }
        const lapCol = new THREE.Color(col).multiplyScalar(1.14);
        patch(rig, lg, cloth('#' + lapCol.getHexString(), { weave: 1.1, sheen: 0.3 }), (t, u) => lift0 + 0.04 + 0.06 * (1 - u) * (1 - t * 0.5), { order: 4 });
        const eg = lg.map((row) => {
          const [xo, y] = row[row.length - 1];
          return [[xo - side * 0.018, y], [xo + side * 0.012, y]];
        });
        const edgeCol = new THREE.Color(col).multiplyScalar(0.42);
        patch(rig, eg, cloth('#' + edgeCol.getHexString(), { weave: 0.6 }), () => lift0 + 0.022, { order: 5 });
      }
    }
    // collar
    if (high) {
      ribbon(rig, neckLoop(-0.14, 48, 0.06), cloth(look.collar || col, { weave: 0.9 }), {
        cols: 3,
        side: 1,
        width: () => [0, 0.5],
        lift: (t, u) => 0.1 + u * 0.03,
        order: 3,
      });
    } else if (o !== 'dress' && o !== 'sweater') {
      ribbon(rig, neckLoop(-0.1, 48, 0.1), cloth(shirtCol, { weave: 0.3, sheen: 0.12 }), {
        cols: 3,
        side: 1,
        width: () => [0, 0.42],
        lift: (t, u) => 0.07 + u * 0.035,
        order: 3,
      });
      for (const side of [-1, 1]) {
        const cg = [];
        for (let r = 0; r < 6; r++) {
          const t = r / 5;
          const y = lerp(NECK_Y + 0.22, NECK_Y - 0.16, t);
          const x0 = side * (0.06 + t * 0.19);
          cg.push([[x0, y], [x0 + side * (0.18 * (1 - t) + 0.01), y + 0.03 * (1 - t)]]);
        }
        patch(rig, cg, cloth(shirtCol, { weave: 0.3 }), () => lift0 + 0.03, { order: 5 });
      }
    }
    // tie
    if (vOpen && look.tie !== 'none' && look.tie !== 'bow') {
      const tieCol = look.tieCol || (o === 'tunic' || o === 'ike' ? '#4a4230' : o === 'naval' ? '#0a0a0c' : '#3a1818');
      const tg = [];
      for (let r = 0; r < 12; r++) {
        const t = r / 11;
        const y = lerp(NECK_Y + 0.16, vDepth + 0.02, t);
        const hw = t < 0.12 ? 0.07 : 0.05 + 0.055 * t;
        tg.push([[-hw, y], [0, y], [hw, y]]);
      }
      patch(rig, tg, cloth(tieCol, { weave: 0.9, sheen: 0.45 }), (t, u) => lift0 + 0.035 + 0.02 * Math.sin(u * Math.PI) + (t < 0.12 ? 0.03 : 0), { order: 6 });
    }
    if (look.tie === 'bow') {
      const bow = new THREE.Mesh(bowGeo(), cloth(look.tieCol || '#15151c', { weave: 0.6 }));
      rig.attach.push({ mesh: bow, at: 'throat', off: [0, -0.02, 0.16] });
    }
    // uniform details: breast pockets with buttoned flaps
    if (o === 'tunic' || o === 'ike' || o === 'tunic_high') {
      const pm = cloth('#' + new THREE.Color(col).multiplyScalar(0.92).getHexString(), { weave: 1.1 });
      const fm = cloth('#' + new THREE.Color(col).multiplyScalar(0.78).getHexString(), { weave: 1.1 });
      for (const side of [-1, 1]) {
        const x0 = side * 0.36, x1 = side * 0.86;
        const pg = [], fg = [];
        for (let r = 0; r < 5; r++) {
          const y = lerp(4.95, 4.35, r / 4);
          pg.push(Array.from({ length: 4 }, (_, c) => [lerp(x0, x1, c / 3), y]));
        }
        for (let r = 0; r < 3; r++) {
          const y = lerp(5.0, 4.8, r / 2);
          const pinch = r === 2 ? 0.06 : 0;
          fg.push(Array.from({ length: 4 }, (_, c) => [lerp(x0 + side * pinch, x1 - side * pinch, c / 3), y - (c === 1 || c === 2 ? pinch * 0.8 : 0)]));
        }
        patch(rig, pg, pm, () => lift0 + 0.012, { order: 3 });
        patch(rig, fg, fm, () => lift0 + 0.03, { order: 4 });
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), flat(look.buttons || '#8a7a4a', 0.8));
        rig.attach.push({ mesh: b, at: 'chest', off: [side * 0.61, 0.08, 0.16] });
      }
    }
    if (look.boards) {
      for (const side of [-1, 1]) {
        const g = new THREE.BoxGeometry(0.55, 0.05, 0.22);
        const m = new THREE.Mesh(g, flat(look.boards, 0.55));
        rig.attach.push({ mesh: m, at: side > 0 ? 'shoulderL' : 'shoulderR', off: [0, 0.12, 0], rotZ: side * -0.28 });
      }
    }
    if (look.buttons) {
      const bm = flat(look.buttons, 0.8);
      const rows = look.double ? [-0.3, 0.3] : [0];
      for (const bx of rows)
        for (let i = 0; i < 4; i++) {
          if (vOpen && !look.double && i === 0) continue;
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), bm);
          rig.attach.push({ mesh: b, at: 'chest', off: [bx, 0.55 - i * 0.36, 0.13] });
        }
    }
    if (look.ribbons) {
      const n = look.ribbons;
      const colors = ['#8a1c1c', '#c8b060', '#2a4a8a', '#3a6a3a', '#e0d8c8', '#6a2a6a'];
      for (let i = 0; i < n; i++) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.02), flat(colors[i % colors.length], 0.3));
        rig.attach.push({ mesh: r, at: 'chest', off: [0.55 + (i % 3) * 0.145, 0.3 + Math.floor(i / 3) * 0.06, 0.12] });
      }
    }
    if (look.tabs) {
      for (const side of [-1, 1]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.02), flat(look.tabs, 0.4));
        rig.attach.push({ mesh: r, at: 'throat', off: [side * 0.33, 0.05, -0.02], rotY: side * 0.7 });
      }
    }
  }
  function bowGeo() {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(-0.08, 0.1, -0.2, 0.1, -0.22, 0.06);
    s.lineTo(-0.22, -0.06);
    s.bezierCurveTo(-0.2, -0.1, -0.08, -0.1, 0, 0);
    s.bezierCurveTo(0.08, 0.1, 0.2, 0.1, 0.22, 0.06);
    s.lineTo(0.22, -0.06);
    s.bezierCurveTo(0.2, -0.1, 0.08, -0.1, 0, 0);
    return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
  }

  // ------------------------------------------------------------------ hats
  function lathe(points, seg = 48) {
    return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  }
  // a visor attached to the lower edge of the cap band: a conical strip that widens toward
  // the front and dips at an angle, hinged exactly on the band (radius r0, height y0)
  function visorGeo(r0, len, halfA, tilt, y0) {
    const NA = 28, NR = 6, pos = [], idx = [];
    for (let i = 0; i <= NA; i++) {
      const a = -halfA + (2 * halfA * i) / NA;
      const u = Math.cos((a / halfA) * Math.PI * 0.5);
      const L = len * Math.pow(Math.max(0, u), 0.55);
      for (let j = 0; j <= NR; j++) {
        const d = (L * j) / NR, r = r0 + d;
        // slight downward curl toward the rim
        const y = y0 - d * Math.tan(tilt) - 0.04 * Math.pow(j / NR, 2) * u;
        pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
      }
    }
    for (let i = 0; i < NA; i++)
      for (let j = 0; j < NR; j++) {
        const a = i * (NR + 1) + j, b = a + NR + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function hatMesh(type, look) {
    const g = new THREE.Group();
    const add = (geo, mat, pos, rot, scale) => {
      const m = new THREE.Mesh(geo, mat);
      if (pos) m.position.set(pos[0], pos[1], pos[2]);
      if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
      if (scale) m.scale.set(scale[0], scale[1], scale[2]);
      g.add(m);
      return m;
    };
    const hc = look.hatCol || '#2a2a2c';
    const band = look.hatBand || '#141414';
    const R = 0.74; // head half-width at the hat line (depth is scaled by 1.3 when placed)
    switch (type) {
      case 'peaked':
      case 'peaked_us':
      case 'peaked_jp':
      case 'naval': {
        const crownCol = type === 'naval' && look.whiteTop ? '#d8d6cf' : hc;
        add(lathe([[R + 0.02, 0], [R + 0.05, 0.1], [R + 0.05, 0.36], [R + 0.03, 0.4]]), cloth(band, { weave: 0.6 }));
        // crown: flared saddle, higher at the front
        const cg = lathe([[R + 0.03, 0.38], [R + 0.28, 0.5], [R + 0.3, 0.6], [R + 0.18, 0.7], [0.001, 0.72]], 56);
        const cm = add(cg, cloth(crownCol, { weave: 0.7 }), [0, 0, 0.06], [-0.1, 0, 0], [1, 1, 1.08]);
        cm.userData.crown = true;
        // visor: black patent leather, hinged on the lower edge of the band
        add(visorGeo(R + 0.035, 0.46, 1.25, 0.52, 0.03), flat('#0b0b0c', 0.85), [0, 0, 0.02]);
        add(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 20), flat(look.badge || '#c9a44a', 0.9), [0, 0.5, R + 0.27], [Math.PI / 2 - 0.2, 0, 0]);
        // chin cord across the front of the band, above the visor
        if (type !== 'peaked_jp') add(new THREE.TorusGeometry(R + 0.065, 0.02, 6, 48, Math.PI * 0.62), flat(look.cord || '#b8962e', 0.9), [0, 0.13, 0.02], [Math.PI / 2, 0, Math.PI / 2 - Math.PI * 0.31]);
        break;
      }
      case 'homburg':
      case 'fedora':
      case 'porkpie':
      case 'bowler':
      case 'tophat': {
        const felt = cloth(hc, { weave: 0.25, sheen: 0.55 });
        if (type === 'tophat') add(lathe([[R + 0.03, 0], [R + 0.08, 0.4], [R + 0.12, 1.3], [0.001, 1.32]]), felt);
        else if (type === 'bowler') add(lathe([[R + 0.03, 0], [R + 0.08, 0.25], [R + 0.02, 0.55], [R - 0.3, 0.74], [0.001, 0.78]]), felt);
        else if (type === 'porkpie') add(lathe([[R + 0.03, 0], [R + 0.05, 0.45], [R - 0.05, 0.5], [0.001, 0.46]]), felt);
        else {
          // pinched crown with a centre crease
          const cg = lathe([[R + 0.04, 0], [R + 0.06, 0.4], [R - 0.02, 0.66], [R - 0.35, 0.78], [0.25, 0.7], [0.001, 0.62]], 56);
          add(cg, felt, null, null, [1, 1, 1.12]);
        }
        add(lathe([[R + 0.045, 0.02], [R + 0.05, 0.16], [R + 0.04, 0.18]]), cloth(band, { weave: 0.3, sheen: 0.6 }));
        // brim: flat ring with curled edge (homburg) or snapped front (fedora)
        const bw = type === 'fedora' ? 0.52 : type === 'porkpie' ? 0.32 : type === 'tophat' ? 0.4 : 0.46;
        const curl = type === 'homburg' || type === 'bowler' || type === 'tophat' ? 0.1 : 0.02;
        const brim = add(
          lathe([[R + 0.02, 0.01], [R + bw * 0.5, 0.0], [R + bw * 0.9, 0.02 + curl * 0.3], [R + bw, 0.05 + curl], [R + bw - 0.02, 0.08 + curl]], 64),
          felt,
          [0, 0, 0.02],
          null,
          [1, 1, 1.14]
        );
        if (type === 'fedora') brim.rotation.x = 0.08;
        break;
      }
      case 'beret': {
        // Montgomery's: a tight band, the soft top pulled down over the right side, two badges
        const felt = cloth(hc, { weave: 0.4, sheen: 0.15 });
        // one soft shape from the headband up, pulled forward and down over the right side
        add(lathe([[R + 0.03, -0.02], [R + 0.08, 0.1], [R + 0.26, 0.22], [R + 0.3, 0.32], [R + 0.14, 0.42], [0.001, 0.45]], 56), felt, [-0.12, -0.02, 0.1], [0.14, 0, 0.3], [1, 0.85, 1.05]);
        add(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 18), flat(look.badge || '#b8a060', 0.9), [0.28, 0.16, R + 0.2], [Math.PI / 2 - 0.15, 0.35, 0]);
        add(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 18), flat('#c8c0a8', 0.9), [0.1, 0.16, R + 0.26], [Math.PI / 2 - 0.15, 0.15, 0]);
        break;
      }
      case 'kepi':
        add(lathe([[R + 0.03, 0], [R + 0.02, 0.62], [R - 0.06, 0.66], [0.001, 0.66]]), cloth(hc, { weave: 0.6 }), [0, 0, 0.02], [-0.12, 0, 0]);
        add(lathe([[R + 0.04, 0.02], [R + 0.05, 0.18], [R + 0.04, 0.2]]), cloth(look.hatBand || '#1c1c20', { weave: 0.4 }));
        add(visorGeo(R + 0.035, 0.34, 1.0, 0.3, 0.02), flat('#0b0b0c', 0.85), [0, 0, 0.02]);
        add(new THREE.TorusGeometry(R + 0.05, 0.012, 5, 40), flat('#c9a44a', 0.9), [0, 0.3, 0.02], [Math.PI / 2, 0, 0]);
        break;
      case 'garrison':
        // shown bareheaded: the folded side cap does not sit convincingly on the sculpted head
        return null;
      case 'beret':
        add(new THREE.SphereGeometry(R + 0.28, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), cloth(hc, { weave: 0.4, sheen: 0.5 }), [0.12, 0.02, 0], [0, 0, -0.22], [1.05, 0.34, 1.08]);
        add(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16), flat(look.badge || '#c9a44a', 0.9), [-0.55, 0.28, 0.62], [1.2, 0, 0.3]);
        break;
      case 'ushanka':
      case 'kalpak': {
        const fur = cloth(hc, { weave: 2.5, sheen: 0.7 });
        if (type === 'kalpak') add(lathe([[R + 0.08, 0], [R + 0.12, 0.2], [R + 0.1, 0.62], [0.001, 0.64]]), fur);
        else {
          add(lathe([[R + 0.1, 0], [R + 0.14, 0.3], [R + 0.08, 0.6], [0.001, 0.64]]), fur);
          for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.16, 0.7, 0.62), fur, [s * (R + 0.1), -0.25, -0.02]);
        }
        break;
      }
      case 'helmet_us':
      case 'helmet_de':
      case 'helmet_uk':
      case 'helmet_su':
      case 'helmet_jp':
      case 'helmet_tr': {
        const steel = flat(look.hatCol || '#3c4232', 0.35);
        if (type === 'helmet_uk') {
          add(lathe([[R + 0.05, 0.05], [R + 0.08, 0.35], [R - 0.2, 0.62], [0.001, 0.66]]), steel);
          add(lathe([[R + 0.05, 0.05], [R + 0.7, 0.0], [R + 0.72, 0.04]], 48), steel);
        } else if (type === 'helmet_de') {
          add(lathe([[R + 0.2, -0.35], [R + 0.12, -0.1], [R + 0.1, 0.25], [R - 0.12, 0.62], [0.001, 0.7]]), steel, [0, 0, 0], null, [1, 1, 1.1]);
        } else {
          add(lathe([[R + 0.12, -0.12], [R + 0.12, 0.22], [R - 0.12, 0.62], [0.001, 0.72]]), steel, null, null, [1, 1, 1.1]);
          add(lathe([[R + 0.12, -0.12], [R + 0.2, -0.16], [R + 0.21, -0.13]], 48), steel, null, null, [1, 1, 1.1]);
        }
        break;
      }
      case 'flatcap':
        add(new THREE.SphereGeometry(R + 0.12, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), cloth(hc, { weave: 1.2 }), [0, 0.02, 0.1], [0.12, 0, 0], [1, 0.4, 1.18]);
        break;
      case 'fez_fascist':
        add(lathe([[R + 0.02, 0], [R - 0.12, 0.72], [0.001, 0.74]]), cloth('#0c0c0c', { weave: 0.5 }));
        break;
      case 'lady':
        add(lathe([[R + 0.02, 0], [R - 0.1, 0.3], [0.001, 0.36]]), cloth(hc, { weave: 0.5, sheen: 0.4 }), [0.1, 0.1, 0.1], [0, 0, 0.25]);
        add(lathe([[R, 0.02], [R + 0.4, 0.0], [R + 0.42, 0.03]], 48), cloth(hc, { weave: 0.5 }), [0.1, 0.1, 0.1], [0, 0, 0.25]);
        break;
      case 'pith':
      case 'slouch':
      case 'campaign':
        add(lathe([[R + 0.04, 0], [R + 0.05, 0.45], [R - 0.3, 0.7], [0.001, 0.75]]), cloth(hc, { weave: 0.8 }));
        add(lathe([[R + 0.04, 0.01], [R + 0.72, -0.08], [R + 0.74, -0.05]], 56), cloth(hc, { weave: 0.8 }));
        break;
      case 'flying':
        add(new THREE.SphereGeometry(R + 0.08, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), cloth('#3a2a1c', { weave: 0.3, sheen: 0.6 }), [0, -0.1, -0.05]);
        break;
      default:
        return null;
    }
    const YS = { beret: 1.15, homburg: 1.6, fedora: 1.6, porkpie: 1.45, bowler: 1.55, tophat: 1.12, peaked: 1.35, peaked_us: 1.35, peaked_jp: 1.3, naval: 1.35, kepi: 1.45, kalpak: 1.55, ushanka: 1.45, fez_fascist: 1.5, lady: 1.3, pith: 1.4, slouch: 1.35, campaign: 1.45, flying: 1.2 };
    g.userData.yScale = YS[type] || (type.startsWith('helmet') ? 1.3 : 1);
    return g;
  }

  // ------------------------------------------------------------------ glasses and props
  function glasses(rig, look) {
    const type = look.glasses;
    if (!type || type === 'none') return;
    const metal = flat(look.glassesCol || (type === 'round' ? '#16120e' : '#a89c80'), 0.9);
    const lensR = type === 'pince' ? 0.17 : type === 'monocle' ? 0.19 : type === 'aviator' ? 0.23 : 0.2;
    const g = new THREE.Group();
    const sides = type === 'monocle' ? [-1] : [-1, 1];
    for (const s of sides) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(lensR, type === 'round' ? 0.022 : 0.012, 8, 40), metal);
      ring.position.set(s * 0.31, 0, 0);
      g.add(ring);
      // sunglasses (MacArthur's aviators): dark, nearly opaque lenses
      const glass = new THREE.Mesh(new THREE.CircleGeometry(lensR, 32), look.shades ? flat('#0b0c0e', 0.95) : glassMat());
      glass.position.set(s * 0.31, 0, 0.004);
      g.add(glass);
      if (type !== 'pince' && type !== 'monocle') {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6), metal);
        arm.rotation.x = Math.PI / 2;
        arm.position.set(s * (0.31 + lensR), 0.02, -0.5);
        g.add(arm);
      }
    }
    if (sides.length === 2) {
      const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI), metal);
      bridge.position.set(0, lensR * 0.2, 0.01);
      g.add(bridge);
    }
    rig.attach.push({ mesh: g, at: 'eyes', off: [0, 0.01, 0.16] });
    g.traverse((m) => m.material && rig.extras.push(m));
  }
  function glassMat() {
    const m = B3.mats().flatMaterial('#0a0c10', 1.0);
    m.transparent = true;
    m.depthWrite = false;
    m.fragmentShader = m.fragmentShader.replace('gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);', 'gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), clamp(length(col) * 1.5, 0.06, 0.8));');
    return m;
  }
  function props(rig, look) {
    const acc = look.acc || [];
    if (acc.includes('cigar')) {
      const c = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.8, 14), cloth('#2e1e14', { weave: 1.5, sheen: 0.1 }));
      body.rotation.x = Math.PI / 2;
      body.position.z = 0.38;
      c.add(body);
      const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.075, 0.08, 14), flat('#5a5652', 0.1));
      ash.rotation.x = Math.PI / 2;
      ash.position.z = 0.8;
      c.add(ash);
      const tip = new THREE.Mesh(new THREE.CircleGeometry(0.05, 14), emissive('#ff6a20'));
      tip.position.z = 0.845;
      c.add(tip);
      c.rotation.set(0.35, -0.4, 0);
      rig.attach.push({ mesh: c, at: 'mouthL', off: [0.02, -0.02, -0.08] });
      c.traverse((m) => m.material && rig.extras.push(m));
    }
    if (acc.includes('holder')) {
      const c = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 8), flat('#1a1612', 0.8));
      body.rotation.x = Math.PI / 2;
      body.position.z = 0.55;
      c.add(body);
      const cig = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 10), flat('#d8d2c4', 0.2));
      cig.rotation.x = Math.PI / 2;
      cig.position.z = 1.28;
      c.add(cig);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.03, 10), emissive('#ff8040'));
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 1.48;
      c.add(tip);
      c.rotation.set(-0.45, 0.35, 0);
      rig.attach.push({ mesh: c, at: 'mouthR', off: [0, 0, -0.04] });
      c.traverse((m) => m.material && rig.extras.push(m));
    }
    if (acc.includes('pipe')) {
      const c = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.7, 10), flat('#1a120c', 0.6));
      stem.rotation.x = Math.PI / 2 + 0.4;
      stem.position.set(0, -0.12, 0.3);
      c.add(stem);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.28, 14), flat('#2a1a10', 0.4));
      bowl.position.set(0, -0.2, 0.62);
      c.add(bowl);
      rig.attach.push({ mesh: c, at: 'mouthL', off: [0, -0.02, -0.05] });
      c.traverse((m) => m.material && rig.extras.push(m));
    }
  }
  function emissive(color) {
    const m = new THREE.ShaderMaterial({
      uniforms: Object.assign(B3.mats().lightUniforms(), { uCol: { value: new THREE.Color(color) } }),
      vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uCol; void main(){ gl_FragColor = vec4(pow(uCol*2.2, vec3(1.0/2.2)), 1.0); }',
    });
    return m;
  }

  // ------------------------------------------------------------------ anchors for rigid attachments
  function anchors(p) {
    const D = B3.data(), L = D.meta.landmarks;
    const at = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
    const top = at(L.top);
    // eye centre from the helper eye vertices (moves with morphs)
    return { top, p };
  }
  function nearestBase(x, y, z) {
    const D = B3.data(), b = D.base;
    let best = 0, bd = 1e9;
    for (let i = 0; i < 13380 && i < D.n; i++) {
      const dx = b[i * 3] - x, dy = b[i * 3 + 1] - y, dz = b[i * 3 + 2] - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }
  let ANCH = null;
  function anchorIndex() {
    if (ANCH) return ANCH;
    ANCH = {
      top: nearestBase(0, 8.49, 0.7),
      brow: nearestBase(0, 7.62, 1.5),
      eyeL: nearestBase(0.31, 7.43, 1.35),
      eyeR: nearestBase(-0.31, 7.43, 1.35),
      earL: nearestBase(0.86, 7.2, 0.43),
      earR: nearestBase(-0.86, 7.2, 0.43),
      back: nearestBase(0, 7.7, -0.39),
      throat: nearestBase(0, 5.72, 0.7),
      chest: nearestBase(0, 4.9, 1.05),
      shoulderL: nearestBase(1.5, 5.74, 0.11),
      shoulderR: nearestBase(-1.5, 5.74, 0.11),
      mouthL: nearestBase(0.2, 6.55, 1.33),
      mouthR: nearestBase(-0.2, 6.55, 1.33),
    };
    return ANCH;
  }

  // ------------------------------------------------------------------ dress a rig
  B3.dress = function (rig, look, three) {
    THREE = three;
    rig.updaters = [];
    rig.attach = [];
    addHair(rig, look);
    faceHair(rig, look);
    addClothes(rig, look);
    glasses(rig, look);
    props(rig, look);
    let hat = null;
    if (look.hat && look.hat !== 'none') {
      hat = hatMesh(look.hat, look);
      if (hat) {
        rig.attach.push({ mesh: hat, at: 'hat' });
        hat.traverse((m) => m.material && rig.extras.push(m));
      }
    }
    for (const a of rig.attach) {
      rig.group.add(a.mesh);
      if (a.mesh.material) rig.extras.push(a.mesh);
    }
    const A = anchorIndex();
    rig.onUpdate = (p, nrm) => {
      for (const u of rig.updaters) u(p, nrm);
      const P = (i) => new THREE.Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      const headW = P(A.earL).distanceTo(P(A.earR)) / 1.72;
      for (const a of rig.attach) {
        const m = a.mesh;
        if (a.at === 'hat') {
          // sit the hat on the brow line, tilted back slightly
          const brow = P(A.brow), back = P(A.back), top = P(A.top);
          const c = brow.clone().add(back).multiplyScalar(0.5);
          m.position.set(0, c.y + 0.02 + (look.hatLift || 0), c.z - 0.02);
          m.rotation.set(-0.12 + (look.hatTilt || 0), 0, look.hatRoll || 0);
          const s = headW * (look.hatScale || 1);
          m.scale.set(s, s * (m.userData.yScale || 1), s * 1.3);
          void top;
        } else if (a.at === 'eyes') {
          const c = P(A.eyeL).add(P(A.eyeR)).multiplyScalar(0.5);
          m.position.set(c.x + a.off[0], c.y + a.off[1], c.z + a.off[2]);
          m.scale.setScalar(headW);
        } else if (a.at === 'top') {
          const tp = P(A.top);
          m.position.set(tp.x + a.off[0], tp.y + a.off[1], tp.z + a.off[2]);
        } else if (A[a.at] != null) {
          const q = P(A[a.at]);
          // buttons, badges and ribbons ride on the draped cloth
          if (rig.drapeOff && a.at !== 'throat') {
            const j = A[a.at] * 3, DO = rig.drapeOff;
            q.x += DO[j];
            q.y += DO[j + 1];
            q.z += DO[j + 2];
          }
          m.position.set(q.x + a.off[0], q.y + a.off[1], q.z + a.off[2]);
          if (a.rotZ) m.rotation.z = a.rotZ;
          if (a.rotY) m.rotation.y = a.rotY;
        }
      }
    };
  };

  // ------------------------------------------------------------------ looks
  const SKIN = { light: '#c9a088', fair: '#d2ac96', olive: '#b98d6c', tan: '#a8795a', brown: '#8a5c40', dark: '#5e3e2c', asian: '#c6a07e' };
  const HAIRCOL = { black: '#15110d', dark: '#231a13', brown: '#3a2a1e', grey: '#6e6a64', white: '#b8b4ac', blond: '#8a7048', red: '#6a3420' };
  // 2D spec -> 3D look
  function fromSpec(id) {
    const s = (NF.charSpec && NF.charSpec(id)) || {};
    const L = { age: 48, gender: 1, weight: 0.5, muscle: 0.5, skin: SKIN.light, stubble: 0.3, targets: {} };
    if (s.female || /woman|girl|lady|queen/.test(id) || s.hair === 'bun' || s.outfit === 'dress') {
      L.gender = 0;
      L.stubble = 0;
      L.age = 35;
    }
    const b = s.build;
    if (b === 'stout') Object.assign(L, { weight: 0.85, muscle: 0.4 });
    else if (b === 'stocky') Object.assign(L, { weight: 0.68, muscle: 0.62 });
    else if (b === 'broad') Object.assign(L, { weight: 0.6, muscle: 0.7 });
    else if (b === 'slim') Object.assign(L, { weight: 0.32, muscle: 0.45 });
    else if (b === 'tall') Object.assign(L, { weight: 0.42, muscle: 0.55 });
    const hmap = {
      short: ['short', 'dark'],
      sidepart: ['sidepart', 'dark'],
      wisps: ['wisps', 'grey'],
      swept: ['swept', 'dark'],
      receding: ['receding', 'grey'],
      short_grey: ['short', 'grey'],
      bald: ['bald', 'grey'],
      grey_part: ['short', 'grey'],
      grey: ['short', 'grey'],
      wavy: ['wavy', 'brown'],
      bun: ['bun', 'brown'],
      wild: ['wild', 'grey'],
    };
    const hm = hmap[s.hair] || ['short', 'dark'];
    L.hair = { style: hm[0], color: HAIRCOL[hm[1]] };
    if (s.generic) {
      L.age = 24;
      L.hair.style = 'crop';
    }
    if (/grey|white|bald|wisps/.test(s.hair || '')) L.age = Math.max(L.age, 58);
    const bmap = { toothbrush: 'toothbrush', walrus: 'walrus', walrus_white: 'walrus', small: 'small', goatee: 'small' };
    L.stache = bmap[s.beard] || 'none';
    if (s.beard === 'walrus_white') L.stacheColor = HAIRCOL.white;
    if (s.beard === 'goatee') L.beard = 'goatee';
    L.glasses = s.glasses && s.glasses !== 'none' && s.glasses !== 'eyepatch' ? s.glasses : 'none';
    L.hat = s.hat && s.hat !== 'none' ? s.hat : 'none';
    L.outfit = s.outfit || 'suit';
    L.acc = s.acc || [];
    if (L.acc.includes('bowtie')) L.tie = 'bow';
    if (L.acc.includes('holder')) L.acc = L.acc.concat([]);
    // colours by outfit
    const OC = { suit: '#232327', morning: '#1c1c20', tunic: '#4a4a3c', tunic_high: '#55574a', naval: '#15182a', naval_white: '#cfccc2', greatcoat: '#3c3c34', overcoat: '#26272a', cape: '#1e2026', dress: '#2a2228', ike: '#4a4632', raf: '#4a5468', sweater: '#3a3632', flightjacket: '#4a3222', overalls: '#3a3a40', sailor: '#1a1f36' };
    L.cloth = OC[L.outfit] || '#26262a';
    if (L.outfit === 'naval') Object.assign(L, { buttons: '#c9a44a', double: true, boards: '#c9a44a', tieCol: '#0a0a0c' });
    if (L.outfit === 'tunic' || L.outfit === 'ike') Object.assign(L, { buttons: '#8a7a4a' });
    if (L.acc.includes('medals')) L.ribbons = 6;
    // head shape from the 2D sliders
    const hd = s.head || {};
    const W = L.targets;
    if (hd.nose) {
      B3.slide(W, 'nose', 'nose-scale-vert', (hd.nose - 1) * 1.6, 'decr', 'incr');
      B3.slide(W, 'nose', 'nose-scale-depth', (hd.nose - 1) * 1.4, 'decr', 'incr');
      B3.slide(W, 'nose', 'nose-scale-horiz', (hd.nose - 1) * 0.8, 'decr', 'incr');
    }
    if (hd.chin) B3.slide(W, 'chin', 'chin-prominent', hd.chin * 0.8, 'decr', 'incr');
    if (hd.brow) B3.slide(W, 'eyebrows', 'eyebrows-trans', hd.brow * 0.9, 'backward', 'forward');
    if (hd.jowl) {
      B3.slide(W, 'neck', 'neck-double', hd.jowl * 0.9, 'decr', 'incr');
      B3.slide(W, 'head', 'head-fat', hd.jowl * 0.6, 'decr', 'incr');
    }
    if (hd.skull) B3.slide(W, 'head', 'head-scale-vert', (hd.skull - 1) * 2, 'decr', 'incr');
    if (hd.lips) B3.slide(W, 'mouth', 'mouth-lowerlip-volume', (hd.lips - 1) * 2, 'decr', 'incr');
    if (hd.droop) L.sad = clamp(hd.droop * 0.6, 0, 0.5);
    return L;
  }
  // likeness overrides for the principal figures (ages are for 1939–45)
  const LOOK = {
    churchill: { age: 67, weight: 0.95, muscle: 0.3, skin: '#d4a894', blush: '#c0685a', stubble: 0.05, hair: { style: 'wisps', color: '#9a8a74' }, tie: 'bow', tieCol: '#1a1c2c', targets: { 'head/head-round': 0.6, 'neck/neck-double-incr': 1, 'cheek/l-cheek-volume-incr': 0.8, 'cheek/r-cheek-volume-incr': 0.8, 'nose/nose-scale-vert-decr': 0.5, 'nose/nose-point-up': 0.4, 'mouth/mouth-angles-down': 0.6, 'chin/chin-prominent-decr': 0.3 }, sad: 0.25, press: 0.2 },
    stalin: { age: 64, weight: 0.85, muscle: 0.5, skin: '#b8906e', stubble: 0.15, hair: { style: 'swept', color: '#6a645a' }, stache: 'walrus', stacheColor: '#4e463c', brows: { thick: 1.5, color: '#3a3228' }, outfit: 'tunic_high', cloth: '#63645a', collar: '#63645a', buttons: '#8a7a50', targets: { 'nose/nose-scale-horiz-incr': 0.5, 'nose/nose-flaring-incr': 0.5, 'nose/nose-scale-vert-incr': 0.2, 'nose/nose-point-width-incr': 0.5, 'head/head-square': 0.5, 'head/head-fat-incr': 0.5, 'cheek/l-cheek-bones-incr': 0.5, 'cheek/r-cheek-bones-incr': 0.5, 'cheek/l-cheek-volume-incr': 0.4, 'cheek/r-cheek-volume-incr': 0.4, 'forehead/forehead-scale-vert-decr': 0.6, 'eyebrows/eyebrows-angle-down': 0.4, 'neck/neck-double-incr': 0.4, 'mouth/mouth-scale-horiz-incr': 0.3 } },
    hitler: { age: 52, weight: 0.45, skin: '#c8a08a', stubble: 0.15, hair: { style: 'sidepart', color: '#241a12', forelock: 1.1 }, stache: 'toothbrush', stacheColor: '#1c140e', outfit: 'tunic', cloth: '#4a4a3e', shirt: '#e0dcd2', tieCol: '#141414', targets: { 'nose/nose-scale-vert-incr': 0.55, 'nose/nose-scale-depth-incr': 0.45, 'nose/nose-point-width-incr': 0.4, 'nose/nose-flaring-incr': 0.3, 'eyebrows/eyebrows-trans-forward': 0.3, 'eyebrows/eyebrows-angle-down': 0.2, 'mouth/mouth-scale-horiz-decr': 0.3, 'cheek/l-cheek-bones-incr': 0.3, 'cheek/r-cheek-bones-incr': 0.3, 'chin/chin-prominent-decr': 0.2 } },
    roosevelt: { age: 60, weight: 0.5, muscle: 0.5, skin: '#cba08a', stubble: 0.05, hair: { style: 'receding', color: '#7a746a' }, glasses: 'pince', outfit: 'cape', cloth: '#26282e', targets: { 'head/head-rectangular': 0.5, 'chin/chin-prominent-incr': 0.6, 'chin/chin-width-incr': 0.5, 'nose/nose-scale-vert-incr': 0.3 }, smile: 0.25 },
    // c. 1920: the great bald dome, a short reddish beard and moustache, narrowed eyes
    lenin: { age: 50, weight: 0.42, muscle: 0.45, skin: '#d2aa92', stubble: 0.05, ethnic: { caucasian: 0.8, asian: 0.2 }, hair: { style: 'bald', color: '#6e3e26' }, stache: 'lenin', beard: 'lenin', stacheColor: '#6a3a22', brows: { thick: 1.05, color: '#5a3220' }, outfit: 'suit', cloth: '#2a2826', tieCol: '#1c1e2a', targets: { 'head/head-scale-vert-incr': 0.35, 'forehead/forehead-scale-vert-incr': 0.7, 'forehead/forehead-trans-forward': 0.3, 'cheek/l-cheek-bones-incr': 0.7, 'cheek/r-cheek-bones-incr': 0.7, 'nose/nose-scale-horiz-incr': 0.3, 'nose/nose-flaring-incr': 0.4, 'nose/nose-scale-vert-decr': 0.2, 'eyebrows/eyebrows-angle-down': 0.25, 'chin/chin-prominent-incr': 0.2 } },
    inonu: { age: 57, weight: 0.3, skin: '#c09478', hair: { style: 'receding', color: '#7a746a' }, stache: 'small', stacheColor: '#5a544a', targets: { 'nose/nose-scale-vert-incr': 0.6, 'nose/nose-hump-incr': 0.5 } },
    mussolini: { hat: 'none', age: 58, weight: 0.62, muscle: 0.6, hair: { style: 'bald', color: '#3a342e' }, targets: { 'chin/chin-prominent-incr': 1, 'chin/chin-width-incr': 0.9, 'head/head-square': 0.5, 'mouth/mouth-scale-horiz-incr': 0.3 }, press: 0.35 },
    degaulle: { age: 51, weight: 0.4, hair: { style: 'short', color: '#2a2018' }, stache: 'small', targets: { 'nose/nose-scale-vert-incr': 1, 'nose/nose-scale-depth-incr': 0.9, 'head/head-scale-vert-incr': 0.4, 'chin/chin-prominent-decr': 0.4 } },
    chamberlain: { age: 70, weight: 0.25, hair: { style: 'sidepart', color: '#a8a298' }, stache: 'small', stacheColor: '#8a8478', brows: { thick: 1.5, color: '#6a645a' }, targets: { 'nose/nose-scale-vert-incr': 0.7, 'nose/nose-hump-incr': 0.4, 'nose/nose-point-down': 0.3, 'neck/neck-scale-vert-incr': 0.5, 'cheek/l-cheek-volume-decr': 0.5, 'cheek/r-cheek-volume-decr': 0.5, 'eyebrows/eyebrows-trans-forward': 0.4, 'head/head-age-incr': 0.6 } },
    tojo: { age: 57, ethnic: { asian: 1 }, skin: SKIN.asian, hair: { style: 'bald', color: '#2a2622' }, stache: 'small', glasses: 'round', stubble: 0.1 },
    hirohito: { age: 40, ethnic: { asian: 1 }, skin: SKIN.asian, hair: { style: 'short', color: '#15110d' }, stache: 'thin', glasses: 'round' },
    molotov: { age: 51, weight: 0.55, hair: { style: 'receding', color: '#3a342e' }, stache: 'small', glasses: 'pince', targets: { 'head/head-round': 0.4, 'forehead/forehead-scale-vert-incr': 0.5 } },
    ribbentrop: { age: 47, hair: { style: 'short', color: '#5a5048' } },
    eisenhower: { age: 53, hair: { style: 'receding', color: '#8a7a60' }, smile: 0.35, targets: { 'mouth/mouth-scale-horiz-incr': 0.4 } },
    montgomery: { age: 56, weight: 0.25, hair: { style: 'crop', color: '#5a5048' }, stache: 'small', targets: { 'nose/nose-scale-vert-incr': 0.6, 'nose/nose-point-width-decr': 0.5, 'cheek/l-cheek-volume-decr': 0.6, 'cheek/r-cheek-volume-decr': 0.6 } },
    rommel: { age: 50, hair: { style: 'short', color: '#3a3026' }, targets: { 'chin/chin-prominent-incr': 0.4 } },
    zhukov: { age: 46, weight: 0.65, muscle: 0.7, hair: { style: 'crop', color: '#3a342e' }, targets: { 'head/head-square': 0.6, 'chin/chin-width-incr': 0.8 } },
    truman: { age: 61, hair: { style: 'short', color: '#8a8478' }, glasses: 'round', smile: 0.2 },
    macarthur: { age: 62, hair: { style: 'receding', color: '#3a342e' }, targets: { 'nose/nose-scale-vert-incr': 0.5, 'chin/chin-prominent-incr': 0.4 } },
    saracoglu: { age: 54, weight: 0.6, hair: { style: 'receding', color: '#5a544a' }, stache: 'small', targets: { 'head/head-round': 0.4 } },
    menemencioglu: { age: 50, hair: { style: 'short', color: '#3a342e' }, glasses: 'round' },
    ataturk: { age: 57, hair: { style: 'swept', color: '#9a8a6a' }, brows: { thick: 1.3 }, targets: { 'cheek/l-cheek-bones-incr': 0.6, 'cheek/r-cheek-bones-incr': 0.6 } },
    goebbels: { age: 43, weight: 0.15, hair: { style: 'short', color: '#241a12' }, targets: { 'cheek/l-cheek-volume-decr': 0.8, 'cheek/r-cheek-volume-decr': 0.8, 'head/head-scale-vert-incr': 0.4 } },
    goering: { age: 48, weight: 0.95, hair: { style: 'short', color: '#3a3026' } },
    himmler: { age: 41, hair: { style: 'crop', color: '#3a3026' }, glasses: 'pince', stache: 'small', targets: { 'chin/chin-prominent-decr': 0.7 } },
    eden: { age: 44, weight: 0.3, hair: { style: 'wavy', color: '#3a3026' }, stache: 'thin' },
    halifax: { age: 60, weight: 0.2, hair: { style: 'bald', color: '#6a6458' }, targets: { 'head/head-scale-vert-incr': 0.6 } },
    attlee: { age: 60, weight: 0.3, hair: { style: 'bald', color: '#6a6458' }, stache: 'small', glasses: 'none' },
    harriman: { age: 50, weight: 0.3, hair: { style: 'short', color: '#3a342e' } },
    hopkins: { age: 51, weight: 0.12, hair: { style: 'short', color: '#4a4238' } },
    marshall: { age: 61, hair: { style: 'short', color: '#8a8070' } },
    nimitz: { age: 58, hair: { style: 'short', color: '#c8c4bc' } },
    yamamoto: { age: 57, ethnic: { asian: 1 }, skin: SKIN.asian, hair: { style: 'crop', color: '#6a6660' } },
    chiang: { age: 54, ethnic: { asian: 1 }, skin: SKIN.asian, hair: { style: 'bald', color: '#2a2622' }, stache: 'small' },
    petain: { age: 85, weight: 0.35, hair: { style: 'short', color: '#e0dcd4' }, stache: 'walrus', stacheColor: '#e0dcd4' },
    franco: { age: 48, weight: 0.65, hair: { style: 'receding', color: '#241a12' }, stache: 'thin' },
    papen: { age: 60, hair: { style: 'short', color: '#8a8478' }, targets: { 'head/head-scale-vert-incr': 0.4 } },
    // a white khadi shawl over the shoulders, no shirt or tie
    gandhi: { age: 72, weight: 0.08, muscle: 0.3, skin: '#9a6a4a', stubble: 0.1, hair: { style: 'bald', color: '#9a9a94' }, glasses: 'round', outfit: 'cape', cloth: '#d6d0c0', shirt: '#b08a6a', tie: 'none', targets: { 'nose/nose-scale-vert-incr': 0.4, 'cheek/l-cheek-volume-decr': 0.7, 'cheek/r-cheek-volume-decr': 0.7 }, smile: 0.2 },
    nehru: { age: 52, weight: 0.3, skin: '#a8795a', hair: { style: 'receding', color: '#4a4238' }, outfit: 'tunic_high', cloth: '#d8d2c4', collar: '#d8d2c4', buttons: '#8a7a50' },
  };
  B3.LOOK = LOOK;
  B3.lookFor = function (id) {
    const base = fromSpec(id);
    const o = LOOK[id];
    if (!o) return base;
    const out = Object.assign({}, base, o);
    out.targets = Object.assign({}, base.targets, o.targets || {});
    if (o.hair) out.hair = Object.assign({}, base.hair, o.hair);
    return out;
  };
})();
