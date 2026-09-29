/* WW2 Chronicle — 3D versions of the remaining special kits: flag raisings, trains, the Enigma and a
   cipher office, and the atomic tests. Each replaces its flat 2D kit when WebGL is available; the
   close-ups of named people keep using the 3D busts. Everything moving is a function of scene time. */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const S3 = NF.STREET3D;
  const use3D = () => W3.available() && !NF.force2D && W3.peopleReady && W3.peopleReady() && !!S3;
  const TAU = Math.PI * 2;
  const hh = (n) => W3.hash(n);
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  let T = null;

  function baseWorld(o = {}) {
    T = W3.T();
    const world = new W3.World({ fov: o.fov || 38, hemi: 0.4 });
    world.camera.near = o.near || 0.1;
    world.camera.far = o.far || 4000;
    return world;
  }
  const add = (world, m) => (world.scene.add(m), m);
  function stoneMat(col, perM = 0.3) {
    return S3.surfMat('ashlar', perM, { bump: 1, mat: { color: col, roughness: 0.92 } });
  }
  /* a flag on a pole whose base is a pivot; lean (radians from vertical) eases from a0 to a1 */
  function flagPole(world, kind, o) {
    const g = new T.Group();
    const L = o.len || 6;
    const pole = new T.Mesh(new T.CylinderGeometry(o.r || 0.03, (o.r || 0.03) * 1.2, L, 8), new T.MeshStandardMaterial({ color: o.poleCol || '#3a3632', roughness: 0.5, metalness: o.metal ? 0.6 : 0.1 }));
    pole.position.y = L / 2;
    pole.castShadow = true;
    g.add(pole);
    const fw = o.fw || 1.8, fh = o.fh || 1.15;
    const flag = S3.flagMesh(kind, fw, fh);
    flag.position.set(0.02, L - fh / 2 - 0.05, 0);
    g.add(flag);
    g.position.set(o.x || 0, o.y || 0, o.z || 0);
    g.rotation.y = o.ry || 0;
    world.scene.add(g);
    world.on((t) => {
      const d = world.dur || 12;
      const k = sstep((o.t0 || 0.05) * d, (o.t1 || 0.7) * d, t);
      g.rotation.z = lerp(o.a0 || 0, o.a1 || 0, k);
      if (o.slide) flag.position.y = lerp(o.slide[0], o.slide[1], sstep(o.slide[2] * d, o.slide[3] * d, t)) - fh / 2;
      if (o.hideAfter) flag.visible = t < o.hideAfter * d;
      flag.userData.wave(t * (o.windSpeed || 1.2) + (o.x || 0), o.wind || 1.3);
    });
    return { g, flag, pole };
  }

  function addShell(world, sh, mtx, M) {
    for (const k of ['brick', 'plaster', 'concrete', 'stone', 'wood', 'steel']) {
      if (!sh[k] || !sh[k].length) continue;
      const m = new T.Mesh(W3.mergeGeos(sh[k].map((q) => q.applyMatrix4(mtx))), M[k]);
      m.castShadow = m.receiveShadow = true;
      world.scene.add(m);
    }
  }
  /* hands along a flagpole: points at the given distances up the pole, in world space, this frame */
  function poleGrip(fp, a, b, side = 0.06) {
    const v = new T.Vector3();
    return (t) => {
      fp.g.updateMatrixWorld(true);
      const at = (d, s) => fp.g.localToWorld(v.set(s, d, 0)).toArray();
      return { L: at(a, side), R: at(b, -side) };
    };
  }
  /* Monte Cassino, 18 May 1944: dawn over the shattered abbey. A Polish patrol has fixed a flag to
     a broken beam on the rubble; a bugler sounds the Kraków hejnał; the rest sit where they stopped. */
  function cassinoWorld(seed) {
    const world = baseWorld({ fov: 38, far: 20000 });
    // the sun comes up behind the camera, over the shoulder of the mountain, and lights the stone warm
    const sunDir = [0.55, 0.24, 0.8];
    S3.sky(world, { time: 'dawn', seed, fog: 0.0035, fogColor: '#a08678', sunDir, tx: 0, tz: -6, extent: 36, hemi: 1.0, skyCols: { top: '#26324a', mid: '#6e6474', hor: '#e6ac7c', cloud: '#7c6a6c', sun: '#ffc890', cloudAmt: 0.45 } });
    world.hemi.groundColor.set('#6a5a4c');
    // the hilltop of rubble; beyond its edge the Liri valley 500 m below, the Apennines across it
    const base = (x, z) => (W3.fbm(x * 0.06 + 2, z * 0.06, 3) - 0.5) * 2.4 - Math.max(0, Math.hypot(x * 0.8, z + 20) - 62) * 0.9;
    W3.field(world, { kind: 'rubble', base, cx: 0, cz: -10, sx: 160, sf: 160, sn: 40, seg: 160, look: { c: ['#a49a88', '#8a8272', '#5e584e'] } });
    const valley = add(world, new T.Mesh(new T.PlaneGeometry(40000, 40000), new T.MeshStandardMaterial({ color: '#5a6248', roughness: 1 })));
    valley.rotation.x = -Math.PI / 2;
    valley.position.y = -480;
    const mt = W3.mountains(world, { seed: (seed % 9) + 3, x0: -9000, x1: 9000, z0: -1800, z1: -9000, height: 1300, rise: 2400, freq: 0.00035, rock: '#7a7468', rock2: '#4e4a44', veg: '#48503a', vegAmt: 0.7, vegLine: 900, haze: '#b09080', hazeDensity: 0.00016, hazeMax: 0.85, segX: 160, segZ: 60 });
    mt.position.y = -480;
    // the abbey in ruins: thick limestone walls with arched windows, broken off at every height
    const M = world.ruinM || (world.ruinM = W3.ruinMaterials());
    const R = (i) => hh(seed * 0.37 + i * 3.1);
    const shells = [
      { x: -16, z: -9, ry: 0.1, w: 22, d: 12, floors: 3, dmg: 0.62, missing: [1, 3] },
      { x: 8, z: -22, ry: -0.08, w: 28, d: 14, floors: 3, dmg: 0.72, missing: [0, 2] },
      { x: 12, z: -1, ry: Math.PI / 2 + 0.06, w: 16, d: 10, floors: 2, dmg: 0.8, missing: [1, 2] },
      { x: -30, z: -36, ry: 0.2, w: 30, d: 16, floors: 4, dmg: 0.55, missing: [3] },
      { x: 26, z: -44, ry: -0.15, w: 34, d: 18, floors: 3, dmg: 0.66, missing: [1] },
    ];
    shells.forEach((b, i) => {
      const sh = W3.ruinShell({ w: b.w, d: b.d, floors: b.floors, fh: 5, gh: 6, dmg: b.dmg, frontDmg: 1.2, mat: 'stone', stoneTint: ['#cfc6b2', '#c4baa6', '#d6ccb8'][i % 3], parapet: 0.4, arch: true, ground: 'door', missing: b.missing, noSlabs: true, T: 1.1, seed: seed + i * 17 }, seed + i * 17);
      const mtx = new T.Matrix4().makeRotationY(b.ry).setPosition(b.x, W3.fbm(b.x * 0.06 + 2, b.z * 0.06, 3) - 1.6, b.z);
      addShell(world, sh, mtx, M);
    });
    S3.rubble(world, [
      { x: 0, z: -2, r: 5.5, h: 1.8, n: 300 },
      { x: -9, z: -13, r: 7, h: 2.6, n: 380 },
      { x: 9, z: -8, r: 5, h: 1.6, n: 220 },
      { x: -4, z: 6, r: 4, h: 1.1, n: 160 },
      { x: 18, z: -30, r: 9, h: 3, n: 360 },
    ], { color: '#b4aa96' });
    // poppies in the broken ground at the edge
    const pop = new T.InstancedMesh(new T.CircleGeometry(0.06, 6), new T.MeshStandardMaterial({ color: '#b01c14', roughness: 0.6, side: T.DoubleSide, emissive: '#3a0604' }), 700);
    for (let i = 0; i < 700; i++) {
      const x = -26 + hh(i) * 52, z = 3 + hh(i * 5) * 16;
      pop.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x, world.height(x, z) + 0.25 + hh(i * 3) * 0.25, z), new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2 + (hh(i * 7) - 0.5), 0, 0)), new T.Vector3(1, 1, 1)));
    }
    add(world, pop);
    W3.tufts(world, { seed: seed + 5, count: 900, x0: -30, x1: 30, z0: 0, z1: 20, density: 0.6, size: 0.7, color: '#8a9070' });
    // the flag on its beam, pushed upright on the highest heap
    const fy = world.height(0.4, -2.4) + 1.4;
    const fp = flagPole(world, 'pl', { x: 0.4, y: fy, z: -2.4, len: 4.6, fw: 1.5, fh: 0.95, a0: 0.55, a1: 0.06, t0: 0.05, t1: 0.5, poleCol: '#3a2a1c', r: 0.06, ry: 0.35, wind: 1.2 });
    W3.people(world, 'pl', 'advance', [
      { x: -0.5, z: -1.5, heading: 2.4, speed: 0, y: 0.9, grip: poleGrip(fp, 1.4, 1.0) },
      { x: 1.3, z: -1.6, heading: -2.5, speed: 0, y: 0.8, grip: poleGrip(fp, 1.9, 1.6) },
    ], { rifle: false, pack: true });
    W3.people(world, 'pl', 'stand', [
      { x: -3.4, z: 1.2, heading: 0.5, speed: 0 },
      { x: 3.6, z: 0.8, heading: -0.7, speed: 0 },
    ], { rifle: true, pack: true });
    // the bugler, and men sitting in the rubble where the climb ended
    W3.people(world, 'pl', 'toast', [{ x: -1.8, z: 2.4, heading: -0.25, speed: 0 }], { rifle: false, pack: false });
    W3.people(world, 'pl', 'sit_lap', [
      { x: -5.6, z: 3.4, heading: 0.8, speed: 0, y: 0.45 },
      { x: 5.2, z: 3.9, heading: -1.0, speed: 0, y: 0.5 },
      { x: 2.4, z: 5.2, heading: -0.3, speed: 0, y: 0.4 },
    ], { rifle: false, pack: false });
    S3.camPath(world, [
      { t: 0, p: [-4.2, 2.1, 12.5], l: [0.2, 2.6, -4], fov: 42 },
      { t: 1, p: [-3.0, 1.9, 10.6], l: [0.3, 3.1, -4], fov: 36 },
    ]);
    return world;
  }
  /* the Reichstag, 2 May 1945: on the roof above the burning city a Soviet soldier fixes the red flag
     to the parapet by the corner sculpture; a comrade holds his legs; the photographer crouches. */
  function reichstagWorld(seed) {
    const world = baseWorld({ fov: 38, far: 6000 });
    S3.sky(world, { time: 'dusk', seed, fog: 0.0017, fogColor: '#5a4032', sunDir: [-0.55, 0.22, -0.7], tz: -10, extent: 40, hemi: 0.85, skyCols: { top: '#1e1a20', mid: '#4a3028', hor: '#b86a34', cloud: '#3a2824', glow: '#ff7a2a', cloudAmt: 0.7 } });
    const stone = stoneMat('#8a8070', 0.4);
    const M = world.ruinM || (world.ruinM = W3.ruinMaterials());
    // the roof: a broad terrace, the balustraded parapet, the corner tower with its sculpture group
    add(world, W3.box(46, 1, 26, stone, 0, -0.5, -2)).receiveShadow = true;
    const par = add(world, W3.box(46, 0.5, 0.9, stone, 0, 1.25, -14.6));
    par.castShadow = par.receiveShadow = true;
    add(world, W3.box(46, 0.25, 1.1, stone, 0, 0.12, -14.6));
    for (let x = -22; x <= 22; x += 0.55) add(world, new T.Mesh(new T.CylinderGeometry(0.11, 0.14, 0.9, 8), stone)).position.set(x, 0.55, -14.6);
    // the corner tower block and its bronze group, blackened
    const tower = add(world, W3.box(9, 6, 9, stone, 12.5, 3, -10));
    tower.castShadow = tower.receiveShadow = true;
    const bronze = new T.MeshStandardMaterial({ color: '#2a2e2a', roughness: 0.5, metalness: 0.6 });
    const fig = (x, z, h, r) => {
      const c = add(world, new T.Mesh(new T.CapsuleGeometry(0.55, h, 4, 10), bronze));
      c.position.set(x, 6 + h / 2 + 0.6, z);
      c.rotation.z = r;
      c.castShadow = true;
    };
    fig(11, -12, 2.4, 0.2);
    fig(12.9, -12.6, 2.0, -0.15);
    fig(14.1, -11, 2.6, 0.05);
    add(world, W3.box(4.2, 1.2, 1.4, bronze, 12.5, 7.2, -8.4)).rotation.y = 0.3;
    // the burnt steel ribs of the great dome behind
    const steel = new T.MeshStandardMaterial({ color: '#1a1818', roughness: 0.6, metalness: 0.7 });
    const dome = new T.Group();
    for (let i = 0; i < 16; i++) {
      const rib = new T.Mesh(new T.TorusGeometry(15, 0.18, 4, 24, Math.PI / 2), steel);
      rib.rotation.y = (i / 16) * TAU;
      dome.add(rib);
    }
    for (const [y, r] of [[4, 14.5], [8, 12.6], [11.5, 9.4], [13.8, 5.4]]) {
      const ring = new T.Mesh(new T.TorusGeometry(r, 0.14, 4, 48), steel);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      dome.add(ring);
    }
    dome.add(W3.box(34, 8, 34, stone, 0, -4, 0));
    dome.position.set(-6, 8, 34);
    dome.traverse((m) => m.isMesh && (m.castShadow = true));
    world.scene.add(dome);
    // Berlin below: gutted blocks along the Spree and the Tiergarten, burning, under smoke
    const ground = add(world, new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: '#2e2a26', roughness: 1 })));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -32;
    for (let i = 0; i < 90; i++) {
      const x = (hh(i * 7) - 0.5) * 700, z = -50 - hh(i * 9) * 560;
      const sh = W3.ruinShell({ w: 18 + hh(i) * 22, d: 14 + hh(i * 3) * 12, floors: 3 + Math.floor(hh(i * 5) * 3), fh: 3.6, gh: 4.2, dmg: 0.45 + hh(i * 11) * 0.45, mat: hh(i * 13) < 0.6 ? 'plaster' : 'brick', tint: ['#8a847a', '#7a746a', '#948e84'][i % 3], parapet: 0.8, seed: seed + i }, seed + i);
      addShell(world, sh, new T.Matrix4().makeRotationY((hh(i * 17) - 0.5) * 0.3).setPosition(x, -32, z), M);
    }
    const fires = [], smokes = [];
    for (let i = 0; i < 14; i++) {
      const x = (hh(i * 3.3) - 0.5) * 600, z = -70 - hh(i * 4.4) * 460;
      fires.push({ x, y: -28, z, size: 8 + hh(i) * 8, inten: 1.1, wide: 2 });
      smokes.push({ x, y: -18, z, size: 30 + hh(i * 2) * 20, rise: 260, lit: 0.8, dark: 0.03, alpha: 0.8, life: 20 });
    }
    W3.fires(world, fires, { per: 12, power: 40, lights: 2 });
    W3.smoke(world, smokes, { per: 14, wind: [5, 0, -1] });
    // the flag bearer on the parapet, his comrade bracing him, the photographer at the edge
    const fp = flagPole(world, 'su', { x: -1.3, y: 1.5, z: -14.7, len: 3.4, fw: 1.6, fh: 1.05, a0: -0.42, a1: -0.2, t0: 0.05, t1: 0.6, poleCol: '#2a2016', wind: 1.5 });
    W3.people(world, 'su', 'stand', [
      { x: -1.1, z: -14.5, y: 1.5, heading: Math.PI + 0.2, speed: 0, grip: poleGrip(fp, 1.6, 1.1) },
      // the comrade on the roof bracing the bearer's legs
      { x: -0.85, z: -14.05, heading: Math.PI, speed: 0, grip: () => ({ L: [-1.3, 1.75, -14.5], R: [-0.95, 1.7, -14.5] }) },
    ], { rifle: false, pack: false });
    W3.people(world, 'su', 'kneel', [{ x: 2.2, z: -9.8, heading: -2.5, speed: 0 }], { rifle: false, pack: false });
    // over the photographer's shoulder: the flag, and the city falling away beneath the parapet
    S3.camPath(world, [
      { t: 0, p: [2.6, 2.7, -8.4], l: [-2.6, 0.2, -40], fov: 46 },
      { t: 1, p: [2.0, 2.5, -9.6], l: [-2.2, 0.8, -40], fov: 40 },
    ]);
    return world;
  }
  /* ------------------------------------------------------------------ flag raisings */
  function flagWorld(p, seed) {
    const world = baseWorld({ fov: 36 });
    const place = p.place || 'summit';
    const nation = p.flag || 'us';
    const M = S3.materials({});
    if (nation === 'pl') return cassinoWorld(seed);
    if (nation === 'fr') {
      // Strasbourg, 23 November 1944: the tricolour on the cathedral spire; Leclerc below
      S3.sky(world, { time: 'overcast', seed, fog: 0.004, sunDir: [0.4, 0.6, 0.3], tz: -40, extent: 60, hemi: 1.2 });
      const plaza = add(world, new T.Mesh(new T.PlaneGeometry(300, 300), S3.surfMat('setts', 0.5, { bump: 1.2, mat: { color: '#a8a49c', roughness: 0.8 } })));
      plaza.material.map.repeat.set(150, 150);
      plaza.material.bumpMap.repeat.set(150, 150);
      plaza.rotation.x = -Math.PI / 2;
      plaza.receiveShadow = true;
      const sand = stoneMat('#9a6a5a', 0.25);
      const cat = new T.Group();
      cat.add(W3.box(34, 40, 18, sand, 0, 20, 0));
      // west front with a rose window
      const rose = new T.Mesh(new T.CircleGeometry(4.2, 32), new T.MeshStandardMaterial({ color: '#1a1414', roughness: 0.5 }));
      rose.position.set(0, 30, 9.05);
      cat.add(rose);
      for (let i = 0; i < 16; i++) {
        const sp = W3.box(0.18, 8.2, 0.2, sand, 0, 30, 9.1);
        sp.rotation.z = (i / 16) * Math.PI;
        cat.add(sp);
      }
      for (let i = -3; i <= 3; i++) cat.add(W3.box(0.6, 22, 0.6, sand, i * 4.6, 11, 9.2));
      // buttresses and the three portals with pointed arches
      for (const x of [-16.5, -6.5, 6.5, 16.5]) cat.add(W3.box(2.2, 38, 3.4, sand, x, 19, 9.8));
      const arch = (w, h) => {
        const sh = new T.Shape();
        sh.moveTo(-w / 2, 0);
        sh.lineTo(-w / 2, h * 0.62);
        sh.quadraticCurveTo(-w / 2, h * 0.95, 0, h);
        sh.quadraticCurveTo(w / 2, h * 0.95, w / 2, h * 0.62);
        sh.lineTo(w / 2, 0);
        sh.closePath();
        return new T.ShapeGeometry(sh);
      };
      const dark = new T.MeshStandardMaterial({ color: '#141010', roughness: 0.8 });
      for (const [x, w, h] of [
        [0, 6, 12],
        [-11.5, 4.2, 9],
        [11.5, 4.2, 9],
      ]) {
        const d = new T.Mesh(arch(w, h), dark);
        d.position.set(x, 0, 9.3);
        cat.add(d);
        const g2 = new T.Mesh(arch(w + 1.6, h + 2.2), sand);
        g2.position.set(x, 0, 9.22);
        cat.add(g2);
      }
      // tall lancet windows above the portals
      for (const x of [-11.5, 11.5])
        for (const dx of [-1.2, 1.2]) {
          const wdw = new T.Mesh(arch(1.6, 9), dark);
          wdw.position.set(x + dx, 17, 9.25);
          cat.add(wdw);
        }
      // the free-standing tracery that makes the west front look like harp strings
      for (let x = -15.5; x <= 15.5; x += 0.55) cat.add(W3.box(0.07, 24, 0.07, sand, x, 26, 10.3));
      // the north tower, octagon and spire
      cat.add(W3.box(12, 26, 12, sand, -11, 53, 0));
      const oct = new T.Mesh(new T.CylinderGeometry(5, 5.4, 24, 8), sand);
      oct.position.set(-11, 78, 0);
      cat.add(oct);
      for (let i = 0; i < 4; i++) {
        const turret = new T.Mesh(new T.CylinderGeometry(1, 1, 30, 8), sand);
        turret.position.set(-11 + Math.cos((i / 4) * TAU + 0.78) * 6.2, 80, Math.sin((i / 4) * TAU + 0.78) * 6.2);
        cat.add(turret);
      }
      const spire = new T.Mesh(new T.CylinderGeometry(0.5, 5.2, 42, 8), sand);
      spire.position.set(-11, 111, 0);
      cat.add(spire);
      for (let i = 0; i < 18; i++) {
        const pin = new T.Mesh(new T.ConeGeometry(0.5, 2.6, 6), sand);
        const a = (i / 6) * TAU, y = 92 + Math.floor(i / 6) * 11;
        const r = 5.2 * (1 - (y - 90) / 45);
        pin.position.set(-11 + Math.cos(a) * r, y, Math.sin(a) * r);
        cat.add(pin);
      }
      cat.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
      cat.position.set(0, 0, -70);
      world.scene.add(cat);
      flagPole(world, 'fr', { x: -11, y: 132, z: -70, len: 7, fw: 5, fh: 3.2, a0: 0, a1: 0, slide: [1.5, 6.9, 0.1, 0.7], r: 0.08, windSpeed: 1, wind: 1.6 });
      // the old town round the square
      for (let i = 0; i < 8; i++) {
        const b = S3.building(M, { w: 11 + hh(i) * 6, floors: 3 + (i % 2), style: i % 3 ? 'plaster' : 'baroque', seed: seed + i * 7, tint: ['#d8ccb0', '#c8b098', '#bdb2a0', '#d0bca0'][i % 4], roofTint: '#6a3a2e', depth: 12 });
        const side = i < 4 ? -1 : 1;
        b.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        b.position.set(side * 30, 0, -10 - (i % 4) * 17 + (side > 0 ? -12 : 0));
        world.scene.add(b);
      }
      // Leclerc with his cane, looking up
      if (W3.cast) W3.cast(world, [{ id: 'leclerc', x: 1.6, z: 8.2, heading: Math.PI + 0.3, pose: 'lookup' }]);
      const cane = add(world, new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.9, 6), new T.MeshStandardMaterial({ color: '#2a1c10', roughness: 0.5 })));
      cane.position.set(1.95, 0.45, 7.9);
      cane.rotation.z = 0.15;
      S3.camPath(world, [
        { t: 0, p: [3.4, 1.5, 12.5], l: [-4, 12, -70], fov: 44 },
        { t: 0.45, p: [3.2, 1.4, 12], l: [-7, 40, -70], fov: 42 },
        { t: 1, p: [3.0, 1.3, 11.5], l: [-10.5, 100, -70], fov: 36 },
      ]);
      return world;
    }
    if (nation === 'su') return reichstagWorld(seed);
    if (place === 'square') {
      // Seoul, 9 September 1945: the Japanese flag comes down in front of the Government-General building
      S3.sky(world, { time: 'overcast', seed, fog: 0.006, sunDir: [0.4, 0.6, 0.5], tz: -30, extent: 60, hemi: 1.2 });
      const plaza = add(world, new T.Mesh(new T.PlaneGeometry(400, 400), S3.surfMat('flags', 0.25, { bump: 0.6, mat: { color: '#b0aca4', roughness: 0.85 } })));
      plaza.material.map.repeat.set(100, 100);
      plaza.rotation.x = -Math.PI / 2;
      plaza.receiveShadow = true;
      const gg = S3.building(M, { w: 110, floors: 4, style: 'stalin', seed, tint: '#c8c4b8', trimTint: '#d8d4ca', roofTint: '#3a3a3a', depth: 30, bays: 26, gh: 7, sh: 5 });
      gg.position.set(-55, 0, -95);
      world.scene.add(gg);
      const stone = stoneMat('#c8c4b8', 0.2);
      add(world, W3.box(26, 10, 26, stone, 0, 32, -110)).castShadow = true;
      const dome = add(world, new T.Mesh(new T.SphereGeometry(12, 32, 16, 0, TAU, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: '#5a6a62', roughness: 0.5, metalness: 0.3 })));
      dome.position.set(0, 37, -110);
      dome.castShadow = true;
      // the pole: the Japanese flag slides down, then the Stars and Stripes go up
      const mast = add(world, new T.Mesh(new T.CylinderGeometry(0.1, 0.16, 22, 10), new T.MeshStandardMaterial({ color: '#d8d8d4', roughness: 0.4, metalness: 0.4 })));
      mast.position.set(0, 11, -40);
      mast.castShadow = true;
      flagPole(world, 'jp', { x: 0.1, y: 0, z: -40, len: 22, r: 0.001, fw: 3.4, fh: 2.3, slide: [21.8, 2.5, 0.05, 0.42], hideAfter: 0.46, wind: 1.2 });
      flagPole(world, 'us', { x: 0.1, y: 0, z: -40, len: 22, r: 0.001, fw: 3.6, fh: 2.3, slide: [-3, 21.8, 0.5, 0.95], wind: 1.2 });
      W3.people(world, 'us', 'reach', [{ x: 0.9, z: -39.4, heading: -1.6, speed: 0 }], { rifle: false, pack: false });
      W3.people(world, 'us', 'stand', [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: -9 + i * 1.3, z: -33, heading: Math.PI, speed: 0 })), { rifle: true, pack: false });
      W3.people(world, 'jp', 'stand', [0, 1, 2, 3, 4, 5].map((i) => ({ x: 6 + i * 1.2, z: -34, heading: Math.PI + 0.3, speed: 0 })), { rifle: false, pack: false });
      const white = S3.civVariants(seed, 6, { pose: 'stand', still: true, women: 0.4, coats: ['#d8d4c8', '#cfcabc', '#c4bfb2', '#3a3632'], menHats: ['fedora', null, null], womenHats: [null] });
      const on = [];
      for (let i = 0; i < 140; i++) on.push({ x: (hh(i) - 0.5) * 60, z: -12 - hh(i * 3) * 6, heading: Math.PI + (hh(i * 5) - 0.5) * 0.4, speed: 0, v: i % 6 });
      S3.crowdOn(world, white, on);
      S3.camPath(world, [
        { t: 0, p: [14, 4.5, 2], l: [0, 12, -60], fov: 42 },
        { t: 1, p: [10, 3.2, -6], l: [0, 13, -60], fov: 38 },
      ]);
      return world;
    }
    // Iwo Jima, 23 February 1945: six Marines plant a long pipe on the summit of Suribachi
    S3.sky(world, { time: 'overcast', seed, fog: 0.004, fogColor: '#9aa2a8', sunDir: [0.6, 0.5, 0.4], tz: -2, extent: 25, hemi: 1.3, skyCols: { top: '#5a6470', mid: '#8a929a', hor: '#b8bec2', cloud: '#7a828a' } });
    const ash = add(world, new T.Mesh(new T.PlaneGeometry(200, 200, 60, 60), new T.MeshStandardMaterial({ color: '#4a4540', roughness: 1 })));
    const ap = ash.geometry.attributes.position;
    for (let i = 0; i < ap.count; i++) {
      const x = ap.getX(i), y = ap.getY(i);
      const r = Math.hypot(x, y);
      ap.setZ(i, -Math.max(0, r - 12) * 0.9 + (W3.fbm(x * 0.2, y * 0.2, 3) - 0.5) * 1.6 * Math.min(1, Math.max(0, r - 5) / 8) - 0.05);
    }
    ash.geometry.computeVertexNormals();
    ash.rotation.x = -Math.PI / 2;
    ash.receiveShadow = true;
    const sea = add(world, new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: '#3a4448', roughness: 0.2, metalness: 0.2 })));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -160;
    for (let i = 0; i < 14; i++) {
      const sh = add(world, W3.box(40 + hh(i) * 60, 6, 8, new T.MeshStandardMaterial({ color: '#2a2e32', roughness: 0.8 }), -400 + hh(i * 3) * 900, -156, -600 - hh(i * 5) * 900));
      sh.rotation.y = hh(i * 7);
    }
    const rocks = new T.InstancedMesh(new T.DodecahedronGeometry(0.5, 0), new T.MeshStandardMaterial({ color: '#3a3632', roughness: 1, flatShading: true }), 120);
    for (let i = 0; i < 120; i++) rocks.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3((hh(i) - 0.5) * 24, 0, (hh(i * 3) - 0.5) * 24), new T.Quaternion().setFromEuler(new T.Euler(hh(i) * 3, hh(i * 2) * 3, 0)), new T.Vector3(0.5 + hh(i * 5) * 1.4, 0.4 + hh(i * 7), 0.6 + hh(i * 9))));
    rocks.castShadow = rocks.receiveShadow = true;
    add(world, rocks);
    const fp = flagPole(world, 'us', { x: 0.6, y: 0, z: -1.2, len: 6.4, r: 0.045, fw: 1.5, fh: 0.95, a0: 0.95, a1: 0.28, t0: 0.08, t1: 0.9, poleCol: '#2a2a28', metal: true, wind: 1.8, windSpeed: 1.6, ry: -0.2 });
    const mar = [
      [-0.3, -0.4, 0.95],
      [0.5, -0.8, 0.8],
      [1.2, -1.3, 0.6],
      [-1.0, 0.2, 1.1],
      [0.0, 0.6, 1.2],
      [1.8, -0.2, 0.5],
    ].map(([x, z, h2], i) => ({ x, z, heading: -Math.PI / 2 + 0.4 + (h2 - 0.8) * 0.3, speed: 0, grip: poleGrip(fp, 0.7 + i * 0.36, 0.45 + i * 0.36) }));
    W3.people(world, 'us', 'advance', mar, { rifle: false, pack: true });
    S3.camPath(world, [
      { t: 0, p: [3.2, 1.2, 9.5], l: [-0.6, 2.4, -1.2], fov: 40 },
      { t: 1, p: [2.8, 1.05, 8.2], l: [-0.4, 3.0, -1.2], fov: 36 },
    ]);
    return world;
  }
  const flatFlag = K.__flatFlag || K.flag;
  K.__flatFlag = flatFlag;
  K.flag = function (scene, film) {
    if (!use3D()) return flatFlag(scene, film);
    const p = scene.params || {};
    const seed = NF.seedOf(film.id + 'flag' + (p.flag || '') + (p.place || ''));
    const key = 'flag|' + film.id + '|' + seed;
    return {
      minDur: 7,
      grade: { sat: 0.66, contrast: 1.12, bloom: 0.45, thresh: 0.72, exposure: 1.0 },
      cam: () => ({}),
      post: () => ({ flash: 0 }),
      draw: (S, t, info) => {
        const world = W3.cached(key, () => flagWorld(p, seed));
        world.dur = info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
      },
    };
  };
  /* ------------------------------------------------------------------ trains */
  function wheel(r, w, mat, rim) {
    const g = new T.Group();
    const disc = new T.Mesh(new T.CylinderGeometry(r, r, w, 24), mat);
    disc.rotation.x = Math.PI / 2;
    g.add(disc);
    if (rim) {
      const ring = new T.Mesh(new T.TorusGeometry(r * 0.96, r * 0.07, 6, 24), rim);
      ring.position.z = w * 0.52;
      g.add(ring);
      for (let i = 0; i < 10; i++) {
        const sp = new T.Mesh(new T.BoxGeometry(r * 0.08, r * 1.8, 0.02), rim);
        sp.rotation.z = (i / 10) * Math.PI;
        sp.position.z = w * 0.52;
        g.add(sp);
      }
    }
    g.traverse((m) => m.isMesh && (m.castShadow = true));
    return g;
  }
  /* a steam locomotive and tender, front toward +x; returns the group and its spinning wheels */
  function locomotive(o = {}) {
    const g = new T.Group();
    const black = new T.MeshPhysicalMaterial({ color: '#141414', roughness: 0.45, metalness: 0.3, clearcoat: 0.3 });
    const red = new T.MeshStandardMaterial({ color: o.frameCol || '#5a1612', roughness: 0.6 });
    const steel = new T.MeshStandardMaterial({ color: '#8a8a88', roughness: 0.3, metalness: 0.9 });
    const addm = (m) => (g.add(m), (m.castShadow = m.receiveShadow = true), m);
    const cyl = (r0, r1, h, mat, x, y, z, rx, rz) => {
      const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 24), mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      if (rz) m.rotation.z = rz;
      return addm(m);
    };
    cyl(0.86, 0.86, 5.4, black, 2.3, 2.45, 0, 0, Math.PI / 2);
    cyl(0.92, 0.92, 1.1, black, 5.45, 2.45, 0, 0, Math.PI / 2);
    const door = cyl(0.78, 0.78, 0.06, black, 6.02, 2.45, 0, 0, Math.PI / 2);
    void door;
    cyl(0.26, 0.3, 0.9, black, 5.3, 3.65, 0);
    cyl(0.36, 0.38, 0.5, black, 2.6, 3.45, 0);
    addm(new T.Mesh(new T.SphereGeometry(0.36, 16, 8, 0, TAU, 0, Math.PI / 2), black)).position.set(2.6, 3.7, 0);
    cyl(0.3, 0.32, 0.45, black, 3.9, 3.4, 0);
    addm(W3.box(7.6, 0.35, 1.9, red, 1.9, 1.35, 0));
    for (const s of [-1, 1]) {
      addm(W3.box(6.4, 0.06, 0.35, black, 2.4, 1.72, s * 1.15));
      cyl(0.32, 0.32, 1.3, black, 5.1, 1.2, s * 1.0, 0, Math.PI / 2);
    }
    // cab
    addm(W3.box(2.3, 2.3, 2.9, black, -0.7, 2.95, 0, 0.05));
    addm(W3.box(2.6, 0.12, 3.1, black, -0.7, 4.15, 0));
    for (const s of [-1, 1]) {
      const wnd = addm(new T.Mesh(new T.PlaneGeometry(0.8, 0.7), new T.MeshStandardMaterial({ color: '#0a0c0e', roughness: 0.1 })));
      wnd.position.set(-0.4, 3.35, s * 1.46);
      if (s < 0) wnd.rotation.y = Math.PI;
    }
    // buffers and the front beam
    addm(W3.box(0.2, 0.45, 2.7, red, 5.9, 1.2, 0));
    for (const s of [-1, 1]) cyl(0.16, 0.16, 0.5, steel, 6.2, 1.25, s * 0.9, 0, Math.PI / 2);
    // wheels: three drivers a side, a leading pair
    const spin = [];
    const wm = new T.MeshStandardMaterial({ color: '#141414', roughness: 0.6, metalness: 0.4 });
    for (const s of [-1, 1]) {
      for (const x of [0.3, 1.95, 3.6]) {
        const wh = wheel(0.8, 0.14, wm, red);
        wh.position.set(x, 0.8, s * 0.8);
        if (s < 0) wh.rotation.y = Math.PI;
        g.add(wh);
        spin.push({ m: wh, r: 0.8, s });
      }
      for (const x of [5.0, 5.9]) {
        const wh = wheel(0.45, 0.12, wm, red);
        wh.position.set(x, 0.45, s * 0.8);
        if (s < 0) wh.rotation.y = Math.PI;
        g.add(wh);
        spin.push({ m: wh, r: 0.45, s });
      }
      addm(W3.box(3.5, 0.12, 0.06, steel, 1.95, 0.8, s * 0.95));
    }
    // tender with its coal
    const td = new T.Group();
    td.add(W3.box(5.4, 2.4, 2.9, black, 0, 2.2, 0, 0.06));
    const coal = new T.Mesh(new T.IcosahedronGeometry(1.2, 1), new T.MeshStandardMaterial({ color: '#0c0c0c', roughness: 0.9, flatShading: true }));
    coal.scale.set(1.9, 0.45, 1.1);
    coal.position.set(1, 3.4, 0);
    td.add(coal);
    td.add(W3.box(5.8, 0.3, 2.0, red, 0, 0.95, 0));
    for (const s of [-1, 1])
      for (const x of [-1.8, 0, 1.8]) {
        const wh = wheel(0.5, 0.12, wm, red);
        wh.position.set(x, 0.5, s * 0.8);
        if (s < 0) wh.rotation.y = Math.PI;
        td.add(wh);
        spin.push({ m: wh, r: 0.5, s, parent: td });
      }
    td.position.x = -4.7;
    td.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    g.add(td);
    g.userData.spin = spin;
    g.userData.length = 12.2;
    g.userData.chimney = [5.3, 4.1, 0];
    return g;
  }
  /* what hangs under a carriage body: the underframe and its solebars, queen-post truss rods,
     battery and brake boxes, the steps at the doors and the buffers at each end */
  function underframe(g, L, y0, dark) {
    const addm = (m) => (g.add(m), (m.castShadow = m.receiveShadow = true), m);
    addm(W3.box(L - 0.2, 0.32, 2.5, dark, 0, y0 - 0.16, 0));
    for (const s of [-1, 1]) {
      addm(W3.box(L, 0.22, 0.12, dark, 0, y0 - 0.12, s * 1.3));
      // truss rods sagging between the bogies
      const span = L - 6.2;
      for (const z of [s * 0.9]) {
        const a = W3.box(span / 2 + 0.2, 0.05, 0.05, dark, -span / 4, y0 - 0.55, z);
        a.rotation.z = -0.1;
        addm(a);
        const b = W3.box(span / 2 + 0.2, 0.05, 0.05, dark, span / 4, y0 - 0.55, z);
        b.rotation.z = 0.1;
        addm(b);
      }
      // steps under the end doors
      for (const x of [-L / 2 + 0.6, L / 2 - 0.6]) {
        addm(W3.box(0.7, 0.05, 0.3, dark, x, y0 - 0.55, s * 1.42));
        addm(W3.box(0.05, 0.5, 0.3, dark, x - 0.33, y0 - 0.3, s * 1.42));
        addm(W3.box(0.05, 0.5, 0.3, dark, x + 0.33, y0 - 0.3, s * 1.42));
      }
    }
    // battery and brake-gear boxes between the bogies
    for (const [x, w] of [[-2.2, 1.6], [0.4, 1.1], [2.6, 1.4]]) addm(W3.box(w, 0.5, 1.4, dark, x, y0 - 0.55, 0));
    // buffers and headstocks
    for (const e of [-1, 1]) {
      addm(W3.box(0.2, 0.4, 2.7, dark, e * (L / 2 + 0.05), y0 - 0.25, 0));
      for (const z of [-0.85, 0.85]) {
        const bf = addm(new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.45, 12), dark));
        bf.rotation.z = Math.PI / 2;
        bf.position.set(e * (L / 2 + 0.3), y0 - 0.3, z);
      }
    }
  }
  function wagonLits(o = {}) {
    // the Compagnie Internationale des Wagons-Lits dining car: varnished teak, gold letters
    const g = new T.Group();
    const L = 19;
    const teak = new T.MeshPhysicalMaterial({ color: '#3e2416', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 });
    const roofM = new T.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.7 });
    const dark = new T.MeshStandardMaterial({ color: '#141414', roughness: 0.6, metalness: 0.4 });
    const addm = (m) => (g.add(m), (m.castShadow = m.receiveShadow = true), m);
    addm(W3.box(L, 2.7, 2.9, teak, 0, 2.55, 0, 0.05));
    addm(W3.box(L + 0.3, 0.35, 3.1, roofM, 0, 4.05, 0, 0.15));
    addm(W3.box(L - 4, 0.45, 1.6, roofM, 0, 4.4, 0));
    const lc = S3.mk(2048, 128), lg = lc.getContext('2d');
    lg.fillStyle = '#3e2416';
    lg.fillRect(0, 0, 2048, 128);
    lg.fillStyle = '#c8a050';
    lg.font = '600 58px "Source Serif 4", Georgia, serif';
    lg.textAlign = 'center';
    lg.textBaseline = 'middle';
    lg.fillText('COMPAGNIE INTERNATIONALE DES WAGONS-LITS', 1024, 66);
    const lt = new T.CanvasTexture(lc);
    lt.colorSpace = T.SRGBColorSpace;
    for (const s of [-1, 1]) {
      const band = new T.Mesh(new T.PlaneGeometry(L * 0.8, 0.32), new T.MeshStandardMaterial({ map: lt, roughness: 0.4 }));
      band.position.set(0, 3.62, s * 1.46);
      if (s < 0) band.rotation.y = Math.PI;
      g.add(band);
      for (let i = 0; i < 9; i++) {
        const wnd = new T.Mesh(new T.PlaneGeometry(1.3, 1.0), new T.MeshStandardMaterial({ color: '#1a1a1c', roughness: 0.05, metalness: 0.2, emissive: o.lit ? '#6a4a2a' : '#000000', emissiveIntensity: 0.6 }));
        wnd.position.set(-L / 2 + 2.2 + i * 1.8, 2.9, s * 1.46);
        if (s < 0) wnd.rotation.y = Math.PI;
        g.add(wnd);
      }
    }
    for (const x of [-L / 2 + 2.6, L / 2 - 2.6]) {
      addm(W3.box(2.6, 0.7, 2.2, dark, x, 0.75, 0));
      for (const s of [-1, 1]) for (const dx of [-0.8, 0.8]) {
        const wh = wheel(0.46, 0.12, dark);
        wh.position.set(x + dx, 0.46, s * 0.8);
        g.add(wh);
      }
    }
    underframe(g, L, 1.2, dark);
    g.userData.length = L;
    return g;
  }
  function coach(o = {}) {
    const g = new T.Group();
    const L = o.len || 20;
    const paint = new T.MeshPhysicalMaterial({ color: o.color || '#1c2a22', roughness: 0.4, clearcoat: 0.5, emissive: o.bounce || '#000000' });
    const roofM = new T.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.7 });
    const dark = new T.MeshStandardMaterial({ color: '#141414', roughness: 0.6, metalness: 0.4 });
    const addm = (m) => (g.add(m), (m.castShadow = m.receiveShadow = true), m);
    addm(W3.box(L, 2.7, 2.9, paint, 0, 2.55, 0, 0.05));
    addm(W3.box(L + 0.3, 0.35, 3.1, roofM, 0, 4.05, 0, 0.15));
    for (const s of [-1, 1])
      for (let i = 0; i < 10; i++) {
        const wnd = new T.Mesh(new T.PlaneGeometry(1.1, 0.95), new T.MeshStandardMaterial({ color: '#16181a', roughness: 0.05, metalness: 0.2 }));
        wnd.position.set(-L / 2 + 1.8 + i * 1.8, 2.95, s * 1.46);
        if (s < 0) wnd.rotation.y = Math.PI;
        g.add(wnd);
      }
    for (const x of [-L / 2 + 2.6, L / 2 - 2.6]) {
      addm(W3.box(2.6, 0.7, 2.2, dark, x, 0.75, 0));
      for (const s of [-1, 1]) for (const dx of [-0.8, 0.8]) {
        const wh = wheel(0.46, 0.12, dark);
        wh.position.set(x + dx, 0.46, s * 0.8);
        g.add(wh);
      }
    }
    underframe(g, L, 1.2, dark);
    g.userData.length = L;
    return g;
  }
  /* a two-axle goods wagon (the Soviet 'teplushka', with its stove pipe); the door can slide */
  function wagon(o = {}) {
    const g = new T.Group();
    const L = 7.5;
    const wood = S3.surfMat('wood', 0.9, { bump: 1, mat: { color: o.color || '#4a2a1e', roughness: 0.9 } });
    const dark = new T.MeshStandardMaterial({ color: '#141414', roughness: 0.7, metalness: 0.3 });
    const addm = (m) => (g.add(m), (m.castShadow = m.receiveShadow = true), m);
    addm(W3.box(L, 2.4, 2.8, wood, 0, 2.2, 0));
    const roof = addm(new T.Mesh(new T.CylinderGeometry(3, 3, L + 0.2, 20, 1, true, Math.PI / 2 - 0.5, 1.0), new T.MeshStandardMaterial({ color: o.snow ? '#d8dade' : '#2a2624', roughness: 0.9, side: T.DoubleSide })));
    roof.rotation.z = Math.PI / 2;
    roof.position.set(0, 0.85, 0);
    roof.scale.set(1, 1, 1);
    addm(W3.box(L + 0.4, 0.3, 2.4, dark, 0, 0.9, 0));
    for (const s of [-1, 1]) {
      for (const x of [-2.2, 2.2]) {
        const wh = wheel(0.48, 0.12, dark);
        wh.position.set(x, 0.48, s * 0.78);
        g.add(wh);
      }
      const win = addm(W3.box(0.5, 0.35, 0.06, dark, 2.4, 3.0, s * 1.42));
      void win;
    }
    const pipe = addm(new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.8, 8), dark));
    pipe.position.set(-2.4, 4.0, 0.6);
    const door = addm(W3.box(1.9, 2.0, 0.08, wood, 0, 2.05, 1.46));
    g.userData.door = door;
    g.userData.length = L;
    return g;
  }
  function track(world, x0, x1, o = {}) {
    const len = x1 - x0, z0 = o.z || 0;
    const bal = add(world, new T.Mesh(new T.BoxGeometry(len, 0.3, 4.2), new T.MeshStandardMaterial({ color: o.snow ? '#c8ccd0' : '#6a645a', roughness: 1 })));
    bal.position.set((x0 + x1) / 2, 0.02, z0);
    bal.receiveShadow = true;
    const n = Math.floor(len / 0.7);
    const sl = new T.InstancedMesh(new T.BoxGeometry(0.24, 0.16, 2.6), new T.MeshStandardMaterial({ color: '#3a2c20', roughness: 1 }), n);
    for (let i = 0; i < n; i++) sl.setMatrixAt(i, new T.Matrix4().makeTranslation(x0 + i * 0.7, 0.2, z0));
    sl.receiveShadow = true;
    add(world, sl);
    for (const s of [-1, 1]) {
      const r = add(world, new T.Mesh(new T.BoxGeometry(len, 0.14, 0.08), new T.MeshStandardMaterial({ color: '#7a7a78', roughness: 0.35, metalness: 0.9 })));
      r.position.set((x0 + x1) / 2, 0.35, z0 + s * 0.72);
    }
  }
  function steamPuffs(world, src, o = {}) {
    W3.particles(world, {
      count: 60,
      tex: 'puff',
      order: 10,
      fn: (i, t, out) => {
        const p = src(t);
        const life = 6;
        const ph = ((t * (o.rate || 1) + hh(i) * life) % life) / life;
        out.x = p[0] - ph * (o.drift || 4) + (hh(i * 3) - 0.5) * 1.2 * ph;
        out.y = p[1] + ph * (o.rise || 7);
        out.z = p[2] + (hh(i * 5) - 0.5) * 2 * ph;
        out.w = out.h = 0.8 + ph * 5;
        const v = o.dark ? 0.2 : 0.75;
        out.r = out.g = v;
        out.b = v * 1.03;
        out.a = Math.sin(Math.PI * Math.min(1, ph * 1.4)) * (o.alpha || 0.5);
        out.rot = i + ph;
      },
    });
  }
  /* a goods wagon of the deportation trains: planked sides, iron straps, a barred vent high up, the
     sliding door open on a black interior, snow lying on the curved roof */
  function goodsWagon(o = {}) {
    const g = new T.Group();
    const L = 7.6;
    const wood = S3.surfMat('wood', 0.7, { bump: 1.4, mat: { color: o.color || '#5a3424', roughness: 0.9 } });
    const iron = new T.MeshStandardMaterial({ color: '#141312', roughness: 0.6, metalness: 0.5 });
    const snowM = new T.MeshStandardMaterial({ color: '#dfe4ea', roughness: 0.85 });
    const inside = new T.MeshStandardMaterial({ color: '#060504', roughness: 1 });
    const addm = (m) => (g.add(m), (m.castShadow = m.receiveShadow = true), m);
    // body with the door opening cut out of the near side
    const dw = 1.9, bh = 2.4, by = 2.25;
    addm(W3.box(L, bh, 0.08, wood, 0, by, -1.36));
    for (const s of [-1, 1]) addm(W3.box((L - dw) / 2, bh, 0.08, wood, s * (dw / 2 + (L - dw) / 4), by, 1.36));
    addm(W3.box(dw, 0.25, 0.08, wood, 0, by + bh / 2 - 0.125, 1.36));
    for (const s of [-1, 1]) addm(W3.box(0.08, bh, 2.8, wood, s * (L / 2 - 0.04), by, 0));
    addm(W3.box(L - 0.1, 0.08, 2.7, wood, 0, by - bh / 2 + 0.04, 0));
    addm(W3.box(dw - 0.02, bh - 0.3, 0.05, inside, 0, by - 0.12, 1.1));
    // roof and the snow on it
    // (the arc of a cylinder laid along x: theta runs from +z, so the crown sits at a quarter turn)
    const roof = addm(new T.Mesh(new T.CylinderGeometry(3.2, 3.2, L + 0.3, 24, 1, true, Math.PI / 2 - 0.47, 0.94), new T.MeshStandardMaterial({ color: '#2a2624', roughness: 0.9, side: T.DoubleSide })));
    roof.rotation.z = Math.PI / 2;
    roof.position.set(0, by + bh / 2 - 3.2 * Math.cos(0.47) + 0.02, 0);
    const snow = addm(new T.Mesh(new T.CylinderGeometry(3.24, 3.24, L + 0.2, 24, 1, true, Math.PI / 2 - 0.4, 0.8), snowM));
    snow.rotation.z = Math.PI / 2;
    snow.position.copy(roof.position);
    // iron corner straps, the diagonal braces, the door rail
    for (const s of [-1, 1]) {
      addm(W3.box(0.1, bh, 0.1, iron, s * (L / 2 - 0.05), by, 1.4));
      addm(W3.box(0.1, bh, 0.1, iron, s * (L / 2 - 0.05), by, -1.4));
      const br = addm(W3.box(0.07, 2.9, 0.04, iron, s * (L / 2 - 1.55), by, 1.42));
      br.rotation.z = s * 0.62;
    }
    addm(W3.box(L - 0.4, 0.07, 0.07, iron, 0, by + bh / 2 - 0.08, 1.45));
    addm(W3.box(L - 0.4, 0.07, 0.07, iron, 0, by - bh / 2 + 0.1, 1.45));
    // the sliding door, pushed back along the rail; it closes late in the shot
    const door = addm(W3.box(dw + 0.1, bh - 0.12, 0.07, wood, dw + 0.25, by, 1.5));
    for (const dx of [-0.6, 0, 0.6]) {
      const st = W3.box(0.06, bh - 0.2, 0.03, iron, dx, 0, 0.05);
      door.add(st);
    }
    // the small barred vent near the roof
    for (const s of [-1, 1]) {
      addm(W3.box(0.55, 0.32, 0.1, inside, s * 2.5, by + 0.72, 1.36));
      for (let k = 0; k < 4; k++) addm(W3.box(0.025, 0.34, 0.03, iron, s * 2.5 - 0.2 + k * 0.13, by + 0.72, 1.42));
    }
    // chassis, axle boxes, wheels, buffers
    addm(W3.box(L + 0.3, 0.3, 2.2, iron, 0, 0.95, 0));
    for (const s of [-1, 1]) {
      for (const x of [-2.1, 2.1]) {
        const wh = wheel(0.5, 0.12, iron);
        wh.position.set(x, 0.5, s * 0.8);
        g.add(wh);
        addm(W3.box(0.35, 0.3, 0.18, iron, x, 0.65, s * 0.98));
      }
      for (const z of [-0.85, 0.85]) {
        const bf = addm(new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.4, 12), iron));
        bf.rotation.z = Math.PI / 2;
        bf.position.set(s * (L / 2 + 0.3), 1.0, z);
      }
    }
    // the stove pipe of a 'teplushka'
    const pipe = addm(new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.7, 8), iron));
    pipe.position.set(-2.6, by + bh / 2 + 0.55, -0.6);
    g.userData.door = door;
    g.userData.doorOpen = dw + 0.25;
    g.userData.length = L;
    return g;
  }
  /* Soviet-occupied Poland, 10 February 1940, before dawn: a snowbound halt, a line of goods wagons
     receding into the dark, lamps and lanterns, NKVD guards, families with bundles climbing in */
  function deportationWorld(info) {
    const world = baseWorld({ fov: 40, far: 3000 });
    const seed = info.seed;
    W3.skyDome(world, 'night', { top: '#0a1120', mid: '#1c2a42', hor: '#3e5070', cloud: '#1a2436', cloudAmt: 0.7, seed: seed % 97, horizonFog: '#2a3850', horizonFogAmt: 0.7, horizonFogH: 0.1 });
    world.scene.background = null;
    world.scene.fog = new T.FogExp2(new T.Color('#1a2232'), 0.022);
    world.hemi.color.set('#6a7c9c');
    world.hemi.groundColor.set('#1a1e26');
    world.hemi.intensity = 0.55;
    const moon = world.sun([-0.4, 0.55, 0.5], '#9ab0d8', 0.35, { shadows: true, extent: 40, tx: -8, tz: 0, map: 2048 });
    moon.shadow.normalBias = 0.05;
    W3.precip(world, { kind: 'snow', count: 2600, box: 36, wind: 0.5 });
    // snow over everything, trodden into ruts where the people have walked
    W3.field(world, { kind: 'snow', cx: 0, cz: 0, sx: 300, sf: 400, sn: 120, seg: 170, amp: 0.3, drifts: 0.6, roads: [{ pts: [[20, 18], [6, 8], [-10, 3.5], [-40, 3.2]], w: 7 }] });
    track(world, -130, 60, { snow: true });
    // the platform edge: a low kerb of stones half buried
    const kerb = add(world, W3.box(90, 0.35, 0.6, new T.MeshStandardMaterial({ color: '#4a4a4e', roughness: 1 }), -20, 0.15, 3.1));
    kerb.receiveShadow = true;
    const loco = locomotive();
    loco.position.set(30, 0.35, 0);
    world.scene.add(loco);
    const wagons = [];
    for (let i = 0; i < 12; i++) {
      const w = goodsWagon({ color: ['#5a3424', '#4a2c20', '#5e3a28', '#523020'][i % 4] });
      w.position.set(17 - i * 8.3, 0.35, 0);
      world.scene.add(w);
      wagons.push(w);
    }
    steamPuffs(world, () => [loco.position.x + 5.3, 4.2, 0], { rate: 0.4, drift: 1.5, rise: 6, alpha: 0.3 });
    // steam leaking round the wheels, white in the lamplight
    steamPuffs(world, () => [loco.position.x + 3, 0.8, 1.2], { rate: 0.6, drift: -2, rise: 1.5, alpha: 0.22 });
    // the station house: timber, a pitched roof, one lit window
    const wall = S3.surfMat('wood', 0.5, { bump: 1, mat: { color: '#4a3a2e', roughness: 0.9 } });
    const house = new T.Group();
    house.add(W3.box(12, 4.2, 7, wall, 0, 2.1, 0));
    const rf = new T.Mesh(new T.CylinderGeometry(0.01, 5.2, 2.6, 4, 1), new T.MeshStandardMaterial({ color: '#dfe4ea', roughness: 0.85 }));
    rf.rotation.y = Math.PI / 4;
    rf.scale.set(1.6, 1, 0.95);
    rf.position.y = 5.5;
    house.add(rf);
    const win = new T.Mesh(new T.PlaneGeometry(1.1, 1.3), new T.MeshBasicMaterial({ color: '#e0a860' }));
    win.position.set(-2.5, 2.3, -3.52);
    win.rotation.y = Math.PI;
    house.add(win);
    const win2 = win.clone();
    win2.position.x = 1.5;
    win2.material = new T.MeshBasicMaterial({ color: '#6a4a30' });
    house.add(win2);
    // the gable end toward the tracks: two lit windows, a door with a lamp over it
    for (const [z, lit] of [[-1.6, '#e8b068'], [1.8, '#c88a50']]) {
      const w = new T.Mesh(new T.PlaneGeometry(1.0, 1.25), new T.MeshBasicMaterial({ color: lit }));
      w.position.set(6.02, 2.3, z);
      w.rotation.y = Math.PI / 2;
      house.add(w);
      for (const dy of [-0.2, 0.2]) house.add(W3.box(0.04, 0.05, 1.02, new T.MeshStandardMaterial({ color: '#141210' }), 6.04, 2.3 + dy, z));
      house.add(W3.box(0.04, 1.27, 0.05, new T.MeshStandardMaterial({ color: '#141210' }), 6.04, 2.3, z));
    }
    const door = new T.Mesh(new T.PlaneGeometry(1.1, 2.2), new T.MeshStandardMaterial({ color: '#2a1e16', roughness: 0.8 }));
    door.position.set(6.02, 1.1, 0.1);
    door.rotation.y = Math.PI / 2;
    house.add(door);
    house.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    house.position.set(-14, 0, 13);
    const dl = new T.PointLight('#ffb070', 14, 12, 2);
    dl.position.set(-7.4, 2.9, 13.1);
    world.scene.add(dl);
    for (const z of [11.4, 14.8]) {
      const wl2 = new T.PointLight('#ffb070', 5, 8, 2);
      wl2.position.set(-7.2, 2.3, z);
      world.scene.add(wl2);
    }
    world.scene.add(house);
    const wl = new T.PointLight('#ffb070', 30, 18, 2);
    wl.position.set(-16.5, 2.4, 8.8);
    world.scene.add(wl);
    // lamps on poles along the platform
    const lamps = [];
    const poleM = new T.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.6, metalness: 0.4 });
    for (const x of [12, -4, -20, -36, -52]) {
      add(world, W3.box(0.14, 5.2, 0.14, poleM, x, 2.6, 4.2)).castShadow = true;
      add(world, W3.box(0.8, 0.08, 0.08, poleM, x, 5.1, 3.9));
      lamps.push({ x, y: 4.9, z: 3.6 });
    }
    S3.lampLights(world, lamps, [8, 1.7, 9], { count: 4, power: 55, glow: 0.8, color: '#ffc27a' });
    // lanterns carried across the yard by the guards
    const lan = [];
    for (let i = 0; i < 3; i++) {
      const L = new T.PointLight('#ffc27a', 7, 12, 2);
      world.scene.add(L);
      lan.push(L);
    }
    W3.particles(world, {
      count: 3,
      tex: 'glow',
      additive: true,
      order: 14,
      fn: (i, t, out) => {
        const p = lan[i].position;
        out.x = p.x;
        out.y = p.y;
        out.z = p.z;
        out.w = out.h = 1.0;
        out.r = 1;
        out.g = 0.72;
        out.b = 0.38;
        out.a = 1;
      },
    });
    // families with their bundles, walking in from the sledges to the open doors
    const V = S3.civVariants(seed, 8, { pose: 'suitcase', women: 0.55, womenHats: ['headscarf', 'headscarf'], menHats: ['ushanka', 'flatcap', 'fedora'], coats: ['#3a3430', '#2e2c2a', '#4a4038', '#3e3a36', '#2a2622'] });
    const V2 = S3.civVariants(seed + 3, 6, { pose: 'mournwalk', women: 0.6, womenHats: ['headscarf'], menHats: ['ushanka'], coats: ['#3a3430', '#2e2c2a', '#4a4038'] });
    const fam = [], fam2 = [];
    for (let i = 0; i < 46; i++) {
      const wi = Math.floor(hh(i * 7.3) * 6);
      const tx = 17 - wi * 8.3 + (hh(i * 2.1) - 0.5) * 1.2;
      const L = { x: tx + 3 + hh(i * 3) * 9, z: 8 + hh(i * 5) * 14, phase: hh(i * 9), v: i };
      const sp = 0.65 + hh(i * 11) * 0.3;
      const dx = tx - L.x, dz = 2.1 - L.z, dl = Math.hypot(dx, dz);
      L.fn = (t, out) => {
        const d = Math.min(dl, sp * (t + hh(i * 13) * 6));
        out.x = L.x + (dx / dl) * d;
        out.z = L.z + (dz / dl) * d;
        out.heading = Math.atan2(dx, dz);
        out.moving = d < dl ? 1 : 0;
        // at the door they climb in and are gone
        out.hide = d >= dl;
      };
      (i % 3 ? fam : fam2).push(L);
    }
    S3.crowdOn(world, V, fam);
    S3.crowdOn(world, V2, fam2);
    // a few already at the doors, being helped up
    const up = [];
    for (let i = 0; i < 5; i++) up.push({ x: 17 - i * 8.3 + 0.3, z: 2.0, heading: Math.PI, speed: 0 });
    W3.people(world, 'civ', 'reach', up, { rifle: false, pack: false, pal: { tunic: '#3a3430', trousers: '#2a2622', boots: '#0e0e0e', skin: '#c49a80', helmet: 'headscarf', helmetCol: '#4a3e38' } });
    // the guards: greatcoats, rifles, one pointing the way
    const guards = [];
    for (let i = 0; i < 7; i++) guards.push({ x: 20 - i * 8.3 + 2.2, z: 3.4 + (i % 2) * 0.6, heading: 0.4 + (i % 3) * 0.3, speed: 0 });
    W3.people(world, 'su', 'stand', guards, { rifle: true, pack: false });
    W3.people(world, 'su', 'point', [{ x: 9.5, z: 6.5, heading: -2.2, speed: 0 }], { rifle: false, pack: false });
    world.on((t) => {
      const d = world.dur || 12;
      lan.forEach((L, i) => L.position.set(4 - i * 9 + Math.sin(t * 0.35 + i) * 3, 1.05 + Math.abs(Math.sin(t * 2.8 + i)) * 0.06, 5 + Math.cos(t * 0.3 + i * 2) * 1.5));
      // the doors are pushed shut near the end, one after another
      wagons.forEach((w, i) => (w.userData.door.position.x = lerp(w.userData.doorOpen, 0, sstep(d * (0.72 + i * 0.02), d * (0.8 + i * 0.02), t))));
    });
    S3.camPath(world, [
      { t: 0, p: [9.5, 1.7, 10.5], l: [-12, 2.1, 0], fov: 42 },
      { t: 1, p: [7.5, 1.6, 8.5], l: [-14, 2.2, 0.5], fov: 38 },
    ]);
    world.plateCam = { p: [2, 1.7, 7.5], l: [-14, 2.4, 0], drift: 0.3 };
    return world;
  }
  function trainWorld(info) {
    const world = baseWorld({ fov: 38 });
    const type = info.type;
    const M = S3.materials({});
    if (type === 'armistice-carriage') {
      // Compiègne, 21 June 1940: the dining car in the forest clearing
      S3.sky(world, { time: 'bright', seed: info.seed, fog: 0.006, fogColor: '#9aa6a0', sunDir: [0.4, 0.8, 0.35], tz: -4, extent: 40, hemi: 0.9 });
      const g = add(world, new T.Mesh(new T.PlaneGeometry(500, 500), S3.grassMat(90)));
      g.rotation.x = -Math.PI / 2;
      g.receiveShadow = true;
      track(world, -30, 30);
      const car = wagonLits();
      car.position.set(0, 0.35, 0);
      world.scene.add(car);
      const trees = [];
      for (let i = 0; i < 70; i++) {
        const a = hh(i * 1.3) * TAU, r = 26 + hh(i * 2.7) * 50;
        trees.push([Math.cos(a) * r, 0, Math.sin(a) * r - 8, 1.6 + hh(i * 3.1) * 0.9]);
      }
      S3.leafyTrees(world, trees, info.seed, { leafTint: '#9aac7a' });
      // the honour guard, and the delegation walking up to the car
      const guard = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 14; c++) guard.push({ x: -12 + c * 1.1, z: 9 + r * 1.2, heading: Math.PI, speed: 0 });
      S3.crowdOn(world, [{ army: 'de', pose: 'stand', still: true, hat: 'de', hatCol: '#3e4238', rifle: true }], guard);
      const ids = (info.chars || []).filter((id) => !/officer|crowd|soldier/.test(id)).slice(0, 4);
      if (W3.cast && ids.length)
        W3.cast(world, ids.map((id, i) => ({ id, x: 6 - i * 1.3, z: 3.6 + (i % 2) * 0.6, heading: -Math.PI / 2 - 0.3, pose: 'stand' })));
      // the granite slab of the clearing, laid in 1922; Hitler read it on 21 June and walked on
      const sc = S3.mk(1024, 512), sg = sc.getContext('2d');
      sg.fillStyle = '#6e6c68';
      sg.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 3000; i++) {
        const v = 80 + hh(i * 1.7) * 60;
        sg.fillStyle = `rgba(${v},${v},${v - 4},0.35)`;
        sg.fillRect(hh(i * 2.3) * 1024, hh(i * 3.1) * 512, 2, 2);
      }
      sg.fillStyle = '#2a2826';
      sg.font = '600 40px "Cinzel", "Source Serif 4", Georgia, serif';
      sg.textAlign = 'center';
      ['ICI LE 11 NOVEMBRE 1918', "SUCCOMBA LE CRIMINEL ORGUEIL", "DE L'EMPIRE ALLEMAND", 'VAINCU PAR LES PEUPLES LIBRES', "QU'IL PRÉTENDAIT ASSERVIR"].forEach((ln, i) => sg.fillText(ln, 512, 110 + i * 72));
      const stt = new T.CanvasTexture(sc);
      stt.colorSpace = T.SRGBColorSpace;
      const slab = add(world, new T.Mesh(new T.BoxGeometry(5.2, 0.25, 2.6), [0, 1, 2, 3, 4, 5].map((i) => new T.MeshStandardMaterial(i === 2 ? { map: stt, roughness: 0.6 } : { color: '#5e5c58', roughness: 0.7 }))));
      slab.position.set(7.2, 0.12, 8.4);
      slab.rotation.y = 0.12;
      slab.receiveShadow = true;
      const gravel = add(world, new T.Mesh(new T.PlaneGeometry(9, 5), new T.MeshStandardMaterial({ color: '#8a8478', roughness: 1 })));
      gravel.rotation.x = -Math.PI / 2;
      gravel.position.set(7.2, 0.015, 8.4);
      gravel.receiveShadow = true;
      S3.camPath(world, [
        { t: 0, p: [8.9, 1.9, 12.1], l: [6.9, 0.1, 8.1], fov: 40 },
        { t: 0.3, p: [9.5, 2.1, 14.2], l: [2.5, 1.4, 2], fov: 40 },
        { t: 1, p: [11, 2.0, 14], l: [0.5, 2.3, 0], fov: 36 },
      ]);
      world.plateCam = { p: [6, 1.7, 9], l: [-4, 2.4, 0], drift: 0.3 };
      return world;
    }
    if (type === 'presidential') {
      // Florence, Santa Maria Novella, 28 October 1940: the special train runs in under the platform
      // canopy, hung with Italian flags and red banners; beyond the station roofs, the dome and the
      // campanile. Mussolini comes down the platform to meet Hitler.
      const sunDir = [-0.35, 0.62, 0.7];
      S3.sky(world, { time: 'day', seed: info.seed, fog: 0.0026, fogColor: '#b8bcb8', sunDir, tx: 10, tz: 4, extent: 45, hemi: 1.1, skyCols: { top: '#4a6a90', mid: '#8aa2b8', hor: '#c8ccc4', cloud: '#e0e2de', cloudAmt: 0.3 } });
      world.hemi.groundColor.set('#9a9080');
      const stone = S3.surfMat('flags', 0.45, { bump: 0.8, mat: { color: '#c8bea8', roughness: 0.8 } });
      const trav = stoneMat('#d4cab4', 0.3);
      // (the canopy's underside takes the light thrown up off the sunlit platform)
      const conc = new T.MeshStandardMaterial({ color: '#bab4a8', roughness: 0.9, emissive: '#5a544a', emissiveIntensity: 0.55 });
      const iron = new T.MeshStandardMaterial({ color: '#2a2c2c', roughness: 0.5, metalness: 0.6 });
      const g = add(world, new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshStandardMaterial({ color: '#5e5a52', roughness: 1 })));
      g.rotation.x = -Math.PI / 2;
      g.receiveShadow = true;
      for (const z of [0, -9.6, -15]) track(world, -160, 70, { z });
      // the platforms: ours along the train, an island beyond
      for (const [z, w] of [[5.3, 7.6], [-4.8, 6]]) {
        const pl = add(world, new T.Mesh(new T.BoxGeometry(135, 1.0, w), stone));
        pl.position.set(-2, 0.5, z);
        pl.receiveShadow = true;
        stone.map && stone.map.repeat && stone.map.repeat.set(60, 4);
        const edge = add(world, W3.box(135, 0.06, 0.35, trav, -2, 1.03, z + (z > 0 ? -w / 2 + 0.17 : w / 2 - 0.17)));
        edge.receiveShadow = true;
      }
      // canopies on a single row of columns, cantilevered both ways; pale concrete, lit from below
      for (const [z, w] of [[5.8, 9.5], [-4.8, 8]]) {
        const cn = add(world, W3.box(118, 0.35, w, conc, 2, 6.6, z));
        cn.castShadow = cn.receiveShadow = true;
        add(world, W3.box(118, 0.6, 0.25, conc, 2, 6.35, z - w / 2 + 0.12)).castShadow = true;
        for (let x = -54; x <= 58; x += 9) {
          const col = add(world, W3.box(0.45, 5.7, 0.45, conc, x, 3.85, z + (z > 0 ? 1.4 : 0)));
          col.castShadow = col.receiveShadow = true;
        }
      }
      // the head building across the end of the tracks: long travertine bands, a wall of glass
      const head = new T.Group();
      head.add(W3.box(8, 10, 70, trav, 0, 5, 0));
      head.add(W3.box(0.3, 6, 58, new T.MeshStandardMaterial({ color: '#1e2226', roughness: 0.15, metalness: 0.5 }), -4.1, 4.6, 0));
      for (let k = -28; k <= 28; k += 2.4) head.add(W3.box(0.25, 6, 0.18, iron, -4.3, 4.6, k));
      for (const y of [1.4, 7.8, 9.8]) head.add(W3.box(0.35, 0.45, 70, trav, -4.2, y, 0));
      head.add(W3.box(20, 8, 30, trav, 14, 4, 26));
      head.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
      head.position.set(84, 0, -2);
      world.scene.add(head);
      // Florence beyond: tiled roofs, Brunelleschi's dome, Giotto's campanile, the tower of the Palazzo Vecchio
      const rc = S3.mk(256, 256), rg = rc.getContext('2d');
      rg.fillStyle = '#8a4a30';
      rg.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 70; i++) {
        const v = hh(i * 3.3);
        rg.fillStyle = `rgba(${90 + v * 60},${40 + v * 30},${24 + v * 16},0.9)`;
        rg.fillRect(hh(i * 1.1) * 256 - 20, hh(i * 2.2) * 256 - 14, 30 + hh(i * 4.4) * 50, 20 + hh(i * 5.5) * 30);
        rg.fillStyle = 'rgba(0,0,0,0.3)';
        rg.fillRect(hh(i * 1.1) * 256 - 20, hh(i * 2.2) * 256 - 1, 30 + hh(i * 4.4) * 50, 2);
      }
      const rt = new T.CanvasTexture(rc);
      rt.colorSpace = T.SRGBColorSpace;
      // house fronts: ochre and stone plaster, rows of shuttered windows
      const fc = S3.mk(128, 128), fg = fc.getContext('2d');
      fg.fillStyle = '#cdb896';
      fg.fillRect(0, 0, 128, 128);
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 5; c++) {
          fg.fillStyle = hh(r * 7 + c) < 0.3 ? '#5a4a3a' : '#2a2622';
          fg.fillRect(8 + c * 24, 10 + r * 30, 10, 17);
        }
      fg.fillStyle = 'rgba(0,0,0,0.25)';
      fg.fillRect(0, 0, 128, 4);
      const ft = new T.CanvasTexture(fc);
      ft.colorSpace = T.SRGBColorSpace;
      const topM = new T.MeshStandardMaterial({ map: rt, roughness: 0.85 }), sideM = new T.MeshStandardMaterial({ map: ft, roughness: 0.95 });
      const bl = [];
      for (let i = 0; i < 900; i++) {
        const x = 110 + hh(i * 1.3) * 900, z = -500 + hh(i * 2.9) * 1000;
        if (Math.abs(z) < 40 && x < 200) continue;
        bl.push([x, z, 14 + hh(i * 3.7) * 22, 12 + hh(i * 5.1) * 20, x < 320 ? 7 + hh(i * 7.3) * 5 : 11 + hh(i * 7.3) * 11]);
      }
      const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), [sideM, sideM, topM, sideM, sideM, sideM], bl.length);
      bl.forEach(([x, z, w, d, h], i) => im.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x, h / 2, z), new T.Quaternion(), new T.Vector3(w, h, d))));
      im.castShadow = im.receiveShadow = true;
      add(world, im);
      const marble = new T.MeshStandardMaterial({ color: '#e0dccc', roughness: 0.7 });
      const tile = new T.MeshStandardMaterial({ color: '#a4502e', roughness: 0.75 });
      const duomo = new T.Group();
      duomo.add(W3.box(150, 38, 42, marble, -30, 19, 0));
      const drum = new T.Mesh(new T.CylinderGeometry(24, 24, 22, 8), marble);
      drum.position.y = 52;
      duomo.add(drum);
      const shell = new T.Mesh(new T.SphereGeometry(24, 8, 12, 0, TAU, 0, Math.PI / 2), tile);
      shell.scale.set(1, 1.55, 1);
      shell.position.y = 63;
      duomo.add(shell);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const rib = new T.Mesh(new T.TorusGeometry(24, 0.8, 5, 16, Math.PI / 2), marble);
        rib.rotation.y = a;
        rib.scale.set(1, 1.55, 1);
        rib.position.y = 63;
        duomo.add(rib);
      }
      const lant = new T.Mesh(new T.CylinderGeometry(3, 4, 12, 8), marble);
      lant.position.y = 106;
      duomo.add(lant);
      const cone = new T.Mesh(new T.ConeGeometry(3.4, 9, 8), new T.MeshStandardMaterial({ color: '#6a6a5e', roughness: 0.5, metalness: 0.4 }));
      cone.position.y = 116;
      duomo.add(cone);
      const camp = new T.Group();
      camp.add(W3.box(15, 82, 15, marble, 0, 41, 0));
      for (const y of [20, 38, 56, 70]) camp.add(W3.box(15.4, 0.8, 15.4, new T.MeshStandardMaterial({ color: '#5a7a6a', roughness: 0.7 }), 0, y, 0));
      for (const y of [48, 63, 76]) for (const s of [-1, 1]) camp.add(W3.box(0.3, y === 76 ? 9 : 6, 4.5, new T.MeshStandardMaterial({ color: '#1a1a1a' }), s * 7.6, y, 0));
      camp.position.set(-64, 0, -30);
      duomo.add(camp);
      duomo.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
      duomo.position.set(560, 0, 60);
      world.scene.add(duomo);
      const pv = new T.Group();
      pv.add(W3.box(40, 34, 36, new T.MeshStandardMaterial({ color: '#b0a088', roughness: 0.9 }), 0, 17, 0));
      pv.add(W3.box(8, 60, 8, new T.MeshStandardMaterial({ color: '#b0a088', roughness: 0.9 }), 8, 60, 0));
      pv.add(W3.box(10, 7, 10, new T.MeshStandardMaterial({ color: '#8a7a64', roughness: 0.9 }), 8, 90, 0));
      pv.position.set(720, 0, 190);
      world.scene.add(pv);
      // flags along the canopy edge: the tricolour of the kingdom, and plain red banners
      for (let x = -46, k = 0; x <= 52; x += 9, k++) {
        const f = S3.flagMesh(k % 2 ? 'red' : 'it', 1.2, 1.9);
        f.position.set(x + 4.5, 5.0, 1.02);
        world.scene.add(f);
        world.on((t) => f.userData.wave(t * 0.6 + x, 0.25));
      }
      // the train: an Italian locomotive and the dark green carriages of the special
      const loco = locomotive();
      world.scene.add(loco);
      const cars = [0, 1, 2, 3].map(() => coach({ color: '#4a5e50', bounce: '#1c221e' }));
      cars.forEach((c) => world.scene.add(c));
      const stopT = 0.4;
      world.on((t) => {
        const d = world.dur || 12;
        const k = clamp(t / (d * stopT));
        const x = lerp(-90, 30, 1 - Math.pow(1 - k, 2.4));
        loco.position.set(x, 0.35, 0);
        let cx = x - 12.2 - 10.5;
        for (const c of cars) {
          c.position.set(cx, 0.35, 0);
          cx -= 20.6;
        }
        for (const sp of loco.userData.spin) sp.m.rotation.z = -(x / sp.r);
      });
      steamPuffs(world, () => [loco.position.x + 5.3, 4.1, 0], { rate: 0.9, drift: 3, rise: 6, alpha: 0.4 });
      steamPuffs(world, () => [loco.position.x + 3.5, 0.9, 1.3], { rate: 1.2, drift: -2, rise: 1.2, alpha: 0.25 });
      // the honour guard along the back of the platform, officials by the door the Führer will use
      W3.people(world, 'it', 'stand', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => ({ x: -9 + i * 2.0, z: 6.3, y: 1.0, heading: Math.PI, speed: 0 })), { rifle: true, pack: false });
      if (W3.cast) {
        const ids = (info.chars || []).filter((id) => !/officer|crowd|soldier/.test(id)).slice(0, 2);
        const ms = ids.includes('mussolini') ? 'mussolini' : ids[1];
        const ht = ids.includes('hitler') ? 'hitler' : ids[0];
        const list = [];
        if (ms) list.push({ id: ms, x: 28, z: 4.0, y: 1.0, heading: -Math.PI / 2, pose: 'walk' });
        if (ht) list.push({ id: ht, x: 3, z: 2.5, y: 1.0, heading: Math.PI / 2, pose: 'stand' });
        const P = W3.cast(world, list);
        if (P && P[0] && ms)
          world.on((t) => {
            const d = world.dur || 12;
            const k = sstep(d * 0.25, d * 0.85, t);
            P[0].holder.position.x = lerp(28, 4.8, k);
            P[0].pose = k < 1 ? 'walk' : 'stand';
          });
        if (P && P[1] && ht) world.on((t) => (P[1].holder.visible = t > (world.dur || 12) * 0.42));
      }
      S3.camPath(world, [
        { t: 0, p: [-14, 1.7, 4.6], l: [30, 5.5, 3.2], fov: 44 },
        { t: 0.45, p: [-11, 1.65, 4.5], l: [22, 4.0, 3.2], fov: 40 },
        { t: 1, p: [-8.5, 1.65, 4.4], l: [12, 2.6, 3.0], fov: 34 },
      ]);
      world.hemi.intensity = 1.35;
      world.plateCam = { p: [-2, 1.75, 6.0], l: [-16, 2.4, 0.5], drift: 0.4 };
      return world;
    }
    return deportationWorld(info);
  }
  if (K.train) {
    const flatTrain = K.__flatTrain || K.train;
    K.__flatTrain = flatTrain;
    K.train = function (scene, film) {
      const shot = flatTrain(scene, film);
      if (!use3D() || !shot.segAt || !shot.info3d) return shot;
      const draw2d = shot.draw;
      const key = 'train|' + film.id + '|' + shot.info3d.seed;
      shot.draw = (S, t, info) => {
        const seg = shot.segAt(info, t);
        const world = W3.cached(key, () => trainWorld(shot.info3d));
        world.dur = info.dur;
        if (seg.type === 'wide') {
          const cv = world.render(t, S.pw, S.ph);
          S.screen((g) => g.drawImage(cv, 0, 0, W, H));
          return;
        }
        if (seg.type === 'close' && world.plateCam) {
          // the close-up stands in front of the scene itself, out of focus
          const pc = world.plateCam, cf = world.camFn;
          const k = clamp((t - seg.a) / Math.max(0.5, seg.b - seg.a));
          world.camFn = (tt, c) => {
            c.position.set(pc.p[0] + (pc.drift || 0) * k, pc.p[1], pc.p[2]);
            c.lookAt(pc.l[0], pc.l[1], pc.l[2]);
          };
          let cv;
          try {
            cv = world.render(t, S.pw, S.ph);
          } finally {
            world.camFn = cf;
          }
          S.layer({ d: 0.2, blur: 0.85 }, (g) => {
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.drawImage(cv, 0, 0, g.canvas.width, g.canvas.height);
            g.fillStyle = 'rgba(0,0,0,0.3)';
            g.fillRect(0, 0, g.canvas.width, g.canvas.height);
          });
          const SH = NF.shots, bg = SH.closeBg;
          SH.closeBg = () => {};
          try {
            return draw2d(S, t, info);
          } finally {
            SH.closeBg = bg;
          }
        }
        return draw2d(S, t, info);
      };
      shot.grade = { sat: shot.info3d.type === 'deportation' ? 0.4 : 0.66, contrast: 1.12, bloom: 0.45, thresh: 0.7, exposure: 1.0 };
      return shot;
    };
  }
  /* ------------------------------------------------------------------ the atomic tests
     The cloud is a few thousand soft puffs, sorted back to front every frame so they overlap like
     a solid body: a rolling toroidal cap with a dome over it, a stem that narrows under the cap
     and flares at the foot, a skirt of dust racing out along the ground. Each puff is shaded from
     its place in the cloud (lit toward the sun, dark underneath and deep inside) and glows from
     the heat while the cloud is young. Real time is compressed: the minute or two in which such a
     cloud climbs to seven or eight kilometres passes in the length of the shot. */
  let billowT = null;
  function billowTex() {
    if (billowT) return billowT;
    const N = 256, c = S3.mk(N, N), g = c.getContext('2d');
    // a knot of round lobes, each a little darker toward its rim: the cauliflower of a cumulus head
    for (let i = 0; i < 16; i++) {
      const a = hh(i * 3.1 + 0.4) * TAU, d = Math.sqrt(hh(i * 5.3 + 0.2)) * 58;
      const r = 30 + hh(i * 7.7 + 0.9) * 32;
      const x = N / 2 + Math.cos(a) * d, y = N / 2 + Math.sin(a) * d;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)');
      gr.addColorStop(0.62, 'rgba(236,236,236,0.8)');
      gr.addColorStop(0.9, 'rgba(206,206,206,0.35)');
      gr.addColorStop(1, 'rgba(190,190,190,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    // fine grain in the alpha so the edges fray instead of ending in a clean circle
    const img = g.getImageData(0, 0, N, N), D = img.data;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const k = (y * N + x) * 4;
        const n = W3.fbm(x / 18 + 1.3, y / 18 + 4.1, 4);
        const r = Math.hypot(x - N / 2, y - N / 2) / (N / 2);
        D[k + 3] = Math.max(0, Math.min(255, D[k + 3] * (0.62 + 0.55 * n) * (1 - Math.max(0, r - 0.82) / 0.18)));
        const v = 0.86 + 0.14 * n;
        D[k] = D[k] * v;
        D[k + 1] = D[k + 1] * v;
        D[k + 2] = D[k + 2] * v;
      }
    g.putImageData(img, 0, 0);
    billowT = new T.CanvasTexture(c);
    billowT.colorSpace = T.SRGBColorSpace;
    return billowT;
  }
  /* o: x, z (ground zero), t0 (the flash, scene seconds), speed (real seconds per scene second),
        burstH (m), scale, sunDir, sunCol, sunI, ambCol, ambI, dustCol, dustStem (a tower shot
        sucks the desert up the stem), glow */
  function mushroom(world, o) {
    const S = o.scale || 1, sp = o.speed || 8, tf = o.t0;
    const L = new T.Vector3(...o.sunDir).normalize();
    const sunC = new T.Color(o.sunCol || '#fff0dc'), ambC = new T.Color(o.ambCol || '#5a6474'), dustC = new T.Color(o.dustCol || '#8a7a66');
    const hotC = new T.Color('#ff6a1c'), deepC = new T.Color('#c02a10');
    const sunI = o.sunI == null ? 1.3 : o.sunI, ambI = o.ambI == null ? 0.5 : o.ambI;
    const nCap = 1150, nDome = 520, nStem = 700, nDust = 650, N = nCap + nDome + nStem + nDust;
    const P = new Float32Array(N * 10), idx = new Array(N), dep = new Float32Array(N);
    for (let i = 0; i < N; i++) idx[i] = i;
    const cam = world.camera.position;
    const geo = (tau) => {
      const Rc = S * (170 + 2500 * (1 - Math.exp(-tau / 58)));
      const yc = S * ((o.burstH || 30) + 140 + 7400 * (1 - Math.exp(-tau / 80)));
      return { Rc, yc, top: yc + 0.52 * Rc };
    };
    let lastT = null;
    const compute = (t) => {
      const age = t - tf;
      const tau = Math.max(0, age) * sp;
      const { Rc, yc } = geo(tau);
      const heat = Math.exp(-tau / 16);
      const on = age > 0 ? sstep(0.2, 3.5, tau) : 0;
      for (let i = 0; i < N; i++) {
        let x = 0, y = 0, z = 0, w = 1, nx = 0, ny = 1, nz = 0, occl = 1, a = 0, dust = 0, core = 0;
        if (i < nCap) {
          // the rolling rim: hot air rising in the middle turns outward over the top and down the outside
          const ph = hh(i * 1.7 + 0.3) * TAU + tau * 0.004;
          const th = hh(i * 2.9 + 0.1) * TAU + tau * 0.03 * (0.7 + 0.6 * hh(i * 8.1));
          const f = Math.pow(hh(i * 3.3 + 0.7), 0.4);
          const rt = 0.42 * Rc, Rr = 0.55 * Rc;
          const rr = Rr + Math.cos(th) * rt * f;
          x = Math.cos(ph) * rr;
          z = Math.sin(ph) * rr;
          y = yc + Math.sin(th) * rt * f * 0.78 - 0.05 * Rc;
          nx = Math.cos(ph) * Math.cos(th);
          nz = Math.sin(ph) * Math.cos(th);
          ny = Math.sin(th);
          occl = 0.25 + 0.75 * f;
          core = 1 - f;
          w = rt * (0.62 + 0.4 * hh(i * 5.1));
          a = 0.62 * on;
        } else if (i < nCap + nDome) {
          // the dome that closes the ring over the top
          const j = i - nCap;
          const ph = hh(j * 4.1 + 0.5) * TAU, c = Math.pow(hh(j * 6.7 + 0.2), 0.7), s = Math.sqrt(1 - c * c);
          const f = Math.pow(hh(j * 9.1 + 0.3), 0.35);
          x = Math.cos(ph) * s * 0.68 * Rc * f;
          z = Math.sin(ph) * s * 0.68 * Rc * f;
          y = yc + 0.02 * Rc + c * 0.5 * Rc * f;
          nx = Math.cos(ph) * s;
          nz = Math.sin(ph) * s;
          ny = c;
          occl = 0.3 + 0.7 * f;
          core = 1 - f;
          w = 0.4 * Rc * (0.65 + 0.45 * hh(j * 2.3));
          a = 0.6 * on;
        } else if (i < nCap + nDome + nStem) {
          // the stem: dust and smoke drawn up into the cloud
          const j = i - nCap - nDome;
          const u = hh(j * 4.3 + 0.6);
          const ytop = yc - 0.18 * Rc;
          y = u * ytop;
          const rs = Rc * (0.1 + 0.3 * Math.pow(1 - u, 5) + 0.12 * Math.pow(u, 7)) + S * 50;
          const ph = hh(j * 6.1 + 0.4) * TAU + tau * 0.015 * (1 + u);
          const f = Math.pow(hh(j * 7.7 + 0.8), 0.5);
          const wob = Math.sin(u * 7 + tau * 0.02 + j) * 0.08 * Rc * u;
          x = Math.cos(ph) * rs * f + wob;
          z = Math.sin(ph) * rs * f;
          nx = Math.cos(ph);
          nz = Math.sin(ph);
          ny = 0.1;
          occl = 0.35 + 0.65 * f;
          w = rs * (0.95 + 0.6 * hh(j * 3.9));
          // the column fills from the ground upward
          const fill = clamp((tau - 3) / (o.dustStem ? 35 : 45));
          a = (u < fill ? 0.5 : 0) * on * (1 - 0.35 * u);
          dust = o.dustStem ? 0.85 * (1 - u * 0.6) : (o.stemDust || 0.35) * (1 - u * 0.5);
        } else {
          // the base surge: a ring of dust and smoke running out over the ground
          const j = i - nCap - nDome - nStem;
          const Rd = S * (150 + 30 * tau) * (o.skirt || 1);
          const ph = hh(j * 8.3 + 0.7) * TAU;
          const r = Rd * (0.15 + 0.9 * Math.sqrt(hh(j * 9.1 + 0.2)));
          x = Math.cos(ph) * r;
          z = Math.sin(ph) * r;
          y = Rd * 0.1 * (0.2 + hh(j * 2.2 + 0.1)) * (1.2 - r / Rd);
          nx = Math.cos(ph) * 0.4;
          nz = Math.sin(ph) * 0.4;
          ny = 0.8;
          occl = 0.45 + 0.55 * hh(j * 4.4);
          w = Rd * (0.2 + 0.18 * hh(j * 5.5));
          a = 0.5 * clamp(tau / 5) * on;
          dust = 1;
        }
        // light: the sun side, the sky from above, darkness underneath and deep inside
        const nl = nx * L.x + ny * L.y + nz * L.z;
        const dif = Math.max(0, 0.3 + 0.7 * nl) * occl;
        const amb = (0.45 + 0.55 * Math.max(0, ny * 0.5 + 0.5)) * occl;
        let r = sunC.r * sunI * dif + ambC.r * ambI * amb;
        let g = sunC.g * sunI * dif + ambC.g * ambI * amb;
        let b = sunC.b * sunI * dif + ambC.b * ambI * amb;
        if (dust) {
          r *= 1 - dust + dust * dustC.r * 1.6;
          g *= 1 - dust + dust * dustC.g * 1.6;
          b *= 1 - dust + dust * dustC.b * 1.6;
        }
        // heat: the young cloud burns from inside, the core longest
        const hk = heat * (0.35 + 1.2 * core) * (o.glow == null ? 1 : o.glow) * (i < nCap + nDome ? 1 : 0.25);
        r += (hotC.r * (1 - core) + deepC.r * core) * hk * 4;
        g += (hotC.g * (1 - core) + deepC.g * core) * hk * 4;
        b += (hotC.b * (1 - core) + deepC.b * core) * hk * 4;
        const k = i * 10;
        P[k] = o.x + x;
        P[k + 1] = y;
        P[k + 2] = o.z + z;
        P[k + 3] = w;
        P[k + 4] = r;
        P[k + 5] = g;
        P[k + 6] = b;
        P[k + 7] = a;
        P[k + 8] = hh(i * 0.37) * TAU + tau * 0.002;
        const dx = P[k] - cam.x, dy = P[k + 1] - cam.y, dz = P[k + 2] - cam.z;
        dep[i] = a > 0 ? dx * dx + dy * dy + dz * dz : -1;
      }
      idx.sort((p, q) => dep[q] - dep[p]);
    };
    W3.particles(world, {
      count: N,
      texture: billowTex(),
      order: 9,
      fn: (i, t, out) => {
        if (i === 0 || lastT !== t) {
          compute(t);
          lastT = t;
        }
        const k = idx[i] * 10;
        if (P[k + 7] <= 0) return;
        out.x = P[k];
        out.y = P[k + 1];
        out.z = P[k + 2];
        out.w = out.h = P[k + 3];
        out.r = P[k + 4];
        out.g = P[k + 5];
        out.b = P[k + 6];
        out.a = P[k + 7];
        out.rot = P[k + 8];
      },
    });
    // the fireball: white, then yellow, orange and a dull red as it climbs into the cap
    const fb = new T.Mesh(new T.SphereGeometry(1, 40, 20), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, fog: false, toneMapped: false, depthWrite: false }));
    fb.renderOrder = 8;
    world.scene.add(fb);
    const halo = new T.Sprite(new T.SpriteMaterial({ map: W3.tex('glow'), color: '#ffd8a0', transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    halo.renderOrder = 11;
    world.scene.add(halo);
    const c1 = new T.Color('#ffffff'), c2 = new T.Color('#ffd070'), c3 = new T.Color('#ff7a2a'), c4 = new T.Color('#7a1c0c');
    world.on((t) => {
      const age = t - tf;
      const tau = Math.max(0, age) * sp;
      fb.visible = halo.visible = age > 0 && tau < 22;
      if (!fb.visible) return;
      const { Rc, yc } = geo(tau);
      const rf = S * (40 + 190 * (1 - Math.exp(-tau / 0.7)));
      fb.scale.set(Math.min(rf, 0.7 * Rc), Math.min(rf, 0.7 * Rc) * 0.92, Math.min(rf, 0.7 * Rc));
      fb.position.set(o.x, Math.max(yc * Math.min(1, tau / 6), (o.burstH || 30) * S + rf * 0.6), o.z);
      const k = tau / 22;
      const col = k < 0.1 ? c1.clone().lerp(c2, k / 0.1) : k < 0.45 ? c2.clone().lerp(c3, (k - 0.1) / 0.35) : c3.clone().lerp(c4, (k - 0.45) / 0.55);
      fb.material.color.copy(col).multiplyScalar(k < 0.1 ? 3 : 1.6);
      fb.material.opacity = 1 - sstep(0.4, 1, k);
      halo.position.copy(fb.position);
      halo.scale.setScalar(rf * (6 - 4 * k));
      halo.material.opacity = (1 - k) * 0.9;
    });
    return { geo };
  }
  /* the flat delta city of Hiroshima: blocks of low timber houses under dark tiled roofs, a few
     concrete buildings near the centre, the castle keep, the river branches running to the bay */
  function deltaCity(world, o) {
    const GZ = o.gz;
    const rivers = [-1900, -1150, -420, 260, 980, 1700].map((x, i) => ({ x, w: 90 + hh(i * 3.3) * 90, m: 120 + hh(i * 1.7) * 160, f: 0.0005 + hh(i * 2.1) * 0.0004 }));
    const riverX = (R, z) => GZ[0] + R.x + Math.sin((z - GZ[1]) * R.f + R.x) * R.m;
    const inRiver = (x, z, pad) => rivers.some((R) => Math.abs(x - riverX(R, z)) < R.w / 2 + pad);
    // river ribbons
    const wm = new T.MeshStandardMaterial({ color: o.water || '#5e6e76', roughness: 0.12, metalness: 0.35 });
    for (const R of rivers) {
      const pts = [], n = 60, z0 = GZ[1] + 3600, z1 = GZ[1] - 3800;
      const pos = [], ind = [];
      for (let i = 0; i <= n; i++) {
        const z = z0 + ((z1 - z0) * i) / n, x = riverX(R, z), w = R.w * (1 + (1 - i / n) * -0.2 + (i / n) * 0.5);
        pos.push(x - w / 2, 0.6, z, x + w / 2, 0.6, z);
        if (i < n) ind.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
      }
      void pts;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(ind);
      g.computeVertexNormals();
      add(world, new T.Mesh(g, wm)).receiveShadow = true;
    }
    // the town blocks: one instance per block of houses, its roofscape painted on top
    const rc = S3.mk(256, 256), rg = rc.getContext('2d');
    rg.fillStyle = '#2a2a2c';
    rg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const x = hh(i * 1.1) * 256, y = hh(i * 2.3) * 256, w = 24 + hh(i * 3.7) * 40, h = 18 + hh(i * 4.9) * 30;
      const v = 38 + hh(i * 6.1) * 40;
      rg.fillStyle = `rgb(${v},${v},${v + 4})`;
      rg.fillRect(x - w / 2, y - h / 2, w, h);
      rg.fillStyle = `rgba(0,0,0,0.5)`;
      rg.fillRect(x - w / 2, y - 1, w, 2); // the ridge
      rg.fillStyle = `rgba(255,255,255,0.08)`;
      rg.fillRect(x - w / 2, y - h / 2, w, h / 2 - 1); // the sunny slope
    }
    rg.fillStyle = 'rgba(120,112,100,0.8)';
    for (let i = 0; i < 6; i++) rg.fillRect(0, i * 43 + hh(i) * 8, 256, 3);
    const rt = new T.CanvasTexture(rc);
    rt.colorSpace = T.SRGBColorSpace;
    const top = new T.MeshStandardMaterial({ map: rt, roughness: 0.8 });
    const side = new T.MeshStandardMaterial({ color: '#8a8072', roughness: 0.95 });
    const bgeo = new T.BoxGeometry(1, 1, 1);
    const blocks = [];
    const B = 58, half = o.half || 2600;
    for (let gx = -half; gx < half; gx += B)
      for (let gz = -half; gz < half; gz += B) {
        const x = GZ[0] + gx + (hh(gx * 0.3 + gz) - 0.5) * 6, z = GZ[1] + gz;
        const d = Math.hypot(gx * 0.9, gz);
        if (d > half * (0.82 + 0.25 * W3.fbm(gx * 0.0007 + 3, gz * 0.0007, 3))) continue;
        if (inRiver(x, z, 30)) continue;
        if (hh(gx * 1.3 + gz * 0.7) < 0.06) continue; // a park, a temple yard, an empty lot
        blocks.push({ x, z, w: B - 9 - hh(gx + gz * 3) * 6, d: B - 9 - hh(gx * 7 + gz) * 6, h: 5 + hh(gx * 2 + gz * 5) * 4 });
      }
    const im = new T.InstancedMesh(bgeo, [side, side, top, side, side, side], blocks.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3();
    blocks.forEach((b, i) => {
      ps.set(b.x, b.h / 2, b.z);
      sc.set(b.w, b.h, b.d);
      m4.compose(ps, q, sc);
      im.setMatrixAt(i, m4);
    });
    im.receiveShadow = im.castShadow = true;
    add(world, im);
    // concrete buildings of the centre, and the Industrial Promotion Hall with its dome
    const conc = new T.MeshStandardMaterial({ color: '#b8b2a6', roughness: 0.85 });
    const cb = [];
    for (let i = 0; i < 70; i++) {
      const a = hh(i * 3.9) * TAU, r = Math.pow(hh(i * 5.1), 1.6) * 1500;
      const x = GZ[0] + Math.cos(a) * r, z = GZ[1] + Math.sin(a) * r;
      if (inRiver(x, z, 20)) continue;
      cb.push({ x, z, w: 25 + hh(i * 7) * 40, d: 18 + hh(i * 9) * 30, h: 12 + hh(i * 11) * 18 });
    }
    const ci = new T.InstancedMesh(bgeo, conc, cb.length);
    cb.forEach((b, i) => {
      ps.set(b.x, b.h / 2, b.z);
      sc.set(b.w, b.h, b.d);
      m4.compose(ps, q, sc);
      ci.setMatrixAt(i, m4);
    });
    ci.castShadow = ci.receiveShadow = true;
    add(world, ci);
    const hallX = GZ[0] + 120, hallZ = GZ[1] + 160;
    add(world, W3.box(40, 16, 22, conc, hallX, 8, hallZ)).castShadow = true;
    const dome = add(world, new T.Mesh(new T.SphereGeometry(7, 20, 10, 0, TAU, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: '#4a6a5e', roughness: 0.5, metalness: 0.4 })));
    dome.scale.set(1, 1.3, 1);
    dome.position.set(hallX, 22, hallZ);
    // the castle keep to the north of the centre, dark boards and white plaster
    const keep = new T.Group();
    const wall = new T.MeshStandardMaterial({ color: '#3a3430', roughness: 0.9 }), roof = new T.MeshStandardMaterial({ color: '#2a2c2e', roughness: 0.7 });
    keep.add(W3.box(34, 12, 30, new T.MeshStandardMaterial({ color: '#6a665e', roughness: 1 }), 0, 6, 0));
    for (let k = 0; k < 5; k++) {
      const s = 1 - k * 0.16;
      keep.add(W3.box(20 * s, 5, 17 * s, wall, 0, 14.5 + k * 5.6, 0));
      const r = new T.Mesh(new T.CylinderGeometry(9 * s, 15 * s, 2.2, 4), roof);
      r.rotation.y = Math.PI / 4;
      r.scale.set(1, 1, 0.85);
      r.position.set(0, 17.6 + k * 5.6, 0);
      keep.add(r);
    }
    keep.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    keep.position.set(GZ[0] - 350, 0, GZ[1] + 1000);
    world.scene.add(keep);
    return { blocks, im, cb, ci, inRiver };
  }
  function atomicWorld(p, seed, trinity) {
    T = W3.T();
    const world = new W3.World({ fov: 34, hemi: 0.4 });
    world.camera.near = 1;
    world.camera.far = 90000;
    const tf = (world.flashT = trinity ? 2.2 : 2.8);
    const GZ = trinity ? [0, -9000] : [0, -9500];
    const sunDir = trinity ? [0.96, 0.02, -0.26] : [-0.62, 0.5, 0.6];
    const skyO = trinity
      ? { top: '#04060c', mid: '#0e1220', hor: '#3a2c38', cloud: '#141620', cloudAmt: 0.18, sun: '#ff8a50', sunDir, seed: seed % 97, horizonFog: '#1a1418', horizonFogAmt: 0.5, horizonFogH: 0.05 }
      : { top: '#34507a', mid: '#6a88aa', hor: '#b4c2cc', cloud: '#d8dce0', cloudAmt: 0.22, sunDir, seed: seed % 97, horizonFog: '#a8b4bc', horizonFogAmt: 0.6, horizonFogH: 0.07 };
    const skyMat = W3.skyDome(world, trinity ? 'dawn' : 'day', skyO);
    skyMat.toneMapped = false;
    world.scene.fog = new T.FogExp2(new T.Color(trinity ? '#12121a' : '#a4b0b8'), trinity ? 0.000045 : 0.00005);
    world.hemi.color.set(trinity ? '#2a3048' : '#b8c8d8');
    world.hemi.groundColor.set(trinity ? '#140e0a' : '#5a5444');
    world.hemi.intensity = trinity ? 0.25 : 0.9;
    const sun = world.sun(sunDir, trinity ? '#ff9a70' : '#fff2dc', trinity ? 0.04 : 2.2, { shadows: true, extent: trinity ? 30 : 700, tx: 0, tz: trinity ? 4 : -400, map: 2048 });
    // the flash: a hard light from ground zero, then the afterglow
    const flash = new T.DirectionalLight('#fff6e8', 0);
    flash.position.set(GZ[0], 1500, GZ[1]);
    flash.target.position.set(0, 0, 0);
    flash.castShadow = true;
    flash.shadow.mapSize.set(2048, 2048);
    Object.assign(flash.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 100, far: 30000 });
    flash.shadow.bias = -0.0005;
    world.scene.add(flash, flash.target);
    let ground;
    if (trinity) {
      // the Jornada del Muerto: flat scrub desert, the Oscura range beyond
      ground = add(world, new T.Mesh(new T.PlaneGeometry(90000, 90000), new T.MeshStandardMaterial({ color: '#5a4c3c', roughness: 1 })));
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      W3.field(world, { kind: 'sand', cx: 0, cz: -40, sx: 5000, sf: 6000, sn: 140, seg: 200, amp: 0.6, look: { c: ['#6a5a46', '#5a4c3c', '#3a3026'] } });
      W3.tufts(world, { seed: seed + 3, dry: true, count: 1600, x0: -60, x1: 60, z0: -160, z1: 18, density: 0.55, size: 0.9, color: '#6a6250' });
      W3.mountains(world, { seed: (seed % 11) + 2, x0: -30000, x1: 30000, z0: GZ[1] - 6000, z1: GZ[1] - 26000, height: 1500, rise: 5000, freq: 0.00018, rock: '#4a3e34', rock2: '#2e2620', veg: '#3a3428', vegAmt: 0.3, vegLine: 900, haze: '#1a161c', hazeDensity: 0.00005, hazeMax: 0.6, segX: 200, segZ: 60 });
      // the steel tower's lamps before the shot
      const lamp = add(world, new T.Mesh(new T.SphereGeometry(3, 8, 6), new T.MeshBasicMaterial({ color: '#ffd8a0', fog: false })));
      lamp.position.set(GZ[0], 30, GZ[1]);
      world.on((t) => (lamp.visible = t < tf));
    } else {
      // the hills east of the city where the camera stands, the delta, the bay and its islands
      const hillH = (x, z) => {
        const d = z - (GZ[1] + 3400); // metres from the foot of the hills toward the camera
        return Math.max(0, d) * 0.19 + (W3.fbm(x * 0.004 + 2, z * 0.004, 4) - 0.5) * 60 * Math.min(1, Math.max(0, d) / 400);
      };
      W3.field(world, { kind: 'grass', base: hillH, cx: 0, cz: GZ[1] + 3600, sx: 7000, sf: 9000, sn: 4200, seg: 220, look: { c: ['#4e5a3a', '#3e4a30', '#2a3020'] } });
      ground = add(world, new T.Mesh(new T.PlaneGeometry(90000, 90000), new T.MeshStandardMaterial({ color: '#4a5238', roughness: 1 })));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.4;
      ground.receiveShadow = true;
      const bay = add(world, new T.Mesh(new T.PlaneGeometry(60000, 30000), new T.MeshStandardMaterial({ color: '#6e8290', roughness: 0.15, metalness: 0.3 })));
      bay.rotation.x = -Math.PI / 2;
      bay.position.set(0, 0.8, GZ[1] - 3400 - 15000);
      const city = deltaCity(world, { gz: GZ, half: 2700 });
      world.city = city;
      // hills round the delta on both sides, islands out in the bay
      for (const s of [-1, 1]) W3.mountains(world, { seed: (seed % 7) + (s > 0 ? 4 : 1), x0: s < 0 ? -16000 : 3400, x1: s < 0 ? -3400 : 16000, z0: 2000, z1: GZ[1] - 8000, height: 520, rise: 2200, freq: 0.0005, rock: '#5a5a4a', rock2: '#3a3a30', veg: '#34402c', vegAmt: 0.85, vegLine: 700, haze: '#a4b0b8', hazeDensity: 0.00007, hazeMax: 0.7, segX: 160, segZ: 80 });
      W3.mountains(world, { seed: (seed % 5) + 9, x0: -9000, x1: 9000, z0: GZ[1] - 7000, z1: GZ[1] - 16000, height: 620, rise: 1800, freq: 0.0004, peaks: [{ x: -1800, z: GZ[1] - 9000, h: 500, r: 900, pow: 1.4 }], rock: '#5a5e58', rock2: '#3e423c', veg: '#3a4636', vegAmt: 0.8, vegLine: 500, haze: '#a8b4bc', hazeDensity: 0.00008, hazeMax: 0.8, segX: 160, segZ: 60 });
      // pines on the hillside in front of the lens
      W3.trees(world, { kind: 'conifer', pine: 1, count: 160, seed: seed + 5, x0: -900, x1: 900, z0: GZ[1] + 6000, z1: GZ[1] + 7300, scale: 1.5, density: 0.6, avoid: (x, z) => Math.abs(x + 60) < 160 && z > GZ[1] + 6850 });
    }
    world.on((t) => {
      const e = t - tf;
      flash.intensity = e < 0 ? 0 : 20 * Math.exp(-e * 1.8) + (trinity ? 0.9 * Math.exp(-e / 6) : 0.5 * Math.exp(-e / 3));
      if (trinity) {
        // dawn comes up behind the cloud
        sun.intensity = 0.04 + 0.9 * sstep(0, 14, e);
        world.hemi.intensity = 0.25 + 0.45 * sstep(0, 12, e);
      }
    });
    const M = mushroom(world, trinity
      ? { x: GZ[0], z: GZ[1], t0: tf, speed: 9, burstH: 30, scale: 1, sunDir: [0.9, 0.18, -0.3], sunCol: '#ffb488', sunI: 1.5, ambCol: '#5a4c6a', ambI: 0.35, dustCol: '#9a8266', dustStem: true, glow: 1.2 }
      : { x: GZ[0], z: GZ[1], t0: tf, speed: 8.5, burstH: 580, scale: 1.1, sunDir, sunCol: '#fff2e0', sunI: 1.05, ambCol: '#7a8898', ambI: 0.55, dustCol: '#6a5e52', stemDust: 0.55, skirt: 1.3, glow: 0.8 });
    if (!trinity) {
      // the blast runs out through the city: roofs go down, fires start, smoke rises from the ruins
      const C = world.city, m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3();
      const flat = C.blocks.map((b) => Math.hypot(b.x - GZ[0], b.z - GZ[1]));
      let lastR = -1;
      world.on((t) => {
        const R = t < tf ? 0 : Math.min(3600, (t - tf) * 8.5 * 380);
        if (Math.abs(R - lastR) < 1) return;
        lastR = R;
        C.blocks.forEach((b, i) => {
          const hit = flat[i] < R ? Math.max(0.15, Math.min(1, (flat[i] - 900) / 2700)) : 1;
          ps.set(b.x, (b.h * hit) / 2, b.z);
          sc.set(b.w, b.h * hit, b.d);
          m4.compose(ps, q, sc);
          C.im.setMatrixAt(i, m4);
        });
        C.im.instanceMatrix.needsUpdate = true;
      });
      const fires = [], smokes = [];
      for (let i = 0; i < 26; i++) {
        const a = hh(i * 2.7) * TAU, r = 200 + Math.pow(hh(i * 4.3), 0.8) * 1900;
        const x = GZ[0] + Math.cos(a) * r, z = GZ[1] + Math.sin(a) * r;
        if (C.inRiver(x, z, 10)) continue;
        fires.push({ x, y: 2, z, size: 30 + hh(i) * 40, inten: 0.5, wide: 3, t0: tf + 0.6 + (r / 380 / 8.5) + hh(i * 9) * 1.5 });
        smokes.push({ x, y: 30, z, size: 160 + hh(i * 3) * 140, rise: 900, lit: 0.35, dark: 0.06, alpha: 0.75, life: 16, t0: tf + 1 + hh(i * 5) * 2 });
      }
      // fires break out behind the blast; smoke climbs from them and drifts inland
      W3.particles(world, {
        count: fires.length * 8,
        tex: 'flame',
        additive: true,
        order: 12,
        fogFade: 0.5,
        fn: (i, t, out) => {
          const f = fires[Math.floor(i / 8)];
          const age = t - f.t0;
          if (age < 0) return;
          const life = 0.7 + hh(i * 3.1) * 0.5;
          const ph = ((t + hh(i * 7.7) * life) % life) / life;
          out.x = f.x + (hh(i * 1.3) - 0.5) * f.size * 1.8;
          out.z = f.z + (hh(i * 2.9) - 0.5) * f.size;
          out.y = f.y + ph * f.size * 0.8;
          out.w = f.size * (0.7 + 0.5 * (1 - ph));
          out.h = out.w * 1.5;
          const g = Math.min(1, age / 1.5) * (1 - ph) * f.inten;
          out.r = 2.6 * g;
          out.g = 1.1 * g;
          out.b = 0.28 * g;
          out.a = 1;
          out.rot = (hh(i * 5.3) - 0.5) * 0.3;
        },
      });
      W3.particles(world, {
        count: smokes.length * 9,
        tex: 'puff',
        order: 9,
        fn: (i, t, out) => {
          const s = smokes[Math.floor(i / 9)];
          const age = t - s.t0;
          if (age < 0) return;
          const life = s.life * (0.8 + hh(i * 1.7) * 0.4);
          const ph = Math.min(age / life + hh(i * 3.3) * 0.5, 1.4);
          out.x = s.x + (hh(i * 2.1) - 0.5) * s.size * 0.6 + 60 * ph * life;
          out.z = s.z + (hh(i * 4.2) - 0.5) * s.size * 0.6 - 20 * ph * life;
          out.y = s.y + ph * s.rise;
          out.w = out.h = s.size * (0.5 + ph * 1.8);
          const li = Math.max(0, 1 - ph * 2.5) * 0.35;
          out.r = 0.1 + 0.9 * li;
          out.g = 0.09 + 0.45 * li;
          out.b = 0.09 + 0.15 * li;
          out.a = Math.min(1, age / 1.2) * Math.min(1, (1.4 - ph) * 2) * s.alpha;
          out.rot = hh(i * 8.8) * TAU + ph * 0.5;
        },
      });
    }
    if (trinity) {
      // observers face-down in the dark, feet toward the tower; after the flash they get up and turn
      const list = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ x: -8.5 + i * 2.7 + hh(i) * 0.6, z: 3.5 + (i % 2) * 1.3 + hh(i * 3), heading: Math.PI + (hh(i * 5) - 0.5) * 0.3, speed: 0 }));
      let obs = null;
      world.on((t) => {
        if (!obs) return;
        obs.forEach((q, i) => {
          const tu = tf + 3.2 + i * 0.45;
          q.pose = t < tu ? 'prone' : t < tu + 1.4 ? 'kneel' : 'stand';
          q.spec.heading = t < tu + 1.4 ? list[i].h0 : list[i].h0 + (-Math.PI + 0.15 * (i - 3) * 0.3 - list[i].h0 + Math.PI) * sstep(tu + 1.4, tu + 3, t);
        });
      });
      list.forEach((s) => (s.h0 = s.heading));
      obs = W3.people(world, 'civ', 'prone', list, { rifle: false, pack: false, pal: { tunic: '#4a463e', trousers: '#2e2a26', boots: '#141210', skin: '#c49a80', helmet: 'fedora', helmetCol: '#2a2622' } });
      world.camFn = (t, c) => {
        const k = sstep(tf, (world.dur || 12) * 0.95, t);
        c.position.set(-1.5, 1.05 + 0.25 * k, 13 + 1.5 * k);
        c.fov = 34 + 16 * k;
        c.updateProjectionMatrix();
        c.lookAt(0, 250 + 2600 * k * k, GZ[1]);
      };
    } else {
      world.camFn = (t, c) => {
        const d = world.dur || 12;
        const k = sstep(tf + 0.4, tf + 0.7 * (d - tf), t);
        const top = M.geo(Math.max(0, t - tf) * 8.5).top;
        const cz = GZ[1] + 7000, cy = world.height ? world.height(-60, cz) + 12 : 650;
        c.position.set(-60, cy, cz);
        c.fov = 32 + 24 * k;
        c.updateProjectionMatrix();
        // hold on the waking city, then tilt up with the cloud and keep its head in frame
        c.lookAt(0, lerp(0, cy + (top - cy) * 0.52, k), GZ[1]);
        // the blast wave reaches the hills a few seconds later
        const hitT = tf + (Math.hypot(7000, cy) / 340) / 8.5;
        const sh = t > hitT ? Math.exp(-(t - hitT) * 3) * 0.004 : 0;
        c.rotation.z += Math.sin(t * 60) * sh;
      };
    }
    return world;
  }
  const flatAtomic = K.__flatAtomic || K.atomic;
  K.__flatAtomic = flatAtomic;
  K.atomic = function (scene, film) {
    if (!use3D()) return flatAtomic(scene, film);
    const p = scene.params || {};
    const trinity = (p.type || 'bombing') === 'test';
    const seed = NF.seedOf(film.id + 'atomic' + (p.city || ''));
    const key = 'atomic|' + film.id + '|' + seed;
    return {
      minDur: 9,
      grade: { sat: trinity ? 0.55 : 0.42, contrast: 1.1, bloom: 0.9, thresh: 0.5, scratch: 0.3, exposure: 1.0 },
      cam: () => ({}),
      post: (t) => {
        const e = t - (trinity ? 2.2 : 2.8);
        return { flash: e >= 0 && e < 1.6 ? (1 - e / 1.6) * 0.95 : 0 };
      },
      draw: (S, t, info) => {
        const world = W3.cached(key, () => atomicWorld(p, seed, trinity));
        world.dur = info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => {
          g.drawImage(cv, 0, 0, W, H);
          if (!trinity) {
            // the image drains to grey, like ash
            const k = sstep(info.dur * 0.72, info.dur, t);
            if (k > 0) {
              g.fillStyle = `rgba(118,116,112,${0.75 * k})`;
              g.fillRect(0, 0, W, H);
            }
          }
        });
      },
    };
  };

  /* ------------------------------------------------------------------ the Enigma in U-110, and Station HYPO */
  /* the three-rotor service machine in its oak case: 34 x 28 cm; keyboard, lampboard with round
     glass windows, the rotor thumbwheels standing out of the lid plate, the plugboard in front */
  function enigmaMachine() {
    const g = new T.Group();
    const oak = S3.surfMat('wood', 0.12, { bump: 0.6, mat: { color: '#6a4424', roughness: 0.55 } });
    const black = new T.MeshStandardMaterial({ color: '#16161a', roughness: 0.45, metalness: 0.35 });
    const plate = new T.MeshStandardMaterial({ color: '#202024', roughness: 0.6, metalness: 0.5 });
    const addm = (m) => (g.add(m), (m.castShadow = m.receiveShadow = true), m);
    // the case: base, sides, the hinged lid thrown back, the front flap down over the plugboard
    addm(W3.box(0.34, 0.012, 0.3, oak, 0, 0.006, 0));
    for (const s of [-1, 1]) addm(W3.box(0.012, 0.15, 0.3, oak, s * 0.164, 0.075, 0));
    addm(W3.box(0.34, 0.15, 0.012, oak, 0, 0.075, -0.144));
    const lid = new T.Group();
    lid.add(W3.box(0.34, 0.012, 0.3, oak, 0, 0, -0.15));
    for (const s of [-1, 1]) lid.add(W3.box(0.012, 0.06, 0.3, oak, s * 0.164, 0.03, -0.15));
    lid.position.set(0, 0.15, -0.15);
    lid.rotation.x = -1.95;
    lid.traverse((m) => m.isMesh && (m.castShadow = true));
    g.add(lid);
    const flap = addm(W3.box(0.34, 0.012, 0.09, oak, 0, 0.004, 0.2));
    void flap;
    // the machine's top plate, the rotor cover with three windows, the thumbwheels
    addm(W3.box(0.316, 0.01, 0.27, plate, 0, 0.13, 0));
    addm(W3.box(0.13, 0.03, 0.07, plate, 0, 0.148, -0.095));
    const knurl = new T.MeshStandardMaterial({ color: '#a8a296', roughness: 0.35, metalness: 0.75 });
    for (let i = 0; i < 3; i++) {
      const w = addm(new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.012, 24), knurl));
      w.rotation.z = Math.PI / 2;
      w.position.set(-0.03 + i * 0.03, 0.165, -0.095);
      const win = addm(W3.box(0.012, 0.012, 0.004, new T.MeshStandardMaterial({ color: '#e0d8c4', roughness: 0.4 }), -0.03 + i * 0.03, 0.16, -0.058));
      void win;
    }
    // lampboard and keyboard, lettered QWERTZUIO / ASDFGHJK / PYXCVBNML
    const letters = ['QWERTZUIO', 'ASDFGHJK', 'PYXCVBNML'];
    const kc = S3.mk(512, 128), kg = kc.getContext('2d');
    kg.fillStyle = '#0c0c0e';
    kg.fillRect(0, 0, 512, 128);
    kg.font = '700 26px "Courier Prime", monospace';
    kg.textAlign = 'center';
    kg.textBaseline = 'middle';
    const all = letters.join('');
    for (let i = 0; i < 26; i++) {
      const x = (i % 13) * 39 + 20, y = Math.floor(i / 13) * 64 + 32;
      kg.fillStyle = '#e8e2d2';
      kg.beginPath();
      kg.arc(x, y, 17, 0, TAU);
      kg.fill();
      kg.fillStyle = '#141414';
      kg.fillText(all[i], x, y + 1);
    }
    const kt = new T.CanvasTexture(kc);
    kt.colorSpace = T.SRGBColorSpace;
    const lamps = [];
    let idx = 0;
    letters.forEach((row, r) => {
      for (let k = 0; k < row.length; k++, idx++) {
        const x = -0.12 + k * 0.03 + (r === 1 ? 0.015 : 0);
        const u0 = ((idx % 13) * 39 + 3) / 512, u1 = ((idx % 13) * 39 + 37) / 512;
        const v1 = 1 - (Math.floor(idx / 13) * 64 + 15) / 128, v0 = 1 - (Math.floor(idx / 13) * 64 + 49) / 128;
        const key = new T.CylinderGeometry(0.0082, 0.0082, 0.008, 16);
        const uv = key.attributes.uv, nor = key.attributes.normal, pos = key.attributes.position;
        for (let q = 0; q < uv.count; q++)
          if (nor.getY(q) > 0.5) uv.setXY(q, u0 + (0.5 + (pos.getX(q) / 0.0082) * 0.5) * (u1 - u0), v0 + (0.5 - (pos.getZ(q) / 0.0082) * 0.5) * (v1 - v0));
          else uv.setXY(q, 0.001, 0.001);
        const km = addm(new T.Mesh(key, new T.MeshStandardMaterial({ map: kt, roughness: 0.3 })));
        km.position.set(x, 0.14, 0.035 + r * 0.03);
        const stem = addm(new T.Mesh(new T.CylinderGeometry(0.002, 0.002, 0.01, 6), black));
        stem.position.set(x, 0.132, 0.035 + r * 0.03);
        const lamp = addm(new T.Mesh(new T.CircleGeometry(0.0078, 16), new T.MeshStandardMaterial({ color: '#6a6458', roughness: 0.2, emissive: '#000000' })));
        lamp.rotation.x = -Math.PI / 2;
        lamp.position.set(x, 0.1365, -0.045 + r * 0.024);
        lamps.push(lamp);
      }
    });
    // the plugboard across the front, with a few cables looped between its sockets
    addm(W3.box(0.3, 0.07, 0.008, black, 0, 0.06, 0.148));
    for (let i = 0; i < 26; i++) {
      const sk = addm(new T.Mesh(new T.CircleGeometry(0.0035, 8), new T.MeshStandardMaterial({ color: '#8a8478', roughness: 0.3, metalness: 0.7 })));
      sk.position.set(-0.13 + (i % 13) * 0.0215, 0.078 - Math.floor(i / 13) * 0.03, 0.153);
    }
    for (let i = 0; i < 6; i++) {
      const c = new T.Mesh(new T.TorusGeometry(0.025 + hh(i) * 0.03, 0.0022, 6, 18, Math.PI), new T.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.5 }));
      c.position.set(-0.1 + i * 0.04, 0.05, 0.158);
      c.rotation.z = Math.PI;
      c.rotation.y = (hh(i * 3) - 0.5) * 0.5;
      g.add(c);
    }
    g.userData.lamps = lamps;
    return g;
  }
  /* U-110, 9 May 1941: the abandoned control room, listing, water over the deck plates. Daylight falls
     down the conning-tower ladder; a torch picks out the machine as the boarding officer lifts it. */
  function uboatWorld(seed) {
    const world = baseWorld({ fov: 44, near: 0.03, far: 60 });
    world.scene.background = new T.Color('#020203');
    world.scene.fog = new T.FogExp2(new T.Color('#0a0c0c'), 0.09);
    world.hemi.intensity = 0.3;
    world.hemi.color.set('#8a9aa0');
    world.hemi.groundColor.set('#1a1a18');
    const hullM = new T.MeshStandardMaterial({ color: '#4e524c', roughness: 0.55, metalness: 0.45, side: T.BackSide });
    const hull = add(world, new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 14, 40, 1, true), hullM));
    hull.rotation.z = Math.PI / 2;
    hull.position.y = 1.35;
    const ribM = new T.MeshStandardMaterial({ color: '#3a3e3a', roughness: 0.5, metalness: 0.6 });
    for (let x = -6.5; x <= 6.5; x += 0.62) {
      const rib = add(world, new T.Mesh(new T.TorusGeometry(2.14, 0.05, 6, 40), ribM));
      rib.rotation.y = Math.PI / 2;
      rib.position.set(x, 1.35, 0);
    }
    // pipe runs along both sides and overhead, a few painted red and yellow for their services
    for (let i = 0; i < 16; i++) {
      const a = (i < 8 ? 0.35 + i * 0.16 : Math.PI - 0.35 - (i - 8) * 0.16);
      const r = 0.025 + hh(i) * 0.035;
      const col = i % 5 === 0 ? '#7a2a1c' : i % 7 === 0 ? '#8a7a2a' : hh(i * 3) < 0.5 ? '#5e625a' : '#6a5a44';
      const pipe = add(world, new T.Mesh(new T.CylinderGeometry(r, r, 14, 8), new T.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.6 })));
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, 1.35 + Math.sin(a) * 2.02, Math.cos(a) * 2.02);
    }
    // gauges, valve wheels, the depth-gauge panel, a chart table on the far side
    const dial = new T.MeshStandardMaterial({ color: '#d8d0bc', roughness: 0.4, emissive: '#1a1810' });
    for (let i = 0; i < 10; i++) {
      const gge = add(world, new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.04, 20), new T.MeshStandardMaterial({ color: '#2a2a28', roughness: 0.4, metalness: 0.6 })));
      gge.rotation.x = Math.PI / 2;
      gge.position.set(-2.6 + i * 0.36, 1.85 + (i % 2) * 0.24, -1.72);
      const face = add(world, new T.Mesh(new T.CircleGeometry(0.068, 20), dial));
      face.position.set(-2.6 + i * 0.36, 1.85 + (i % 2) * 0.24, -1.69);
      const wv = add(world, new T.Mesh(new T.TorusGeometry(0.11, 0.013, 6, 22), new T.MeshStandardMaterial({ color: '#8a2018', roughness: 0.5 })));
      wv.position.set(-2.4 + i * 0.4, 1.3, -1.66);
      for (let k = 0; k < 3; k++) {
        const sp = add(world, W3.box(0.2, 0.012, 0.012, wv.material, -2.4 + i * 0.4, 1.3, -1.66));
        sp.rotation.z = (k / 3) * Math.PI;
      }
    }
    const table = add(world, W3.box(1.1, 0.05, 0.6, new T.MeshStandardMaterial({ color: '#4a3a2a', roughness: 0.6 }), 1.8, 0.95, 1.2));
    void table;
    // the periscope well and the ladder up through the conning-tower hatch
    add(world, W3.cyl(0.13, 0.13, 3.6, new T.MeshStandardMaterial({ color: '#2a2c2a', roughness: 0.35, metalness: 0.8 }), 16)).position.set(-2.2, 1.3, 0.35);
    const ladM = new T.MeshStandardMaterial({ color: '#5a5a54', roughness: 0.4, metalness: 0.7 });
    for (const s of [-1, 1]) add(world, W3.box(0.04, 3.4, 0.04, ladM, 2.4 + s * 0.22, 1.9, -0.3));
    for (let k = 0; k < 10; k++) add(world, W3.box(0.44, 0.03, 0.03, ladM, 2.4, 0.4 + k * 0.33, -0.3));
    // daylight down the hatch: a cold shaft onto the wet plates
    const shaft = new T.SpotLight('#cfe0ea', 40, 9, 0.28, 0.6, 1.6);
    shaft.position.set(2.4, 4.4, -0.3);
    shaft.target.position.set(2.2, 0, -0.1);
    shaft.castShadow = true;
    world.scene.add(shaft, shaft.target);
    W3.particles(world, {
      count: 40,
      tex: 'puff',
      additive: true,
      order: 12,
      fn: (i, t, out) => {
        const k = hh(i * 3.1);
        out.x = 2.4 + (hh(i * 1.7) - 0.5) * 0.5 * (1 - k);
        out.y = 0.2 + k * 3.8;
        out.z = -0.3 + (hh(i * 2.3) - 0.5) * 0.5 * (1 - k);
        out.w = out.h = 0.5 + (1 - k) * 0.6;
        const b = 0.035 * (0.6 + 0.4 * Math.sin(t * 0.7 + i));
        out.r = b;
        out.g = b * 1.05;
        out.b = b * 1.12;
        out.a = 1;
      },
    });
    // the deck plates under a few centimetres of sea, sloshing with the list of the boat
    const water = add(world, new T.Mesh(new T.PlaneGeometry(14, 3.2, 60, 16), new T.MeshStandardMaterial({ color: '#06090a', roughness: 0.04, metalness: 0.5, transparent: true, opacity: 0.85 })));
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.52;
    const wp = water.geometry.attributes.position, w0 = Float32Array.from(wp.array);
    add(world, new T.Mesh(new T.PlaneGeometry(14, 3.2), new T.MeshStandardMaterial({ color: '#2a2c28', roughness: 0.7, metalness: 0.5 }))).rotation.x = -Math.PI / 2;
    world.scene.children[world.scene.children.length - 1].position.y = -0.6;
    // the machine on its shelf; the officer lifts it and turns for the ladder
    const shelfM = new T.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.6 });
    add(world, W3.box(0.7, 0.04, 0.45, shelfM, -0.6, 0.9, -1.25)).castShadow = true;
    const em = enigmaMachine();
    world.scene.add(em);
    const box = new T.Vector3();
    // off the shelf and turned to the lens, held against his chest
    const lift = (t) => {
      const d = world.dur || 12;
      const k = sstep(d * 0.0, d * 0.4, t + d * 0.12);
      box.set(lerp(-0.6, -0.3, k), lerp(0.93, 0.98, sstep(0, 0.4, k)), lerp(-1.25, -0.42, k));
      return box;
    };
    world.on((t) => {
      const p = lift(t);
      em.position.copy(p);
      em.rotation.y = 0.12 + 0.5 * sstep(0.3, 1, (t - (world.dur || 12) * 0.3) / ((world.dur || 12) * 0.32));
      const lamps = em.userData.lamps;
      const on = Math.floor(t * 1.3) % lamps.length;
      lamps.forEach((l, i) => l.material.emissive.set(i === (on * 7) % lamps.length && (t * 1.3) % 1 < 0.55 ? '#ffcf80' : '#000000'));
      for (let i = 0; i < wp.count; i++) wp.setZ(i, w0[i * 3 + 2] + Math.sin(w0[i * 3] * 0.8 + t * 1.3) * 0.02 + Math.sin(w0[i * 3 + 1] * 2.1 - t * 0.9) * 0.012);
      wp.needsUpdate = true;
    });
    const officer = { tunic: '#141a2a', trousers: '#141a2a', boots: '#0c0c0c', skin: '#c49a80', helmet: 'cap', helmetCol: '#12151c', belt: '#101010' };
    W3.people(world, 'uk', 'stand', [{ x: -0.35, z: -0.8, y: -0.55, heading: 0.35, speed: 0, grip: (t) => {
      const p = lift(t);
      return { L: [p.x + 0.18, p.y + 0.06, p.z + 0.02], R: [p.x - 0.18, p.y + 0.06, p.z + 0.02] };
    } }], { rifle: false, pack: false, pal: officer });
    // a rating with the torch, another on the ladder taking the books up
    const torch = new T.SpotLight('#fff0d4', 26, 10, 0.32, 0.5, 1.8);
    torch.castShadow = true;
    torch.shadow.mapSize.set(1024, 1024);
    world.scene.add(torch, torch.target);
    W3.people(world, 'sailor', 'reach', [{ x: 2.4, z: 0.05, y: 0.45, heading: 0, speed: 0 }], { rifle: false, pack: false });
    world.on((t) => {
      torch.position.set(1.2 + Math.sin(t * 0.8) * 0.06, 1.35 + Math.sin(t * 1.6) * 0.03, 0.95);
      const p = lift(t);
      torch.target.position.set(p.x + Math.sin(t * 0.5) * 0.08, p.y + 0.1, p.z);
    });
    const red = new T.PointLight('#ff3a24', 1.4, 7, 2);
    red.position.set(-3, 2.6, 0.6);
    world.scene.add(red);
    // the camera: low in the water at the far end, rolled with the list of the boat
    world.camFn = (t, c) => {
      const k = world.dur ? clamp(t / world.dur) : 0;
      const e = k * k * (3 - 2 * k);
      c.position.set(lerp(1.5, 1.1, e), lerp(1.05, 1.0, e), lerp(1.15, 0.85, e));
      const tilt = 0.14 + Math.sin(t * 0.6) * 0.012;
      c.up.set(Math.sin(tilt), Math.cos(tilt), 0);
      c.lookAt(lerp(-0.7, -0.4, e), lerp(0.95, 0.98, e), lerp(-1.0, -0.6, e));
    };
    return world;
  }
  /* a Lockheed P-38 as a silhouette: the twin booms, the pod, the long straight wing */
  function p38() {
    const g = new T.Group();
    const m = new T.MeshStandardMaterial({ color: '#5a5e52', roughness: 0.6, metalness: 0.3 });
    g.add(W3.box(2.2, 0.35, 15.8, m, 0, 0, 0));
    for (const s of [-1, 1]) {
      const b = new T.Mesh(new T.CylinderGeometry(0.42, 0.3, 11.5, 10), m);
      b.rotation.x = Math.PI / 2;
      b.position.set(0.4, 0, s * 2.4);
      b.rotation.z = Math.PI / 2;
      g.add(b);
      g.add(W3.box(1.4, 1.9, 0.12, m, -5.2, 0.6, s * 2.4));
    }
    const pod = new T.Mesh(new T.CapsuleGeometry(0.55, 3.4, 4, 10), m);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(1.4, 0.1, 0);
    g.add(pod);
    g.add(W3.box(0.9, 0.12, 5.2, m, -5.6, 0.25, 0));
    return g;
  }
  /* Station HYPO: the windowless basement at Pearl Harbor where the Navy's codebreakers worked */
  function hypoWorld(seed) {
    const world = baseWorld({ fov: 38, near: 0.05, far: 80 });
    world.scene.background = new T.Color('#050505');
    world.scene.fog = new T.FogExp2(new T.Color('#141210'), 0.045);
    world.hemi.intensity = 0.35;
    world.hemi.color.set('#8a8a80');
    const floor = add(world, new T.Mesh(new T.PlaneGeometry(24, 16), S3.surfMat('wood', 0.5, { mat: { color: '#4a3a2c', roughness: 0.65 } })));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const wallM = new T.MeshStandardMaterial({ color: '#6a665a', roughness: 0.9 });
    add(world, W3.box(24, 3.2, 0.2, wallM, 0, 1.6, -6.1));
    for (const s of [-1, 1]) add(world, W3.box(0.2, 3.2, 14, wallM, s * 9, 1.6, -0.5));
    add(world, W3.box(24, 0.1, 16, new T.MeshStandardMaterial({ color: '#3a3830', roughness: 1 }), 0, 3.2, 0));
    // the wall chart of the Pacific, the Solomons ringed, a pin going in at Bougainville
    const chartC = NF.mapTexture ? NF.mapTexture('pacific', 2048, 1100, { lang: NF.lang || 'en', year: 1943 }) : null;
    let pin = null;
    if (chartC) {
      const ct = new T.CanvasTexture(chartC);
      ct.colorSpace = T.SRGBColorSpace;
      const chart = add(world, new T.Mesh(new T.PlaneGeometry(5.6, 3.0), new T.MeshStandardMaterial({ map: ct, roughness: 0.85 })));
      chart.position.set(0, 1.75, -5.98);
      const q = chartC.proj(155.5, -6.2);
      pin = add(world, new T.Mesh(new T.SphereGeometry(0.03, 12, 8), new T.MeshStandardMaterial({ color: '#c01c1c', roughness: 0.3, emissive: '#300404' })));
      pin.position.set(-2.8 + (q[0] / 2048) * 5.6, 1.75 + 1.5 - (q[1] / 1100) * 3.0, -5.92);
    }
    const cl = new T.SpotLight('#ffe8c8', 22, 0, 0.75, 0.7, 2);
    cl.position.set(0, 3.0, -3.2);
    cl.target.position.set(0, 1.7, -6);
    world.scene.add(cl, cl.target);
    // IBM tabulators and card sorters along the side wall
    const grey = new T.MeshStandardMaterial({ color: '#6a6e6a', roughness: 0.5, metalness: 0.3 });
    for (let i = 0; i < 5; i++) {
      const x = -7.9, z = -4.4 + i * 1.9;
      add(world, W3.box(1.2, 1.15, 1.5, grey, x, 0.58, z)).castShadow = true;
      add(world, W3.box(0.5, 0.2, 0.9, new T.MeshStandardMaterial({ color: '#c8c0a8', roughness: 0.8 }), x + 0.2, 1.24, z));
      for (let k = 0; k < 4; k++) add(world, new T.Mesh(new T.CircleGeometry(0.05, 12), new T.MeshStandardMaterial({ color: '#d8d0bc', emissive: '#2a2618' }))).position.set(x + 0.61, 0.95, z - 0.45 + k * 0.3);
    }
    // desks in rows under green-shaded lamps, heaped with intercept sheets
    const deskM = new T.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.5 });
    const paper = new T.MeshStandardMaterial({ color: '#dcd4bc', roughness: 0.9 });
    const desks = [];
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) {
        const x = -4 + c * 3.4, z = -3.4 + r * 2.7;
        add(world, W3.box(1.8, 0.06, 0.9, deskM, x, 0.76, z)).receiveShadow = true;
        for (const dx of [-0.8, 0.8]) for (const dz of [-0.4, 0.4]) add(world, W3.box(0.05, 0.74, 0.05, deskM, x + dx, 0.37, z + dz));
        for (let k = 0; k < 5; k++) {
          const p = add(world, new T.Mesh(new T.PlaneGeometry(0.22, 0.3), paper));
          p.rotation.x = -Math.PI / 2;
          p.rotation.z = (hh(r * 9 + c * 3 + k) - 0.5) * 0.6;
          p.position.set(x - 0.5 + hh(k * 3 + c) * 1.0, 0.792 + k * 0.001, z - 0.2 + hh(k * 5 + r) * 0.4);
        }
        const L = new T.SpotLight('#ffd8a0', 7, 0, 0.85, 0.8, 2);
        L.position.set(x + 0.45, 1.3, z - 0.25);
        L.target.position.set(x - 0.1, 0.78, z);
        world.scene.add(L, L.target);
        const shade = add(world, new T.Mesh(new T.CylinderGeometry(0.08, 0.15, 0.1, 16, 1, true), new T.MeshStandardMaterial({ color: '#1e4a2c', roughness: 0.25, side: T.DoubleSide, emissive: '#0a2012' })));
        shade.position.set(x + 0.45, 1.33, z - 0.25);
        add(world, W3.box(0.02, 0.5, 0.02, deskM, x + 0.45, 1.05, z - 0.25));
        desks.push({ x, z });
      }
    // cigarette smoke hanging in the lamplight
    W3.particles(world, {
      count: 30,
      tex: 'puff',
      order: 10,
      fn: (i, t, out) => {
        const d = desks[i % desks.length];
        const ph = ((t * 0.05 + hh(i * 3.3)) % 1);
        out.x = d.x + 0.3 + Math.sin(t * 0.2 + i) * 0.3;
        out.y = 1.2 + ph * 1.6;
        out.z = d.z + (hh(i * 5) - 0.5) * 0.6;
        out.w = out.h = 0.4 + ph * 1.4;
        out.r = out.g = 0.5;
        out.b = 0.48;
        out.a = 0.1 * Math.sin(ph * Math.PI);
        out.rot = i + ph;
      },
    });
    W3.people(world, 'civ', 'sit_write', desks.map((d) => ({ x: d.x, z: d.z + 0.75, heading: Math.PI, speed: 0, y: 0.05 })), { rifle: false, pack: false, pal: { tunic: '#7a6e50', trousers: '#4a4234', boots: '#111', skin: '#c49a80', hair: '#2a1f16' } });
    // an officer at the chart with the pin
    W3.people(world, 'civ', 'point', [{ x: 0.9, z: -5.1, heading: Math.PI + 0.3, speed: 0 }], { rifle: false, pack: false, pal: { tunic: '#7a6e50', trousers: '#4a4234', boots: '#111', skin: '#c49a80', hair: '#3a2e20' } });
    world.on((t) => {
      if (pin) pin.visible = t > (world.dur || 12) * 0.3;
    });
    world.camFn = (t, c) => {
      const d = world.dur || 12;
      const k = clamp(t / d);
      const e = k * k * (3 - 2 * k);
      c.position.set(lerp(2.2, 0.9, e), lerp(1.95, 1.75, e), lerp(5.6, -1.2, e));
      c.lookAt(pin ? lerp(0, pin.position.x * 0.9, e) : 0, lerp(1.3, 1.75, e), -6);
    };
    return world;
  }
  /* over Bougainville, 18 April 1943: the Betty trailing fire and smoke low over the jungle, a P-38
     pulling away above it, the volcano beyond */
  function bougainvilleWorld(seed) {
    const world = baseWorld({ fov: 40, near: 1, far: 30000 });
    const sunDir = [0.5, 0.55, 0.65];
    W3.skyDome(world, 'day', { top: '#3e5a82', mid: '#7a96b0', hor: '#c0ccd0', cloud: '#e4e6e4', cloudAmt: 0.45, sunDir, seed: seed % 97, horizonFog: '#b8c4c8', horizonFogAmt: 0.6, horizonFogH: 0.08 });
    world.scene.fog = new T.FogExp2(new T.Color('#aebcc0'), 0.00018);
    world.hemi.color.set('#b8c8d8');
    world.hemi.groundColor.set('#2a3420');
    world.hemi.intensity = 0.9;
    world.sun(sunDir, '#fff4e0', 2.0, { shadows: false });
    // the canopy: a rolling field of dark green, trees standing out of it, the volcano in the haze
    W3.field(world, { kind: 'jungle', cx: 0, cz: -600, sx: 3000, sf: 4000, sn: 1200, seg: 180, amp: 18, look: { c: ['#2e4424', '#26381e', '#1a2614'] } });
    W3.trees(world, { kind: 'broadleaf', jungle: true, count: 4200, seed, x0: -900, x1: 500, z0: -1300, z1: -150, scale: 2.4, density: 1 });
    W3.trees(world, { kind: 'palm', count: 500, seed: seed + 3, x0: -900, x1: 500, z0: -1300, z1: -150, scale: 1.6, density: 0.7 });
    const mt = W3.mountains(world, { seed: (seed % 7) + 2, x0: -12000, x1: 12000, z0: -3500, z1: -14000, height: 1800, rise: 3000, freq: 0.0003, peaks: [{ x: 1500, z: -7000, h: 1400, r: 1800, pow: 1.6 }], rock: '#4a5044', rock2: '#34382e', veg: '#2e3e26', vegAmt: 0.9, vegLine: 1500, haze: '#b0bec4', hazeDensity: 0.00012, hazeMax: 0.85, segX: 160, segZ: 60 });
    void mt;
    // the bomber, going down in a long shallow dive, fire at the right wing root
    const betty = W3.plane('betty', { shadows: false });
    world.scene.add(betty);
    const fighter = p38();
    world.scene.add(fighter);
    const path = (t) => {
      const u = t;
      return new T.Vector3(-420 + u * 70, 260 - u * 17 - u * u * 0.6, -620 + u * 16);
    };
    const smoke = [];
    world.on((t) => {
      const p = path(t), p2 = path(t + 0.1);
      betty.position.copy(p);
      betty.lookAt(p2);
      betty.rotateY(-Math.PI / 2);
      betty.rotateX(0.35);
      const f = path(t - 2.4).add(new T.Vector3(10, 55 + t * 6, 30));
      fighter.position.copy(f);
      fighter.lookAt(path(t + 2).add(new T.Vector3(40, 140, 0)));
      fighter.rotateY(-Math.PI / 2);
      fighter.rotateX(-0.5);
      void smoke;
    });
    // the smoke trail it leaves behind, black near the fire and greying as it spreads
    W3.particles(world, {
      count: 300,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const age = (i / 300) * 9;
        const tt = t - age;
        if (tt < -2) return;
        const p = path(tt);
        out.x = p.x + (hh(i * 1.3) - 0.5) * age * 2.2 + age * 3;
        out.y = p.y + age * 1.8 + (hh(i * 2.1) - 0.5) * age * 1.5;
        out.z = p.z + (hh(i * 3.7) - 0.5) * age * 2.2;
        out.w = out.h = 6 + age * 6;
        const v = 0.04 + age * 0.03;
        out.r = v;
        out.g = v;
        out.b = v * 1.05;
        out.a = Math.min(1, 0.85 - age * 0.08);
        out.rot = hh(i) * TAU + age * 0.3;
      },
    });
    W3.particles(world, {
      count: 14,
      tex: 'flame',
      additive: true,
      order: 12,
      fn: (i, t, out) => {
        const p = path(t);
        const ph = ((t * 3 + hh(i * 5.3)) % 1);
        out.x = p.x - 2 - ph * 4;
        out.y = p.y + 0.3 + ph * 1;
        out.z = p.z + 3 + (hh(i * 2.3) - 0.5) * 1.2;
        out.w = 2.2 * (1 - ph) + 0.6;
        out.h = out.w * 1.6;
        const g = 1 - ph;
        out.r = 2.6 * g;
        out.g = 1.2 * g;
        out.b = 0.3 * g;
        out.a = 1;
        out.rot = Math.PI / 2;
      },
    });
    world.camFn = (t, c) => {
      // alongside and a little above, so the smoke streams back across the frame
      const p = path(t);
      c.position.set(p.x + 8, p.y + 14, p.z + 92);
      c.lookAt(p.x - 22, p.y - 6, p.z);
      c.fov = 40;
      c.updateProjectionMatrix();
    };
    return world;
  }
  const flatEnigma = K.__flatEnigma || K.enigma;
  K.__flatEnigma = flatEnigma;
  K.enigma = function (scene, film) {
    const p = scene.params || {};
    const type = p.type || 'enigma';
    if (!use3D() || (type !== 'enigma' && type !== 'cipher-office')) return flatEnigma(scene, film);
    const seed = NF.seedOf(film.id + 'enigma' + type);
    const key = 'enigma|' + film.id + '|' + seed;
    const office = type === 'cipher-office';
    return {
      minDur: 7,
      grade: office ? { sat: 0.62, contrast: 1.12, bloom: 0.55, thresh: 0.7, exposure: 1.0 } : { sat: 0.5, contrast: 1.15, bloom: 0.6, thresh: 0.62, exposure: 1.05 },
      cam: () => ({}),
      post: () => ({ flash: 0 }),
      draw: (S, t, info) => {
        let world, tt = t;
        if (office) {
          // the codebreakers' basement, then the jungle where their work ended
          const cut = info.dur * 0.52;
          if (t < cut) {
            world = W3.cached(key + '|hypo', () => hypoWorld(seed));
            world.dur = cut;
          } else {
            world = W3.cached(key + '|air', () => bougainvilleWorld(seed));
            world.dur = info.dur - cut;
            tt = t - cut;
          }
        } else {
          world = W3.cached(key, () => uboatWorld(seed));
          world.dur = info.dur;
        }
        const cv = world.render(tt, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
      },
    };
  };
  NF.KITS3D = NF.KITS3D || {};
  NF.KITS3D.flag = true;
  const ready3 = (fn) => (...a) => ((T = W3.T()), fn(...a));
  NF.SPECIAL3D = { flagWorld, flagPole, baseWorld, stoneMat, locomotive: ready3(locomotive), coach: ready3(coach), wagonLits: ready3(wagonLits), track: ready3(track) };
})();
