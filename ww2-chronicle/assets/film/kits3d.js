/* WW2 Chronicle — 3D versions of the wide-shot kits (battle, …) built on world3d.js.
   Each kit keeps its 2D version as a fallback when WebGL/three.js is unavailable. */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const flat = {};
  for (const k of ['battle', 'naval', 'air', 'city', 'landing']) flat[k] = K[k];
  const use3D = () => W3.available() && !NF.force2D;
  const yearOf = (film) => {
    const m = /^(\d{4})/.exec((film && film.id) || '');
    return m ? +m[1] : 1942;
  };
  NF.KITS3D = {};

  function shotFrom(key, build, o) {
    let world = null;
    return {
      minDur: o.minDur || 7,
      grade: o.grade,
      cam: () => ({}),
      post: (t) => ({ flash: world ? Math.min(0.2, world.flashAt(t) * 0.22) : 0 }),
      draw: (S, t, info) => {
        world = W3.cached(key, build);
        world.dur = info && info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
        if (o.overlay) o.overlay(S, t, info, world);
      },
    };
  }

  // ------------------------------------------------------------------ battle
  const TROOP = { axis: 'soldier_de', soviet: 'soldier_su', allies: 'soldier_uk', japan: 'soldier_jp', mixed: 'soldier_de', finland: 'soldier_fi' };
  function battle3d(scene, film) {
    const p = scene.params || {};
    const terrainK = p.terrain || 'plains';
    const time = p.time || 'dawn';
    const side = p.side || 'axis';
    const units = p.units || ['tanks', 'infantry'];
    const year = yearOf(film);
    const seed = NF.seedOf(film.id + terrainK + (scene.caption ? scene.caption.en : '') + time);
    const night = time === 'night';
    const snowy = terrainK === 'snow' || p.weather === 'snow';
    const desert = terrainK === 'desert';
    const city = terrainK === 'city-ruins';
    const jungle = terrainK === 'jungle';
    const forest = terrainK === 'forest' || terrainK === 'bocage';
    const river = terrainK === 'river';
    const mountains = terrainK === 'mountains';
    const skyName = night ? (city ? 'fire' : 'night') : time === 'dawn' ? 'dawn' : time === 'dusk' ? 'dusk' : snowy ? 'snow' : desert ? 'desert' : jungle ? 'tropic' : 'overcast';
    let troop = TROOP[side] || 'soldier_de';
    if (side === 'allies' && year >= 1942 && (jungle || /pacific|guadal|ital|sicil|normand|ardenn|rhine|hürtgen|hurtgen/i.test(JSON.stringify(scene.caption || '')))) troop = 'soldier_us';
    if (snowy && /finn|winter war|mannerheim/i.test(JSON.stringify(scene.caption || '') + film.id) && year <= 1940) troop = 'soldier_fi';
    const tankType = { axis: year <= 1940 ? 'light' : year <= 1942 ? 'panzer' : 'tiger', soviet: 't34', allies: year <= 1941 ? 'matilda' : 'sherman', japan: 'chiha', mixed: 'panzer' }[side] || 'panzer';
    const dir = side === 'soviet' || side === 'allies' ? -1 : 1;
    const key = 'battle|' + film.id + '|' + seed;
    const build = () => {
      const T = W3.T();
      const R0 = W3.rng(seed);
      const S = W3.SKY[skyName];
      const fogCol = snowy ? '#8c96a2' : desert ? '#a08c6c' : night ? (city ? '#2a1610' : '#0e131c') : time === 'dawn' ? '#6a4a44' : time === 'dusk' ? '#4a3032' : jungle ? '#4a5048' : '#4a525c';
      const world = new W3.World({ fov: 34, fog: fogCol, fogDensity: forest || jungle ? 0.0095 : snowy ? 0.0075 : desert ? 0.0045 : city ? 0.006 : 0.0055, skyLight: S.mid, groundLight: '#1a140e', hemi: night ? 0.35 : snowy ? 1.1 : 0.6 });
      const backlight = time === 'dawn' || time === 'dusk';
      const sunDir = backlight ? [dir * -0.25, 0.07, -1] : night ? [-0.3, 0.35, -1] : [0.5, 0.6, -0.4];
      W3.skyDome(world, skyName, { sunDir, moonDir: [-0.4, 0.28, -1], glowDir: [dir * 0.2, 0, -1], seed: seed % 97 });
      const keyCol = night ? '#8aa0c8' : time === 'dawn' ? '#ffb27a' : time === 'dusk' ? '#ff9a60' : desert ? '#fff0d8' : snowy ? '#dfe6f0' : '#c8ccd2';
      world.sun(sunDir, keyCol, night ? 0.35 : backlight ? 2.2 : desert ? 2.6 : 1.4, { shadows: true, extent: 90, tz: -40 });
      // terrain
      const groundCol = snowy ? ['#c8ced6', '#9aa2ac'] : desert ? ['#8a7456', '#6a5a44'] : city ? ['#2c2824', '#1a1714'] : jungle ? ['#1e2418', '#12160e'] : mountains ? ['#3a3a36', '#24241e'] : ['#2e2a20', '#1c1a14'];
      W3.terrain(world, {
        seed: seed % 50,
        amp: mountains ? 5 : desert ? 1.5 : 2.2,
        freq: 0.02,
        dunes: desert ? 2.2 : 0,
        color: groundCol[0],
        color2: groundCol[1],
        snow: snowy,
        height: mountains
          ? (x, z) => (W3.fbm(x * 0.02 + 3, z * 0.02, 5) - 0.5) * 4 + Math.max(0, -z - 150) * 0.45 * W3.fbm(x * 0.006, z * 0.006 + 9, 4)
          : null,
      });
      if (mountains) {
        // far mountain range
        const g = new T.PlaneGeometry(3000, 800, 160, 40);
        const pp = g.attributes.position;
        for (let i = 0; i < pp.count; i++) {
          const x = pp.getX(i), y = pp.getY(i);
          pp.setZ(i, 0);
          pp.setY(i, Math.max(0, (W3.fbm(x * 0.004 + 7, 3, 6) - 0.35) * 520 * (1 - Math.abs(y + 400) / 400) ) + (y + 400) * 0);
        }
        g.computeVertexNormals();
        const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: snowy ? '#b8c0c8' : '#2a2c30', roughness: 1 }));
        m.position.set(0, -20, -900);
        world.scene.add(m);
      }
      // road / clearing where the column moves
      const onRoad = (x, z) => Math.abs(z + 36) < 14;
      if (forest || snowy || jungle) {
        const kind = jungle ? 'palm' : terrainK === 'bocage' ? 'broadleaf' : 'conifer';
        W3.trees(world, { kind, snow: snowy, count: jungle ? 500 : forest ? 1400 : 700, seed, x0: -400, x1: 400, z0: -420, z1: -54, scale: jungle ? 1.3 : 1.6, density: forest ? 0.8 : 0.45 });
        // near trees framing the edges of the clearing
        W3.trees(world, { kind, snow: snowy, count: forest ? 160 : 60, seed: seed + 3, x0: -70, x1: 70, z0: -24, z1: -3, avoid: (x, z) => Math.abs(x) < (forest ? 22 : 34), scale: 1.7 });
      }
      if (jungle) W3.trees(world, { kind: 'broadleaf', count: 300, seed: seed + 5, x0: -400, x1: 400, z0: -400, z1: -10, avoid: onRoad, scale: 1.4 });
      if (!forest && !snowy && !jungle && !desert && !city) W3.trees(world, { kind: 'broadleaf', count: 120, seed, x0: -900, x1: 900, z0: -900, z1: -160, scale: 1.4, density: 0.5 });
      if (river) {
        const wm = new T.MeshStandardMaterial({ color: night ? '#05080c' : '#1a2228', roughness: 0.12, metalness: 0.6 });
        const water = new T.Mesh(new T.PlaneGeometry(2000, 70), wm);
        water.rotation.x = -Math.PI / 2;
        water.position.set(0, -0.6, -95);
        world.scene.add(water);
        W3.trees(world, { kind: 'broadleaf', count: 200, seed: seed + 9, x0: -700, x1: 700, z0: -260, z1: -135, scale: 1.4 });
      }
      // ruins for city fighting
      const firesList = [], smokeList = [];
      if (city) {
        const mat = new T.MeshStandardMaterial({ color: '#2c2a28', roughness: 1 });
        for (let i = 0; i < 26; i++) {
          const side2 = i % 2 ? 1 : -1;
          const x = -160 + i * 14 + R0() * 6;
          const z = -60 + side2 * (22 + R0() * 18) - 10;
          const w = W3.ruinWall(8 + R0() * 10, 10 + R0() * 16, seed + i, mat);
          w.position.set(x, 0, z);
          w.rotation.y = (R0() - 0.5) * 0.5;
          world.scene.add(w);
          if (R0() < 0.35) firesList.push({ x: x + (R0() - 0.5) * 6, y: 2 + R0() * 8, z: z + 0.5, size: 2 + R0() * 3, inten: 0.9 });
        }
        // rubble
        const rg = new T.DodecahedronGeometry(1, 0);
        const rm = new T.InstancedMesh(rg, mat, 400);
        const m4 = new T.Matrix4();
        for (let i = 0; i < 400; i++) {
          const s = 0.4 + R0() * 1.6;
          m4.compose(new T.Vector3(-200 + R0() * 400, s * 0.3, -130 + R0() * 110), new T.Quaternion().setFromEuler(new T.Euler(R0() * 3, R0() * 3, R0() * 3)), new T.Vector3(s, s * 0.6, s));
          rm.setMatrixAt(i, m4);
        }
        rm.receiveShadow = rm.castShadow = true;
        world.scene.add(rm);
        // far skyline of broken buildings in the haze
        for (let i = 0; i < 40; i++) {
          const w = W3.ruinWall(14 + R0() * 20, 20 + R0() * 40, seed + 100 + i, mat);
          w.position.set(-500 + i * 26, 0, -260 - R0() * 120);
          world.scene.add(w);
        }
      }
      // units
      const troopsList = [];
      if (units.includes('infantry') || units.length === 0 || units.includes('cavalry')) {
        const n = 26;
        for (let i = 0; i < n; i++) {
          const lane = i % 3;
          troopsList.push({ x: -60 + R0() * 120 - dir * 30, z: -22 - lane * 9 - R0() * 5, dir, speed: 1.3 + R0() * 0.5, phase: R0(), scale: 0.95 + R0() * 0.12 });
        }
        const gait = units.includes('assault') || p.action === 'charge' ? 'run' : 'advance';
        if (W3.peopleReady()) {
          const army = W3.armyOf(troop);
          W3.people(world, army, gait, troopsList.map((s) => ({ x: s.x, z: s.z, heading: dir > 0 ? Math.PI / 2 : -Math.PI / 2, speed: gait === 'run' ? 3.2 : 1.4, phase: s.phase, scale: s.scale })));
          // riflemen covering the advance in the foreground
          const fg = [];
          for (let i = 0; i < 3; i++) fg.push({ x: -16 + i * 13 + R0() * 4, z: -10 - R0() * 3, heading: (dir > 0 ? Math.PI / 2 : -Math.PI / 2) - 0.5 * dir, pose: i === 1 ? 'aim' : 'kneel', phase: R0() });
          W3.people(world, army, 'kneel', fg);
        } else {
          W3.soldiers(world, troop, gait === 'run' ? 'run' : 'march', troopsList, { rim: night ? '#ffa060' : keyCol, rimAmt: night ? 1.4 : 1.0, rimDir: [-dir * (backlight ? 0.2 : 1), 1] });
        }
      }
      const vehicles = [];
      if (units.includes('tanks')) {
        for (let i = 0; i < 4; i++) {
          const tk = W3.tank(tankType, desert ? '#6a5e44' : snowy ? '#8a8e8a' : '#34362e');
          const x0 = -80 + i * 38 + R0() * 10;
          const z = -38 - (i % 2) * 14;
          tk.rotation.y = dir > 0 ? 0 : Math.PI;
          world.scene.add(tk);
          vehicles.push({ obj: tk, x0, z, speed: 2.2 + R0() * 0.6 });
        }
      }
      if (units.includes('trucks')) {
        for (let i = 0; i < 3; i++) {
          const tr = W3.truck();
          tr.rotation.y = dir > 0 ? 0 : Math.PI;
          world.scene.add(tr);
          vehicles.push({ obj: tr, x0: -120 + i * 30, z: -50, speed: 4 });
        }
      }
      if (units.includes('artillery') || units.includes('rockets')) {
        for (let i = 0; i < 3; i++) {
          const gn = W3.fieldGun();
          gn.position.set(30 + i * 12, world.height(30 + i * 12, -16), -16 - i * 3);
          gn.rotation.y = dir > 0 ? 0.3 : Math.PI - 0.3;
          world.scene.add(gn);
        }
      }
      world.on((t) => {
        for (const v of vehicles) {
          const x = v.x0 + dir * v.speed * t;
          v.obj.position.set(x, world.height(x, v.z) + 0.05, v.z);
          const hA = world.height(x + 3, v.z), hB = world.height(x - 3, v.z);
          v.obj.rotation.z = Math.atan2(hA - hB, 6) * (dir > 0 ? 1 : -1);
          if (v.obj.userData.turret) v.obj.userData.turret.rotation.y = Math.sin(t * 0.2 + v.x0) * 0.15;
        }
      });
      // burning wrecks, distant fires and smoke columns
      for (let i = 0; i < 4; i++) {
        const x = -260 + i * 170 + R0() * 60, z = -140 - R0() * 200;
        firesList.push({ x, y: world.height(x, z), z, size: 4 + R0() * 5, inten: night ? 1.2 : 0.8 });
        smokeList.push({ x, y: world.height(x, z) + 3, z, size: 16 + R0() * 10, rise: 120 + R0() * 80, lit: night ? 0.9 : 0.4, dark: 0.03, alpha: 0.85 });
      }
      if (units.includes('tanks') || desert) {
        const wreck = W3.tank(tankType === 't34' ? 'panzer' : 't34', '#1c1c1a');
        const wx = 26 * dir, wz = -26;
        wreck.position.set(wx, world.height(wx, wz), wz);
        wreck.rotation.set(0.05, 0.9, 0.08);
        world.scene.add(wreck);
        firesList.push({ x: wx, y: world.height(wx, wz) + 2.2, z: wz, size: 2.6, inten: 1 });
        smokeList.push({ x: wx, y: world.height(wx, wz) + 3, z: wz, size: 5, rise: 70, lit: 0.9, dark: 0.03, alpha: 0.9, life: 10 });
      }
      W3.fires(world, firesList, { power: night ? 40 : 14, lights: 3 });
      W3.smoke(world, smokeList, { per: 22, wind: [dir * 3, 0, -1] });
      // explosions through the shot
      const booms = [];
      for (let i = 0; i < 9; i++) {
        const x = -100 + R0() * 200, z = -40 - R0() * 160;
        booms.push({ t: 0.7 + i * 1.05 + R0() * 0.7, x, y: world.height(x, z), z, size: 5 + R0() * 7 });
      }
      W3.explosions(world, booms, { power: night ? 30 : 12 });
      if (night) {
        W3.flares(world, [{ t0: 0.3, x: -20 + R0() * 40, z: -90, y0: 70, fall: 2.3 }, { t0: 4.2, x: 60 + R0() * 40, z: -140, y0: 80, fall: 2 }], { power: 7000, shadows: false });
        W3.tracers(world, [
          { from: [80 * dir, 1.5, -120], dir: [-dir * 0.95, 0.03, 0.3], rate: 8, color: '#ff9a50' },
          { from: [-90 * dir, 1.2, -60], dir: [dir * 0.97, 0.05, -0.2], rate: 7, color: '#a0ff90' },
        ]);
      }
      if (snowy) W3.precip(world, { kind: 'snow', count: 2500, box: 70, wind: 1.5 });
      if (p.weather === 'rain' || jungle) W3.precip(world, { kind: 'rain', count: 2200, box: 60 });
      // foreground framing: a barbed-wire fence and sandbags
      {
        const fm = new T.MeshStandardMaterial({ color: '#0c0b0a', roughness: 0.8, metalness: 0.4 });
        const posts = [];
        for (let i = 0; i < 9; i++) {
          const x = -22 + i * 5.5 + R0() * 1.2, z = -7 - R0() * 1.2;
          const post = W3.cyl(0.035, 0.045, 1.1, fm, 5);
          post.position.set(x, world.height(x, z) + 0.5, z);
          post.rotation.z = (R0() - 0.5) * 0.3;
          world.scene.add(post);
          posts.push(post.position.clone());
        }
        for (let i = 0; i < posts.length - 1; i++)
          for (const hgt of [0.35, 0.7, 1.0]) {
            const a = posts[i].clone(), b = posts[i + 1].clone();
            a.y += hgt - 0.5;
            b.y += hgt - 0.5 - 0.06;
            const len = a.distanceTo(b);
            const w = W3.cyl(0.006, 0.006, len, fm, 3);
            w.position.copy(a).add(b).multiplyScalar(0.5);
            w.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
            world.scene.add(w);
          }
        if (!city) {
          const sb = new T.CapsuleGeometry(0.35, 0.7, 4, 8);
          sb.rotateZ(Math.PI / 2);
          const sm = new T.MeshStandardMaterial({ color: desert ? '#6a5a40' : '#2a2620', roughness: 1 });
          for (let i = 0; i < 12; i++) {
            const b = new T.Mesh(sb, sm);
            b.position.set(16 + (i % 6) * 1.35 - dir * 4, 0.35 + Math.floor(i / 6) * 0.6, -7.5 + (i % 2) * 0.1);
            b.castShadow = b.receiveShadow = true;
            world.scene.add(b);
          }
        }
      }
      // camera: low, slow lateral dolly with a hand-held drift and blast shake
      const cx0 = -8 * dir;
      world.camFn = (t, cam) => {
        const k = world.dur ? Math.min(1, t / world.dur) : t / 8;
        const e = k * k * (3 - 2 * k);
        const fl = world.flashAt(t);
        const sx = Math.sin(t * 1.3) * 0.08 + (W3.hash(Math.floor(t * 24)) - 0.5) * fl * 0.6;
        const sy = Math.sin(t * 0.9) * 0.05 + (W3.hash(Math.floor(t * 24) + 7) - 0.5) * fl * 0.4;
        cam.position.set(cx0 + dir * 9 * e + sx, 2.1 + sy + (city ? 1.2 : 0), 2 - e * 3);
        cam.lookAt(cx0 + dir * 12 * e + dir * 4, 3.2 + (mountains ? 6 : 0), -70);
      };
      return world;
    };
    return shotFrom(key, build, {
      grade: { sat: desert ? 0.62 : snowy ? 0.5 : 0.66, contrast: 1.16, bloom: night ? 1.0 : 0.7, thresh: 0.52, htint: time === 'dawn' ? [0.04, 0.012, -0.02] : [0.015, 0.008, -0.008], stint: [0, 0.006, 0.02], ink: 0.18, exposure: 1.05 },
    });
  }
  K.battle = function (scene, film) {
    return use3D() ? battle3d(scene, film) : flat.battle(scene, film);
  };
  NF.KITS3D.battle = battle3d;
})();
