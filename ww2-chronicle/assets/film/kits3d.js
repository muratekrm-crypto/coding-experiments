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

/* ------------------------------------------------------------------ naval (3D) */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const flat = K.__flatNaval || K.naval;
  K.__flatNaval = flat;
  const use3D = () => W3.available() && !NF.force2D && W3.ocean;
  const TAU = Math.PI * 2;
  function textOf(scene) {
    return JSON.stringify([scene.caption || '', scene.action || '', (scene.lines || []).map((l) => l.en)]).toLowerCase();
  }
  function naval3d(scene, film) {
    const p = scene.params || {};
    const type = p.type || 'surface-battle';
    const time = p.time || (p.weather === 'night' ? 'night' : 'night');
    const weather = p.weather || 'clear';
    const night = time === 'night' || weather === 'night';
    const storm = weather === 'storm';
    const fog = weather === 'fog';
    const txt = textOf(scene);
    const seed = NF.seedOf(film.id + type + (scene.caption ? scene.caption.en : '') + time);
    const key = 'naval|' + film.id + '|' + seed;
    const skyName = night ? (storm ? 'storm' : 'moon') : time === 'dawn' ? 'dawn' : time === 'dusk' ? 'dusk' : storm ? 'storm' : fog ? 'overcast' : txt.includes('pacific') || txt.includes('midway') || txt.includes('pearl') ? 'tropic' : 'overcast';
    const mainType = /yamato|musashi/.test(txt) ? 'yamato' : /battleship|bismarck|hood|tirpitz|scharnhorst|warspite|prince of wales|repulse|kirishima|arizona/.test(txt) ? 'battleship' : /carrier|ark royal|hornet|lexington|yorktown|akagi|shokaku|zuikaku/.test(txt) ? 'carrier' : /cruiser|graf spee|blücher|blucher|exeter|sydney/.test(txt) ? 'cruiser' : /liner|laconia|lancastria|cap arcona|wilhelm gustloff|struma|refugee|salvador|mefküre|mefkure/.test(txt) ? 'liner' : /u-boat|submarine|u-47|u-boot/.test(txt) ? 'uboat' : /convoy|merchant|tanker|freighter|pq ?17|liberty|ship/.test(txt) ? 'merchant' : 'destroyer';
    const build = () => {
      const T = W3.T();
      const R0 = W3.rng(seed);
      const S = W3.SKY[skyName];
      const fogCol = night ? '#0a1018' : storm ? '#3a4048' : fog ? '#6a7278' : time === 'dawn' ? '#6a5048' : time === 'dusk' ? '#4a3434' : '#6a7480';
      const world = new W3.World({ fov: 38, fog: fogCol, fogDensity: fog ? 0.0028 : storm ? 0.0018 : night ? 0.0011 : 0.0008, skyLight: S.mid, groundLight: '#0a0c10', hemi: night ? 0.3 : 0.7 });
      const lightDir = night ? [-0.35, 0.3, -1] : time === 'dawn' || time === 'dusk' ? [0.5, 0.08, -1] : [0.4, 0.55, -0.7];
      W3.skyDome(world, skyName, { sunDir: lightDir, moonDir: lightDir, seed: seed % 97 });
      world.sun(lightDir, night ? '#9ab0d0' : time === 'dawn' ? '#ffb070' : time === 'dusk' ? '#ff9a60' : '#e8ecf0', night ? 0.4 : 2.0, { shadows: true, extent: 260, tz: -300 });
      W3.ocean(world, { amp: storm ? 1.1 : fog ? 0.45 : 0.6, size: storm ? 1100 : 1600, seg: storm ? 460 : 420, lightDir, lightCol: night ? '#b8c8e0' : time === 'dawn' || time === 'dusk' ? '#ffb070' : '#ffffff', glitter: night ? 1 : 0.8, foam: storm ? 1 : 0.4, deep: night ? '#010306' : '#0a1418', hor: fogCol, top: S.mid });
      const flashes = [], splashes = [], fires = [], smokes = [], booms = [];
      let cam = { pos: [-70, 9, 0], look: [40, 12, -260], drift: [10, 0, -6] };
      const fleet = [];
      if (type === 'surface-battle' || type === 'carrier-battle') {
        const fgType = type === 'carrier-battle' ? 'carrier' : mainType === 'liner' || mainType === 'merchant' || mainType === 'uboat' ? 'cruiser' : mainType;
        fleet.push({ type: fgType, x: 0, z: -150, heading: 0.12, speed: 9 });
        fleet.push({ type: 'destroyer', x: -300, z: -230, heading: 0.12, speed: 10 });
        for (let i = 0; i < 3; i++) fleet.push({ type: i === 0 ? (fgType === 'carrier' ? 'carrier' : 'battleship') : 'cruiser', x: -260 + i * 330, z: -760 - i * 50, heading: 0.08, speed: 8, list: i === 1 ? 0.06 : 0 });
        cam = { pos: [-110, 26, -10], look: [40, 8, -420], drift: [18, 0, -6] };
      } else if (type === 'sinking') {
        fleet.push({ type: mainType, x: 0, z: -320, heading: 0.35, speed: 0, list: 0.12, sink: { t0: 0.5, dur: 16, bowUp: /liner|merchant/.test(mainType) } });
        for (let i = 0; i < 4; i++) fleet.push({ type: 'smallboat', x: -80 + R0() * 160, z: -240 + R0() * 50, heading: R0() * TAU, speed: 0.6 });
        cam = { pos: [-160, 3.5, -30], look: [0, 16, -320], drift: [12, 0, 4] };
      } else if (type === 'convoy' || type === 'u-boat' || type === 'periscope' || type === 'landing-fleet') {
        const lf = type === 'landing-fleet';
        for (let c = 0; c < 4; c++)
          for (let r = 0; r < 4; r++)
            fleet.push({ type: lf ? (r % 2 ? 'lst' : 'lcvp') : r === 0 && c === 3 ? 'liner' : 'merchant', x: -500 + r * 260 + R0() * 40, z: -520 - c * 190 - R0() * 30, heading: 0.05, speed: lf ? 4 : 5 });
        if (type === 'u-boat') {
          fleet.push({ type: 'uboat', x: 30, z: -120, heading: 0.2, speed: 2.5, sit: 0.4 });
          cam = { pos: [-60, 4, -40], look: [30, 6, -200], drift: [6, 0, -2] };
        } else if (type === 'periscope') cam = { pos: [0, 2.8, 0], look: [-60, 6, -700], drift: [0, 0, 0] };
        else {
          fleet.push({ type: 'destroyer', x: -40, z: -160, heading: 0.05, speed: 7 });
          cam = { pos: [-150, 12, -40], look: [80, 8, -500], drift: [14, 0, -4] };
        }
        // one ship torpedoed
        if (type !== 'landing-fleet') {
          const hit = fleet[5];
          booms.push({ t: 1.4, x: hit.x, y: 4, z: hit.z, size: 22 });
          hit.list = 0.15;
          hit.sink = { t0: 2, dur: 30, bowUp: false };
          fires.push({ ship: 5, x: 0, y: 10, z: 0, size: 10 });
        }
      } else if (type === 'evacuation') {
        for (let i = 0; i < 3; i++) fleet.push({ type: 'destroyer', x: -300 + i * 280, z: -520 - R0() * 120, heading: Math.PI * 0.95, speed: 0.5 });
        for (let i = 0; i < 14; i++) fleet.push({ type: 'smallboat', x: -250 + R0() * 500, z: -150 - R0() * 260, heading: R0() * TAU, speed: 1.2 });
        cam = { pos: [-30, 6, 60], look: [10, 3, -300], drift: [8, 0, -2] };
      } else if (type === 'harbor-attack') {
        for (let i = 0; i < 5; i++) fleet.push({ type: 'battleship', x: -420 + i * 200, z: -420 - (i % 2) * 70, heading: 0.03, speed: 0, list: i === 1 ? 0.08 : 0, sink: i === 1 ? { t0: 3, dur: 40 } : null });
        fleet.push({ type: 'cruiser', x: 240, z: -250, heading: 3.1, speed: 0 });
        cam = { pos: [-200, 20, 80], look: [100, 10, -420], drift: [16, -1, -4] };
      }
      const F = W3.fleet(world, fleet);
      W3.wakes(world, F);
      // gun duels
      if (type === 'surface-battle' || type === 'carrier-battle') {
        const me = F[0].m;
        for (let k = 0; k < 6; k++) flashes.push({ t: 0.8 + k * 1.3 + R0() * 0.3, obj: me, off: [me.userData.L * (k % 2 ? 0.42 : -0.3), me.userData.F + 5, 0], size: 26 });
        for (let e = 2; e < F.length; e++) {
          const en = F[e].m;
          for (let k = 0; k < 5; k++) flashes.push({ t: 0.3 + k * 1.6 + R0(), obj: en, off: [en.userData.L * 0.3, en.userData.F + 6, 0], size: 30 });
        }
        for (let k = 0; k < 10; k++) splashes.push({ t: 1.1 + k * 0.8 + R0() * 0.4, x: F[0].s.x + (R0() - 0.5) * 360, z: F[0].s.z + (R0() - 0.5) * 160 - 60, size: 7 + R0() * 5 });
        for (let k = 0; k < 8; k++) splashes.push({ t: 0.9 + k * 1.1, x: -400 + R0() * 1100, z: -1000 - R0() * 150, size: 12 });
        fires.push({ ship: 3, x: 20, y: 14, z: 0, size: 14 });
        if (night) {
          W3.flares(world, [{ t0: 0.2, x: -80, z: -950, y0: 260, fall: 3 }, { t0: 3.5, x: 260, z: -1000, y0: 280, fall: 3 }], { power: 60000 });
          W3.searchlights && W3.searchlights(world, [{ x: F[2].s.x, y: 40, z: F[2].s.z, az: -0.2, el: 0.02, sweep: 0.25 }, { x: F[4].s.x, y: 36, z: F[4].s.z, az: -0.35, el: 0.03, sweep: 0.3 }], { len: 1400, amt: 0.25 });
        }
      }
      if (type === 'sinking') {
        fires.push({ ship: 0, x: 10, y: 12, z: 0, size: 16 }, { ship: 0, x: -30, y: 10, z: 0, size: 12 });
        booms.push({ t: 1.2, x: 0, y: 10, z: -320, size: 18 });
      }
      if (type === 'harbor-attack') {
        for (let i = 0; i < 6; i++) booms.push({ t: 0.6 + i * 1.2 + R0() * 0.4, x: -420 + Math.floor(R0() * 5) * 200 + (R0() - 0.5) * 60, y: 8, z: -420 - R0() * 70, size: 18 + R0() * 10 });
        for (let i = 0; i < 4; i++) fires.push({ ship: i, x: (R0() - 0.5) * 80, y: 12, z: 0, size: 10 + R0() * 8 });
        // hills around the harbour
        W3.terrain(world, { size: 4000, seg: 120, amp: 0, color: '#1a2016', color2: '#0e120c', height: (x, z) => (z < -700 ? Math.max(-5, (W3.fbm(x * 0.003 + 4, z * 0.003, 5) - 0.3) * 260 * Math.min(1, (-700 - z) / 400)) : -20) });
        world.height = () => 0;
        const planes = [];
        const pid = /pearl|japan|hawaii/.test(txt) ? ['kate', 'val', 'zero'] : ['swordfish', 'swordfish', 'swordfish'];
        for (let i = 0; i < 7; i++) {
          const id = pid[i % 3];
          planes.push({ id, path: W3.linePath(-700 + i * 60, 25 + (i % 3) * 30 + R0() * 20, -250 - i * 25, 1, i % 3 === 1 ? -0.05 : 0, -0.1, 70 + R0() * 20, i) });
        }
        W3.flights(world, planes);
        W3.tracers(world, [{ from: [-220, 20, -420], dir: [0.3, 0.9, 0.3], rate: 9, color: '#ffc070', speed: 220 }, { from: [180, 22, -440], dir: [-0.4, 0.85, 0.35], rate: 8, color: '#ffc070', speed: 220 }]);
      }
      if (type === 'carrier-battle') {
        const planes = [];
        for (let i = 0; i < 5; i++) planes.push({ id: i < 2 ? 'dauntless' : 'wildcat', path: W3.linePath(-400 + i * 120, 300 + i * 40, -900 + i * 30, 0.6, -0.55, 0.5, 90, i) });
        W3.flights(world, planes);
        W3.flak(world, { count: 50, box: { x0: -500, x1: 500, y0: 120, y1: 420, z0: -1200, z1: -400 } });
      }
      if (type === 'evacuation') {
        // beach and dunes in the foreground, smoke of the burning town behind the camera side
        W3.terrain(world, { size: 1600, seg: 140, amp: 0, color: '#6a5a44', color2: '#4a3e30', height: (x, z) => (z + 60) * 0.045 + W3.fbm(x * 0.02, z * 0.02, 4) * 1.5 - 1.2 });
        world.height = (x, z) => (z + 60) * 0.045 + W3.fbm(x * 0.02, z * 0.02, 4) * 1.5 - 1.2;
        if (W3.peopleReady()) {
          const lines = [];
          for (let l = 0; l < 4; l++) for (let i = 0; i < 12; i++) lines.push({ x: -60 + l * 34 + (W3.hash(l * 20 + i) - 0.5) * 2, z: -20 - i * 3.2, heading: Math.PI, speed: 0.25, phase: W3.hash(i + l * 7), pose: 'walk' });
          W3.people(world, 'uk', 'walk', lines, { rifle: true, pack: true });
        }
        smokes.push({ x: 200, y: 0, z: 200, size: 40, rise: 400, lit: 0.6, dark: 0.03, alpha: 0.9, life: 20 }, { x: -260, y: 0, z: 150, size: 30, rise: 300, lit: 0.5, dark: 0.03, alpha: 0.85, life: 18 });
      }
      // fires on ships follow their hull
      if (fires.length) {
        const list = fires.map((f) => ({ x: 0, y: 0, z: 0, size: f.size, inten: 1, f }));
        W3.fires(world, list, { power: night ? 50 : 20, lights: 2 });
        const sm = fires.map((f) => ({ x: 0, y: 0, z: 0, size: f.size * 1.6, rise: 240, lit: night ? 0.9 : 0.35, dark: 0.03, alpha: 0.9, life: 16, f }));
        W3.smoke(world, sm, { per: 20, wind: [5, 0, 2] });
        const v = new T.Vector3();
        world.on(() => {
          for (const L of [list, sm])
            for (const s of L) {
              const shipObj = F[s.f.ship] ? F[s.f.ship].m : null;
              if (!shipObj) continue;
              v.set(s.f.x, s.f.y, s.f.z);
              shipObj.localToWorld(v);
              s.x = v.x;
              s.y = v.y;
              s.z = v.z;
            }
        });
      }
      if (smokes.length) W3.smoke(world, smokes, { per: 24, wind: [4, 0, -3] });
      if (booms.length) W3.explosions(world, booms, { power: night ? 50 : 20 });
      if (flashes.length) W3.gunFlashes(world, flashes);
      if (splashes.length) W3.splashes(world, splashes);
      if (storm) W3.precip(world, { kind: 'rain', count: 2500, box: 70 });
      world.camFn = (t, c) => {
        const k = world.dur ? Math.min(1, t / world.dur) : t / 8;
        const e = k * k * (3 - 2 * k);
        const fl = world.flashAt(t);
        const bob = W3.seaHeight(cam.pos[0], cam.pos[2], t, storm ? 1.1 : 0.6) * 0.35;
        c.position.set(cam.pos[0] + cam.drift[0] * e, cam.pos[1] + cam.drift[1] * e + bob + (W3.hash(Math.floor(t * 24)) - 0.5) * fl * 0.5, cam.pos[2] + cam.drift[2] * e);
        c.lookAt(cam.look[0] + cam.drift[0] * e * 0.5, cam.look[1], cam.look[2]);
        if (storm) c.rotateZ(Math.sin(t * 0.6) * 0.03);
      };
      return world;
    };
    let world = null;
    return {
      minDur: type === 'sinking' ? 8 : 7,
      grade: { sat: night ? 0.55 : 0.6, contrast: 1.16, bloom: night ? 1.0 : 0.7, thresh: 0.5, htint: [0.01, 0.006, -0.006], stint: [0.0, 0.01, 0.025], ink: 0.15, exposure: 1.05 },
      cam: () => ({}),
      post: (t) => ({ flash: world ? Math.min(0.2, world.flashAt(t) * 0.2) : 0 }),
      draw: (S, t, info) => {
        world = W3.cached(key, build);
        world.dur = info && info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
        if (type === 'periscope')
          S.screen((g) => {
            // periscope reticle and circular mask
            g.save();
            g.fillStyle = '#000';
            g.beginPath();
            g.rect(0, 0, W, H);
            g.arc(W / 2, H / 2, H * 0.44, 0, TAU, true);
            g.fill('evenodd');
            g.strokeStyle = 'rgba(0,0,0,0.85)';
            g.lineWidth = 3;
            g.beginPath();
            g.moveTo(W / 2 - H * 0.44, H / 2);
            g.lineTo(W / 2 + H * 0.44, H / 2);
            g.moveTo(W / 2, H / 2 - H * 0.44);
            g.lineTo(W / 2, H / 2 + H * 0.44);
            for (let i = -4; i <= 4; i++) {
              g.moveTo(W / 2 + i * 34, H / 2 - 8);
              g.lineTo(W / 2 + i * 34, H / 2 + 8);
            }
            g.stroke();
            const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.45);
            vg.addColorStop(0, 'rgba(0,0,0,0)');
            vg.addColorStop(1, 'rgba(0,0,0,0.85)');
            g.fillStyle = vg;
            g.fillRect(0, 0, W, H);
            g.restore();
          });
      },
    };
  }
  K.naval = function (scene, film) {
    return use3D() ? naval3d(scene, film) : flat(scene, film);
  };
  NF.KITS3D.naval = naval3d;
})();

