/* Noir Film engine — scene kits. Each kit builds a shot from a film-brief scene:
   shot = { minDur, grade, cam(t, info) → camera, draw(S, t, info), post(t, info) → {flash, flicker} } */
(function () {
  'use strict';
  const NF = window.NF;
  const W = NF.W, H = NF.H;
  const P = NF.props, SET = NF.sets, FX = NF.fx;
  const K = (NF.KITS = NF.KITS || {});

  // ------------------------------------------------------------------ shared helpers
  const nationOf = (film) => (film && film.nation) || 'uk';
  const yearOf = (film) => {
    const m = /^(\d{4})/.exec((film && film.id) || '');
    return m ? +m[1] : 1942;
  };
  const LANDMARK_BY_NATION = { uk: 'bigben', fr: 'eiffel', de: 'gedaechtnis', tr: 'bluemosque', su: 'kremlin', it: 'stpeters', pl: 'prudential', jp: 'pagoda', us: null, generic: null };
  const LIGHT = {
    moon: '#9fb6d6',
    window: '#aebfd6',
    lamp: '#ffb867',
    fire: '#ff8a3c',
    dawn: '#ff9a55',
    flash: '#fff0d0',
  };
  NF.LIGHT = LIGHT;

  // speaker helpers
  function speaking(info, id) {
    return !!(info && info.speaker && info.speaker === id);
  }
  // camera that follows speakers: positions = {id: {x,y}}; wide = default camera
  function coverage(info, positions, wide, zoom = 1.45, yOff = -60) {
    const keys = [];
    const lines = (info && info.lines) || [];
    const lead = 0.9;
    let cur = wide;
    keys.push({ t: 0, c: wide });
    for (const L of lines) {
      const p = positions[L.speaker];
      const target = p ? { x: p.x, y: p.y + yOff, z: zoom } : wide;
      keys.push({ t: Math.max(0, L.start - 0.2), c: cur });
      keys.push({ t: L.start + lead, c: target });
      cur = target;
    }
    keys.push({ t: 1e9, c: cur });
    return function (t) {
      for (let i = 0; i < keys.length - 1; i++) {
        const a = keys[i], b = keys[i + 1];
        if (t <= b.t) {
          const k = NF.ease.inOut(NF.clamp((t - a.t) / Math.max(0.001, b.t - a.t)));
          return { x: NF.lerp(a.c.x, b.c.x, k), y: NF.lerp(a.c.y, b.c.y, k), z: NF.lerp(a.c.z, b.c.z, k) };
        }
      }
      return Object.assign({}, cur);
    };
  }
  NF.coverage = coverage;

  // standard noir rim for figures and props
  const rimFrom = (dir, color, w = 3.2, alpha = 1) => ({ dir, color, w, alpha });

  // ================================================================== RADIO
  K.radio = function (scene, film) {
    const p = scene.params || {};
    const place = p.place || 'home';
    const nation = p.nation || nationOf(film);
    const night = p.time === 'night' || p.time === 'dusk';
    const rain = p.weather ? p.weather === 'rain' : place === 'home';
    const seed = NF.seedOf(film.id + (scene.caption ? scene.caption.en : '') + place);
    const R = NF.rng(seed);
    const lm = LANDMARK_BY_NATION[nation];
    const civ = (id, over) => Object.assign({}, NF.charSpec(id), { hat: 'none' }, over || {});
    const father = civ('civilian_man', { outfit: 'suit', build: R() < 0.5 ? 'avg' : 'stocky' });
    const mother = civ('civilian_woman', { hat: 'none' });
    const boy = civ('civilian_man', { build: 'slim', h: 120 });
    let segs = null;
    const radioSeg = (info, t) => {
      if (!segs) segs = NF.shots.plan(info.lines.map((L) => Object.assign({}, L, { speaker: '_bc' })), info.dur, { closeIds: [], inserts: ['radio', 'listener'], establish: 3.2 });
      return NF.shots.at(segs, t);
    };
    const shot = {
      segAt: radioSeg,
      info3d: { place, night, rain, seed, nation },
      minDur: 7,
      grade: { sat: 0.72, contrast: 1.15, bloom: 0.7, thresh: 0.5, stint: [0, 0.006, 0.02], htint: [0.03, 0.012, -0.012] },
      cam: (t, info) => {
        const seg = radioSeg(info, t);
        const d = SET.drift(t, 0.6, seed);
        if (seg.type !== 'wide') {
          const k = NF.clamp((t - seg.a) / Math.max(1, seg.b - seg.a));
          return { x: 960, y: 402, z: 1.0 + 0.06 * k, sx: d.sx * 0.5, sy: d.sy * 0.5 };
        }
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        return { x: NF.lerp(980, 1040, k), y: NF.lerp(410, 440, k), z: NF.lerp(1.0, 1.2, k), sx: d.sx, sy: d.sy };
      },
      draw: (S, t, info) => {
        const seg = radioSeg(info, t);
        if (seg.type === 'insert' && seg.ins === 'radio') return NF.shots.insertRadio(S, t - seg.a, { seed });
        if (seg.type === 'insert' && seg.ins === 'listener') {
          NF.shots.closeBg(S, t, { wall: ['#16130f', '#040404'], lights: [{ x: 420, y: 260, r: 90, color: '#9fb2c8' }, { x: 1500, y: 200, r: 50, color: '#ffb060' }], windowGlow: { x: 0, w: 900, color: '#9fb2c8', alpha: 0.12 }, seed });
          const who = place === 'barracks' ? 'soldier_uk' : place === 'pub' ? 'worker' : place === 'office' ? 'officer' : place === 'street' ? 'civilian_man' : father;
          NF.shots.bust(S, t, { who: typeof who === 'string' ? Object.assign({}, NF.charSpec(who), { hat: place === 'street' ? 'fedora' : 'none', acc: [] }) : who, face: -1, x: 1250, y: 430, u: 300, key: { color: '#b8c8dc', side: 'front', amt: 0.8 }, backColor: '#ffb060', seed });
          if (place === 'home' && rain) S.world(1.2, (g) => FX.windowRain(g, t, { x: -200, y: -100, w: 700, h: H + 200, seed, count: 60 }));
          return;
        }
        if (place === 'street') return drawStreetRadio(S, t, info);
        if (place === 'pub' || place === 'barracks' || place === 'office' || place === 'ship') return drawRoomRadio(S, t, info, place);
        // ---- home interior
        S.cached('radio-wall-' + seed, { d: 0.85 }, (g) => {
          SET.wall(g, { top: '#15120f', bottom: '#080706', pattern: 'stripes' });
          // picture frames & mantel clock
          g.fillStyle = '#060505';
          g.fillRect(1180, 170, 150, 190);
          g.fillRect(1380, 210, 110, 140);
          g.fillStyle = 'rgba(255,230,190,0.05)';
          g.fillRect(1192, 182, 126, 166);
          g.fillStyle = '#060505';
          g.fillRect(1540, 420, 320, 26);
          g.fillRect(1560, 446, 280, 300);
        });
        S.world(0.85, (g) => {
          SET.window(g, t, {
            x: 170, y: 70, w: 420, h: 540, rain, mullions: 1,
            outside: (c, r) => SET.roofs(c, r, { sky: night ? 'night' : 'overcast', landmark: lm, seed: seed + 1, t, color: night ? '#05070a' : '#161a20' }),
          });
          // mantel clock with pendulum glint
          g.fillStyle = '#050505';
          g.fillRect(1650, 350, 70, 72);
          g.fillStyle = 'rgba(230,220,200,0.35)';
          g.beginPath();
          g.arc(1685, 378, 16, 0, NF.TAU);
          g.fill();
          g.strokeStyle = '#050505';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(1685, 378);
          g.lineTo(1685 + Math.sin(t * 2) * 10, 368);
          g.stroke();
        });
        // window light
        S.world(0.9, (g) => {
          FX.shaft(g, t, { x: 380, y: 330, angle: 0.42, len: 1300, w0: 420, w1: 1100, color: night ? '#6b82a8' : '#b8c8dc', alpha: night ? 0.05 : 0.085, motes: 70, seed });
        });
        S.world(1, (g) => SET.floor(g, { y: 690, color: '#0c0a08', rug: 'rgba(40,18,12,0.5)' }));
        // furniture + figures with rim light
        S.layer({ d: 1, rim: [rimFrom([-1, -0.35], night ? '#8fa6c8' : LIGHT.window, 3.4, 0.95), rimFrom([-0.3, 0.6], '#ffb060', 2, 0.28)], fog: { color: '#1a1d24', amt: 0.08 } }, (g) => {
          g.fillStyle = '#060607';
          // cabinet + radio
          g.fillRect(790, 585, 250, 125);
          g.fillRect(800, 700, 14, 30);
          g.fillRect(1016, 700, 14, 30);
          g.save();
          g.translate(915, 585);
          g.scale(2.4, 2.4);
          g.fillStyle = '#0a0706';
          P.radio(g, t, { glow: 1 });
          g.restore();
          // wing chair
          g.fillStyle = '#060607';
          g.beginPath();
          g.moveTo(1230, 740);
          g.lineTo(1235, 520);
          g.quadraticCurveTo(1250, 450, 1330, 455);
          g.quadraticCurveTo(1395, 460, 1400, 540);
          g.lineTo(1410, 740);
          g.closePath();
          g.fill();
          g.fillRect(1190, 610, 90, 130);
          // father seated facing the radio (left)
          NF.drawFigure(g, father, { x: 1290, y: 740, s: 1.55, face: -1, pose: 'sit_listen', t, seed: seed + 1, body: '#050506' });
          // mother standing behind, head bowed
          NF.drawFigure(g, mother, { x: 1470, y: 745, s: 1.6, face: -1, pose: 'mourn', t, seed: seed + 2, body: '#050506' });
          // boy on the floor near the radio
          NF.drawFigure(g, boy, { x: 1110, y: 760, s: 0.95, face: -1, pose: 'sit_listen', t, seed: seed + 3, body: '#050506' });
        });
        // warm pool from the dial
        S.world(1, (g) => {
          NF.glow(g, 915, 555, 260, '#ff9a40', 0.18 * (0.85 + 0.15 * NF.flicker(t, 4, 2)));
        });
        // foreground blurred chair back
        S.layer({ d: 1.35, blur: 0.8 }, (g) => {
          g.fillStyle = '#020202';
          g.beginPath();
          g.ellipse(1890, 700, 190, 420, 0.1, 0, NF.TAU);
          g.fill();
        });
      },
    };

    function drawStreetRadio(S, t) {
      S.world(0.2, (g) => {
        FX.sky(g, night ? 'night' : 'overcast');
        FX.band(g, t, { y: 160, h: 300, color: '#8898a8', alpha: 0.18, speed: 5 });
      });
      S.cached('street-bld-' + seed, { d: 0.55, fog: { color: '#2a313a', amt: 0.35 } }, (g) => {
        g.fillStyle = '#0c0f13';
        P.skyline(g, { y: 640, seed, hmin: 260, hmax: 480, lit: night ? 0.08 : 0, roofs: true });
      });
      S.world(0.8, (g) => SET.ground(g, { y: 640, top: '#101215', bottom: '#040405' }));
      S.layer({ d: 1, rim: [rimFrom([0.3, -1], '#b8c6d6', 3, 0.9)], fog: { color: '#1f252c', amt: 0.1 } }, (g) => {
        g.fillStyle = '#060607';
        // loudspeaker pole
        g.fillRect(946, 150, 12, 560);
        g.save();
        g.translate(952, 190);
        P.poly(g, [0, -30, 90, -60, 90, 60, 0, 30]);
        g.restore();
        NF.drawCrowd(g, { x0: 200, x1: 1750, y: 790, rows: 5, count: 26, s: 1.7, seed, t, mood: 'still', color: '#050506', rowGap: 26 });
      });
      S.world(1.2, (g) => FX.fog(g, t, { y: 700, h: 260, color: '#5a6572', alpha: 0.18, seed }));
    }

    function drawRoomRadio(S, t, info, kind) {
      const warm = kind === 'pub' || kind === 'barracks';
      S.cached('room-radio-' + kind + seed, { d: 0.85 }, (g) => {
        SET.wall(g, { top: warm ? '#1a130d' : '#12141a', bottom: '#070605', pattern: kind === 'barracks' ? 'panels' : kind === 'office' ? 'panels' : 'stripes' });
        g.fillStyle = '#050505';
        if (kind === 'pub') {
          // shelves with bottles
          for (let s = 0; s < 3; s++) g.fillRect(560, 250 + s * 90, 800, 10);
          for (let i = 0; i < 26; i++) {
            const x = 580 + i * 30, y = 250 + (i % 3) * 90;
            g.fillRect(x, y - 50 - (i % 4) * 6, 14, 50 + (i % 4) * 6);
            g.fillStyle = 'rgba(255,190,120,0.18)';
            g.fillRect(x + 3, y - 40, 3, 26);
            g.fillStyle = '#050505';
          }
        } else if (kind === 'barracks') {
          for (let i = 0; i < 4; i++) {
            g.fillRect(100 + i * 460, 300, 300, 14);
            g.fillRect(100 + i * 460, 480, 300, 14);
            g.fillRect(100 + i * 460, 300, 12, 420);
            g.fillRect(388 + i * 460, 300, 12, 420);
          }
        } else {
          g.fillRect(260, 120, 380, 460);
          g.fillStyle = 'rgba(180,200,220,0.08)';
          for (let y = 130; y < 570; y += 24) g.fillRect(270, y, 360, 12);
        }
      });
      S.world(1, (g) => SET.floor(g, { y: 700, color: '#0a0907' }));
      S.world(1, (g) => {
        FX.lamp(g, t, { x: 960, y: 60, color: warm ? '#ffb45a' : '#dfe6f0', r: 34, cone: 700, spread: 900, alpha: 0.16, seed });
      });
      S.layer({ d: 1, rim: [rimFrom([0, -1], warm ? LIGHT.lamp : '#cfd8e4', 3.2, 0.95)], fog: { color: '#1a1a1a', amt: 0.06 } }, (g) => {
        g.fillStyle = '#060606';
        if (kind === 'pub') g.fillRect(300, 560, 1320, 200);
        else g.fillRect(820, 600, 280, 130);
        g.save();
        g.translate(960, kind === 'pub' ? 560 : 600);
        g.scale(2.2, 2.2);
        g.fillStyle = '#0a0706';
        P.radio(g, t, {});
        g.restore();
        const who = kind === 'barracks' ? 'soldier_uk' : kind === 'pub' ? 'worker' : 'officer';
        const spec = Object.assign({}, NF.charSpec(who), { acc: [] });
        const xs = [560, 700, 1230, 1380, 1520];
        xs.forEach((x, i) => NF.drawFigure(g, spec, { x, y: 770, s: 1.5, face: x < 960 ? 1 : -1, pose: i % 2 ? 'stand' : 'behind', t, seed: seed + i, body: '#050506' }));
      });
      S.world(1.1, (g) => FX.smoke(g, t, { x: 700, y: 420, rise: 300, spread: 600, count: 10, size: 260, color: '#9a8a78', alpha: 0.06, seed, speed: 0.03, tex: 'puff2' }));
    }
    return shot;
  };

  // ================================================================== BATTLE
  K.battle = function (scene, film) {
    const p = scene.params || {};
    const terrain = p.terrain || 'plains';
    const time = p.time || 'dawn';
    const weather = p.weather || (terrain === 'snow' ? 'snow' : terrain === 'desert' ? 'dust' : 'smoke');
    const side = p.side || 'axis';
    const units = p.units || ['tanks', 'infantry'];
    const year = yearOf(film);
    const seed = NF.seedOf(film.id + terrain + (scene.caption ? scene.caption.en : ''));
    const R = NF.rng(seed);
    const night = time === 'night';
    const sky = night ? (terrain === 'city-ruins' ? 'fire' : 'night') : time === 'dawn' ? 'dawn' : time === 'dusk' ? 'dusk' : terrain === 'desert' ? 'desert' : terrain === 'snow' ? 'snow' : terrain === 'jungle' ? 'tropic' : 'overcast';
    const tankType = {
      axis: year <= 1940 ? 'light' : year <= 1942 ? 'panzer' : R() < 0.5 ? 'tiger' : 'panther',
      soviet: 't34',
      allies: year <= 1941 ? 'matilda' : 'sherman',
      japan: 'chiha',
      mixed: 'panzer',
    }[side] || 'panzer';
    const troopId = { axis: 'soldier_de', soviet: 'soldier_su', allies: year >= 1942 ? 'soldier_us' : 'soldier_uk', japan: 'soldier_jp', mixed: 'soldier_de' }[side] || 'soldier_de';
    const dir = side === 'soviet' || side === 'allies' ? -1 : 1;
    const keyLight = night ? LIGHT.fire : time === 'dawn' ? LIGHT.dawn : time === 'dusk' ? '#ffb070' : terrain === 'snow' ? '#dfe6ee' : '#c8d0d8';
    const lightDir = time === 'dawn' ? [-dir * 0.4, -1] : [-dir, -0.6];
    const groundY = terrain === 'mountains' ? 640 : 610;
    // explosion schedule
    const booms = [];
    for (let i = 0; i < 7; i++) booms.push({ t: 0.6 + i * 1.3 + R() * 0.8, x: 200 + R() * 1500, y: groundY + 20 + R() * 140, size: 90 + R() * 120 });
    const shot = {
      minDur: 7,
      grade: {
        sat: terrain === 'desert' ? 0.62 : 0.7,
        contrast: 1.18,
        bloom: night ? 0.9 : 0.6,
        thresh: 0.5,
        htint: time === 'dawn' ? [0.05, 0.015, -0.02] : [0.02, 0.01, -0.01],
        stint: [0.0, 0.006, 0.02],
      },
      cam: (t, info) => {
        const k = NF.clamp(t / info.dur);
        const d = SET.drift(t, 1.1, seed);
        let sh = { sx: 0, sy: 0 };
        for (const b of booms) {
          const s = SET.shake(t, b.t, 0.35 * (b.size / 200));
          sh.sx += s.sx;
          sh.sy += s.sy;
        }
        return { x: 960 + dir * NF.lerp(-120, 140, k), y: 400 + NF.lerp(10, -10, k), z: NF.lerp(1.04, 1.16, k), sx: d.sx + sh.sx, sy: d.sy + sh.sy };
      },
      post: (t) => {
        let f = 0;
        for (const b of booms) {
          const e = t - b.t;
          if (e >= 0 && e < 0.25) f = Math.max(f, (1 - e / 0.25) * 0.12 * (b.size / 200));
        }
        return { flash: f };
      },
      draw: (S, t) => {
        // sky & distant atmosphere
        S.world(0.08, (g) => {
          FX.sky(g, sky);
          if (night) FX.stars(g, t, { alpha: 0.35, seed });
          if (time === 'dawn') NF.glow(g, W * 0.5 - dir * 420, groundY - 30, 520, '#ff8a40', 0.35);
        });
        S.world(0.15, (g) => {
          FX.band(g, t, { y: 150, h: 300, color: time === 'dawn' ? '#c06040' : '#7d8a98', alpha: 0.22, speed: 6, seed });
          FX.band(g, t, { y: 290, h: 220, color: '#1a1c22', alpha: 0.6, speed: 9, seed: seed + 3, scale: 2.6 });
        });
        // far ridge / horizon features
        S.cached('battle-far-' + seed, { d: 0.3, fog: { color: time === 'dawn' ? '#3a2220' : '#2a3038', amt: 0.55 } }, (g) => {
          if (terrain === 'mountains') SET.ridge(g, { y: groundY - 120, amp: 160, freq: 0.0018, seed, color: '#0d1014', jag: 1 });
          else if (terrain === 'desert') SET.ridge(g, { y: groundY - 20, amp: 20, freq: 0.002, seed, color: '#1a1612' });
          else if (terrain === 'city-ruins') {
            g.fillStyle = '#0c0d10';
            P.skyline(g, { y: groundY + 10, seed, hmin: 140, hmax: 360, ruin: 0.7 });
          } else SET.ridge(g, { y: groundY - 30, amp: 36, freq: 0.003, seed, color: '#0e1115' });
          if (terrain === 'forest' || terrain === 'bocage' || terrain === 'plains' || terrain === 'river') SET.treeline(g, { y: groundY - 10, h: 90, seed: seed + 2, color: '#0b0d11', density: 0.8 });
          if (terrain === 'jungle') SET.treeline(g, { y: groundY, h: 200, seed: seed + 2, color: '#0a0e0c', kind: 'palm', density: 0.7 });
        });
        S.world(0.32, (g) => {
          FX.horizonFlashes(g, t, { y: groundY - 30, rate: night ? 3 : 1.6, color: '#ffb070', seed, size: night ? 380 : 240 });
          // distant burning village smoke columns
          FX.smoke(g, t, { x: 520 + dir * 200, y: groundY - 10, rise: 520, spread: 160, count: 14, size: 130, color: '#08080a', alpha: 0.7, seed: seed + 5, speed: 0.05, lit: { color: '#ff7a30', alpha: night ? 0.6 : 0.25 }, wind: 120 });
          FX.smoke(g, t, { x: 1450 - dir * 150, y: groundY - 5, rise: 460, spread: 140, count: 12, size: 110, color: '#0a0a0c', alpha: 0.6, seed: seed + 7, speed: 0.06, wind: 100 });
          if (night) FX.fire(g, t, { x: 520 + dir * 200, y: groundY - 5, w: 120, h: 70, seed, intensity: 0.8 });
        });
        S.world(0.45, (g) => FX.fog(g, t, { y: groundY + 10, h: 220, color: time === 'dawn' ? '#8a5a48' : '#6a7684', alpha: weather === 'fog' ? 0.5 : 0.25, seed }));
        // ground
        S.world(0.7, (g) => {
          const gtop = terrain === 'snow' ? '#2a3038' : terrain === 'desert' ? '#3a3024' : '#101216';
          SET.ground(g, { y: groundY, top: gtop, bottom: '#030304', kind: terrain === 'snow' ? 'snow' : 'field', seed });
          if (terrain === 'river') FX.sea(g, t, { horizon: groundY + 60, top: '#0f151c', bottom: '#030507', glintAlpha: 0.2, seed, x0: -800, x1: W + 800 });
        });
        // mid layer: vehicles & troops with rim light
        S.layer({ d: 0.8, rim: [rimFrom(lightDir, keyLight, 2.6, 0.9)], fog: { color: '#2a2e36', amt: 0.28 } }, (g) => {
          g.fillStyle = '#07080a';
          if (units.includes('tanks')) {
            for (let i = 0; i < 3; i++) {
              const span = W + 1400;
              const x = -700 + ((i * 620 + t * 55 * dir + span * 5) % span);
              g.save();
              g.translate(x, groundY + 60 + i * 12);
              g.scale(0.34 * dir, 0.34);
              P.tank(g, tankType, t, { turret: Math.sin(t * 0.3 + i) * 0.03 });
              g.restore();
            }
          }
          if (units.includes('trucks')) {
            for (let i = 0; i < 2; i++) {
              const span = W + 1400;
              const x = -700 + ((i * 900 + 300 + t * 80 * dir + span * 5) % span);
              g.save();
              g.translate(x, groundY + 40);
              g.scale(0.3 * dir, 0.3);
              P.truck(g, t);
              g.restore();
            }
          }
          if (units.includes('cavalry') || units.includes('horses')) {
            for (let i = 0; i < 5; i++) {
              const span = W + 1400;
              const x = -700 + ((i * 260 + t * 120 * dir + span * 5) % span);
              g.save();
              g.translate(x, groundY + 70);
              g.scale(0.42 * dir, 0.42);
              P.horse(g, t + i * 0.3, { rider: units.includes('cavalry') });
              g.restore();
            }
          }
          if (units.includes('artillery') || units.includes('rockets')) {
            g.save();
            g.translate(1500, groundY + 90);
            g.scale(-0.45 * dir, 0.45);
            if (units.includes('rockets')) P.rocketTruck(g, t);
            else P.gun(g, t, { recoil: Math.max(0, Math.sin(t * 1.3)) > 0.97 ? 1 : 0 });
            g.restore();
          }
        });
        // muzzle flashes of artillery
        if (units.includes('artillery') || units.includes('rockets')) {
          S.world(0.8, (g) => {
            const cyc = (t * 0.7) % 1;
            if (cyc < 0.08) NF.glow(g, 1500 - dir * 130, groundY + 20, 160, '#ffd08a', (1 - cyc / 0.08) * 0.9);
            if (units.includes('rockets')) FX.tracers(g, t, { x: 1500, y: groundY, angle: -1.2 - (dir > 0 ? 0 : 0.8), spread: 0.1, count: 8, len: 1200, color: '#ffb060', seed, speed: 0.9 });
          });
        }
        // explosions (mid-ground)
        S.world(0.9, (g) => {
          for (const b of booms) FX.explosion(g, t, b.t, { x: b.x, y: b.y, size: b.size, seed: seed + Math.round(b.x) });
        });
        // near layer: infantry
        S.layer({ d: 1.1, rim: [rimFrom(lightDir, keyLight, 3.2, 0.95)], fog: { color: '#1d2026', amt: 0.1 } }, (g) => {
          if (units.includes('infantry')) {
            const pose = side === 'soviet' && R() < 0.5 ? 'run' : 'march';
            SET.troops(g, t, { x0: -600, x1: W + 600, y: 770, n: 9, s: 1.05, who: troopId, dir, speed: pose === 'run' ? 150 : 55, pose, body: '#050608', seed, spacing: 260 });
          }
          // foreground debris / wire / hedgehog silhouettes
          g.fillStyle = '#030304';
          SET.ridge(g, { y: 800, amp: 30, freq: 0.006, seed: seed + 11, color: '#030304', x0: -800, x1: W + 800 });
          if (terrain !== 'snow' && terrain !== 'desert') P.wire(g, 1200, 1900, 790, { h: 90, gap: 180 });
          if (terrain === 'beach-head') {
            g.save();
            g.translate(400, 800);
            P.hedgehog(g, 1.1);
            g.restore();
          }
        });
        // weather overlays
        S.world(1.3, (g) => {
          if (weather === 'rain') FX.rain(g, t, { count: 420, alpha: 0.28, seed });
          if (weather === 'snow' || terrain === 'snow') FX.snow(g, t, { count: 320, alpha: 0.75, seed, wind: 60 * dir });
          if (weather === 'dust' || terrain === 'desert') FX.band(g, t, { y: 620, h: 420, color: '#b8986a', alpha: 0.16, speed: 40 * dir, seed, tex: 'fog' });
          if (weather === 'smoke') FX.band(g, t, { y: 560, h: 520, color: '#20232a', alpha: 0.35, speed: 18 * dir, seed: seed + 9, tex: 'fog' });
          FX.embers(g, t, { x: W * 0.5, y: H + 40, w: W * 1.4, h: 700, count: night ? 80 : 30, seed, size: 2.6 });
        });
      },
    };
    return shot;
  };

  // ================================================================== CONFERENCE
  const ROOMS = {
    chancellery: { wall: ['#16130f', '#070605'], pattern: 'panels', windows: 3, lamp: 'chandelier', flags: ['de'], cloth: null, light: LIGHT.lamp },
    kremlin: { wall: ['#14120e', '#070605'], pattern: 'panels', windows: 2, lamp: 'green', flags: [], cloth: '#0b1a12', light: LIGHT.lamp, map: true },
    office: { wall: ['#121418', '#060606'], pattern: 'panels', windows: 1, blinds: true, lamp: 'green', flags: [], light: LIGHT.lamp },
    palace: { wall: ['#1c1a17', '#0a0908'], pattern: 'panels', windows: 3, lamp: 'chandelier', flags: [], cloth: '#0d0d0d', light: '#ffd49a' },
    hall: { wall: ['#191612', '#080706'], pattern: 'stone', windows: 3, lamp: 'chandelier', flags: [], light: '#ffcf8a' },
    tent: { wall: ['#1a160f', '#0a0806'], pattern: 'none', windows: 0, lamp: 'lantern', flags: [], light: '#ffae5a', canvas: true },
    'train-car': { wall: ['#171210', '#080605'], pattern: 'panels', windows: 4, lamp: 'sconce', flags: [], cloth: '#0d0d0d', light: '#ffc27a', narrow: true },
    'ship-deck': { outdoor: true, light: '#dfe6ee' },
    villa: { wall: ['#26231e', '#0d0c0a'], pattern: 'none', windows: 2, lamp: 'none', flags: [], light: '#ffe2b0', palms: true },
    bunker: { wall: ['#16171a', '#060607'], pattern: 'concrete', windows: 0, lamp: 'bulb', flags: [], light: '#e8d8b0', low: true },
    parliament: { wall: ['#17140f', '#070605'], pattern: 'panels', windows: 2, lamp: 'chandelier', flags: [], light: '#ffd49a', benches: true },
  };
  K.conference = function (scene, film) {
    const p = scene.params || {};
    const roomKey = ROOMS[p.room] ? p.room : 'palace';
    const room = ROOMS[roomKey];
    const action = p.action || 'discussion';
    const night = p.time === 'night' || roomKey === 'bunker';
    const seed = NF.seedOf(film.id + roomKey + action + (scene.caption ? scene.caption.en : ''));
    const R = NF.rng(seed);
    let chars = (scene.characters || []).filter((c) => c !== 'narrator' && c !== 'crowd');
    if (!chars.length) chars = ['officer', 'officer'];
    if (chars.length > 6) chars = chars.slice(0, 6);
    const n = chars.length;
    const standing = action === 'toast' || action === 'handshake' || action === 'argument' || (action === 'signing' && n > 2) || room.outdoor;
    const s = 1.62;
    const floorY = 760;
    // layout: positions along x, facing the centre
    const cx = 960;
    const spread = n === 1 ? 0 : Math.min(760, 260 * (n - 1));
    const pos = {};
    const layout = chars.map((id, i) => {
      let x = n === 1 ? cx + 120 : cx - spread / 2 + (spread * i) / (n - 1);
      if (action === 'handshake' && n >= 2 && i < 2) x = cx + (i === 0 ? -95 : 95);
      if (action === 'handshake' && i >= 2) x = cx + (i % 2 ? 1 : -1) * (330 + (i - 2) * 120);
      const face = n === 1 ? -1 : x < cx - 1 ? 1 : x > cx + 1 ? -1 : i % 2 ? -1 : 1;
      pos[id] = { x, y: floorY - (standing ? 250 : 190) };
      return { id, x, face };
    });
    // signing: first character signs seated at centre, others stand behind
    if (action === 'signing') {
      layout.forEach((L, i) => {
        if (i === 0) {
          L.x = cx - 60;
          L.face = 1;
          L.sign = true;
        } else {
          L.x = cx - 380 + i * 250 + (i > 1 ? 120 : 0);
          L.face = L.x < cx ? 1 : -1;
        }
        pos[L.id] = { x: L.x, y: floorY - (L.sign ? 190 : 250) };
      });
    }
    const wide = { x: 960, y: 400, z: 1.0 };
    let segs = null;
    const closeIds = chars.filter((id) => !NF.charSpec(id).generic);
    const inserts = action === 'signing' ? ['sign'] : action === 'toast' ? ['toast'] : action === 'handshake' ? ['hands'] : action === 'reading' ? ['paper'] : [];
    const confSeg = (info, t) => {
      if (!segs) segs = NF.shots.plan(info.lines, info.dur, { closeIds, inserts, establish: 2.8 });
      return NF.shots.at(segs, t);
    };
    // over-the-shoulder close-up of the speaker
    function drawClose(S, t, info, seg) {
      const L = layout.find((q) => q.id === seg.who) || layout[0];
      const face = L.x <= 960 ? 1 : -1;
      const lights = [];
      if (room.lamp === 'chandelier') lights.push({ x: face > 0 ? 1450 : 470, y: 120, r: 70, color: '#ffcf8a' }, { x: face > 0 ? 1750 : 170, y: 190, r: 45, color: '#ffcf8a' });
      else if (room.lamp === 'green' || room.lamp === 'lantern' || room.lamp === 'bulb') lights.push({ x: face > 0 ? 1350 : 570, y: 90, r: 80, color: room.light });
      else lights.push({ x: face > 0 ? 1500 : 420, y: 160, r: 60, color: room.light });
      if (room.windows && !room.narrow) lights.push({ x: face > 0 ? 1650 : 270, y: 330, r: 120, color: '#9fb2c8' });
      NF.shots.closeBg(S, t, { wall: room.wall, lights, seed, windowGlow: room.windows ? { x: face > 0 ? 1200 : 0, w: 720, color: '#9fb2c8', alpha: night ? 0.04 : 0.1 } : null });
      // flags behind in close-ups
      // (the symbol-free German placeholder banner reads as a fake party flag: left out)
      const flags = (p.flags || room.flags || []).filter((f) => f !== 'de');
      if (flags.length) {
        S.layer({ d: 0.5, blur: 0.9, alpha: 0.8 }, (g) => {
          g.save();
          g.translate(face > 0 ? 1500 : 420, 760);
          P.flag(g, { nation: flags[0], h: 700, w: 260, fh: 170, t, wind: 0.2, shade: 0.5, body: '#050505' });
          g.restore();
        });
      }
      NF.shots.bust(S, t, { who: L.id, hats: room.outdoor ? 'all' : 'none', face, u: 300, key: { color: room.light, side: roomKey === 'bunker' ? 'front' : 'front', amt: night ? 0.85 : 1 }, backColor: '#8fa6c8', speaking: speaking(info, L.id), seed: seed + 3 });
      // the listener's shoulder in the foreground (over-the-shoulder framing)
      const other = layout.find((q) => q.id !== L.id);
      if (other) {
        S.layer({ d: 1.5, blur: 1, alpha: 0.95 }, (g) => {
          NF.drawBust(g, other.id, { x: face > 0 ? 1880 : 40, y: 520, u: 330, face: -face, t, seed: seed + 9, body: '#020202', key: { side: 'back' } });
        });
      }
      S.world(1.1, (g) => FX.smoke(g, t, { x: face > 0 ? 900 : 1000, y: 700, rise: 700, spread: 700, count: 8, size: 360, color: '#b0a08a', alpha: 0.06, seed, speed: 0.03, tex: 'puff2', wind: 50 * face }));
    }
    const flashes = [];
    if (action === 'photograph' || action === 'handshake' || action === 'signing') for (let i = 0; i < 6; i++) flashes.push(0.8 + i * 1.1 + R() * 0.6);
    const shot = {
      segAt: confSeg,
      info3d: { layout, room, roomKey, action, standing, chars, night, seed, flags: p.flags || room.flags || [] },
      minDur: 7,
      grade: { sat: 0.7, contrast: 1.16, bloom: 0.75, thresh: 0.52, htint: [0.035, 0.015, -0.015], stint: [0, 0.005, 0.018] },
      cam: (t, info) => {
        const seg = confSeg(info, t);
        const d = SET.drift(t, 0.45, seed);
        if (seg.type !== 'wide') {
          const k = NF.clamp((t - seg.a) / Math.max(1, seg.b - seg.a));
          return { x: 960, y: 402, z: 1.0 + 0.07 * k, sx: d.sx * 0.6, sy: d.sy * 0.6 };
        }
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        return { x: 960 + NF.lerp(-40, 40, k), y: 400, z: NF.lerp(1.0, 1.12, k), sx: d.sx, sy: d.sy };
      },
      post: (t) => {
        let f = 0;
        for (const ft of flashes) {
          const e = t - ft;
          if (e >= 0 && e < 0.18) f = Math.max(f, (1 - e / 0.18) * 0.35);
        }
        return { flash: f };
      },
      draw: (S, t, info) => {
        const lightC = room.light;
        const seg = confSeg(info, t);
        if (seg.type === 'close') return drawClose(S, t, info, seg);
        if (seg.type === 'insert') {
          const lt = t - seg.a;
          if (seg.ins === 'sign') return NF.shots.insertSign(S, t, { seg, doc: (p.document && (p.document[info.lang] || p.document.en)) || (info.lang === 'tr' ? 'ANTLAŞMA' : 'AGREEMENT'), signer: layout[0].id, lamp: lightC, seed });
          if (seg.ins === 'toast') return NF.shots.insertToast(S, lt, { lamp: lightC, seed, n: Math.min(3, Math.max(2, n)) });
          if (seg.ins === 'hands') return NF.shots.insertHands(S, lt, { seed });
          if (seg.ins === 'paper') return NF.shots.insertPaper(S, lt, { lamp: lightC, seed, seg, head: scene.caption });
        }
        if (room.outdoor) return drawDeck(S, t, info);
        // background room
        S.cached('conf-room-' + seed, { d: 0.8 }, (g) => {
          SET.wall(g, { top: room.wall[0], bottom: room.wall[1], pattern: room.pattern, wainscot: room.low ? 0 : 0.7 });
          if (room.canvas) {
            g.fillStyle = 'rgba(255,220,160,0.035)';
            for (let x = -600; x < W + 600; x += 140) {
              g.beginPath();
              g.moveTo(x, -200);
              g.lineTo(x + 70, H);
              g.lineTo(x + 76, H);
              g.lineTo(x + 6, -200);
              g.fill();
            }
          }
          if (room.low) {
            g.fillStyle = '#050505';
            g.fillRect(-600, -200, W + 1200, 260);
            g.fillStyle = '#0c0c0d';
            for (let i = 0; i < 4; i++) g.fillRect(-600, 90 + i * 22, W + 1200, 8);
          }
          if (room.map) {
            g.fillStyle = '#0b0c0a';
            g.fillRect(1180, 120, 520, 330);
            g.strokeStyle = 'rgba(200,190,160,0.12)';
            g.lineWidth = 2;
            g.strokeRect(1190, 130, 500, 310);
            g.beginPath();
            g.moveTo(1230, 250);
            g.bezierCurveTo(1350, 180, 1450, 330, 1650, 220);
            g.moveTo(1260, 380);
            g.bezierCurveTo(1400, 320, 1500, 420, 1660, 350);
            g.stroke();
          }
          if (room.benches) {
            g.fillStyle = '#060504';
            for (let r = 0; r < 4; r++) g.fillRect(-600, 420 + r * 70, W + 1200, 16);
          }
        });
        // windows
        if (room.windows) {
          S.world(0.8, (g) => {
            const nw = room.windows;
            for (let i = 0; i < nw; i++) {
              const ww = room.narrow ? 170 : 240, wh = room.narrow ? 220 : 470;
              const x = room.narrow ? 150 + i * 460 : nw === 1 ? 260 : 180 + i * ((W - 420) / (nw - 1)) - ww / 2;
              const y = room.narrow ? 170 : 70;
              if (nw > 1 && !room.narrow && Math.abs(x + ww / 2 - 960) < 200) continue;
              SET.window(g, t, {
                x, y, w: ww, h: wh, rain: p.weather === 'rain', curtains: !room.narrow, mullions: 1, blinds: room.blinds ? 0.45 : 0,
                outside: (c, r) => {
                  if (room.palms) {
                    c.fillStyle = NF.linear(c, 0, r.y, 0, r.y + r.h, NF.fx.SKIES.dusk);
                    c.fillRect(r.x, r.y, r.w, r.h);
                    c.fillStyle = '#060808';
                    c.save();
                    c.translate(r.x + r.w * 0.5, r.y + r.h);
                    c.scale(0.5, 0.5);
                    P.palm(c, 700, t, seed + i);
                    c.restore();
                  } else if (room.narrow) {
                    // Compiègne forest glade outside the carriage
                    c.fillStyle = NF.linear(c, 0, r.y, 0, r.y + r.h, [[0, '#2a3038'], [1, '#48525a']]);
                    c.fillRect(r.x, r.y, r.w, r.h);
                    c.save();
                    c.translate(r.x, r.y + r.h);
                    SET.treeline(c, { y: 0, x0: 0, x1: r.w, h: r.h * 0.9, seed: seed + i, color: '#0c0f12', kind: 'mixed' });
                    c.restore();
                  } else SET.roofs(c, r, { sky: night ? 'night' : 'overcast', seed: seed + i, t, color: night ? '#05070a' : '#151a20' });
                },
              });
              if (!night) FX.shaft(g, t, { x: x + ww / 2, y: y + wh * 0.4, angle: 1.05 + (x < 960 ? -0.25 : 0.25), len: 900, w0: ww * 0.9, w1: ww * 2.4, color: '#b8c8dc', alpha: 0.05, motes: 20, seed: seed + i });
            }
          });
        }
        // flags on poles
        S.layer({ d: 0.85, rim: [rimFrom([0, -1], lightC, 2.4, 0.6)] }, (g) => {
          const flags = (p.flags || room.flags || []).slice(0, 2);
          flags.forEach((nat, i) => {
            g.save();
            g.translate(i === 0 ? 300 : 1640, 700);
            g.fillStyle = '#060606';
            P.flag(g, { nation: nat, h: 520, w: 170, fh: 110, t, wind: 0.25, shade: 0.45, body: '#060606' });
            g.restore();
          });
        });
        // lamps
        S.world(0.95, (g) => {
          if (room.lamp === 'chandelier') {
            for (const lx of [640, 1280]) {
              g.fillStyle = '#060606';
              g.fillRect(lx - 1, -200, 2, 250);
              for (let k = 0; k < 7; k++) {
                const a = (k / 7) * NF.TAU;
                const px = lx + Math.cos(a) * 60, py = 60 + Math.sin(a) * 14;
                NF.glow(g, px, py, 40, '#ffd08a', 0.45 * (0.9 + 0.1 * NF.flicker(t, k + seed, 4)));
              }
              NF.glow(g, lx, 60, 260, '#ffc070', 0.22);
            }
          } else if (room.lamp === 'green') {
            FX.lamp(g, t, { x: 960, y: 170, color: '#ffc27a', r: 46, cone: 520, spread: 1100, alpha: 0.17, seed, shade: true });
          } else if (room.lamp === 'lantern') {
            FX.lamp(g, t, { x: 960, y: 190, color: '#ffa850', r: 30, cone: 560, spread: 900, alpha: 0.2, seed, flick: 0.15 });
          } else if (room.lamp === 'bulb') {
            FX.lamp(g, t, { x: 960, y: 140, color: '#f2e2b8', r: 22, cone: 620, spread: 1000, alpha: 0.2, seed, flick: 0.25, shade: false });
          } else if (room.lamp === 'sconce') {
            for (const lx of [420, 960, 1500]) NF.glow(g, lx, 150, 120, '#ffc27a', 0.35);
          }
        });
        // table behind figures (top surface) and figures
        const tableTop = floorY - 78 * s;
        S.layer({ d: 1, rim: [rimFrom([0, -1], lightC, 3.4, 1), rimFrom([-0.9, -0.3], '#8fa3bf', 2.2, night ? 0.25 : 0.5)], fog: { color: '#15161a', amt: 0.06 } }, (g) => {
          g.fillStyle = '#060607';
          const tw = Math.max(900, spread + 520);
          // chairs behind seated figures
          layout.forEach((L) => {
            if (!standing || L.sign) {
              g.save();
              g.translate(L.x - L.face * 34, floorY);
              g.scale(1.6, 1.6);
              P.chair(g, L.face);
              g.restore();
            }
          });
          layout.forEach((L, i) => {
            const id = L.id;
            let pose = 'sit_listen';
            if (L.sign) pose = 'sit_write';
            else if (standing) {
              pose = speaking(info, id) ? (action === 'argument' ? 'fist' : 'gesture') : i % 2 ? 'behind' : 'stand';
              if (action === 'toast') pose = 'toast';
              if (action === 'handshake' && i < 2) pose = 'handshake';
            } else {
              pose = speaking(info, id) ? 'sit_talk' : action === 'reading' && i === 0 ? 'sit_read' : action === 'toast' ? 'sit_toast' : 'sit_listen';
            }
            NF.drawFigure(g, id, { x: L.x, y: floorY, s, face: L.face, pose, t, speaking: speaking(info, id), seed: seed + i * 7, body: '#050506' });
          });
          // table (front panel hides legs of seated figures)
          if (!standing || action === 'signing') {
            g.fillStyle = '#070606';
            g.fillRect(cx - tw / 2, tableTop, tw, 16);
            g.fillStyle = '#040404';
            g.fillRect(cx - tw / 2 + 10, tableTop + 16, tw - 20, floorY - tableTop);
            if (room.cloth) {
              g.fillStyle = room.cloth;
              g.fillRect(cx - tw / 2 - 6, tableTop - 2, tw + 12, 60);
            }
          }
        });
        // papers, glasses, lamp pools on the table
        S.world(1, (g) => {
          if (!standing || action === 'signing') {
            for (let i = 0; i < n + 2; i++) {
              const x = cx - spread / 2 - 120 + i * ((spread + 240) / (n + 1));
              g.fillStyle = 'rgba(225,218,200,0.55)';
              g.save();
              g.translate(x, tableTop - 2);
              g.transform(1, 0, -0.9, 0.25, 0, 0);
              g.fillRect(-40, -30, 80, 30);
              g.restore();
            }
            NF.glow(g, cx, tableTop, 360, lightC, 0.2);
          }
          if (action === 'signing') {
            // the document under the pen, glowing
            g.fillStyle = 'rgba(235,228,210,0.85)';
            g.save();
            g.translate(cx + 30, tableTop - 3);
            g.transform(1, 0, -0.9, 0.25, 0, 0);
            g.fillRect(-60, -44, 120, 44);
            g.restore();
            NF.glow(g, cx + 30, tableTop - 6, 120, '#fff0d0', 0.35);
          }
          // cigar / pipe smoke curling in the lamp light
          FX.smoke(g, t, { x: cx, y: tableTop - 80, rise: 420, spread: 500, count: 9, size: 240, color: '#b0a08a', alpha: 0.07, seed, speed: 0.025, tex: 'puff2', wind: 40 });
        });
        // photographers with flashbulbs at the edges
        if (flashes.length) {
          S.layer({ d: 1.3, blur: 0.5 }, (g) => {
            g.fillStyle = '#020202';
            const ph = Object.assign({}, NF.charSpec('journalist'));
            NF.drawFigure(g, ph, { x: 120, y: 980, s: 2.4, face: 1, pose: 'paper', t, seed: seed + 50, body: '#020202', tiny: true });
            NF.drawFigure(g, ph, { x: 1820, y: 990, s: 2.4, face: -1, pose: 'paper', t, seed: seed + 51, body: '#020202', tiny: true });
          });
          S.world(1.3, (g) => {
            for (const ft of flashes) {
              const e = t - ft;
              if (e >= 0 && e < 0.3) {
                const x = ft * 97 % 2 < 1 ? 200 : 1760;
                NF.glow(g, x, 560, 500, '#f6f2ff', (1 - e / 0.3) * 0.9);
              }
            }
          });
        }
      },
    };

    function drawDeck(S, t, info) {
      // outdoor ship deck: sea horizon, turrets, rows of sailors, principals at a table
      S.world(0.1, (g) => {
        FX.sky(g, p.time === 'dawn' ? 'dawn' : 'overcast');
        FX.band(g, t, { y: 180, h: 300, color: '#9aa8b6', alpha: 0.22, speed: 5, seed });
      });
      S.world(0.25, (g) => {
        FX.sea(g, t, { horizon: 420, top: '#1b2430', bottom: '#060a0e', glintAlpha: 0.25, seed });
        g.fillStyle = '#10151b';
        for (let i = 0; i < 4; i++) {
          g.save();
          g.translate(200 + i * 480, 420);
          g.scale(0.12, 0.12);
          P.ship(g, i % 2 ? 'destroyer' : 'battleship', t);
          g.restore();
        }
      });
      S.cached('deck-struct-' + seed, { d: 0.7, rim: [rimFrom([0.2, -1], '#cfd8e2', 3, 0.8)], fog: { color: '#39424c', amt: 0.3 } }, (g) => {
        g.fillStyle = '#0a0c10';
        // superstructure and a big gun turret
        g.fillRect(1250, 120, 500, 480);
        P.poly(g, [1250, 120, 1400, 30, 1600, 30, 1750, 120]);
        g.fillRect(-300, 470, 700, 130);
        g.fillRect(250, 488, 900, 34);
        g.fillRect(250, 530, 900, 34);
      });
      S.world(0.9, (g) => {
        g.fillStyle = '#0c0d0f';
        g.fillRect(-600, 600, W + 1200, 400);
        g.strokeStyle = 'rgba(200,200,190,0.05)';
        g.lineWidth = 2;
        for (let x = -600; x < W + 600; x += 70) {
          g.beginPath();
          g.moveTo(x, 600);
          g.lineTo(x + (x - 960) * 0.3, H + 200);
          g.stroke();
        }
      });
      S.layer({ d: 0.95, rim: [rimFrom([0.3, -1], '#dfe6ee', 2.6, 0.8)], fog: { color: '#2a3038', amt: 0.18 } }, (g) => {
        // ranks of officers and sailors watching
        const sailor = NF.charSpec('sailor'), officer = NF.charSpec('officer');
        for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) {
          const x = -200 + i * 150 + (r % 2) * 70;
          if (x > 520 && x < 1400 && r < 2) continue;
          NF.drawFigure(g, i % 3 ? sailor : officer, { x, y: 650 + r * 16, s: 0.95 - r * 0.08, face: x < 960 ? 1 : -1, pose: 'attention', t, seed: seed + i + r * 20, body: '#07080a', tiny: true });
        }
      });
      S.layer({ d: 1, rim: [rimFrom([0.3, -1], '#e6ecf2', 3.4, 1)], fog: { color: '#1e242b', amt: 0.06 } }, (g) => {
        g.fillStyle = '#060607';
        // table with green cloth
        g.fillRect(760, 640, 400, 14);
        g.fillStyle = '#0a130e';
        g.fillRect(756, 636, 408, 50);
        layout.forEach((L, i) => {
          const pose = speaking(info, L.id) ? 'paper' : L.sign ? 'lean_table' : 'attention';
          NF.drawFigure(g, L.id, { x: L.x, y: 770, s, face: L.face, pose, t, speaking: speaking(info, L.id), seed: seed + i * 5, body: '#050506' });
        });
        // microphones
        g.fillStyle = '#050505';
        g.save();
        g.translate(1000, 770);
        g.scale(1.4, 1.4);
        P.microphone(g, 'cluster');
        g.restore();
      });
      S.world(1.2, (g) => FX.band(g, t, { y: 300, h: 500, color: '#c8d0d8', alpha: 0.06, speed: 12, seed, tex: 'fog' }));
    }
    return shot;
  };
})();
