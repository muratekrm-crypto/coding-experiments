/* WW2 Chronicle — procedural aircraft for the 3D world: fighters, dive bombers, medium and
   heavy bombers, transports; flown along paths with spinning propeller discs, exhaust glow,
   searchlight cones and flak bursts. */
(function () {
  'use strict';
  const NF = window.NF;
  const W3 = NF.W3;
  const TAU = Math.PI * 2;
  let THREE = null;
  const T = () => (THREE = THREE || W3.T());

  // aircraft classes by type id used in the film briefs
  const CLASS = {
    bf109: 'fighter', spitfire: 'fighter', hurricane: 'fighter', p51: 'fighter', p47: 'fighter', zero: 'fighter', wildcat: 'fighter', hellcat: 'fighter', yak: 'fighter', fw190: 'fighter', mig: 'fighter', il2: 'fighter',
    stuka: 'dive', dauntless: 'dive', val: 'dive', swordfish: 'biplane', kate: 'torpedo', avenger: 'torpedo',
    he111: 'medium', ju88: 'medium', b25: 'medium', wellington: 'medium', do17: 'medium', betty: 'medium', sm79: 'medium',
    lancaster: 'heavy', b17: 'heavy', b24: 'heavy', b29: 'heavy', halifax: 'heavy', stirling: 'heavy',
    c47: 'transport', ju52: 'transport', dc3: 'transport',
  };
  W3.planeClass = (id) => CLASS[id] || 'fighter';

  /* ---------------------------------------------------------------- aircraft models
     Real dimensions in metres, +x forward (nose), +y up, wings along z. Fuselages are lofted
     from stations (centre height and elliptical radii), wings built from airfoil sections with
     taper, sweep, dihedral, elliptical or gull planforms; nacelles, spinners and propeller discs,
     glazed canopies and noses, turrets, fixed spatted gear, and a camouflage shader (two top
     colours in a soft disruptive pattern over an underside colour, panel lines, exhaust stains)
     with national markings. Geometry and materials are cached per type. */
  function merge(list) {
    return W3.mergeGeos(list);
  }
  function tintGeo(g, c) {
    const col = new THREE.Color(c);
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = col.r;
      a[i * 3 + 1] = col.g;
      a[i * 3 + 2] = col.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }
  /* fuselage loft: stations [[x, cy, ry, rz]] nose → tail */
  function loft(st, seg = 14) {
    const pos = [], idx = [];
    const n = st.length;
    for (let i = 0; i < n; i++) {
      const [x, cy, ry, rz] = st[i];
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * TAU;
        pos.push(x, cy + Math.cos(a) * ry, Math.sin(a) * rz);
      }
    }
    const R = seg + 1;
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < seg; j++) {
        const a = i * R + j, b = (i + 1) * R + j;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    // caps
    for (const [i, flip] of [[0, false], [n - 1, true]]) {
      const c = pos.length / 3;
      pos.push(st[i][0], st[i][1], 0);
      for (let j = 0; j < seg; j++) {
        const a = i * R + j;
        if (flip) idx.push(c, a + 1, a);
        else idx.push(c, a, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const AF = [0, 0.02, 0.06, 0.12, 0.22, 0.35, 0.5, 0.65, 0.8, 0.92, 1];
  const thickAt = (x) => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
  /* one wing (side = +1 → +z, -1 → -z). o: x (root LE), y, z0 (root offset), span (from z0 to tip),
     root, tip, sweep (LE aft shift at the tip), dih (rad), gull [breakFrac, innerDih], ellip, t0, t1 */
  function wingGeo(o, side) {
    const N = o.n || 10;
    const pos = [], idx = [];
    const M = AF.length;
    let yAcc = 0, zPrev = 0;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      let c;
      if (o.ellip) c = o.tip * 0.25 + (o.root - o.tip * 0.25) * Math.sqrt(Math.max(0.02, 1 - Math.pow(s, 2.2)));
      else c = o.root + (o.tip - o.root) * s;
      if (s > 0.9 && o.round !== false) c *= 1 - Math.pow((s - 0.9) / 0.1, 2) * 0.55;
      const z = (o.z0 || 0) + s * o.span;
      const dz = z - zPrev;
      zPrev = z;
      const dih = o.gull && s < o.gull[0] ? o.gull[1] : o.dih || 0;
      if (i > 0) yAcc += Math.tan(dih) * dz;
      const xle = o.x - (o.sweep || 0) * s - (o.ellip ? (o.root - c) * 0.3 : 0);
      const th = (o.t0 || 0.15) + ((o.t1 || 0.1) - (o.t0 || 0.15)) * s;
      for (let k = 0; k < M; k++) {
        const u = AF[k];
        pos.push(xle - u * c, (o.y || 0) + yAcc + thickAt(u) * th * c * 0.5 * 1.15 + Math.sin(u * Math.PI) * c * 0.02, side * z);
      }
      for (let k = M - 2; k >= 1; k--) {
        const u = AF[k];
        pos.push(xle - u * c, (o.y || 0) + yAcc - thickAt(u) * th * c * 0.5 * 0.8, side * z);
      }
    }
    const P = M + (M - 2);
    for (let i = 0; i < N; i++)
      for (let k = 0; k < P; k++) {
        const a = i * P + k, b = i * P + ((k + 1) % P), c2 = (i + 1) * P + k, d = (i + 1) * P + ((k + 1) % P);
        if (side > 0) idx.push(a, c2, b, b, c2, d);
        else idx.push(a, b, c2, b, d, c2);
      }
    // tip cap
    const base = N * P, cc = pos.length / 3;
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < P; k++) {
      cx += pos[(base + k) * 3];
      cy += pos[(base + k) * 3 + 1];
      cz += pos[(base + k) * 3 + 2];
    }
    pos.push(cx / P, cy / P, cz / P);
    for (let k = 0; k < P; k++) {
      const a = base + k, b = base + ((k + 1) % P);
      if (side > 0) idx.push(cc, a, b);
      else idx.push(cc, b, a);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.userData.tipY = (o.y || 0) + yAcc;
    return g;
  }
  const wings = (o) => [wingGeo(o, 1), wingGeo(o, -1)];
  /* a vertical fin: surface in the x-y plane at z. o: x (root LE), y (root), h, root, tip, sweep, z, t */
  function finGeo(o) {
    const g = wingGeo({ x: o.x, y: 0, z0: 0, span: o.h, root: o.root, tip: o.tip, sweep: o.sweep, t0: o.t || 0.1, t1: (o.t || 0.1) * 0.8, n: 6, ellip: o.ellip, round: o.round }, 1);
    // wing geometry spans +z; turn it to span +y
    g.rotateX(-Math.PI / 2);
    g.translate(0, o.y, o.z || 0);
    return g;
  }
  function nacelle(x, y, z, len, r, o = {}) {
    const st = [[x, y, r * 0.35, r * 0.35], [x - len * 0.04, y, r * 0.85, r * 0.85], [x - len * 0.12, y, r, r], [x - len * 0.55, y - r * 0.05, r * 0.95, r * 0.9], [x - len, y + r * 0.2, r * 0.25, r * 0.3]];
    return loft(st, 12).translate(0, 0, z);
  }
  function spinnerGeo(x, y, z, r) {
    const g = new THREE.ConeGeometry(r, r * 2.2, 10);
    g.rotateZ(-Math.PI / 2);
    g.translate(x + r * 1.1, y, z);
    return g;
  }
  function bubble(x, y, len, w, h, seg = 12) {
    // glazed canopy: half ellipsoid stretched along x
    const g = new THREE.SphereGeometry(1, seg, 8, 0, TAU, 0, Math.PI / 2);
    g.scale(len / 2, h, w / 2);
    g.translate(x, y, 0);
    return g;
  }
  function glazedNose(x, cy, r, len) {
    const g = new THREE.SphereGeometry(1, 14, 10, 0, TAU, 0, Math.PI / 2);
    g.rotateZ(-Math.PI / 2);
    g.scale(len, r, r);
    g.translate(x, cy, 0);
    return g;
  }
  function gearSpat(x, y, z, h) {
    const leg = new THREE.CylinderGeometry(0.12, 0.2, h, 6);
    leg.translate(x, y - h / 2, z);
    const sp = new THREE.SphereGeometry(1, 10, 6);
    sp.scale(0.6, 0.45, 0.22);
    sp.translate(x - 0.05, y - h, z);
    return [leg, sp];
  }
  function wheelGeo(x, y, z, r) {
    const w = new THREE.CylinderGeometry(r, r, r * 0.4, 12);
    w.rotateX(Math.PI / 2);
    w.translate(x, y, z);
    return w;
  }
  const RLM = { top1: '#3c4636', top2: '#4e5440', under: '#8a9ca8' };
  const SCHEME = {
    raf: { top1: '#4a3e2e', top2: '#3a4230', under: '#a8ad98', camo: 1 },
    rafnight: { top1: '#4a3e2e', top2: '#3a4230', under: '#101010', sides: '#101010', camo: 1 },
    rafcoastal: { top1: '#6a6e70', top2: '#5a6064', under: '#c8ccd0', camo: 0.6 },
    lw: { top1: RLM.top1, top2: RLM.top2, under: RLM.under, camo: 1, mottle: 1 },
    lwnight: { top1: '#2e3430', top2: '#3a3e38', under: '#2a2c2e', camo: 1 },
    lwtrop: { top1: '#8a7a58', top2: '#6a6448', under: '#8a9ca8', camo: 0.6 },
    usn: { top1: '#4a5a6c', top2: '#4e5e70', under: '#b8bcc0', camo: 0.2 },
    usnblue: { top1: '#28324a', top2: '#2c3650', under: '#28324a', camo: 0.1 },
    usaaf: { top1: '#4a4a34', top2: '#4e4e38', under: '#7c7e80', camo: 0.25 },
    metal: { top1: '#a8acb0', top2: '#9ca0a4', under: '#b4b8bc', camo: 0.15, metal: 1 },
    ijn: { top1: '#3a4634', top2: '#3e4a38', under: '#a8a89a', camo: 0.25 },
    ijngrey: { top1: '#a8a690', top2: '#a4a28c', under: '#a8a690', camo: 0.1 },
    ija: { top1: '#5a5a3c', top2: '#3e4632', under: '#9a9a8a', camo: 1 },
    ita: { top1: '#a08a5a', top2: '#5a5a3a', under: '#8a9098', camo: 1, mottle: 1 },
    v2: { top1: '#d8d8d0', top2: '#141414', under: '#d8d8d0', camo: 0, checker: 1 },
  };
  const SPEC = {
    spitfire: { L: 9.1, fus: 'inline', r: 0.52, span: 11.2, root: 2.55, tip: 0.5, ellip: 1, wx: 0.3, wy: -0.28, dih: 0.1, tail: [3.2, 1.2, 0.5], fin: [1.45, 1.35, 0.55], canopy: [0.47, 1.5], scheme: 'raf', mk: 'raf', cls: 'fighter' },
    hurricane: { L: 9.8, fus: 'inline', r: 0.62, span: 12.2, root: 2.6, tip: 1.25, wx: 0.3, wy: -0.35, dih: 0.07, tail: [3.3, 1.4, 0.8], fin: [1.6, 1.5, 0.8], canopy: [0.47, 1.6], hump: 0.25, scheme: 'raf', mk: 'raf', cls: 'fighter' },
    bf109: { L: 8.9, fus: 'inline', r: 0.5, span: 9.9, root: 2.15, tip: 1.0, wx: 0.3, wy: -0.3, dih: 0.1, tail: [3.0, 1.1, 0.6], fin: [1.35, 1.2, 0.7], canopy: [0.46, 1.5], scheme: 'lw', mk: 'lw', nose: '#c8b040', cls: 'fighter' },
    fw190: { L: 9.0, fus: 'radial', r: 0.62, span: 10.5, root: 2.3, tip: 1.0, wx: 0.28, wy: -0.33, dih: 0.1, tail: [3.1, 1.1, 0.7], fin: [1.35, 1.2, 0.6], canopy: [0.5, 1.5], scheme: 'lw', mk: 'lw', cls: 'fighter' },
    p51: { L: 9.8, fus: 'inline', r: 0.55, span: 11.3, root: 2.65, tip: 1.2, wx: 0.33, wy: -0.35, dih: 0.1, tail: [3.9, 1.3, 0.8], fin: [1.6, 1.5, 0.7], canopy: [0.43, 1.4, 'bubble'], scoop: 1, scheme: 'metal', mk: 'usaaf', cls: 'fighter' },
    p47: { L: 11.0, fus: 'radial', r: 0.85, span: 12.4, root: 2.9, tip: 1.3, ellip: 1, wx: 0.32, wy: -0.45, dih: 0.1, tail: [4.4, 1.5, 0.8], fin: [1.8, 1.6, 0.8], canopy: [0.47, 1.6, 'bubble'], scheme: 'usaaf', mk: 'usaaf', stripes: 1, cls: 'fighter' },
    zero: { L: 9.06, fus: 'radial', r: 0.6, span: 12.0, root: 2.55, tip: 1.2, ellip: 0.6, wx: 0.3, wy: -0.35, dih: 0.12, tail: [4.0, 1.3, 0.8], fin: [1.35, 1.4, 0.7], canopy: [0.48, 1.9], scheme: 'ijngrey', mk: 'ijn', cls: 'fighter' },
    wildcat: { L: 8.8, fus: 'radial', r: 0.7, span: 11.6, root: 2.5, tip: 1.4, wx: 0.3, wy: -0.1, dih: 0.07, tail: [4.0, 1.3, 0.9], fin: [1.5, 1.5, 0.8], canopy: [0.5, 1.5], scheme: 'usn', mk: 'usn', cls: 'fighter' },
    hellcat: { L: 10.2, fus: 'radial', r: 0.78, span: 13.1, root: 3.0, tip: 1.6, wx: 0.3, wy: -0.4, dih: 0.1, tail: [4.6, 1.6, 0.9], fin: [1.7, 1.6, 0.9], canopy: [0.5, 1.6], scheme: 'usnblue', mk: 'usn', cls: 'fighter' },
    yak: { L: 8.5, fus: 'inline', r: 0.5, span: 9.2, root: 2.2, tip: 1.0, wx: 0.3, wy: -0.3, dih: 0.1, tail: [3.0, 1.1, 0.6], fin: [1.3, 1.2, 0.6], canopy: [0.48, 1.4], scheme: 'lw', mk: 'su', cls: 'fighter' },
    stuka: { L: 11.1, fus: 'inline', r: 0.62, span: 13.8, root: 2.7, tip: 1.3, wx: 0.34, wy: -0.45, dih: 0.14, gull: [0.28, -0.22], tail: [4.3, 1.6, 0.9], fin: [1.9, 1.8, 1.1], canopy: [0.52, 3.0], spats: 1, brakes: 1, scheme: 'lw', mk: 'lw', cls: 'dive' },
    dauntless: { L: 10.1, fus: 'radial', r: 0.7, span: 12.7, root: 2.9, tip: 1.3, wx: 0.3, wy: -0.4, dih: 0.1, tail: [4.4, 1.6, 0.9], fin: [1.7, 1.7, 0.8], canopy: [0.5, 3.2], scheme: 'usn', mk: 'usn', cls: 'dive' },
    val: { L: 10.2, fus: 'radial', r: 0.66, span: 14.4, root: 2.9, tip: 1.2, ellip: 0.8, wx: 0.3, wy: -0.4, dih: 0.12, tail: [4.6, 1.6, 0.9], fin: [1.7, 1.7, 0.8], canopy: [0.5, 3.0], spats: 1, scheme: 'ijngrey', mk: 'ijn', cls: 'dive' },
    kate: { L: 10.3, fus: 'radial', r: 0.66, span: 15.5, root: 2.9, tip: 1.3, wx: 0.3, wy: -0.4, dih: 0.1, tail: [4.6, 1.6, 0.9], fin: [1.7, 1.7, 0.9], canopy: [0.46, 3.6], torpedo: 1, scheme: 'ijn', mk: 'ijn', cls: 'torpedo' },
    avenger: { L: 12.5, fus: 'radial', r: 0.85, span: 16.5, root: 3.3, tip: 1.4, wx: 0.3, wy: -0.1, dih: 0.1, tail: [5.4, 1.8, 1.1], fin: [2.2, 2.0, 1.0], canopy: [0.5, 3.4], turret: [0.38, 0.5], scheme: 'usnblue', mk: 'usn', cls: 'torpedo' },
    swordfish: { L: 10.9, fus: 'radial', r: 0.62, span: 13.9, root: 1.75, tip: 1.75, wx: 0.28, wy: -0.55, dih: 0.05, biplane: 1.9, tail: [4.8, 1.5, 1.2], fin: [1.9, 1.6, 1.0], open: 1, wheels: 1, torpedo: 1, scheme: 'rafcoastal', mk: 'raf', cls: 'biplane' },
    he111: { L: 16.4, fus: 'bomber', r: 0.95, span: 22.6, root: 5.4, tip: 2.3, ellip: 0.5, wx: 0.3, wy: -0.45, dih: 0.07, eng: [[0.15, 1.7, 0.95]], tail: [8.0, 2.5, 1.3], fin: [2.9, 2.5, 1.2], gnose: [1.05, 1.8], gondola: 1, scheme: 'lw', mk: 'lw', cls: 'medium' },
    ju88: { L: 14.4, fus: 'bomber', r: 0.85, span: 20.0, root: 4.2, tip: 1.9, wx: 0.32, wy: -0.35, dih: 0.1, eng: [[0.17, 2.0, 0.95]], tail: [6.5, 2.1, 1.1], fin: [2.6, 2.2, 1.0], gnose: [0.95, 1.3], cockpit: [0.7, 2.6], gondola: 1, scheme: 'lw', mk: 'lw', cls: 'medium' },
    do17: { L: 15.8, fus: 'bomber', r: 0.7, span: 18.0, root: 4.0, tip: 1.8, wx: 0.3, wy: 0.25, dih: 0.1, eng: [[0.16, 1.8, 0.9]], tail: [6.0, 2.0, 1.2], fin: [2.2, 2.0, 1.1], twin: 1, gnose: [0.8, 1.3], scheme: 'lw', mk: 'lw', cls: 'medium' },
    wellington: { L: 19.7, fus: 'bomber', r: 1.05, span: 26.3, root: 5.2, tip: 1.8, wx: 0.3, wy: 0.0, dih: 0.1, eng: [[0.175, 2.0, 1.05]], tail: [9.0, 3.0, 1.4], fin: [3.6, 3.2, 1.4], turretN: 1, turretT: 1, scheme: 'rafnight', mk: 'raf', cls: 'medium' },
    b25: { L: 16.1, fus: 'bomber', r: 0.85, span: 20.6, root: 4.3, tip: 1.8, wx: 0.33, wy: 0.25, dih: 0.1, gull: [0.28, 0.1], eng: [[0.14, 2.3, 1.05]], tail: [6.8, 2.2, 1.2], fin: [2.4, 2.2, 1.2], twin: 1, gnose: [0.8, 1.5], turret: [0.4, 0.55], scheme: 'usaaf', mk: 'usaaf', cls: 'medium' },
    betty: { L: 20.0, fus: 'cigar', r: 1.1, span: 25.0, root: 5.2, tip: 1.9, ellip: 0.4, wx: 0.33, wy: 0.3, dih: 0.1, eng: [[0.17, 2.1, 1.05]], tail: [7.0, 2.3, 1.2], fin: [2.6, 2.6, 1.1], gnose: [1.0, 1.6], scheme: 'ijn', mk: 'ijn', cls: 'medium' },
    sm79: { L: 16.2, fus: 'bomber', r: 0.9, span: 21.2, root: 4.8, tip: 1.8, wx: 0.3, wy: -0.4, dih: 0.1, eng: [[0.16, 1.8, 0.95]], noseEngine: 1, tail: [7.0, 2.2, 1.2], fin: [2.4, 2.2, 1.1], scheme: 'ita', mk: 'ita', cls: 'medium' },
    lancaster: { L: 21.1, fus: 'bomber', r: 1.15, span: 31.1, root: 6.2, tip: 2.3, wx: 0.3, wy: 0.05, dih: 0.12, eng: [[0.148, 2.25, 1.0], [0.306, 2.25, 1.0]], tail: [10.0, 3.0, 1.6], fin: [3.2, 2.6, 1.6], twin: 1, ovalFin: 1, turretN: 1, turretT: 1, turretD: 1, bombBay: 1, scheme: 'rafnight', mk: 'raf', cls: 'heavy' },
    halifax: { L: 21.4, fus: 'bomber', r: 1.2, span: 31.6, root: 6.0, tip: 2.3, wx: 0.3, wy: 0.1, dih: 0.1, eng: [[0.148, 2.3, 1.0], [0.306, 2.3, 1.0]], tail: [9.6, 3.0, 1.6], fin: [3.3, 3.0, 2.2], twin: 1, turretN: 1, turretT: 1, turretD: 1, scheme: 'rafnight', mk: 'raf', cls: 'heavy' },
    stirling: { L: 26.6, fus: 'bomber', r: 1.25, span: 30.2, root: 6.0, tip: 2.6, wx: 0.3, wy: 0.3, dih: 0.08, eng: [[0.145, 2.2, 1.0], [0.3, 2.2, 1.0]], tail: [9.4, 3.0, 1.6], fin: [3.8, 3.6, 1.8], turretN: 1, turretT: 1, turretD: 1, scheme: 'rafnight', mk: 'raf', cls: 'heavy' },
    b17: { L: 22.7, fus: 'bomber', r: 1.2, span: 31.6, root: 6.3, tip: 2.2, wx: 0.3, wy: -0.4, dih: 0.08, eng: [[0.15, 2.4, 1.0], [0.31, 2.4, 1.0]], tail: [13.2, 3.2, 1.6], fin: [5.4, 5.6, 1.2], dorsal: 1, gnose: [1.0, 1.4], turretD: 1, ball: 1, chin: 1, scheme: 'usaaf', mk: 'usaaf', cls: 'heavy' },
    b24: { L: 20.6, fus: 'slab', r: 1.3, span: 33.5, root: 4.6, tip: 1.6, wx: 0.32, wy: 0.75, dih: 0.07, eng: [[0.134, 2.6, 0.9], [0.27, 2.6, 0.9]], tail: [9.0, 2.6, 1.4], fin: [3.4, 2.6, 2.0], twin: 1, ovalFin: 1, turretN: 1, turretD: 1, scheme: 'usaaf', mk: 'usaaf', cls: 'heavy' },
    b29: { L: 30.2, fus: 'tube', r: 1.45, span: 43.1, root: 5.9, tip: 2.0, wx: 0.34, wy: -0.1, dih: 0.07, eng: [[0.15, 3.2, 1.15], [0.31, 3.2, 1.15]], tail: [15.0, 4.0, 2.0], fin: [6.5, 6.0, 2.3], dorsal: 1, roundNose: 1, scheme: 'metal', mk: 'usaaf', cls: 'heavy' },
    ju52: { L: 18.9, fus: 'box', r: 1.15, span: 29.2, root: 5.6, tip: 2.4, wx: 0.28, wy: -0.7, dih: 0.07, eng: [[0.14, 1.9, 0.75]], noseEngine: 1, tail: [8.4, 2.4, 1.6], fin: [3.0, 3.0, 1.7], spats: 1, corr: 1, scheme: 'lw', mk: 'lw', cls: 'transport' },
    c47: { L: 19.6, fus: 'tube', r: 1.2, span: 29.0, root: 5.3, tip: 1.8, wx: 0.34, wy: -0.55, dih: 0.08, eng: [[0.12, 2.4, 0.95]], tail: [8.2, 2.6, 1.3], fin: [3.4, 3.4, 1.1], dorsal: 1, roundNose: 1, scheme: 'usaaf', mk: 'usaaf', stripes: 1, cls: 'transport' },
    dfs230: { L: 11.2, fus: 'glider', r: 0.62, span: 22.0, root: 1.9, tip: 1.0, wx: 0.32, wy: 0.62, dih: 0.03, tail: [3.8, 1.2, 0.8], fin: [1.7, 1.8, 0.9], struts: 1, scheme: 'lw', mk: 'lw', cls: 'glider' },
    horsa: { L: 20.4, fus: 'tube', r: 1.25, span: 26.8, root: 3.6, tip: 1.6, wx: 0.3, wy: 1.2, dih: 0.03, tail: [7.0, 2.4, 1.4], fin: [3.2, 3.4, 1.6], roundNose: 1, scheme: 'raf', mk: 'raf', stripes: 1, cls: 'glider' },
  };
  const ALIAS = { wellington: 'wellington', b17g: 'b17', c47: 'c47', dc3: 'c47', p40: 'p51', mig: 'yak', il2: 'yak', hellcat: 'hellcat' };
  const GEO = new Map(), MATS = new Map();
  function camoMat(key, sc, o = {}) {
    const k = key + (o.opts || '');
    if (MATS.has(k)) return MATS.get(k);
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: sc.metal ? 0.35 : 0.62, metalness: sc.metal ? 0.75 : 0.18, vertexColors: true });
    const U = { uA: { value: new THREE.Color(sc.top1) }, uB: { value: new THREE.Color(sc.top2) }, uU: { value: new THREE.Color(sc.under) }, uS: { value: new THREE.Color(sc.sides || sc.top1) }, uSides: { value: sc.sides ? 1 : 0 }, uCamo: { value: sc.camo || 0 }, uMottle: { value: sc.mottle || 0 }, uCheck: { value: sc.checker || 0 }, uScale: { value: o.scale || 1 } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vOP; varying vec3 vON; uniform vec3 uA, uB, uU, uS; uniform float uCamo, uMottle, uCheck, uScale, uSides;
          float ch(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
          float cn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(ch(i),ch(i+vec2(1,0)),f.x), mix(ch(i+vec2(0,1)),ch(i+vec2(1,1)),f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            vec3 p = vOP / uScale;
            float up = smoothstep(-0.35, 0.3, normalize(vON).y);
            float pat = cn(p.xz * 0.28 + p.y * 0.1) * 0.65 + cn(p.xz * 0.9 + 7.0) * 0.35;
            vec3 top = mix(uA, uB, smoothstep(0.47, 0.53, pat) * uCamo + (1.0 - uCamo) * 0.5);
            float mot = uMottle * smoothstep(0.62, 0.72, cn(p.xy * 1.6 + 3.0)) * (1.0 - up) ;
            vec3 side = uSides > 0.5 ? uS : mix(uU, top, 0.5);
            vec3 c = mix(uU, top, up);
            if (uSides > 0.5) c = mix(uS, top, smoothstep(0.55, 0.85, normalize(vON).y));
            c = mix(c, uA * 0.9, mot);
            // panel lines and weathering
            float pl = smoothstep(0.96, 1.0, fract(p.x * 0.9)) * 0.12 + smoothstep(0.97, 1.0, fract(p.z * 0.7 + p.y * 0.7)) * 0.08;
            float grime = cn(p.xz * 3.0 + p.y) * 0.12;
            c *= 1.0 - pl - grime;
            if (uCheck > 0.5) {
              float a = atan(p.z, p.y);
              float q = step(0.5, fract(a / 3.14159265)) ;
              float band = step(0.5, fract((p.x + 7.0) / 3.4));
              c = mix(uA, uB, abs(q - band) * step(-2.5, p.x) * step(p.x, 3.0));
            }
            diffuseColor.rgb *= c;
          }`);
    };
    MATS.set(k, m);
    return m;
  }
  const GLASS = () => MATS.get('glass') || (MATS.set('glass', new THREE.MeshStandardMaterial({ color: '#1c2630', roughness: 0.08, metalness: 0.7, transparent: true, opacity: 0.88 })), MATS.get('glass'));
  const DISC = () => MATS.get('disc') || (MATS.set('disc', new THREE.MeshBasicMaterial({ color: '#1a1a1a', transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false })), MATS.get('disc'));
  function markMat(c) {
    const k = 'mk' + c;
    if (!MATS.has(k)) MATS.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    return MATS.get(k);
  }
  /* markings as flat discs/rings/crosses: returns [{geo, col}] in plane space */
  function roundel(list, kind, x, y, z, r, nrm) {
    const place = (g) => {
      if (nrm === 'up') g.rotateX(-Math.PI / 2);
      else if (nrm === 'down') g.rotateX(Math.PI / 2);
      else if (nrm === 'side+') g.translate(0, 0, 0);
      else if (nrm === 'side-') g.rotateY(Math.PI);
      g.translate(x, y, z);
      return g;
    };
    const disc = (rr, c, dz = 0) => list.push({ g: place(new THREE.CircleGeometry(rr, 20).translate(0, 0, dz)), c });
    if (kind === 'raf') {
      disc(r, '#2a3a6a');
      disc(r * 0.6, '#d8d4c8', 0.004);
      disc(r * 0.35, '#8a2020', 0.008);
    } else if (kind === 'rafnight') {
      disc(r, '#2a3a6a');
      disc(r * 0.4, '#8a2020', 0.004);
    } else if (kind === 'usaaf' || kind === 'usn') {
      disc(r, '#1c2a5a');
      const st = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + Math.PI / 2, rr = i % 2 ? r * 0.36 : r * 0.92;
        if (i === 0) st.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else st.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      list.push({ g: place(new THREE.ShapeGeometry(st).translate(0, 0, 0.004)), c: '#d8d8d4' });
      const bar = new THREE.PlaneGeometry(r * 3.4, r * 0.62).translate(0, 0, -0.002);
      list.push({ g: place(bar), c: '#d8d8d4' });
    } else if (kind === 'ijn') {
      disc(r * 1.12, '#d8d8d0');
      disc(r, '#9a1a14', 0.004);
    } else if (kind === 'ijnw') {
      disc(r, '#9a1a14');
    } else if (kind === 'lw') {
      const c1 = new THREE.PlaneGeometry(r * 2, r * 0.62), c2 = new THREE.PlaneGeometry(r * 0.62, r * 2);
      const w1 = new THREE.PlaneGeometry(r * 2.1, r * 0.9).translate(0, 0, -0.003), w2 = new THREE.PlaneGeometry(r * 0.9, r * 2.1).translate(0, 0, -0.003);
      list.push({ g: place(w1), c: '#d8d8d0' }, { g: place(w2), c: '#d8d8d0' }, { g: place(c1), c: '#121212' }, { g: place(c2), c: '#121212' });
    } else if (kind === 'su') {
      disc(r, '#8a1a14');
    } else if (kind === 'ita') {
      disc(r, '#d8d8d0');
      disc(r * 0.8, '#121212', 0.004);
    }
  }
  function buildPlane(id) {
    const S = SPEC[id] || SPEC[ALIAS[id]] || SPEC.bf109;
    const L = S.L, r = S.r;
    const parts = [], glass = [], props = [], marks = [];
    // ---- fuselage
    let st;
    const nx = L * 0.5; // nose at +L/2
    if (S.fus === 'inline')
      st = [[nx + 0.05, -0.05, 0.001, 0.001], [nx, -0.05, 0.3 * r, 0.3 * r], [nx - L * 0.05, -0.05, 0.75 * r, 0.7 * r], [nx - L * 0.2, 0, 0.98 * r, 0.9 * r], [nx - L * 0.35, 0.02 + (S.hump || 0) * 0.5, 1.02 * r, 0.95 * r], [nx - L * 0.55, 0.08, 0.85 * r, 0.8 * r], [nx - L * 0.8, 0.18, 0.5 * r, 0.45 * r], [nx - L * 0.97, 0.3, 0.2 * r, 0.16 * r], [nx - L, 0.32, 0.04, 0.04]];
    else if (S.fus === 'radial')
      st = [[nx, 0, 0.55 * r, 0.55 * r], [nx - 0.08, 0, 0.95 * r, 0.95 * r], [nx - L * 0.1, 0, 1.0 * r, 1.0 * r], [nx - L * 0.2, 0, 0.98 * r, 0.9 * r], [nx - L * 0.38, 0.05, 0.95 * r, 0.82 * r], [nx - L * 0.6, 0.12, 0.75 * r, 0.62 * r], [nx - L * 0.85, 0.22, 0.42 * r, 0.32 * r], [nx - L, 0.3, 0.05, 0.05]];
    else if (S.fus === 'slab')
      st = [[nx, 0.15, 0.5 * r, 0.5 * r], [nx - L * 0.06, 0.1, 0.95 * r, 0.8 * r], [nx - L * 0.2, 0, 1.12 * r, 0.8 * r], [nx - L * 0.5, 0, 1.12 * r, 0.78 * r], [nx - L * 0.75, 0.2, 0.75 * r, 0.55 * r], [nx - L * 0.95, 0.45, 0.35 * r, 0.3 * r], [nx - L, 0.5, 0.1, 0.1]];
    else if (S.fus === 'tube' || S.fus === 'cigar')
      st = [[nx, 0, 0.05, 0.05], [nx - L * 0.02, 0, 0.55 * r, 0.55 * r], [nx - L * 0.07, 0, 0.9 * r, 0.9 * r], [nx - L * 0.15, 0, r, r], [nx - L * 0.55, 0, r, r], [nx - L * 0.8, 0.15, 0.62 * r, 0.6 * r], [nx - L * 0.97, 0.35, 0.18 * r, 0.18 * r], [nx - L, 0.38, 0.05, 0.05]];
    else if (S.fus === 'box')
      st = [[nx, 0, 0.62 * r, 0.62 * r], [nx - 0.3, 0, 0.8 * r, 0.8 * r], [nx - L * 0.1, 0.05, 1.05 * r, 0.85 * r], [nx - L * 0.45, 0.05, 1.1 * r, 0.82 * r], [nx - L * 0.75, 0.25, 0.7 * r, 0.5 * r], [nx - L, 0.45, 0.12, 0.1]];
    else if (S.fus === 'glider')
      st = [[nx, -0.1, 0.1, 0.1], [nx - L * 0.05, -0.05, 0.75 * r, 0.7 * r], [nx - L * 0.2, 0, r, 0.85 * r], [nx - L * 0.45, 0.05, 0.95 * r, 0.8 * r], [nx - L * 0.75, 0.18, 0.45 * r, 0.35 * r], [nx - L, 0.3, 0.08, 0.08]];
    else
      st = [[nx, 0, 0.12, 0.12], [nx - L * 0.04, 0, 0.6 * r, 0.6 * r], [nx - L * 0.12, 0, 0.92 * r, 0.9 * r], [nx - L * 0.3, 0, r, r], [nx - L * 0.55, 0.05, 0.9 * r, 0.85 * r], [nx - L * 0.8, 0.18, 0.55 * r, 0.5 * r], [nx - L * 0.97, 0.3, 0.2 * r, 0.18 * r], [nx - L, 0.32, 0.05, 0.05]];
    if (S.fus === 'bomber' && S.gnose) st[0] = [nx, 0, 0.35 * r, 0.35 * r];
    parts.push(loft(st, 16));
    // ---- wings
    const wx = nx - L * S.wx, wy = S.wy * r;
    const wo = { x: wx, y: wy, z0: r * 0.3, span: S.span / 2 - r * 0.3, root: S.root, tip: S.tip, sweep: (S.root - S.tip) * 0.25, dih: S.dih || 0.08, ellip: S.ellip, gull: S.gull, t0: S.cls === 'heavy' || S.cls === 'transport' ? 0.17 : 0.14, t1: 0.1 };
    parts.push(...wings(wo));
    // wing root fillet through the fuselage
    parts.push(...wings(Object.assign({}, wo, { z0: 0, span: r * 0.35, tip: S.root, dih: 0, gull: null, ellip: 0 })));
    if (S.biplane) {
      parts.push(...wings(Object.assign({}, wo, { y: wy + S.biplane, x: wx + 0.25, sweep: 0 })));
      for (const sz of [1, -1])
        for (const f of [0.45, 0.85]) {
          const zz = sz * (S.span / 2) * f;
          for (const dx of [-0.2, -S.root + 0.3]) {
            const strut = new THREE.CylinderGeometry(0.05, 0.05, S.biplane, 5);
            strut.translate(wx + dx, wy + S.biplane / 2 + 0.05, zz);
            parts.push(strut);
          }
        }
    }
    if (S.struts)
      for (const sz of [1, -1]) {
        const a = new THREE.Vector3(nx - L * 0.36, -0.4 * r, sz * r * 0.7), b = new THREE.Vector3(wx - S.root * 0.3, wy, sz * S.span * 0.22);
        const len = a.distanceTo(b);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        const g2 = new THREE.CylinderGeometry(0.06, 0.06, len, 5).translate(0, len / 2, 0).applyQuaternion(q).translate(a.x, a.y, a.z);
        parts.push(g2);
      }
    // ---- tail
    const [ts, tr, tt] = S.tail;
    const tx = nx - L + tr * 0.95;
    const ty = st[st.length - 2][1];
    parts.push(...wings({ x: tx, y: ty, z0: 0, span: ts / 2, root: tr, tip: tt, sweep: (tr - tt) * 0.35, dih: 0.02, t0: 0.1, t1: 0.08, n: 5 }));
    const [fh, fr, ft] = S.fin;
    if (S.twin) {
      for (const sz of [1, -1]) {
        const fg = finGeo({ x: tx - tr * 0.1 + fr * 0.2, y: ty - fh * 0.3, h: fh, root: fr, tip: S.ovalFin ? fr * 0.9 : ft, sweep: S.ovalFin ? 0 : fr * 0.2, z: sz * ts / 2, t: 0.08, ellip: S.ovalFin });
        parts.push(fg);
      }
    } else {
      parts.push(finGeo({ x: tx + fr * 0.15, y: ty + 0.05, h: fh, root: fr, tip: ft, sweep: (fr - ft) * 0.9, z: 0, t: 0.1, ellip: S.cls === 'fighter' ? 0.5 : 0 }));
      if (S.dorsal) {
        const d = finGeo({ x: tx + fr * 1.6, y: ty + 0.05, h: fh * 0.35, root: fr * 1.6, tip: 0.1, sweep: fr * 1.5, z: 0, t: 0.12, round: false });
        parts.push(d);
      }
    }
    // ---- engines, spinners, props
    const engines = [];
    const discR = S.cls === 'heavy' ? 1.8 : S.cls === 'medium' || S.cls === 'transport' ? 1.6 : S.cls === 'fighter' || S.cls === 'dive' || S.cls === 'torpedo' ? 1.55 : 1.4;
    const propAt = (x, y, z, rr) => {
      const d = new THREE.CircleGeometry(rr, 24);
      d.rotateY(Math.PI / 2);
      d.translate(x + 0.02, y, z);
      props.push(d);
      parts.push(spinnerGeo(x - 0.1, y, z, rr * 0.14));
    };
    if (S.eng) {
      for (const [f, len, rr] of S.eng)
        for (const sz of [1, -1]) {
          const z = sz * f * S.span;
          const zRel = Math.abs(z) - r * 0.3;
          const s = clamp01(zRel / (S.span / 2 - r * 0.3));
          const c = S.root + (S.tip - S.root) * s;
          const xle = wx - wo.sweep * s;
          let yw = wy + Math.tan(wo.dih) * zRel;
          if (S.gull && s > S.gull[0]) yw = wy + Math.tan(S.gull[1]) * S.gull[0] * wo.span + Math.tan(wo.dih) * (zRel - S.gull[0] * wo.span);
          else if (S.gull) yw = wy + Math.tan(S.gull[1]) * zRel;
          const nxE = xle + len * 0.9;
          parts.push(nacelle(nxE, yw - (S.cls === 'heavy' ? 0.1 : 0.05), z, len + c * 0.55, rr * 0.62));
          engines.push([nxE - len - c * 0.4, yw, z]);
          propAt(nxE, yw - 0.05, z, discR);
        }
    }
    if (!S.eng || S.noseEngine) {
      if (S.cls !== 'glider') {
        propAt(nx + (S.fus === 'radial' || S.noseEngine ? 0.05 : 0.1), S.noseEngine ? 0 : -0.05, 0, discR * (S.cls === 'transport' ? 0.85 : 1));
        engines.push([nx - L * 0.3, 0, 0]);
      } else engines.push([nx - L * 0.3, 0, 0]);
      if (S.noseEngine) parts.push(nacelle(nx + 0.3, 0, 0, 1.5, 0.75));
    }
    // ---- glazing
    if (S.canopy) {
      const [cf, cl, kind] = S.canopy;
      const cx = nx - L * cf;
      glass.push(bubble(cx, st[3][1] + r * 0.72, cl, r * 1.05, kind === 'bubble' ? r * 0.75 : r * 0.62));
    }
    if (S.open) glass.push(bubble(nx - L * 0.5, r * 0.8, 1.2, r * 0.8, 0.25));
    if (S.gnose) glass.push(glazedNose(nx - 0.05, 0, r * S.gnose[0] * 0.95, S.gnose[1]));
    if (S.cockpit) glass.push(bubble(nx - L * 0.12, r * 0.55, S.cockpit[1], r * 1.1, r * S.cockpit[0]));
    if (S.roundNose) glass.push(glazedNose(nx - L * 0.02, r * 0.1, r * 0.45, 0.7));
    if (S.cls === 'heavy' || S.cls === 'medium' || S.cls === 'transport' || S.fus === 'tube' || S.cls === 'glider') {
      if (!S.canopy && !S.cockpit) glass.push(bubble(nx - L * (S.cls === 'heavy' ? 0.17 : 0.14), r * 0.78, S.cls === 'heavy' ? 2.8 : 2.2, r * 1.0, r * 0.38));
    }
    if (S.turretN) glass.push(new THREE.SphereGeometry(r * 0.48, 12, 8).translate(nx + 0.15, 0.05, 0));
    if (S.turretD) glass.push(new THREE.SphereGeometry(r * 0.42, 12, 8, 0, TAU, 0, Math.PI / 2).translate(nx - L * 0.36, r * 0.92, 0));
    if (S.turretT) glass.push(new THREE.SphereGeometry(r * 0.4, 10, 8).scale(1.3, 1, 1).translate(nx - L + 0.1, st[st.length - 2][1] + 0.1, 0));
    if (S.turret) glass.push(new THREE.SphereGeometry(r * S.turret[1], 10, 8, 0, TAU, 0, Math.PI / 2).translate(nx - L * S.turret[0], r * 0.85, 0));
    if (S.ball) parts.push(new THREE.SphereGeometry(r * 0.45, 10, 8).translate(nx - L * 0.5, -r * 0.95, 0));
    if (S.chin) parts.push(new THREE.SphereGeometry(r * 0.35, 10, 8).translate(nx - 0.9, -r * 0.7, 0));
    if (S.gondola) parts.push(loft([[nx - L * 0.25, -r * 0.9, 0.1, 0.1], [nx - L * 0.3, -r * 1.05, r * 0.35, r * 0.4], [nx - L * 0.5, -r * 0.95, r * 0.3, r * 0.35], [nx - L * 0.58, -r * 0.8, 0.1, 0.1]], 10));
    if (S.scoop) parts.push(loft([[nx - L * 0.45, -r * 0.8, 0.1, 0.2], [nx - L * 0.5, -r * 1.05, r * 0.35, r * 0.45], [nx - L * 0.66, -r * 0.95, r * 0.3, r * 0.4], [nx - L * 0.72, -r * 0.7, 0.1, 0.1]], 10));
    if (S.hump) parts.push(loft([[nx - L * 0.5, r * 0.6, 0.05, 0.05], [nx - L * 0.56, r * 0.72, r * 0.3, r * 0.35], [nx - L * 0.8, r * 0.35, 0.05, 0.05]], 8));
    if (S.spats)
      for (const sz of [1, -1]) parts.push(...gearSpat(wx - S.root * 0.25, wy - (S.gull ? 0.3 : 0), sz * S.span * (S.cls === 'transport' ? 0.12 : 0.13), S.cls === 'transport' ? 1.9 : 1.2));
    if (S.wheels)
      for (const sz of [1, -1]) {
        parts.push(wheelGeo(wx - 0.3, wy - 1.0, sz * 1.1, 0.4));
        parts.push(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 5).translate(wx - 0.3, wy - 0.5, sz * 0.9));
      }
    if (S.torpedo) parts.push(loft([[nx - L * 0.2, -r * 1.15, 0.05, 0.05], [nx - L * 0.24, -r * 1.15, 0.24, 0.24], [nx - L * 0.62, -r * 1.15, 0.24, 0.24], [nx - L * 0.66, -r * 1.15, 0.05, 0.05]], 8));
    if (S.brakes)
      for (const sz of [1, -1]) parts.push(new THREE.BoxGeometry(0.12, 0.4, S.span * 0.14).translate(wx - 0.4, wy - 0.35, sz * S.span * 0.33));
    if (S.bombBay) parts.push(new THREE.BoxGeometry(L * 0.35, 0.15, r * 0.9).translate(nx - L * 0.4, -r * 0.93, 0));
    // ---- markings (flat decals slightly off the skin)
    const mk = S.mk;
    const rr = S.cls === 'heavy' ? 1.3 : S.cls === 'medium' || S.cls === 'transport' || S.cls === 'glider' ? 1.0 : 0.62;
    if (mk) {
      const sw = S.span * 0.34;
      const s = clamp01((sw - r * 0.3) / (S.span / 2 - r * 0.3));
      let yw = wy + Math.tan(wo.dih) * (sw - r * 0.3);
      if (S.gull) yw = wy + Math.tan(S.gull[1]) * S.gull[0] * wo.span + Math.tan(wo.dih) * (sw - r * 0.3 - S.gull[0] * wo.span);
      const cch = S.root + (S.tip - S.root) * s;
      const cx = wx - wo.sweep * s - cch * 0.45;
      const thk = wo.t0 + (wo.t1 - wo.t0) * s;
      const yUp = yw + thickAt(0.45) * thk * cch * 0.5 * 1.15 + Math.sin(0.45 * Math.PI) * cch * 0.02 + 0.03;
      const kUp = mk === 'raf' && /night/.test(S.scheme) ? 'rafnight' : mk === 'ijn' ? 'ijnw' : mk;
      for (const sz of [1, -1]) roundel(marks, kUp, cx, yUp, sz * sw, rr * (mk === 'lw' ? 0.8 : 1), 'up');
      const fx = nx - L * 0.64;
      let fi = 0;
      while (fi < st.length - 2 && st[fi + 1][0] > fx) fi++;
      const a0 = st[fi], a1 = st[fi + 1], ku = (a0[0] - fx) / Math.max(0.01, a0[0] - a1[0]);
      const fr2 = a0[3] + (a1[3] - a0[3]) * ku, fy = a0[1] + (a1[1] - a0[1]) * ku, fry = a0[2] + (a1[2] - a0[2]) * ku;
      const kS = mk === 'ijn' ? 'ijn' : mk === 'raf' && /night/.test(S.scheme) ? 'rafnight' : mk;
      const rs = Math.min(rr * 0.8, fry * 0.8);
      roundel(marks, kS, fx, fy, fr2 + 0.03, rs, 'side+');
      roundel(marks, kS, fx, fy, -fr2 - 0.03, rs, 'side-');
    }
    if (S.stripes) {
      // invasion stripes round the rear fuselage and wings (1944)
      for (let k = 0; k < 5; k++) {
        const x = nx - L * 0.72 + k * 0.45;
        const g = new THREE.CylinderGeometry(st[6][2] * 1.04 + 0.02, st[6][2] * 1.04 + 0.02, 0.45, 16, 1, true);
        g.rotateZ(Math.PI / 2);
        g.translate(x, st[6][1], 0);
        marks.push({ g, c: k % 2 ? '#101010' : '#d8d8d0' });
      }
    }
    const body = merge(parts.map((g) => tintGeo(g.index ? g.toNonIndexed() : g, '#ffffff')));
    const gl = glass.length ? merge(glass.map((g) => tintGeo(g.index ? g.toNonIndexed() : g, '#ffffff'))) : null;
    const pr = props.length ? merge(props.map((g) => tintGeo(g.index ? g.toNonIndexed() : g, '#ffffff'))) : null;
    const byC = new Map();
    for (const m of marks) {
      const key = m.c;
      if (!byC.has(key)) byC.set(key, []);
      byC.get(key).push(tintGeo(m.g.index ? m.g.toNonIndexed() : m.g, '#ffffff'));
    }
    const mks = [...byC.entries()].map(([c, list]) => ({ c, g: merge(list) }));
    return { body, gl, pr, mks, S, engines, span: S.span, L };
  }
  function clamp01(x) {
    return x < 0 ? 0 : x > 1 ? 1 : x;
  }
  /* returns a Group with +x forward (nose), wings along z; userData: props (discs), engines (local
     positions for trails), span, L, cls. o.scheme overrides the colours, o.color tints. */
  function plane(id = 'bf109', o = {}) {
    T();
    if (id === 'v2' || id === 'a4') return rocket(o);
    const key = SPEC[id] ? id : ALIAS[id] && SPEC[ALIAS[id]] ? ALIAS[id] : 'bf109';
    if (!GEO.has(key)) GEO.set(key, buildPlane(key));
    const G = GEO.get(key);
    const scheme = SCHEME[o.scheme || G.S.scheme] || SCHEME.lw;
    const g = new THREE.Group();
    const body = new THREE.Mesh(G.body, camoMat(key + '|' + (o.scheme || G.S.scheme), scheme, { scale: 1 }));
    body.castShadow = body.receiveShadow = !!o.shadows;
    g.add(body);
    if (G.gl) g.add(new THREE.Mesh(G.gl, GLASS()));
    const props = [];
    if (G.pr) {
      const d = new THREE.Mesh(G.pr, DISC());
      d.renderOrder = 3;
      g.add(d);
      props.push(d);
    }
    if (o.markings !== false) for (const m of G.mks) g.add(new THREE.Mesh(m.g, markMat(m.c)));
    if (G.S.nose && o.noseColor !== false) {
      const nose = new THREE.Mesh(new THREE.CylinderGeometry(G.S.r * 0.72, G.S.r * 0.4, 1.1, 12).rotateZ(-Math.PI / 2).translate(G.L / 2 - 0.5, -0.05, 0), markMat(G.S.nose));
      g.add(nose);
    }
    g.userData.props = props;
    g.userData.cls = G.S.cls;
    g.userData.span = G.span;
    g.userData.L = G.L;
    g.userData.engines = G.engines;
    return g;
  }
  /* the A4 (V-2): 14 m, black-and-white test pattern, four fins */
  function rocket(o = {}) {
    const g = new THREE.Group();
    const Lr = 14, r = 0.83;
    const st = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const x = Lr / 2 - u * Lr;
      let rr = r;
      if (u < 0.3) rr = r * Math.sqrt(Math.min(1, u / 0.3)) * (0.96 + 0.04 * u);
      if (u > 0.82) rr = r * (1 - (u - 0.82) * 1.4);
      st.push([x, 0, Math.max(0.02, rr), Math.max(0.02, rr)]);
    }
    const body = loft(st, 20);
    const parts = [body];
    for (let k = 0; k < 4; k++) {
      const fg = finGeo({ x: -Lr / 2 + 2.4, y: 0, h: 1.75, root: 2.6, tip: 1.1, sweep: 1.0, z: 0, t: 0.06, round: false });
      fg.translate(0, r * 0.6, 0);
      fg.rotateX((k / 4) * TAU + Math.PI / 4);
      parts.push(fg);
    }
    const geo = merge(parts.map((p) => tintGeo(p.index ? p.toNonIndexed() : p, '#ffffff')));
    g.add(new THREE.Mesh(geo, camoMat('v2', SCHEME.v2, {})));
    g.userData = { props: [], cls: 'rocket', span: 3.6, L: Lr, engines: [[-Lr / 2, 0, 0]] };
    return g;
  }
  W3.plane = plane;
  W3.planeSpec = (id) => SPEC[id] || SPEC[ALIAS[id]] || null;

  /* aircraft on paths: list of {id, path:(t)->{x,y,z,dx,dy,dz, bank}} */
  W3.flights = function (world, list) {
    T();
    const out = list.map((f) => {
      const m = plane(f.id, f);
      if (f.scale) m.scale.setScalar(f.scale);
      world.scene.add(m);
      return { m, f };
    });
    const q = new THREE.Quaternion(), fw = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    world.on((t) => {
      for (const { m, f } of out) {
        const p = f.path(t);
        m.position.set(p.x, p.y, p.z);
        dir.set(p.dx, p.dy, p.dz).normalize();
        // yaw/pitch from the direction, then bank around it
        const mtx = new THREE.Matrix4();
        const z = new THREE.Vector3().crossVectors(dir, up).normalize();
        const y = new THREE.Vector3().crossVectors(z, dir).normalize();
        mtx.makeBasis(dir, y, z);
        m.quaternion.setFromRotationMatrix(mtx);
        if (p.bank) {
          q.setFromAxisAngle(fw, p.bank);
          m.quaternion.multiply(q);
        }
        for (const d of m.userData.props) d.material.opacity = 0.25 + 0.1 * Math.sin(t * 40);
      }
    });
    return out;
  };
  /* straight-line path helper with gentle weave */
  W3.linePath = (x0, y0, z0, dx, dy, dz, speed, seed = 1) => (t) => {
    const l = Math.hypot(dx, dy, dz);
    const ux = dx / l, uy = dy / l, uz = dz / l;
    const w = Math.sin(t * 0.7 + seed) * 2;
    return { x: x0 + ux * speed * t, y: y0 + uy * speed * t + w * 0.4, z: z0 + uz * speed * t + w, dx: ux, dy: uy, dz: uz, bank: Math.sin(t * 0.7 + seed) * 0.06 };
  };

  /* a sea of cloud seen from above or below: fbm alpha plane at altitude y */
  W3.cloudDeck = function (world, o = {}) {
    T();
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
      uniforms: Object.assign({ uTime: { value: 0 }, uCol: { value: new THREE.Color(o.color || '#c8ccd4') }, uShade: { value: new THREE.Color(o.shade || '#4a525c') }, uCov: { value: o.cover == null ? 0.55 : o.cover }, uSun: { value: new THREE.Vector3(...(o.sun || [0.5, 0.5, -0.7])).normalize() } }, THREE.UniformsLib.fog),
      vertexShader: 'varying vec3 vW; \n#include <fog_pars_vertex>\n void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition; \n#include <fog_vertex>\n }',
      fragmentShader: `
        uniform float uTime, uCov; uniform vec3 uCol, uShade, uSun; varying vec3 vW;
        #include <fog_pars_fragment>
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<6;i++){ s+=a*vn(p); p*=2.03; a*=0.5; } return s; }
        void main(){
          vec2 uv = vW.xz * 0.0012 + vec2(uTime * 0.004, 0.0);
          float c = fbm(uv);
          float a = smoothstep(1.0 - uCov, 1.0 - uCov + 0.25, c);
          float lit = clamp((fbm(uv + uSun.xz * 0.02) - c) * 6.0 + 0.6, 0.0, 1.0);
          vec3 col = mix(uShade, uCol, lit);
          gl_FragColor = vec4(col, a * 0.95);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000, 1, 1).rotateX(-Math.PI / 2), mat);
    m.position.y = o.y || 1500;
    m.renderOrder = 4;
    world.scene.add(m);
    world.on((t) => (mat.uniforms.uTime.value = t));
    return m;
  };

  /* searchlight beams from the ground: [{x, z, az, el, sweep}] */
  W3.searchlights = function (world, list, o = {}) {
    T();
    const len = o.len || 900;
    const geo = new THREE.ConeGeometry(len * 0.035, len, 20, 1, true);
    geo.translate(0, -len / 2, 0);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uCol: { value: new THREE.Color(o.color || '#cfe0ff') }, uAmt: { value: o.amt || 0.35 }, uLen: { value: len } },
      vertexShader: 'varying float vD; varying vec3 vN; varying vec3 vV; void main(){ vD = position.z; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uCol; uniform float uAmt; uniform float uLen; varying float vD; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.5); float f = (1.0 - smoothstep(0.0, uLen, vD)) * uAmt * edge; gl_FragColor = vec4(uCol * f, f); }',
    });
    const beams = list.map((s) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(s.x, s.y || 0, s.z);
      world.scene.add(m);
      return { m, s };
    });
    world.on((t) => {
      for (const { m, s } of beams) {
        const az = s.az + Math.sin(t * (s.speed || 0.25) + s.x) * (s.sweep == null ? 0.35 : s.sweep);
        const el = s.el + Math.sin(t * 0.17 + s.z) * 0.08;
        m.rotation.set(0, 0, 0);
        m.lookAt(m.position.x + Math.sin(az) * Math.cos(el), m.position.y + Math.sin(el), m.position.z - Math.cos(az) * Math.cos(el));
      }
    });
  };
  /* flak bursts: dark puffs with a brief flash, scattered in a box */
  W3.flak = function (world, o = {}) {
    T();
    const n = o.count || 40;
    const box = o.box || { x0: -300, x1: 300, y0: 150, y1: 400, z0: -600, z1: -200 };
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: 12,
      fn: (i, t, out) => {
        const period = 3 + W3.hash(i * 1.3) * 3;
        const age = (t + W3.hash(i * 2.7) * period) % period;
        const cyc = Math.floor((t + W3.hash(i * 2.7) * period) / period);
        out.x = box.x0 + W3.hash(i * 3.1 + cyc) * (box.x1 - box.x0);
        out.y = box.y0 + W3.hash(i * 4.2 + cyc) * (box.y1 - box.y0);
        out.z = box.z0 + W3.hash(i * 5.3 + cyc) * (box.z1 - box.z0);
        out.w = out.h = 8 + age * 4;
        const fl = age < 0.12 ? 1 - age / 0.12 : 0;
        out.r = 0.05 + fl * 3;
        out.g = 0.05 + fl * 2;
        out.b = 0.05 + fl * 1;
        out.a = Math.max(0, 1 - age / period) * 0.8;
        out.rot = W3.hash(i) * TAU;
      },
    });
  };
})();