/* ------------------------------------------------------------------ air (3D) */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const flat = K.__flatAir || K.air;
  K.__flatAir = flat;
  const use3D = () => W3.available() && !NF.force2D && W3.plane;
  const TAU = Math.PI * 2;
  // cumulus: big lit puffs
  function clouds(world, o) {
    const n = o.count || 60;
    const sunC = new (W3.T().Color)(o.lit || '#ffffff');
    W3.particles(world, {
      count: n,
      tex: 'puff',
      order: 5,
      fn: (i, t, out) => {
        const cx = o.x0 + W3.hash(i * 1.3) * (o.x1 - o.x0) + t * (o.drift || 0);
        out.x = cx;
        out.y = o.y + (W3.hash(i * 2.1) - 0.5) * (o.dy || 60);
        out.z = o.z0 + W3.hash(i * 3.7) * (o.z1 - o.z0);
        out.w = out.h = (o.size || 260) * (0.6 + W3.hash(i * 4.9) * 0.9);
        const k = 0.35 + 0.65 * W3.hash(i * 5.3);
        out.r = (o.base || 0.25) + sunC.r * k * (o.bright || 0.5);
        out.g = (o.base || 0.25) + sunC.g * k * (o.bright || 0.5);
        out.b = (o.base || 0.25) * 1.05 + sunC.b * k * (o.bright || 0.5);
        out.a = o.alpha || 0.85;
        out.rot = W3.hash(i * 6.1) * TAU;
      },
    });
  }
  // contrails / smoke trails behind moving objects
  function trails(world, flights, o = {}) {
    const per = o.per || 26;
    const tmp = new (W3.T().Vector3)();
    W3.particles(world, {
      count: flights.length * per,
      tex: 'puff',
      order: 7,
      fn: (i, t, out) => {
        const F = flights[Math.floor(i / per)];
        if (!F || !(F.f.trail || o.all)) return;
        const j = i % per;
        const age = (j / per) * (o.len || 6);
        const p = F.f.path(Math.max(0, t - age));
        tmp.set(p.x, p.y, p.z);
        out.x = tmp.x;
        out.y = tmp.y + age * (o.rise || 0.5);
        out.z = tmp.z;
        out.w = out.h = (o.size || 3) * (1 + age * (o.grow || 1.4));
        const dark = F.f.trail === 'smoke';
        out.r = out.g = out.b = dark ? 0.04 : 0.75;
        out.a = Math.max(0, (dark ? 0.9 : 0.55) * (1 - age / (o.len || 6)));
        out.rot = W3.hash(i) * TAU;
      },
    });
  }
  function air3d(scene, film) {
    const p = scene.params || {};
    const type = p.type || 'bomber-stream';
    const ac = p.aircraft && p.aircraft.length ? p.aircraft : ['b17'];
    const below = p.below || 'countryside';
    const time = p.time || (type === 'night-raid' ? 'night' : 'day');
    const night = time === 'night' || type === 'night-raid';
    const seed = NF.seedOf(film.id + type + ac.join() + (scene.caption ? scene.caption.en : ''));
    const key = 'air|' + film.id + '|' + seed;
    const bombers = ac.filter((a) => /heavy|medium|transport|torpedo|dive/.test(W3.planeClass(a)));
    const fighters = ac.filter((a) => W3.planeClass(a) === 'fighter');
    const build = () => {
      const T = W3.T();
      const R0 = W3.rng(seed);
      const skyName = night ? (below === 'city' ? 'fire' : 'night') : time === 'dawn' ? 'dawn' : time === 'dusk' ? 'dusk' : below === 'snow' ? 'snow' : 'day';
      const S = W3.SKY[skyName];
      const fogCol = night ? (below === 'city' ? '#1a0e0a' : '#0a0e16') : time === 'dawn' ? '#5a4a50' : '#5e6a78';
      const world = new W3.World({ fov: 40, fog: fogCol, fogDensity: night ? 0.00035 : 0.00012, skyLight: S.mid, groundLight: '#1a1a1a', hemi: night ? 0.3 : 0.9 });
      const sunDir = night ? [-0.3, 0.35, -1] : [0.6, 0.45, -0.8];
      W3.skyDome(world, skyName, { sunDir, moonDir: [-0.3, 0.35, -1], glowDir: [0, 0, -1], seed: seed % 97 });
      world.sun(sunDir, night ? '#8aa0c0' : '#fff4e0', night ? 0.35 : 2.6, { shadows: false });
      const ALT = type === 'dive-bombing' || type === 'kamikaze' || type === 'carrier-strike' ? 900 : type === 'paratroopers' || type === 'airlift' ? 500 : 2600;
      // ground
      if (below === 'sea' || type === 'carrier-strike' || type === 'kamikaze') {
        W3.ocean(world, { amp: 0.5, size: 20000, seg: 200, z: -6000, lightDir: sunDir, lightCol: night ? '#b8c8e0' : '#ffffff', deep: night ? '#010306' : '#0c1a22', hor: fogCol, top: S.mid, foam: 0.2 });
      } else {
        const city = below === 'city';
        W3.terrain(world, {
          size: 30000,
          seg: 160,
          amp: 60,
          freq: 0.0004,
          color: below === 'snow' ? '#c8ccd2' : city ? '#141414' : '#2a3020',
          color2: below === 'snow' ? '#9aa0a8' : city ? '#0a0a0a' : '#1c2016',
          bump: 0,
        });
        if (city) {
          // city blocks far below, burning at night
          const bm = new T.MeshStandardMaterial({ color: '#1a1816', roughness: 1 });
          const g = new T.BoxGeometry(1, 1, 1);
          const n = 1400;
          const inst = new T.InstancedMesh(g, bm, n);
          const m4 = new T.Matrix4();
          for (let i = 0; i < n; i++) {
            const x = (R0() - 0.5) * 6000, z = -1500 - R0() * 7000;
            const h = 10 + R0() * 30;
            m4.compose(new T.Vector3(x, world.height(x, z) + h / 2, z), new T.Quaternion(), new T.Vector3(40 + R0() * 60, h, 40 + R0() * 60));
            inst.setMatrixAt(i, m4);
          }
          world.scene.add(inst);
          if (night) {
            const fl = [];
            for (let i = 0; i < 60; i++) {
              const x = (R0() - 0.5) * 3600, z = -1800 - R0() * 4500;
              fl.push({ x, y: world.height(x, z) + 10, z, size: 60 + R0() * 90, inten: 1.2 });
            }
            W3.fires(world, fl, { per: 6, power: 1500, lights: 4 });
            // glow of the burning districts on the ground
            const gm = new T.ShaderMaterial({
              transparent: true, depthWrite: false, blending: T.AdditiveBlending,
              uniforms: { uT: { value: 0 } },
              vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
              fragmentShader: 'uniform float uT; varying vec2 vU; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ float a = n(vU*0.002)*0.6+n(vU*0.008+uT*0.05)*0.4; a = smoothstep(0.45,0.9,a); gl_FragColor = vec4(vec3(1.0,0.38,0.12)*a*0.9, a); }',
            });
            const carpet = new T.Mesh(new T.PlaneGeometry(9000, 9000), gm);
            carpet.rotation.x = -Math.PI / 2;
            carpet.position.set(0, 30, -4000);
            world.scene.add(carpet);
            world.on((t) => (gm.uniforms.uT.value = t));
            W3.smoke(world, fl.filter((_, i) => i % 3 === 0).map((f) => ({ x: f.x, y: f.y, z: f.z, size: 120, rise: 1400, lit: 1, dark: 0.02, alpha: 0.8, life: 30 })), { per: 10, wind: [20, 0, 0] });
            W3.searchlights(world, [0, 1, 2, 3, 4, 5].map((i) => ({ x: -1800 + i * 700, y: 20, z: -2600 - (i % 2) * 900, az: (i - 2.5) * 0.12, el: 0.9, sweep: 0.35 })), { len: 3500, amt: 0.22 });
          }
        }
      }
      // cloud decks: a broken layer below, a few towering cumulus around
      if (below === 'clouds' || (!night && ALT > 2000)) W3.cloudDeck(world, { y: ALT - (type === 'dogfight' ? 420 : 900), cover: below === 'clouds' ? 0.62 : 0.45, color: time === 'dawn' ? '#b89484' : '#9aa0a8', shade: time === 'dawn' ? '#3a2e36' : '#3e464e', sun: sunDir });
      if (night && type !== 'night-raid') W3.cloudDeck(world, { y: ALT - 700, cover: 0.4, color: '#2a3244', shade: '#0a0e16', sun: [-0.3, 0.35, -1] });
      if (!night) clouds(world, { count: 18, x0: -3000, x1: 3000, z0: -5000, z1: -600, y: ALT + 100, dy: 300, size: 900, base: time === 'dawn' ? 0.3 : 0.42, bright: 0.7, alpha: 0.55, drift: -6 });
      const flights = [];
      const V = 70; // formation speed (m/s), camera travels with it
      if (type === 'bomber-stream' || type === 'night-raid' || type === 'airlift' || type === 'paratroopers') {
        const ids = bombers.length ? bombers : ['b17'];
        const rows = type === 'airlift' ? 2 : 4;
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < 4; c++) {
            const id = ids[(r + c) % ids.length];
            flights.push({ id, trail: !night && ALT > 2000 && /b17|b24|b29/.test(id) ? 'contrail' : null, path: W3.linePath(-120 + c * 70 - r * 30 + R0() * 12, ALT + (c % 2) * 18 - r * 12, -80 - r * 90 - c * 20, 1, 0, -0.08, V, r * 4 + c) });
          }
        for (const id of fighters) for (let k = 0; k < 2; k++) flights.push({ id, path: (t) => ({ x: -300 + t * (V + 25) + k * 60, y: ALT + 120 + Math.sin(t * 0.6 + k) * 40, z: -250 - k * 80 + Math.sin(t * 0.4) * 60, dx: 1, dy: 0.02 * Math.cos(t * 0.6), dz: 0.1, bank: Math.sin(t * 0.5 + k) * 0.5 }) });
      } else if (type === 'dogfight') {
        const ids = fighters.length ? fighters : ['spitfire', 'bf109'];
        for (let i = 0; i < 6; i++) {
          const id = ids[i % ids.length];
          const r = 70 + i * 18, sp = 0.35 + i * 0.04, ph = i * 1.7;
          flights.push({
            id,
            trail: i === 3 ? 'smoke' : null,
            path: (t) => {
              const a = ph + t * sp;
              const x = Math.cos(a) * r + t * V + 60, z = -200 + Math.sin(a) * r, y = ALT + Math.sin(a * 1.7) * 35 - (i === 3 ? t * t * 6 : 0);
              return { x, y, z, dx: -Math.sin(a) * r * sp + V, dy: Math.cos(a * 1.7) * 60 * sp * 1.7 - (i === 3 ? 12 * t : 0), dz: Math.cos(a) * r * sp, bank: -0.9 * Math.sign(sp) + Math.sin(t) * 0.2 };
            },
          });
        }
      } else if (type === 'dive-bombing' || type === 'kamikaze' || type === 'carrier-strike') {
        const ids = bombers.length ? bombers : ['stuka'];
        for (let i = 0; i < 5; i++) {
          const id = ids[i % ids.length];
          const t0 = i * 1.2;
          flights.push({
            id,
            trail: type === 'kamikaze' && i === 0 ? 'smoke' : null,
            path: (t) => {
              const tt = Math.max(0, t - t0);
              const dive = type === 'carrier-strike' ? 0 : Math.min(1, tt / 2.2);
              const x = -200 + i * 40 + t * V, y = ALT - dive * dive * tt * 90 + (type === 'carrier-strike' ? -ALT + 40 : 0), z = -300 - i * 50 - tt * 20 * dive;
              return { x, y, z, dx: V, dy: -dive * 150, dz: -20 * dive, bank: dive * 0.3 };
            },
          });
        }
      }
      const F = W3.flights(world, flights);
      trails(world, F, { per: 30, len: night ? 3 : 8, size: 2.5, grow: 1.2 });
      // flak
      if (type !== 'airlift') W3.flak(world, { count: night ? 50 : 60, box: { x0: -200, x1: 1400, y0: ALT - 300, y1: ALT + 250, z0: -1500, z1: -380 } });
      // paratroopers: canopies drifting down
      if (type === 'paratroopers') {
        const cm = new T.MeshStandardMaterial({ color: night ? '#8a8a80' : '#d8d4c4', roughness: 1, side: T.DoubleSide });
        const cg = new T.SphereGeometry(4, 12, 6, 0, TAU, 0, Math.PI / 2);
        const chutes = [];
        for (let i = 0; i < 40; i++) {
          const m = new T.Mesh(cg, cm);
          world.scene.add(m);
          chutes.push({ m, x: -200 + R0() * 500, z: -150 - R0() * 400, t0: R0() * 6, y0: ALT - 40 });
        }
        world.on((t) => {
          for (const c of chutes) {
            const age = t - c.t0;
            c.m.visible = age > 0;
            c.m.position.set(c.x + t * V * 0.9 - age * 50, c.y0 - Math.max(0, age) * 5.5, c.z);
            c.m.rotation.z = Math.sin(t + c.x) * 0.1;
          }
        });
      }
      // camera flies with the formation
      const camOff = type === 'dogfight' ? [-60, ALT + 30, -40] : type === 'dive-bombing' || type === 'kamikaze' ? [-320, ALT + 160, -60] : type === 'night-raid' ? [-200, ALT + 40, 20] : [-150, ALT + 14, -10];
      world.camFn = (t, c) => {
        const fl = world.flashAt(t);
        c.position.set(camOff[0] + t * V + Math.sin(t * 0.8) * 2, camOff[1] + Math.sin(t * 1.1) * 1.5 + (W3.hash(Math.floor(t * 24)) - 0.5) * fl * 0.4, camOff[2]);
        const look = type === 'night-raid' ? [180 + t * V, ALT - 900, -1100] : type === 'dive-bombing' || type === 'kamikaze' ? [60 + t * V, ALT - 500, -400] : [60 + t * V, ALT - 25, -260];
        c.lookAt(look[0], look[1], look[2]);
        c.rotateZ(Math.sin(t * 0.4) * 0.03);
      };
      if (type === 'dive-bombing' || type === 'kamikaze' || type === 'carrier-strike') {
        // ships below as targets
        const fleet = W3.fleet(world, [{ type: 'carrier', x: 300, z: -700, heading: 0.3, speed: 8 }, { type: 'cruiser', x: -100, z: -900, heading: 0.3, speed: 8 }, { type: 'destroyer', x: 700, z: -500, heading: 0.3, speed: 8 }]);
        W3.wakes(world, fleet);
        const booms = [];
        for (let i = 0; i < 5; i++) booms.push({ t: 2.5 + i * 1.1, x: 300 + (R0() - 0.5) * 200 + (2.5 + i * 1.1) * 8, y: 12, z: -700 + (R0() - 0.5) * 60, size: 20 });
        W3.explosions(world, booms, { power: 40 });
        W3.splashes(world, booms.map((b) => ({ t: b.t + 0.1, x: b.x + 30, z: b.z + 20, size: 10 })));
      }
      return world;
    };
    let world = null;
    return {
      minDur: 7,
      grade: { sat: night ? 0.55 : 0.6, contrast: 1.14, bloom: night ? 1.0 : 0.7, thresh: 0.52, htint: [0.012, 0.006, -0.006], stint: [0, 0.008, 0.02], ink: 0.12, exposure: 1.02 },
      cam: () => ({}),
      post: (t) => ({ flash: world ? Math.min(0.2, world.flashAt(t) * 0.2) : 0 }),
      draw: (S, t, info) => {
        world = W3.cached(key, build);
        world.dur = info && info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
      },
    };
  }
  K.air = function (scene, film) {
    return use3D() ? air3d(scene, film) : flat(scene, film);
  };
  NF.KITS3D.air = air3d;
})();

