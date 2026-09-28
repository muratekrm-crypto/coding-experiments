/* Noir Film engine — war kits: naval, air, city, street, landing, atomic. */
(function () {
  'use strict';
  const NF = window.NF;
  const W = NF.W, H = NF.H;
  const P = NF.props, SET = NF.sets, FX = NF.fx;
  const K = NF.KITS;
  const seedFor = (film, scene, extra) => NF.seedOf(film.id + (scene.kit || '') + (extra || '') + (scene.caption ? scene.caption.en : ''));
  const yearOf = (film) => +(String(film.id).slice(0, 4)) || 1942;
  const drift = (t, a, s) => SET.drift(t, a, s);

  // ---------------------------------------------------------------- shared sea helpers
  function swells(g, t, y, color, seed, amp = 22, n = 3) {
    for (let r = 0; r < n; r++) {
      const yy = y + r * 70;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(-800, H + 400);
      for (let x = -800; x <= W + 800; x += 20) {
        const h = Math.sin(x * 0.006 + t * (0.8 + r * 0.2) + r * 2) * amp * (1 + r * 0.5) + NF.fbm(x * 0.004 + t * 0.1, r + seed, 3, seed) * amp * 2;
        g.lineTo(x, yy - h);
      }
      g.lineTo(W + 800, H + 400);
      g.fill();
    }
  }
  function splash(g, t, t0, x, y, s = 1) {
    const e = t - t0;
    if (e < 0 || e > 2.6) return;
    const k = e / 2.6;
    const rise = Math.sin(Math.PI * Math.min(1, e / 1.7));
    const img = NF.tinted('puff2', '#d8e0e8');
    g.save();
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const sz = (50 + 70 * u) * s * (0.6 + 0.4 * rise);
      const px = x + (NF.hash(i * 7 + Math.round(x)) - 0.5) * 60 * s * (0.4 + u);
      const py = y - u * 260 * s * rise;
      g.globalAlpha = 0.55 * (1 - k) * (1 - u * 0.5);
      g.drawImage(img, px - sz / 2, py - sz / 2, sz, sz);
    }
    g.restore();
    NF.glow(g, x, y - 120 * s * rise, 110 * s, '#dfe8f0', 0.12 * (1 - k));
  }
  function starShell(g, t, t0, x, y0) {
    const e = t - t0;
    if (e < 0 || e > 7) return 0;
    const y = y0 + e * 22;
    const a = e < 0.3 ? e / 0.3 : 1 - (e - 0.3) / 6.7;
    NF.glow(g, x, y, 420, '#fff2c8', 0.35 * a);
    NF.glow(g, x, y, 40, '#ffffff', 0.9 * a);
    g.save();
    g.strokeStyle = `rgba(220,220,220,${0.3 * a})`;
    g.beginPath();
    g.moveTo(x, y - 8);
    g.lineTo(x - 10, y - 60);
    g.stroke();
    g.restore();
    return a;
  }

  // ================================================================== NAVAL
  K.naval = function (scene, film) {
    const p = scene.params || {};
    const type = p.type || 'convoy';
    const seed = seedFor(film, scene, type);
    const R = NF.rng(seed);
    const night = p.time === 'night' || (p.time == null && (type === 'surface-battle' || type === 'u-boat'));
    const storm = p.weather === 'storm';
    const fog = p.weather === 'fog';
    const horizon = type === 'periscope' ? 430 : 430;
    const shots = [];
    for (let i = 0; i < 10; i++) shots.push({ t: 0.5 + i * 0.9 + R() * 0.5, x: 200 + R() * 1500, y: horizon + 30 + R() * 200 });
    const year = yearOf(film);
    const keyC = night ? '#ffc98a' : '#cfd8e2';
    const shot = {
      minDur: 7,
      grade: { sat: 0.62, contrast: 1.18, bloom: night ? 1.0 : 0.7, thresh: 0.48, stint: [0, 0.008, 0.022] },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        const d = drift(t, storm ? 1.6 : 0.8, seed);
        const roll = type === 'periscope' ? 0 : Math.sin(t * 0.6) * 0.012 * (storm ? 2 : 1);
        return { x: NF.lerp(900, 1020, k), y: 402 + Math.sin(t * 0.7) * (storm ? 16 : 6), z: NF.lerp(1.02, 1.12, k), rot: roll, sx: d.sx, sy: d.sy };
      },
      post: (t) => {
        let f = 0;
        if (type === 'surface-battle' || type === 'harbor-attack' || type === 'carrier-battle') {
          for (const s of shots) {
            const e = t - s.t;
            if (e >= 0 && e < 0.2) f = Math.max(f, (1 - e / 0.2) * (night ? 0.18 : 0.08));
          }
        }
        return { flash: f };
      },
      draw: (S, t) => {
        if (type === 'periscope') return periscope(S, t);
        // sky
        S.world(0.06, (g) => {
          FX.sky(g, night ? 'night' : storm ? 'storm' : type === 'harbor-attack' ? 'dawn' : 'overcast', -420, horizon + 40);
          if (night) FX.moon(g, 1500, 150, 26, { halo: 0.6 });
        });
        S.world(0.12, (g) => {
          FX.band(g, t, { y: 150, h: 300, color: night ? '#56687e' : '#aab4be', alpha: 0.2, speed: 8, seed });
          FX.band(g, t, { y: 320, h: 200, color: '#161a20', alpha: 0.55, speed: 12, seed: seed + 5, scale: 2.8 });
        });
        // distant gun flashes / star shells
        if (type === 'surface-battle') S.world(0.2, (g) => {
          starShell(g, t, 0.8, 700, 180);
          starShell(g, t, 3.5, 1400, 140);
          FX.horizonFlashes(g, t, { y: horizon - 10, rate: 3.2, color: '#ffcf8a', seed, size: 300 });
        });
        if (type === 'harbor-attack') S.cached('pearl-hills-' + seed, { d: 0.25, fog: { color: '#4a3a3a', amt: 0.55 } }, (g) => {
          g.fillStyle = '#12100f';
          g.save();
          g.translate(960, horizon + 6);
          P.landmark.harbourHills(g);
          g.restore();
        });
        // sea
        S.world(0.35, (g) => {
          const reflect = [];
          if (night) reflect.push({ x: 1500, color: '#c8d4e4', w: 60, alpha: 0.35 });
          if (type === 'sinking' || type === 'harbor-attack' || type === 'evacuation') reflect.push({ x: 800, color: '#ff8a40', w: 120, alpha: 0.5 });
          FX.sea(g, t, { horizon, top: night ? '#0b1118' : storm ? '#1a2128' : '#1c252e', bottom: '#030507', glint: night ? '#8ea6c0' : '#b8c4cc', glintAlpha: 0.25, reflect, seed, swell: storm ? 2 : 1 });
        });
        // distant ships
        S.layer({ d: 0.4, rim: NF.rig([0.4, -1], keyC, 1.1), fog: { color: night ? '#10161e' : '#4a525a', amt: fog ? 0.7 : 0.45 } }, (g) => {
          g.fillStyle = '#0b0d10';
          const kinds = type === 'convoy' ? ['merchant', 'merchant', 'destroyer', 'merchant', 'merchant'] : type === 'landing-fleet' ? ['lst', 'merchant', 'destroyer', 'lst', 'cruiser', 'lst'] : type === 'carrier-battle' ? ['carrier', 'cruiser', 'destroyer'] : type === 'evacuation' ? ['destroyer', 'smallboat', 'smallboat', 'destroyer'] : ['battleship', 'cruiser', 'destroyer'];
          kinds.forEach((kd, i) => {
            g.save();
            g.translate(150 + i * (1700 / kinds.length) + ((t * 8) % 60), horizon + 8 + (i % 2) * 6);
            g.scale(0.11, 0.11);
            P.ship(g, kd, t, { elev: 0.2 });
            g.restore();
          });
        });
        // explosions & splashes on the horizon line
        if (type !== 'convoy' || R() > 0) S.world(0.45, (g) => {
          if (type === 'surface-battle' || type === 'carrier-battle' || type === 'harbor-attack') {
            for (const s2 of shots) splash(g, t, s2.t + 0.3, s2.x, horizon + 60 + (s2.y - horizon) * 0.4, 0.8);
          }
          if (type === 'harbor-attack' || type === 'sinking' || type === 'evacuation' || type === 'convoy' || type === 'u-boat') {
            FX.smoke(g, t, { x: 800, y: horizon + 20, rise: 500, spread: 220, count: 16, size: 180, color: '#060607', alpha: 0.85, seed, speed: 0.05, lit: { color: '#ff7a30', alpha: 0.55 }, wind: 160 });
            FX.fire(g, t, { x: 800, y: horizon + 26, w: 160, h: 70, seed, intensity: 0.9 });
          }
          if (type === 'harbor-attack') {
            FX.smoke(g, t, { x: 1250, y: horizon + 30, rise: 560, spread: 240, count: 16, size: 200, color: '#050506', alpha: 0.9, seed: seed + 3, speed: 0.045, lit: { color: '#ff7a30', alpha: 0.4 }, wind: 140 });
            FX.flak(g, t, { x0: 200, x1: 1700, y0: 80, y1: 330, seed });
          }
        });
        // hero ship (mid-ground)
        S.layer({ d: 0.7, rim: NF.rig([0.5, -1], type === 'sinking' ? '#ff9a4a' : keyC, 2.2, '#6f86a8'), fog: { color: night ? '#0e141b' : '#3a444e', amt: 0.18 } }, (g) => {
          g.fillStyle = '#07080a';
          const hero = type === 'u-boat' ? 'uboat' : type === 'carrier-battle' ? 'carrier' : type === 'convoy' ? 'merchant' : type === 'evacuation' ? 'destroyer' : type === 'landing-fleet' ? 'lst' : year >= 1944 && type === 'surface-battle' ? 'battleship' : 'cruiser';
          g.save();
          const bob = Math.sin(t * 0.9) * 6;
          g.translate(type === 'sinking' ? 820 : 1150 - ((t * 14) % 400), horizon + 120 + bob);
          if (type === 'sinking') g.rotate(0.08 + t * 0.006);
          g.scale(0.36, 0.36);
          P.ship(g, type === 'sinking' ? 'merchant' : hero, t, { elev: 0.15 + Math.sin(t) * 0.02 });
          g.restore();
          // muzzle flashes from the hero ship
          if (type === 'surface-battle') {
            const cyc = (t * 0.55) % 1;
            if (cyc < 0.06) NF.glow(g, 1150 - ((t * 14) % 400) + 280, horizon + 60, 280, '#ffe0a0', 1 - cyc / 0.06);
          }
          // small boats & men for evacuation
          if (type === 'evacuation') {
            for (let i = 0; i < 6; i++) {
              g.save();
              g.translate(100 + i * 260 + ((t * 20) % 200), horizon + 240 + (i % 2) * 40);
              g.scale(0.28, 0.28);
              P.ship(g, 'smallboat', t);
              g.restore();
            }
          }
        });
        // foreground swell / beach
        S.layer({ d: 1.2, rim: NF.rig([0.3, -1], night ? '#8ea6c0' : '#c8d4dc', 1.8) }, (g) => {
          if (type === 'evacuation') {
            g.fillStyle = '#0a0a0b';
            g.fillRect(-800, H - 110, W + 1600, 400);
            SET.troops(g, t, { x0: -600, x1: W + 600, y: H - 60, n: 14, s: 0.9, who: 'soldier_uk', dir: 1, speed: 10, pose: 'march', body: '#050506', seed, spacing: 150, rows: 2 });
          } else swells(g, t, H - 60, '#030405', seed, storm ? 30 : 18, 2);
        });
        // aircraft overhead in some types
        if (type === 'harbor-attack' || type === 'carrier-battle' || type === 'evacuation') S.layer({ d: 0.9, rim: NF.rig([0, -1], keyC, 1.4) }, (g) => {
          g.fillStyle = '#060607';
          const pl = type === 'evacuation' ? 'stuka' : type === 'harbor-attack' ? 'kate' : 'dauntless';
          for (let i = 0; i < 3; i++) {
            const x = ((t * 180 + i * 700) % (W + 1400)) - 700;
            g.save();
            g.translate(x, 180 + i * 60);
            g.rotate(0.12);
            g.scale(0.22, 0.22);
            P.plane(g, pl, t);
            g.restore();
          }
        });
        S.world(1.3, (g) => {
          if (storm) FX.rain(g, t, { count: 500, alpha: 0.3, angle: 0.35, seed });
          if (fog) FX.fog(g, t, { y: horizon + 40, h: 360, color: '#6d7780', alpha: 0.45, seed });
          FX.band(g, t, { y: H - 40, h: 260, color: '#c8d0d8', alpha: 0.08, speed: 30, seed, tex: 'fog' });
        });
      },
    };
    function periscope(S, t) {
      S.world(0.1, (g) => FX.sky(g, night ? 'night' : 'overcast', -420, 460));
      S.world(0.3, (g) => FX.sea(g, t, { horizon: 460, top: '#1a232c', bottom: '#050709', glintAlpha: 0.3, seed, swell: 1.4 }));
      S.layer({ d: 0.45, rim: NF.rig([0.4, -1], '#cfd8e2', 1.4), fog: { color: '#39424c', amt: 0.35 } }, (g) => {
        g.fillStyle = '#0b0d10';
        g.save();
        g.translate(700 + t * 12, 470);
        g.scale(0.3, 0.3);
        P.ship(g, 'merchant', t);
        g.restore();
      });
      S.screen((g) => {
        // circular mask with reticle
        g.save();
        g.fillStyle = '#000';
        g.beginPath();
        g.rect(0, 0, W, H);
        g.arc(W / 2, H / 2 + Math.sin(t * 1.3) * 10, 360, 0, NF.TAU, true);
        g.fill('evenodd');
        g.strokeStyle = 'rgba(0,0,0,0.85)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(W / 2 - 360, H / 2);
        g.lineTo(W / 2 + 360, H / 2);
        g.moveTo(W / 2, H / 2 - 360);
        g.lineTo(W / 2, H / 2 + 360);
        g.stroke();
        for (let i = -6; i <= 6; i++) {
          g.beginPath();
          g.moveTo(W / 2 + i * 50, H / 2 - 10);
          g.lineTo(W / 2 + i * 50, H / 2 + 10);
          g.stroke();
        }
        g.restore();
      });
    }
    return shot;
  };

  // ================================================================== AIR
  K.air = function (scene, film) {
    const p = scene.params || {};
    const type = p.type || 'bomber-stream';
    const seed = seedFor(film, scene, type);
    const below = p.below || (type === 'night-raid' ? 'city' : 'clouds');
    const night = type === 'night-raid' || p.time === 'night';
    const year = yearOf(film);
    let ac = (p.aircraft && p.aircraft.length ? p.aircraft : null) || { 'bomber-stream': [year >= 1943 ? 'b17' : 'he111'], dogfight: ['spitfire', 'bf109'], 'dive-bombing': ['stuka'], 'night-raid': ['lancaster'], paratroopers: ['ju52'], kamikaze: ['zero'], 'carrier-strike': ['dauntless'], airlift: ['ju52'] }[type] || ['b17'];
    ac = ac.filter((a) => P.AIR[a] || P.PLAN[a] || a === 'v2');
    if (!ac.length) ac = ['b17'];
    const keyC = night ? '#ffc98a' : '#dfe6ee';
    const shot = {
      minDur: 7,
      grade: { sat: 0.66, contrast: 1.16, bloom: night ? 1.1 : 0.7, thresh: 0.48 },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        const d = drift(t, 1.2, seed);
        return { x: NF.lerp(880, 1040, k), y: 402, z: NF.lerp(1.0, 1.1, k), rot: type === 'dogfight' ? Math.sin(t * 0.5) * 0.06 : 0, sx: d.sx, sy: d.sy };
      },
      draw: (S, t) => {
        S.world(0.05, (g) => {
          FX.sky(g, night ? 'night' : below === 'desert' ? 'desert' : 'overcast');
          if (night) FX.stars(g, t, { alpha: 0.5, seed });
        });
        S.world(0.12, (g) => {
          if (!night) NF.glow(g, 1500, 120, 520, '#fff4dc', 0.35);
          FX.band(g, t, { y: 140, h: 300, color: night ? '#3a4658' : '#aab4be', alpha: night ? 0.25 : 0.3, speed: 22, seed, scale: 3 });
          FX.band(g, t, { y: 260, h: 220, color: night ? '#0d1119' : '#2a323c', alpha: 0.45, speed: 30, seed: seed + 5, scale: 2.6 });
          FX.band(g, t, { y: 690, h: 420, color: night ? '#1a2230' : '#8a949e', alpha: night ? 0.35 : 0.42, speed: 45, seed: seed + 3, scale: 3.4 });
        });
        if (below === 'city' || type === 'night-raid') {
          S.cached('air-city-' + seed, { d: 0.25, fog: { color: '#3a1c12', amt: 0.3 } }, (g) => {
            g.fillStyle = '#0a0808';
            P.skyline(g, { y: H + 20, seed, hmin: 60, hmax: 180, lit: 0.04, litColor: '#ff9a4a' });
          });
          S.world(0.3, (g) => {
            for (let i = 0; i < 6; i++) FX.fire(g, t, { x: 150 + i * 330, y: H + 10, w: 120, h: 70, seed: i + seed, intensity: 0.9 });
            FX.searchlights(g, t, { base: H + 40, xs: [250, 700, 1250, 1700], alpha: 0.14, len: 1300, sway: 0.4, seed });
            FX.flak(g, t, { x0: 100, x1: 1800, y0: 60, y1: 400, seed });
          });
        } else if (below === 'sea') {
          S.world(0.3, (g) => FX.sea(g, t, { horizon: 620, top: '#1a232c', bottom: '#050709', glintAlpha: 0.25, seed }));
        } else if (below === 'countryside' || below === 'desert' || below === 'snow' || below === 'jungle') {
          S.world(0.25, (g) => {
            SET.ridge(g, { y: 640, amp: 40, seed, color: below === 'desert' ? '#3a3226' : below === 'snow' ? '#56606a' : '#1a1e1c' });
            SET.ground(g, { y: 660, top: below === 'desert' ? '#4a3e2c' : below === 'snow' ? '#6a737c' : '#1c201c', bottom: '#050505', seed });
          });
        }
        // formation / combat
        S.layer({ d: 0.8, rim: NF.rig(night ? [0, 1] : [0.3, -1], night ? '#ff9a4a' : keyC, 1.3, '#6f86a8') }, (g) => {
          g.fillStyle = '#060607';
          if (type === 'bomber-stream' || type === 'night-raid' || type === 'airlift' || type === 'paratroopers') {
            const plan = (type === 'bomber-stream' || type === 'night-raid') && P.PLAN[ac[0]];
            for (let i = 0; i < 7; i++) {
              const row = i % 3, col = Math.floor(i / 3);
              const x = ((t * 90 + col * 420 + row * 150) % (W + 1200)) - 600;
              const y = 180 + row * 110 + col * 30;
              g.save();
              g.translate(x, y);
              if (plan) {
                g.scale(0.11, 0.11);
                P.planform(g, P.PLAN[ac[i % ac.length]] ? ac[i % ac.length] : ac[0], t, { hi: night ? 'rgba(255,200,150,0.35)' : undefined });
              } else {
                g.scale(0.11, 0.11);
                P.plane(g, P.AIR[ac[i % ac.length]] ? ac[i % ac.length] : 'he111', t);
              }
              g.restore();
            }
            if (type === 'paratroopers') {
              for (let i = 0; i < 16; i++) {
                const ph = ((t * 0.12 + i / 16) % 1);
                const x = 200 + (i * 113) % 1500 + Math.sin(t + i) * 20, y = 260 + ph * 500;
                g.beginPath();
                g.arc(x, y - 40, 28, Math.PI, 0);
                g.fill();
                g.strokeStyle = '#060607';
                g.lineWidth = 1.5;
                g.beginPath();
                g.moveTo(x - 28, y - 40);
                g.lineTo(x, y);
                g.lineTo(x + 28, y - 40);
                g.stroke();
                g.fillRect(x - 3, y, 6, 20);
              }
            }
          } else if (type === 'dogfight') {
            const pair = [ac[0], ac[1] || ac[0]];
            for (let i = 0; i < 2; i++) {
              const a = t * 0.6 + i * 0.5;
              const x = 960 + Math.cos(a) * 520 - i * 260, y = 380 + Math.sin(a * 1.3) * 160;
              g.save();
              g.translate(x, y);
              g.rotate(Math.sin(a * 1.3) * 0.5);
              g.scale(-0.24, 0.24);
              P.plane(g, pair[i], t);
              g.restore();
              if (i === 1) FX.tracers(g, t, { x: x - 120, y, angle: Math.PI + Math.sin(a * 1.3) * 0.5, spread: 0.05, count: 4, len: 400, seed, speed: 3 });
            }
            FX.smoke(g, t, { x: 1500, y: 300, rise: -500, spread: 200, count: 10, size: 80, color: '#0a0a0a', alpha: 0.6, seed, speed: 0.12, wind: 300 });
          } else if (type === 'dive-bombing' || type === 'kamikaze' || type === 'carrier-strike') {
            const k = (t * 0.22) % 1;
            const x = 500 + k * 700, y = 100 + k * 480;
            g.save();
            g.translate(x, y);
            g.rotate(0.95);
            g.scale(0.26, 0.26);
            P.plane(g, ac[0], t);
            g.restore();
            if (type !== 'kamikaze' && k > 0.55) {
              g.beginPath();
              g.ellipse(x + (k - 0.55) * 400, y + (k - 0.55) * 700, 10, 26, -0.6, 0, NF.TAU);
              g.fill();
            }
          }
        });
        if (type === 'dive-bombing' || type === 'kamikaze' || type === 'carrier-strike') S.world(0.8, (g) => {
          const k = (t * 0.22) % 1;
          const cyc = Math.floor(t * 0.22);
          FX.explosion(g, (t * 0.22 - cyc) / 0.22, 3.6, { x: 1400, y: 700, size: 220, seed: seed + cyc });
          if (type === 'kamikaze' || type === 'carrier-strike') FX.tracers(g, t, { x: 1500, y: 760, angle: -2.2, spread: 0.4, count: 10, len: 800, seed, speed: 1.2 });
          void k;
        });
        S.world(1.3, (g) => FX.band(g, t, { y: 300, h: 600, color: night ? '#1a2230' : '#b8c0c8', alpha: night ? 0.18 : 0.14, speed: 90, seed: seed + 9, tex: 'fog', scale: 3 }));
      },
    };
    return shot;
  };

  // ================================================================== CITY
  const CITY = {
    london: { lm: [['stpauls', 0.62, 1.0], ['bigben', 0.3, 0.9], ['towerbridge', 0.85, 0.8]] },
    coventry: { lm: [['cathedralRuin', 0.5, 1]] },
    paris: { lm: [['eiffel', 0.32, 1.05], ['notredame', 0.7, 0.8], ['arc', 0.5, 0.7]] },
    berlin: { lm: [['brandenburg', 0.45, 1], ['reichstag', 0.72, 0.9], ['gedaechtnis', 0.2, 0.8]] },
    hamburg: { lm: [['gedaechtnis', 0.4, 1], ['crane', 0.75, 1]] },
    dresden: { lm: [['frauenkirche', 0.5, 1]] },
    moscow: { lm: [['kremlin', 0.45, 1], ['stbasil', 0.75, 0.9]] },
    leningrad: { lm: [['admiralty', 0.45, 1], ['stisaac', 0.72, 0.9]] },
    stalingrad: { lm: [['elevator', 0.4, 1], ['factory', 0.78, 0.9]] },
    kiev: { lm: [['domeGeneric', 0.5, 1]] },
    warsaw: { lm: [['prudential', 0.62, 1], ['gables', 0.3, 0.9]] },
    rotterdam: { lm: [['laurenskerk', 0.5, 1], ['crane', 0.8, 0.9]] },
    rome: { lm: [['stpeters', 0.62, 1], ['colosseum', 0.28, 0.8]] },
    athens: { lm: [['acropolis', 0.5, 1]] },
    belgrade: { lm: [['domeGeneric', 0.4, 1], ['minaret', 0.7, 0.8]] },
    budapest: { lm: [['parliamentBud', 0.5, 1]] },
    prague: { lm: [['hradcany', 0.5, 1]] },
    vienna: { lm: [['stephansdom', 0.5, 1]] },
    amsterdam: { lm: [['gables', 0.5, 1]] },
    oslo: { lm: [['domeGeneric', 0.5, 0.8]] },
    tokyo: { lm: [['pagoda', 0.35, 0.8], ['domeGeneric', 0.7, 0.8]], low: true },
    hiroshima: { lm: [['genbaku', 0.5, 1]], low: true },
    nagasaki: { lm: [['domeGeneric', 0.5, 0.8]], low: true },
    nanjing: { lm: [['citygate', 0.5, 1]] },
    chongqing: { lm: [['hillsHouses', 0.5, 1]] },
    shanghai: { lm: [['customs', 0.5, 1]] },
    singapore: { lm: [['domeGeneric', 0.4, 0.9], ['crane', 0.8, 0.9]] },
    manila: { lm: [['domeGeneric', 0.5, 0.9]] },
    'pearl-harbor': { lm: [['harbourHills', 0.5, 1]] },
    istanbul: { lm: [['hagia', 0.32, 1], ['bluemosque', 0.66, 0.95], ['galata', 0.9, 0.8]] },
    ankara: { lm: [['ankaraCastle', 0.5, 1]] },
    cairo: { lm: [['pyramid', 0.25, 0.8], ['minaret', 0.6, 1], ['minaret', 0.7, 0.9]] },
    generic: { lm: [['gables', 0.4, 0.9], ['domeGeneric', 0.7, 0.8]] },
  };
  NF.CITY = CITY;
  function drawCityPlate(g, city, state, seed, lit) {
    const C = CITY[city] || CITY.generic;
    const ruin = state === 'ruins' || state === 'siege' ? 0.75 : state === 'burning' ? 0.3 : 0;
    g.fillStyle = '#0a0b0e';
    P.skyline(g, { y: 700, seed, hmin: C.low ? 60 : 120, hmax: C.low ? 160 : 340, lit, litColor: state === 'burning' ? '#ff9a4a' : '#ffc070', ruin });
    for (const [name, xf, s] of C.lm) {
      if (!P.landmark[name]) continue;
      g.save();
      g.translate(W * xf, 705);
      g.scale(s * 0.62, s * 0.62);
      g.fillStyle = '#121419';
      P.landmark[name](g, seed);
      g.restore();
    }
  }
  K.city = function (scene, film) {
    const p = scene.params || {};
    const city = CITY[p.city] ? p.city : 'generic';
    const state = p.state || 'night-calm';
    const seed = seedFor(film, scene, city + state);
    const night = p.time === 'night' || state === 'burning' || state === 'bombing' || (state === 'night-calm');
    const sky = state === 'burning' || state === 'bombing' ? 'fire' : state === 'dawn' || state === 'liberated' ? 'dawn' : state === 'siege' ? 'snow' : night ? 'night' : 'overcast';
    const snow = state === 'siege' || p.weather === 'snow';
    const rain = p.weather === 'rain' || state === 'occupied';
    const keyC = state === 'burning' || state === 'bombing' ? '#ff9a4a' : state === 'dawn' || state === 'liberated' ? '#ffb070' : '#cfd8e2';
    const booms = [];
    for (let i = 0; i < 8; i++) booms.push({ t: 0.6 + i * 1.1 + NF.hash(i + seed) * 0.6, x: 150 + NF.hash(i * 3 + seed) * 1600, y: 620 + NF.hash(i * 5 + seed) * 120, size: 120 + NF.hash(i * 7) * 120 });
    return {
      minDur: 7,
      grade: { sat: state === 'siege' ? 0.4 : 0.7, contrast: 1.18, bloom: 1.0, thresh: 0.46, htint: state === 'burning' ? [0.05, 0.015, -0.02] : [0.02, 0.01, -0.01] },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        const d = drift(t, 0.8, seed);
        let sh = { sx: 0, sy: 0 };
        if (state === 'bombing') for (const b of booms) {
          const s = SET.shake(t, b.t, 0.25);
          sh.sx += s.sx;
          sh.sy += s.sy;
        }
        return { x: NF.lerp(900, 1020, k), y: NF.lerp(410, 395, k), z: NF.lerp(1.0, 1.12, k), sx: d.sx + sh.sx, sy: d.sy + sh.sy };
      },
      post: (t) => {
        let f = 0;
        if (state === 'bombing') for (const b of booms) {
          const e = t - b.t;
          if (e >= 0 && e < 0.2) f = Math.max(f, (1 - e / 0.2) * 0.12);
        }
        return { flash: f };
      },
      draw: (S, t) => {
        S.world(0.05, (g) => {
          FX.sky(g, sky);
          if (sky === 'night') {
            FX.stars(g, t, { alpha: 0.4, seed });
            FX.moon(g, 1560, 150, 30, { halo: 0.7 });
            g.fillStyle = NF.linear(g, 0, 420, 0, 720, [[0, 'rgba(120,140,170,0)'], [1, 'rgba(120,140,170,0.22)']]);
            g.fillRect(-800, 420, W + 1600, 300);
          }
        });
        S.world(0.12, (g) => {
          FX.band(g, t, { y: 160, h: 320, color: sky === 'fire' ? '#8a3a20' : '#6a7888', alpha: 0.25, speed: 10, seed });
          if (state === 'bombing' || state === 'burning') FX.searchlights(g, t, { base: 720, xs: [150, 620, 1300, 1780], alpha: 0.12, len: 1200, sway: 0.35, seed });
          if (state === 'bombing') FX.flak(g, t, { x0: 100, x1: 1800, y0: 60, y1: 380, seed });
        });
        S.cached('city-far-' + seed, { d: 0.3, fog: { color: sky === 'fire' ? '#3a1c12' : '#2a323c', amt: 0.55 } }, (g) => {
          g.fillStyle = '#0c0d10';
          P.skyline(g, { y: 690, seed: seed + 7, hmin: 80, hmax: 220, lit: night && state !== 'siege' ? 0.05 : 0 });
        });
        S.cached('city-main-' + seed, { d: 0.55, rim: NF.rig([0.3, -1], keyC, 1.8), fog: { color: sky === 'fire' ? '#2a120a' : '#1d242c', amt: 0.18 } }, (g) => drawCityPlate(g, city, state, seed, night && state !== 'siege' && state !== 'ruins' ? 0.12 : 0));
        if (state === 'burning' || state === 'bombing' || state === 'ruins' || state === 'siege') S.world(0.6, (g) => {
          for (let i = 0; i < 5; i++) {
            const x = 180 + i * 390 + NF.hash(i + seed) * 120;
            FX.smoke(g, t, { x, y: 690, rise: 600, spread: 240, count: 14, size: 190, color: '#060607', alpha: 0.75, seed: seed + i, speed: 0.045, lit: state === 'burning' || state === 'bombing' ? { color: '#ff7a30', alpha: 0.55 } : null, wind: 120 });
            if (state === 'burning' || state === 'bombing') FX.fire(g, t, { x, y: 700, w: 170, h: 110, seed: seed + i, intensity: 0.95 });
          }
          if (state === 'bombing') for (const b of booms) FX.explosion(g, t, b.t, { x: b.x, y: b.y, size: b.size, seed: seed + Math.round(b.x) });
        });
        S.world(0.8, (g) => SET.ground(g, { y: 700, top: snow ? '#2a3036' : '#0e1013', bottom: '#030304', kind: snow ? 'snow' : 'field', seed }));
        // foreground rubble / street elements
        S.layer({ d: 1.15, rim: NF.rig([0.3, -1], keyC, 2.6) }, (g) => {
          g.fillStyle = '#040405';
          if (state === 'ruins' || state === 'siege' || state === 'burning') {
            g.save();
            g.translate(260, H + 20);
            P.ruinWall(g, 420, 520, seed);
            g.restore();
            g.save();
            g.translate(1720, H + 20);
            P.ruinWall(g, 380, 420, seed + 1);
            g.restore();
          } else {
            g.fillRect(-600, H - 40, W + 1200, 200);
            for (const x of [260, 1660]) {
              g.fillRect(x - 5, H - 440, 10, 420);
              NF.glow(g, x, H - 450, 60, '#ffd8a0', night ? 0.5 : 0);
            }
          }
          if (state === 'occupied' || state === 'liberated' || state === 'siege') {
            const who = state === 'liberated' ? 'civilian_woman' : state === 'siege' ? 'civilian_man' : 'soldier_de';
            for (let i = 0; i < 3; i++) NF.drawFigure(g, who, { x: 700 + i * 220 + (state === 'siege' ? t * 12 : 0), y: H - 30, s: 1.25, face: 1, pose: state === 'siege' ? 'carry' : 'march', t: t + i, seed: seed + i, body: '#040405' });
          }
        });
        S.world(1.3, (g) => {
          if (snow) FX.snow(g, t, { count: 320, alpha: 0.75, seed });
          if (rain) FX.rain(g, t, { count: 420, alpha: 0.25, seed });
          if (state === 'burning' || state === 'bombing') FX.embers(g, t, { x: W / 2, y: H + 30, w: W * 1.4, h: 800, count: 90, seed });
          FX.fog(g, t, { y: 720, h: 300, color: sky === 'fire' ? '#50301e' : '#5a6470', alpha: 0.18, seed });
        });
      },
    };
  };

  // ================================================================== STREET
  K.street = function (scene, film) {
    const p = scene.params || {};
    const mood = p.mood || 'refugees';
    const seed = seedFor(film, scene, mood);
    const night = p.time === 'night' || mood === 'resistance' || mood === 'mourning';
    const happy = mood === 'celebration' || mood === 'liberation';
    const keyC = happy ? '#ffd8a0' : night ? '#ffc98a' : '#cfd8e2';
    return {
      minDur: 7,
      grade: { sat: happy ? 0.82 : mood === 'ghetto' || mood === 'deportation' ? 0.35 : 0.62, contrast: 1.15, bloom: 0.85, thresh: 0.5 },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        const d = drift(t, 0.8, seed);
        return { x: NF.lerp(920, 1000, k), y: 402, z: NF.lerp(1.0, 1.1, k), sx: d.sx, sy: d.sy };
      },
      draw: (S, t) => {
        const road = mood === 'refugees';
        S.world(0.05, (g) => FX.sky(g, night ? 'night' : happy ? 'dawn' : 'overcast'));
        if (road) {
          S.world(0.2, (g) => {
            SET.ridge(g, { y: 520, amp: 30, seed, color: '#12151a' });
            SET.treeline(g, { y: 540, h: 80, seed, color: '#0d1014' });
          });
          S.world(0.5, (g) => {
            SET.ground(g, { y: 540, top: '#1a1d20', bottom: '#050506', seed });
            g.fillStyle = 'rgba(160,150,130,0.12)';
            g.beginPath();
            g.moveTo(900, 540);
            g.lineTo(1020, 540);
            g.lineTo(1700, H + 100);
            g.lineTo(200, H + 100);
            g.fill();
          });
        } else {
          // street canyon in perspective
          S.cached('street-canyon-' + seed, { d: 0.6, rim: NF.rig([0.3, -1], keyC, 1.5), fog: { color: '#1f2530', amt: 0.35 } }, (g) => {
            g.fillStyle = '#0a0b0e';
            const vx = 960, vy = 470;
            for (const side of [-1, 1]) {
              g.beginPath();
              g.moveTo(vx + side * 60, vy - 40);
              g.lineTo(vx + side * 1400, -300);
              g.lineTo(vx + side * 1400, H + 300);
              g.lineTo(vx + side * 60, vy + 30);
              g.fill();
              // windows
              g.save();
              g.fillStyle = night ? 'rgba(255,190,110,0.28)' : 'rgba(0,0,0,0.45)';
              for (let i = 1; i < 14; i++) {
                const u = i / 14;
                const x = vx + side * (60 + u * u * 1300);
                const h = 40 + u * u * 600;
                if (NF.hash(i * 7 + side + seed) < 0.6) g.fillRect(x - side * 20 * u, vy - h * 0.7, 18 + u * 60, 20 + u * 90);
              }
              g.restore();
            }
            // flags hung from buildings
            if (happy || mood === 'parade' || mood === 'occupation') {
              for (let i = 0; i < 6; i++) {
                const u = 0.3 + i * 0.1, side = i % 2 ? 1 : -1;
                g.save();
                g.translate(vx + side * (60 + u * u * 1200), vy - 200 - u * 200);
                P.flagField(g, happy ? p.flag || 'generic' : 'de', 40 + u * 60, 80 + u * 160);
                g.fillStyle = 'rgba(0,0,0,0.45)';
                g.fillRect(0, 0, 40 + u * 60, 80 + u * 160);
                g.restore();
              }
            }
          });
          S.world(0.8, (g) => {
            g.fillStyle = NF.linear(g, 0, 480, 0, H, [[0, '#15181c'], [1, '#050506']]);
            g.beginPath();
            g.moveTo(900, 480);
            g.lineTo(1020, 480);
            g.lineTo(W + 700, H + 200);
            g.lineTo(-700, H + 200);
            g.fill();
            if (night) for (const x of [700, 1220]) FX.lamp(g, t, { x, y: 300, color: '#ffd8a0', r: 14, cone: 260, spread: 220, alpha: 0.12, seed: x, shade: false });
          });
        }
        // people
        S.layer({ d: 1, rim: NF.rig([0.3, -1], keyC, 2.4, '#6f86a8'), fog: { color: '#1b2028', amt: 0.1 } }, (g) => {
          if (mood === 'parade' || mood === 'occupation') {
            SET.troops(g, t, { x0: -400, x1: W + 400, y: 780, n: 8, s: 1.3, who: p.who || 'soldier_de', dir: 1, speed: 60, pose: 'march', body: '#050506', seed, spacing: 300, rows: 3 });
          } else if (mood === 'refugees' || mood === 'deportation') {
            for (let i = 0; i < 12; i++) {
              const who = i % 3 === 0 ? 'civilian_woman' : 'civilian_man';
              const x = ((i * 190 + t * 22) % (W + 600)) - 300;
              NF.drawFigure(g, who, { x, y: 760 + (i % 3) * 18, s: 1.2 - (i % 3) * 0.1, face: 1, pose: i % 2 ? 'carry' : 'walk', t: t * 0.6 + i, seed: seed + i, body: '#050506' });
            }
            if (mood === 'refugees') {
              g.save();
              g.translate(((t * 22 + 900) % (W + 600)) - 300, 770);
              g.scale(0.45, 0.45);
              P.horse(g, t * 0.5, {});
              g.restore();
            }
          } else if (mood === 'queue') {
            for (let i = 0; i < 12; i++) NF.drawFigure(g, i % 2 ? 'civilian_woman' : 'civilian_man', { x: 300 + i * 120, y: 770 - i * 4, s: 1.25 - i * 0.03, face: 1, pose: i % 3 ? 'stand' : 'behind', t, seed: seed + i, body: '#050506' });
          } else if (mood === 'resistance') {
            for (let i = 0; i < 3; i++) NF.drawFigure(g, 'civilian_man', { x: 700 + i * 170, y: 780, s: 1.5, face: i === 2 ? -1 : 1, pose: i === 1 ? 'paper' : 'stand', t, seed: seed + i, body: '#040405' });
          } else if (mood === 'ghetto') {
            g.fillStyle = '#060607';
            g.fillRect(-600, 520, W + 1200, 60);
            P.wire(g, -500, W + 500, 520, { h: 80, gap: 200 });
            for (let i = 0; i < 6; i++) NF.drawFigure(g, i % 2 ? 'civilian_woman' : 'civilian_man', { x: 250 + i * 280, y: 790, s: 1.3, face: i % 2 ? -1 : 1, pose: 'mourn', t, seed: seed + i, body: '#050506' });
          } else {
            NF.drawCrowd(g, { x0: -300, x1: W + 300, y: H + 30, rows: 6, count: 26, s: 1.8, seed, t, mood: happy ? 'celebration' : mood === 'riot' ? 'riot' : 'still', color: '#050506', rowGap: 30, flags: happy ? 0.12 : 0 });
          }
        });
        if (happy) S.world(1.2, (g) => {
          // confetti / paper
          for (let i = 0; i < 80; i++) {
            const x = NF.hash(i * 3 + seed) * (W + 400) - 200 + Math.sin(t + i) * 30;
            const y = ((NF.hash(i * 7 + seed) * (H + 200) + t * 60) % (H + 200)) - 100;
            g.fillStyle = `rgba(240,230,210,${0.4 + NF.hash(i) * 0.4})`;
            g.save();
            g.translate(x, y);
            g.rotate(t * 3 + i);
            g.fillRect(-5, -3, 10, 6);
            g.restore();
          }
        });
        S.world(1.3, (g) => {
          if (p.weather === 'rain' || mood === 'occupation') FX.rain(g, t, { count: 380, alpha: 0.25, seed });
          if (p.weather === 'snow') FX.snow(g, t, { count: 300, alpha: 0.7, seed });
          FX.fog(g, t, { y: 620, h: 300, color: '#5a6470', alpha: road ? 0.3 : 0.15, seed });
        });
      },
    };
  };

  // ================================================================== LANDING
  K.landing = function (scene, film) {
    const p = scene.params || {};
    const beach = p.beach || 'normandy';
    const seed = seedFor(film, scene, beach);
    const tropical = beach === 'atoll' || beach === 'jungle-coast' || beach === 'volcanic';
    const dawn = p.time !== 'day';
    const who = tropical ? 'soldier_us' : beach === 'dieppe' ? 'soldier_uk' : beach === 'north-africa' ? 'soldier_us' : 'soldier_us';
    const booms = [];
    for (let i = 0; i < 9; i++) booms.push({ t: 0.4 + i * 0.95 + NF.hash(i + seed) * 0.5, x: 200 + NF.hash(i * 3 + seed) * 1500, y: 560 + NF.hash(i * 5 + seed) * 200, size: 100 + NF.hash(i * 7) * 140 });
    return {
      minDur: 7,
      grade: { sat: 0.6, contrast: 1.2, bloom: 0.8, thresh: 0.5, htint: dawn ? [0.04, 0.015, -0.015] : [0.02, 0.01, 0] },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        const d = drift(t, 1.4, seed);
        let sh = { sx: 0, sy: 0 };
        for (const b of booms) {
          const s = SET.shake(t, b.t, 0.3);
          sh.sx += s.sx;
          sh.sy += s.sy;
        }
        return { x: NF.lerp(880, 1040, k), y: 410 + Math.sin(t * 0.8) * 8, z: NF.lerp(1.02, 1.12, k), sx: d.sx + sh.sx, sy: d.sy + sh.sy };
      },
      post: (t) => {
        let f = 0;
        for (const b of booms) {
          const e = t - b.t;
          if (e >= 0 && e < 0.2) f = Math.max(f, (1 - e / 0.2) * 0.1);
        }
        return { flash: f };
      },
      draw: (S, t) => {
        S.world(0.05, (g) => FX.sky(g, dawn ? 'dawn' : tropical ? 'tropic' : 'overcast', -420, 520));
        S.world(0.12, (g) => FX.band(g, t, { y: 200, h: 300, color: dawn ? '#b0603a' : '#8a96a2', alpha: 0.25, speed: 8, seed }));
        // bluffs / shore
        S.cached('landing-shore-' + seed, { d: 0.4, rim: NF.rig([0.3, -1], dawn ? '#ffb070' : '#dfe6ee', 1.4), fog: { color: '#2a2e36', amt: 0.4 } }, (g) => {
          if (beach === 'volcanic') {
            g.fillStyle = '#0c0d10';
            P.poly(g, [200, 470, 520, 230, 640, 200, 820, 290, 1100, 470]);
          }
          SET.ridge(g, { y: 470, amp: tropical ? 20 : 60, freq: 0.004, seed, color: '#0e1013' });
          if (tropical) SET.treeline(g, { y: 480, h: 110, seed, color: '#0a0d0c', kind: 'palm', density: 0.8 });
          else {
            g.fillStyle = '#0c0e10';
            for (let i = 0; i < 5; i++) g.fillRect(200 + i * 350, 400 - (i % 2) * 20, 70, 50);
          }
        });
        S.world(0.45, (g) => {
          g.fillStyle = NF.linear(g, 0, 480, 0, 600, [[0, '#2a2620'], [1, '#141210']]);
          g.fillRect(-800, 480, W + 1600, 140);
          FX.sea(g, t, { horizon: 600, top: '#1a232c', bottom: '#040608', glintAlpha: 0.25, seed, swell: 1.3 });
          for (const b of booms) FX.explosion(g, t, b.t, { x: b.x, y: b.y - 60, size: b.size * 0.8, seed: seed + Math.round(b.x) });
          for (const b of booms) splash(g, t, b.t, b.x, b.y + 60, 0.9);
          // bunker muzzle flashes on the bluffs
          for (let i = 0; i < 5; i++) {
            const cyc = (t * 1.5 + i * 0.37) % 1;
            if (cyc < 0.08) NF.glow(g, 235 + i * 350, 420, 70, '#ffd08a', 1 - cyc / 0.08);
          }
        });
        // beach obstacles
        S.layer({ d: 0.6, rim: NF.rig([0.3, -1], dawn ? '#ffb070' : '#dfe6ee', 1.4) }, (g) => {
          g.fillStyle = '#07080a';
          for (let i = 0; i < 8; i++) {
            g.save();
            g.translate(120 + i * 240, 610 + (i % 2) * 14);
            P.hedgehog(g, 0.5);
            g.restore();
          }
        });
        // landing craft with soldiers
        S.layer({ d: 1, rim: NF.rig([0.3, -1], dawn ? '#ffc08a' : '#e6ecf2', 2.4, '#6f86a8'), fog: { color: '#1b2028', amt: 0.1 } }, (g) => {
          g.fillStyle = '#050607';
          for (let i = 0; i < 3; i++) {
            const x = 300 + i * 620 + Math.sin(t * 0.8 + i) * 20;
            const y = 760 + Math.sin(t * 1.1 + i) * 8;
            g.save();
            g.translate(x, y);
            g.scale(1.6, 1.6);
            P.ship(g, 'lcvp', t);
            g.restore();
            for (let k = 0; k < 4; k++) {
              const spec = Object.assign({}, NF.charSpec(who), { acc: ['rifle'] });
              NF.drawFigure(g, spec, { x: x - 150 + k * 70, y: y - 60, s: 0.75, face: -1, pose: 'stand', t: t + k, seed: seed + i * 10 + k, body: '#050607', tiny: true });
            }
          }
          // soldiers wading ashore
          SET.troops(g, t, { x0: -400, x1: W + 400, y: 690, n: 10, s: 0.95, who, dir: -1, speed: 40, pose: 'run', body: '#050607', seed, spacing: 230 });
        });
        S.world(1.3, (g) => {
          FX.band(g, t, { y: 560, h: 500, color: '#22262e', alpha: 0.35, speed: 25, seed: seed + 9, tex: 'fog' });
          FX.smoke(g, t, { x: 1600, y: 700, rise: 700, spread: 800, count: 10, size: 400, color: '#15161a', alpha: 0.35, seed, speed: 0.03, tex: 'puff2', wind: -120 });
        });
      },
    };
  };

  // ================================================================== ATOMIC (restrained)
  K.atomic = function (scene, film) {
    const p = scene.params || {};
    const type = p.type || 'bombing';
    const seed = seedFor(film, scene, type);
    const cityName = p.city || (type === 'test' ? 'trinity' : 'hiroshima');
    return {
      minDur: 9,
      grade: { sat: 0.45, contrast: 1.1, bloom: 1.1, thresh: 0.4, scratch: 0.3 },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        return { x: 960, y: NF.lerp(420, 380, k), z: NF.lerp(1.05, 1.0, k) };
      },
      post: (t) => {
        const e = t - 2.2;
        return { flash: e >= 0 && e < 1.4 ? (1 - e / 1.4) * 0.9 : 0 };
      },
      draw: (S, t) => {
        const e = t - 2.2;
        const after = e > 0;
        S.world(0.05, (g) => FX.sky(g, type === 'test' ? (after ? 'dawn' : 'night') : after ? 'blood' : 'day'));
        if (after) S.world(0.15, (g) => {
          // distant rising cloud — silhouette, seen from far away
          const k = NF.clamp(e / 7);
          const cx = 960, base = 650;
          const stemH = 120 + 330 * NF.ease.out(k);
          g.save();
          const img = NF.tinted('puff2', type === 'test' ? '#6a4a3a' : '#3a2a2a');
          g.globalAlpha = 0.85;
          for (let i = 0; i < 10; i++) {
            const u = i / 9;
            const s = 60 + u * 40;
            g.drawImage(img, cx - s / 2 + Math.sin(i + t * 0.3) * 8, base - u * stemH - s / 2, s, s);
          }
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * NF.TAU + t * 0.05;
            const r = (90 + 150 * NF.ease.out(k));
            const s = 110 + 120 * k;
            g.drawImage(img, cx + Math.cos(a) * r * 0.9 - s / 2, base - stemH + Math.sin(a) * r * 0.35 - s / 2 - 40, s, s);
          }
          g.restore();
          NF.glow(g, cx, base - stemH, 420 * (1 - k * 0.6), '#ffb070', 0.5 * (1 - k * 0.7));
        });
        S.cached('atomic-land-' + seed, { d: 0.35, fog: { color: '#3a3430', amt: 0.4 } }, (g) => {
          if (type === 'test') SET.ridge(g, { y: 640, amp: 50, freq: 0.002, seed, color: '#12100e' });
          else {
            g.fillStyle = '#0c0b0b';
            P.skyline(g, { y: 660, seed, hmin: 30, hmax: 90 });
            SET.ridge(g, { y: 600, amp: 60, freq: 0.002, seed, color: '#100f10' });
          }
        });
        S.world(0.6, (g) => SET.ground(g, { y: 660, top: type === 'test' ? '#2a2420' : '#141414', bottom: '#050505', seed }));
        // observers in the foreground (test) / an empty street (bombing)
        S.layer({ d: 1, rim: NF.rig([0, -1], after ? '#ffb070' : '#9fb6d6', 2.6) }, (g) => {
          if (type === 'test') {
            const obs = Object.assign({}, NF.charSpec('oppenheimer'));
            NF.drawFigure(g, obs, { x: 520, y: 800, s: 1.6, face: 1, pose: 'stand', t, seed, body: '#050505' });
            NF.drawFigure(g, 'groves', { x: 760, y: 800, s: 1.6, face: 1, pose: 'behind', t, seed: seed + 1, body: '#050505' });
            NF.drawFigure(g, 'civilian_man', { x: 1500, y: 800, s: 1.5, face: -1, pose: 'mourn', t, seed: seed + 2, body: '#050505' });
          } else {
            g.fillStyle = '#050505';
            g.save();
            g.translate(1450, 800);
            g.scale(0.8, 0.8);
            if (cityName === 'hiroshima') P.landmark.genbaku(g);
            else P.landmark.domeGeneric(g);
            g.restore();
            g.fillRect(-600, 780, W + 1200, 400);
          }
        });
        if (after) S.world(1.2, (g) => {
          FX.band(g, t, { y: 600, h: 500, color: '#5a4038', alpha: 0.3 * NF.clamp(e / 3), speed: 20, seed, tex: 'fog' });
          FX.embers(g, t, { x: W / 2, y: H, w: W * 1.4, h: 700, count: 40, color: '#ffb070', seed });
        });
      },
    };
  };
})();
