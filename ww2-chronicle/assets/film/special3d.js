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

  /* ------------------------------------------------------------------ flag raisings */
  function flagWorld(p, seed) {
    const world = baseWorld({ fov: 36 });
    const place = p.place || 'summit';
    const nation = p.flag || 'us';
    const M = S3.materials({});
    if (nation === 'pl') {
      // Monte Cassino, 18 May 1944: the Polish flag over the abbey ruins at dawn
      S3.sky(world, { time: 'dawn', seed, fog: 0.012, fogColor: '#8a7466', sunDir: [0.8, 0.14, -0.6], tx: 0, tz: -6, extent: 30, hemi: 1.0 });
      const ground = add(world, new T.Mesh(new T.PlaneGeometry(400, 400), S3.grassMat(60)));
      ground.rotation.x = -Math.PI / 2;
      ground.material.color.set('#9a9480');
      ground.receiveShadow = true;
      const st = stoneMat('#b8ae9a', 0.35);
      const walls = [
        [-7, -9, 14, 7, 0.1],
        [9, -12, 11, 8.5, -0.2],
        [-13, 1, 9, 5, Math.PI / 2 + 0.2],
        [2, -24, 24, 10, 0.05],
      ];
      walls.forEach(([x, z, w, h, r], i) => {
        const wl = W3.ruinWall(w, h, seed + i * 11, st);
        wl.position.set(x, 0, z);
        wl.rotation.y = r;
        world.scene.add(wl);
      });
      S3.rubble(world, [
        { x: 0, z: -3, r: 5, h: 1.6, n: 260 },
        { x: -8, z: -12, r: 6, h: 2.2, n: 300 },
        { x: 9, z: -4, r: 4, h: 1.4, n: 180 },
      ], { color: '#a89c88' });
      // poppies on the slope
      const pop = new T.InstancedMesh(new T.CircleGeometry(0.05, 6), new T.MeshBasicMaterial({ color: '#9a1a14', side: T.DoubleSide }), 900);
      for (let i = 0; i < 900; i++) pop.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(-30 + hh(i) * 60, 0.12 + hh(i * 3) * 0.3, 4 + hh(i * 5) * 30), new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2 + (hh(i * 7) - 0.5), 0, 0)), new T.Vector3(1, 1, 1)));
      add(world, pop);
      const fp = flagPole(world, 'pl', { x: 0.4, y: 1.1, z: -2.6, len: 4.6, fw: 1.5, fh: 0.95, a0: 0.5, a1: 0.08, t0: 0.08, t1: 0.55, poleCol: '#3a2a1c', ry: 0.3 });
      void fp;
      W3.people(world, 'pl', 'advance', [
        { x: -0.4, z: -2.0, heading: 0.9, speed: 0 },
        { x: 1.3, z: -1.7, heading: -0.9, speed: 0 },
      ], { rifle: false, pack: false });
      W3.people(world, 'pl', 'stand', [
        { x: -2.6, z: 0.4, heading: 0.4, speed: 0 },
        { x: 3.2, z: 0.6, heading: -0.5, speed: 0 },
      ], { rifle: true, pack: true });
      // the bugler
      W3.people(world, 'pl', 'toast', [{ x: -1.6, z: 1.8, heading: 0.1, speed: 0 }], { rifle: false, pack: false });
      S3.camPath(world, [
        { t: 0, p: [-3.8, 1.5, 7.2], l: [0.2, 2.4, -2.4], fov: 40 },
        { t: 1, p: [-2.6, 1.3, 5.6], l: [0.3, 3.0, -2.4], fov: 36 },
      ]);
      return world;
    }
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
    if (nation === 'su') {
      // the Reichstag, 2 May 1945: a red flag over the burning city
      S3.sky(world, { time: 'dusk', seed, fog: 0.004, fogColor: '#5a3a2a', sunDir: [-0.5, 0.25, -0.7], tz: -20, extent: 40, hemi: 0.8, skyCols: { top: '#1a1418', mid: '#4a2a22', hor: '#b0582a', cloud: '#3a2420', glow: '#ff6a20' } });
      const roofM = stoneMat('#7a7064', 0.4);
      add(world, W3.box(40, 1, 20, roofM, 0, -0.5, -4));
      const par = add(world, W3.box(40, 1.1, 0.8, roofM, 0, 0.55, -13.6));
      par.castShadow = true;
      // the corner sculpture group as a massive dark plinth
      const plinth = add(world, W3.box(3.2, 2.2, 3.2, roofM, 6, 1.1, -12.5));
      plinth.castShadow = true;
      const statue = add(world, new T.Mesh(new T.CapsuleGeometry(0.9, 2.6, 4, 10), new T.MeshStandardMaterial({ color: '#2a2e2a', roughness: 0.6, metalness: 0.3 })));
      statue.position.set(6, 3.9, -12.5);
      statue.rotation.z = 0.2;
      // the ruined city below, burning
      const ruinM = new T.MeshStandardMaterial({ color: '#4a4640', roughness: 1 });
      for (let i = 0; i < 46; i++) {
        const w = W3.ruinWall(8 + hh(i) * 14, 10 + hh(i * 3) * 22, seed + i * 5, ruinM);
        w.position.set((hh(i * 7) - 0.5) * 360, -34, -60 - hh(i * 9) * 260);
        w.rotation.y = hh(i * 11) * 3;
        world.scene.add(w);
      }
      const ground = add(world, new T.Mesh(new T.PlaneGeometry(1200, 1200), new T.MeshStandardMaterial({ color: '#2a2622', roughness: 1 })));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -34;
      W3.fires(world, [
        { x: -60, y: -32, z: -140, size: 10, inten: 1.2 },
        { x: 40, y: -32, z: -200, size: 14, inten: 1.2 },
        { x: 120, y: -32, z: -120, size: 9, inten: 1.2 },
      ], { per: 14, power: 60, lights: 2 });
      W3.smoke(world, [
        { x: -60, y: -20, z: -140, size: 30, rise: 180, lit: 1, dark: 0.03, alpha: 0.85, life: 18 },
        { x: 40, y: -20, z: -200, size: 40, rise: 220, lit: 1, dark: 0.025, alpha: 0.85, life: 20 },
        { x: 120, y: -20, z: -120, size: 28, rise: 170, lit: 1, dark: 0.03, alpha: 0.8, life: 17 },
      ], { per: 16, wind: [4, 0, -1] });
      // the flag bearer at the parapet, his comrade holding him, the photographer
      flagPole(world, 'su', { x: -1.2, y: 1.1, z: -13.4, len: 3.4, fw: 1.6, fh: 1.05, a0: -0.35, a1: -0.18, t0: 0.05, t1: 0.6, poleCol: '#2a2016', wind: 1.5 });
      W3.people(world, 'su', 'point', [{ x: -1.5, z: -12.6, heading: Math.PI, speed: 0, y: 0 }], { rifle: false, pack: false });
      W3.people(world, 'su', 'kneel', [{ x: -2.3, z: -11.6, heading: Math.PI - 0.5, speed: 0 }], { rifle: false, pack: false });
      W3.people(world, 'su', 'kneel', [{ x: 1.6, z: -9.5, heading: -2.4, speed: 0 }], { rifle: false, pack: false });
      S3.camPath(world, [
        { t: 0, p: [2.5, 1.9, -5], l: [-1.5, 2.2, -16], fov: 40 },
        { t: 1, p: [1.8, 1.7, -7], l: [-1.6, 2.6, -16], fov: 36 },
      ]);
      return world;
    }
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
    flagPole(world, 'us', { x: 0.6, y: 0, z: -1.2, len: 6.4, r: 0.045, fw: 1.5, fh: 0.95, a0: 0.95, a1: 0.28, t0: 0.08, t1: 0.9, poleCol: '#2a2a28', metal: true, wind: 1.8, windSpeed: 1.6, ry: -0.2 });
    const mar = [
      [-0.3, -0.4, 0.95],
      [0.5, -0.8, 0.8],
      [1.2, -1.3, 0.6],
      [-1.0, 0.2, 1.1],
      [0.0, 0.6, 1.2],
      [1.8, -0.2, 0.5],
    ].map(([x, z, h2]) => ({ x, z, heading: -Math.PI / 2 + 0.4 + (h2 - 0.8) * 0.3, speed: 0 }));
    W3.people(world, 'us', 'advance', mar, { rifle: false, pack: false });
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
  function wagonLits(o = {}) {
    // the Compagnie Internationale des Wagons-Lits dining car: varnished teak, gold letters
    const g = new T.Group();
    const L = 19;
    const teak = new T.MeshPhysicalMaterial({ color: '#5a3018', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 });
    const roofM = new T.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.7 });
    const dark = new T.MeshStandardMaterial({ color: '#141414', roughness: 0.6, metalness: 0.4 });
    const addm = (m) => (g.add(m), (m.castShadow = m.receiveShadow = true), m);
    addm(W3.box(L, 2.7, 2.9, teak, 0, 2.55, 0, 0.05));
    addm(W3.box(L + 0.3, 0.35, 3.1, roofM, 0, 4.05, 0, 0.15));
    addm(W3.box(L - 4, 0.45, 1.6, roofM, 0, 4.4, 0));
    const lc = S3.mk(2048, 128), lg = lc.getContext('2d');
    lg.fillStyle = '#5a3018';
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
    g.userData.length = L;
    return g;
  }
  function coach(o = {}) {
    const g = new T.Group();
    const L = o.len || 20;
    const paint = new T.MeshPhysicalMaterial({ color: o.color || '#1c2a22', roughness: 0.4, clearcoat: 0.5 });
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
    const roof = addm(new T.Mesh(new T.CylinderGeometry(3, 3, L + 0.2, 20, 1, true, -0.5, 1.0), new T.MeshStandardMaterial({ color: o.snow ? '#d8dade' : '#2a2624', roughness: 0.9, side: T.DoubleSide })));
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
    const len = x1 - x0;
    const bal = add(world, new T.Mesh(new T.BoxGeometry(len, 0.3, 4.2), new T.MeshStandardMaterial({ color: o.snow ? '#c8ccd0' : '#6a645a', roughness: 1 })));
    bal.position.set((x0 + x1) / 2, 0.02, 0);
    bal.receiveShadow = true;
    const n = Math.floor(len / 0.7);
    const sl = new T.InstancedMesh(new T.BoxGeometry(0.24, 0.16, 2.6), new T.MeshStandardMaterial({ color: '#3a2c20', roughness: 1 }), n);
    for (let i = 0; i < n; i++) sl.setMatrixAt(i, new T.Matrix4().makeTranslation(x0 + i * 0.7, 0.2, 0));
    sl.receiveShadow = true;
    add(world, sl);
    for (const s of [-1, 1]) {
      const r = add(world, new T.Mesh(new T.BoxGeometry(len, 0.14, 0.08), new T.MeshStandardMaterial({ color: '#7a7a78', roughness: 0.35, metalness: 0.9 })));
      r.position.set((x0 + x1) / 2, 0.35, s * 0.72);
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
      S3.camPath(world, [
        { t: 0, p: [14, 2.2, 16], l: [0, 2.2, 0], fov: 38 },
        { t: 1, p: [9, 1.8, 12], l: [1, 2.4, 0], fov: 34 },
      ]);
      return world;
    }
    if (type === 'presidential') {
      // Florence, 28 October 1940: the special train pulls in; the platform hung with Italian flags
      S3.sky(world, { time: 'day', seed: info.seed, fog: 0.008, fogColor: '#a8aca8', sunDir: [0.35, 0.42, 0.84], tz: 0, extent: 50, hemi: 1.3 });
      const g = add(world, new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: '#5a5650', roughness: 1 })));
      g.rotation.x = -Math.PI / 2;
      g.receiveShadow = true;
      track(world, -140, 60);
      const plat = add(world, new T.Mesh(new T.BoxGeometry(120, 1.0, 6), S3.surfMat('flags', 0.5, { mat: { color: '#b0aca4', roughness: 0.9 } })));
      plat.position.set(-10, 0.5, 5.2);
      plat.receiveShadow = true;
      const iron = new T.MeshStandardMaterial({ color: '#2a2c2c', roughness: 0.5, metalness: 0.6 });
      for (let x = -60; x <= 40; x += 8) {
        add(world, W3.box(0.25, 5, 0.25, iron, x, 3.5, 6.5));
        const f = S3.flagMesh('it', 1.3, 0.9);
        f.position.set(x + 0.15, 4.6, 6.5);
        f.rotation.y = Math.PI / 2;
        world.scene.add(f);
        world.on((t) => f.userData.wave(t + x, 0.4));
      }
      const roof = add(world, W3.box(110, 0.25, 9, new T.MeshStandardMaterial({ color: '#3a3836', roughness: 0.8 }), -10, 6.1, 5));
      roof.castShadow = true;
      const loco = locomotive();
      world.scene.add(loco);
      const cars = [coach(), coach(), coach({ color: '#2a2a2a' })];
      cars.forEach((c) => world.scene.add(c));
      const stopT = 0.42;
      world.on((t) => {
        const d = world.dur || 12;
        const k = clamp(t / (d * stopT));
        const x = lerp(-38, 6, 1 - Math.pow(1 - k, 2.2));
        loco.position.set(x, 0.35, 0);
        let cx = x - 12.2 - 10.5;
        for (const c of cars) {
          c.position.set(cx, 0.35, 0);
          cx -= 20.6;
        }
        const v = (44 * 2.2 * Math.pow(1 - k, 1.2)) / (d * stopT);
        for (const sp of loco.userData.spin) sp.m.rotation.z = -(x / sp.r);
        void v;
      });
      steamPuffs(world, () => [loco.position.x + 5.3, 4.1, 0], { rate: 1, drift: 2, rise: 6, alpha: 0.35 });
      W3.people(world, 'it', 'stand', [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ x: -20 + i * 2.2, z: 7.4, y: 1.0, heading: Math.PI, speed: 0 })), { rifle: true, pack: false });
      if (W3.cast) {
        const ids = (info.chars || []).filter((id) => !/officer|crowd|soldier/.test(id)).slice(0, 2);
        const ms = ids.includes('mussolini') ? 'mussolini' : ids[1];
        const ht = ids.includes('hitler') ? 'hitler' : ids[0];
        const list = [];
        if (ms) list.push({ id: ms, x: 12, z: 4.6, y: 1.0, heading: -Math.PI / 2, pose: 'walk', poseAt: (t) => 'walk' });
        if (ht) list.push({ id: ht, x: -8, z: 3.9, y: 1.0, heading: Math.PI / 2, pose: 'stand' });
        const P = W3.cast(world, list);
        if (P && P[0] && ms) world.on((t) => (P[0].holder.position.x = 12 - Math.min(t * 1.1, 14)));
      }
      S3.camPath(world, [
        { t: 0, p: [26, 2.6, 10], l: [-10, 2.4, 0], fov: 40 },
        { t: 1, p: [20, 2.2, 9], l: [0, 2.2, 2], fov: 36 },
      ]);
      return world;
    }
    // deportation, February 1940: a snowy station yard at night; families with bundles; the doors slide shut
    S3.sky(world, { time: 'night', seed: info.seed, fog: 0.02, fogColor: '#141820', snow: true, sunDir: [0.3, 0.6, 0.4], hemi: 0.5 });
    const g = add(world, new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: '#b8bcc4', roughness: 0.95 })));
    g.rotation.x = -Math.PI / 2;
    g.receiveShadow = true;
    track(world, -80, 50, { snow: true });
    const loco = locomotive();
    loco.position.set(24, 0.35, 0);
    world.scene.add(loco);
    const wagons = [];
    for (let i = 0; i < 7; i++) {
      const w = wagon({ snow: true, color: i % 2 ? '#3a2418' : '#4a2c1e' });
      w.position.set(11 - i * 8.2, 0.35, 0);
      world.scene.add(w);
      wagons.push(w);
    }
    steamPuffs(world, () => [loco.position.x + 5.3, 4.1, 0], { rate: 0.5, drift: 1, rise: 5, alpha: 0.28 });
    // the station house with one lit window
    const st = add(world, W3.box(14, 5, 7, new T.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.9 }), -30, 2.5, 16));
    st.castShadow = true;
    const win = add(world, new T.Mesh(new T.PlaneGeometry(1.2, 1.4), new T.MeshBasicMaterial({ color: '#d8a060' })));
    win.position.set(-28, 2.4, 12.48);
    win.rotation.y = Math.PI;
    const wl = new T.PointLight('#ffb070', 60, 20, 2);
    wl.position.set(-28, 2.4, 11);
    world.scene.add(wl);
    // families with bundles walking to the wagons, guards with lanterns
    const V = S3.civVariants(info.seed, 8, { pose: 'suitcase', women: 0.55, womenHats: ['headscarf'], menHats: ['ushanka', 'flatcap'] });
    const V2 = S3.civVariants(info.seed + 3, 4, { pose: 'mournwalk', women: 0.6, womenHats: ['headscarf'] });
    const fam = [], fam2 = [];
    for (let i = 0; i < 60; i++) {
      const tx = 11 - Math.floor(hh(i * 7) * 7) * 8.2;
      const L = { x: tx + (hh(i * 3) - 0.5) * 3, z: 14 + hh(i * 5) * 16, phase: hh(i * 9), v: i };
      const sp = 0.6 + hh(i * 11) * 0.25;
      L.fn = (t, out) => {
        const zz = Math.max(2.6, L.z - sp * t);
        out.x = L.x;
        out.z = zz;
        out.heading = Math.PI;
        out.moving = zz > 2.6 ? 1 : 0;
        out.hide = zz <= 2.6 && t > (L.z - 2.6) / sp + 1.5;
      };
      (i % 3 ? fam : fam2).push(L);
    }
    S3.crowdOn(world, V, fam);
    S3.crowdOn(world, V2, fam2);
    const guards = [];
    for (let i = 0; i < 8; i++) guards.push({ x: 14 - i * 7.5, z: 3.6, heading: 0.3, speed: 0 });
    W3.people(world, 'su', 'stand', guards, { rifle: true, pack: false });
    // lanterns bobbing across the yard
    const lan = [];
    for (let i = 0; i < 4; i++) {
      const L = new T.PointLight('#ffc27a', 9, 14, 2);
      world.scene.add(L);
      lan.push(L);
    }
    W3.particles(world, {
      count: 4,
      tex: 'glow',
      additive: true,
      fn: (i, t, out) => {
        const p = lan[i].position;
        out.x = p.x;
        out.y = p.y;
        out.z = p.z;
        out.w = out.h = 1.2;
        out.r = 1;
        out.g = 0.7;
        out.b = 0.35;
        out.a = 1;
      },
    });
    world.on((t) => {
      const d = world.dur || 12;
      lan.forEach((L, i) => L.position.set(-20 + i * 11 + Math.sin(t * 0.4 + i) * 5, 1.1 + Math.abs(Math.sin(t * 3 + i)) * 0.08, 7 + Math.cos(t * 0.3 + i * 2) * 4));
      // the doors slide shut in the last part of the shot
      wagons.forEach((w, i) => (w.userData.door.position.x = lerp(1.9, 0, sstep(d * (0.7 + i * 0.03), d * (0.8 + i * 0.03), t))));
    });
    S3.camPath(world, [
      { t: 0, p: [-4, 2.4, 26], l: [-4, 1.6, 0], fov: 40 },
      { t: 1, p: [-8, 2.0, 20], l: [-6, 1.8, 0], fov: 36 },
    ]);
    return world;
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
        if (seg.type === 'wide') {
          const world = W3.cached(key, () => trainWorld(shot.info3d));
          world.dur = info.dur;
          const cv = world.render(t, S.pw, S.ph);
          S.screen((g) => g.drawImage(cv, 0, 0, W, H));
          return;
        }
        return draw2d(S, t, info);
      };
      shot.grade = { sat: shot.info3d.type === 'deportation' ? 0.4 : 0.66, contrast: 1.12, bloom: 0.45, thresh: 0.7, exposure: 1.0 };
      return shot;
    };
  }
  /* ------------------------------------------------------------------ the atomic tests: a fireball and a rising cloud, seen from far away */
  function mushroom(world, o) {
    const n = 900;
    const S = o.scale || 1;
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: 9,
      fn: (i, t, out) => {
        const age = t - o.t0;
        if (age < 0.15) {
          out.a = 0;
          return;
        }
        const rise = 1 - Math.exp(-age / 5.5);
        const Hc = S * (900 + 5200 * rise);
        const R = S * (320 + 1900 * (1 - Math.exp(-age / 4)));
        const heat = Math.exp(-age / 2.2);
        const cool = 1 - heat;
        const f = i / n;
        if (f < 0.55) {
          // the cap: a rolling torus
          const a = hh(i * 1.7) * TAU, b = hh(i * 2.9) * TAU + age * 0.5;
          const r = R * (0.35 + 0.25 * hh(i * 3.3));
          const rr = R * 0.7 + r * Math.cos(b);
          out.x = o.x + Math.cos(a) * rr;
          out.z = o.z + Math.sin(a) * rr;
          out.y = Hc + r * Math.sin(b) * 0.8;
          out.w = out.h = R * (0.7 + 0.45 * hh(i * 5.1));
        } else if (f < 0.9) {
          // the stem
          const u = hh(i * 4.3);
          const a = hh(i * 6.1) * TAU;
          const rs = R * (0.08 + 0.12 * u) * (0.5 + 0.5 * hh(i * 7.7));
          out.x = o.x + Math.cos(a) * rs;
          out.z = o.z + Math.sin(a) * rs;
          out.y = u * Hc * 0.92;
          out.w = out.h = R * (0.4 + 0.35 * u);
        } else {
          // dust skirt at the base
          const a = hh(i * 8.3) * TAU, r = R * (0.4 + 1.3 * hh(i * 9.1)) * Math.min(1, age / 4);
          out.x = o.x + Math.cos(a) * r;
          out.z = o.z + Math.sin(a) * r;
          out.y = R * 0.08 * hh(i * 2.2);
          out.w = out.h = R * 0.5;
        }
        // glowing when young, lit by the low sun as it cools
        const lit = o.lit || [0.9, 0.62, 0.5];
        out.r = 3.2 * heat + (lit[0] * 0.55 + 0.1) * cool;
        out.g = 1.5 * heat + (lit[1] * 0.55 + 0.1) * cool;
        out.b = 0.4 * heat + (lit[2] * 0.55 + 0.12) * cool;
        out.a = Math.min(1, age * 1.5) * (f < 0.55 ? 0.55 : f < 0.9 ? 0.4 : 0.3);
        out.rot = hh(i) * TAU + age * 0.05;
      },
    });
    // the fireball
    const fb = new T.Mesh(new T.SphereGeometry(1, 32, 16), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, fog: false }));
    world.scene.add(fb);
    world.on((t) => {
      const age = t - o.t0;
      fb.visible = age > 0 && age < 3.2;
      if (!fb.visible) return;
      const k = age / 3.2;
      fb.scale.setScalar(S * (120 + 700 * Math.sqrt(k)));
      fb.position.set(o.x, S * (80 + 900 * k * k), o.z);
      fb.material.color.setRGB(1, 1 - 0.45 * k, 1 - 0.85 * k);
      fb.material.opacity = 1 - k * 0.6;
    });
  }
  function atomicWorld(p, seed, trinity) {
    const world = baseWorld({ fov: 34, far: 60000 });
    world.flashT = 2.2;
    const tf = world.flashT;
    const GZ = trinity ? [0, -9000] : [0, -14000];
    // sky: before dawn at Trinity; a summer morning over Hiroshima
    W3.skyDome(world, trinity ? 'dawn' : 'day', trinity ? { top: '#05070e', mid: '#141a2c', hor: '#4a3a44', cloud: '#1a1c24', cloudAmt: 0.2, sun: '#ff9060', sunDir: [0.9, 0.02, -0.2], seed: seed % 97 } : { top: '#3a4658', mid: '#5e6a78', hor: '#8a9298', cloud: '#7a828a', cloudAmt: 0.35, seed: seed % 97 });
    world.scene.background = null;
    world.scene.fog = new T.FogExp2(new T.Color(trinity ? '#1a1a22' : '#7a8288'), trinity ? 0.00005 : 0.000045);
    world.hemi.color.set(trinity ? '#3a4058' : '#b8c4d0');
    world.hemi.groundColor.set(trinity ? '#1a140e' : '#4a4a3a');
    world.hemi.intensity = trinity ? 0.35 : 0.8;
    // ground and far mountains
    const gm = new T.MeshStandardMaterial({ color: trinity ? '#6a5a44' : '#4a5a3a', roughness: 1 });
    const ground = add(world, new T.Mesh(new T.PlaneGeometry(80000, 80000), gm));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    const ridge = new T.PlaneGeometry(60000, 3000, 240, 12);
    const rp = ridge.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const x = rp.getX(i), y = rp.getY(i);
      rp.setZ(i, Math.max(0, (W3.fbm(x * 0.0004 + seed, 3.1, 5) - 0.35) * (trinity ? 2600 : 1800)) * Math.max(0, 1 - Math.abs(y) / 1500));
    }
    ridge.computeVertexNormals();
    const rm = add(world, new T.Mesh(ridge, new T.MeshStandardMaterial({ color: trinity ? '#2a2420' : '#3a4a36', roughness: 1 })));
    rm.rotation.x = -Math.PI / 2;
    rm.position.set(0, -10, GZ[1] - 9000);
    if (!trinity) {
      // the city on its river delta, far off in the morning haze
      const city = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: '#8a8478', roughness: 1 }), 1600);
      for (let i = 0; i < 1600; i++) {
        const x = (hh(i * 1.3) - 0.5) * 6000, z = GZ[1] + (hh(i * 2.1) - 0.5) * 3800;
        const hgt = 6 + hh(i * 3.7) * (hh(i) < 0.05 ? 28 : 12);
        city.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x, hgt / 2, z), new T.Quaternion(), new T.Vector3(18 + hh(i * 5) * 30, hgt, 14 + hh(i * 7) * 26)));
      }
      city.receiveShadow = city.castShadow = true;
      add(world, city);
      const river = add(world, new T.Mesh(new T.PlaneGeometry(260, 12000), new T.MeshStandardMaterial({ color: '#6a7a80', roughness: 0.2 })));
      river.rotation.x = -Math.PI / 2;
      river.rotation.z = 0.3;
      river.position.set(-600, 0.5, GZ[1]);
      // the hills in the foreground where we stand
      const hill = add(world, new T.Mesh(new T.SphereGeometry(900, 32, 16, 0, TAU, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: '#3a4a30', roughness: 1 })));
      hill.scale.set(1.6, 0.18, 1);
      hill.position.set(300, -40, 400);
      S3.leafyTrees(world, [[-40, 90, 150, 6], [60, 110, 200, 7], [-140, 70, 60, 6]], seed, { leafTint: '#8a9a70' });
    }
    // the light of the flash and afterwards
    const sun = world.sun(trinity ? [0.9, 0.02, -0.2] : [0.5, 0.55, 0.4], trinity ? '#ff9a70' : '#fff0dc', trinity ? 0.05 : 1.5, { shadows: true, extent: 60, tx: 0, tz: 0 });
    const flash = new T.DirectionalLight('#ffffff', 0);
    flash.position.set(GZ[0], 2000, GZ[1]);
    flash.target.position.set(0, 0, 0);
    flash.castShadow = true;
    flash.shadow.mapSize.set(2048, 2048);
    Object.assign(flash.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 100, far: 20000 });
    flash.shadow.bias = -0.0005;
    world.scene.add(flash, flash.target);
    world.on((t) => {
      const e = t - tf;
      flash.intensity = e < 0 ? 0 : 14 * Math.exp(-e * 1.6) + (trinity ? 0.8 * Math.exp(-e / 6) : 0.4 * Math.exp(-e / 4));
      if (trinity) {
        sun.intensity = 0.05 + 0.6 * sstep(0, 12, e);
        world.hemi.intensity = 0.35 + 0.5 * sstep(0, 10, e);
      }
    });
    mushroom(world, { x: GZ[0], z: GZ[1], t0: tf, scale: trinity ? 1 : 1.25, lit: trinity ? [1, 0.6, 0.55] : [0.85, 0.8, 0.78] });
    if (trinity) {
      // observers lying face-down in the dark; after the flash they get up slowly
      const obs = W3.people(world, 'civ', 'prone', [0, 1, 2, 3, 4, 5, 6].map((i) => ({ x: -9 + i * 2.6, z: 4 + (i % 2) * 1.2, heading: Math.PI, speed: 0 })), { rifle: false, pack: false, pal: { tunic: '#3a3630', trousers: '#2e2a26', boots: '#141210', skin: '#c49a80', helmet: 'fedora', helmetCol: '#2a2622' } });
      world.on((t) => {
        (obs || []).forEach((q, i) => (q.pose = t > tf + 4.5 + i * 0.5 ? 'stand' : 'prone'));
      });
      S3.camPath(world, [
        { t: 0, p: [-2, 1.1, 14], l: [0, 400, GZ[1]], fov: 34 },
        { t: 1, p: [-3, 1.5, 16], l: [0, 1400, GZ[1]], fov: 38 },
      ]);
    } else {
      S3.camPath(world, [
        { t: 0, p: [0, 120, 2500], l: [0, 150, GZ[1]], fov: 30 },
        { t: 1, p: [0, 130, 2600], l: [0, 1500, GZ[1]], fov: 38 },
      ]);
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
        const e = t - 2.2;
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

  /* ------------------------------------------------------------------ the Enigma in U-110, and a codebreakers' office */
  function enigmaMachine() {
    const g = new T.Group();
    const wood = new T.MeshPhysicalMaterial({ color: '#4a2e18', roughness: 0.4, clearcoat: 0.4 });
    const black = new T.MeshStandardMaterial({ color: '#141414', roughness: 0.55, metalness: 0.2 });
    const addm = (m) => (g.add(m), (m.castShadow = m.receiveShadow = true), m);
    // the box and its open lid
    addm(W3.box(0.34, 0.1, 0.28, wood, 0, 0.05, 0));
    for (const s of [-1, 1]) addm(W3.box(0.012, 0.16, 0.28, wood, s * 0.164, 0.13, 0));
    addm(W3.box(0.34, 0.16, 0.012, wood, 0, 0.13, -0.134));
    const lid = addm(W3.box(0.34, 0.012, 0.28, wood, 0, 0.21, -0.28));
    lid.rotation.x = 0.35;
    // the machine top: rotor housing, lampboard, keyboard, plugboard
    addm(W3.box(0.31, 0.012, 0.25, black, 0, 0.14, 0));
    addm(W3.box(0.11, 0.05, 0.06, black, 0, 0.17, -0.09));
    for (let i = 0; i < 3; i++) {
      const rot = addm(new T.Mesh(new T.CylinderGeometry(0.024, 0.024, 0.012, 20), new T.MeshStandardMaterial({ color: '#8a8478', roughness: 0.4, metalness: 0.6 })));
      rot.rotation.z = Math.PI / 2;
      rot.position.set(-0.03 + i * 0.03, 0.2, -0.09);
    }
    const letters = 'QWERTZUIOASDFGHJKPYXCVBNML';
    const kc = S3.mk(512, 512), kg = kc.getContext('2d');
    for (let i = 0; i < 26; i++) {
      const x = (i % 6) * 85, y = Math.floor(i / 6) * 85;
      kg.fillStyle = '#141414';
      kg.fillRect(x, y, 85, 85);
      kg.fillStyle = '#e8e0cc';
      kg.beginPath();
      kg.arc(x + 42, y + 42, 36, 0, TAU);
      kg.fill();
      kg.fillStyle = '#141414';
      kg.font = '700 40px "Source Sans 3", Arial, sans-serif';
      kg.textAlign = 'center';
      kg.textBaseline = 'middle';
      kg.fillText(letters[i], x + 42, y + 45);
    }
    const kt = new T.CanvasTexture(kc);
    kt.colorSpace = T.SRGBColorSpace;
    const rows = [9, 8, 9];
    const lamps = [];
    let idx = 0;
    rows.forEach((n, r) => {
      for (let k = 0; k < n; k++, idx++) {
        const u = (idx % 6) / 6, v = 1 - Math.floor(idx / 6) / 6;
        // key
        const kgeo = new T.CylinderGeometry(0.0085, 0.0085, 0.006, 16);
        const uv = kgeo.attributes.uv, nor = kgeo.attributes.normal, pos = kgeo.attributes.position;
        for (let q = 0; q < uv.count; q++)
          if (nor.getY(q) > 0.5) uv.setXY(q, u + (0.5 + (pos.getX(q) / 0.0085) * 0.42) / 6, v - (0.5 + (pos.getZ(q) / 0.0085) * 0.42) / 6);
          else uv.setXY(q, u + 0.01, v - 0.01);
        const key = addm(new T.Mesh(kgeo, new T.MeshStandardMaterial({ map: kt, roughness: 0.3 })));
        key.position.set(-0.12 + k * 0.03 + (r === 1 ? 0.015 : 0), 0.153, 0.05 + r * 0.028);
        // lamp window above
        const lamp = addm(new T.Mesh(new T.CircleGeometry(0.0085, 16), new T.MeshStandardMaterial({ map: kt, color: '#6a6458', roughness: 0.2, emissive: '#000000', emissiveMap: kt })));
        lamp.geometry.attributes.uv.array.forEach((_, q, arr) => void q);
        const luv = lamp.geometry.attributes.uv;
        for (let q = 0; q < luv.count; q++) luv.setXY(q, u + (0.08 + luv.getX(q) * 0.84) / 6, v - (0.92 - luv.getY(q) * 0.84) / 6);
        lamp.rotation.x = -Math.PI / 2;
        lamp.position.set(-0.12 + k * 0.03 + (r === 1 ? 0.015 : 0), 0.1475, -0.035 + r * 0.026);
        lamps.push(lamp);
      }
    });
    // the plugboard with cables
    addm(W3.box(0.3, 0.07, 0.01, black, 0, 0.1, 0.142));
    for (let i = 0; i < 8; i++) {
      const c = new T.Mesh(new T.TorusGeometry(0.02 + hh(i) * 0.02, 0.0025, 6, 16, Math.PI), new T.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.5 }));
      c.position.set(-0.12 + i * 0.034, 0.1, 0.15);
      c.rotation.z = Math.PI;
      c.rotation.y = hh(i * 3) * 0.6;
      g.add(c);
    }
    g.userData.lamps = lamps;
    return g;
  }
  function enigmaWorld(info) {
    const world = baseWorld({ fov: 34, near: 0.02, far: 80 });
    const tilt = 0.14;
    if (info.type === 'cipher-office') {
      world.scene.background = new T.Color('#050505');
      world.scene.fog = new T.FogExp2(new T.Color('#0a0908'), 0.03);
      world.hemi.intensity = 0.7;
      world.hemi.color.set('#8a8a90');
      for (const x of [-4, 0, 4]) {
        const ov = new T.SpotLight('#ffe6c0', 28, 0, 0.9, 0.7, 2);
        ov.position.set(x, 3.6, 0);
        ov.target.position.set(x, 0, 0);
        world.scene.add(ov, ov.target);
      }
      const chartLight = new T.SpotLight('#ffe8c8', 40, 0, 0.6, 0.6, 2);
      chartLight.position.set(0, 3.8, -3.5);
      chartLight.target.position.set(0, 2, -6);
      world.scene.add(chartLight, chartLight.target);
      const floor = add(world, new T.Mesh(new T.PlaneGeometry(20, 12), S3.surfMat('wood', 0.6, { mat: { color: '#5a4430', roughness: 0.6 } })));
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      const wm = new T.MeshStandardMaterial({ color: '#4a4a44', roughness: 0.9 });
      const back = add(world, new T.Mesh(new T.PlaneGeometry(20, 4), wm));
      back.position.set(0, 2, -6);
      const chartC = NF.mapTexture ? NF.mapTexture('pacific', 2048, 1100, { lang: NF.lang || 'en', year: 1943 }) : null;
      let pin = null;
      if (chartC) {
        const ct = new T.CanvasTexture(chartC);
        ct.colorSpace = T.SRGBColorSpace;
        const chart = add(world, new T.Mesh(new T.PlaneGeometry(6.4, 3.44), new T.MeshStandardMaterial({ map: ct, roughness: 0.85 })));
        chart.position.set(0, 2.05, -5.97);
        const q = chartC.proj(155.5, -6.2);
        pin = add(world, new T.Mesh(new T.SphereGeometry(0.035, 12, 8), new T.MeshStandardMaterial({ color: '#b01c1c', roughness: 0.3 })));
        pin.position.set(-3.2 + (q[0] / 2048) * 6.4, 2.05 + 1.72 - (q[1] / 1100) * 3.44, -5.9);
      }
      const desks = [];
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++) {
          const x = -4 + c * 4, z = -3 + r * 2.8;
          add(world, W3.box(1.8, 0.06, 0.9, new T.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.5 }), x, 0.76, z));
          for (const dx of [-0.8, 0.8]) for (const dz of [-0.4, 0.4]) add(world, W3.box(0.05, 0.74, 0.05, new T.MeshStandardMaterial({ color: '#1a120c' }), x + dx, 0.37, z + dz));
          const papers = add(world, new T.Mesh(new T.PlaneGeometry(0.6, 0.4), new T.MeshStandardMaterial({ color: '#d8d0bc', roughness: 0.9 })));
          papers.rotation.x = -Math.PI / 2;
          papers.position.set(x - 0.2, 0.795, z);
          const L = new T.SpotLight('#ffd6a0', 6, 0, 0.9, 0.8, 2);
          L.position.set(x + 0.4, 1.35, z - 0.2);
          L.target.position.set(x - 0.1, 0.78, z);
          world.scene.add(L, L.target);
          const shade = add(world, new T.Mesh(new T.CylinderGeometry(0.08, 0.14, 0.1, 16, 1, true), new T.MeshStandardMaterial({ color: '#1e4a2c', roughness: 0.2, side: T.DoubleSide })));
          shade.position.set(x + 0.4, 1.36, z - 0.2);
          desks.push({ x, z });
        }
      W3.people(world, 'civ', 'sit_write', desks.map((d, i) => ({ x: d.x, z: d.z + 0.75, heading: Math.PI, speed: 0, y: 0.05 })), { rifle: false, pack: false, pal: { tunic: '#c8c0a8', trousers: '#3a3a3a', boots: '#111', skin: '#c49a80', hair: '#2a1f16' } });
      world.on((t) => {
        if (pin) pin.visible = t > (world.dur || 12) * 0.55;
      });
      S3.camPath(world, [
        { t: 0, p: [0.4, 2.2, 6], l: [0, 1.2, -4], fov: 40 },
        { t: 1, p: [0.8, 2.1, -1.5], l: pin ? [pin.position.x * 0.8, 2.1, -6] : [0, 2, -6], fov: 34 },
      ]);
      return world;
    }
    // U-110, 9 May 1941: the abandoned control room, the Enigma on its shelf, a torch beam
    world.scene.background = new T.Color('#020202');
    world.hemi.intensity = 0.05;
    const hullM = new T.MeshStandardMaterial({ color: '#4a4c48', roughness: 0.6, metalness: 0.5, side: T.BackSide });
    const hull = add(world, new T.Mesh(new T.CylinderGeometry(2.3, 2.3, 16, 32, 1, true), hullM));
    hull.rotation.z = Math.PI / 2;
    hull.position.y = 1.3;
    const ribM = new T.MeshStandardMaterial({ color: '#3a3c3a', roughness: 0.5, metalness: 0.6 });
    for (let x = -7; x <= 7; x += 0.7) {
      const rib = add(world, new T.Mesh(new T.TorusGeometry(2.24, 0.05, 6, 32), ribM));
      rib.rotation.y = Math.PI / 2;
      rib.position.set(x, 1.3, 0);
    }
    for (let i = 0; i < 9; i++) {
      const a = 0.6 + i * 0.22;
      const pipe = add(world, new T.Mesh(new T.CylinderGeometry(0.03 + hh(i) * 0.03, 0.03 + hh(i) * 0.03, 16, 8), new T.MeshStandardMaterial({ color: i % 3 ? '#5a5a52' : '#6a4a2a', roughness: 0.4, metalness: 0.7 })));
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, 1.3 + Math.sin(a) * 2.05, Math.cos(a) * 2.05);
    }
    for (let i = 0; i < 6; i++) {
      const gauge = add(world, new T.Mesh(new T.CircleGeometry(0.08, 24), new T.MeshStandardMaterial({ color: '#d8d0bc', roughness: 0.4 })));
      gauge.position.set(-1.6 + i * 0.3, 1.9 + (i % 2) * 0.22, -1.62);
      const wheelV = add(world, new T.Mesh(new T.TorusGeometry(0.1, 0.012, 6, 20), new T.MeshStandardMaterial({ color: '#7a1a14', roughness: 0.5 })));
      wheelV.position.set(-1.4 + i * 0.35, 1.45, -1.55);
    }
    const peri = add(world, W3.cyl(0.14, 0.14, 3.5, new T.MeshStandardMaterial({ color: '#2a2c2a', roughness: 0.4, metalness: 0.7 }), 16));
    peri.position.set(1.2, 1.2, 0.4);
    const floorW = add(world, new T.Mesh(new T.PlaneGeometry(16, 3.2), new T.MeshStandardMaterial({ color: '#0a0e10', roughness: 0.05, metalness: 0.3 })));
    floorW.rotation.x = -Math.PI / 2;
    floorW.position.y = -0.55;
    // the shelf and the machine
    const shelf = add(world, W3.box(0.7, 0.04, 0.45, new T.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.6 }), -0.4, 0.9, -1.1));
    void shelf;
    const em = enigmaMachine();
    em.position.set(-0.4, 0.92, -1.08);
    em.rotation.y = 0.15;
    world.scene.add(em);
    // dim red emergency light and the boarding party's torch
    const red = new T.PointLight('#ff3a2a', 1.6, 8, 2);
    red.position.set(2.5, 2.8, 0.5);
    world.scene.add(red);
    const torch = new T.SpotLight('#fff0d8', 30, 12, 0.3, 0.55, 2);
    torch.castShadow = true;
    torch.shadow.mapSize.set(1024, 1024);
    world.scene.add(torch, torch.target);
    world.on((t) => {
      torch.position.set(0.9 + Math.sin(t * 0.7) * 0.25, 1.75 + Math.sin(t * 1.3) * 0.06, 0.9);
      torch.target.position.set(-0.4 + Math.sin(t * 0.5) * 0.18, 0.95, -1.1 + Math.cos(t * 0.6) * 0.1);
      floorW.position.y = -0.55 + Math.sin(t * 0.9) * 0.03;
      // one lamp lights at a time, as if a key were pressed
      const lamps = em.userData.lamps;
      const on = Math.floor(t * 1.4) % lamps.length;
      lamps.forEach((l, i) => l.material.emissive.set(i === (on * 7) % lamps.length && (t * 1.4) % 1 < 0.6 ? '#ffd890' : '#000000'));
    });
    world.camFn = (t, c) => {
      const k = world.dur ? clamp(t / world.dur) : 0;
      c.position.set(lerp(0.2, 0.02, sstep(0, 1, k)), lerp(1.32, 1.22, sstep(0, 1, k)), lerp(-0.35, -0.6, sstep(0, 1, k)));
      c.up.set(Math.sin(tilt), Math.cos(tilt), 0);
      c.lookAt(-0.4, 1.02, -1.1);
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
    return {
      minDur: 7,
      grade: { sat: 0.6, contrast: 1.12, bloom: 0.6, thresh: 0.7, exposure: 1.0 },
      cam: () => ({}),
      post: () => ({ flash: 0 }),
      draw: (S, t, info) => {
        const world = W3.cached(key, () => enigmaWorld({ type, seed }));
        world.dur = info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
      },
    };
  };
  NF.KITS3D = NF.KITS3D || {};
  NF.KITS3D.flag = true;
  const ready3 = (fn) => (...a) => ((T = W3.T()), fn(...a));
  NF.SPECIAL3D = { flagWorld, flagPole, baseWorld, stoneMat, locomotive: ready3(locomotive), coach: ready3(coach), wagonLits: ready3(wagonLits), track: ready3(track) };
})();