/* ------------------------------------------------------------------ city (3D) */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const flat = K.__flatCity || K.city;
  K.__flatCity = flat;
  const use3D = () => W3.available() && !NF.force2D;
  const TAU = Math.PI * 2;

  // building material with procedural windows (lit by fires inside, or dark glass)
  function facadeMat(T, o) {
    const m = new T.MeshStandardMaterial({ color: o.color || '#2a2826', roughness: 0.95, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uLit = { value: o.lit || 0 };
      sh.uniforms.uWin = { value: new T.Color(o.win || '#ff8a3c') };
      sh.uniforms.uTime = { value: 0 };
      m.userData.sh = sh;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vec4 wpp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wpp = instanceMatrix * wpp;
          #endif
          vWp = (modelMatrix * wpp).xyz;
          vec3 nn = objectNormal;
          #ifdef USE_INSTANCING
            nn = mat3(instanceMatrix) * nn;
          #endif
          vWn = normalize(mat3(modelMatrix) * nn);`
        );
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform float uLit; uniform vec3 uWin; uniform float uTime;\nfloat hh(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            float vert = 1.0 - abs(vWn.y);
            vec2 f = abs(vWn.x) > abs(vWn.z) ? vec2(vWp.z, vWp.y) : vec2(vWp.x, vWp.y);
            vec2 cell = floor(f / vec2(3.4, 3.3));
            vec2 fr = fract(f / vec2(3.4, 3.3));
            float win = step(0.3, fr.x) * step(fr.x, 0.72) * step(0.28, fr.y) * step(fr.y, 0.82) * step(1.2, vWp.y) * vert;
            float r = hh(vec3(cell, floor(vWp.x * 0.01) + floor(vWp.z * 0.013)));
            float lit = step(1.0 - uLit, r);
            float fl = 0.7 + 0.3 * sin(uTime * (6.0 + r * 8.0) + r * 40.0);
            diffuseColor.rgb *= mix(1.0, 0.35, win);
            totalEmissiveRadiance += uWin * win * lit * fl * 1.1;
          }`
        );
    };
    return m;
  }
  const CITYDEF = {
    london: { lm: ['stpauls', 'bigben'], roof: 'pitch', col: '#34302c' },
    coventry: { lm: ['spire'], roof: 'pitch', col: '#3a302a' },
    stalingrad: { lm: ['elevator', 'chimneys'], roof: 'flat', col: '#3a3632' },
    leningrad: { lm: ['admiralty', 'dome'], roof: 'flat', col: '#3a3834', river: true },
    moscow: { lm: ['onion', 'spire'], roof: 'flat', col: '#3a3632' },
    berlin: { lm: ['reichstag', 'brokentower'], roof: 'flat', col: '#34322e' },
    hamburg: { lm: ['spire', 'spire2'], roof: 'pitch', col: '#3a2e28' },
    dresden: { lm: ['dome'], roof: 'pitch', col: '#3a342e' },
    rotterdam: { lm: ['tower'], roof: 'pitch', col: '#3a2e2a' },
    warsaw: { lm: ['tower', 'dome'], roof: 'pitch', col: '#3a342e' },
    belgrade: { lm: ['dome'], roof: 'pitch', col: '#3a342e' },
    budapest: { lm: ['parliament'], roof: 'pitch', col: '#3a342e', river: true },
    paris: { lm: ['eiffel'], roof: 'mansard', col: '#3a3834' },
    tokyo: { lm: ['pagoda'], roof: 'low', col: '#2a2420' },
    ankara: { lm: ['citadel'], roof: 'low', col: '#4a4034' },
    istanbul: { lm: ['hagia', 'minarets'], roof: 'low', col: '#4a4036', river: true },
    manila: { lm: ['dome'], roof: 'flat', col: '#3a3632' },
    generic: { lm: ['spire', 'chimneys'], roof: 'pitch', col: '#34302c' },
  };
  function landmark(T, name, mat, gold) {
    const g = new T.Group();
    const add = (geo, x, y, z, m) => {
      const me = new T.Mesh(geo, m || mat);
      me.position.set(x, y, z);
      me.castShadow = me.receiveShadow = true;
      g.add(me);
      return me;
    };
    if (name === 'stpauls') {
      add(new T.BoxGeometry(70, 26, 40), 0, 13, 0);
      add(new T.CylinderGeometry(15, 16, 16, 32), 0, 34, 0);
      for (let i = 0; i < 16; i++) add(new T.CylinderGeometry(0.8, 0.8, 12, 6), Math.cos((i / 16) * TAU) * 17, 34, Math.sin((i / 16) * TAU) * 17);
      add(new T.CylinderGeometry(13, 14, 6, 32), 0, 45, 0);
      const d = add(new T.SphereGeometry(13, 32, 16, 0, TAU, 0, Math.PI / 2), 0, 48, 0);
      d.scale.y = 1.25;
      add(new T.CylinderGeometry(2, 2.6, 8, 12), 0, 68, 0);
      add(new T.ConeGeometry(2.2, 5, 12), 0, 74, 0, gold);
      add(new T.SphereGeometry(1.1, 10, 8), 0, 77.5, 0, gold);
      for (const s of [-1, 1]) {
        add(new T.BoxGeometry(9, 30, 9), 28, 15, s * 16);
        add(new T.CylinderGeometry(3.5, 4.2, 12, 12), 28, 36, s * 16);
        add(new T.ConeGeometry(3.4, 8, 12), 28, 46, s * 16);
      }
    } else if (name === 'bigben') {
      add(new T.BoxGeometry(12, 70, 12), 0, 35, 0);
      add(new T.BoxGeometry(14, 14, 14), 0, 76, 0);
      const cf = new T.MeshStandardMaterial({ color: '#2a2622', emissive: '#ffd89a', emissiveIntensity: 0.25 });
      for (const [x, z, ry] of [[0, 7.1, 0], [7.1, 0, Math.PI / 2]]) {
        const c = add(new T.CircleGeometry(4.8, 24), x, 76, z, cf);
        c.rotation.y = ry;
      }
      add(new T.ConeGeometry(9.5, 26, 4), 0, 96, 0).rotation.y = Math.PI / 4;
      add(new T.BoxGeometry(140, 22, 20), -80, 11, -10);
    } else if (name === 'spire' || name === 'spire2' || name === 'tower' || name === 'brokentower') {
      const h = name === 'tower' ? 55 : 45;
      add(new T.BoxGeometry(12, h, 12), 0, h / 2, 0);
      if (name === 'brokentower') {
        add(new T.BoxGeometry(9, 14, 9), 1, h + 6, 0).rotation.z = 0.1;
      } else if (name === 'tower') add(new T.BoxGeometry(14, 6, 14), 0, h + 3, 0);
      else add(new T.ConeGeometry(7, 55, 8), 0, h + 27, 0);
      add(new T.BoxGeometry(22, 26, 50), 0, 13, 30);
      add(new T.ConeGeometry(16, 12, 4), 0, 32, 30).rotation.y = Math.PI / 4;
    } else if (name === 'dome') {
      add(new T.BoxGeometry(40, 24, 40), 0, 12, 0);
      add(new T.CylinderGeometry(12, 13, 12, 24), 0, 30, 0);
      const d = add(new T.SphereGeometry(11, 24, 12, 0, TAU, 0, Math.PI / 2), 0, 36, 0);
      d.scale.y = 1.3;
      add(new T.CylinderGeometry(1.6, 2, 7, 10), 0, 53, 0);
    } else if (name === 'admiralty') {
      add(new T.BoxGeometry(160, 20, 24), 0, 10, 0);
      add(new T.BoxGeometry(22, 30, 22), 0, 15, 0);
      add(new T.CylinderGeometry(6, 7, 14, 16), 0, 37, 0);
      add(new T.ConeGeometry(4.5, 60, 12), 0, 74, 0, gold);
    } else if (name === 'onion') {
      add(new T.BoxGeometry(24, 30, 24), 0, 15, 0);
      const d = add(new T.SphereGeometry(9, 20, 12), 0, 38, 0);
      d.scale.y = 1.3;
      add(new T.ConeGeometry(3, 12, 12), 0, 54, 0);
    } else if (name === 'elevator') {
      for (let i = 0; i < 8; i++) add(new T.CylinderGeometry(5, 5, 50, 16), -28 + i * 8, 25, 0);
      add(new T.BoxGeometry(18, 70, 14), 36, 35, 0);
      add(new T.BoxGeometry(72, 6, 12), 0, 52, 0);
    } else if (name === 'chimneys') {
      for (let i = 0; i < 4; i++) add(new T.CylinderGeometry(2.2, 3.4, 60 + i * 8, 12), -40 + i * 26, 30 + i * 4, 0);
      add(new T.BoxGeometry(110, 22, 40), -2, 11, 20);
    } else if (name === 'reichstag') {
      add(new T.BoxGeometry(130, 30, 90), 0, 15, 0);
      for (const x of [-60, 60]) for (const z of [-40, 40]) add(new T.BoxGeometry(16, 40, 16), x, 20, z);
      const d = add(new T.SphereGeometry(18, 12, 6, 0, TAU, 0, Math.PI / 2), 0, 30, 0, new T.MeshStandardMaterial({ color: '#1a1a1a', wireframe: true }));
      d.scale.y = 1.2;
    } else if (name === 'parliament') {
      add(new T.BoxGeometry(220, 26, 40), 0, 13, 0);
      const d = add(new T.SphereGeometry(16, 24, 12, 0, TAU, 0, Math.PI / 2), 0, 30, 0);
      d.scale.y = 1.6;
      add(new T.ConeGeometry(3, 26, 8), 0, 67, 0);
      for (let i = -5; i <= 5; i++) if (i) add(new T.ConeGeometry(1.8, 14, 6), i * 18, 33, 18);
    } else if (name === 'eiffel') {
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const leg = add(new T.CylinderGeometry(1.5, 4, 120, 4), a * 22, 55, b * 22);
        leg.rotation.z = -a * 0.18;
        leg.rotation.x = b * 0.18;
      }
      add(new T.CylinderGeometry(1, 5, 180, 4), 0, 150, 0);
      add(new T.BoxGeometry(50, 3, 50), 0, 58, 0);
    } else if (name === 'pagoda') {
      for (let i = 0; i < 5; i++) {
        add(new T.BoxGeometry(14 - i * 2, 7, 14 - i * 2), 0, 3.5 + i * 9, 0);
        add(new T.ConeGeometry(14 - i * 1.6, 4, 4), 0, 8.5 + i * 9, 0).rotation.y = Math.PI / 4;
      }
      add(new T.CylinderGeometry(0.4, 0.4, 14, 6), 0, 52, 0);
    } else if (name === 'citadel') {
      const hill = add(new T.ConeGeometry(160, 60, 24), 0, 30, 0, new T.MeshStandardMaterial({ color: '#2a2620', roughness: 1 }));
      hill.scale.y = 1;
      for (let i = 0; i < 9; i++) add(new T.BoxGeometry(8, 18, 8), Math.cos((i / 9) * TAU) * 34, 66, Math.sin((i / 9) * TAU) * 34);
      add(new T.BoxGeometry(70, 10, 6), 0, 62, 34);
    } else if (name === 'hagia' || name === 'minarets') {
      if (name === 'hagia') {
        add(new T.BoxGeometry(80, 30, 70), 0, 15, 0);
        const d = add(new T.SphereGeometry(20, 28, 14, 0, TAU, 0, Math.PI / 2), 0, 30, 0);
        d.scale.y = 0.8;
        for (const s of [-1, 1]) add(new T.SphereGeometry(11, 16, 8, 0, TAU, 0, Math.PI / 2), s * 26, 28, 0);
      }
      for (const [x, z] of [[-48, -40], [48, -40], [-48, 40], [48, 40]]) {
        add(new T.CylinderGeometry(1.6, 2.2, 70, 10), x, 35, z);
        add(new T.ConeGeometry(2.1, 12, 10), x, 76, z);
        add(new T.CylinderGeometry(3, 3, 1.2, 10), x, 55, z);
      }
    }
    return g;
  }

  function city3d(scene, film) {
    const p = scene.params || {};
    const cityK = CITYDEF[p.city] ? p.city : 'generic';
    const C = CITYDEF[cityK];
    const state = p.state || 'night-calm';
    const time = p.time || (state === 'dawn' || state === 'liberated' ? 'dawn' : 'night');
    const burning = state === 'burning' || state === 'bombing';
    const ruins = state === 'ruins' || state === 'siege' || state === 'bombing';
    const snow = state === 'siege' || p.weather === 'snow' || (cityK === 'leningrad' && state !== 'liberated');
    const night = time === 'night';
    const day = time === 'day';
    const seed = NF.seedOf(film.id + cityK + state + time + (scene.caption ? scene.caption.en : ''));
    const key = 'city|' + film.id + '|' + seed;
    const build = () => {
      const T = W3.T();
      const R0 = W3.rng(seed);
      const skyName = burning && !day ? 'fire' : night ? 'night' : time === 'dawn' ? 'dawn' : time === 'dusk' ? 'dusk' : snow ? 'snow' : 'overcast';
      const S = W3.SKY[skyName];
      const fogCol = burning && !day ? '#2a120a' : night ? '#0c1018' : snow ? '#8c949e' : time === 'dawn' ? '#5a4448' : '#5a6068';
      const world = new W3.World({ fov: 36, fog: fogCol, fogDensity: burning ? 0.0026 : snow ? 0.003 : 0.0018, skyLight: night && !burning ? '#4a5a78' : S.mid, groundLight: '#141210', hemi: night ? (burning ? 0.4 : 0.55) : 0.8 });
      const sunDir = night ? [-0.3, 0.3, -1] : state === 'liberated' ? [0.08, 0.1, -1] : time === 'dawn' ? [0.4, 0.08, -1] : time === 'dusk' ? [-0.5, 0.08, -1] : [0.5, 0.6, -0.6];
      W3.skyDome(world, skyName, { sunDir, moonDir: [0.35, 0.3, -1], glowDir: [0.1, 0, -1], seed: seed % 97 });
      world.sun(sunDir, night ? '#8aa0c8' : time === 'dawn' ? '#ffb070' : '#e0e4ea', night ? (burning ? 0.3 : 0.7) : day ? 1.6 : 1.8, { shadows: true, extent: 260, tz: -200 });
      W3.terrain(world, { size: 2400, seg: 120, amp: cityK === 'ankara' ? 8 : 0.6, color: snow ? '#aab2ba' : '#1c1a18', color2: snow ? '#8a929c' : '#141210', bump: 0.6 });
      const neutral = cityK === 'istanbul' || cityK === 'ankara';
      const facade = facadeMat(T, { color: C.col, lit: burning ? 0.1 : neutral ? 0.3 : state === 'night-calm' ? 0.06 : state === 'liberated' ? 0.05 : 0.02, win: burning ? '#ff4a14' : neutral ? '#ffb45a' : '#e8903a' });
      world.on((t) => {
        if (facade.userData.sh) facade.userData.sh.uniforms.uTime.value = t;
      });
      const roofM = new T.MeshStandardMaterial({ color: snow ? '#b8c0c8' : '#1c1a1a', roughness: 0.9 });
      // blocks of buildings along streets receding from the camera
      const n = 520;
      const box = new T.BoxGeometry(1, 1, 1);
      box.translate(0, 0.5, 0);
      const inst = new T.InstancedMesh(box, facade, n);
      const roofGeo = new T.CylinderGeometry(0.5, 0.5, 1, 3, 1);
      roofGeo.rotateZ(Math.PI / 2);
      roofGeo.translate(0, 0.25, 0);
      const roofs = new T.InstancedMesh(roofGeo, roofM, n);
      const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3();
      let k = 0;
      const fires = [], smokes = [];
      const avenue = (x) => Math.abs(x) < 16;
      for (let i = 0; i < n * 3 && k < n; i++) {
        const x = -420 + R0() * 840, z = -30 - R0() * 900;
        if (avenue(x) || (C.river && z < -300 && z > -380)) continue;
        if (Math.abs(x) < 110 && z < -330 && z > -520) continue; // square for the landmark
        const w = 14 + R0() * 18, d = 12 + R0() * 16;
        let h = (C.roof === 'low' ? 6 : 12) + R0() * (C.roof === 'low' ? 8 : 20);
        const ruined = ruins && state !== 'siege' && R0() < 0.55;
        if (ruined) {
          h *= 0.3 + R0() * 0.3;
          if (R0() < 0.5 && z > -600) {
            const rw = W3.ruinWall(w, h * 2.6, seed + i, facade);
            rw.position.set(x, 0, z + d / 2);
            world.scene.add(rw);
            const rw2 = W3.ruinWall(d, h * 2.2, seed + i * 3, facade);
            rw2.position.set(x - w / 2, 0, z);
            rw2.rotation.y = Math.PI / 2;
            world.scene.add(rw2);
            continue;
          }
        }
        q.setFromAxisAngle(new T.Vector3(0, 1, 0), R0() < 0.85 ? 0 : (R0() - 0.5) * 0.3);
        v.set(x, 0, z);
        sc.set(w, h, d);
        m4.compose(v, q, sc);
        inst.setMatrixAt(k, m4);
        if (!ruined && (C.roof === 'pitch' || C.roof === 'low')) {
          v.set(x, h, z);
          sc.set(w, (C.roof === 'low' ? 5 : 8) * (0.7 + R0() * 0.6), d * 1.15);
          m4.compose(v, q, sc);
          roofs.setMatrixAt(k, m4);
        } else {
          sc.set(0, 0, 0);
          m4.compose(v, q, sc);
          roofs.setMatrixAt(k, m4);
        }
        if (burning && R0() < 0.13 && z > -700) {
          fires.push({ x: x + (R0() - 0.5) * w * 0.6, y: h + 1, z: z + (R0() - 0.5) * d * 0.5, size: 4 + R0() * 7, inten: 1.2 });
          if (R0() < 0.5) smokes.push({ x, y: h + 4, z, size: 18 + R0() * 16, rise: 220 + R0() * 140, lit: 1, dark: 0.025, alpha: 0.9, life: 18 });
        }
        k++;
      }
      inst.count = k;
      roofs.count = k;
      inst.castShadow = inst.receiveShadow = true;
      roofs.castShadow = roofs.receiveShadow = true;
      world.scene.add(inst);
      world.scene.add(roofs);
      // landmark(s) at the end of the avenue
      const lmMat = new T.MeshStandardMaterial({ color: snow ? '#5a5e62' : '#2e2c2a', roughness: 0.85 });
      const gold = new T.MeshStandardMaterial({ color: '#b08a3a', roughness: 0.35, metalness: 0.9 });
      C.lm.forEach((name, i) => {
        const L = landmark(T, name, lmMat, gold);
        const lx = i === 0 ? 0 : 150 * (i % 2 ? 1 : -1);
        L.position.set(lx, 0, -420 - i * 90);
        if (name === 'citadel') L.position.set(0, -10, -520);
        world.scene.add(L);
      });
      if (C.river) {
        const water = new T.Mesh(new T.PlaneGeometry(3000, 80), new T.MeshStandardMaterial({ color: night ? '#05080c' : '#1a2228', roughness: 0.1, metalness: 0.6 }));
        water.rotation.x = -Math.PI / 2;
        water.position.set(0, 0.2, -340);
        world.scene.add(water);
      }
      // rubble along the street for ruins
      if (ruins && state !== 'siege') {
        const rg = new T.DodecahedronGeometry(0.6, 0);
        const rm = new T.InstancedMesh(rg, new T.MeshStandardMaterial({ color: snow ? '#8a9098' : '#2a2724', roughness: 1 }), 500);
        for (let i = 0; i < 500; i++) {
          const s2 = 0.3 + R0() * 1.2;
          m4.compose(new T.Vector3((R0() - 0.5) * 30 + (R0() < 0.5 ? -1 : 1) * 12, s2 * 0.2, -10 - R0() * 380), new T.Quaternion().setFromEuler(new T.Euler(R0() * 3, R0() * 3, R0() * 3)), new T.Vector3(s2, s2 * 0.6, s2));
          rm.setMatrixAt(i, m4);
        }
        rm.receiveShadow = rm.castShadow = true;
        world.scene.add(rm);
        const wm = new T.MeshStandardMaterial({ color: C.col, roughness: 1 });
        for (let i = 0; i < (state === 'siege' ? 0 : 16); i++) {
          const wall = W3.ruinWall(8 + R0() * 12, 12 + R0() * 16, seed + i, wm);
          wall.position.set((i % 2 ? 1 : -1) * (17 + R0() * 5), 0, -20 - i * 22);
          wall.rotation.y = Math.PI / 2 + (R0() - 0.5) * 0.3;
          world.scene.add(wall);
        }
      }
      if (burning) {
        // the landmark is framed by fire behind it
        fires.push({ x: -60, y: 2, z: -560, size: 22, inten: 1.2 }, { x: 80, y: 2, z: -600, size: 26, inten: 1.2 }, { x: 10, y: 2, z: -700, size: 30, inten: 1.2 });
        smokes.push({ x: -60, y: 20, z: -560, size: 60, rise: 500, lit: 1, dark: 0.02, alpha: 0.9, life: 24 }, { x: 90, y: 20, z: -620, size: 70, rise: 520, lit: 1, dark: 0.02, alpha: 0.9, life: 26 });
        W3.fires(world, fires, { per: 14, power: 60, lights: 5 });
        W3.smoke(world, smokes, { per: 16, wind: [6, 0, -2] });
        W3.searchlights(world, [-260, -90, 120, 300].map((x, i) => ({ x, y: 2, z: -300 - i * 60, az: (i - 1.5) * 0.18, el: 1.05, sweep: 0.3 })), { len: 1600, amt: 0.14 });
        // embers drifting up
        W3.particles(world, {
          count: 260,
          tex: 'spark',
          additive: true,
          order: 15,
          fn: (i, t, out) => {
            const life = 6 + W3.hash(i) * 6;
            const ph = ((t + W3.hash(i * 3) * life) % life) / life;
            out.x = (W3.hash(i * 5) - 0.5) * 300 + Math.sin(t + i) * 4;
            out.y = 2 + ph * 120;
            out.z = -60 - W3.hash(i * 7) * 400;
            out.w = out.h = 0.5 + W3.hash(i * 9) * 0.6;
            out.r = 3;
            out.g = 1.2;
            out.b = 0.3;
            out.a = (1 - ph) * 0.9;
          },
        });
      }
      if (state === 'bombing') {
        const booms = [];
        for (let i = 0; i < 7; i++) booms.push({ t: 0.6 + i * 1.1 + R0() * 0.5, x: (R0() - 0.5) * 500, y: 4, z: -200 - R0() * 500, size: 14 + R0() * 10 });
        W3.explosions(world, booms, { power: 60 });
        W3.flak(world, { count: 50, box: { x0: -600, x1: 600, y0: 250, y1: 700, z0: -1200, z1: -300 } });
      }
      if (snow) W3.precip(world, { kind: 'snow', count: 2600, box: 70, wind: 1 });
      if (p.weather === 'rain' || state === 'occupied') W3.precip(world, { kind: 'rain', count: 2400, box: 60 });
      // people in the streets
      if (W3.peopleReady()) {
        if (state === 'siege') W3.people(world, 'civ', 'carry', Array.from({ length: 10 }, (_, i) => ({ x: -10 + (i % 5) * 4 + W3.hash(i) * 2, z: -18 - Math.floor(i / 5) * 12 - W3.hash(i * 3) * 6, heading: Math.PI + (W3.hash(i * 5) - 0.5) * 0.3, speed: 0.55, phase: W3.hash(i * 7) })), { rifle: false, pack: false });
        else if (state === 'liberated') {
          W3.people(world, 'civ', 'cheer', Array.from({ length: 26 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (6 + W3.hash(i) * 6), z: -8 - i * 1.6, heading: i % 2 ? -Math.PI / 2 + 0.4 : Math.PI / 2 - 0.4, phase: W3.hash(i * 3) })), { rifle: false, pack: false });
          W3.people(world, 'civw', 'wave', Array.from({ length: 10 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (8 + W3.hash(i * 5) * 4), z: -12 - i * 3, heading: i % 2 ? -Math.PI / 2 + 0.3 : Math.PI / 2 - 0.3, phase: W3.hash(i * 9) })), { rifle: false, pack: false });
          const fm = [new T.MeshStandardMaterial({ color: '#8a1c1c', roughness: 0.9, side: T.DoubleSide }), new T.MeshStandardMaterial({ color: '#d8d4c8', roughness: 0.9, side: T.DoubleSide }), new T.MeshStandardMaterial({ color: '#1c2a5a', roughness: 0.9, side: T.DoubleSide })];
          for (let i = 0; i < 10; i++) {
            const f = new T.Mesh(new T.PlaneGeometry(2.4, 5, 4, 8), fm[i % 3]);
            f.position.set((i % 2 ? 1 : -1) * 16.5, 9 + (i % 3) * 3, -20 - i * 12);
            f.rotation.y = Math.PI / 2;
            world.scene.add(f);
          }
        }
        else if (state === 'occupied') W3.people(world, 'de', 'march', Array.from({ length: 8 }, (_, i) => ({ x: -3 + (i % 2) * 2.4, z: -24 - Math.floor(i / 2) * 2.6, heading: Math.PI, speed: 1.3, phase: 0 })));
        else if (burning) W3.people(world, 'worker', 'run', Array.from({ length: 5 }, (_, i) => ({ x: -8 + i * 3.5, z: -30 - W3.hash(i) * 10, heading: Math.PI + 0.2, speed: 2.6, phase: W3.hash(i * 7) })), { rifle: false, pack: false });
      }
      const high = !(state === 'siege' || state === 'occupied' || state === 'liberated' || state === 'ruins');
      world.camFn = (t, c) => {
        const kk = world.dur ? Math.min(1, t / world.dur) : t / 8;
        const e = kk * kk * (3 - 2 * kk);
        const fl = world.flashAt(t);
        if (high) {
          c.position.set(-40 + e * 30, 46 - e * 6 + (W3.hash(Math.floor(t * 24)) - 0.5) * fl * 0.6, 60 - e * 30);
          c.lookAt(0 + e * 8, 34, -470);
        } else {
          const up = state === 'liberated' ? 3.4 : state === 'ruins' ? 2.6 : 2.2;
          c.position.set(-4 + e * 3, up, 6 - e * 10);
          c.lookAt(0, state === 'ruins' ? 14 : 9, -420);
        }
      };
      return world;
    };
    let world = null;
    return {
      minDur: 7,
      grade: { sat: snow ? 0.42 : 0.66, contrast: 1.16, bloom: burning ? 1.05 : 0.8, thresh: 0.48, htint: burning ? [0.05, 0.015, -0.02] : [0.015, 0.008, -0.008], stint: [0, 0.006, 0.02], ink: 0.15, exposure: 1.04 },
      cam: () => ({}),
      post: (t) => ({ flash: world ? Math.min(0.18, world.flashAt(t) * 0.18) : 0 }),
      draw: (S, t, info) => {
        world = W3.cached(key, build);
        world.dur = info && info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
      },
    };
  }
  K.city = function (scene, film) {
    return use3D() ? city3d(scene, film) : flat(scene, film);
  };
  NF.KITS3D.city = city3d;
})();

