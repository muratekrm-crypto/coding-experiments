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
