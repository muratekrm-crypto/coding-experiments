/* WW2 Chronicle — 3D people for wide shots: a low-poly skinned MakeHuman body (CC0)
   dressed as soldiers or civilians, animated procedurally (walk, run, aim, kneel, stand,
   carry, wave), with helmets, caps, rifles and packs. Used by the 3D world kits. */
(function () {
  'use strict';
  const NF = window.NF;
  const W3 = NF.W3;
  const TAU = Math.PI * 2;
  let THREE = null, BODY = null;

  // uniform palettes: [tunic, trousers, boots, helmet]
  const ARMY = {
    de: { tunic: '#4c4e44', trousers: '#44463e', boots: '#15130f', helmet: 'de', helmetCol: '#3e4238', skin: '#b89078', belt: '#241a10' },
    su: { tunic: '#5a5a40', trousers: '#4e4e38', boots: '#16130e', helmet: 'su', helmetCol: '#3e4830', skin: '#b89078', belt: '#241a10' },
    us: { tunic: '#565240', trousers: '#4a4636', boots: '#2a2016', helmet: 'us', helmetCol: '#44472e', skin: '#b89078', belt: '#241a10' },
    uk: { tunic: '#5e5640', trousers: '#5a523c', boots: '#16130e', helmet: 'uk', helmetCol: '#4a4a36', skin: '#b89078', belt: '#241a10' },
    jp: { tunic: '#6a6040', trousers: '#645a3c', boots: '#2a2216', helmet: 'jp', helmetCol: '#56553a', skin: '#b8966e', belt: '#241a10' },
    fi: { tunic: '#c4c8cc', trousers: '#b8bcc0', boots: '#1a1612', helmet: 'fi_cap', helmetCol: '#d0d4d8', skin: '#b89078' },
    fr: { tunic: '#6a6450', trousers: '#5e5846', boots: '#16130e', helmet: 'fr', helmetCol: '#4a4c40', skin: '#b89078', belt: '#241a10' },
    it: { tunic: '#6a6448', trousers: '#5e5840', boots: '#16130e', helmet: 'it', helmetCol: '#4e5040', skin: '#b89078', belt: '#241a10' },
    pl: { tunic: '#58563e', trousers: '#4e4c38', boots: '#16130e', helmet: 'pl', helmetCol: '#44463a', skin: '#b89078', belt: '#241a10' },
    civ: { tunic: '#2a2a2e', trousers: '#26262a', boots: '#141414', helmet: 'none', helmetCol: '#222', skin: '#b89078' },
    civw: { tunic: '#3a3036', trousers: '#2e2a2e', boots: '#141414', helmet: 'none', helmetCol: '#222', skin: '#c49a84', dress: true },
    worker: { tunic: '#3a3c40', trousers: '#2e3034', boots: '#141414', helmet: 'cap', helmetCol: '#2a2a2c', skin: '#b89078' },
    sailor: { tunic: '#1c2236', trousers: '#1c2236', boots: '#101010', helmet: 'sailor', helmetCol: '#e0e0e0', skin: '#b89078' },
  };
  W3.ARMY = ARMY;
  const FROM_ID = { soldier_de: 'de', soldier_su: 'su', soldier_us: 'us', soldier_uk: 'uk', soldier_jp: 'jp', soldier_fi: 'fi', soldier_fr: 'fr', soldier_it: 'it', soldier_pl: 'pl', soldier_tr: 'uk' };
  W3.armyOf = (id) => FROM_ID[id] || (/woman|girl|mother/.test(id || '') ? 'civw' : /worker/.test(id || '') ? 'worker' : /sailor/.test(id || '') ? 'sailor' : /civil|refugee|crowd/.test(id || '') ? 'civ' : 'de');

  let BODY_HI = null;
  function boot() {
    if (BODY) return BODY;
    THREE = W3.T();
    const src = NF.B3 && NF.B3.body;
    if (!src) return null;
    BODY = unpackBody(src);
    return BODY;
  }
  // the denser body (conference casts); falls back to the standard one
  function bootHi() {
    if (!boot()) return null;
    if (BODY_HI) return BODY_HI;
    const src = NF.B3 && NF.B3.bodyHi;
    BODY_HI = src ? unpackBody(src) : BODY;
    return BODY_HI;
  }
  function unpackBody(src) {
    const { meta, buf } = src;
    const sec = (k, T) => new T(buf, meta[k][0], meta[k][1]);
    const pos = sec('pos', Float32Array), idx = sec('idx', Uint16Array), si = sec('skinIndex', Uint8Array), sw = sec('skinWeight', Float32Array), region = sec('region', Uint8Array);
    // vertex normals of the base body
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos), 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return { meta, pos, idx, si, sw, region, normal: g.attributes.normal.array, geos: new Map() };
  }
  /* painted features so faces read at a distance: eye sockets and eyes, brows, lips, the shadow
     under the nose, a moustache or stubble (base-mesh space, decimetres) */
  const _fc = { r: 0, g: 0, b: 0 };
  function faceTint(x, y, z, c, A) {
    if (y < 6.1 || z < 0.7) return;
    const ax = Math.abs(x);
    const hair = A.hairFace || A.hair || '#1c1712';
    const mixTo = (hex, k) => {
      const h = new THREE.Color(hex);
      c.r += (h.r - c.r) * k;
      c.g += (h.g - c.g) * k;
      c.b += (h.b - c.b) * k;
    };
    const dS = Math.hypot((ax - 0.31) / 0.19, (y - 7.26) / 0.13);
    if (dS < 1 && z > 0.95) {
      const k = 0.5 + 0.5 * dS * dS;
      c.r *= k;
      c.g *= k * 0.97;
      c.b *= k * 0.97;
    }
    const dI = Math.hypot((ax - 0.31) / 0.075, (y - 7.27) / 0.055);
    if (dI < 1 && z > 1.1) mixTo('#1a120c', 0.85 * (1 - dI * dI * 0.5));
    if (y > 7.37 && y < 7.52 && ax > 0.09 && ax < 0.55 && z > 0.95) mixTo(hair, 0.8 * Math.min(1, (0.55 - ax) * 6) * Math.min(1, (ax - 0.09) * 12));
    const dL = Math.hypot(x / 0.21, (y - 6.57) / 0.06);
    if (dL < 1 && z > 1.12) {
      c.r *= 0.8;
      c.g *= 0.56;
      c.b *= 0.54;
    }
    const dN = Math.hypot(x / 0.13, (y - 6.79) / 0.055);
    if (dN < 1 && z > 1.2) {
      c.r *= 0.72;
      c.g *= 0.7;
      c.b *= 0.7;
    }
    if (A.stache && A.stache !== 'none') {
      const wide = A.stache === 'walrus' ? 0.27 : A.stache === 'toothbrush' ? 0.075 : 0.16;
      const dM = Math.hypot(x / wide, (y - 6.68) / (A.stache === 'walrus' ? 0.06 : 0.045));
      if (dM < 1 && z > 1.15) mixTo(A.stacheColor || hair, 0.9);
    }
    if (A.beard === 'goatee') {
      const dB = Math.hypot(x / 0.12, (y - 6.3) / 0.12);
      if (dB < 1 && z > 1.0) mixTo(hair, 0.85);
    }
    if (A.stubble && y < 6.7 && y > 6.15 && z > 0.8) {
      c.r *= 1 - 0.18 * A.stubble;
      c.g *= 1 - 0.16 * A.stubble;
      c.b *= 1 - 0.1 * A.stubble;
    }
  }
  // per-army geometry: inflated by region (loose uniforms), vertex colours, in metres
  /* once per body: vertex adjacency, an ambient-occlusion term from concavity (armpits, crotch,
     elbows read as folds), and a smoothed copy of the clothed torso and legs so uniforms hang
     over the body instead of showing its anatomy */
  function prepBody(B) {
    if (B.prep) return B.prep;
    const n = B.pos.length / 3, pos = B.pos, idx = B.idx, reg = B.region;
    const sets = Array.from({ length: n }, () => new Set());
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      sets[a].add(b).add(c);
      sets[b].add(a).add(c);
      sets[c].add(a).add(b);
    }
    const nb = sets.map((q) => Int32Array.from(q));
    const ao = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const N = nb[i];
      if (!N.length) {
        ao[i] = 1;
        continue;
      }
      let ax = 0, ay = 0, az = 0;
      for (let k = 0; k < N.length; k++) {
        ax += pos[N[k] * 3];
        ay += pos[N[k] * 3 + 1];
        az += pos[N[k] * 3 + 2];
      }
      ax = ax / N.length - pos[i * 3];
      ay = ay / N.length - pos[i * 3 + 1];
      az = az / N.length - pos[i * 3 + 2];
      const d = ax * B.normal[i * 3] + ay * B.normal[i * 3 + 1] + az * B.normal[i * 3 + 2];
      ao[i] = Math.max(0.6, Math.min(1, 1 - Math.max(0, d) * 3.2));
    }
    const cloth = (r) => r === 1 || r === 2;
    const pin = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (!cloth(reg[i])) {
        pin[i] = 1;
        continue;
      }
      for (const j of nb[i]) if (!cloth(reg[j])) pin[i] = 1;
    }
    const P = Float32Array.from(pos), tmp = new Float32Array(P.length);
    for (let it = 0; it < 7; it++) {
      for (let i = 0; i < n; i++) {
        const q = i * 3;
        if (pin[i]) {
          tmp[q] = P[q];
          tmp[q + 1] = P[q + 1];
          tmp[q + 2] = P[q + 2];
          continue;
        }
        const N = nb[i];
        let sx = 0, sy = 0, sz = 0;
        for (let k = 0; k < N.length; k++) {
          sx += P[N[k] * 3];
          sy += P[N[k] * 3 + 1];
          sz += P[N[k] * 3 + 2];
        }
        tmp[q] = P[q] + 0.5 * (sx / N.length - P[q]);
        tmp[q + 1] = P[q + 1] + 0.5 * (sy / N.length - P[q + 1]);
        tmp[q + 2] = P[q + 2] + 0.5 * (sz / N.length - P[q + 2]);
      }
      P.set(tmp);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    B.prep = { ao, sPos: P, sNrm: g.attributes.normal.array };
    return B.prep;
  }
  // clothing details painted into the vertex colours (base space, dm)
  function clothTint(x, y, z, r, c, A) {
    const ax = Math.abs(x);
    const set = (hex, k) => {
      const h = new THREE.Color(hex);
      c.r += (h.r - c.r) * k;
      c.g += (h.g - c.g) * k;
      c.b += (h.b - c.b) * k;
    };
    if (r !== 1 && r !== 2) return;
    const front = z > 0.35;
    // belt at the natural waist, all the way round
    if (A.belt && y > 0.72 && y < 1.2 && ax < 1.7) set(A.belt, 0.92);
    if (r !== 1) return;
    // the collar band round the back of the neck; a seam down the middle of the back
    if (y > 5.55 && y < 5.98 && z < 0.4) {
      c.r *= 0.72;
      c.g *= 0.72;
      c.b *= 0.72;
    }
    if (z < -0.3 && ax < 0.03 && y > 1.2 && y < 5.5) {
      c.r *= 0.8;
      c.g *= 0.8;
      c.b *= 0.8;
    }
    // open collar with shirt and tie (suits, officers' tunics) / sailor's neckerchief
    const vHalf = 0.05 + Math.max(0, y - 4.5) * 0.3;
    if ((A.suit || A.collarShirt) && front && y > (A.suit ? 4.45 : 5.0) && y < 5.95 && ax < vHalf + 0.02) {
      set(A.shirt || '#d6d2c8', 0.95);
      if (A.tie !== false && ax < 0.065 && y < 5.85) set(A.tieCol || (A.suit ? '#3a1414' : '#2a2618'), 0.95);
    }
    if (A.suit && front && y > 3.6 && y < 5.9 && ax > vHalf + 0.02 && ax < vHalf + 0.1) {
      // lapel edges
      c.r *= 0.7;
      c.g *= 0.7;
      c.b *= 0.7;
    }
    if (A.neckerchief && front && y > 4.8 && y < 5.8 && ax < 0.03 + (y - 4.8) * 0.28) set('#101216', 0.9);
    if (A.buttons && front && ax < 0.03 && y > 1.3 && y < 5.4 && Math.abs(((y - 1.3) % 0.8) - 0.4) < 0.07) set(A.buttons, 0.8);
  }
  function bodyGeo(army, pal, B0) {
    const B = B0 || BODY;
    const gkey = pal ? JSON.stringify(pal) : army;
    if (B.geos.has(gkey)) return B.geos.get(gkey);
    const A = pal || ARMY[army] || ARMY.de;
    const n = B.pos.length / 3;
    const pr = prepBody(B);
    const P = new Float32Array(n * 3), C = new Float32Array(n * 3);
    const cols = [new THREE.Color(A.skin), new THREE.Color(A.tunic), new THREE.Color(A.trousers), new THREE.Color(A.boots), new THREE.Color(A.skin), new THREE.Color(A.hair || '#1c1712')];
    const infl = [0, 0.42, 0.44, 0.18, 0, 0.08];
    for (let i = 0; i < n; i++) {
      const r = B.region[i];
      let d = infl[r];
      const y = B.pos[i * 3 + 1];
      // skirt / coat hem flare for dresses
      // (with ease at the hips and seat too: region 1, the torso, runs down to the crotch, so the
      // skirt's top is there; an A-line skirt hangs from the waist, it does not cling to the seat)
      if (A.dress && r === 2 && y > -3.2) d += 0.8 * Math.max(0, Math.min(1, (0.8 - y) / 4)) + 0.3 * Math.max(0, Math.min(1, (0.9 - y) / 1.3));
      if (A.dress && r === 1 && y < 1.4) d += 0.34 * Math.max(0, Math.min(1, (1.4 - y) / 1.6));
      if (A.coat && r === 2 && y > -3.9) d += 0.34 * Math.max(0, Math.min(1, (0.8 - y) / 4.7));
      // a suit jacket's skirts hang over the hips and the seat (the trousers alone cling like skin)
      const jacket = A.suit && !A.coat && r === 2 && y > -2.05;
      if (jacket) d += 0.2 * Math.max(0, Math.min(1, (0.5 - y) / 2.4));
      if (A.suit && !A.coat && r === 1 && y < 1.2) d += 0.14 * Math.max(0, Math.min(1, (1.2 - y) / 1.6));
      for (let k = 0; k < 3; k++) P[i * 3 + k] = (pr.sPos[i * 3 + k] + pr.sNrm[i * 3 + k] * d) * 0.105; // dm -> m, ~1.75 m tall
      const c = (A.coat && r === 2 && y > -3.9) || jacket ? cols[1] : cols[r];
      const v = (0.9 + 0.2 * W3.hash(i * 1.7)) * pr.ao[i];
      _fc.r = c.r * v;
      _fc.g = c.g * v;
      _fc.b = c.b * v;
      if (r === 0 && A.face !== false) faceTint(B.pos[i * 3], y, B.pos[i * 3 + 2], _fc, A);
      else if (r === 1 || r === 2) clothTint(B.pos[i * 3], y, B.pos[i * 3 + 2], r, _fc, A);
      C[i * 3] = _fc.r;
      C[i * 3 + 1] = _fc.g;
      C[i * 3 + 2] = _fc.b;
    }
    const CL = new Float32Array(n);
    for (let i = 0; i < n; i++) CL[i] = B.region[i] === 1 || B.region[i] === 2 ? 1 : 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    geo.setAttribute('cloth', new THREE.BufferAttribute(CL, 1));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(B.si), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(B.sw), 4));
    geo.setIndex(new THREE.BufferAttribute(B.idx, 1));
    geo.computeVertexNormals();
    // lift so the feet stand at y = 0
    let minY = 1e9;
    for (let i = 0; i < n; i++) minY = Math.min(minY, P[i * 3 + 1]);
    geo.userData.footY = minY;
    B.geos.set(gkey, geo);
    return geo;
  }

  /* wool and cotton: a procedural fold relief (object space) perturbs the normal where the
     'cloth' attribute is set, so uniforms and suits catch the light like fabric */
  function clothify(m) {
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float cloth; varying float vCloth; varying vec3 vOP;')
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvOP = transformed; vCloth = cloth;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vCloth; varying vec3 vOP;
          float ch3(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          float cn3(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
            return mix(mix(mix(ch3(i),ch3(i+vec3(1,0,0)),f.x), mix(ch3(i+vec3(0,1,0)),ch3(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(ch3(i+vec3(0,0,1)),ch3(i+vec3(1,0,1)),f.x), mix(ch3(i+vec3(0,1,1)),ch3(i+vec3(1,1,1)),f.x),f.y), f.z); }
          float clothH(vec3 p){
            float n = cn3(p * 9.0) * 0.6 + cn3(p * 23.0) * 0.4;
            float drape = 1.0 - abs(sin(p.x * 26.0 + p.z * 19.0 + n * 3.0));
            float bands = 1.0 - abs(sin(p.y * 34.0 + n * 4.0));
            return drape * 0.6 + bands * 0.5 + n * 0.5;
          }`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          if (vCloth > 0.5) {
            float hc = clothH(vOP) * 0.0035;
            vec3 P = -vViewPosition;
            vec3 dpx = dFdx(P), dpy = dFdy(P);
            float dhx = dFdx(hc), dhy = dFdy(hc);
            vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
            float det = dot(dpx, r1);
            vec3 gr = sign(det) * (dhx * r1 + dhy * r2);
            normal = normalize(abs(det) * normal - gr);
          }`
        );
    };
    m.customProgramCacheKey = () => 'cloth1';
    return m;
  }
  W3.clothify = clothify;

  // ------------------------------------------------------------------ gear
  function lathe(pts, seg = 20) {
    return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  }
  const GEAR = new Map();
  function gearGeo(kind) {
    if (GEAR.has(kind)) return GEAR.get(kind);
    let g = null;
    // helmets in head-bone space (metres); head bone origin ≈ jaw hinge, top of skull ≈ +0.16
    const r = 0.13;
    if (kind === 'de') g = lathe([[r + 0.045, -0.02], [r + 0.03, 0.02], [r + 0.012, 0.07], [r + 0.005, 0.12], [r - 0.04, 0.2], [0.001, 0.225]]);
    else if (kind === 'us' || kind === 'pl') g = lathe([[r + 0.03, 0.03], [r + 0.025, 0.1], [r - 0.03, 0.2], [0.001, 0.225], [r + 0.045, 0.03]]);
    else if (kind === 'uk') g = lathe([[r + 0.1, 0.07], [r + 0.08, 0.075], [r + 0.02, 0.1], [r - 0.03, 0.18], [0.001, 0.2]]);
    else if (kind === 'su') g = lathe([[r + 0.035, 0.02], [r + 0.03, 0.09], [r - 0.02, 0.19], [0.001, 0.215]]);
    else if (kind === 'jp' || kind === 'it' || kind === 'fr') g = lathe([[r + 0.03, 0.04], [r + 0.022, 0.11], [r - 0.03, 0.2], [0.001, 0.22]]);
    else if (kind === 'fi_cap' || kind === 'cap' || kind === 'sailor') g = lathe([[r + 0.012, 0.07], [r + 0.02, 0.13], [r - 0.02, 0.17], [0.001, 0.175]]);
    else if (kind === 'fedora') g = lathe([[0.15, 0.072], [0.146, 0.08], [0.104, 0.084], [0.1, 0.12], [0.095, 0.168], [0.062, 0.182], [0.022, 0.172], [0.001, 0.174]], 22);
    else if (kind === 'ushanka') g = lathe([[0.114, 0.0], [0.122, 0.08], [0.114, 0.16], [0.074, 0.205], [0.001, 0.21]], 18);
    else if (kind === 'headscarf') g = lathe([[0.102, -0.08], [0.108, 0.02], [0.105, 0.11], [0.072, 0.175], [0.001, 0.185]], 18);
    else if (kind === 'beret') g = lathe([[0.101, 0.095], [0.118, 0.13], [0.1, 0.158], [0.001, 0.163]], 18);
    else if (kind === 'peaked') {
      // officer's peaked cap: band, a crown flaring wider than the head, a dipping visor
      const parts = [lathe([[0.104, 0.07], [0.106, 0.12], [0.1, 0.125]], 20), lathe([[0.1, 0.12], [0.13, 0.15], [0.13, 0.165], [0.08, 0.175], [0.001, 0.176]], 22)];
      const visor = new THREE.CylinderGeometry(0.1, 0.12, 0.012, 18, 1, false, -1.0, 2.0);
      visor.scale(1, 1, 0.8);
      visor.rotateX(0.35);
      visor.translate(0, 0.075, 0.035);
      parts.push(visor);
      g = W3.mergeColor(parts, () => '#ffffff');
      g.deleteAttribute('color');
    } else if (kind === 'kepi' || kind === 'flatcap') {
      const parts = [kind === 'kepi' ? lathe([[0.102, 0.065], [0.104, 0.15], [0.094, 0.166], [0.001, 0.166]], 18) : lathe([[0.104, 0.075], [0.114, 0.108], [0.098, 0.138], [0.001, 0.143]], 18)];
      const visor = new THREE.CylinderGeometry(0.09, 0.09, 0.01, 16, 1, false, -0.9, 1.8);
      visor.scale(1, 1, 0.62);
      visor.translate(0, kind === 'kepi' ? 0.07 : 0.078, 0.058);
      parts.push(visor);
      g = W3.mergeColor(parts, () => '#ffffff');
      g.deleteAttribute('color');
    }
    else if (kind === 'rifle') {
      const parts = [];
      const stock = new THREE.BoxGeometry(0.05, 0.1, 0.45);
      stock.translate(0, -0.02, -0.25);
      parts.push(stock);
      const body = new THREE.BoxGeometry(0.04, 0.05, 0.5);
      body.translate(0, 0, 0.2);
      parts.push(body);
      const barrel = new THREE.CylinderGeometry(0.011, 0.011, 0.55, 6);
      barrel.rotateX(Math.PI / 2);
      barrel.translate(0, 0.01, 0.7);
      parts.push(barrel);
      g = W3.mergeColor(parts, (i) => (i === 0 ? '#2a1c12' : '#141414'));
      // a service rifle is about 1.15 m from butt to muzzle; the trigger stays at the origin
      g.scale(1, 1, 0.8);
    } else if (kind === 'pack') {
      g = new THREE.BoxGeometry(0.3, 0.34, 0.14);
      g.translate(0, 0, -0.12);
    }
    GEAR.set(kind, g);
    return g;
  }

  // ------------------------------------------------------------------ one person
  function person(world, army, o = {}) {
    if (!boot()) return null;
    const A = o.pal || ARMY[army] || ARMY.de;
    const DB = o.hi ? bootHi() : BODY;
    const geo = bodyGeo(army, o.pal, DB);
    const mat = o.mat || (world.personMat || (world.personMat = clothify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }))));
    const bones = DB.meta.bones.map((b) => {
      const bone = new THREE.Bone();
      bone.name = b.name;
      return bone;
    });
    DB.meta.bones.forEach((b, i) => {
      const h = b.head;
      if (b.parent < 0) bone_set(bones[i], h, null);
      else {
        bone_set(bones[i], h, DB.meta.bones[b.parent].head);
        bones[b.parent].add(bones[i]);
      }
    });
    function bone_set(bone, h, ph) {
      const s = 0.105;
      if (!ph) bone.position.set(h[0] * s, h[1] * s, h[2] * s);
      else bone.position.set((h[0] - ph[0]) * s, (h[1] - ph[1]) * s, (h[2] - ph[2]) * s);
    }
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const root = bones[0];
    mesh.add(root);
    mesh.updateMatrixWorld(true); // bone world matrices must be current before the bind pose is taken
    mesh.bind(new THREE.Skeleton(bones));
    const holder = new THREE.Group();
    holder.add(mesh);
    mesh.position.y = -geo.userData.footY;
    const B = {};
    bones.forEach((b) => (B[b.name] = b));
    const rest = {};
    bones.forEach((b) => (rest[b.name] = b.position.clone()));
    // gear
    const gm = world.gearMat || (world.gearMat = new THREE.MeshStandardMaterial({ vertexColors: false, color: '#1c1c1a', roughness: 0.7, metalness: 0.3 }));
    let helmet = null;
    if (A.helmet && A.helmet !== 'none' && o.helmet !== false) {
      helmet = new THREE.Mesh(gearGeo(A.helmet), new THREE.MeshStandardMaterial({ color: A.helmetCol, roughness: 0.6, metalness: 0.25 }));
      helmet.castShadow = true;
      helmet.position.set(0, 0.005, 0.01);
      helmet.scale.set(1, 1, 1.12);
      B.head.add(helmet);
    }
    let rifle = null;
    if (o.rifle) {
      rifle = new THREE.Mesh(gearGeo('rifle'), world.rifleMat || (world.rifleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 })));
      rifle.castShadow = true;
      holder.add(rifle);
    }
    if (o.pack) {
      const pk = new THREE.Mesh(gearGeo('pack'), new THREE.MeshStandardMaterial({ color: A.trousers, roughness: 1 }));
      pk.position.set(0, 0.0, -0.02);
      pk.castShadow = true;
      B.chest.add(pk);
    }
    world.scene.add(holder);
    return { holder, mesh, B, rest, rifle, helmet, army, pose: o.pose || 'walk', phase: o.phase || 0 };
  }

  // ------------------------------------------------------------------ procedural poses
  const _v1 = () => new THREE.Vector3();
  function resetPose(P) {
    for (const k in P.B) {
      P.B[k].rotation.set(0, 0, 0);
      P.B[k].position.copy(P.rest[k]);
    }
    // arms from the A-pose down beside the body
    P.B['upperarm.L'].rotation.z = -0.72;
    P.B['upperarm.R'].rotation.z = 0.72;
  }
  /* point a bone along a direction given in person space (x = the figure's left, y up, z forward):
     the bone's rest direction is its child's offset; the rotation is found in the parent's frame */
  const _q = () => new THREE.Quaternion();
  function aimBone(P, bone, child, dir) {
    const b = P.B[bone], c = P.B[child];
    if (!b || !c) return;
    b.parent.updateMatrixWorld(true);
    const pq = _q();
    b.parent.getWorldQuaternion(pq);
    const mq = _q();
    P.holder.getWorldQuaternion(mq);
    const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize().applyQuaternion(mq).applyQuaternion(pq.invert());
    const rest = c.position.clone().normalize();
    b.quaternion.setFromUnitVectors(rest, d);
    b.updateMatrixWorld(true);
  }
  /* two-bone reach: put a hand at a point given in person space, the elbow bending toward `pole` */
  const _hv = (P, n) => P.holder.worldToLocal(P.B[n].getWorldPosition(new THREE.Vector3()));
  function reachArm(P, side, target, pole) {
    const S = _hv(P, 'upperarm.' + side);
    const L1 = P.rest['forearm.' + side].length(), L2 = P.rest['hand.' + side].length();
    const H = new THREE.Vector3(...target);
    const u = H.clone().sub(S);
    const d = Math.min(Math.max(u.length(), Math.abs(L1 - L2) + 1e-3), (L1 + L2) * 0.999);
    u.normalize();
    const v = new THREE.Vector3(...pole);
    v.addScaledVector(u, -v.dot(u)).normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const E = S.clone().addScaledVector(u, a).addScaledVector(v, h);
    const Hc = S.clone().addScaledVector(u, d);
    aimBone(P, 'upperarm.' + side, 'forearm.' + side, E.clone().sub(S).toArray());
    aimBone(P, 'forearm.' + side, 'hand.' + side, Hc.sub(E).toArray());
  }
  /* shouldering a rifle: the butt in the pocket of the right shoulder, the trigger hand behind the
     grip, the left hand under the fore-end; `dip` lowers the muzzle a little */
  function shoulderRifle(P, dip = 0.04) {
    P.mesh.updateMatrixWorld(true);
    const SR = _hv(P, 'upperarm.R'), SL = _hv(P, 'upperarm.L');
    const F = new THREE.Vector3(0, -dip, 1).normalize();
    const butt = SR.clone().lerp(SL, 0.15).add(new THREE.Vector3(0, -0.03, 0.06));
    const hr = butt.clone().addScaledVector(F, 0.14).add(new THREE.Vector3(0, -0.05, 0));
    const hl = butt.clone().addScaledVector(F, 0.42).add(new THREE.Vector3(0, -0.06, 0));
    reachArm(P, 'R', hr.toArray(), [-1, -0.35, -0.2]);
    reachArm(P, 'L', hl.toArray(), [0.35, -1, 0]);
  }
  /* carrying a rifle: hand targets are offsets from each shoulder in person space.
     'port' — across the chest on the march; 'ready' — at the hip, muzzle forward, advancing;
     'order' — upright at the right side, butt by the foot, standing */
  function holdRifle(P, how) {
    P.mesh.updateMatrixWorld(true);
    const SR = _hv(P, 'upperarm.R'), SL = _hv(P, 'upperarm.L');
    if (how === 'order') {
      reachArm(P, 'R', [SR.x - 0.04, 0.8, SR.z + 0.1], [-0.6, -0.2, -1]);
      P.mesh.updateMatrixWorld(true);
      aimBone(P, 'upperarm.L', 'forearm.L', [0.12, -1, 0.0]);
      aimBone(P, 'forearm.L', 'hand.L', [0.06, -1, 0.1]);
      return;
    }
    const r = how === 'ready' ? [0.07, -0.38, 0.2] : [0.1, -0.42, 0.17];
    const l = how === 'ready' ? [-0.22, -0.25, 0.37] : [-0.1, -0.12, 0.3];
    reachArm(P, 'R', [SR.x + r[0], SR.y + r[1], SR.z + r[2]], [-1, -0.2, -0.6]);
    reachArm(P, 'L', [SL.x + l[0], SL.y + l[1], SL.z + l[2]], [0.5, -1, -0.1]);
  }
  function aimArms(P, ul, fl, ur, fr) {
    aimBone(P, 'upperarm.L', 'forearm.L', ul);
    aimBone(P, 'forearm.L', 'hand.L', fl);
    aimBone(P, 'upperarm.R', 'forearm.R', ur);
    aimBone(P, 'forearm.R', 'hand.R', fr);
  }
  function animate(P, t, speedFactor = 1) {
    resetPose(P);
    const B = P.B;
    const kind = P.pose;
    const ph = kind === 'run' ? t / 0.62 + P.phase : t / 1.05 + P.phase;
    const a = TAU * (ph % 1);
    const s = Math.sin(a), c = Math.cos(a);
    const set = (n, x, y, z) => {
      const b = B[n];
      if (!b) return;
      if (x != null) b.rotation.x += x;
      if (y != null) b.rotation.y += y;
      if (z != null) b.rotation.z += z;
    };
    if (kind === 'walk' || kind === 'march' || kind === 'run' || kind === 'advance') {
      const run = kind === 'run', adv = kind === 'advance';
      const amp = run ? 0.75 : adv ? 0.5 : 0.42;
      set('thigh.L', -amp * s - (run ? 0.25 : adv ? 0.25 : 0), 0, 0);
      set('thigh.R', amp * s - (run ? 0.25 : adv ? 0.25 : 0), 0, 0);
      set('shin.L', 0.15 + (run ? 1.3 : 0.75) * Math.max(0, c) + (adv ? 0.3 : 0), 0, 0);
      set('shin.R', 0.15 + (run ? 1.3 : 0.75) * Math.max(0, -c) + (adv ? 0.3 : 0), 0, 0);
      set('foot.L', -0.2 * Math.max(0, c), 0, 0);
      set('foot.R', -0.2 * Math.max(0, -c), 0, 0);
      B.root.position.y += (run ? 0.05 : 0.025) * Math.abs(c) - (adv ? 0.12 : 0);
      set('spine', run ? 0.32 : adv ? 0.35 : 0.06, 0.06 * s, 0);
      set('head', run ? -0.2 : adv ? -0.25 : -0.05, 0, 0);
      if (P.rifle) {
        // on the march the rifle is carried across the chest; advancing, at the hip and forward
        holdRifle(P, adv ? 'ready' : 'port');
      } else {
        set('upperarm.L', 0.4 * s * (run ? 1.6 : 1), 0, 0);
        set('upperarm.R', -0.4 * s * (run ? 1.6 : 1), 0, 0);
        set('forearm.L', run ? -1.2 : -0.25, 0, 0);
        set('forearm.R', run ? -1.2 : -0.25, 0, 0);
      }
    } else if (kind === 'aim') {
      // feet apart, the left forward, leaning into the rifle; the sway of breathing
      set('thigh.L', -0.2, 0, 0.1);
      set('thigh.R', 0.14, 0, -0.1);
      set('shin.L', 0.12, 0, 0);
      // bladed: the left shoulder toward the target, the head turned back to look along the sights
      set('spine', 0.12 + 0.01 * Math.sin(t * 1.4 + P.phase * 9), -0.28, 0);
      set('chest', 0.04, -0.2, 0);
      set('neck', 0.1, 0.2, 0);
      set('head', 0.22, 0.26, -0.1);
      if (P.rifle) shoulderRifle(P, 0.03);
      else {
        P.mesh.updateMatrixWorld(true);
        aimArms(P, [0.18, -1, 0.1], [0.1, -0.8, 0.5], [-0.18, -1, 0.1], [-0.1, -0.8, 0.5]);
      }
    } else if (kind === 'kneel') {
      B.root.position.y -= 0.42;
      set('thigh.L', -1.45, 0, 0.05);
      set('shin.L', 1.45, 0, 0);
      set('thigh.R', 0.15, 0, -0.05);
      set('shin.R', 1.6, 0, 0);
      set('foot.R', 0.6, 0, 0);
      set('spine', 0.2 + 0.01 * Math.sin(t * 1.4 + P.phase * 9), -0.28, 0);
      set('chest', 0.04, -0.2, 0);
      set('neck', 0.1, 0.2, 0);
      set('head', 0.2, 0.26, -0.1);
      if (P.rifle) shoulderRifle(P, 0.05);
      else {
        P.mesh.updateMatrixWorld(true);
        aimArms(P, [0.2, -0.9, 0.35], [0.05, -0.5, 1], [-0.2, -0.9, 0.35], [-0.05, -0.5, 1]);
      }
    } else if (kind === 'prone') {
      // flat on the ground, legs apart, propped on the elbows behind the rifle
      B.root.position.y -= 0.8;
      B.root.rotation.x = 1.45;
      set('thigh.L', 0, 0, 0.16);
      set('thigh.R', 0, 0, -0.16);
      set('foot.L', 0.9, 0, 0);
      set('foot.R', 0.9, 0, 0);
      set('chest', -0.16, 0, 0);
      set('neck', -0.35, 0, 0);
      set('head', -0.4, 0.1, -0.08);
      if (P.rifle) shoulderRifle(P, -0.04);
      else {
        P.mesh.updateMatrixWorld(true);
        aimArms(P, [0.35, -0.6, 0.7], [-0.4, -0.1, 0.9], [-0.35, -0.6, 0.7], [0.4, -0.1, 0.9]);
      }
    } else if (kind === 'fallen') {
      // a body where it fell: face down, one arm flung forward, the other trailing, the head to one side
      B.root.position.y -= 0.84;
      B.root.rotation.x = 1.52;
      B.root.rotation.z = 0.12;
      set('thigh.L', 0, 0, 0.38);
      set('shin.L', 0.22, 0, 0);
      set('thigh.R', 0, 0, -0.08);
      set('foot.L', 0.35, 0, 0);
      set('foot.R', 0.5, 0, 0);
      set('chest', 0.05, 0.1, 0);
      set('head', 0.1, 1.05, 0);
      P.mesh.updateMatrixWorld(true);
      aimArms(P, [0.62, -0.35, 0.7], [0.35, -0.45, 0.82], [-0.28, -0.4, -0.87], [-0.12, -0.35, -0.93]);
    } else if (kind === 'sit_lap') {
      // seated without a table: hands resting on the thighs
      B.root.position.y -= 0.43;
      set('thigh.L', -1.5, 0, 0.08);
      set('thigh.R', -1.5, 0, -0.08);
      set('shin.L', 1.5, 0, 0);
      set('shin.R', 1.5, 0, 0);
      set('spine', 0.06, 0, 0);
      set('head', 0.05 + 0.03 * Math.sin(t * 0.5 + P.phase * 7), 0.12 * Math.sin(t * 0.3 + P.phase * 9), 0);
      P.mesh.updateMatrixWorld(true);
      aimArms(P, [0.12, -1, 0.12], [-0.18, -0.55, 1], [-0.12, -1, 0.12], [0.18, -0.55, 1]);
    } else if (kind === 'sit' || kind === 'sit_talk' || kind === 'sit_write' || kind === 'sit_read') {
      B.root.position.y -= 0.43;
      set('thigh.L', -1.5, 0, 0.05);
      set('thigh.R', -1.5, 0, -0.05);
      set('shin.L', 1.5, 0, 0);
      set('shin.R', 1.5, 0, 0);
      set('spine', 0.12, 0, 0);
      const talk = kind === 'sit_talk' ? Math.sin(t * 2.2 + P.phase * 9) : 0;
      set('head', 0.08 + 0.05 * talk, 0.15 * Math.sin(t * 0.4 + P.phase * 7), 0);
      // forearms resting on the table, hands drawn together in front (twist of the upper arm
      // turns the bent forearm toward the midline)
      const tk = kind === 'sit_talk';
      set('spine', 0.14, 0, 0);
      P.mesh.updateMatrixWorld(true);
      // forearms resting on the table, hands drawn together; the speaker lifts one hand
      const g = tk ? Math.sin(t * 2.3 + P.phase * 9) : 0;
      if (kind === 'sit_read')
        // holding a sheet up to read it
        aimArms(P, [0.12, -1, 0.5], [-0.3, 0.75, 0.75], [-0.12, -1, 0.5], [0.3, 0.75, 0.75]);
      else
        aimArms(
          P,
          [0.1, -1, 0.42],
          tk ? [-0.2, 0.35 + 0.2 * g, 1] : [-0.42, -0.1, 1],
          [-0.1, -1, 0.42],
          kind === 'sit_write' ? [0.12, -0.3, 1] : [0.42, -0.1, 1]
        );
    } else if (kind === 'gesture' || kind === 'toast' || kind === 'handshake' || kind === 'behind') {
      set('spine', 0.02, 0, 0);
      set('head', 0.03 * Math.sin(t * 0.8 + P.phase * 5), 0.12 * Math.sin(t * 0.35 + P.phase * 9), 0);
      P.mesh.updateMatrixWorld(true);
      // arms aimed in the figure's own space (x = its left, y up, z forward)
      const hangL = [[0.18, -1, 0.02], [0.1, -1, 0.18]];
      if (kind === 'gesture') {
        const g = Math.sin(t * 2.4 + P.phase * 9), g2 = Math.sin(t * 1.1 + P.phase * 3);
        aimArms(P, hangL[0], hangL[1], [-0.25, -0.85, 0.35], [0.2 + 0.2 * g2, 0.05 + 0.25 * g, 1]);
      } else if (kind === 'toast') {
        aimArms(P, hangL[0], hangL[1], [-0.25, -0.35, 0.85], [0.05, 0.85, 0.5]);
      } else if (kind === 'handshake') {
        aimArms(P, hangL[0], hangL[1], [-0.1, -0.9, 0.42], [0.08, -0.3 + 0.04 * Math.sin(t * 5), 1]);
      } else {
        // hands clasped behind the back
        aimArms(P, [0.22, -1, -0.3], [-0.85, -0.3, -0.45], [-0.22, -1, -0.3], [0.85, -0.3, -0.45]);
      }
    } else if (kind === 'wave' || kind === 'cheer') {
      const w = Math.sin(t * 7 + P.phase * 10);
      set('upperarm.R', -2.6 + 0.2 * w, 0, 0.3);
      set('forearm.R', -0.3, 0, 0);
      if (kind === 'cheer') {
        set('upperarm.L', -2.6 - 0.2 * w, 0, -0.3);
        set('forearm.L', -0.3, 0, 0);
      }
      set('head', -0.2, 0, 0);
    } else if (kind === 'carry') {
      // carrying a load in both arms, walking slowly
      set('thigh.L', -0.3 * s, 0, 0);
      set('thigh.R', 0.3 * s, 0, 0);
      set('shin.L', 0.1 + 0.5 * Math.max(0, c), 0, 0);
      set('shin.R', 0.1 + 0.5 * Math.max(0, -c), 0, 0);
      set('spine', 0.12, 0, 0);
      set('upperarm.L', -0.7, 0, 0.3);
      set('upperarm.R', -0.7, 0, -0.3);
      set('forearm.L', -1.1, 0, 0);
      set('forearm.R', -1.1, 0, 0);
    } else if (kind === 'mournwalk' || kind === 'torch' || kind === 'suitcase') {
      // slow procession walk with bowed head / torch-bearing march / walking with a case in one hand
      const amp = kind === 'mournwalk' ? 0.26 : kind === 'torch' ? 0.42 : 0.34;
      set('thigh.L', -amp * s, 0, 0);
      set('thigh.R', amp * s, 0, 0);
      set('shin.L', 0.12 + 0.6 * Math.max(0, c), 0, 0);
      set('shin.R', 0.12 + 0.6 * Math.max(0, -c), 0, 0);
      set('foot.L', -0.15 * Math.max(0, c), 0, 0);
      set('foot.R', -0.15 * Math.max(0, -c), 0, 0);
      B.root.position.y += 0.018 * Math.abs(c);
      if (kind === 'mournwalk') {
        set('spine', 0.14, 0, 0);
        set('head', 0.38, 0, 0);
        set('upperarm.L', 0.12 * s, 0, 0.08);
        set('upperarm.R', -0.12 * s, 0, -0.08);
        set('forearm.L', -0.2, 0, 0);
        set('forearm.R', -0.2, 0, 0);
      } else if (kind === 'torch') {
        set('spine', 0.04, 0, 0);
        set('upperarm.R', -1.85, 0, -0.25);
        set('forearm.R', -0.55, 0, 0);
        set('upperarm.L', 0.35 * s, 0, 0);
        set('forearm.L', -0.25, 0, 0);
      } else {
        set('spine', 0.06, 0, 0.06);
        set('upperarm.R', 0.03, 0, -0.12);
        set('forearm.R', -0.05, 0, 0);
        set('upperarm.L', 0.35 * s, 0, 0.05);
        set('forearm.L', -0.3, 0, 0);
      }
    } else if (kind === 'point' || kind === 'reach' || kind === 'lookup' || kind === 'umbrella' || kind === 'pass') {
      set('spine', 0.02 * Math.sin(t * 1.3 + P.phase * 9), 0, 0);
      if (kind === 'point') {
        // arm level, pointing ahead
        set('head', -0.05, 0.1, 0);
        P.mesh.updateMatrixWorld(true);
        aimArms(P, [0.18, -1, 0.02], [0.1, -1, 0.2], [-0.08, -0.05, 1], [-0.05, 0.0, 1]);
      } else if (kind === 'reach') {
        // leaning over a table, arm reaching forward and down
        set('spine', 0.32, 0, 0);
        set('head', 0.2, 0, 0);
        P.mesh.updateMatrixWorld(true);
        aimArms(P, [0.2, -0.8, 0.45], [-0.3, -0.6, 0.8], [-0.1, -0.55, 0.85], [0.0, -0.5, 1]);
      } else if (kind === 'lookup') {
        set('head', -0.45, 0.15 * Math.sin(t * 0.3 + P.phase * 7), 0);
        set('upperarm.L', 0.15, 0, 0.05);
        set('upperarm.R', 0.15, 0, -0.05);
        set('forearm.L', -0.3, 0, 0);
        set('forearm.R', -0.3, 0, 0);
      } else if (kind === 'umbrella') {
        set('head', 0.05, 0.1 * Math.sin(t * 0.3 + P.phase * 7), 0);
        set('upperarm.R', -1.05, 0, -0.35);
        set('forearm.R', -1.35, 0, 0);
      } else {
        // passing bricks along a line: turn to take, turn to give
        const k = Math.sin(t * 2.6 + P.phase * 9);
        set('spine', 0.3 + 0.1 * Math.abs(k), 0.55 * k, 0);
        set('head', 0.15, 0.2 * k, 0);
        set('upperarm.L', -0.9, 0, 0.3);
        set('upperarm.R', -0.9, 0, -0.3);
        set('forearm.L', -0.7, 0, 0);
        set('forearm.R', -0.7, 0, 0);
        set('thigh.L', -0.08, 0, 0.08);
        set('thigh.R', -0.08, 0, -0.08);
        set('shin.L', 0.12, 0, 0);
        set('shin.R', 0.12, 0, 0);
        B.root.position.y -= 0.015;
      }
    } else if (kind === 'mourn') {
      set('spine', 0.25, 0, 0);
      set('head', 0.5, 0, 0);
      set('upperarm.L', -0.3, 0, 0.35);
      set('upperarm.R', -0.3, 0, -0.35);
      set('forearm.L', -1.3, 0, 0);
      set('forearm.R', -1.3, 0, 0);
    } else {
      // stand, with breathing
      set('spine', 0.02 * Math.sin(t * 1.3 + P.phase * 9), 0, 0);
      set('head', 0.03 * Math.sin(t * 0.7 + P.phase * 5), 0.1 * Math.sin(t * 0.3 + P.phase * 7), 0);
      if (P.rifle) holdRifle(P, 'order');
      else if (kind === 'stand') {
        P.mesh.updateMatrixWorld(true);
        aimArms(P, [0.18, -1, 0.02], [0.1, -1, 0.2], [-0.18, -1, 0.02], [-0.1, -1, 0.2]);
      }
    }
    P.mesh.updateMatrixWorld(true);
    if (P.rifle) placeRifle(P, kind);
  }
  function placeRifle(P, kind) {
    const hL = _v1(), hR = _v1();
    P.B['hand.L'].getWorldPosition(hL);
    P.B['hand.R'].getWorldPosition(hR);
    const r = P.rifle;
    // work in holder space
    P.holder.worldToLocal(hL);
    P.holder.worldToLocal(hR);
    if (kind === 'fallen') {
      // dropped on the ground beside the body
      r.position.set(hR.x - 0.15, 0.04, hR.z + 0.2);
      r.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-0.45, 0, 0.9).normalize()));
    } else if (kind === 'aim' || kind === 'kneel' || kind === 'prone' || /walk|march|run|advance/.test(kind)) {
      // gripped at the right hand, the barrel laid through the left
      const dir = hL.clone().sub(hR).normalize();
      r.position.copy(hR).addScaledVector(dir, 0.1);
      r.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir));
    } else {
      // order arms: upright beside the right foot, held at the upper band
      r.position.set(hR.x + 0.03, hR.y - 0.36, hR.z + 0.02);
      r.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.02, 1, 0.05).normalize()));
    }
  }

  /* A group of people moving across the terrain.
     list: [{x, z, heading (radians, 0 = +z), speed (m/s), phase}] */
  W3.people = function (world, army, pose, list, o = {}) {
    if (!boot()) return null;
    const P = list.map((s, i) => {
      const p = person(world, army, { pose, phase: s.phase != null ? s.phase : W3.hash(i * 3.7), pal: o.pal, rifle: o.rifle !== false && !/civ|worker|sailor/.test(army), pack: o.pack !== false && !/civ|worker|sailor/.test(army), helmet: o.helmet });
      p.spec = s;
      p.pose = s.pose || pose;
      p.holder.scale.setScalar(s.scale || 1);
      return p;
    });
    world.on((t) => {
      for (const p of P) {
        const s = p.spec;
        const hd = s.heading || 0;
        const moving = /walk|march|run|advance|carry|torch|suitcase/.test(p.pose);
        const d = moving ? (s.speed == null ? 1.3 : s.speed) * t : 0;
        const x = s.x + Math.sin(hd) * d, z = s.z + Math.cos(hd) * d;
        const y = world.height ? world.height(x, z) : 0;
        p.holder.position.set(x, y + (s.y || 0), z);
        p.holder.rotation.y = hd;
        animate(p, t);
        if (s.grip) {
          // hands on something in the world (a flagpole): targets in world space, elbows out and down
          const G = s.grip(t, p);
          if (G) {
            p.holder.updateMatrixWorld(true);
            p.mesh.updateMatrixWorld(true);
            for (const side of ['L', 'R']) {
              if (!G[side]) continue;
              const v = p.holder.worldToLocal(new THREE.Vector3(...G[side]));
              reachArm(p, side, [v.x, v.y, v.z], side === 'L' ? [0.7, -0.7, -0.2] : [-0.7, -0.7, -0.2]);
              p.mesh.updateMatrixWorld(true);
            }
          }
        }
      }
    });
    return P;
  };
  W3.peopleReady = () => !!(NF.B3 && NF.B3.body);
  /* Crowds: bodies baked into a pose once (CPU skinning) and drawn with instancing.
     variants: [{army|pal, pose, t}] ; positions: [{x, y, z, heading, v (variant index), s (scale)}] */
  const BAKED = new Map();
  function baked(world, army, pal, pose, t, hat, hatCol, rifle) {
    const key = army + '|' + JSON.stringify(pal || '') + '|' + pose + '|' + t + '|' + (hat || '') + (hatCol || '') + (rifle ? '|r' : '');
    if (BAKED.has(key)) return BAKED.get(key);
    const tmp = { scene: new THREE.Scene(), on() {} };
    const p = person(tmp, army, { pose, phase: 0, pal, rifle: !!rifle, pack: false, helmet: false });
    p.pose = pose;
    animate(p, t);
    p.holder.updateMatrixWorld(true);
    p.mesh.skeleton.update();
    const src = p.mesh.geometry;
    const n = src.attributes.position.count;
    const out = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(src.attributes.position, i);
      p.mesh.applyBoneTransform(i, v);
      v.applyMatrix4(p.mesh.matrix);
      out[i * 3] = v.x;
      out[i * 3 + 1] = v.y;
      out[i * 3 + 2] = v.z;
    }
    const g = new THREE.BufferGeometry();
    if (hat && gearGeo(hat)) {
      // merge the hat, placed on the posed head, into the baked body
      const hg = gearGeo(hat).index ? gearGeo(hat).clone() : gearGeo(hat).clone();
      hg.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, 0.005, 0.01), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1.12)));
      p.B.head.updateMatrixWorld(true);
      hg.applyMatrix4(p.B.head.matrixWorld);
      const hp = hg.attributes.position;
      const m = hp.count;
      const P2 = new Float32Array((n + m) * 3), C2 = new Float32Array((n + m) * 3);
      P2.set(out);
      C2.set(src.attributes.color.array);
      const hc = new THREE.Color(hatCol || '#1c1a18');
      for (let i = 0; i < m; i++) {
        P2[(n + i) * 3] = hp.getX(i);
        P2[(n + i) * 3 + 1] = hp.getY(i);
        P2[(n + i) * 3 + 2] = hp.getZ(i);
        const v2 = 0.9 + 0.2 * W3.hash(i * 3.1);
        C2[(n + i) * 3] = hc.r * v2;
        C2[(n + i) * 3 + 1] = hc.g * v2;
        C2[(n + i) * 3 + 2] = hc.b * v2;
      }
      const bi = src.index.array;
      let hi;
      if (hg.index) hi = hg.index.array;
      else {
        hi = new Uint32Array(m);
        for (let i = 0; i < m; i++) hi[i] = i;
      }
      const I2 = new Uint32Array(bi.length + hi.length);
      I2.set(bi);
      for (let i = 0; i < hi.length; i++) I2[bi.length + i] = hi[i] + n;
      g.setAttribute('position', new THREE.BufferAttribute(P2, 3));
      g.setAttribute('color', new THREE.BufferAttribute(C2, 3));
      g.setIndex(new THREE.BufferAttribute(I2, 1));
    } else {
      g.setAttribute('position', new THREE.BufferAttribute(out, 3));
      g.setAttribute('color', src.attributes.color);
      g.setIndex(src.index);
    }
    if (rifle && p.rifle) {
      p.rifle.updateMatrixWorld(true);
      const rg = p.rifle.geometry.clone();
      rg.applyMatrix4(p.rifle.matrixWorld);
      const P0 = g.attributes.position.array, C0 = g.attributes.color.array, I0 = g.index.array;
      const n0 = P0.length / 3, m = rg.attributes.position.count;
      const P2 = new Float32Array((n0 + m) * 3), C2 = new Float32Array((n0 + m) * 3);
      P2.set(P0);
      C2.set(C0);
      P2.set(rg.attributes.position.array, n0 * 3);
      C2.set(rg.attributes.color.array, n0 * 3);
      const I2 = new Uint32Array(I0.length + m);
      I2.set(I0);
      for (let i = 0; i < m; i++) I2[I0.length + i] = n0 + i;
      g.setAttribute('position', new THREE.BufferAttribute(P2, 3));
      g.setAttribute('color', new THREE.BufferAttribute(C2, 3));
      g.setIndex(new THREE.BufferAttribute(I2, 1));
    }
    const cl = src.attributes.cloth;
    if (cl) {
      const CLb = new Float32Array(g.attributes.position.count);
      CLb.set(cl.array.subarray(0, Math.min(cl.count, CLb.length)));
      g.setAttribute('cloth', new THREE.BufferAttribute(CLb, 1));
    }
    g.computeVertexNormals();
    BAKED.set(key, g);
    return g;
  }
  W3.crowd = function (world, variants, positions, o = {}) {
    if (!boot()) return null;
    const mat = world.crowdMat || (world.crowdMat = clothify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
    const groups = variants.map(() => []);
    positions.forEach((q) => groups[(q.v || 0) % variants.length].push(q));
    const m4 = new THREE.Matrix4(), qu = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const meshes = [];
    variants.forEach((vr, k) => {
      const list = groups[k];
      if (!list.length) return;
      const geo = baked(world, vr.army || 'civ', vr.pal || null, vr.pose || 'stand', vr.t || 0.3, vr.hat, vr.hatCol, vr.rifle);
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((q, i) => {
        qu.setFromAxisAngle(up, q.heading || 0);
        const s = q.s || 1;
        sc.set(s, s, s);
        ps.set(q.x, q.y || 0, q.z);
        m4.compose(ps, qu, sc);
        inst.setMatrixAt(i, m4);
      });
      inst.castShadow = !!o.shadows;
      inst.receiveShadow = true;
      world.scene.add(inst);
      meshes.push(inst);
    });
    return meshes;
  };
  /* Animated crowds: every variant is baked into F frames of a periodic pose (walk, march, run,
     carry, cheer...) and each person shows the frame for its own phase, so hundreds of people can
     walk for the cost of a few instanced draws. list: [{x, y, z, heading, speed, phase, rate, v, s,
     fn(t, out)}] — fn may move a person (out.x/y/z/heading), stop them (out.moving = 0) or hide them. */
  W3.walkers = function (world, variants, list, o = {}) {
    if (!boot()) return null;
    const F = o.frames || 8;
    const mat = world.crowdMat || (world.crowdMat = clothify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
    const groups = variants.map(() => []);
    list.forEach((q) => groups[(q.v || 0) % variants.length].push(q));
    const sets = [];
    variants.forEach((vr, k) => {
      const L = groups[k];
      if (!L.length) return;
      const pose = vr.pose || 'walk';
      const period = vr.period || (pose === 'run' ? 0.62 : 1.05);
      const frames = [];
      const nF = vr.still ? 1 : F;
      for (let f = 0; f < nF; f++) {
        const geo = baked(world, vr.army || 'civ', vr.pal || null, pose, vr.still ? vr.t || 0.3 : (f / nF) * period, vr.hat, vr.hatCol, vr.rifle);
        const inst = new THREE.InstancedMesh(geo, mat, L.length);
        inst.count = 0;
        inst.castShadow = !!o.shadows;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        world.scene.add(inst);
        frames.push(inst);
      }
      sets.push({ frames, L, period });
    });
    const m4 = new THREE.Matrix4(), qu = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const out = { x: 0, y: 0, z: 0, heading: 0, moving: 1, hide: false };
    world.on((t) => {
      for (const G of sets) {
        for (const f of G.frames) f.count = 0;
        for (const q of G.L) {
          out.x = q.x;
          out.y = q.y || 0;
          out.z = q.z;
          out.heading = q.heading || 0;
          out.moving = q.speed === 0 && !q.fn ? 0 : 1;
          out.hide = false;
          if (q.fn) q.fn(t, out);
          else if (q.speed) {
            const d = q.speed * t;
            out.x += Math.sin(out.heading) * d;
            out.z += Math.cos(out.heading) * d;
          }
          if (out.hide) continue;
          let fi = 0;
          if (G.frames.length > 1) {
            const ph = out.moving ? (t / G.period) * (q.rate || 1) + (q.phase || 0) : q.phase || 0;
            fi = Math.floor((((ph % 1) + 1) % 1) * G.frames.length) % G.frames.length;
          }
          const inst = G.frames[fi];
          qu.setFromAxisAngle(up, out.heading);
          const s = q.s || 1;
          sc.set(s, s, s);
          ps.set(out.x, out.y, out.z);
          m4.compose(ps, qu, sc);
          inst.setMatrixAt(inst.count++, m4);
        }
        for (const f of G.frames) f.instanceMatrix.needsUpdate = true;
      }
    });
    return sets;
  };
  W3.randomPalette = function (seed, kind) {
    const R = (k) => W3.hash(seed * 13.1 + k);
    const suits = ['#1c1c20', '#2a2622', '#26282e', '#34302a', '#1e2228', '#3a3632'];
    const dresses = ['#3a2a2e', '#2a3040', '#4a3a30', '#302a36', '#44403a'];
    const hair = ['#15110d', '#231a13', '#3a2a1e', '#6e6a64', '#8a7048'];
    const skin = ['#c49a80', '#b88a6c', '#d2ac96', '#a8795a'];
    const w = kind === 'women' || (kind !== 'men' && R(1) < 0.4);
    const top = w ? dresses[Math.floor(R(2) * dresses.length)] : suits[Math.floor(R(3) * suits.length)];
    return { tunic: top, trousers: w ? top : suits[Math.floor(R(4) * suits.length)], boots: '#101010', skin: skin[Math.floor(R(5) * skin.length)], hair: hair[Math.floor(R(6) * hair.length)], dress: w };
  };
  const OUTFIT = { suit: '#222226', morning: '#1c1c20', overcoat: '#26272a', tunic: '#4a4a3c', tunic_high: '#5c5d50', naval: '#15182a', naval_white: '#cfccc2', greatcoat: '#3c3c34', cape: '#1e2026', dress: '#2a2228', ike: '#4a4632', raf: '#4a5468', sweater: '#3a3632', flightjacket: '#4a3222', overalls: '#3a3a40', sailor: '#1a1f36' };
  /* palette for a named character, from its 2D spec and 3D look */
  W3.paletteFor = function (id) {
    const s = (NF.charSpec && NF.charSpec(id)) || {};
    const look = NF.B3 && NF.B3.lookFor ? NF.B3.lookFor(id) : {};
    const top = OUTFIT[s.outfit] || '#232327';
    const bald = look.hair && (look.hair.style === 'bald' || look.hair.style === 'wisps');
    return {
      tunic: top,
      trousers: s.outfit === 'naval_white' ? '#cfccc2' : s.outfit === 'suit' || s.outfit === 'morning' ? '#1c1c20' : top,
      boots: '#0e0e0e',
      skin: look.skin || '#c49a80',
      hair: bald ? look.skin || '#c49a80' : (look.hair && look.hair.color) || '#1c1712',
      hairFace: (look.brows && look.brows.color) || (look.hair && look.hair.color) || '#1c1712',
      stache: look.stache || 'none',
      stacheColor: look.stacheColor || null,
      beard: look.beard || null,
      stubble: look.stubble == null ? 0.3 : look.stubble,
      dress: s.outfit === 'dress',
      // clothing details for the vertex painter
      suit: ['suit', 'morning', 'overcoat', 'cape'].includes(s.outfit || 'suit'),
      tieCol: look.tie === 'bow' ? '#111' : null,
      collarShirt: s.outfit === 'tunic' || s.outfit === 'ike' || s.outfit === 'naval' || s.outfit === 'raf',
      shirt: s.outfit === 'tunic' || s.outfit === 'ike' ? '#8a8068' : null,
      belt: s.outfit === 'tunic' || s.outfit === 'tunic_high' || s.outfit === 'ike' || s.outfit === 'greatcoat' ? '#221810' : null,
      buttons: s.outfit === 'naval' ? '#c9a44a' : s.outfit === 'tunic_high' ? '#8a7a50' : null,
    };
  };
  /* named characters (for rooms): list of {id, x, z, heading, pose, phase} */
  W3.cast = function (world, list) {
    if (!boot()) return null;
    const P = list.map((s, i) => {
      const p = person(world, 'civ', { pose: s.pose, phase: s.phase != null ? s.phase : W3.hash(i * 5.1), pal: W3.paletteFor(s.id), rifle: false, pack: false, helmet: false, hi: s.hi !== false });
      p.spec = s;
      p.pose = s.pose || 'stand';
      p.holder.scale.setScalar(s.scale || 1);
      p.holder.position.set(s.x, s.y || 0, s.z);
      p.holder.rotation.y = s.heading || 0;
      return p;
    });
    world.on((t) => {
      for (const p of P) {
        p.pose = typeof p.spec.poseAt === 'function' ? p.spec.poseAt(t) : p.spec.pose || 'stand';
        animate(p, t);
      }
    });
    return P;
  };
})();