/* ------------------------------------------------------------------ landing (3D) */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const flat = K.__flatLanding || K.landing;
  K.__flatLanding = flat;
  const use3D = () => W3.available() && !NF.force2D && W3.ocean;
  const BEACH = {
    normandy: { sand: ['#6e6658', '#4e483e'], bluff: 22, army: 'us', obstacles: 'hedgehog', palms: 0, sky: 'overcast' },
    dieppe: { sand: ['#5a5650', '#3e3a36'], bluff: 30, army: 'uk', obstacles: 'wire', palms: 0, sky: 'dawn', cliffs: true },
    sicily: { sand: ['#8a7658', '#6a5a44'], bluff: 14, army: 'us', obstacles: 'none', palms: 0, sky: 'dawn', houses: true },
    salerno: { sand: ['#7e6c54', '#5e5040'], bluff: 16, army: 'us', obstacles: 'wire', palms: 0, sky: 'dawn', houses: true, hills: true },
    anzio: { sand: ['#7a6a54', '#5a4e40'], bluff: 8, army: 'uk', obstacles: 'none', palms: 0, sky: 'overcast', hills: true },
    'north-africa': { sand: ['#9a8462', '#7a6a4e'], bluff: 6, army: 'us', obstacles: 'none', palms: 0.2, sky: 'dawn', houses: true },
    atoll: { sand: ['#b8ae98', '#9a9080'], bluff: 2, army: 'us', obstacles: 'logs', palms: 1, sky: 'tropic' },
    volcanic: { sand: ['#24221f', '#161412'], bluff: 6, army: 'us', obstacles: 'none', palms: 0, sky: 'overcast', volcano: true },
    'jungle-coast': { sand: ['#6a6048', '#4a4436'], bluff: 4, army: 'us', obstacles: 'none', palms: 1, sky: 'tropic', jungle: true },
  };
  function landing3d(scene, film) {
    const p = scene.params || {};
    const beachK = BEACH[p.beach] ? p.beach : 'normandy';
    const B = BEACH[beachK];
    const time = p.time || 'dawn';
    const txt = JSON.stringify(scene.caption || '').toLowerCase();
    const army = /british|canad|commonwealth|gold|juno|sword|dieppe/.test(txt) ? 'uk' : /japan/.test(txt) ? 'jp' : /soviet|red army/.test(txt) ? 'su' : B.army;
    const seed = NF.seedOf(film.id + beachK + time + txt);
    const key = 'landing|' + film.id + '|' + seed;
    const build = () => {
      const T = W3.T();
      const R0 = W3.rng(seed);
      const skyName = time === 'dawn' ? (B.sky === 'tropic' ? 'dawn' : 'dawn') : B.sky === 'tropic' ? 'tropic' : 'overcast';
      const S = W3.SKY[skyName];
      const fogCol = time === 'dawn' ? '#5a4a4a' : B.sky === 'tropic' ? '#6a7470' : '#5a6068';
      const world = new W3.World({ fov: 38, fog: fogCol, fogDensity: 0.0035, skyLight: S.mid, groundLight: '#1a1612', hemi: 0.7 });
      const sunDir = time === 'dawn' ? [-0.4, 0.1, -1] : [0.4, 0.55, -0.7];
      W3.skyDome(world, skyName, { sunDir, seed: seed % 97 });
      world.sun(sunDir, time === 'dawn' ? '#ffb27a' : '#f0f0ea', time === 'dawn' ? 1.8 : 2.2, { shadows: true, extent: 140, tz: -140 });
      W3.ocean(world, { amp: 0.45, size: 1400, seg: 380, lightDir: sunDir, lightCol: time === 'dawn' ? '#ffb070' : '#ffffff', deep: '#0c1a1c', hor: fogCol, top: S.mid, foam: 0.6 });
      // beach rises from the waterline at z = -150
      const shore = -150;
      const hgt = (x, z) => {
        const d = shore - z; // metres inland
        if (d < 0) return -3 + d * 0.02;
        let h = d * 0.04 + W3.fbm(x * 0.02, z * 0.02, 4) * 0.8 - 0.3;
        if (d > 70) h += Math.min(B.bluff, (d - 70) * (B.cliffs ? 0.9 : 0.35)) * (0.8 + 0.4 * W3.fbm(x * 0.01 + 7, z * 0.01, 3));
        if (B.hills && d > 150) h += (d - 150) * 0.25 * W3.fbm(x * 0.004, 3, 4);
        if (B.volcano) {
          const r = Math.hypot(x + 240, z + 520);
          h += 150 * Math.exp(-Math.pow(r / 150, 2)) * (0.85 + 0.3 * W3.fbm(x * 0.03, z * 0.03, 3)) - (r < 30 ? (30 - r) * 0.8 : 0);
        }
        return h;
      };
      W3.terrain(world, { size: 2000, seg: 220, height: hgt, color: B.sand[0], color2: B.sand[1], bump: 0.8 });
      world.height = (x, z) => Math.max(hgt(x, z), W3.seaHeight(x, z, 0, 0.45) * 0.2 - 0.2);
      if (B.palms) W3.trees(world, { kind: 'palm', count: 260 * B.palms, seed, x0: -500, x1: 500, z0: -420, z1: -210, scale: 1.2 });
      if (B.jungle) W3.trees(world, { kind: 'broadleaf', count: 400, seed: seed + 3, x0: -600, x1: 600, z0: -600, z1: -240, scale: 1.8 });
      if (B.houses) {
        const hm = new T.MeshStandardMaterial({ color: '#8a8070', roughness: 1 });
        for (let i = 0; i < 40; i++) {
          const x = -400 + R0() * 800, z = shore - 110 - R0() * 200;
          const w = 8 + R0() * 8, hh = 6 + R0() * 8;
          const b = W3.box(w, hh, 8 + R0() * 6, hm, x, hgt(x, z) + hh / 2, z);
          world.scene.add(b);
        }
      }
      // beach obstacles
      if (B.obstacles === 'hedgehog') {
        const om = new T.MeshStandardMaterial({ color: '#2a2622', roughness: 0.7, metalness: 0.5 });
        for (let i = 0; i < 70; i++) {
          const g = new T.Group();
          for (let a = 0; a < 3; a++) {
            const bar = W3.box(2.2, 0.18, 0.18, om);
            bar.rotation.set(a === 0 ? 0 : 0.8, a * 1.05, a === 2 ? 0.8 : 0.3);
            g.add(bar);
          }
          const x = -300 + R0() * 600, z = shore + 10 - R0() * 60;
          g.position.set(x, Math.max(hgt(x, z), -0.8) + 0.7, z);
          world.scene.add(g);
        }
      } else if (B.obstacles === 'logs' || B.obstacles === 'wire') {
        const om = new T.MeshStandardMaterial({ color: '#2a2016', roughness: 1 });
        for (let i = 0; i < 40; i++) {
          const x = -300 + R0() * 600, z = shore - 20 - R0() * 40;
          const post = W3.cyl(0.15, 0.2, 2.2, om, 6);
          post.position.set(x, hgt(x, z) + 1, z);
          post.rotation.z = (R0() - 0.5) * 0.4;
          world.scene.add(post);
        }
      }
      // landing craft coming in, troops wading and advancing
      const boats = [];
      for (let i = 0; i < 9; i++) boats.push({ type: 'lcvp', x: -130 + i * 34 + R0() * 10, z: -80 - R0() * 30 - (i % 3) * 18, heading: Math.PI / 2 - 0.02 + (R0() - 0.5) * 0.1, speed: 3.2 });
      for (let i = 0; i < 4; i++) boats.push({ type: i % 2 ? 'destroyer' : 'lst', x: -400 + i * 260, z: 260 + R0() * 120, heading: 0, speed: 1 });
      // lcvp heading: towards -z (shore)
      for (const b of boats) if (b.type === 'lcvp') b.heading = Math.PI / 2;
      const F = W3.fleet(world, boats.map((b) => Object.assign({}, b, { heading: b.type === 'lcvp' ? -Math.PI / 2 + Math.PI : b.heading })));
      // simpler: rotate craft so bow points to the shore (-z): heading = PI/2 with our fleet convention (x forward)
      F.forEach(({ s }) => {
        if (s.type === 'lcvp') s.heading = Math.PI / 2;
      });
      W3.wakes(world, F);
      if (W3.peopleReady()) {
        const wading = [];
        for (let i = 0; i < 36; i++) wading.push({ x: -150 + R0() * 300, z: shore + 30 - R0() * 40, heading: Math.PI, speed: 1.6, phase: R0(), pose: R0() < 0.15 ? 'run' : 'advance' });
        W3.people(world, army, 'advance', wading);
        const cover = [];
        for (let i = 0; i < 10; i++) cover.push({ x: -120 + R0() * 240, z: shore - 20 - R0() * 30, heading: Math.PI, pose: i % 3 ? 'prone' : 'kneel', phase: R0() });
        W3.people(world, army, 'kneel', cover);
      }
      // bombardment
      const booms = [];
      for (let i = 0; i < 10; i++) {
        const x = -250 + R0() * 500, z = shore - 30 - R0() * 180;
        booms.push({ t: 0.5 + i * 0.8 + R0() * 0.5, x, y: hgt(x, z), z, size: 6 + R0() * 8 });
      }
      W3.explosions(world, booms, { power: 20 });
      const spl = [];
      for (let i = 0; i < 8; i++) spl.push({ t: 0.8 + i * 0.9, x: -200 + R0() * 400, z: -20 - R0() * 110, size: 4 + R0() * 3 });
      W3.splashes(world, spl);
      W3.smoke(world, [0, 1, 2, 3].map((i) => ({ x: -220 + i * 150, y: hgt(-220 + i * 150, shore - 120), z: shore - 120 - R0() * 60, size: 26, rise: 160, lit: 0.3, dark: 0.05, alpha: 0.8, life: 18 })), { per: 20, wind: [6, 0, 1] });
      W3.tracers(world, [
        { from: [-80, B.bluff + 4, shore - 90], dir: [0.1, -0.15, 0.98], rate: 7, color: '#ffb060', speed: 180 },
        { from: [120, B.bluff + 3, shore - 100], dir: [-0.15, -0.12, 0.98], rate: 6, color: '#ffb060', speed: 180 },
      ]);
      // camera: in the water behind a landing craft, low
      world.camFn = (t, c) => {
        const kk = world.dur ? Math.min(1, t / world.dur) : t / 8;
        const e = kk * kk * (3 - 2 * kk);
        const fl = world.flashAt(t);
        const bob = W3.seaHeight(-10, 20, t, 0.45) * 0.5;
        c.position.set(-12 + e * 6, 2.6 + bob + (W3.hash(Math.floor(t * 24)) - 0.5) * fl * 0.5, -62 - e * 18);
        c.lookAt(10, 3 + B.bluff * 0.3, shore - 70);
      };
      return world;
    };
    let world = null;
    return {
      minDur: 7,
      grade: { sat: 0.58, contrast: 1.15, bloom: 0.75, thresh: 0.52, htint: time === 'dawn' ? [0.04, 0.012, -0.02] : [0.012, 0.008, -0.006], stint: [0, 0.01, 0.024], ink: 0.14, exposure: 1.03 },
      cam: () => ({}),
      post: (t) => ({ flash: world ? Math.min(0.18, world.flashAt(t) * 0.18) : 0 }),
      draw: (S, t, info) => {
        world = W3.cached(key, build);
        world.dur = info && info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
      },
    };
  }
  K.landing = function (scene, film) {
    return use3D() ? landing3d(scene, film) : flat(scene, film);
  };
  NF.KITS3D.landing = landing3d;
})();

