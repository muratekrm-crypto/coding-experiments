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
  NF.KITS3D.shotFrom = shotFrom;

  // ------------------------------------------------------------------ battle
  /* A battle wide shot is composed like a still from a war film: a foreground (wire, a crater lip,
     sandbags, a soldier in cover), the action in the middle distance (tanks and infantry in loose
     order, shell bursts throwing up the ground), and a background that says where we are (a snowy
     forest, a mountain range, a burning skyline, the desert horizon), under motivated light — a low
     sun behind the smoke at dawn and dusk, moonlight, flares and fires at night. */
  const TROOP = { axis: 'soldier_de', soviet: 'soldier_su', allies: 'soldier_uk', japan: 'soldier_jp', mixed: 'soldier_de', finland: 'soldier_fi' };
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  // attacker and defender of the battles the chronicle stages
  const SIDES = {
    '1939-11': ['su', 'fi'], '1939-12': ['fi', 'su'], '1940-01': ['fi', 'su'], '1940-02': ['su', 'fi'], '1940-05': ['de', 'fr'],
    '1940-10': ['it', 'gr'], '1940-11': ['gr', 'it'], '1940-12': ['uk', 'it'], '1941-04': ['de', 'uk'], '1941-06': ['de', 'su'],
    '1941-07': ['de', 'su'], '1941-09': ['de', 'su'], '1941-11': ['uk', 'de'], '1941-12': ['su', 'de'], '1942-05': ['su', 'de'],
    '1942-06': ['de', 'su'], '1942-07': ['de', 'uk'], '1942-09': ['de', 'su'], '1942-10': ['de', 'su'], '1942-11': ['uk', 'de'],
    '1942-12': ['de', 'su'], '1943-01': ['su', 'de'], '1943-02': ['de', 'us'], '1943-03': ['de', 'su'], '1943-07': ['de', 'su'],
    '1943-08': ['su', 'de'], '1943-11': ['su', 'de'], '1943-12': ['uk', 'de'], '1944-01': ['us', 'de'], '1944-02': ['uk', 'de'],
    '1944-03': ['jp', 'uk'], '1944-04': ['jp', 'uk'], '1944-08': ['us', 'de'], '1944-09': ['uk', 'de'], '1944-11': ['us', 'de'],
    '1944-12': ['de', 'us'], '1945-03': ['us', 'de'], '1945-04': ['su', 'de'],
  };
  const SIDE_ARMY = { axis: 'de', soviet: 'su', allies: 'uk', japan: 'jp', finland: 'fi' };
  const PAL = {
    gr: { tunic: '#6a6248', trousers: '#5e5840', boots: '#16130e', helmet: 'fr', helmetCol: '#4a4c3e', skin: '#b08a70' },
    fi: { tunic: '#b8bcc0', trousers: '#aeb2b6', boots: '#1a1612', helmet: 'fi_cap', helmetCol: '#c0c4c8', skin: '#b89078' },
  };
  const tankFor = (army, year) => ({ de: year <= 1940 ? 'light' : year <= 1942 ? 'panzer' : 'tiger', su: 't34', uk: year <= 1941 ? 'matilda' : 'sherman', us: 'sherman', jp: 'chiha', it: 'light', fr: 'matilda', gr: 'light', fi: 'light' }[army] || 'panzer');
  const tankCol = (army, env, year) =>
    env === 'snow' ? (army === 'su' ? '#9ea298' : '#a2a49e') : env === 'desert' ? (army === 'de' ? '#8a7a58' : '#8a7e62') : { de: year >= 1943 ? '#5e5840' : '#3c3e3a', su: '#3e4a30', uk: '#4a4a36', us: '#4a4a34', jp: '#5a5236', it: '#6a6044' }[army] || '#3e4038';

  /* the light, sky and air of a scene */
  function lookFor(env, time, weather, month) {
    const L = {};
    const night = time === 'night';
    if (night) {
      Object.assign(L, { sky: env === 'city' ? 'fire' : 'moon', skyO: { cloudAmt: 0.55, top: '#060a12', mid: '#141e30', hor: '#2c3648', cloud: '#222c3c' }, key: '#9ab0d8', keyI: 1.25, sunDir: [-0.45, 0.42, -1], hemiS: '#40506e', hemiG: '#0c0c10', hemi: 0.6, fog: '#161c28', fogD: 0.005 });
      if (env === 'city') Object.assign(L, { fog: '#1e1410', key: '#9a8a90', keyI: 0.45, hemiS: '#4a3430', hemi: 0.45 });
      if (env === 'desert') Object.assign(L, { fog: '#141820', hemiS: '#3c4660', keyI: 0.85, hemi: 0.45 });
      if (env === 'snow') Object.assign(L, { fog: '#1a2230', hemi: 0.6, keyI: 1.0 });
    } else if (time === 'dawn') {
      Object.assign(L, { sky: 'dawn', skyO: { top: '#141a28', mid: '#4a4250', hor: '#b86a48', cloud: '#3c3038', cloudAmt: 0.6 }, key: '#ffb27a', keyI: 2.6, sunDir: [0.42, 0.1, -1], hemiS: '#6a6878', hemiG: '#2a2018', hemi: 1.0, fog: '#5a4a48', fogD: 0.0042 });
      if (env === 'snow') Object.assign(L, { skyO: { top: '#1a2030', mid: '#56566a', hor: '#c88a6a', cloud: '#4a4450', cloudAmt: 0.6 }, fog: '#6a6070', hemiS: '#7a7c90', hemi: 1.0, keyI: 2.2 });
      if (env === 'desert') Object.assign(L, { fog: '#7a6450', skyO: { top: '#1a2030', mid: '#5a4c4c', hor: '#c8845a', cloud: '#5a4a44', cloudAmt: 0.3 } });
    } else if (time === 'dusk') {
      Object.assign(L, { sky: 'dusk', skyO: { top: '#10121c', mid: '#3a2a34', hor: '#a85232', cloud: '#34242a', cloudAmt: 0.62 }, key: '#ff9a60', keyI: 2.4, sunDir: [-0.5, 0.08, -1], hemiS: '#5a5068', hemiG: '#201810', hemi: 0.9, fog: '#4a3634', fogD: 0.0045 });
      if (env === 'snow') Object.assign(L, { skyO: { top: '#10141e', mid: '#3a3a4c', hor: '#9a5a4a', cloud: '#2a2a36', cloudAmt: 0.7 }, fog: '#4a4656', hemiS: '#5a6078', key: '#ff9a70', keyI: 1.8 });
    } else {
      // day: overcast in Europe and Russia, hard sun in the desert and the tropics
      const sunny = env === 'desert' || (env === 'steppe' && month >= 5 && month <= 9) || env === 'jungle';
      if (sunny) Object.assign(L, { sky: env === 'jungle' ? 'tropic' : 'desert', skyO: env === 'jungle' ? { cloudAmt: 0.55 } : { top: '#34404e', mid: '#7a7466', hor: '#b09a78', cloud: '#8a8070', cloudAmt: 0.3 }, key: '#fff0d8', keyI: 3.2, sunDir: [0.6, 0.62, -0.35], hemiS: '#8a8e96', hemiG: '#3a3024', hemi: 1.0, fog: env === 'jungle' ? '#5a6058' : '#9a8a70', fogD: 0.0035 });
      else Object.assign(L, { sky: 'overcast', skyO: { top: '#262c34', mid: '#48505a', hor: '#6a7078', cloud: '#363e46', cloudAmt: 0.85 }, key: '#d8dce2', keyI: 1.7, sunDir: [0.55, 0.5, -0.5], hemiS: '#8a929c', hemiG: '#2a2622', hemi: 1.5, fog: '#5c6268', fogD: 0.005 });
      if (env === 'snow') Object.assign(L, { fog: '#7a828c', skyO: { top: '#3a4450', mid: '#646e7a', hor: '#8a929a', cloud: '#56606a', cloudAmt: 0.9 }, hemi: 1.4, keyI: 1.4 });
      if (env === 'city') Object.assign(L, { fog: '#5a544c', skyO: { top: '#2a2a2c', mid: '#4a4642', hor: '#6a625a', cloud: '#3a3632', cloudAmt: 0.9 } });
    }
    // rain in the mountains at dawn: a grey, even light under low cloud
    if (env === 'mountains' && weather === 'rain' && !night) Object.assign(L, { sky: 'overcast', skyO: { top: '#262c34', mid: '#48505a', hor: '#6e747a', cloud: '#363c44', cloudAmt: 0.92 }, key: '#c8ccd4', keyI: 2.2, sunDir: [0.5, 0.55, -0.3], hemiS: '#8a929c', hemiG: '#2e2a26', hemi: 1.7, fog: '#5e646a' });
    // weather
    const skyO = (L.skyO = Object.assign({}, L.skyO || {}));
    if ((weather === 'dust' || weather === 'smoke') && !night) skyO.sun = time === 'day' ? '#b8a88a' : '#8a5a3c';
    if (weather === 'fog' && !night) skyO.sun = '';
    if (weather === 'fog') {
      L.fogD *= 2.2;
      L.fog = night ? '#1a1e26' : time === 'dawn' ? '#7a6c6a' : '#7a8088';
      L.keyI *= 0.7;
    } else if (weather === 'smoke') {
      L.fogD *= 1.35;
      if (!night) L.fog = time === 'day' ? '#56504a' : L.fog;
    } else if (weather === 'dust') {
      L.fogD *= 1.3;
      if (!night) L.fog = time === 'dawn' ? '#8a6a52' : time === 'dusk' ? '#6a4a3a' : '#9a8668';
    } else if (weather === 'rain') {
      L.fogD *= 1.4;
      L.keyI *= 0.6;
      L.fog = night ? '#10141a' : '#4a5058';
    } else if (weather === 'snow') {
      L.fogD *= 1.25;
    }
    if (env === 'mountains') L.fogD *= 0.5;
    if (env === 'forest' || env === 'jungle') L.fogD *= 1.25;
    // exposure into the tone curve (the scenes are lit physically; the film is graded dark afterwards)
    L.exposure = night ? (env === 'desert' ? 1.75 : 2.3) : time === 'day' ? 1.75 : 1.85;
    if (env === 'mountains') L.exposure *= weather === 'rain' && !night ? 0.95 : 0.78;
    if (env === 'city') L.exposure *= 1.2;
    if (env === 'snow') L.exposure *= night ? 0.62 : 0.85;
    L.fillI = night ? (env === 'city' ? 0.35 : 0.4) : env === 'city' ? 1.0 : 0.4;
    if (env === 'city') L.hemi *= 1.35;
    L.fillC = night ? '#6a7a9a' : time === 'day' ? '#aeb4bc' : '#8a8494';
    if (env === 'jungle' || env === 'forest') L.exposure *= 1.1;
    // low sun behind the action over open country: lift the side that faces us
    if ((time === 'dusk' || time === 'dawn') && (env === 'plains' || env === 'steppe' || env === 'river')) {
      L.fillI = 0.8;
      L.fillY = 220;
      L.exposure *= 1.1;
      // the whole glowing sky lights the ground, not only the sun
      L.hemiS = time === 'dusk' ? '#7e6e7c' : '#7a7a8a';
      L.hemi *= 1.5;
    }
    return L;
  }

  /* compositions: which way we look and what moves where (by film, then by caption) */
  const PLAN = {
    '1939-11': 'behind', '1939-12': 'column', '1940-01': 'column', '1940-02': 'behind', '1940-05': 'crossing', '1940-10': 'lateral', '1940-11': 'column',
    '1940-12': 'behind', '1941-04': 'defense', '1941-06': 'column', '1941-07': 'lateral', '1941-09': 'column', '1941-11': 'lateral', '1941-12': 'behind',
    '1942-05': 'lateral', '1942-06': 'behind', '1942-07': 'defense', '1942-11': 'column', '1942-12': 'lateral', '1943-01': 'behind', '1943-02': 'lateral',
    '1943-07': 'defense', '1943-08': 'behind', '1944-01': 'crossing', '1944-02': 'lateral', '1944-03': 'crossing', '1944-04': 'defense', '1944-08': 'column',
    '1944-11': 'behind', '1944-12': 'behind', '1945-03': 'bridge',
  };
  const PLAN_CAP = [
    [/guadalcanal/, 'defense'], [/ladoga/, 'column'], [/remagen/, 'bridge'], [/rapido|sedan|chindwin|brest/, 'crossing'], [/23 october|21:40/, 'barrage'],
    [/bryansk/, 'behind'], [/sidi rezegh/, 'lateral'], [/minsk|east of kiev/, 'column'],
  ];

  function battle3d(scene, film) {
    const p = scene.params || {};
    const terrainK = p.terrain || 'plains';
    const time = p.time || 'dawn';
    const weather = p.weather || '';
    const side = p.side || 'axis';
    const units = p.units || ['tanks', 'infantry'];
    const year = yearOf(film);
    const month = +((film.id || '').slice(5, 7)) || 6;
    const cap = JSON.stringify(scene.caption || '').toLowerCase();
    const seed = NF.seedOf(film.id + terrainK + (scene.caption ? scene.caption.en : '') + time);
    const night = time === 'night';
    const snowy = terrainK === 'snow' || weather === 'snow';
    const env = terrainK === 'city-ruins' ? 'city' : terrainK === 'mountains' ? 'mountains' : terrainK === 'jungle' ? 'jungle' : terrainK === 'desert' ? 'desert' : terrainK === 'forest' || terrainK === 'bocage' ? 'forest' : terrainK === 'river' ? 'river' : snowy ? 'snow' : terrainK === 'steppe' ? 'steppe' : 'plains';
    const snowGround = snowy && env !== 'city' ? true : false;
    let plan = PLAN[film.id] || null;
    for (const [re, pl] of PLAN_CAP) if (re.test(cap)) plan = pl;
    if (!plan) plan = night ? 'defense' : units.includes('trucks') && !units.includes('artillery') ? 'column' : seed % 3 === 0 ? 'lateral' : 'behind';
    if (env === 'city') plan = 'street';
    const pair = /guadalcanal/.test(cap) ? ['jp', 'us'] : SIDES[film.id] || [SIDE_ARMY[side] || 'de', side === 'axis' ? 'su' : 'de'];
    let [att, def] = pair;
    if (side !== 'mixed' && SIDE_ARMY[side] && SIDE_ARMY[side] !== att && SIDE_ARMY[side] !== def) att = SIDE_ARMY[side];
    if (att === 'uk' && year >= 1942 && /normand|ardenn|rhine|hürtgen|hurtgen|remagen|falaise|rapido/i.test(cap)) att = 'us';
    const key = 'battle|' + film.id + '|' + seed;
    let durHint = 12;
    const build = () => buildBattle({ p, env, plan, time, weather, night, snowy: snowGround, snowFall: weather === 'snow', units, year, month, cap, seed, att, def, dur: durHint, filmId: film.id });
    const L0 = lookFor(env, time, weather, month);
    let world = null;
    return {
      minDur: 7,
      grade: gradeFor(env, time, weather, L0),
      cam: () => ({}),
      post: (t) => ({ flash: world ? Math.min(0.22, world.flashAt(t) * 0.25) : 0 }),
      draw: (S, t, info) => {
        if (info && info.dur) durHint = info.dur;
        world = W3.cached(key, build);
        world.dur = info && info.dur;
        const r = W3.renderer();
        const e0 = r.toneMappingExposure;
        r.toneMappingExposure = L0.exposure;
        const cv = world.render(t, S.pw, S.ph);
        r.toneMappingExposure = e0;
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
      },
    };
  }
  function gradeFor(env, time, weather, L) {
    const night = time === 'night';
    const g = { sat: 0.52, contrast: 1.2, bloom: night ? 1.05 : 0.7, thresh: night ? 0.45 : 0.55, ink: 0.12, exposure: night ? 1.12 : 1.02, grain: 0.075, vign: 0.9, htint: [0.03, 0.012, -0.018], stint: [0, 0.006, 0.02] };
    if (time === 'dawn') g.htint = [0.045, 0.016, -0.02];
    if (time === 'dusk') g.htint = [0.05, 0.012, -0.022];
    if (env === 'snow') {
      g.sat = 0.42;
      g.stint = [0, 0.01, 0.028];
    }
    if (env === 'desert') {
      g.sat = 0.55;
      g.htint = [0.04, 0.022, -0.01];
    }
    if (night) {
      g.stint = [0, 0.008, 0.03];
      g.sat = 0.55;
    }
    if (weather === 'fog') g.contrast = 1.12;
    return g;
  }

  /* ---------------------------------------------------------------- building a battle */
  function buildBattle(C) {
    const T = W3.T();
    const R0 = W3.rng(C.seed);
    const { env, plan, night } = C;
    const L = lookFor(env, C.time, C.weather, C.month);
    const world = new W3.World({ fov: plan === 'street' ? 38 : 34, fog: L.fog, fogDensity: L.fogD, skyLight: L.hemiS, groundLight: L.hemiG, hemi: L.hemi });
    world.camera.far = 6000;
    const dir = plan === 'lateral' || plan === 'column' ? (C.seed % 2 ? 1 : -1) : 1;
    // sun: at dawn and dusk low behind the action, a little to one side; by day from the side
    const sunDir = L.sunDir.slice();
    if (C.time === 'dawn' || C.time === 'dusk') sunDir[0] = (C.seed % 3 === 0 ? -1 : 1) * Math.abs(sunDir[0]);
    if (env === 'mountains' && C.time === 'day') sunDir.splice(0, 3, 0.75, 0.42, 0.35);
    if (env === 'mountains' && C.time === 'dawn' && C.weather !== 'rain') sunDir.splice(0, 3, 0.85, 0.12, -0.45);
    if (env === 'city' && C.time === 'day') sunDir.splice(0, 3, 0.8, 0.55, -0.25);
    if (env === 'city' && (C.time === 'dawn' || C.time === 'dusk')) sunDir.splice(0, 3, sunDir[0] > 0 ? 0.42 : -0.42, 0.2, -1);
    const skyOpts = Object.assign({ sunDir, moonDir: [-0.45, 0.3, -1], glowDir: [sunDir[0] * 0.5, 0, -1], seed: C.seed % 97, horizonFog: L.fog, horizonFogAmt: env === 'mountains' ? 0.35 : 0.8, horizonFogH: env === 'mountains' ? 0.04 : 0.09 }, L.skyO || {});
    const skyMat = W3.skyDome(world, L.sky, skyOpts);
    // the sky is graded as painted, not pushed through the scene's exposure
    skyMat.toneMapped = false;
    skyMat.needsUpdate = true;
    world.skyPreset = Object.assign({}, W3.SKY[L.sky], L.skyO || {});
    const key = world.sun(sunDir, L.key, L.keyI, { shadows: true, extent: plan === 'street' ? 120 : 100, tz: -45, map: 2048 });
    // a soft fill from the camera side, so what faces us is never a flat black cut-out
    const fill = new T.DirectionalLight(L.fillC || L.hemiS, (L.fillI == null ? 0.35 : L.fillI) * (night && plan === 'defense' ? 2.2 : 1));
    fill.position.set(-sunDir[0] * 120, L.fillY || 80, 260);
    world.scene.add(fill);
    if (night) {
      key.shadow.bias = -0.001;
    }
    // ------------------------------------------------------------ the ground
    const S = {}; // everything the composition places, for effects to use
    S.world = world;
    S.R0 = R0;
    S.dir = dir;
    let groundKind = C.snowy ? 'snow' : env === 'city' ? 'rubble' : env === 'desert' ? 'sand' : env === 'jungle' ? 'jungle' : env === 'mountains' ? 'rock' : env === 'steppe' ? (C.month >= 6 && C.month <= 9 ? 'steppe' : 'grass') : env === 'forest' ? (C.month >= 10 || C.month <= 4 ? 'mud' : 'grass') : env === 'river' ? (C.month >= 10 || C.month <= 3 ? 'mud' : 'grass') : C.month >= 10 || C.month <= 4 || C.weather === 'rain' ? 'mud' : 'grass';
    if (env === 'mountains' && C.snowy) groundKind = 'snow';
    S.groundKind = groundKind;
    const wet = (C.weather === 'rain' ? 0.55 : groundKind === 'mud' ? 0.3 : 0) * (night ? 0.4 : 1);
    const layout = PLANS[plan] ? PLANS[plan] : PLANS.lateral;
    const lay = layout.layout(C, S);
    if (env === 'mountains') {
      const cam0 = lay.cam;
      const up = /cassino/.test(C.cap) ? 95 : 55;
      lay.cam = (t, c) => {
        cam0(t, c);
        const d = new T.Vector3();
        c.getWorldDirection(d);
        c.lookAt(c.position.x + d.x * 100, c.position.y + d.y * 100 + up * 0.1, c.position.z + d.z * 100);
      };
    }
    // crater field over the action area (fewer in the city streets)
    const craters = lay.craters || W3.craterField(C.seed + 5, Object.assign({ count: env === 'city' ? 10 : 34, water: groundKind === 'mud' ? 0.5 : 0, avoid: lay.avoid }, lay.craterArea || {}));
    if (lay.fgCrater) craters.push(lay.fgCrater);
    S.craters = craters;
    const fieldO = Object.assign({ kind: groundKind, craters, wet, amp: env === 'mountains' ? 3.5 : env === 'desert' ? 1.2 : 1.6, trenches: lay.trenches || [], roads: lay.roads || [], ruts: lay.ruts || [], mounds: lay.mounds || [] }, lay.field || {});
    if (env === 'desert') fieldO.base = (x, z) => (W3.fbm(x * 0.008 + 2, z * 0.008, 4) - 0.5) * 5 + Math.sin(x * 0.018 + z * 0.01 + W3.fbm(x * 0.003, z * 0.003) * 6) * 1.1;
    if (lay.base) fieldO.base = lay.base;
    W3.field(world, fieldO);
    if (lay.after) lay.after(C, S);
    // standing water in shell holes and ruts
    const pools = craters.filter((c) => c.water).map((c) => ({ x: c.x, z: c.z, r: c.r * 0.62, y: world.height(c.x, c.z) + c.d * 0.28 }));
    if (pools.length) W3.water(world, pools, { rain: C.weather === 'rain', deep: '#0c0d0c', sunDir });
    // ------------------------------------------------------------ the camera (before culling)
    world.camFn = lay.cam;
    world.dur = C.dur;
    world.treeCull = W3.viewCull(world, C.dur, { margin: 1.3 });
    world.treeClear = W3.camClear(world, C.dur, 6);
    // ------------------------------------------------------------ background: where are we
    backdrop(C, S, lay, L);
    // ------------------------------------------------------------ ground dressing
    const nearArea = lay.nearArea || { x0: -60, x1: 60, z0: -90, z1: 2 };
    if (groundKind === 'grass' || groundKind === 'steppe' || groundKind === 'jungle') W3.tufts(world, Object.assign({ seed: C.seed + 1, straw: groundKind === 'steppe', count: env === 'jungle' ? 2600 : groundKind === 'steppe' ? 4000 : 3600, density: 0.75, size: groundKind === 'steppe' ? 0.6 : env === 'jungle' ? 0.65 : 0.5, avoid: lay.avoid }, nearArea));
    else if (groundKind === 'snow') W3.tufts(world, Object.assign({ seed: C.seed + 1, dry: true, count: 700, density: 0.35, size: 0.55, color: '#b8b4a8', avoid: lay.avoid }, nearArea));
    else if (groundKind === 'mud') W3.tufts(world, Object.assign({ seed: C.seed + 1, dry: true, count: 900, density: 0.4, size: 0.5, color: '#8a8470', avoid: lay.avoid }, nearArea));
    else if (groundKind === 'sand') W3.tufts(world, Object.assign({ seed: C.seed + 1, dry: true, count: 260, density: 0.3, size: 0.45, color: '#7a6a50', avoid: lay.avoid }, nearArea));
    W3.debris(world, Object.assign({ seed: C.seed + 2, near: craters.slice(0, 14), stone: groundKind === 'snow' ? '#3a342c' : groundKind === 'sand' ? '#7a6a52' : '#4e463c', helmetCol: C.def === 'su' ? '#3e4830' : '#3e4238', kinds: env === 'city' ? { stones: 500, planks: 30, crates: 4, cans: 4, drums: 4, helmets: 4, shells: 30 } : groundKind === 'snow' ? { stones: 200, planks: 4, crates: 0, cans: 2, drums: 1, helmets: 5, shells: 20 } : { stones: 320, planks: 10, crates: 6, cans: 8, drums: env === 'desert' ? 14 : 5, helmets: 6, shells: 40 } }, nearArea));
    if (lay.wire) W3.wire(world, lay.wire, { color: night ? '#050505' : '#0e0c0a' });
    // ------------------------------------------------------------ units
    placeUnits(C, S, lay);
    // ------------------------------------------------------------ fire, smoke and weather
    effects(C, S, lay, L, sunDir);
    return world;
  }

  /* ---------------------------------------------------------------- backdrops */
  function backdrop(C, S, lay, L) {
    const world = S.world, R0 = S.R0, T = W3.T();
    const env = C.env;
    const far = lay.farZ || -150;
    if (env === 'forest' || (env === 'snow' && !/ladoga/.test(C.cap)) || (env === 'mountains' && C.snowy && false)) {
      const kind = 'conifer';
      const snags = /hürtgen|hurtgen/.test(C.cap) ? 0.22 : 0.04;
      // the forest edge and the forest beyond it
      W3.trees(world, { kind, snow: C.snowy, count: env === 'forest' ? 1600 : 900, seed: C.seed, x0: -450, x1: 450, z0: -480, z1: lay.forestEdge || -70, scale: 1.55, density: env === 'forest' ? 0.85 : 0.5, pine: C.snowy ? 0.05 : 0.1, snags, avoid: lay.treeAvoid });
      // trees framing the shot close to the camera
      if (lay.nearTrees !== false) W3.trees(world, { kind, snow: C.snowy, count: env === 'forest' ? 90 : 40, seed: C.seed + 3, x0: -90, x1: 90, z0: -60, z1: 8, avoid: lay.treeAvoid || ((x, z) => Math.abs(x) < 26), scale: 1.6, pine: 0.05, snags });
      if (C.month >= 10 || C.month <= 4) W3.trees(world, { kind: 'broadleaf', bare: true, count: 120, seed: C.seed + 7, x0: -450, x1: 450, z0: -420, z1: lay.forestEdge || -80, scale: 1.3, density: 0.5, avoid: lay.treeAvoid });
    } else if (env === 'plains' || env === 'river' || (env === 'steppe' && !/kursk|orel|belgorod/.test(C.cap))) {
      // a tree line, copses and a village on fire
      const bare = C.month >= 11 || C.month <= 3;
      W3.trees(world, { kind: 'broadleaf', bare, count: 260, seed: C.seed, x0: -700, x1: 700, z0: -520, z1: far - 40, scale: 1.4, density: 0.55, avoid: lay.treeAvoid });
      W3.trees(world, { kind: 'conifer', count: 90, seed: C.seed + 4, x0: -700, x1: 700, z0: -600, z1: far - 120, scale: 1.4, density: 0.5, pine: 0.4 });
      village(C, S, far - 90, 5);
    } else if (env === 'steppe') {
      W3.trees(world, { kind: 'broadleaf', count: 60, seed: C.seed, x0: -900, x1: 900, z0: -700, z1: -260, scale: 1.3, density: 0.45 });
      village(C, S, -320, 4);
    } else if (env === 'snow') {
      // the frozen lake: a far shore of dark forest
      W3.trees(world, { kind: 'conifer', snow: true, count: 500, seed: C.seed, x0: -1200, x1: 1200, z0: -900, z1: -700, scale: 1.6, density: 0.8 });
    } else if (env === 'jungle') {
      W3.trees(world, { kind: 'broadleaf', jungle: true, count: 700, seed: C.seed, x0: -450, x1: 450, z0: -420, z1: lay.forestEdge || -60, scale: 1.25, density: 0.8, avoid: lay.treeAvoid });
      W3.trees(world, { kind: 'palm', count: 260, seed: C.seed + 2, x0: -450, x1: 450, z0: -380, z1: lay.forestEdge || -50, scale: 1.1, density: 0.6, damaged: /kohima/.test(C.cap) ? 0.5 : 0.15, avoid: lay.treeAvoid });
      if (lay.nearTrees !== false) W3.trees(world, { kind: /kohima/.test(C.cap) ? 'conifer' : 'palm', snags: /kohima/.test(C.cap) ? 0.8 : 0, pine: 0, count: 40, seed: C.seed + 5, x0: -80, x1: 80, z0: -50, z1: 6, avoid: lay.treeAvoid || ((x, z) => Math.abs(x) < 24), scale: 1.1, damaged: 0.3 });
    } else if (env === 'mountains') {
      mountainsFor(C, S, L);
    } else if (env === 'desert') {
      // nothing on the horizon but heat haze, telegraph poles and burning wrecks
      const poles = [];
      for (let i = 0; i < 16; i++) poles.push([-300 + i * 45, -140 - i * 2]);
      telegraph(world, poles);
    }
    if (env === 'snow' && /stalingrad/.test(C.cap)) {
      // the ruined city on the horizon
      W3.ruinSkyline(world, { seed: C.seed, z0: -420, z1: -700, n: 40, chimneys: 3, color: '#2e2c2a' });
    }
  }
  function village(C, S, z, n) {
    const world = S.world, R0 = S.R0;
    const burning = !C.snowy || C.night;
    for (let i = 0; i < n; i++) {
      const x = -260 + R0() * 520, zz = z - R0() * 90;
      const sh = W3.ruinShell({ w: 8 + R0() * 6, d: 7 + R0() * 4, floors: 1, fh: 3.2, gh: 3.2, dmg: 0.5 + R0() * 0.5, mat: 'plaster', tint: C.env === 'steppe' ? '#b0a48c' : '#9a948a', parapet: 0.2 }, C.seed + i);
      const M = world.ruinM || (world.ruinM = W3.ruinMaterials());
      const mtx = new (W3.T().Matrix4)().makeRotationY(R0() * 3).setPosition(x, world.height(x, zz) - 0.2, zz);
      addShell(world, sh, mtx, M);
      if (burning && R0() < 0.7) {
        S.fires = S.fires || [];
        S.smokes = S.smokes || [];
        // a house burning out: a broad, low, red fire, seen through smoke from far away
        S.fires.push({ x, y: world.height(x, zz) + 0.6, z: zz, size: 3 + R0() * 2.5, inten: 0.45, wide: 2.4, warm: 0.8 });
        S.smokes.push({ x, y: world.height(x, zz) + 5, z: zz, size: 14, rise: 140, lit: C.night ? 1 : 0.5, dark: 0.03, alpha: 0.85, life: 16 });
      }
    }
  }
  function addShell(world, sh, mtx, M) {
    const T = W3.T();
    for (const k of ['brick', 'plaster', 'concrete', 'stone', 'wood', 'steel']) {
      if (!sh[k].length) continue;
      const g = W3.mergeGeos(sh[k].map((q) => q.applyMatrix4(mtx)));
      const m = new T.Mesh(g, M[k]);
      m.castShadow = m.receiveShadow = true;
      world.scene.add(m);
    }
  }
  function telegraph(world, pts) {
    const T = W3.T();
    const parts = [];
    let prev = null;
    const P = [];
    for (const [x, z] of pts) {
      const y = world.height(x, z);
      const pole = new T.CylinderGeometry(0.1, 0.13, 7, 5);
      pole.translate(x, y + 3.3, z);
      pole.rotateZ(0);
      parts.push(pole);
      const bar = new T.BoxGeometry(1.4, 0.1, 0.1);
      bar.translate(x, y + 6.5, z);
      parts.push(bar);
      if (prev) for (const o of [-0.6, 0.6]) {
        for (let k = 0; k < 6; k++) {
          const t0 = k / 6, t1 = (k + 1) / 6;
          const s0 = Math.sin(Math.PI * t0) * 0.5, s1 = Math.sin(Math.PI * t1) * 0.5;
          P.push(lerp(prev[0], x, t0) + o, lerp(prev[1], y + 6.55, t0) - s0, lerp(prev[2], z, t0), lerp(prev[0], x, t1) + o, lerp(prev[1], y + 6.55, t1) - s1, lerp(prev[2], z, t1));
        }
      }
      prev = [x, y + 6.55, z];
    }
    const m = new T.Mesh(W3.mergeColor(parts, () => '#2a241e'), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    m.castShadow = true;
    world.scene.add(m);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    world.scene.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: '#141210', transparent: true, opacity: 0.7 })));
  }
  function mountainsFor(C, S, L) {
    const world = S.world;
    const cassino = /cassino/.test(C.cap);
    const tunisia = /kasserine|tunisia/.test(C.cap);
    const albania = /korç|korc|albania/.test(C.cap);
    const epirus = /epirus/.test(C.cap);
    const o = { seed: (C.seed % 13) + 1, z0: -420, rise: 500, height: 520, haze: L.fog, hazeDensity: 0.00038, hazeMax: 0.8 };
    if (tunisia) Object.assign(o, { rock: '#a8987a', rock2: '#6e6048', veg: '#6a6246', vegAmt: 0.35, vegLine: 200, height: 380, haze: '#9a8466', z0: -300, rise: 380 });
    if (cassino) Object.assign(o, { rock: '#8a847a', rock2: '#56524c', veg: '#44463a', vegAmt: 0.6, vegLine: 300, height: 210, peaks: [{ x: 60, z: -2000, h: 400, r: 520, pow: 1.5 }], z0: -380, rise: 900, hazeDensity: 0.00026, hazeMax: 0.7 });
    if (albania) Object.assign(o, { snowLine: 260, snow: '#a8b0ba', height: 640, vegAmt: 0.3 });
    if (epirus) Object.assign(o, { snowLine: 560, height: 560, vegAmt: 0.6, veg: '#3e4232' });
    const mt = W3.mountains(world, o);
    // a nearer, lower ridge for depth on one side
    const o2 = Object.assign({}, o, { seed: o.seed + 7, z0: -230, z1: -900, x0: C.seed % 2 ? 60 : -1400, x1: C.seed % 2 ? 1400 : -60, height: o.height * 0.45, rise: 220, hazeDensity: o.hazeDensity * 0.7, peaks: [], segX: 160, segZ: 60 });
    W3.mountains(world, o2);
    if (cassino) {
      const mon = W3.monastery({ color: '#dcd4c4', len: 230, depth: 110, h: 28, ruined: true, seed: C.seed });
      const y = mt.userData.height(60, -2000);
      mon.position.set(60, y - 6, -2000);
      mon.rotation.y = 0.15;
      world.scene.add(mon);
      // smoke over the bombed abbey
      S.smokes = S.smokes || [];
      for (let i = 0; i < 3; i++) S.smokes.push({ x: 20 + i * 50, y: y + 22, z: -2000 + (i - 1) * 15, size: 30, rise: 300, lit: 0, dark: 0.2, alpha: 0.45, life: 24 });
    }
    // scattered boulders on the valley floor
    const T = W3.T();
    const R0 = S.R0;
    const bg = new T.DodecahedronGeometry(1, 1);
    const im = new T.InstancedMesh(bg, new T.MeshStandardMaterial({ color: tunisia ? '#8a7a60' : '#6a655e', roughness: 1, flatShading: true }), 90);
    const m4 = new T.Matrix4();
    for (let i = 0; i < 90; i++) {
      const x = -160 + R0() * 320, z = -30 - R0() * 260;
      const s = 0.5 + Math.pow(R0(), 3) * 4;
      m4.compose(new T.Vector3(x, world.height(x, z) + s * 0.2, z), new T.Quaternion().setFromEuler(new T.Euler(R0() * 3, R0() * 3, R0() * 3)), new T.Vector3(s * (1 + R0()), s * 0.7, s));
      im.setMatrixAt(i, m4);
    }
    im.castShadow = im.receiveShadow = true;
    world.scene.add(im);
    if (!tunisia) W3.trees(world, { kind: epirus || cassino ? 'broadleaf' : 'conifer', snow: C.snowy, bare: C.month >= 11 || C.month <= 3, count: 160, seed: C.seed + 9, x0: -500, x1: 500, z0: -420, z1: -120, scale: 1.2, density: 0.45 });
  }

  /* ---------------------------------------------------------------- the compositions */
  const camKeys = (world, keys, o = {}) => (t, c) => {
    const d = world.dur || 12;
    const u = clamp(t / d);
    let i = 0;
    while (i < keys.length - 2 && u > keys[i + 1].t) i++;
    const a = keys[i], b = keys[Math.min(keys.length - 1, i + 1)];
    const k = b.t > a.t ? sstep(a.t, b.t, u) : 0;
    const fl = world.flashAt ? world.flashAt(t) : 0;
    const hand = o.hand == null ? 1 : o.hand;
    const sx = (Math.sin(t * 1.3) * 0.05 + Math.sin(t * 2.9 + 1) * 0.02) * hand + (W3.hash(Math.floor(t * 24)) - 0.5) * fl * 0.5;
    const sy = (Math.sin(t * 0.9 + 2) * 0.035 + Math.sin(t * 3.7) * 0.012) * hand + (W3.hash(Math.floor(t * 24) + 7) - 0.5) * fl * 0.35;
    const px = lerp(a.p[0], b.p[0], k) + sx, pz = lerp(a.p[2], b.p[2], k);
    const lx = lerp(a.l[0], b.l[0], k), lz = lerp(a.l[2], b.l[2], k);
    // o.rel: heights are above the ground under the camera (and under the point looked at)
    const gy = o.rel && world.height ? world.height(px, pz) : 0, gl = o.rel && world.height ? world.height(lx, lz) : 0;
    c.position.set(px, lerp(a.p[1], b.p[1], k) + sy + gy, pz);
    c.lookAt(lx, lerp(a.l[1], b.l[1], k) + gl, lz);
    if (a.fov || b.fov) {
      c.fov = lerp(a.fov || 34, b.fov || a.fov || 34, k);
      c.updateProjectionMatrix();
    }
  };
  const PLANS = {
    /* across the field: the enemy line far off, units crossing the frame */
    lateral: {
      layout(C, S) {
        const dir = S.dir, R0 = S.R0;
        const lay = { farZ: -170, forestEdge: -95 };
        lay.cam = camKeys(S.world, [
          { t: 0, p: [-10 * dir, 1.55, 3], l: [4 * dir, 2.6, -70] },
          { t: 1, p: [2 * dir, 1.7, 1], l: [14 * dir, 2.8, -70] },
        ]);
        lay.fgCrater = { x: 3 * dir, z: -7, r: 3.2, d: 1.3 };
        lay.wire = [{ pts: Array.from({ length: 9 }, (_, i) => [-26 + i * 6 + R0() * 1.5, -13 - R0() * 1.2]), coil: C.env !== 'desert' || R0() < 0.5 }];
        lay.ruts = C.units.includes('tanks') ? [{ pts: [[-160, -46], [0, -44], [160, -47]] }, { pts: [[-160, -64], [0, -62], [160, -66]] }] : [];
        lay.infantry = { n: 36, x0: -70, x1: 50, z0: -26, z1: -70, heading: dir > 0 ? Math.PI / 2 + 0.2 : -Math.PI / 2 - 0.2, dirX: dir, gait: C.p.action === 'charge' ? 'run' : 'advance' };
        lay.tanks = C.units.includes('tanks') ? [0, 1, 2, 3].map((i) => ({ x: -80 * dir + i * 36 * dir + (R0() - 0.5) * 8, z: -45 - (i % 2) * 18, hd: dir > 0 ? Math.PI / 2 : -Math.PI / 2, speed: 2.2 + R0() * 0.6 })) : [];
        lay.near = [
          { x: -5 * dir, z: -8.5, pose: 'kneel', hd: dir * (Math.PI / 2 + 0.45) },
          { x: 7 * dir, z: -9.5, pose: 'prone', hd: Math.PI },
        ];
        lay.enemyZ = -170;
        lay.blastArea = { x0: -120, x1: 120, z0: -40, z1: -170 };
        lay.nearArea = { x0: -60, x1: 60, z0: -95, z1: 2 };
        return lay;
      },
    },
    /* behind the advancing wave, looking where they are going */
    behind: {
      layout(C, S) {
        const R0 = S.R0;
        const side = C.seed % 2 ? 1 : -1;
        const lay = { farZ: -190, forestEdge: C.env === 'forest' ? -120 : -150 };
        lay.cam = camKeys(S.world, [
          { t: 0, p: [side * 4, 1.9, 6], l: [side * -2, 3.2, -80] },
          { t: 1, p: [side * 2.5, 1.8, -3], l: [side * -3, 3.4, -90] },
        ]);
        lay.treeAvoid = C.env === 'forest' || C.env === 'snow' ? (x, z) => Math.abs(x + z * 0.05) < 22 + Math.max(0, -z - 60) * 0.3 : null;
        lay.roads = C.env === 'forest' ? [{ pts: [[0, 20], [-4, -120], [-14, -400]], w: 8 }] : [];
        lay.ruts = C.units.includes('tanks') ? [{ pts: [[-12, 20], [-14, -80], [-20, -300]] }, { pts: [[14, 20], [16, -80], [26, -300]] }] : [];
        lay.infantry = { n: 44, x0: -34, x1: 34, z0: -6, z1: -60, heading: Math.PI, gait: C.p.action === 'charge' || R0() < 0.4 ? 'run' : 'advance', away: true };
        lay.tanks = C.units.includes('tanks') ? [{ x: -12, z: -22, hd: Math.PI + 0.03, speed: 2.4 }, { x: 15, z: -44, hd: Math.PI - 0.05, speed: 2.1 }, { x: -24, z: -70, hd: Math.PI + 0.06, speed: 2.2 }] : [];
        lay.near = [
          { x: side * -5, z: 1.5, pose: 'run', hd: Math.PI + 0.1, speed: 2.6 },
          { x: side * 6.5, z: -2, pose: 'advance', hd: Math.PI - 0.1, speed: 1.4 },
        ];
        lay.enemyZ = -150;
        lay.incoming = true;
        lay.blastArea = { x0: -90, x1: 90, z0: -30, z1: -180 };
        lay.nearArea = { x0: -55, x1: 55, z0: -90, z1: 10 };
        lay.craterArea = { x0: -90, x1: 90, z0: -140, z1: 2 };
        return lay;
      },
    },
    /* in the defenders' trench: the enemy comes toward us */
    defense: {
      layout(C, S) {
        const R0 = S.R0;
        const lay = { farZ: -200, forestEdge: C.env === 'jungle' ? -120 : -160 };
        const zt = -3.2;
        // behind the men on the fire step, looking over their helmets and the parapet
        // (heights above the top of the sandbags in front, wherever the ground lies)
        const cam0 = camKeys(S.world, [
          { t: 0, p: [-1.2, 0.95, 2.4], l: [3, -4.5, -80] },
          { t: 1, p: [0.4, 1.0, 2.0], l: [5, -4.3, -80] },
        ], { hand: 0.7 });
        lay.cam = (t, c) => {
          cam0(t, c);
          c.position.y += S.world.height(c.position.x, zt - 1.2) + 0.6;
        };
        lay.trenches = [{ pts: [[-60, zt + 1], [-30, zt - 1], [-14, zt + 0.6], [-4, zt], [8, zt + 0.8], [22, zt - 0.5], [60, zt + 1]], w: 1.4, d: 1.7 }];
        lay.sandbags = { z: zt - 1.2, x0: -7, x1: 11 };
        lay.wire = [{ pts: Array.from({ length: 12 }, (_, i) => [-40 + i * 7 + R0() * 2, -22 - R0() * 2]), coil: true }, { pts: Array.from({ length: 10 }, (_, i) => [-50 + i * 10 + R0() * 2, -40 - R0() * 3]), coil: false, strands: 3 }];
        lay.infantry = { n: 40, x0: -90, x1: 90, z0: -70, z1: -160, heading: 0, gait: 'advance', toward: true };
        lay.tanks = C.units.includes('tanks') || /kursk|tobruk|alamein/.test(C.cap) ? [0, 1, 2].map((i) => ({ x: -50 + i * 45 + (R0() - 0.5) * 10, z: -95 - (i % 2) * 30, hd: (R0() - 0.5) * 0.4, speed: 1.8 })) : [];
        // on the fire step, firing obliquely along the front (seen in profile, not from behind)
        lay.near = [
          { x: -2.4, z: zt + 0.1, pose: 'stand', hd: Math.PI + 0.25, y: 1.3 },
          { x: 2.2, z: zt + 0.4, pose: 'stand', hd: Math.PI - 0.35, y: 1.3 },
          { x: 7.5, z: zt + 0.6, pose: 'aim', hd: Math.PI - 1.0, y: 1.4 },
          { x: -8.5, z: zt + 0.3, pose: 'aim', hd: Math.PI + 1.0, y: 1.4 },
        ];
        lay.defenders = true;
        lay.enemyZ = -120;
        lay.outgoing = true;
        lay.blastArea = { x0: -110, x1: 110, z0: -40, z1: -200 };
        lay.nearArea = { x0: -55, x1: 55, z0: -95, z1: 4 };
        lay.craterArea = { x0: -110, x1: 110, z0: -180, z1: -14 };
        lay.avoid = (x, z) => Math.abs(z - zt) < 3;
        // a finer ground mesh around the trench
        lay.field = { cz: -12 };
        return lay;
      },
    },
    /* a road: a column moving along it, or what is left of one */
    column: {
      layout(C, S) {
        const R0 = S.R0, dir = S.dir;
        const lay = { farZ: -200, forestEdge: -40 };
        const road = [[-230 * dir, -170], [-40 * dir, -46], [30 * dir, -13], [140 * dir, 12]];
        lay.roads = [{ pts: road, w: 7.5 }];
        lay.treeAvoid = (x, z) => {
          let d = 1e9;
          for (let i = 0; i < road.length - 1; i++) {
            const [ax, az] = road[i], [bx, bz] = road[i + 1];
            const dx = bx - ax, dz = bz - az;
            const tt = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
            d = Math.min(d, Math.hypot(ax + dx * tt - x, az + dz * tt - z));
          }
          return d < 16;
        };
        lay.road = road;
        // low at the roadside: the column comes out of the distance and passes close by
        lay.cam = camKeys(S.world, [
          { t: 0, p: [22 * dir, 1.5, 2.5], l: [-30 * dir, 2.0, -50] },
          { t: 1, p: [19 * dir, 1.55, 0.5], l: [-34 * dir, 2.2, -52] },
        ], { rel: true });
        // the fine part of the ground mesh where the camera stands
        lay.field = { cx: 10 * dir, cz: -16 };
        lay.ruts = [{ pts: road, gauge: 1.2 }];
        lay.column = true;
        lay.wrecked = /destroy|motti|pocket|falaise|collapse|retreat|raate|suomussalmi/.test(C.cap);
        lay.near = [{ x: 12.5 * dir, z: -10.5, pose: 'stand', hd: Math.PI - 0.9 * dir }];
        lay.enemyZ = -200;
        lay.blastArea = { x0: -160, x1: 160, z0: -60, z1: -220 };
        lay.nearArea = { x0: -60, x1: 60, z0: -95, z1: 4 };
        lay.craterArea = { x0: -120, x1: 120, z0: -160, z1: 0 };
        return lay;
      },
    },
    /* a river under fire: boats pushing off, the far bank burning */
    crossing: {
      layout(C, S) {
        const R0 = S.R0;
        const lay = { farZ: -170, forestEdge: -150 };
        const rz = -62;
        lay.river = { z: rz, w: 46 };
        lay.base = (x, z) => {
          const d = Math.abs(z - rz);
          const bank = d < 23 ? -2.6 : -2.6 + Math.min(1, (d - 23) / 9) * 3.2;
          return bank + (W3.fbm(x * 0.02 + 3, z * 0.02, 4) - 0.5) * 1.6 * Math.min(1, Math.max(0, (d - 26) / 20)) + (z < rz ? Math.max(0, -z + rz - 40) * 0.05 : 0);
        };
        lay.cam = camKeys(S.world, [
          { t: 0, p: [-3, 2.4, -22], l: [4, 1.2, -100] },
          { t: 1, p: [0, 2.3, -25], l: [6, 1.4, -100] },
        ]);
        lay.boats = true;
        lay.near = [
          { x: -4.5, z: -28.5, pose: 'prone', hd: Math.PI + 0.1 },
          { x: 6, z: -29.5, pose: 'kneel', hd: Math.PI - 1.2 },
        ];
        lay.infantry = { n: 22, x0: -45, x1: 45, z0: -26, z1: -36, heading: Math.PI, gait: 'advance', away: true, slow: true };
        lay.tanks = C.units.includes('tanks') ? [{ x: -30, z: -18, hd: Math.PI, speed: 0.4 }, { x: 34, z: -14, hd: Math.PI + 0.2, speed: 0.3 }] : [];
        lay.enemyZ = -130;
        lay.incoming = true;
        lay.blastArea = { x0: -120, x1: 120, z0: -100, z1: -180 };
        lay.nearArea = { x0: -60, x1: 60, z0: -40, z1: 4 };
        lay.craterArea = { x0: -120, x1: 120, z0: -38, z1: -2 };
        lay.farTown = /sedan|brest/.test(C.cap);
        lay.fortress = /brest/.test(C.cap);
        lay.avoid = (x, z) => Math.abs(z - rz) < 26;
        lay.treeAvoid = (x, z) => z > -95;
        return lay;
      },
    },
    /* the bridge at Remagen: a steel arch over the river, men and tanks crossing */
    bridge: {
      layout(C, S) {
        const lay = PLANS.crossing.layout(C, S);
        lay.boats = false;
        lay.bridgeAt = { x: 20, z: -62 };
        lay.cam = camKeys(S.world, [
          { t: 0, p: [-28, 3.2, 12], l: [12, 6, -70] },
          { t: 1, p: [-24, 3.0, 8], l: [16, 6.5, -70] },
        ]);
        lay.infantry = { n: 26, x0: 14, x1: 26, z0: -26, z1: -110, heading: Math.PI, gait: 'advance', away: true, onBridge: true };
        lay.tanks = [{ x: 20, z: -20, hd: Math.PI, speed: 1.4 }];
        lay.near = [{ x: -18, z: 2, pose: 'stand', hd: Math.PI - 0.6 }];
        lay.farTown = true;
        return lay;
      },
    },
    /* night barrage: a thousand guns behind us, the infantry walks into the smoke */
    barrage: {
      layout(C, S) {
        const lay = PLANS.behind.layout(C, S);
        lay.barrage = true;
        lay.tanks = [];
        lay.infantry.gait = 'advance';
        lay.infantry.n = 40;
        return lay;
      },
    },
    /* a street of ruins */
    street: {
      layout(C, S) {
        const R0 = S.R0;
        const style = /ortona/.test(C.cap) ? 'italian' : /arnhem/.test(C.cap) ? 'dutch' : /berlin/.test(C.cap) ? 'german' : /tractor|factory|plant/.test(C.cap) ? 'factory' : 'soviet';
        const width = style === 'italian' ? 13 : style === 'dutch' ? 17 : style === 'german' ? 26 : 22;
        const lay = { farZ: -300, style, width };
        const res = W3.ruinedStreet(S.world, { seed: C.seed, style: style === 'factory' ? 'factory' : style, width, z0: 14, z1: -230, dmg: style === 'dutch' ? 0.55 : 0.75, cross: -80 - (C.seed % 3) * 12, skylineChimneys: style === 'factory' ? 6 : style === 'soviet' ? 2 : 0 });
        S.street = res;
        lay.mounds = res.mounds.map((m) => ({ x: m.x, z: m.z, r: m.r, h: m.h * 0.6 }));
        lay.roads = [{ pts: [[0, 30], [0, -400]], w: width * 0.42 }];
        lay.craters = [];
        for (let i = 0; i < 8; i++) lay.craters.push({ x: (R0() - 0.5) * width * 0.6, z: -12 - R0() * 150, r: 1.5 + R0() * 2.2, d: 0.8, water: C.weather === 'rain' && R0() < 0.6 });
        const sx = (C.seed % 2 ? 1 : -1) * width * 0.18;
        lay.cam = camKeys(S.world, [
          { t: 0, p: [sx, 2.1, 6], l: [-sx * 0.4, 5.5, -80] },
          { t: 1, p: [sx * 0.8, 2.0, 1], l: [-sx * 0.6, 5.8, -85] },
        ]);
        lay.infantry = { n: 20, x0: -width * 0.35, x1: width * 0.35, z0: -18, z1: -70, heading: Math.PI, gait: 'advance', away: true, street: true };
        lay.tanks = C.units.includes('tanks') ? [{ x: -width * 0.12, z: -34, hd: Math.PI, speed: 0.9 }] : [];
        // covering the windows across the street: kneeling and aiming, seen in profile
        lay.near = [
          { x: sx * 1.6, z: -6, pose: 'kneel', hd: sx > 0 ? -Math.PI / 2 - 0.35 : Math.PI / 2 + 0.35, y: 0 },
          { x: -sx * 1.3, z: -9, pose: 'aim', hd: sx > 0 ? Math.PI / 2 + 0.5 : -Math.PI / 2 - 0.5 },
        ];
        lay.enemyZ = -140;
        lay.incoming = true;
        lay.blastArea = { x0: -width, x1: width, z0: -60, z1: -200 };
        lay.nearArea = { x0: -width * 0.5, x1: width * 0.5, z0: -120, z1: 4 };
        lay.after = (C2, S2) => W3.rubbleHeaps(S2.world, res.mounds.filter((m) => m.z > -170).map((m) => ({ x: m.x, z: m.z, r: m.r * 0.9, h: m.h * 0.45, n: m.n })));
        lay.nearTrees = false;
        return lay;
      },
    },
  };

  /* ---------------------------------------------------------------- soldiers, vehicles, guns */
  function palOf(army) {
    return PAL[army] || W3.ARMY[army] || W3.ARMY.de;
  }
  function bodyOf(army) {
    return army === 'gr' ? 'fr' : army;
  }
  function placeUnits(C, S, lay) {
    const world = S.world, R0 = S.R0, T = W3.T();
    S.shooters = [];
    S.tanks = [];
    const hgt = (x, z) => world.height(x, z);
    const inf = lay.infantry;
    const army = C.att;
    const pal = palOf(army);
    if (inf && W3.peopleReady() && (C.units.includes('infantry') || C.units.includes('horses') || C.units.includes('cavalry') || C.units.length <= 2)) {
      const hat = pal.helmet, hatCol = pal.helmetCol;
      const V = [
        { army: bodyOf(army), pal, pose: inf.gait, hat, hatCol, rifle: true },
        { army: bodyOf(army), pal, pose: 'run', hat, hatCol, rifle: true },
      ];
      const list = [];
      const n = Math.round(inf.n * 0.7);
      for (let i = 0; i < n; i++) {
        // loose groups rather than a line
        const g = Math.floor(i / 5);
        const gx = inf.x0 + ((g * 0.37 + W3.hash(C.seed + g * 3.3)) % 1) * (inf.x1 - inf.x0);
        const gz = inf.z0 + W3.hash(C.seed + g * 5.1) * (inf.z1 - inf.z0);
        let x = gx + (R0() - 0.5) * 9, z = gz + (R0() - 0.5) * 7;
        if (lay.river && Math.abs(z - lay.river.z) < 25) z = lay.river.z + 26 + R0() * 6;
        if (inf.onBridge) {
          x = 16 + R0() * 8;
          z = -20 - i * 3.2;
        }
        const heading = inf.heading + (R0() - 0.5) * 0.35;
        const run = R0() < (inf.gait === 'run' ? 1 : 0.2);
        const speed = inf.slow ? 0.5 : run ? 3.0 + R0() * 0.6 : 1.3 + R0() * 0.3;
        const x0 = x, z0 = z;
        list.push({
          x, z, heading, speed, phase: R0(), v: run ? 1 : 0, s: 0.95 + R0() * 0.1,
          fn: (t, out) => {
            const d = speed * t;
            out.x = x0 + Math.sin(heading) * d;
            out.z = z0 + Math.cos(heading) * d;
            out.y = inf.onBridge ? S.bridgeY || 0 : hgt(out.x, out.z) - 0.02;
            out.heading = heading;
          },
        });
        if (R0() < 0.22) S.shooters.push({ at: (t) => [x0 + Math.sin(heading) * speed * t + Math.sin(heading) * 0.9, hgt(x0 + Math.sin(heading) * speed * t, z0 + Math.cos(heading) * speed * t) + 1.35, z0 + Math.cos(heading) * speed * t + Math.cos(heading) * 0.9], rate: 1.2 + R0(), duty: 0.35, size: 0.8, phase: R0() * 5, seed: i, lightW: 0.5 });
      }
      const camZ = 0;
      W3.walkers(world, V, list.filter((q) => Math.abs(q.z - camZ) < 30), { shadows: true, frames: 6 });
      W3.walkers(world, V, list.filter((q) => Math.abs(q.z - camZ) >= 30), { shadows: false, frames: 6 });
      // the fallen
      const fallen = [];
      for (let i = 0; i < (lay.column ? 7 : 4); i++) {
        const x = inf.x0 + R0() * (inf.x1 - inf.x0), z = inf.z0 + R0() * (inf.z1 - inf.z0) * 1.4;
        if (lay.river && Math.abs(z - lay.river.z) < 25) continue;
        fallen.push({ x, y: hgt(x, z) + 0.02, z, heading: R0() * 6.28, v: 0 });
      }
      if (fallen.length) W3.crowd(world, [{ army: bodyOf(C.def), pal: palOf(C.def), pose: 'fallen', t: 0.3, hat: palOf(C.def).helmet, hatCol: palOf(C.def).helmetCol }], fallen, { shadows: true });
    } else if (inf && !W3.peopleReady()) {
      const list = [];
      for (let i = 0; i < 26; i++) list.push({ x: inf.x0 + R0() * (inf.x1 - inf.x0), z: inf.z0 + R0() * (inf.z1 - inf.z0), dir: Math.sin(inf.heading) >= 0 ? 1 : -1, speed: 1.4, phase: R0(), scale: 1 });
      W3.soldiers(world, TROOP[C.p.side] || 'soldier_de', 'march', list, { rim: '#ffa060' });
    }
    // soldiers near the camera: full figures with rifles
    if (lay.near && W3.peopleReady()) {
      const nearArmy = lay.defenders ? C.def : army;
      const npal = palOf(nearArmy);
      const list = lay.near.map((q, i) => ({ x: q.x, z: q.z, heading: q.hd, speed: q.speed || 0, phase: R0(), pose: q.pose, y: q.y || 0, scale: 1 }));
      W3.people(world, bodyOf(nearArmy), 'stand', list, { pal: npal });
      for (const q of lay.near)
        if (q.pose === 'aim' || q.pose === 'kneel' || q.pose === 'prone') {
          const up = q.pose === 'aim' ? 1.45 : q.pose === 'kneel' ? 1.0 : 0.35;
          const x = q.x + Math.sin(q.hd) * 1.1, z = q.z + Math.cos(q.hd) * 1.1;
          S.shooters.push({ x, y: hgt(q.x, q.z) + up + (q.y || 0), z, rate: 0.9 + R0() * 0.6, duty: 0.5, size: 1.1, phase: R0() * 3, seed: 90 + x, fwd: [Math.sin(q.hd) * 3, 0.8, Math.cos(q.hd) * 3], lightW: 0.07 });
        }
    }
    // sandbags along the trench
    if (lay.sandbags) {
      const sb = new T.CapsuleGeometry(0.28, 0.55, 3, 8);
      sb.rotateZ(Math.PI / 2);
      sb.scale(1, 0.62, 1);
      const n = Math.floor((lay.sandbags.x1 - lay.sandbags.x0) / 0.8) * 2 + 4;
      const im = new T.InstancedMesh(sb, new T.MeshStandardMaterial({ color: C.env === 'desert' ? '#8a7a5a' : C.snowy ? '#8a8a84' : '#5a5040', roughness: 1 }), n);
      const m4 = new T.Matrix4();
      const cc = new T.Color();
      let k = 0;
      // bags of uneven fill, laid by hand: a little crooked, some darker with wet or dirt
      for (let row = 0; row < 2; row++)
        for (let x = lay.sandbags.x0 + (row % 2) * 0.4; x < lay.sandbags.x1 && k < n; x += 0.8 + W3.hash(x * 7.3 + row) * 0.08) {
          const h1 = W3.hash(x * 3.1 + row * 1.7), h2 = W3.hash(x * 5.3 + row * 2.9);
          const z = lay.sandbags.z + (h1 - 0.5) * 0.14 - row * 0.05;
          const sc = 0.9 + h2 * 0.2;
          m4.compose(new T.Vector3(x, hgt(x, z) + 0.1 + row * 0.28, z), new T.Quaternion().setFromEuler(new T.Euler((h2 - 0.5) * 0.12, (h1 - 0.5) * 0.3, (W3.hash(x * 9.1) - 0.5) * 0.14)), new T.Vector3(sc, 0.85 + h1 * 0.3, 0.9 + h2 * 0.25));
          im.setMatrixAt(k, m4);
          const v = 0.7 + W3.hash(x * 11.7 + row) * 0.45;
          im.setColorAt(k++, cc.setRGB(v, v * 0.97, v * 0.92));
        }
      im.count = k;
      im.castShadow = im.receiveShadow = true;
      world.scene.add(im);
    }
    // tanks
    const ttype = tankFor(army, C.year);
    const tcol = tankCol(army, C.env === 'snow' || C.snowy ? 'snow' : C.env, C.year);
    for (const q of lay.tanks || []) {
      const tk = W3.tank(ttype, tcol);
      tk.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
      world.scene.add(tk);
      const v = { obj: tk, x0: q.x, z0: q.z, hd: q.hd, speed: q.speed, fireT: 1.5 + R0() * 3, fireEvery: 3.5 + R0() * 2 };
      S.tanks.push(v);
    }
    // a column on the road: trucks, tanks, wrecks
    if (lay.column && lay.road) {
      const road = lay.road;
      const along = (s) => {
        // point at arc length s along the road polyline
        let acc = 0;
        for (let i = 0; i < road.length - 1; i++) {
          const [ax, az] = road[i], [bx, bz] = road[i + 1];
          const l = Math.hypot(bx - ax, bz - az);
          if (s <= acc + l || i === road.length - 2) {
            const k = clamp((s - acc) / l, 0, 1.4);
            return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, hd: Math.atan2(bx - ax, bz - az) };
          }
          acc += l;
        }
        return { x: road[0][0], z: road[0][1], hd: 0 };
      };
      S.along = along;
      const colArmy = lay.wrecked ? C.def : army;
      const n = 7;
      for (let i = 0; i < n; i++) {
        const s0 = 150 + i * 20 + R0() * 5;
        const wreck = lay.wrecked && R0() < 0.75;
        const isTank = C.units.includes('tanks') && (i % 3 === 1);
        const obj = isTank ? W3.tank(tankFor(colArmy, C.year), wreck ? '#1e1c1a' : tankCol(colArmy, C.snowy ? 'snow' : C.env, C.year)) : W3.truck();
        obj.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
        if (wreck) obj.traverse((m) => m.isMesh && m.material && m.material.color && (m.material = m.material.clone(), m.material.color.multiplyScalar(0.35), m.material.roughness = 1));
        world.scene.add(obj);
        const speed = wreck ? 0 : C.night ? 1.2 : 2.6;
        S.tanks.push({ obj, along: true, s0, speed, wreck, jitter: (R0() - 0.5) * 0.4, fireT: 1e9 });
        if (wreck && R0() < 0.6) {
          const pt = along(s0);
          S.fires = S.fires || [];
          S.smokes = S.smokes || [];
          S.fires.push({ x: pt.x, y: hgt(pt.x, pt.z) + 1.3, z: pt.z, size: 2.2 + R0() * 1.4, inten: C.night ? 0.45 : 0.4, wide: 1.3, warm: 0.6 });
          S.smokes.push({ x: pt.x, y: hgt(pt.x, pt.z) + 3, z: pt.z, size: 6, rise: 80, lit: 0.9, dark: 0.03, alpha: 0.9, life: 11 });
        }
      }
      // men walking beside the column
      if (W3.peopleReady() && !lay.wrecked) {
        const V = [{ army: bodyOf(colArmy), pal: palOf(colArmy), pose: 'march', hat: palOf(colArmy).helmet, hatCol: palOf(colArmy).helmetCol, rifle: true }];
        const list = [];
        for (let i = 0; i < 18; i++) {
          const s0 = 165 + i * 7 + R0() * 3, side = i % 2 ? 1 : -1;
          list.push({ x: 0, z: 0, v: 0, phase: R0(), speed: 1, fn: (t, out) => { const q = along(s0 + t * (C.night ? 1.2 : 1.35)); out.x = q.x + Math.cos(q.hd) * side * 4.2; out.z = q.z - Math.sin(q.hd) * side * 4.2; out.y = hgt(out.x, out.z); out.heading = q.hd; } });
        }
        W3.walkers(world, V, list, { shadows: true });
      }
    }
    world.on((t) => {
      for (const v of S.tanks) {
        let x, z, hd;
        if (v.along) {
          const q = S.along(v.s0 + v.speed * t);
          x = q.x;
          z = q.z;
          hd = q.hd + (v.jitter || 0);
        } else {
          hd = v.hd;
          x = v.x0 + Math.sin(hd) * v.speed * t;
          z = v.z0 + Math.cos(hd) * v.speed * t;
        }
        const y = v.onBridge ? S.bridgeY : hgt(x, z);
        v.obj.position.set(x, y + 0.02, z);
        // tank forward is +x: yaw so +x points along the heading
        const yaw = hd - Math.PI / 2;
        const fx = Math.sin(hd), fz = Math.cos(hd);
        const hA = hgt(x + fx * 3, z + fz * 3), hB = hgt(x - fx * 3, z - fz * 3);
        const hL = hgt(x - fz * 1.5, z + fx * 1.5), hR = hgt(x + fz * 1.5, z - fx * 1.5);
        v.obj.rotation.set(0, 0, 0);
        v.obj.rotateY(yaw);
        v.obj.rotateZ(Math.atan2(hA - hB, 6));
        v.obj.rotateX(Math.atan2(hL - hR, 3) * 0.8);
        const tur = v.obj.userData.turret;
        if (tur) {
          const since = ((t - v.fireT) % v.fireEvery + v.fireEvery) % v.fireEvery;
          tur.rotation.y = Math.sin(t * 0.25 + v.x0) * 0.12;
          tur.position.x = (tur.userData.x0 == null ? (tur.userData.x0 = tur.position.x) : tur.userData.x0) - (t > v.fireT && since < 0.25 ? 0.18 * (1 - since / 0.25) : 0);
        }
        v.obj.updateMatrixWorld(true);
      }
    });
    // tank guns: flash and a puff at the muzzle when they fire
    const gunners = S.tanks.filter((v) => !v.wreck && v.fireT < 1e8);
    if (gunners.length) {
      const P = new T.Vector3();
      S.shooters.push(...gunners.map((v, i) => ({
        at: () => {
          const tur = v.obj.userData.turret;
          const mz = v.obj.userData.muzzle || [4.5, 0.5, 0];
          P.set(mz[0], mz[1], mz[2]);
          tur.localToWorld(P);
          return [P.x, P.y, P.z];
        },
        rate: 1 / v.fireEvery,
        phase: (-v.fireT / v.fireEvery) % 1 + 1,
        duty: 1,
        len: 0.035,
        size: 3.5,
        lightW: 0.6,
        seed: i,
      })));
    }
  }

  /* ---------------------------------------------------------------- fire, smoke, bursts, weather */
  function effects(C, S, lay, L, sunDir) {
    const world = S.world, R0 = S.R0, T = W3.T();
    const hgt = (x, z) => world.height(x, z);
    const fires = S.fires || [], smokes = S.smokes || [];
    const kind = S.groundKind === 'snow' ? 'snow' : S.groundKind === 'sand' ? 'sand' : S.groundKind === 'mud' ? 'mud' : S.groundKind === 'rubble' ? 'rubble' : 'earth';
    const A = lay.blastArea;
    // burning wrecks in the middle distance
    const nW = C.env === 'city' ? 1 : 2;
    for (let i = 0; i < nW; i++) {
      const x = (R0() - 0.5) * 160, z = -70 - R0() * 90;
      if (lay.river && Math.abs(z - lay.river.z) < 28) continue;
      if (lay.avoid && lay.avoid(x, z)) continue;
      const wr = W3.tank(tankFor(C.def, C.year), '#1a1a18');
      wr.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
      wr.position.set(x, hgt(x, z) - 0.25, z);
      wr.rotation.set((R0() - 0.5) * 0.12, R0() * 6.28, (R0() - 0.5) * 0.12);
      if (wr.userData.turret) wr.userData.turret.rotation.y = (R0() - 0.5) * 2;
      world.scene.add(wr);
      fires.push({ x, y: hgt(x, z) + 1.6, z, size: 2.2 + R0() * 1.2, inten: C.night ? 0.32 : 0.35, wide: 1.4, warm: 0.6 });
      smokes.push({ x, y: hgt(x, z) + 3, z, size: 6, rise: 90, lit: 0.9, dark: 0.025, alpha: 0.9, life: 11 });
    }
    // columns of smoke on the horizon
    for (let i = 0; i < 4; i++) {
      const x = -300 + i * 190 + R0() * 80, z = (lay.farZ || -180) - 60 - R0() * 180;
      // at night the smoke takes the moonlight and the glow of the fires; it must not read as ink
      smokes.push({ x, y: hgt(x, z) + 2, z, size: 30 + R0() * 16, rise: 150 + R0() * 80, lit: C.night ? 1.0 : C.time === 'day' ? 0.05 : 0.3, dark: C.night ? 0.075 : C.env === 'desert' ? 0.06 : 0.035, alpha: C.night ? 0.62 : 0.9, life: 22 });
      if (C.night || R0() < 0.5) fires.push({ x, y: hgt(x, z) - 0.6, z, size: 3.5 + R0() * 2, inten: C.night ? 0.2 : 0.12, wide: 3.2, warm: 1 });
    }
    if (C.env === 'city' && S.street) {
      for (const f of S.street.fires.slice(0, 6)) fires.push({ x: f.x, y: hgt(f.x, f.z) + f.y, z: f.z, size: f.size, inten: 1 });
      for (const s of S.street.smokes.slice(0, 5)) smokes.push({ x: s.x, y: s.y, z: s.z, size: 10, rise: 120, lit: C.night ? 1 : 0.4, dark: 0.03, alpha: 0.85, life: 16 });
      // fire in a few windows
      const wins = S.street.windows.filter((w) => w.z < -15 && w.z > -140 && w.y > 4);
      for (let i = 0; i < Math.min(wins.length, C.night ? 7 : 3); i++) {
        const w = wins[Math.floor(R0() * wins.length)];
        fires.push({ x: w.x + w.side * 0.8, y: w.y - w.h * 0.4, z: w.z, size: 1.2 + R0() * 0.8, inten: 1.1 });
      }
    }
    while (fires.length < 2) fires.push({ x: -250 + fires.length * 500, y: -2, z: -420, size: 5, inten: 0.6 });
    // in the streets the fires are the light: burning ground floors along the way
    if (C.env === 'city' && S.street) {
      const w = S.street.width || 20;
      for (const [zz, sd] of [[-24, -1], [-52, 1], [-88, -1]]) fires.push({ x: sd * (w * 0.5 - 1.2), y: hgt(sd * (w * 0.5 - 1.2), zz) + 0.4, z: zz, size: 2.6, inten: 1.1, near: true });
    }
    W3.fires(world, fires.sort((a, b) => (b.near ? 1 : 0) - (a.near ? 1 : 0)), { power: C.night ? 55 : 22, lights: 2, glow: 0.3, inOrder: C.env === 'city', fogFade: 0.75 });
    if (smokes.length) W3.smoke(world, smokes, { per: 28, wind: [2.5 * S.dir, 0, -1.2] });
    // drifting smoke and dust over the ground
    if (C.weather === 'smoke' || C.weather === 'dust' || C.env === 'city' || C.night) W3.haze(world, { count: 30, x0: -160, x1: 160, z0: A.z1, z1: A.z0 + 10, color: C.weather === 'dust' ? '#8a7a62' : C.night ? '#2a2a30' : '#5a5650', alpha: C.weather === 'dust' ? 0.3 : 0.22, size: 30, wind: 1.6 * S.dir });
    if (C.weather === 'fog') W3.haze(world, { count: 26, x0: -140, x1: 140, z0: -140, z1: -20, color: C.night ? '#20242a' : '#8a9096', alpha: 0.22, size: 34, wind: 0.6 });
    // shell bursts through the shot
    const booms = [];
    const nB = lay.barrage ? 16 : C.env === 'city' ? 6 : 8;
    const dur = C.dur || 10;
    for (let i = 0; i < nB; i++) {
      const x = A.x0 + R0() * (A.x1 - A.x0), z = A.z0 + R0() * (A.z1 - A.z0);
      if (lay.river && Math.abs(z - lay.river.z) < 22) continue;
      booms.push({ t: 0.4 + (i / nB) * (dur - 1) + R0() * 0.6, x, y: hgt(x, z), z, size: 5 + R0() * 6, kind });
    }
    if (lay.river) for (let i = 0; i < 4; i++) booms.push({ t: 1 + i * (dur / 4.5) + R0(), x: -60 + R0() * 120, y: 0, z: lay.river.z + (R0() - 0.5) * 30, size: 5, kind: 'water' });
    W3.blasts(world, booms, { power: C.night ? 40 : 5, wind: [2 * S.dir, 0, -0.5], glow: C.night ? 1 : 0.7, shade: C.night ? 0.3 : C.time === 'day' ? 1 : 0.75 });
    // small arms, tank guns and the barrage share one flash light
    // tracers: outgoing from the defenders, incoming at the attackers
    const tr = [];
    const nT = C.night ? 6 : C.env === 'city' ? 3 : 2;
    for (let i = 0; i < nT; i++) {
      const from = lay.outgoing ? [-12 + R0() * 24, 1.2, -3] : [(R0() - 0.5) * 200, 1.2 + R0() * 2, (lay.enemyZ || -150) - R0() * 40];
      const to = lay.outgoing ? [(R0() - 0.5) * 160, 0.5, -90 - R0() * 80] : [(R0() - 0.5) * 60, 1 + R0() * 2, -10 - R0() * 30];
      const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      const l = Math.hypot(d[0], d[1], d[2]);
      tr.push({ from, dir: [d[0] / l, d[1] / l, d[2] / l], speed: 260, rate: 7 + R0() * 5, burst: [0.8 + R0(), 1 + R0() * 2], phase: R0() * 4, color: C.att === 'de' || C.def === 'de' ? (i % 2 ? '#ffd070' : '#ff9a50') : i % 2 ? '#ff6a4a' : '#a0ff90', life: l / 260, len: 7, bright: C.night ? 3.5 : 5 });
    }
    if (tr.length) W3.streaks(world, tr);
    // night: flares hanging over the field, searchlights for the great barrage
    if (!C.night) world.scene.add(new T.PointLight('#ffffff', 0, 0, 2));
    if (C.night) {
      const fl = [];
      // in rain or under a jungle canopy the haze swallows a distant flare: one hangs close over the
      // near ground and all burn brighter, so the foreground is lit as well as the far field
      const murk = C.weather === 'rain' || C.env === 'jungle';
      for (let i = 0; i < 3; i++) fl.push({ t0: -3 + i * (dur / 2.6), x: -50 + R0() * 100, z: murk && i === 1 ? -18 - R0() * 10 : -45 - R0() * 55, y0: murk && i === 1 ? 38 : 62 + R0() * 18, fall: 2.2 });
      if (murk) fl.push({ t0: -12, x: -20 + R0() * 40, z: -22 - R0() * 12, y0: 58, fall: 1.6 });
      W3.flares(world, fl, { power: (S.groundKind === 'snow' ? 3500 : S.groundKind === 'sand' ? 4500 : 7000) * (murk ? 1.9 : 1), lights: 1, halo: 11, haloA: 0.22, core: 2.4, trail: true, fogFade: 0.55, wind: [1.4 * S.dir, 0, -0.4] });
    }
    if (lay.barrage) {
      W3.beams(world, [0, 1, 2, 3, 4].map((i) => ({ x: -160 + i * 80, y: 0, z: 60, az: 0.12 * (i - 2), el: 0.42 + 0.06 * (i % 2), sweep: 0.05, speed: 0.08, len: 1600, r: 30, phase: i })), { amount: 0.16, glow: false });
      // the gun line behind us lights the sky and the backs of the men
      for (let i = 0; i < 24; i++) S.shooters.push({ x: -300 + i * 26, y: 2, z: 60 + R0() * 40, rate: 0.8 + R0() * 0.5, duty: 0.8, size: 5, phase: R0() * 3, len: 0.12, seed: i, lightW: 4, fwd: [0, 14, 0] });
    }
    W3.muzzle(world, S.shooters.length ? S.shooters : [{ x: 0, y: -50, z: 0, duty: 0 }], { power: lay.barrage ? 260 : C.night ? 40 : C.time === 'day' ? 4 : 8 });
    // river, boats, far bank
    if (lay.river) river(C, S, lay, L, sunDir);
    // weather
    if (C.snowFall) W3.precip(world, { kind: 'snow', count: 2600, box: 70, wind: 1.5 });
    if (C.weather === 'rain' || (C.env === 'jungle' && C.weather !== 'dust')) W3.precip(world, { kind: 'rain', count: 2400, box: 60 });
  }

  function river(C, S, lay, L, sunDir) {
    const world = S.world, R0 = S.R0, T = W3.T();
    const rz = lay.river.z;
    W3.water(world, null, { rect: [0, rz, 3000, lay.river.w + 20], y: -1.4, flow: [0.3, 0], rain: C.weather === 'rain', deep: '#0a0c0c', sunDir, bright: C.night ? 0.8 : 1 });
    // reeds along the near bank
    W3.tufts(world, { seed: C.seed + 11, dry: C.month >= 10 || C.month <= 3, count: 700, x0: -140, x1: 140, z0: rz - 40, z1: rz - 22, density: 0.7, size: 1.2 });
    W3.tufts(world, { seed: C.seed + 12, dry: C.month >= 10 || C.month <= 3, count: 300, x0: -140, x1: 140, z0: rz + 20, z1: rz + 30, density: 0.7, size: 1.1, avoid: (x) => Math.abs(x) < 30 });
    if (lay.boats) {
      // assault boats pushing across, men crouched in them
      const boats = [];
      for (let i = 0; i < 5; i++) boats.push({ x: -50 + i * 24 + R0() * 8, z: rz + 14 - R0() * 6, speed: 0.9 + R0() * 0.5 });
      const bm = new T.MeshStandardMaterial({ color: '#34362c', roughness: 0.8 });
      // a flat-bottomed assault boat: the bow narrows and rakes up out of the water
      const bgeo = new T.BoxGeometry(5.2, 0.7, 1.7, 8, 1, 2);
      const bp = bgeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        let x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
        if (x > 1.1) {
          const k = (x - 1.1) / 1.5;
          z *= 1 - 0.6 * k;
          if (y < 0) y += 0.34 * k;
          else y += 0.06 * k;
        }
        if (x < -2.4) z *= 0.94;
        bp.setXYZ(i, x, y, z);
      }
      bgeo.computeVertexNormals();
      const crew = [];
      for (const b of boats) {
        const m = new T.Mesh(bgeo, bm);
        m.castShadow = true;
        world.scene.add(m);
        world.on((t) => {
          const z = b.z - b.speed * t;
          m.position.set(b.x, -1.2 + Math.sin(t * 1.3 + b.x) * 0.05, z);
          m.rotation.set(0, Math.PI / 2 + Math.sin(t * 0.6 + b.x) * 0.05, Math.sin(t * 1.1 + b.x) * 0.02);
        });
        for (let k = 0; k < 4; k++) crew.push({ b, dx: (k % 2 - 0.5) * 0.7, dz: -1.6 + k * 1.05 });
      }
      if (W3.peopleReady()) {
        const pal = palOf(C.att);
        W3.walkers(world, [{ army: bodyOf(C.att), pal, pose: 'kneel', hat: pal.helmet, hatCol: pal.helmetCol, rifle: true, still: true, t: 0.3 }], crew.map((c) => ({ x: 0, z: 0, v: 0, fn: (t, out) => { out.x = c.b.x + c.dx; out.z = c.b.z - c.b.speed * t + c.dz; out.y = -1.25; out.heading = Math.PI; out.moving = 0; } })), { shadows: true });
      }
    }
    // the far bank: a tree line, a town or a fortress
    if (lay.farTown || lay.fortress) {
      const M = world.ruinM || (world.ruinM = W3.ruinMaterials());
      for (let i = 0; i < (lay.fortress ? 5 : 9); i++) {
        const x = -220 + i * (lay.fortress ? 90 : 50) + R0() * 20, z = rz - 36 - R0() * 30;
        const sh = W3.ruinShell(lay.fortress ? { w: 70, d: 16, floors: 2, fh: 4, gh: 4.5, dmg: 0.55, mat: 'brick', brickTint: '#7a5040', arch: true, bay: 3.6, parapet: 1.5 } : { w: 10 + R0() * 10, d: 10, floors: 2 + Math.floor(R0() * 3), fh: 3.2, gh: 3.6, dmg: 0.4 + R0() * 0.4, mat: R0() < 0.5 ? 'plaster' : 'brick', tint: '#a8a092' }, C.seed + i * 7);
        const mtx = new T.Matrix4().makeRotationY((R0() - 0.5) * 0.2).setPosition(x, world.height(x, z) - 0.3, z);
        addShell(world, sh, mtx, M);
        if (R0() < 0.5) {
          S.extraFires = true;
        }
      }
    }
    if (lay.bridgeAt) bridge(C, S, lay);
  }
  /* a steel arch railway bridge with stone towers (Remagen) */
  function bridge(C, S, lay) {
    const world = S.world, T = W3.T();
    const bx = lay.bridgeAt.x, rz = lay.river.z;
    const steel = new T.MeshStandardMaterial({ color: '#2e302e', roughness: 0.7, metalness: 0.5 });
    const stone = world.ruinM ? world.ruinM.stone : new T.MeshStandardMaterial({ color: '#8a8478', roughness: 0.9 });
    const g = [];
    const zN = rz + 34, zF = rz - 60;
    const deckY = 5.2;
    S.bridgeY = deckY + 0.3;
    // deck and girders
    const deck = new T.BoxGeometry(9, 0.6, zN - zF);
    deck.translate(bx, deckY, (zN + zF) / 2);
    g.push(deck);
    for (const s of [-1, 1]) {
      const rail = new T.BoxGeometry(0.4, 1.4, zN - zF);
      rail.translate(bx + s * 4.3, deckY + 0.9, (zN + zF) / 2);
      g.push(rail);
      // the arch
      const n = 24;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI;
        const zc = (zN + zF) / 2, R = (zN - zF) / 2;
        const p0 = new T.Vector3(bx + s * 4.3, deckY + Math.sin(a0) * 18, zc + Math.cos(a0) * R);
        const p1 = new T.Vector3(bx + s * 4.3, deckY + Math.sin(a1) * 18, zc + Math.cos(a1) * R);
        const len = p0.distanceTo(p1);
        const b = new T.BoxGeometry(0.7, 0.9, len);
        b.lookAt(p1.clone().sub(p0));
        b.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
        g.push(b);
        if (i % 2 === 0) {
          const hgt = Math.sin(a0) * 18;
          const v = new T.BoxGeometry(0.25, hgt, 0.25);
          v.translate(bx + s * 4.3, deckY + hgt / 2, zc + Math.cos(a0) * R);
          g.push(v);
        }
      }
    }
    const bm = new T.Mesh(W3.mergeColor(g, () => '#ffffff'), steel);
    bm.castShadow = bm.receiveShadow = true;
    world.scene.add(bm);
    // towers at the near bank
    for (const s of [-1, 1]) {
      const tw = new T.Mesh(new T.BoxGeometry(5, 16, 6), stone);
      tw.position.set(bx + s * 7.5, 8, zN + 2);
      tw.castShadow = tw.receiveShadow = true;
      world.scene.add(tw);
      const roof = new T.Mesh(new T.ConeGeometry(4.2, 5, 4), new T.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.8 }));
      roof.rotation.y = Math.PI / 4;
      roof.position.set(bx + s * 7.5, 18.5, zN + 2);
      world.scene.add(roof);
    }
    // an approach embankment
    const emb = new T.Mesh(new T.BoxGeometry(12, deckY, 60), new T.MeshStandardMaterial({ color: '#4a463e', roughness: 1 }));
    emb.position.set(bx, deckY / 2 - 0.3, zN + 30);
    emb.receiveShadow = true;
    world.scene.add(emb);
    for (const v of S.tanks) v.onBridge = true;
  }

  K.battle = function (scene, film) {
    return use3D() ? battle3d(scene, film) : flat.battle(scene, film);
  };
  NF.KITS3D.battle = battle3d;
  NF.KITS3D.lib = { lookFor, gradeFor, camKeys, palOf, bodyOf, tankFor, tankCol, addShell, telegraph };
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
  /* From the surf, or along the sand: the beach as the men saw it — landing craft grounding with
     their ramps down, men wading waist-deep toward obstacles, the bluff, the cliffs or the palms
     where the fire comes from, smoke rolling along the waterline. Quiet landings are shot along the
     beach with the fleet on the horizon. */
  const BEACH = {
    normandy: { kind: 'beach', sand: ['#7e7462', '#6a6052', '#3e362c'], profile: 'bluff', bluff: 28, army: 'us', obstacles: 'hedgehog', sky: 'overcast', bunkers: 4, shingle: true, grass: '#4c5238' },
    dieppe: { kind: 'rock', sand: ['#76726a', '#625e58', '#3a3632'], profile: 'shingle', bluff: 6, army: 'uk', obstacles: 'wire', sky: 'dawn', town: true, cliffs: true, tanks: true, bunkers: 3 },
    'north-africa': { kind: 'beach', sand: ['#a48e6a', '#8e7a5c', '#5e5040'], profile: 'dunes', bluff: 6, army: 'us', obstacles: 'none', palms: 0.3, houses: 'white', sky: 'dawn' },
    sicily: { kind: 'beach', sand: ['#9e8866', '#887456', '#5a4c3c'], profile: 'dunes', bluff: 9, army: 'us', obstacles: 'none', houses: 'med', sky: 'dawn', hills: true, bunkers: 1, grass: '#6e6648' },
    salerno: { kind: 'beach', sand: ['#927e60', '#7a6a52', '#4e4436'], profile: 'dunes', bluff: 7, army: 'us', obstacles: 'wire', houses: 'med', sky: 'dawn', mountains: true, bunkers: 2, grass: '#6a6446' },
    anzio: { kind: 'beach', sand: ['#8e7e64', '#766852', '#4a4034'], profile: 'dunes', bluff: 5, army: 'uk', obstacles: 'none', sky: 'overcast', pines: true, grass: '#5a5e44' },
    atoll: { kind: 'beach', sand: ['#aaa08a', '#948a76', '#5e5646'], profile: 'flat', bluff: 2.5, army: 'us', obstacles: 'logs', palms: 1, sky: 'tropic', reef: true, seawall: true, lvt: true, bunkers: 2 },
    volcanic: { kind: 'sand', sand: ['#343230', '#262422', '#141210'], profile: 'terraces', bluff: 10, army: 'us', obstacles: 'none', sky: 'overcast', volcano: true, lvt: true, bunkers: 2 },
    'jungle-coast': { kind: 'beach', sand: ['#8a806a', '#766c58', '#4a4236'], profile: 'flat', bluff: 3, army: 'us', obstacles: 'none', palms: 1, jungle: true, sky: 'tropic' },
  };
  function landing3d(scene, film) {
    const lib = NF.KITS3D.lib;
    const p = scene.params || {};
    const beachK = BEACH[p.beach] ? p.beach : 'normandy';
    const B = BEACH[beachK];
    const time = p.time || 'dawn';
    const txt = JSON.stringify([scene.caption || '', (scene.lines || []).map((l) => l.en)]).toLowerCase();
    const army = beachK === 'normandy' ? 'us' : /british|canad|commonwealth|dieppe/.test(txt) ? 'uk' : B.army;
    const quiet = /unopposed|silent|surprised|flee/.test(txt);
    const heavy = !quiet && /cut down|dead|wade hundreds|tunnels|waiting|storm|counter-attack|casualties/.test(txt);
    const macarthur = /macarthur wades/.test(txt);
    const month = +((film.id || '').slice(5, 7)) || 6;
    const seed = NF.seedOf(film.id + beachK + time + txt);
    const key = 'landing|' + film.id + '|' + seed;
    const env = beachK === 'atoll' || beachK === 'jungle-coast' ? 'jungle' : beachK === 'north-africa' ? 'desert' : 'plains';
    const weather = heavy ? 'smoke' : '';
    const L0 = lib.lookFor(env, time, weather, month);
    if (B.sky === 'overcast' && time !== 'night') {
      // the sun is behind the cloud: a soft key, most of the light from the sky
      Object.assign(L0, { sky: 'overcast', key: time === 'dawn' ? '#e8c8a8' : '#d8dce2', keyI: time === 'dawn' ? 1.25 : 1.3, hemiS: '#8a929c', hemi: 1.75, fog: time === 'dawn' ? '#6a6460' : '#6a7078' });
      L0.skyO = time === 'dawn' ? { top: '#262a32', mid: '#4a4a52', hor: '#8a7466', cloud: '#3a3c42', cloudAmt: 0.85, sun: '' } : { top: '#2a3038', mid: '#4a525c', hor: '#747a82', cloud: '#3a4048', cloudAmt: 0.85, sun: '' };
    }
    L0.exposure = time === 'day' ? (B.sky === 'overcast' ? 1.5 : 1.12) : B.sky === 'overcast' ? 1.5 : 1.45;
    if (time === 'day' && B.sky !== 'overcast') L0.keyI = 2.3;
    L0.fogD = heavy ? 0.0042 : 0.0032;
    let dur = 12;
    const build = () => buildLanding({ B, beachK, time, army, quiet, heavy, macarthur, seed, L: L0, dur, month, txt, lib });
    let world = null;
    const grade = lib.gradeFor(env, time, weather, L0);
    grade.sat = beachK === 'atoll' || beachK === 'jungle-coast' ? 0.55 : 0.5;
    return {
      minDur: 7,
      grade,
      cam: () => ({}),
      post: (t) => ({ flash: world ? Math.min(0.18, world.flashAt(t) * 0.2) : 0 }),
      draw: (S, t, info) => {
        if (info && info.dur) dur = info.dur;
        world = W3.cached(key, build);
        world.dur = info && info.dur;
        const r = W3.renderer();
        const e0 = r.toneMappingExposure;
        r.toneMappingExposure = L0.exposure;
        const cv = world.render(t, S.pw, S.ph);
        r.toneMappingExposure = e0;
        S.screen((g) => g.drawImage(cv, 0, 0, W, H));
      },
    };
  }

  function buildLanding(C) {
    const T = W3.T();
    const { B, L, lib } = C;
    const R0 = W3.rng(C.seed);
    const hash = W3.hash;
    const world = new W3.World({ fov: 36, fog: L.fog, fogDensity: L.fogD, skyLight: L.hemiS, groundLight: L.hemiG || '#2a2018', hemi: L.hemi });
    world.camera.far = 6000;
    const alongView = C.quiet || C.macarthur;
    const cside0 = C.seed % 2 ? 1 : -1;
    const sunDir = C.time === 'dawn' ? [0.85, 0.13, -0.55] : C.time === 'dusk' ? [-0.85, 0.12, -0.5] : alongView ? [-0.55 * cside0, 0.62, 0.4] : [0.55, 0.6, -0.35];
    const skyMat = W3.skyDome(world, L.sky, Object.assign({ sunDir, seed: C.seed % 97, horizonFog: L.fog, horizonFogAmt: 0.55, horizonFogH: 0.06 }, L.skyO || {}));
    skyMat.toneMapped = false;
    world.skyPreset = Object.assign({}, W3.SKY[L.sky], L.skyO || {});
    world.sun(sunDir, L.key, L.keyI, { shadows: true, extent: 110, tz: -40, map: 2048 });
    const fill = new T.DirectionalLight(L.fillC || '#8a8e98', C.time === 'day' ? 0.8 : 0.45);
    fill.position.set(-sunDir[0] * 120, 80, 260);
    world.scene.add(fill);
    // ------------------------------------------------ the sea and the beach
    const shore = -24; // mean waterline
    const pro = B.profile;
    const base = (x, z) => {
      const d = shore - z; // metres inland
      const nx = W3.fbm(x * 0.02 + 3, z * 0.02, 3);
      if (d < 0) {
        // seabed shelving away; a coral reef flat far out for the atolls
        let h = d * 0.028 - 0.15 + (nx - 0.5) * 0.25;
        if (B.reef) h = Math.max(h, -0.55 + (nx - 0.5) * 0.3) * (d > -160 ? 1 : 1 + (-160 - d) * 0.02);
        return h;
      }
      let h = d * 0.035 + (nx - 0.5) * 0.4;
      if (pro === 'bluff') {
        if (d > 52) h += Math.min(1, (d - 52) / 10) * 1.6; // shingle bank
        if (d > 90) h += Math.min(B.bluff, (d - 90) * 0.42) * (0.75 + 0.5 * W3.fbm(x * 0.01 + 7, 3, 3));
      } else if (pro === 'shingle') {
        h += d > 18 ? Math.min(3.2, (d - 18) * 0.12) : 0;
        if (d > 62) h += 2.5; // the promenade
      } else if (pro === 'dunes') {
        if (d > 45) h += Math.min(B.bluff, (d - 45) * 0.16) * (0.7 + 0.6 * W3.fbm(x * 0.03, z * 0.03 + 5, 3));
      } else if (pro === 'terraces') {
        // black sand steps rising inland
        const st = Math.min(4.2, Math.max(0, d - 30) / 18);
        h += Math.floor(st) * 2.2 + Math.min(1, (st % 1) * 4) * 0.8 + (W3.fbm(x * 0.05, z * 0.05, 3) - 0.5) * 0.8;
      } else {
        if (d > 38) h += Math.min(B.bluff, (d - 38) * 0.1);
      }
      return h;
    };
    const craters = [];
    const nC = C.heavy ? 30 : C.quiet ? 4 : 14;
    for (let i = 0; i < nC; i++) {
      const x = -110 + R0() * 220, z = shore - 8 - R0() * 110;
      craters.push({ x, z, r: 1.6 + R0() * 3, d: 0.8 + R0() * 0.8, water: !C.quiet && !C.macarthur && shore - z < 25 && R0() < 0.6 });
    }
    const ground = B.kind === 'rock' ? 'rock' : B.kind === 'sand' ? 'sand' : 'beach';
    // grass and scrub over the bluffs and the backs of the dunes, patchy where the sand shows through
    const grassC = B.grass && new T.Color(B.grass), grassD = B.grass && new T.Color(B.grass).multiplyScalar(0.7);
    const grassFrom = pro === 'bluff' ? 88 : pro === 'dunes' ? 50 : 1e9;
    const tint = B.grass && ((x, z) => {
      const d = shore - z;
      if (d < grassFrom) return null;
      const n = W3.fbm(x * 0.03 + 5, z * 0.03 - 2, 3);
      const a = Math.min(1, (d - grassFrom) / 14) * Math.min(1, Math.max(0, n * 1.8 - 0.25));
      return [W3.fbm(x * 0.09, z * 0.09 + 4, 2) > 0.5 ? grassC : grassD, a * 0.85];
    });
    W3.field(world, { kind: ground, base, craters, look: { c: B.sand }, wet: C.quiet || C.macarthur ? 0 : 0.08, cz: shore - 20, sf: 1000, sn: 400, seg: 190, tint });
    if (B.grass) {
      // clumps of grass and scrub on the rising ground, larger bushes toward the top
      const gz1 = shore - grassFrom - 4;
      W3.tufts(world, { seed: C.seed + 21, count: 2200, x0: -320, x1: 320, z0: gz1 - (pro === 'bluff' ? 90 : 70), z1: gz1, density: 0.55, size: pro === 'bluff' ? 1.6 : 0.9, color: pro === 'bluff' ? '#b8bca0' : '#b0a488', dry: pro !== 'bluff' });
      W3.trees(world, { kind: 'broadleaf', count: pro === 'bluff' ? 160 : 70, seed: C.seed + 22, x0: -420, x1: 420, z0: gz1 - (pro === 'bluff' ? 200 : 150), z1: gz1 - (pro === 'bluff' ? 60 : 30), scale: pro === 'bluff' ? 0.9 : 0.75, density: 0.45 });
    }
    // the surf zone: depth from the sand under it, the swell running up the beach, breakers and foam
    const T3 = W3.T();
    const skyP = world.skyPreset;
    const horC = '#' + new T3.Color(skyP.hor).lerp(new T3.Color(L.fog), 0.55).getHexString();
    const overcastSky = L.sky === 'overcast';
    const sea = W3.shallows(world, {
      shore,
      deep: B.reef ? '#12302c' : B.kind === 'sand' ? '#0a0e0e' : '#0b1614',
      shallow: B.reef ? '#3e6660' : B.kind === 'sand' ? '#262826' : B.jungle ? '#4a4e40' : B.kind === 'rock' ? '#4a4c46' : '#5a5a48',
      hor: horC, mid: skyP.mid, top: skyP.top,
      foamCol: C.time === 'dawn' ? '#b4aca4' : overcastSky ? '#a8acac' : '#c4c8c4',
      foam: C.heavy ? 0.85 : 0.75,
      sunDir, sunCol: C.time === 'dawn' ? '#ffb070' : C.time === 'dusk' ? '#ff9050' : '#fff4e0', glitter: overcastSky ? 0.35 : 1,
      swell: B.reef ? 0.1 : 0.15, breakReach: B.reef ? 20 : 60, phase: (C.seed % 628) / 100,
      land: '#' + new T3.Color(B.sand[2]).lerp(new T3.Color(L.fog), 0.35).multiplyScalar(0.8).getHexString(),
      landH: B.profile === 'bluff' || B.cliffs || B.town ? 0.12 : B.mountains || B.volcano || B.jungle || B.palms ? 0.1 : 0.06,
    });
    const seaAt = (x, z, t) => sea.at(x, z, t);
    if (B.reef) W3.surf(world, { z: shore + 150, width: 30, len: 1400, amount: 0.8 });
    // camera path: from the surf toward the beach, or along it
    const along = C.quiet || C.macarthur;
    const cside = C.seed % 2 ? 1 : -1;
    const camK = along
      ? [
          { t: 0, p: [-34 * cside, 1.8, shore - 11], l: [30 * cside, 2.3, shore - 30] },
          { t: 1, p: [-28 * cside, 1.85, shore - 12], l: [36 * cside, 2.5, shore - 33] },
        ]
      : [
          { t: 0, p: [-5, 1.05, 8], l: [3, 4.6 + B.bluff * 0.14, shore - 75] },
          { t: 1, p: [-3, 1.1, 2], l: [5, 4.8 + B.bluff * 0.14, shore - 80] },
        ];
    const cam0 = lib.camKeys(world, camK, { hand: 1.4 });
    world.camFn = (t, c) => {
      cam0(t, c);
      if (!along) c.position.y += seaAt(c.position.x, c.position.z, t) * 0.9;
    };
    world.dur = C.dur;
    world.treeCull = W3.viewCull(world, C.dur, { margin: 1.3 });
    world.treeClear = W3.camClear(world, C.dur, 5);
    // ------------------------------------------------ what lies behind the beach
    const S = { world, R0, dir: 1, fires: [], smokes: [], shooters: [], groundKind: ground, tanks: [] };
    if (B.palms) W3.trees(world, { kind: 'palm', count: Math.round(300 * B.palms), seed: C.seed, x0: -360, x1: 360, z0: shore - 260, z1: shore - 52, scale: 1.2, density: 0.7, damaged: C.heavy ? 0.55 : 0.12 });
    if (B.jungle) W3.trees(world, { kind: 'broadleaf', jungle: true, count: 520, seed: C.seed + 3, x0: -500, x1: 500, z0: shore - 420, z1: shore - 110, scale: 1.3, density: 0.8 });
    if (B.pines) {
      W3.trees(world, { kind: 'broadleaf', count: 220, seed: C.seed + 4, x0: -500, x1: 500, z0: shore - 360, z1: shore - 90, scale: 1.1, density: 0.6 });
      W3.trees(world, { kind: 'conifer', pine: 0.5, count: 60, seed: C.seed + 6, x0: -500, x1: 500, z0: shore - 420, z1: shore - 160, scale: 1.2, density: 0.5 });
    }
    if (B.houses) {
      const M = world.ruinM || (world.ruinM = W3.ruinMaterials());
      for (let i = 0; i < 14; i++) {
        const x = -260 + i * 38 + R0() * 16, z = shore - 95 - R0() * 120;
        const white = B.houses === 'white';
        const sh = W3.ruinShell({ w: 8 + R0() * 7, d: 8 + R0() * 4, floors: 1 + Math.floor(R0() * 2), fh: 3.2, gh: 3.4, dmg: 0.12 + R0() * (C.heavy ? 0.5 : 0.25), mat: R0() < 0.8 ? 'plaster' : 'stone', tint: white ? ['#d8d2c4', '#cfc8b8', '#e0dacc'][i % 3] : ['#c8b08a', '#b89c78', '#d0bc98', '#a89478'][i % 4], parapet: 0.6, ground: 'door', arch: R0() < 0.4 }, C.seed + i * 13);
        const mtx = new T.Matrix4().makeRotationY((R0() - 0.5) * 0.3).setPosition(x, world.height(x, z) - 0.3, z);
        lib.addShell(world, sh, mtx, M);
      }
    }
    if (B.town) {
      // Dieppe's seafront: tall houses behind the promenade, the casino at the end
      const M = world.ruinM || (world.ruinM = W3.ruinMaterials());
      let x = -150;
      while (x < 150) {
        const w = 12 + R0() * 10;
        const z = shore - 78;
        const sh = W3.ruinShell({ w, d: 12, floors: 4 + Math.floor(R0() * 2), fh: 3.3, gh: 4, dmg: 0.1 + R0() * 0.2, mat: R0() < 0.6 ? 'plaster' : 'brick', tint: ['#c8c0b0', '#b8b0a2', '#d0c8b8'][Math.floor(R0() * 3)], parapet: 0.9, ground: 'shop' }, C.seed + Math.round(x));
        const mtx = new T.Matrix4().setPosition(x, world.height(x + w / 2, z) - 0.3, z);
        lib.addShell(world, sh, mtx, M);
        x += w + 0.4;
      }
    }
    if (B.cliffs) {
      for (const s of [-1, 1]) W3.mountains(world, { seed: C.seed % 7 + (s > 0 ? 3 : 1), x0: s < 0 ? -1400 : 170, x1: s < 0 ? -170 : 1400, z0: shore - 20, z1: shore - 900, height: 48, rise: 26, freq: 0.004, rock: '#c8c2b6', rock2: '#9e988c', veg: '#5a5e48', vegAmt: 0.5, vegLine: 60, haze: L.fog, hazeDensity: 0.0006, segX: 120, segZ: 50 });
    }
    if (B.mountains || B.hills) W3.mountains(world, { seed: C.seed % 11 + 2, z0: shore - 420, rise: 500, height: B.mountains ? 520 : 260, haze: L.fog, hazeDensity: 0.00045, vegAmt: 0.7, veg: '#4a4a36', vegLine: 400, segX: 220, segZ: 70 });
    if (B.volcano) {
      const mt = W3.mountains(world, { seed: 5, x0: -1600, x1: 200, z0: shore - 120, z1: shore - 1400, height: 30, rise: 200, rock: '#3e3a36', rock2: '#24221e', veg: '#3a3a2c', vegAmt: 0.25, vegLine: 60, haze: L.fog, hazeDensity: 0.0005, peaks: [{ x: -280, z: shore - 640, h: 170, r: 250, pow: 1.7 }], segX: 200, segZ: 80 });
      void mt;
    }
    if (B.reef) {
      // the reef edge: a line of surf far out where the amphtracs grounded
    }
    // ------------------------------------------------ defences
    const hedgehog = () => {
      const parts = [];
      for (let a = 0; a < 3; a++) {
        const bar = new T.BoxGeometry(2.1, 0.16, 0.16);
        bar.rotateX((Math.PI / 4) * (a === 1 ? 1 : 0));
        bar.rotateZ(a === 0 ? 0.62 : a === 1 ? 0 : -0.62);
        bar.rotateY((a * Math.PI) / 3);
        parts.push(bar);
      }
      return W3.mergeGeos(parts);
    };
    const iron = new T.MeshStandardMaterial({ color: '#2e2a26', roughness: 0.75, metalness: 0.5 });
    const inst = (geo, mat, list, shadow = true) => {
      const im = new T.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = shadow;
      im.receiveShadow = true;
      world.scene.add(im);
      return im;
    };
    const mtx = (x, y, z, rx, ry, rz, s = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(s, s, s));
    const obstacles = [];
    if (B.obstacles === 'hedgehog') {
      const L1 = [], L2 = [];
      for (let i = 0; i < 90; i++) {
        const x = -130 + R0() * 260, z = i < 24 ? shore + 4 + R0() * 22 : shore + 22 - R0() * 55;
        L1.push(mtx(x, world.height(x, z) + 0.75, z, 0, R0() * 3, 0, 0.9 + R0() * 0.3));
        obstacles.push([x, z]);
      }
      for (let i = 0; i < 40; i++) {
        const x = -130 + R0() * 260, z = shore + 30 - R0() * 40;
        L2.push(mtx(x, world.height(x, z) + 1.0, z, 0.45, R0() * 0.4 - 0.2, 0));
      }
      inst(hedgehog(), iron, L1);
      const stake = new T.CylinderGeometry(0.1, 0.13, 2.6, 6);
      inst(stake, new T.MeshStandardMaterial({ color: '#2e241a', roughness: 1 }), L2);
    } else if (B.obstacles === 'logs') {
      const L2 = [];
      for (let i = 0; i < 50; i++) {
        const x = -130 + R0() * 260, z = shore + 10 - R0() * 30;
        L2.push(mtx(x, world.height(x, z) + 0.9, z, 0.35 + R0() * 0.3, R0() * 0.5, (R0() - 0.5) * 0.4));
        obstacles.push([x, z]);
      }
      inst(new T.CylinderGeometry(0.14, 0.18, 2.4, 6), new T.MeshStandardMaterial({ color: '#3a3024', roughness: 1 }), L2);
    }
    if (B.obstacles === 'wire' || B.obstacles === 'hedgehog' || B.shingle) {
      const lines = [];
      for (let k = 0; k < 2; k++) {
        const z0 = shore - (B.profile === 'shingle' ? 58 : 50) - k * 7;
        const pts = [];
        for (let x = -140; x <= 140; x += 6 + R0() * 2) pts.push([x, z0 + (R0() - 0.5) * 2]);
        lines.push({ pts, coil: true });
      }
      W3.wire(world, lines);
    }
    if (B.seawall) {
      // a wall of coconut logs at the top of the beach
      const logs = [];
      for (let x = -200; x < 200; x += 5.8)
        for (let r = 0; r < 3; r++) {
          const z = shore - 44 - r * 0.05;
          logs.push(mtx(x + (r % 2) * 2.9, world.height(x, z) + 0.2 + r * 0.38, z, 0, 0, Math.PI / 2));
        }
      inst(new T.CylinderGeometry(0.2, 0.22, 6, 7), new T.MeshStandardMaterial({ color: '#4a4034', roughness: 1 }), logs);
    }
    // bunkers with firing slits
    const bunkers = [];
    for (let i = 0; i < (B.bunkers || 0); i++) {
      const x = -90 + i * (180 / Math.max(1, (B.bunkers || 1) - 1)) + (R0() - 0.5) * 20;
      const z = B.profile === 'bluff' ? shore - 104 - R0() * 20 : B.profile === 'shingle' ? shore - 70 : shore - 58 - R0() * 20;
      const y = world.height(x, z);
      const bg = new T.Group();
      const conc = new T.MeshStandardMaterial({ color: '#8a867c', roughness: 0.95, map: W3.groundDetail('rock').map });
      bg.add(W3.box(7, 2.8, 6, conc, 0, 1.2, 0));
      bg.add(W3.box(7.6, 0.6, 6.6, conc, 0, 2.8, 0));
      bg.add(W3.box(3.2, 0.5, 0.3, new T.MeshStandardMaterial({ color: '#0a0908', roughness: 1 }), 0, 1.7, 3.02));
      bg.position.set(x, y - 0.4, z);
      bg.rotation.y = (R0() - 0.5) * 0.4;
      bg.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
      world.scene.add(bg);
      bunkers.push([x, y + 1.3, z + 3.1]);
    }
    // ------------------------------------------------ craft and men
    const pal = lib.palOf(C.army);
    const hat = pal.helmet, hatCol = pal.helmetCol;
    const craft = [];
    const lvt = B.lvt;
    const beached = along ? [[-10, 1], [18, 1], [46, 0.9], [74, 1], [-38, 0.8]] : [[-16, 1], [14, 1], [34, 0.7]];
    for (const [x, rampK] of beached) {
      const z = shore + (lvt ? -4 : 7) + R0() * 4;
      const obj = lvt ? W3.lvt({ color: '#5e6250' }) : W3.lcvp({ ramp: rampK, color: '#626a62' });
      obj.rotation.y = Math.PI / 2 + (R0() - 0.5) * 0.25;
      world.scene.add(obj);
      craft.push({ obj, x, z, speed: 0, beached: true });
    }
    if (!along) {
      // craft still coming in at the edges of the frame
      for (const [x, z, sp] of [[-15, 24, 1.3], [16, 38, 1.5]]) {
        const obj = lvt ? W3.lvt({ color: '#5e6250' }) : W3.lcvp({ ramp: 0, color: '#626a62' });
        obj.rotation.y = Math.PI / 2;
        world.scene.add(obj);
        craft.push({ obj, x, z, speed: sp });
      }
    }
    world.on((t) => {
      for (const c of craft) {
        const z = c.z - c.speed * t;
        const y = c.beached && lvt ? world.height(c.x, z) : Math.max(seaAt(c.x, z, t) - 0.35, c.beached ? world.height(c.x, z) + 0.45 : -9);
        c.obj.position.set(c.x, y, z);
        c.obj.rotation.x = c.beached ? 0 : Math.sin(t * 0.9 + c.x) * 0.03;
        c.obj.rotation.z = c.beached ? 0.03 : Math.sin(t * 0.7 + c.x) * 0.04;
      }
    });
    if (W3.peopleReady()) {
      const V = [
        { army: lib.bodyOf(C.army), pal, pose: 'advance', hat, hatCol, rifle: true },
        { army: lib.bodyOf(C.army), pal, pose: 'run', hat, hatCol, rifle: true },
        { army: lib.bodyOf(C.army), pal, pose: C.quiet ? 'march' : 'advance', hat, hatCol, rifle: true },
      ];
      const list = [];
      const n = along ? 26 : 30;
      for (let i = 0; i < n; i++) {
        // men streaming from the ramps of the grounded craft, and out of the surf
        const c = craft[i % Math.min(craft.length, 3)];
        const fromRamp = R0() < 0.55 && !along;
        const x0 = fromRamp ? c.x + (R0() - 0.5) * 4 : -60 + R0() * 120;
        const z0 = fromRamp ? c.z - 6 - R0() * 12 : shore + 14 - R0() * (C.quiet ? 50 : 30);
        const run = !C.quiet && R0() < 0.4;
        const speed = C.quiet ? 1.0 + R0() * 0.3 : run ? 2.2 + R0() * 0.6 : 1.0 + R0() * 0.4;
        const hd = Math.PI + (R0() - 0.5) * 0.35;
        let blocked = false;
        for (let k = 0; k <= 8 && !blocked; k++) {
          const dd = (speed * (C.dur || 12) * k) / 8;
          if (world.treeClear(x0 + Math.sin(hd) * dd, z0 + Math.cos(hd) * dd * (z0 > shore ? 0.6 : 1), 2.5)) blocked = true;
        }
        if (blocked) continue;
        list.push({ x: x0, z: z0, v: run ? 1 : C.quiet ? 2 : 0, phase: R0(), fn: (t, out) => {
          // slowed by the water, then running once on the sand
          let d = speed * t;
          const zz = z0 - Math.cos(hd) * -d;
          out.x = x0 + Math.sin(hd) * d;
          out.z = z0 + Math.cos(hd) * d;
          const wet = out.z > shore;
          if (wet) out.z = z0 + Math.cos(hd) * d * 0.6;
          void zz;
          out.y = world.height(out.x, out.z);
          out.heading = hd;
        } });
        if (!C.quiet && R0() < 0.18) S.shooters.push({ at: (t) => { const d = speed * t; return [x0 + Math.sin(hd) * d, world.height(x0, z0 + Math.cos(hd) * d) + 1.35, z0 + Math.cos(hd) * d - 0.9]; }, rate: 1.1, duty: 0.35, size: 0.8, phase: R0() * 4, seed: i, lightW: 0.3 });
      }
      W3.walkers(world, V, list, { shadows: true, frames: 6 });
      // men pinned behind obstacles and the fallen at the waterline
      if (!C.quiet) {
        const pinned = [], fallen = [];
        for (let i = 0; i < 10; i++) {
          const ob = obstacles.length ? obstacles[Math.floor(R0() * obstacles.length)] : [-50 + R0() * 100, shore - 10 - R0() * 20];
          const x = ob[0] + (R0() - 0.5) * 1.2, z = ob[1] + 1.2 + R0();
          // the kneeling ones side-on (their aim reads only in profile), the rest flat behind the steel
          const kneel = i % 2 === 0;
          pinned.push({ x, y: world.height(x, z), z, heading: kneel ? (R0() < 0.5 ? 1 : -1) * (Math.PI / 2 + 0.25) : Math.PI + (R0() - 0.5) * 0.6, v: kneel ? 0 : 1 });
        }
        for (let i = 0; i < (C.heavy ? 12 : 5); i++) {
          const x = -70 + R0() * 140, z = shore + 6 - R0() * 26;
          fallen.push({ x, y: world.height(x, z) + 0.02, z, heading: R0() * 6.28, v: 0 });
        }
        W3.crowd(world, [{ army: lib.bodyOf(C.army), pal, pose: 'kneel', t: 0.3, hat, hatCol, rifle: true }, { army: lib.bodyOf(C.army), pal, pose: 'prone', t: 0.3, hat, hatCol, rifle: true }], pinned, { shadows: true });
        W3.crowd(world, [{ army: lib.bodyOf(C.army), pal, pose: 'fallen', t: 0.6, hat, hatCol }], fallen, { shadows: false });
      }
      if (C.macarthur) {
        // the general and his staff wading in from a landing craft
        const staff = [];
        for (let i = 0; i < 6; i++) staff.push({ x: 4 + i * 1.3 - (i % 2) * 0.6, z: shore + 9 + (i % 3) * 1.2, heading: Math.PI + 0.4, speed: 0.9, phase: i * 0.21, pose: 'walk' });
        W3.people(world, 'us', 'walk', staff, { rifle: false, pack: false, pal: { tunic: '#8a826a', trousers: '#7a7258', boots: '#2a2016', helmet: 'kepi', helmetCol: '#6a6250', skin: '#c49a80' } });
      }
    }
    if (C.heavy && !lvt) {
      for (const x of [-48, 58]) {
        const obj = W3.lcvp({ ramp: 0.6, color: '#2a2c2a' });
        const z = shore + 3;
        obj.position.set(x, world.height(x, z) + 0.2, z);
        obj.rotation.set(0.02, Math.PI / 2 + 0.5, 0.12);
        world.scene.add(obj);
        S.fires.push({ x, y: world.height(x, z) + 1.4, z, size: 2.2, inten: 0.5 });
        S.smokes.push({ x, y: world.height(x, z) + 2.5, z, size: 7, rise: 90, lit: 0.8, dark: 0.03, alpha: 0.9, life: 12 });
      }
    }
    if (B.tanks) {
      for (let i = 0; i < 3; i++) {
        const tk = W3.tank('matilda', '#4a4a3a');
        const x = -60 + i * 50 + R0() * 10, z = shore - 20 - R0() * 20;
        tk.position.set(x, world.height(x, z) - 0.3, z);
        tk.rotation.set((R0() - 0.5) * 0.1, Math.PI / 2 + (R0() - 0.5) * 0.8, (R0() - 0.5) * 0.12);
        world.scene.add(tk);
        if (R0() < 0.6) {
          S.fires.push({ x, y: world.height(x, z) + 1.6, z, size: 2.2, inten: 0.5 });
          S.smokes.push({ x, y: world.height(x, z) + 3, z, size: 6, rise: 80, lit: 0.8, dark: 0.03, alpha: 0.9, life: 11 });
        }
      }
    }
    // ------------------------------------------------ fire and smoke
    const dur = C.dur || 12;
    const booms = [], splashes = [];
    if (!C.quiet) {
      const nb = C.heavy ? 9 : 5;
      for (let i = 0; i < nb; i++) {
        const x = -110 + R0() * 220, z = shore - 12 - R0() * 70;
        booms.push({ t: 0.5 + (i / nb) * (dur - 1) + R0() * 0.5, x, y: world.height(x, z), z, size: 5 + R0() * 5, kind: B.kind === 'sand' ? 'ash' : B.kind === 'rock' ? 'rubble' : 'sand' });
      }
      for (let i = 0; i < (C.heavy ? 7 : 3); i++) splashes.push({ t: 0.8 + i * (dur / 7), x: -90 + R0() * 180, z: shore + 12 + R0() * 60, size: 4 + R0() * 3 });
      for (const b of bunkers) {
        S.shooters.push({ x: b[0], y: b[1], z: b[2] + 0.4, rate: 6, duty: 0.7, size: 1.6, len: 0.12, seed: b[0], lightW: 1 });
        for (let k = 0; k < 2; k++) {
          const tx = -40 + R0() * 80, tz = shore + 10 - R0() * 30;
          const d = [tx - b[0], 0.8 - b[1], tz - b[2]];
          const l = Math.hypot(d[0], d[1], d[2]);
          S.tracers = S.tracers || [];
          S.tracers.push({ from: [b[0], b[1], b[2] + 0.5], dir: [d[0] / l, d[1] / l, d[2] / l], speed: 240, rate: 9, burst: [1.1, 1.4], phase: R0() * 3, color: C.army === 'us' && /jungle|atoll|volcanic/.test(C.beachK) ? '#ffa850' : '#ff9040', life: l / 240, len: 8, width: 0.16, bright: 2.2 });
        }
      }
    }
    if (booms.length) W3.blasts(world, booms, { power: 6, wind: [1.5, 0, 0], glow: 0.75, shade: C.time === 'day' ? 1 : 0.8 });
    if (splashes.length && W3.splashes) W3.splashes(world, splashes);
    if (S.tracers) W3.streaks(world, S.tracers);
    for (let i = 0; i < (C.heavy ? 5 : 3); i++) {
      const x = -260 + i * 130 + R0() * 50, z = shore - 90 - R0() * 160;
      S.smokes.push({ x, y: world.height(x, z) + 2, z, size: 26 + R0() * 12, rise: 150, lit: 0.3, dark: B.kind === 'sand' ? 0.05 : 0.07, alpha: 0.8, life: 20 });
      if (i % 2 === 0) S.fires.push({ x, y: world.height(x, z), z, size: 3, inten: 0.12 });
    }
    while (S.fires.length < 2) S.fires.push({ x: -300 + S.fires.length * 600, y: -3, z: shore - 400, size: 3, inten: 0.1 });
    W3.fires(world, S.fires, { power: 20, lights: 2, glow: 0.3 });
    W3.smoke(world, S.smokes, { per: 26, wind: [3, 0, -0.5] });
    W3.haze(world, { count: C.heavy ? 26 : 14, x0: -180, x1: 180, z0: shore - 110, z1: shore + 10, color: B.kind === 'sand' ? '#4a4846' : '#7a746a', alpha: C.heavy ? 0.28 : 0.16, size: 30, wind: 1.8, lift: 0.12 });
    W3.muzzle(world, S.shooters.length ? S.shooters : [{ x: 0, y: -50, z: 0, duty: 0 }], { power: 20 });
    world.scene.add(new T.PointLight('#ffffff', 0, 0, 2));
    // the fleet on the horizon when we look along the beach
    if (along && W3.fleet) {
      const ships = [];
      for (let i = 0; i < 6; i++) ships.push({ type: ['destroyer', 'lst', 'cruiser', 'lst', 'liberty', 'destroyer'][i], x: -900 + i * 360 + R0() * 100, z: 450 + R0() * 350, heading: R0() < 0.5 ? 0 : Math.PI, speed: 0.6 });
      W3.fleet(world, ships);
    }
    return world;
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