/* ------------------------------------------------------------------ memorial (3D, symbolic, no people) */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const flat = K.__flatMemorial || K.memorial;
  K.__flatMemorial = flat;
  const use3D = () => W3.available() && !NF.force2D;
  const TAU = Math.PI * 2;
  // engraved lines of text for the wall of names: illegible at a distance, like a memorial wall
  function namesTexture(T, seed) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const g = c.getContext('2d');
    g.fillStyle = '#6a665e';
    g.fillRect(0, 0, 1024, 1024);
    const R0 = W3.rng(seed);
    const letters = 'ABCDEFGHIJKLMNOPRSTUVWZ';
    const low = 'aeiouybcdfghklmnprstvwz';
    g.font = '600 15px "Source Serif 4", Georgia, serif';
    for (let row = 0; row < 54; row++) {
      let x = 20;
      while (x < 1000) {
        let w = letters[Math.floor(R0() * letters.length)];
        const n = 3 + Math.floor(R0() * 7);
        for (let i = 0; i < n; i++) w += low[Math.floor(R0() * low.length)];
        const tw = g.measureText(w).width;
        if (x + tw > 1004) break;
        // engraved: dark cut with a light lower edge
        g.fillStyle = 'rgba(20,18,16,0.9)';
        g.fillText(w, x, 20 + row * 18.6);
        g.fillStyle = 'rgba(200,190,170,0.18)';
        g.fillText(w, x + 0.6, 20.8 + row * 18.6);
        x += tw + 14 + R0() * 10;
      }
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  function memorial3d(scene, film) {
    const p = scene.params || {};
    const motif = p.motif || 'candles';
    const seed = NF.seedOf(film.id + motif + (scene.caption ? scene.caption.en : ''));
    const key = 'memorial|' + film.id + '|' + seed;
    const build = () => {
      const T = W3.T();
      const R0 = W3.rng(seed);
      const winter = motif === 'snowfield' || motif === 'rails' || motif === 'wire' || motif === 'gate';
      const indoor = motif === 'candles' || motif === 'names';
      const skyName = indoor ? 'night' : winter ? 'snow' : 'overcast';
      const fogCol = indoor ? '#050507' : winter ? '#7a8088' : '#2e3238';
      const world = new W3.World({ fov: indoor ? 32 : 36, fog: fogCol, fogDensity: indoor ? 0.04 : winter ? 0.012 : 0.02, skyLight: indoor ? '#101014' : '#8a929c', groundLight: '#0a0a0a', hemi: indoor ? 0.08 : 0.55 });
      if (!indoor) W3.skyDome(world, skyName, { sunDir: [0.2, 0.25, -1], seed: seed % 97 });
      else world.scene.background = new T.Color('#040405');
      world.sun([0.3, 0.5, -1], indoor ? '#8a8aa0' : '#d8dce4', indoor ? 0.05 : 0.9, { shadows: !indoor, extent: 90, tz: -60 });
      const ground = new T.MeshStandardMaterial({ color: winter ? '#b8bec6' : indoor ? '#121214' : '#2a2a2c', roughness: indoor ? 0.35 : 0.95, metalness: indoor ? 0.2 : 0 });
      const floor = new T.Mesh(new T.PlaneGeometry(2000, 2000), ground);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      world.scene.add(floor);
      world.height = () => 0;
      const stone = new T.MeshStandardMaterial({ color: '#3a3834', roughness: 0.95 });
      const iron = new T.MeshStandardMaterial({ color: '#1a1816', roughness: 0.7, metalness: 0.6 });
      let camFn = null;
      if (motif === 'candles' || motif === 'names') {
        // rows of candles on the floor (and at the foot of the wall of names)
        const n = motif === 'candles' ? 90 : 40;
        const cands = [];
        const wax = new T.MeshStandardMaterial({ color: '#d8d0c0', roughness: 0.6, emissive: '#ffb060', emissiveIntensity: 0.08 });
        const cg = new T.CylinderGeometry(0.035, 0.035, 1, 12);
        cg.translate(0, 0.5, 0);
        const inst = new T.InstancedMesh(cg, wax, n);
        const m4 = new T.Matrix4();
        for (let i = 0; i < n; i++) {
          const x = motif === 'names' ? -6 + R0() * 12 : (R0() - 0.5) * 7 + (R0() - 0.5) * 3;
          const z = motif === 'names' ? -2.3 + R0() * 0.5 : -1 - R0() * 9;
          const h = 0.08 + R0() * 0.22;
          m4.compose(new T.Vector3(x, 0, z), new T.Quaternion(), new T.Vector3(1, h, 1));
          inst.setMatrixAt(i, m4);
          cands.push({ x, y: h + 0.01, z, size: 0.035, inten: 0.8 });
        }
        world.scene.add(inst);
        // flames: small, calm
        W3.particles(world, {
          count: n * 2,
          tex: 'flame',
          additive: true,
          order: 12,
          fn: (i, t, out) => {
            const c = cands[i >> 1];
            const fl = 0.85 + 0.15 * Math.sin(t * 7 + i * 1.3) * Math.sin(t * 3.1 + i);
            out.x = c.x + Math.sin(t * 2 + i) * 0.003;
            out.y = c.y + 0.035;
            out.z = c.z;
            out.w = (i & 1 ? 0.035 : 0.06) * fl;
            out.h = out.w * 2.2;
            out.r = 3.2 * fl;
            out.g = (i & 1 ? 2.6 : 1.7) * fl;
            out.b = (i & 1 ? 1.4 : 0.5) * fl;
            out.a = i & 1 ? 1 : 0.7;
          },
        });
        W3.particles(world, {
          count: n,
          tex: 'glow',
          additive: true,
          order: 11,
          fn: (i, t, out) => {
            const c = cands[i];
            out.x = c.x;
            out.y = c.y + 0.04;
            out.z = c.z;
            out.w = out.h = 0.45;
            out.r = 1.1;
            out.g = 0.6;
            out.b = 0.25;
            out.a = 0.45 + 0.05 * Math.sin(t * 5 + i);
          },
        });
        // a few warm point lights stand in for the candle field
        for (let i = 0; i < 4; i++) {
          const L = new T.PointLight('#ffb070', 2.2, 0, 2);
          const c = cands[Math.floor((i / 4) * n)];
          L.position.set(c.x, c.y + 0.25, c.z);
          world.scene.add(L);
          world.on((t) => (L.intensity = 2.0 + 0.3 * Math.sin(t * 6 + i)));
        }
        if (motif === 'names') {
          const tex = namesTexture(T, seed);
          tex.repeat.set(4, 1.4);
          const wm = new T.MeshStandardMaterial({ color: '#8a867e', map: tex, roughness: 0.9, bumpMap: tex, bumpScale: 0.6 });
          const wall = new T.Mesh(new T.PlaneGeometry(24, 6), wm);
          wall.position.set(0, 3, -2.8);
          world.scene.add(wall);
          const rake = new T.SpotLight('#ffe0b8', 900, 40, 0.7, 0.7, 2);
          rake.position.set(-10, 4.5, -1.6);
          rake.target.position.set(3, 2, -2.8);
          world.scene.add(rake);
          world.scene.add(rake.target);
          camFn = (t, c, e) => {
            c.position.set(-2.5 + e * 3, 1.3, 3.2);
            c.lookAt(-0.5 + e * 3, 1.9, -2.8);
          };
        } else {
          camFn = (t, c, e) => {
            c.position.set(-0.6 + e * 0.8, 0.55 + e * 0.15, 1.8 - e * 0.6);
            c.lookAt(0.2, 0.15, -6);
          };
        }
      } else if (motif === 'rails' || motif === 'gate') {
        // railway track into the fog toward the gatehouse
        const sleeper = new T.BoxGeometry(2.6, 0.16, 0.26);
        const n = 220;
        const inst = new T.InstancedMesh(sleeper, new T.MeshStandardMaterial({ color: '#2a2622', roughness: 1 }), n);
        const m4 = new T.Matrix4();
        for (let i = 0; i < n; i++) {
          m4.makeTranslation((W3.hash(i) - 0.5) * 0.05, 0.08, 4 - i * 0.7);
          inst.setMatrixAt(i, m4);
        }
        inst.receiveShadow = true;
        world.scene.add(inst);
        for (const x of [-0.72, 0.72]) {
          const r = W3.box(0.08, 0.14, n * 0.7, iron, x, 0.22, 4 - (n * 0.7) / 2);
          world.scene.add(r);
        }
        // gatehouse
        const gate = new T.Group();
        const bm = new T.MeshStandardMaterial({ color: '#4a3e36', roughness: 1 });
        gate.add(W3.box(90, 7, 12, bm, 0, 3.5, 0));
        gate.add(W3.box(14, 16, 14, bm, 0, 8, 0));
        const roofG = new T.ConeGeometry(11, 6, 4);
        const roof = new T.Mesh(roofG, new T.MeshStandardMaterial({ color: '#2a2622', roughness: 1 }));
        roof.rotation.y = Math.PI / 4;
        roof.position.set(0, 19, 0);
        gate.add(roof);
        const arch = W3.box(4.2, 5.6, 14.5, new T.MeshStandardMaterial({ color: '#050505' }), 0, 2.8, 0);
        gate.add(arch);
        gate.position.set(0, 0, motif === 'gate' ? -70 : -120);
        world.scene.add(gate);
        W3.precip(world, { kind: 'snow', count: 2200, box: 40, wind: 0.6 });
        camFn = (t, c, e) => {
          c.position.set(motif === 'gate' ? 2 : 0, motif === 'gate' ? 1.7 : 0.9, 6 - e * 6);
          c.lookAt(0, motif === 'gate' ? 6 : 2.2, -120);
        };
      } else if (motif === 'wire') {
        // concrete fence posts with insulators and wire, receding along a path
        const pm = new T.MeshStandardMaterial({ color: '#8a8880', roughness: 1 });
        const posts = [];
        for (let i = 0; i < 26; i++) {
          const g = new T.Group();
          g.add(W3.box(0.22, 3.4, 0.22, pm, 0, 1.7, 0));
          const top = W3.box(0.2, 0.9, 0.2, pm, 0, 3.6, 0.3);
          top.rotation.x = 0.7;
          g.add(top);
          g.position.set(-3, 0, 2 - i * 4.2);
          world.scene.add(g);
          posts.push(g.position.clone());
          const lamp = new T.Mesh(new T.CylinderGeometry(0.18, 0.08, 0.2, 10), iron);
          lamp.position.set(-2.9, 4, 2.2 - i * 4.2);
          world.scene.add(lamp);
        }
        for (let i = 0; i < posts.length - 1; i++)
          for (let h = 0; h < 7; h++) {
            const a = posts[i].clone(), b = posts[i + 1].clone();
            a.y = b.y = 0.5 + h * 0.45;
            const len = a.distanceTo(b);
            const w = W3.cyl(0.006, 0.006, len, iron, 3);
            w.position.copy(a).add(b).multiplyScalar(0.5);
            w.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
            world.scene.add(w);
          }
        W3.precip(world, { kind: 'snow', count: 1800, box: 30, wind: 0.4 });
        camFn = (t, c, e) => {
          c.position.set(-1.2 + e * 0.6, 1.6, 4 - e * 5);
          c.lookAt(-3.2, 2, -60);
        };
      } else if (motif === 'empty-street') {
        // an empty street with abandoned luggage and open doors
        const hm = new T.MeshStandardMaterial({ color: '#3a3632', roughness: 1 });
        for (let i = 0; i < 16; i++)
          for (const s of [-1, 1]) {
            const h = 9 + W3.hash(i * 3 + s) * 7;
            world.scene.add(W3.box(9.6, h, 10, hm, s * 9, h / 2, -i * 10));
            if (W3.hash(i * 7 + s) < 0.3) {
              const door = W3.box(0.1, 2.2, 1.1, new T.MeshStandardMaterial({ color: '#0a0806', emissive: '#ffb060', emissiveIntensity: 0.12 }), s * 4.2, 1.1, -i * 10);
              world.scene.add(door);
            }
          }
        const lm = new T.MeshStandardMaterial({ color: '#2a2018', roughness: 0.8 });
        for (let i = 0; i < 22; i++) {
          const b = W3.box(0.7, 0.45, 0.25, lm, (W3.hash(i) - 0.5) * 6, 0.22, -2 - W3.hash(i * 5) * 40);
          b.rotation.y = W3.hash(i * 9) * 3;
          if (W3.hash(i * 11) < 0.3) b.rotation.z = Math.PI / 2;
          world.scene.add(b);
        }
        for (const [x, z] of [[3.6, -14], [-3.6, -38], [3.6, -62]]) {
          const lamp = new T.PointLight('#ffc27a', 120, 0, 2);
          lamp.position.set(x, 4.6, z);
          world.scene.add(lamp);
          const glow = new T.Mesh(new T.SphereGeometry(0.18, 8, 6), new T.MeshBasicMaterial({ color: '#ffd8a0' }));
          glow.position.copy(lamp.position);
          world.scene.add(glow);
        }
        world.hemi.intensity = 0.9;
        world.hemi.color.set('#6a7688');
        camFn = (t, c, e) => {
          c.position.set(0.8 - e * 0.6, 1.6, 6 - e * 6);
          c.lookAt(0, 2.4, -80);
        };
      } else {
        // snowfield with a lone tree and a line of footprints fading into the fog
        const tree = W3.mergeColor(
          (() => {
            const parts = [];
            const R1 = W3.rng(seed);
            const branch = (x, y, z, dx, dy, dz, len, r, depth) => {
              const g = new T.CylinderGeometry(r * 0.6, r, len, 5);
              g.translate(0, len / 2, 0);
              const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, dy, dz).normalize());
              g.applyQuaternion(q);
              g.translate(x, y, z);
              parts.push(g);
              if (depth <= 0) return;
              const ex = x + dx * len, ey = y + dy * len, ez = z + dz * len;
              for (let k = 0; k < 3; k++) branch(ex, ey, ez, dx + (R1() - 0.5) * 1.3, dy + 0.2, dz + (R1() - 0.5) * 1.3, len * 0.72, r * 0.62, depth - 1);
            };
            branch(0, 0, 0, 0, 1, 0, 3.2, 0.28, 4);
            return parts;
          })(),
          () => '#141210'
        );
        const tr = new T.Mesh(tree, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
        tr.position.set(6, 0, -34);
        tr.castShadow = true;
        world.scene.add(tr);
        const fp = new T.InstancedMesh(new T.CircleGeometry(0.12, 8).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#6a727c', roughness: 1 }), 80);
        const m4 = new T.Matrix4();
        for (let i = 0; i < 80; i++) {
          m4.makeTranslation((i % 2 ? 0.18 : -0.18) + Math.sin(i * 0.1) * 0.8, 0.01, 2 - i * 0.75);
          fp.setMatrixAt(i, m4);
        }
        world.scene.add(fp);
        W3.precip(world, { kind: 'snow', count: 2600, box: 36, wind: 0.8 });
        camFn = (t, c, e) => {
          c.position.set(-1 + e * 1.2, 1.5, 5 - e * 3);
          c.lookAt(3, 3, -40);
        };
      }
      world.camFn = (t, c) => {
        const kk = world.dur ? Math.min(1, t / world.dur) : t / 8;
        const e = kk * kk * (3 - 2 * kk);
        camFn(t, c, e);
      };
      return world;
    };
    let world = null;
    return {
      minDur: 8,
      grade: { sat: 0.3, contrast: 1.1, bloom: 0.85, thresh: 0.45, stint: [0, 0.006, 0.02], htint: [0.02, 0.012, 0.0], scratch: 0.35, ink: 0.1, exposure: 1.0 },
      cam: () => ({}),
      post: () => ({ flash: 0 }),
      draw: (S, t, info) => {
        world = W3.cached(key, build);
        world.dur = info && info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
      },
    };
  }
  K.memorial = function (scene, film) {
    return use3D() ? memorial3d(scene, film) : flat(scene, film);
  };
  NF.KITS3D.memorial = memorial3d;
})();

/* ------------------------------------------------------------------ conference wide shots (3D room + cast) */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const base = K.__flatConference || K.conference;
  K.__flatConference = base;
  const use3D = () => W3.available() && !NF.force2D && W3.peopleReady && W3.peopleReady();
  const TEX = {};
  function canvasTex(T, key, w, h, draw, rep) {
    if (TEX[key]) return TEX[key];
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
    TEX[key] = t;
    return t;
  }
  function panelTex(T) {
    return canvasTex(T, 'panels', 256, 256, (g, w, h) => {
      g.fillStyle = '#8a8680';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2; i++) {
        const x = 12 + i * 128;
        g.fillStyle = '#6a6660';
        g.fillRect(x, 16, 104, 224);
        g.fillStyle = '#9a968e';
        g.fillRect(x + 6, 22, 92, 212);
        g.fillStyle = '#7e7a74';
        g.fillRect(x + 10, 26, 84, 204);
      }
    }, true);
  }
  function parquetTex(T) {
    return canvasTex(T, 'parquet', 256, 256, (g, w, h) => {
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 4; x++) {
          const v = 70 + Math.floor(W3.hash(x * 7 + y * 13) * 40);
          g.fillStyle = `rgb(${v + 30},${v + 12},${v - 8})`;
          g.fillRect(x * 64 + (y % 2) * 32, y * 16, 63, 15);
        }
    }, true);
  }
  function flagTex(T, nation) {
    return canvasTex(T, 'flag-' + nation, 128, 84, (g, w, h) => {
      try {
        NF.props.flagField(g, nation, w, h);
      } catch (e) {
        g.fillStyle = '#6a1a1a';
        g.fillRect(0, 0, w, h);
      }
    });
  }
  function roomWorld(info, scene, film) {
    const T = W3.T();
    const r = info.roomKey;
    const R0 = W3.rng(info.seed);
    const big = r === 'palace' || r === 'hall' || r === 'parliament';
    const Lr = r === 'train-car' ? 18 : r === 'bunker' ? 11 : big ? 26 : 17, Wr = r === 'train-car' ? 3.2 : r === 'bunker' ? 7 : big ? 15 : 10, Hr = r === 'bunker' ? 2.9 : r === 'train-car' ? 3 : big ? 8 : 4.6;
    const world = new W3.World({ fov: 40, fog: '#050505', fogDensity: 0.01, skyLight: '#6a6a74', groundLight: '#2a2016', hemi: 0.45 });
    world.scene.background = new T.Color('#030303');
    const lightC = info.room.light || '#ffcf8a';
    const wallCol = r === 'bunker' ? '#4a4a48' : r === 'villa' ? '#8a8272' : r === 'tent' ? '#6a5a40' : r === 'kremlin' ? '#5a4e40' : '#4a3e32';
    const wallM = new T.MeshStandardMaterial({ color: wallCol, roughness: 0.85, map: r === 'bunker' || r === 'tent' || r === 'villa' ? null : panelTex(T), bumpMap: panelTex(T), bumpScale: r === 'bunker' ? 0 : 1.2 });
    if (wallM.map) {
      wallM.map = panelTex(T).clone();
      wallM.map.repeat.set(Lr / 2.2, 1);
      wallM.map.needsUpdate = true;
    }
    const floorM = new T.MeshStandardMaterial({ color: r === 'bunker' ? '#3a3a38' : '#6a4a32', roughness: 0.45, metalness: 0.05, map: r === 'bunker' || r === 'tent' ? null : parquetTex(T).clone() });
    if (floorM.map) {
      floorM.map.repeat.set(Lr / 2, Wr / 2);
      floorM.map.needsUpdate = true;
    }
    const add = (m) => (world.scene.add(m), m);
    const floor = add(new T.Mesh(new T.PlaneGeometry(Lr, Wr), floorM));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const ceil = add(new T.Mesh(new T.PlaneGeometry(Lr, Wr), new T.MeshStandardMaterial({ color: '#1a1714', roughness: 1 })));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = Hr;
    // back wall, side walls
    const back = add(new T.Mesh(new T.PlaneGeometry(Lr, Hr), wallM));
    back.position.set(0, Hr / 2, -Wr / 2);
    back.receiveShadow = true;
    for (const sgn of [-1, 1]) {
      const sw = add(new T.Mesh(new T.PlaneGeometry(Wr, Hr), wallM));
      sw.position.set((sgn * Lr) / 2, Hr / 2, 0);
      sw.rotation.y = -sgn * Math.PI / 2;
    }
    // windows on the back wall (emissive sky with mullions) + light shafts
    const nw = info.room.windows || 0;
    const night = info.night;
    const skyC = night ? '#0e1622' : r === 'villa' ? '#8a7458' : '#56687c';
    for (let i = 0; i < nw; i++) {
      const wx = nw === 1 ? Lr * 0.28 : -Lr * 0.36 + (i * Lr * 0.72) / (nw - 1);
      const ww = r === 'train-car' ? 1.0 : big ? 2.6 : 1.6, wh = r === 'train-car' ? 0.9 : big ? 5 : 2.8;
      const wy = r === 'train-car' ? 1.7 : big ? 4 : 2.4;
      const win = add(new T.Mesh(new T.PlaneGeometry(ww, wh), new T.MeshBasicMaterial({ color: skyC })));
      win.position.set(wx, wy, -Wr / 2 + 0.02);
      const mm = new T.MeshStandardMaterial({ color: '#1a1410', roughness: 0.9 });
      add(W3.box(0.08, wh, 0.06, mm, wx, wy, -Wr / 2 + 0.05));
      add(W3.box(ww, 0.08, 0.06, mm, wx, wy + wh * 0.18, -Wr / 2 + 0.05));
      if (r !== 'train-car') {
        for (const s of [-1, 1]) {
          const cur = add(W3.box(0.5, wh + 0.8, 0.14, new T.MeshStandardMaterial({ color: '#3a1614', roughness: 1 }), wx + s * (ww / 2 + 0.25), wy - 0.2, -Wr / 2 + 0.12));
          cur.castShadow = true;
        }
      }
      if (!night) {
        // light shaft
        const sh = new T.Mesh(
          new T.PlaneGeometry(ww * 1.1, 9),
          new T.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
            side: T.DoubleSide,
            uniforms: { uC: { value: new T.Color(skyC) } },
            vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
            fragmentShader: 'uniform vec3 uC; varying vec2 vU; void main(){ float a = smoothstep(0.0, 0.35, vU.x) * smoothstep(1.0, 0.65, vU.x) * vU.y * 0.07; gl_FragColor = vec4(uC * a, a); }',
          })
        );
        sh.position.set(wx, wy - 3.5, -Wr / 2 + 3.2);
        sh.rotation.x = -0.75;
        add(sh);
      }
    }
    if (nw && !night) {
      const sun = new T.DirectionalLight('#c8d4e2', 2.2);
      sun.position.set(2, 10, -20);
      sun.target.position.set(0, 0, 0);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 });
      add(sun);
      add(sun.target);
    }
    // wall map / portraits / flags
    if (info.room.map || r === 'kremlin' || r === 'bunker') {
      const mt = canvasTex(T, 'wallmap', 512, 320, (g, w, h) => {
        g.fillStyle = '#b8a888';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(60,50,40,0.6)';
        g.lineWidth = 2;
        for (let k = 0; k < 7; k++) {
          g.beginPath();
          let x = 0, y = 40 + k * 40;
          g.moveTo(x, y);
          while (x < w) {
            x += 18;
            y += (W3.hash(x + k * 99) - 0.5) * 22;
            g.lineTo(x, y);
          }
          g.stroke();
        }
        g.fillStyle = 'rgba(140,30,30,0.7)';
        for (let k = 0; k < 6; k++) g.fillRect(80 + k * 60, 120 + (k % 3) * 30, 30, 6);
      });
      const map = add(new T.Mesh(new T.PlaneGeometry(4.2, 2.6), new T.MeshStandardMaterial({ map: mt, roughness: 0.9 })));
      map.position.set(-Lr * 0.18, Hr * 0.58, -Wr / 2 + 0.03);
    }
    const flags = info.flags || [];
    flags.slice(0, 3).forEach((nat, i) => {
      const f = add(new T.Mesh(new T.PlaneGeometry(1.4, 2.2, 6, 8), new T.MeshStandardMaterial({ map: flagTex(T, nat), roughness: 0.9, side: T.DoubleSide })));
      f.position.set(Lr * 0.3 + i * 1.8, 2.4, -Wr / 2 + 0.4);
      const pole = add(W3.cyl(0.03, 0.03, 3.6, new T.MeshStandardMaterial({ color: '#b08a3a', metalness: 0.8, roughness: 0.3 }), 6));
      pole.position.set(Lr * 0.3 + i * 1.8 - 0.72, 1.8, -Wr / 2 + 0.4);
    });
    // table
    const standing = info.standing && info.action !== 'signing';
    const clothC = info.room.cloth || (r === 'kremlin' ? '#10281a' : '#1a1410');
    const tableL = Math.min(Lr * 0.6, 3 + info.chars.length * 1.6);
    const tm = new T.MeshStandardMaterial({ color: clothC, roughness: 0.9 });
    if (!standing || info.action === 'signing') {
      add(W3.box(tableL, 0.08, 2.0, tm, 0, 0.76, -0.6));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(W3.box(0.1, 0.76, 0.1, new T.MeshStandardMaterial({ color: '#1a120c' }), sx * (tableL / 2 - 0.2), 0.38, -0.6 + sz * 0.85));
      const pm = new T.MeshStandardMaterial({ color: '#d8d2c0', roughness: 0.8 });
      for (let i = 0; i < info.chars.length * 2; i++) {
        const pp = add(W3.box(0.3, 0.005, 0.42, pm, -tableL / 2 + 0.5 + (i * (tableL - 1)) / (info.chars.length * 2), 0.805, -0.6 + (i % 2 ? 0.5 : -0.5)));
        pp.rotation.y = (W3.hash(i) - 0.5) * 0.4;
      }
    }
    // lamps
    const lamps = [];
    if (info.room.lamp === 'chandelier') lamps.push([0, Hr - 1.2, -0.6], [-Lr * 0.3, Hr - 1.2, -0.6], [Lr * 0.3, Hr - 1.2, -0.6]);
    else if (info.room.lamp === 'green' || info.room.lamp === 'bulb' || info.room.lamp === 'lantern') lamps.push([0, info.room.lamp === 'green' ? 1.3 : Hr - 0.5, -0.6]);
    else lamps.push([0, Hr - 0.8, 0]);
    for (const [x, y, z] of lamps) {
      const L = new T.PointLight(lightC, info.room.lamp === 'chandelier' ? 70 : 28, 0, 2);
      L.position.set(x, y, z);
      L.castShadow = lamps.length === 1;
      if (L.castShadow) L.shadow.mapSize.set(1024, 1024);
      add(L);
      const bulb = add(new T.Mesh(new T.SphereGeometry(info.room.lamp === 'chandelier' ? 0.35 : 0.12, 12, 8), new T.MeshBasicMaterial({ color: lightC })));
      bulb.position.set(x, y, z);
      if (info.room.lamp === 'green') {
        const shade = add(new T.Mesh(new T.CylinderGeometry(0.12, 0.28, 0.2, 16, 1, true), new T.MeshStandardMaterial({ color: '#0c3a1c', side: T.DoubleSide, roughness: 0.4 })));
        shade.position.set(x, y + 0.06, z);
      }
    }
    // the cast
    const list = info.layout.map((L, i) => {
      const n = info.layout.length;
      const u = n === 1 ? 0 : i / (n - 1) - 0.5;
      const x = u * Math.max(2.5, tableL - 1.2);
      if (info.action === 'signing') {
        if (i === 0) return { id: L.id, x: 0, z: -0.6 + 1.15, heading: Math.PI, pose: 'sit_write' };
        return { id: L.id, x: (i - (n - 1) / 2) * 0.9, z: -0.6 - 1.6, heading: 0.1 * (i % 2 ? 1 : -1), pose: 'behind' };
      }
      if (standing) {
        const pose = info.action === 'toast' ? 'toast' : info.action === 'handshake' && i < 2 ? 'handshake' : info.action === 'argument' ? 'gesture' : 'behind';
        const hx = info.action === 'handshake' && i < 2 ? (i === 0 ? -0.45 : 0.45) : u * (1.5 * n);
        const hd = info.action === 'handshake' && i < 2 ? (i === 0 ? Math.PI / 2 : -Math.PI / 2) : Math.atan2(-hx, 3.5 - -0.8) * 0.5;
        return { id: L.id, x: hx, z: -0.8 + Math.abs(u) * 0.6, heading: hd, pose };
      }
      // seated: alternate far side (facing camera) and near side (backs to camera)
      const far = i % 2 === 0 || n <= 2;
      return { id: L.id, x, z: far ? -0.6 - 1.15 : -0.6 + 1.15, heading: far ? 0 : Math.PI, pose: 'sit' };
    });
    const castP = W3.cast(world, list);
    world.cast = castP;
    world.castList = list;
    // chairs
    const cm = new T.MeshStandardMaterial({ color: '#241810', roughness: 0.7 });
    for (const c of list) {
      if (!/sit/.test(c.pose)) continue;
      const g = new T.Group();
      g.add(W3.box(0.5, 0.06, 0.5, cm, 0, 0.46, 0));
      g.add(W3.box(0.5, 0.7, 0.06, cm, 0, 0.82, -0.24));
      g.position.set(c.x, 0, c.z);
      g.rotation.y = c.heading;
      add(g);
    }
    world.camFn = (t, c) => {
      const kk = world.dur ? Math.min(1, t / world.dur) : t / 8;
      const e = kk * kk * (3 - 2 * kk);
      const cz = r === 'train-car' ? 1.1 : Math.min(Wr / 2 - 0.4, 3.6);
      c.position.set(-1.0 + e * 1.2, 1.55, cz - e * 0.5);
      c.lookAt(0.2 * e, 1.0, -1.2);
    };
    return world;
  }
  K.conference = function (scene, film) {
    const shot = base(scene, film);
    if (!use3D() || !shot.segAt || !shot.info3d || shot.info3d.room.outdoor) return shot;
    const draw2d = shot.draw;
    const key = 'conf|' + film.id + '|' + shot.info3d.seed;
    let world = null;
    // speaking: people talk when their line plays
    shot.draw = (S, t, info) => {
      const seg = shot.segAt(info, t);
      if (seg.type !== 'close' && seg.type !== 'insert') {
        world = W3.cached(key, () => roomWorld(shot.info3d, scene, film));
        world.dur = info && info.dur;
        if (world.cast) {
          const spk = info && info.speaker;
          world.cast.forEach((p, i) => {
            const L = world.castList[i];
            if (L.pose === 'sit' || L.pose === 'sit_talk') L.pose = spk === L.id ? 'sit_talk' : 'sit';
            else if (L.pose === 'behind' || L.pose === 'gesture') L.pose = spk === L.id ? 'gesture' : shot.info3d.action === 'argument' ? 'gesture' : 'behind';
          });
        }
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
        return;
      }
      return draw2d(S, t, info);
    };
    return shot;
  };
  NF.KITS3D.conference = true;
})();

/* ------------------------------------------------------------------ speech wide shots (3D halls and squares) */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const base = K.__flatSpeech || K.speech;
  K.__flatSpeech = base;
  const use3D = () => W3.available() && !NF.force2D && W3.peopleReady && W3.peopleReady() && W3.crowd;
  function speechWorld(info, scene, film) {
    const T = W3.T();
    const v = info.venue;
    const outdoor = info.outdoor;
    const night = info.night;
    const R0 = W3.rng(info.seed);
    const world = new W3.World({ fov: 40, fog: outdoor ? (night ? '#0a0c12' : '#6a7078') : '#0a0806', fogDensity: outdoor ? 0.006 : 0.02, skyLight: outdoor ? '#6a7688' : '#5a5048', groundLight: '#1a1410', hemi: outdoor ? (night ? 0.35 : 0.8) : 0.35 });
    const add = (m) => (world.scene.add(m), m);
    const suitVariants = [0, 1, 2, 3, 4].map((k) => ({ army: 'civ', pal: W3.randomPalette(info.seed + k, 'men'), pose: 'sit', t: 0.2 + k * 0.1 }));
    const standVariants = [0, 1, 2, 3, 4, 5].map((k) => ({ army: 'civ', pal: W3.randomPalette(info.seed + 10 + k), pose: k % 3 === 0 ? 'cheer' : 'stand', t: 0.3 + k * 0.17 }));
    let speakerPos = [0, 0, -6], speakerHead = 0, camFn;
    if (!outdoor) {
      world.scene.background = new T.Color('#050403');
      const wallM = new T.MeshStandardMaterial({ color: v === 'reichstag' ? '#3a3632' : '#3a2c20', roughness: 0.85 });
      const floorM = new T.MeshStandardMaterial({ color: v === 'commons' ? '#1e2a1e' : '#3a2a1c', roughness: 0.6 });
      const Lr = 26, Wr = v === 'commons' ? 14 : 22, Hr = 10;
      const fl = add(new T.Mesh(new T.PlaneGeometry(60, 60), floorM));
      fl.rotation.x = -Math.PI / 2;
      fl.receiveShadow = true;
      const back = add(new T.Mesh(new T.PlaneGeometry(Wr * 2, Hr * 2), wallM));
      back.position.set(0, Hr / 2, -Lr / 2);
      for (const s of [-1, 1]) {
        const sw = add(new T.Mesh(new T.PlaneGeometry(Lr * 2, Hr * 2), wallM));
        sw.position.set((s * Wr) / 2, Hr / 2, 0);
        sw.rotation.y = -s * Math.PI / 2;
      }
      const seats = [];
      if (v === 'commons') {
        // green benches in tiers facing the central aisle
        const bm = new T.MeshStandardMaterial({ color: '#1e3a24', roughness: 0.7 });
        for (const s of [-1, 1])
          for (let tier = 0; tier < 5; tier++) {
            const x = s * (2.2 + tier * 1.1), y = tier * 0.45;
            add(W3.box(0.7, 0.45, Lr * 0.8, bm, x, y + 0.22, -1));
            add(W3.box(0.12, 0.6, Lr * 0.8, bm, x + s * 0.35, y + 0.55, -1));
            for (let k = 0; k < 16; k++) if (R0() < 0.8) seats.push({ x: x, y, z: -1 - Lr * 0.38 + k * (Lr * 0.76) / 16 + R0() * 0.3, heading: -s * Math.PI / 2, v: Math.floor(R0() * 5) });
          }
        add(W3.box(1.4, 0.8, 5, new T.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.6 }), 0, 0.4, -2));
        speakerPos = [-1.2, 0, -1.2];
        speakerHead = Math.PI / 2;
        camFn = (t, c, e) => {
          c.position.set(0.4 - e * 0.5, 3.2, 11 - e * 2);
          c.lookAt(-0.6, 1.4, -4);
        };
      } else {
        // tiers of seats in an arc facing the rostrum
        const bm = new T.MeshStandardMaterial({ color: '#2a1c14', roughness: 0.8 });
        for (let row = 0; row < 7; row++) {
          const rad = 7 + row * 1.3, y = row * 0.4;
          for (let k = 0; k < 18 + row * 3; k++) {
            const a = -1.0 + (2.0 * k) / (17 + row * 3);
            const x = Math.sin(a) * rad, z = Math.cos(a) * rad - 4;
            if (R0() < 0.85) seats.push({ x, y, z, heading: Math.PI + a, v: Math.floor(R0() * 5) });
          }
          const arc = add(new T.Mesh(new T.TorusGeometry(rad, 0.25, 4, 40, 2.2), bm));
          arc.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 1.1 + Math.PI);
          arc.position.set(0, y + 0.3, -4);
        }
        // rostrum and backdrop
        add(W3.box(3.2, 1.2, 1.4, new T.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.5 }), 0, 0.6, -9.5));
        add(W3.box(8, 1.6, 3, new T.MeshStandardMaterial({ color: '#1e140c', roughness: 0.7 }), 0, 0.8, -11.5));
        if (v === 'congress') {
          const ft = (nat) => {
            const c = document.createElement('canvas');
            c.width = 128;
            c.height = 84;
            try {
              NF.props.flagField(c.getContext('2d'), nat, 128, 84);
            } catch (e) {}
            const tx = new T.CanvasTexture(c);
            tx.colorSpace = T.SRGBColorSpace;
            return tx;
          };
          const f = add(new T.Mesh(new T.PlaneGeometry(6, 3.8), new T.MeshStandardMaterial({ map: ft('us'), roughness: 0.9 })));
          f.position.set(0, 5.2, -12.9);
        } else {
          for (const x of [-4.5, 0, 4.5]) {
            const b = add(new T.Mesh(new T.PlaneGeometry(2.4, 8), new T.MeshStandardMaterial({ color: v === 'reichstag' ? '#5a1414' : '#3a2a1a', roughness: 0.9 })));
            b.position.set(x, 5, -12.9);
          }
        }
        speakerPos = [0, 1.6, -10.3];
        speakerHead = 0;
        camFn = (t, c, e) => {
          c.position.set(-1.5 + e * 1.4, 3.8 - e * 0.4, 12 - e * 2.5);
          c.lookAt(0, 3, -10);
        };
      }
      W3.crowd(world, suitVariants, seats);
      // hall lights
      for (const [x, z] of [[-4, -6], [4, -6], [0, 2], [0, -10]]) {
        const L = new T.PointLight('#ffd8a0', 60, 0, 2);
        L.position.set(x, Hr - 1.5, z);
        add(L);
      }
      const spot = new T.SpotLight('#ffe8c8', 400, 40, 0.35, 0.6, 2);
      spot.position.set(speakerPos[0] + 3, 9, speakerPos[2] + 6);
      spot.target.position.set(speakerPos[0], speakerPos[1] + 1.5, speakerPos[2]);
      spot.castShadow = true;
      add(spot);
      add(spot.target);
    } else {
      W3.skyDome(world, night ? 'night' : 'overcast', { sunDir: [0.3, 0.4, -1], seed: info.seed % 97 });
      world.sun([0.3, 0.5, 0.6], night ? '#8aa0c8' : '#e8ecf0', night ? 0.25 : 1.6, { shadows: true, extent: 60, tz: -20 });
      const g = add(new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: '#2a2824', roughness: 0.95 })));
      g.rotation.x = -Math.PI / 2;
      g.receiveShadow = true;
      const people = [];
      for (let i = 0; i < 1400; i++) {
        const x = (R0() - 0.5) * 90, z = -18 + R0() * 60;
        if (Math.abs(x) < 3 && z < 30) continue; // an aisle
        people.push({ x, z, heading: Math.PI + (R0() - 0.5) * 0.5, v: Math.floor(R0() * 6), s: 0.95 + R0() * 0.1 });
      }
      W3.crowd(world, standVariants, people);
      // tribune / balcony with banners
      const stone = new T.MeshStandardMaterial({ color: '#4a4640', roughness: 0.95 });
      if (v === 'balcony') {
        add(W3.box(40, 16, 6, stone, 0, 8, -26));
        add(W3.box(5, 0.4, 2.4, stone, 0, 8, -22.6));
        speakerPos = [0, 8.2, -22.8];
      } else {
        add(W3.box(12, 3, 5, stone, 0, 1.5, -24));
        add(W3.box(30, 9, 2, stone, 0, 4.5, -28));
        speakerPos = [0, 3, -23];
      }
      const bm = new T.MeshStandardMaterial({ color: '#5a1414', roughness: 0.9, side: T.DoubleSide });
      for (let i = -3; i <= 3; i++) {
        const b = add(new T.Mesh(new T.PlaneGeometry(2.2, 12), bm));
        b.position.set(i * 5, 7, -27.8);
      }
      if (v === 'balcony') {
        const wm = new T.MeshStandardMaterial({ color: '#0e0c0a', roughness: 0.4, emissive: '#3a2a18', emissiveIntensity: 0.3 });
        for (let r = 0; r < 3; r++)
          for (let k = -6; k <= 6; k++) if (!(r === 1 && k === 0)) add(W3.box(1.3, 2.4, 0.2, wm, k * 3, 3.2 + r * 4.6, -22.95));
        const col = new T.MeshStandardMaterial({ color: '#5a564e', roughness: 0.9 });
        for (let k = -7; k <= 7; k += 2) add(W3.box(0.7, 16, 0.7, col, k * 3 + 1.5, 8, -22.7));
      }
      if (night) {
        world.hemi.intensity = 0.55;
        const flood = new T.SpotLight('#ffe0b0', 2600, 90, 0.45, 0.5, 2);
        flood.position.set(0, 14, 10);
        flood.target.position.set(0, 3, -24);
        add(flood);
        add(flood.target);
        for (const x of [-25, 0, 25]) {
          const L = new T.PointLight('#ffb070', 900, 0, 2);
          L.position.set(x, 9, 6);
          add(L);
        }
        W3.searchlights(world, [-36, -24, -12, 12, 24, 36].map((x) => ({ x, y: 0, z: -40, az: 0, el: 1.45, sweep: 0.02 })), { len: 1400, amt: 0.2 });
        W3.fires(world, [-14, -7, 7, 14].map((x) => ({ x, y: 3.2, z: -22, size: 0.8, inten: 1 })), { per: 10, power: 40, lights: 2 });
      }
      camFn = (t, c, e) => {
        c.position.set(-6 + e * 5, 4.5 + e * 0.5, 34 - e * 6);
        c.lookAt(0, 4, -24);
      };
    }
    // the speaker in 3D
    W3.cast(world, [{ id: info.speaker, x: speakerPos[0], y: speakerPos[1], z: speakerPos[2], heading: speakerHead, pose: 'gesture' }]);
    world.camFn = (t, c) => {
      const kk = world.dur ? Math.min(1, t / world.dur) : t / 8;
      const e = kk * kk * (3 - 2 * kk);
      camFn(t, c, e);
    };
    return world;
  }
  K.speech = function (scene, film) {
    const shot = base(scene, film);
    if (!use3D() || !shot.segAt || !shot.info3d || shot.info3d.venue === 'studio') return shot;
    const draw2d = shot.draw;
    const key = 'speech|' + film.id + '|' + shot.info3d.seed;
    let world = null;
    shot.draw = (S, t, info) => {
      const seg = shot.segAt(info, t);
      if (seg.type === 'wide') {
        world = W3.cached(key, () => speechWorld(shot.info3d, scene, film));
        world.dur = info && info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
        return;
      }
      return draw2d(S, t, info);
    };
    return shot;
  };
})();

/* ------------------------------------------------------------------ radio wide shots (3D rooms with listeners) */
(function () {
  'use strict';
  const NF = window.NF;
  const K = NF.KITS;
  const W3 = NF.W3;
  const W = NF.W, H = NF.H;
  const base = K.__flatRadio || K.radio;
  K.__flatRadio = base;
  const use3D = () => W3.available() && !NF.force2D && W3.peopleReady && W3.peopleReady() && W3.crowd;
  function radioWorld(info) {
    const T = W3.T();
    const pl = info.place;
    const R0 = W3.rng(info.seed);
    const night = info.night || pl === 'home';
    const world = new W3.World({ fov: 44, fog: '#060504', fogDensity: 0.02, skyLight: '#5a5a66', groundLight: '#2a1c12', hemi: 0.3 });
    world.scene.background = new T.Color('#030303');
    const add = (m) => (world.scene.add(m), m);
    const street = pl === 'street';
    const wallC = pl === 'barracks' ? '#4a4a3e' : pl === 'ship' ? '#5a5e60' : pl === 'office' ? '#3a3a36' : pl === 'pub' ? '#3a2616' : '#4a3a2c';
    if (!street) {
      const Lr = 9, Wr = 7, Hr = 3.2;
      const wm = new T.MeshStandardMaterial({ color: wallC, roughness: 0.9 });
      const fl = add(new T.Mesh(new T.PlaneGeometry(Lr, Wr), new T.MeshStandardMaterial({ color: pl === 'ship' ? '#3a3e40' : '#3a2616', roughness: 0.6 })));
      fl.rotation.x = -Math.PI / 2;
      fl.receiveShadow = true;
      const back = add(new T.Mesh(new T.PlaneGeometry(Lr, Hr), wm));
      back.position.set(0, Hr / 2, -Wr / 2);
      back.receiveShadow = true;
      for (const s of [-1, 1]) {
        const sw = add(new T.Mesh(new T.PlaneGeometry(Wr, Hr), wm));
        sw.position.set((s * Lr) / 2, Hr / 2, 0);
        sw.rotation.y = -s * Math.PI / 2;
      }
      add(new T.Mesh(new T.PlaneGeometry(Lr, Wr), new T.MeshStandardMaterial({ color: '#141210' }))).position.y = Hr;
      world.scene.children[world.scene.children.length - 1].rotation.x = Math.PI / 2;
      // window with blackout curtains
      const win = add(new T.Mesh(new T.PlaneGeometry(1.4, 1.7), new T.MeshBasicMaterial({ color: night ? '#0c1422' : '#56687c' })));
      win.position.set(-2.6, 1.7, -Wr / 2 + 0.02);
      for (const s of [-1, 1]) add(W3.box(0.5, 2.3, 0.1, new T.MeshStandardMaterial({ color: '#1c1a2a', roughness: 1 }), -2.6 + s * 0.95, 1.55, -Wr / 2 + 0.1));
      // the radio: cabinet with a glowing dial
      const rx = 1.6, rz = -Wr / 2 + 0.45;
      add(W3.box(0.7, 1.0, 0.4, new T.MeshStandardMaterial({ color: '#3a2212', roughness: 0.4 }), rx, 0.5, rz));
      const dial = add(new T.Mesh(new T.CircleGeometry(0.12, 24), new T.MeshBasicMaterial({ color: '#ffb458' })));
      dial.position.set(rx, 0.78, rz + 0.205);
      const dl = new T.PointLight('#ffb060', 3, 0, 2);
      dl.position.set(rx, 0.8, rz + 0.5);
      add(dl);
      world.on((t) => (dl.intensity = 2.6 + 0.4 * Math.sin(t * 13) * Math.sin(t * 7)));
      // lamp
      const lamp = new T.PointLight('#ffc27a', pl === 'home' ? 14 : 22, 0, 2);
      lamp.position.set(pl === 'home' ? -1.4 : 0, pl === 'home' ? 1.6 : 2.9, pl === 'home' ? -1.6 : -0.5);
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(1024, 1024);
      add(lamp);
      const shade = add(new T.Mesh(new T.CylinderGeometry(0.16, 0.3, 0.3, 16, 1, true), new T.MeshStandardMaterial({ color: '#d8b888', side: T.DoubleSide, emissive: '#ffb060', emissiveIntensity: 0.5 })));
      shade.position.copy(lamp.position);
      // furniture and listeners
      const cast = [];
      if (pl === 'home') {
        const chair = new T.MeshStandardMaterial({ color: '#3a2a22', roughness: 0.9 });
        add(W3.box(0.9, 0.5, 0.9, chair, 0.4, 0.25, -1.2)).rotation.y = -0.7;
        add(W3.box(1.8, 0.45, 0.8, chair, -1.2, 0.22, -2.4));
        cast.push({ army: 'civ', pal: W3.randomPalette(info.seed + 1, 'men'), pose: 'sit', x: 0.4, z: -1.1, heading: -2.3 });
        cast.push({ army: 'civ', pal: W3.randomPalette(info.seed + 2, 'women'), pose: 'sit', x: -1.1, z: -2.35, heading: 0.35 });
        cast.push({ army: 'civ', pal: W3.randomPalette(info.seed + 3, 'men'), pose: 'stand', x: -0.3, z: -2.8, heading: 0.4, s: 0.72 });
        // fireplace glow
        const fire = new T.PointLight('#ff7a30', 4, 0, 2);
        fire.position.set(-4.2, 0.4, -1);
        add(fire);
        world.on((t) => (fire.intensity = 3.4 + 0.8 * Math.sin(t * 9) * Math.sin(t * 5.3)));
      } else if (pl === 'pub') {
        add(W3.box(5, 1.1, 0.7, new T.MeshStandardMaterial({ color: '#2a1608', roughness: 0.5 }), 0, 0.55, -2.4));
        for (let i = 0; i < 6; i++) cast.push({ army: 'civ', pal: W3.randomPalette(info.seed + i, 'men'), pose: i % 2 ? 'stand' : 'behind', x: -2 + i * 0.8, z: -1.6 + (i % 2) * 0.4, heading: Math.PI * 0.95 + (R0() - 0.5) * 0.4 });
      } else {
        const army = pl === 'barracks' ? 'uk' : pl === 'ship' ? 'sailor' : 'uk';
        const pal = pl === 'ship' ? null : { tunic: '#3a3626', trousers: '#34301f', boots: '#141210', skin: '#b89078', hair: '#1c1712' };
        for (let i = 0; i < 6; i++) cast.push({ army, pal, pose: i < 3 ? 'sit' : 'stand', x: -2.2 + i * 0.9, z: -1.2 - (i % 2) * 0.8, heading: 0.4 * (i % 2 ? 1 : -1) + Math.PI * 0.08 });
        if (pl === 'barracks') for (let i = 0; i < 3; i++) add(W3.box(0.9, 0.5, 2, new T.MeshStandardMaterial({ color: '#3a3a30', roughness: 1 }), -2.6 + i * 2.6, 0.25, 1.8));
      }
      for (const c of cast) {
        const P = W3.people(world, c.army, c.pose, [{ x: c.x, z: c.z, heading: c.heading, speed: 0, phase: R0(), scale: c.s || 1 }], { rifle: false, pack: false, helmet: false, pal: c.pal });
        if (c.pal && P && P[0]) {
          /* palette applied through W3.people option */
        }
      }
      world.camFn = (t, c) => {
        const kk = world.dur ? Math.min(1, t / world.dur) : t / 8;
        const e = kk * kk * (3 - 2 * kk);
        c.position.set(3.4 - e * 0.6, 1.55, 2.6 - e * 0.5);
        c.lookAt(-0.4, 0.9, -2.2);
      };
    } else {
      // a loudspeaker on a pole and a crowd listening in a square
      world.scene.fog = new T.FogExp2(new T.Color(info.night ? '#0a0e16' : '#5a6068'), 0.008);
      world.hemi.intensity = info.night ? 0.4 : 0.9;
      W3.skyDome(world, info.night ? 'night' : 'overcast', { sunDir: [0.3, 0.4, -1], seed: info.seed % 97 });
      world.scene.background = null;
      world.sun([0.4, 0.5, 0.6], info.night ? '#8aa0c8' : '#e0e4ea', info.night ? 0.3 : 1.5, { shadows: true, extent: 40 });
      const g = add(new T.Mesh(new T.PlaneGeometry(300, 300), new T.MeshStandardMaterial({ color: '#2a2826', roughness: 0.95 })));
      g.rotation.x = -Math.PI / 2;
      const hm = new T.MeshStandardMaterial({ color: '#3a3430', roughness: 1 });
      for (let i = -5; i <= 5; i++) add(W3.box(9, 12 + W3.hash(i) * 8, 9, hm, i * 9.4, 7, -24));
      add(W3.cyl(0.08, 0.1, 6, new T.MeshStandardMaterial({ color: '#1a1a1a' }), 6)).position.set(0, 3, -10);
      add(new T.Mesh(new T.ConeGeometry(0.35, 0.7, 12, 1, true), new T.MeshStandardMaterial({ color: '#2a2a2a', side: T.DoubleSide }))).position.set(0, 5.8, -9.8);
      const people = [];
      for (let i = 0; i < 160; i++) people.push({ x: (R0() - 0.5) * 24, z: -8 + R0() * 14, heading: Math.PI + Math.atan2((R0() - 0.5) * 2, 3), v: Math.floor(R0() * 4) });
      W3.crowd(world, [0, 1, 2, 3].map((k) => ({ army: 'civ', pal: W3.randomPalette(info.seed + k), pose: 'stand', t: 0.2 + k * 0.2 })), people);
      world.camFn = (t, c) => {
        const kk = world.dur ? Math.min(1, t / world.dur) : t / 8;
        const e = kk * kk * (3 - 2 * kk);
        c.position.set(-4 + e * 3, 3.2, 12 - e * 2);
        c.lookAt(0, 3, -10);
      };
    }
    return world;
  }
  K.radio = function (scene, film) {
    const shot = base(scene, film);
    if (!use3D() || !shot.segAt || !shot.info3d) return shot;
    const draw2d = shot.draw;
    const key = 'radio|' + film.id + '|' + shot.info3d.seed;
    let world = null;
    shot.draw = (S, t, info) => {
      const seg = shot.segAt(info, t);
      if (seg.type === 'wide') {
        world = W3.cached(key, () => radioWorld(shot.info3d));
        world.dur = info && info.dur;
        const cv = world.render(t, S.pw, S.ph);
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
        return;
      }
      return draw2d(S, t, info);
    };
    return shot;
  };
})();
