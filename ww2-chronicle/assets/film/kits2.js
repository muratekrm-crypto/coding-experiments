/* Noir Film engine — people & interior kits: speech, portrait, telegram, warroom, signing,
   memorial, train, flag, enigma, factory. */
(function () {
  'use strict';
  const NF = window.NF;
  const W = NF.W, H = NF.H;
  const P = NF.props, SET = NF.sets, FX = NF.fx, SH = NF.shots;
  const K = NF.KITS;
  const seedFor = (film, scene, extra) => NF.seedOf(film.id + (scene.kit || '') + (extra || '') + (scene.caption ? scene.caption.en : ''));
  const spk = (info, id) => !!(info && info.speaker === id);
  const firstChar = (scene) => (scene.characters || []).find((c) => c !== 'narrator' && c !== 'crowd');
  const drift = (t, a, s) => SET.drift(t, a, s);
  // generic coverage cam: slow push on wides, gentle push on closes
  function coverCam(segFn, seed, wideZ = [1.0, 1.12]) {
    return (t, info) => {
      const seg = segFn(info, t);
      const d = drift(t, 0.5, seed);
      if (seg.type !== 'wide') {
        const k = NF.clamp((t - seg.a) / Math.max(1, seg.b - seg.a));
        return { x: 960, y: 402, z: 1.0 + 0.07 * k, sx: d.sx * 0.5, sy: d.sy * 0.5 };
      }
      const k = NF.ease.inOut(NF.clamp(t / info.dur));
      return { x: 960, y: 402, z: NF.lerp(wideZ[0], wideZ[1], k), sx: d.sx, sy: d.sy };
    };
  }
  function segger(closeIds, inserts, est) {
    let segs = null;
    return (info, t) => {
      if (!segs) segs = SH.plan(info.lines, info.dur, { closeIds, inserts, establish: est || 2.8 });
      return SH.at(segs, t);
    };
  }

  // ================================================================== SPEECH
  K.speech = function (scene, film) {
    const p = scene.params || {};
    const venue = p.venue || 'rally';
    const speaker = firstChar(scene) || 'officer';
    const seed = seedFor(film, scene, venue);
    const outdoor = ['rally', 'square', 'parade', 'balcony'].includes(venue);
    const night = outdoor ? p.time !== 'day' : false;
    const crowd = p.crowd !== false;
    const segOf = segger([speaker], crowd ? ['react'] : [], 2.8);
    const light = outdoor ? (night ? '#ffc98a' : '#dfe6ee') : '#ffd8a0';
    const shot = {
      segAt: segOf,
      info3d: { venue, speaker, outdoor, night, crowd, seed, light },
      minDur: 7,
      grade: { sat: 0.7, contrast: 1.18, bloom: 0.9, thresh: 0.5, htint: [0.03, 0.012, -0.012] },
      cam: coverCam(segOf, seed),
      draw: (S, t, info) => {
        const seg = segOf(info, t);
        if (seg.type === 'close') return close(S, t, info);
        if (seg.type === 'insert') return react(S, t, info);
        return wide(S, t, info);
      },
    };
    function close(S, t, info) {
      const face = 1;
      const lights = outdoor ? [{ x: 1500, y: 160, r: 90, color: '#cfe0ff' }, { x: 1720, y: 320, r: 60, color: '#ffb060' }] : [{ x: 1450, y: 140, r: 70, color: '#ffd8a0' }, { x: 1700, y: 260, r: 50, color: '#ffd8a0' }];
      SH.closeBg(S, t, { wall: outdoor ? ['#0a0d14', '#020203'] : ['#17130e', '#050505'], lights, seed });
      if (outdoor && night) S.world(0.3, (g) => FX.searchlights(g, t, { base: H + 60, xs: [1200, 1500, 1800], alpha: 0.1, len: 1300, sway: 0.2, seed }));
      if (venue === 'studio') S.world(0.3, (g) => {
        NF.glow(g, 1580, 150, 90, '#ff3a2a', 0.6);
        g.fillStyle = 'rgba(255,60,40,0.8)';
        g.font = `700 34px ${NF.fonts.sans}`;
        g.fillText('ON AIR', 1520, 162);
      });
      SH.bust(S, t, { who: speaker, hats: outdoor ? 'all' : 'none', face, u: 300, x: W * 0.4, key: { color: light }, speaking: spk(info, speaker), seed });
      // microphones in the foreground
      S.layer({ d: 1.25, blur: 0.35, rim: NF.rig([0, -1], light, 2) }, (g) => {
        g.fillStyle = '#040404';
        g.save();
        g.translate(W * 0.62, H + 40);
        g.scale(3.2, 3.2);
        P.microphone(g, venue === 'studio' ? 'ribbon' : venue === 'reichstag' || venue === 'rally' ? 'cluster' : 'ribbon');
        g.restore();
      });
    }
    function react(S, t) {
      // faces in the crowd / chamber, lit by the stage lights
      S.world(0.2, (g) => {
        g.fillStyle = '#040405';
        g.fillRect(-800, -400, W + 1600, H + 800);
        if (outdoor && night) FX.searchlights(g, t, { base: H + 100, xs: [100, 700, 1300, 1900], alpha: 0.08, len: 1400, sway: 0.25, seed });
      });
      S.layer({ d: 1, rim: NF.rig([0.3, -1], light, 2.2, '#6f86a8') }, (g) => {
        NF.drawCrowd(g, { x0: -200, x1: W + 200, y: H + 60, rows: 4, count: 16, s: 3.2, seed: seed + 3, t, mood: venue === 'rally' || venue === 'square' ? 'celebration' : 'still', color: '#050506', rowGap: 34, flags: venue === 'rally' ? 0.1 : 0 });
      });
      if (outdoor && night) S.world(1.2, (g) => FX.embers(g, t, { x: W / 2, y: H + 30, w: W * 1.3, h: 600, count: 50, seed }));
    }
    function wide(S, t, info) {
      if (outdoor) return wideOutdoor(S, t, info);
      return wideHall(S, t, info);
    }
    function wideOutdoor(S, t, info) {
      S.world(0.08, (g) => {
        FX.sky(g, night ? 'night' : 'overcast');
        if (night) FX.stars(g, t, { alpha: 0.4, seed });
      });
      if (night) S.world(0.2, (g) => FX.searchlights(g, t, { base: 620, xs: [-100, 250, 600, 1320, 1670, 2020], alpha: 0.11, len: 1500, width: 60, sway: 0.08, seed }));
      S.cached('speech-bld-' + seed, { d: 0.5, fog: { color: '#1a2230', amt: 0.35 }, rim: NF.rig([0, -1], light, 1.4) }, (g) => {
        g.fillStyle = '#080a0e';
        if (venue === 'balcony') {
          // palazzo facade with a central balcony
          g.fillRect(360, 60, 1200, 700);
          for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) {
            if (r === 1 && c === 4) continue;
            g.save();
            g.fillStyle = '#12151a';
            g.fillRect(420 + c * 125, 120 + r * 190, 60, 110);
            g.restore();
          }
          g.fillRect(840, 370, 240, 22);
          g.fillRect(830, 392, 260, 60);
        } else {
          // tribune with tall pylons and banners
          g.fillRect(560, 330, 800, 330);
          for (let i = 0; i < 6; i++) g.fillRect(200 + i * 300, 120, 70, 520);
        }
      });
      if (venue !== 'balcony') {
        S.layer({ d: 0.55, rim: NF.rig([0, -1], light, 1.2) }, (g) => {
          for (let i = 0; i < 5; i++) {
            g.save();
            g.translate(235 + i * 360 + (i > 1 ? 60 : 0), 110);
            P.flagField(g, venue === 'rally' ? 'de' : p.flag || 'generic', 0, 0);
            g.restore();
            g.save();
            g.fillStyle = '#5a0e0e';
            g.fillRect(205 + i * 360 + (i > 1 ? 60 : 0), 130, 90, 380);
            g.fillStyle = 'rgba(232,226,216,0.55)';
            g.beginPath();
            g.arc(250 + i * 360 + (i > 1 ? 60 : 0), 250, 28, 0, NF.TAU);
            g.fill();
            g.restore();
          }
        });
      }
      // speaker small on the tribune/balcony
      S.layer({ d: 0.6, rim: NF.rig([0.2, -1], light, 1.4) }, (g) => {
        const y = venue === 'balcony' ? 392 : 330;
        NF.drawFigure(g, speaker, { x: 960, y, s: 0.75, face: 1, pose: spk(info, speaker) ? 'fist' : 'podium', t, speaking: spk(info, speaker), seed, body: '#050506' });
        g.save();
        g.translate(990, y);
        g.scale(0.7, 0.7);
        g.fillStyle = '#050506';
        P.microphone(g, 'cluster');
        g.restore();
      });
      // crowd with torches / flags
      S.layer({ d: 1, rim: NF.rig([0, -1], night ? '#ffb070' : '#cfd8e2', 2), fog: { color: '#1b2029', amt: 0.1 } }, (g) => {
        NF.drawCrowd(g, { x0: -300, x1: W + 300, y: H + 30, rows: 7, count: 34, s: 1.35, seed, t, mood: venue === 'parade' ? 'still' : 'celebration', color: '#050506', rowGap: 24, flags: 0.06 });
      });
      if (night) S.world(1, (g) => {
        for (let i = 0; i < 26; i++) {
          const x = -200 + NF.hash(i * 7 + seed) * (W + 400), y = 560 + NF.hash(i * 11 + seed) * 200;
          FX.fire(g, t, { x, y, w: 16, h: 30, seed: i, intensity: 0.8, glow: true });
        }
        FX.embers(g, t, { x: W / 2, y: H, w: W * 1.4, h: 500, count: 60, seed });
      });
      S.world(1.2, (g) => FX.fog(g, t, { y: 700, h: 300, color: night ? '#40302a' : '#5a6470', alpha: 0.2, seed }));
    }
    function wideHall(S, t, info) {
      const green = venue === 'commons';
      S.cached('hall-' + seed, { d: 0.75, rim: NF.rig([0, -1], light, 1.2) }, (g) => {
        SET.wall(g, { top: green ? '#0e1510' : '#17130f', bottom: '#050505', pattern: 'panels', wainscot: 0.62 });
        g.fillStyle = '#060606';
        if (venue === 'reichstag') {
          // huge backdrop with a stylised eagle silhouette
          g.fillRect(560, 40, 800, 480);
          g.fillStyle = '#16120d';
          g.beginPath();
          g.moveTo(960, 120);
          g.lineTo(700, 200);
          g.lineTo(760, 240);
          g.lineTo(640, 300);
          g.lineTo(930, 260);
          g.lineTo(960, 380);
          g.lineTo(990, 260);
          g.lineTo(1280, 300);
          g.lineTo(1160, 240);
          g.lineTo(1220, 200);
          g.closePath();
          g.fill();
        } else if (venue === 'congress' || venue === 'senate') {
          g.save();
          g.translate(800, 60);
          P.flagField(g, 'us', 320, 200);
          g.fillStyle = 'rgba(0,0,0,0.5)';
          g.fillRect(0, 0, 320, 200);
          g.restore();
        }
        // galleries
        g.fillStyle = '#050505';
        g.fillRect(-600, 250, W + 1200, 26);
        for (let x = -600; x < W + 600; x += 60) g.fillRect(x, 276, 8, 80);
      });
      S.world(0.9, (g) => {
        for (const x of [520, 1400]) NF.glow(g, x, 90, 220, '#ffd08a', 0.25);
        FX.shaft(g, t, { x: 960, y: -60, angle: Math.PI / 2, len: 800, w0: 200, w1: 600, color: '#ffe0b0', alpha: 0.09, motes: 50, seed });
      });
      S.layer({ d: 0.95, rim: NF.rig([0, -1], light, 1.6) }, (g) => {
        // rostrum + speaker
        g.fillStyle = '#070707';
        g.fillRect(800, 470, 320, 200);
        NF.drawFigure(g, speaker, { x: 960, y: 560, s: 1.1, face: 1, pose: spk(info, speaker) ? 'gesture' : 'podium', t, speaking: spk(info, speaker), seed, body: '#050506' });
        g.save();
        g.translate(960, 480);
        g.fillStyle = '#060606';
        P.podium(g, {});
        g.restore();
      });
      S.layer({ d: 1.1, rim: NF.rig([0, -1], light, 2.2), fog: { color: '#15161a', amt: 0.05 } }, (g) => {
        // rows of members seen from behind
        const who = venue === 'reichstag' ? ['soldier_de', 'officer', 'civilian_man'] : ['civilian_man', 'civilian_man', 'officer'];
        for (let r = 0; r < 3; r++) {
          for (let i = 0; i < 12; i++) {
            const x = -120 + i * 190 + (r % 2) * 90;
            if (green && Math.abs(x - 960) < 140) continue;
            const spec = Object.assign({}, NF.charSpec(who[(i + r) % 3]), { hat: 'none', acc: [] });
            NF.drawFigure(g, spec, { x, y: 900 + r * 60, s: 1.7 + r * 0.25, face: x < 960 ? 1 : -1, pose: 'sit_listen', t, seed: seed + i + r * 13, body: '#040405', tiny: true });
          }
          g.fillStyle = green ? '#0a130c' : '#060605';
          g.fillRect(-600, 830 + r * 60, W + 1200, 40);
        }
      });
      S.world(1.1, (g) => FX.smoke(g, t, { x: 960, y: 600, rise: 500, spread: 1200, count: 10, size: 420, color: '#a09080', alpha: 0.05, seed, speed: 0.02, tex: 'puff2' }));
    }
    return shot;
  };

  // ================================================================== PORTRAIT
  K.portrait = function (scene, film) {
    const p = scene.params || {};
    const who = firstChar(scene) || 'officer';
    const seed = seedFor(film, scene, who);
    const lightType = p.light || 'lamp';
    const bg = p.background || 'dark';
    const keyC = { lamp: '#ffc27a', window: '#b8c8dc', fire: '#ff9a4a', moon: '#9fb6d6', under: '#ffb060', spot: '#f2eadc' }[lightType] || '#ffc27a';
    const face = NF.hash(seed) < 0.5 ? 1 : -1;
    return {
      minDur: 7,
      grade: { sat: 0.72, contrast: 1.2, bloom: 0.8, thresh: 0.5 },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        const d = drift(t, 0.4, seed);
        return { x: 960, y: 402, z: NF.lerp(1.0, 1.1, k), sx: d.sx, sy: d.sy };
      },
      draw: (S, t, info) => {
        const lights = [];
        if (bg === 'office' || bg === 'window-rain') lights.push({ x: face > 0 ? 1550 : 370, y: 250, r: 140, color: '#9fb2c8' });
        if (bg === 'bunker') lights.push({ x: face > 0 ? 1300 : 620, y: 60, r: 50, color: '#f2e2b8' });
        if (bg === 'field') lights.push({ x: face > 0 ? 1500 : 420, y: 300, r: 120, color: '#ff9a4a' });
        SH.closeBg(S, t, { wall: bg === 'bunker' ? ['#16171a', '#050506'] : bg === 'field' ? ['#140d0a', '#030303'] : ['#15120f', '#040404'], lights, seed, windowGlow: bg === 'office' || bg === 'window-rain' ? { x: face > 0 ? 1150 : 0, w: 770, color: '#9fb2c8', alpha: 0.1 } : null });
        if (bg === 'flag') S.layer({ d: 0.5, blur: 0.9 }, (g) => {
          g.save();
          g.translate(face > 0 ? 1450 : 470, 780);
          P.flag(g, { nation: p.flag || 'generic', h: 800, w: 300, fh: 200, t, wind: 0.3, shade: 0.45, body: '#050505' });
          g.restore();
        });
        if (bg === 'map') S.world(0.4, (g) => {
          g.fillStyle = 'rgba(200,180,140,0.05)';
          g.fillRect(face > 0 ? 1100 : 100, 80, 700, 480);
          g.strokeStyle = 'rgba(200,180,140,0.12)';
          g.lineWidth = 3;
          for (let i = 0; i < 6; i++) {
            g.beginPath();
            g.moveTo((face > 0 ? 1120 : 120) + i * 20, 140 + i * 70);
            g.bezierCurveTo((face > 0 ? 1300 : 300), 100 + i * 60, (face > 0 ? 1500 : 500), 200 + i * 50, (face > 0 ? 1780 : 780), 150 + i * 70);
            g.stroke();
          }
        });
        SH.bust(S, t, { who, hats: bg === 'field' ? 'all' : 'military', face, u: 320, x: face > 0 ? W * 0.38 : W * 0.62, key: { color: keyC }, speaking: spk(info, who), seed });
        // venetian-blind shadows / flicker
        if (bg === 'office' || bg === 'window-rain') S.world(1, (g) => {
          g.save();
          g.globalCompositeOperation = 'multiply';
          g.fillStyle = 'rgba(20,20,24,0.55)';
          for (let y = -100; y < H + 100; y += 46) {
            g.beginPath();
            g.moveTo(-200, y);
            g.lineTo(W + 200, y + 260 * face * 0.2);
            g.lineTo(W + 200, y + 18 + 260 * face * 0.2);
            g.lineTo(-200, y + 18);
            g.fill();
          }
          g.restore();
        });
        if (bg === 'window-rain') S.world(1.2, (g) => FX.windowRain(g, t, { x: face > 0 ? 1150 : 0, y: -50, w: 770, h: H + 100, seed, count: 70 }));
        if (lightType === 'fire') S.world(1.2, (g) => FX.embers(g, t, { x: W / 2, y: H + 30, w: W * 1.3, h: 600, count: 40, seed }));
      },
    };
  };

  // ================================================================== TELEGRAM
  K.telegram = function (scene, film) {
    const p = scene.params || {};
    const medium = p.medium || 'teletype';
    const seed = seedFor(film, scene, medium);
    return {
      minDur: 7,
      grade: { sat: 0.7, contrast: 1.15, bloom: 0.7, thresh: 0.55 },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        const d = drift(t, 0.3, seed);
        return { x: NF.lerp(940, 1000, k), y: NF.lerp(400, 420, k), z: NF.lerp(1.02, 1.14, k), sx: d.sx, sy: d.sy };
      },
      draw: (S, t, info) => {
        const lang = info.lang || 'en';
        const text = (p.text && (p.text[lang] || p.text.en)) || '';
        const k = NF.clamp((t - 0.8) / Math.max(2, info.dur * 0.62));
        const shown = text.slice(0, Math.floor(text.length * k));
        const lamp = '#ffc27a';
        if (medium === 'leaflet') return leaflets(S, t, shown, text);
        S.world(0.9, (g) => {
          g.fillStyle = NF.linear(g, 0, 0, 0, H, [[0, '#0e0a07'], [1, '#040302']]);
          g.fillRect(-800, -400, W + 1600, H + 800);
          g.fillStyle = NF.radial(g, W * 0.5, H * 0.35, 1000, [[0, 'rgba(255,190,120,0.3)'], [0.5, 'rgba(255,190,120,0.08)'], [1, 'rgba(0,0,0,0)']]);
          g.fillRect(-800, -400, W + 1600, H + 800);
        });
        S.layer({ d: 1, rim: NF.rig([0, -1], lamp, 2.4) }, (g) => {
          const handwritten = medium === 'letter' || medium === 'diary';
          // paper
          g.save();
          g.translate(W / 2, H * 0.5);
          g.rotate(handwritten ? -0.05 : 0);
          const pw = medium === 'teletype' ? 1300 : 900, ph = medium === 'teletype' ? 380 : 720;
          g.fillStyle = NF.linear(g, 0, -ph / 2, 0, ph / 2, [[0, medium === 'teletype' ? '#b9ae8e' : '#bfb49c'], [1, medium === 'teletype' ? '#8c8168' : '#90866f']]);
          g.fillRect(-pw / 2, -ph / 2 - (medium === 'teletype' ? 120 : 20), pw, ph);
          if (medium === 'teletype') {
            g.fillStyle = 'rgba(60,50,30,0.25)';
            g.fillRect(-pw / 2, -ph / 2 - 120, pw, 26);
            g.fillStyle = '#2a2014';
            g.font = `700 30px ${NF.fonts.mono}`;
            g.fillText('WESTERN UNION · CABLEGRAM', -pw / 2 + 40, -ph / 2 - 60);
          }
          g.fillStyle = handwritten ? '#1c1a3a' : '#1a140c';
          g.font = handwritten ? `italic 400 38px ${NF.fonts.serif}` : `700 36px ${NF.fonts.mono}`;
          g.textBaseline = 'top';
          const lines = wrap(g, shown, pw - 120);
          lines.forEach((ln, i) => g.fillText(ln, -pw / 2 + 60, -ph / 2 + (medium === 'teletype' ? -10 : 70) + i * 50));
          // caret / pen tip
          const last = lines.length ? lines[lines.length - 1] : '';
          const cx = -pw / 2 + 60 + g.measureText(last).width, cy = -ph / 2 + (medium === 'teletype' ? -10 : 70) + Math.max(0, lines.length - 1) * 50;
          if (k < 1 && Math.floor(t * 3) % 2 === 0) {
            g.fillStyle = 'rgba(20,14,8,0.9)';
            g.fillRect(cx + 2, cy, 18, 38);
          }
          g.restore();
          if (medium === 'typewriter' || medium === 'teletype' || medium === 'telegraph') {
            // machine body in the foreground
            g.fillStyle = '#050505';
            g.fillRect(-200, H * 0.78, W + 400, 400);
            g.save();
            g.fillStyle = '#0b0b0b';
            for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) {
              const x = 330 + i * 110 + r * 30, y = H * 0.82 + r * 55;
              const press = Math.floor(t * 9 + i * 3 + r) % 17 === 0 && k < 1 ? 5 : 0;
              g.beginPath();
              g.arc(x, y + press, 26, 0, NF.TAU);
              g.fill();
              g.fillStyle = 'rgba(220,210,190,0.18)';
              g.beginPath();
              g.arc(x, y + press - 4, 18, 0, NF.TAU);
              g.fill();
              g.fillStyle = '#0b0b0b';
            }
            g.restore();
          } else {
            // writing hand with pen
            g.save();
            g.translate(W / 2 - 450 + 60 + Math.min(820, (shown.length % 40) * 21), H * 0.5 - 330 + Math.floor(shown.length / 40) * 50 + 40);
            g.fillStyle = '#060606';
            g.save();
            g.rotate(-0.8);
            g.fillRect(-4, -170, 8, 170);
            g.restore();
            g.fill(NF.smoothPath([10, -50, 110, -110, 200, -90, 250, -30, 200, 20, 90, 20], true));
            g.fillRect(230, -120, 700, 170);
            g.restore();
          }
        });
        S.world(1.1, (g) => FX.smoke(g, t, { x: W * 0.8, y: H, rise: 800, spread: 600, count: 8, size: 380, color: '#a09080', alpha: 0.05, seed, speed: 0.02, tex: 'puff2' }));
      },
    };
    function leaflets(S, t, shown) {
      S.world(0.1, (g) => FX.sky(g, 'overcast'));
      S.cached('leaf-city-' + seed, { d: 0.4, fog: { color: '#39424c', amt: 0.45 } }, (g) => {
        g.fillStyle = '#10141a';
        P.skyline(g, { y: 720, seed, hmin: 180, hmax: 420 });
      });
      S.world(0.9, (g) => {
        for (let i = 0; i < 70; i++) {
          const x = (NF.hash(i * 3 + seed) * (W + 400) - 200 + Math.sin(t * 0.8 + i) * 40);
          const y = ((NF.hash(i * 7 + seed) * (H + 300) + t * (40 + NF.hash(i) * 50)) % (H + 300)) - 150;
          g.save();
          g.translate(x, y);
          g.rotate(Math.sin(t * 2 + i) * 1.2);
          g.scale(1, Math.cos(t * 3 + i));
          g.fillStyle = `rgba(225,218,200,${0.5 + NF.hash(i) * 0.4})`;
          g.fillRect(-14, -10, 28, 20);
          g.restore();
        }
      });
      S.layer({ d: 1.2, rim: NF.rig([0, -1], '#e8e0cc', 2) }, (g) => {
        g.save();
        g.translate(W * 0.62, H * 0.52 + Math.sin(t) * 10);
        g.rotate(-0.1 + Math.sin(t * 0.7) * 0.05);
        g.fillStyle = '#d8d0bd';
        g.fillRect(-300, -200, 600, 400);
        g.fillStyle = '#1a140c';
        g.font = `700 32px ${NF.fonts.mono}`;
        g.textBaseline = 'top';
        wrap(g, shown, 520).forEach((ln, i) => g.fillText(ln, -270, -170 + i * 44));
        g.restore();
      });
    }
  };
  function wrap(g, text, maxW) {
    const words = text.split(/\s+/);
    const out = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (g.measureText(test).width > maxW && cur) {
        out.push(cur);
        cur = w;
      } else cur = test;
    }
    if (cur) out.push(cur);
    return out;
  }
  NF.wrapText = wrap;

  // ================================================================== WARROOM
  K.warroom = function (scene, film) {
    const p = scene.params || {};
    const type = p.type || 'map-table';
    const seed = seedFor(film, scene, type);
    let chars = (scene.characters || []).filter((c) => c !== 'narrator' && c !== 'crowd');
    if (!chars.length) chars = ['officer', 'officer', 'officer'];
    chars = chars.slice(0, 5);
    const closeIds = chars.filter((id) => !NF.charSpec(id).generic);
    const segOf = segger(closeIds, ['maptable'], 2.8);
    const lamp = type === 'bunker' ? '#f0e0b8' : type === 'ship-bridge' ? '#cfd8e2' : '#ffc27a';
    const mapScene = { params: { region: p.region || 'europe', markers: p.markers || [], arrows: p.arrows || [] } };
    const mapShot = NF.KITS.map(mapScene, film);
    return {
      minDur: 7,
      segAt: segOf,
      info3d: { type, region: p.region || 'europe', chars, seed, lamp, markers: p.markers || [] },
      grade: { sat: 0.7, contrast: 1.18, bloom: 0.75, thresh: 0.5 },
      cam: coverCam(segOf, seed),
      draw: (S, t, info) => {
        const seg = segOf(info, t);
        if (seg.type === 'close') {
          const i = chars.indexOf(seg.who);
          const face = i % 2 ? -1 : 1;
          SH.closeBg(S, t, { wall: type === 'ship-bridge' ? ['#0c1218', '#030405'] : ['#14110d', '#040404'], lights: [{ x: face > 0 ? 1400 : 520, y: 90, r: 80, color: lamp }], seed });
          SH.bust(S, t, { who: seg.who, hats: 'none', face, u: 300, key: { color: lamp }, speaking: spk(info, seg.who), seed: seed + i });
          return;
        }
        if (seg.type === 'insert') {
          // the map itself, lit by the lamp, with hands and pointer
          mapShot.draw(S, t, info);
          S.world(1, (g) => {
            g.fillStyle = NF.radial(g, W / 2, H * 0.4, 1100, [[0, 'rgba(255,200,120,0.12)'], [1, 'rgba(0,0,0,0.55)']]);
            g.fillRect(-800, -400, W + 1600, H + 800);
          });
          S.layer({ d: 1.2, rim: NF.rig([0, -1], lamp, 2.4) }, (g) => {
            g.fillStyle = '#040404';
            const px = W * 0.55 + Math.sin(t * 0.8) * 60, py = H * 0.5 + Math.cos(t * 0.6) * 30;
            g.save();
            g.lineCap = 'round';
            g.strokeStyle = '#050505';
            g.lineWidth = 10;
            g.beginPath();
            g.moveTo(W + 100, H + 100);
            g.lineTo(px, py);
            g.stroke();
            g.restore();
            g.fill(NF.smoothPath([-100, H * 0.7, 260, H * 0.62, 420, H * 0.7, 380, H + 100, -100, H + 100], true));
          });
          return;
        }
        // wide
        if (type === 'ship-bridge') {
          S.world(0.1, (g) => FX.sky(g, 'overcast'));
          S.world(0.25, (g) => FX.sea(g, t, { horizon: 430, glintAlpha: 0.2, seed }));
          S.world(0.9, (g) => {
            g.fillStyle = '#050607';
            g.fillRect(-600, -400, W + 1200, 180);
            g.fillRect(-600, 620, W + 1200, 500);
            for (let x = -600; x < W + 600; x += 320) g.fillRect(x, -300, 30, 960);
          });
          S.layer({ d: 1, rim: NF.rig([0, -1], '#dfe6ee', 2.4) }, (g) => {
            chars.forEach((id, i) => NF.drawFigure(g, id, { x: 520 + i * 260, y: 800, s: 1.6, face: 1, pose: i === 0 ? 'cigar' : i % 2 ? 'behind' : 'stand', t, speaking: spk(info, id), seed: seed + i, body: '#050506' }));
          });
          return;
        }
        S.cached('war-room-' + seed, { d: 0.8 }, (g) => {
          SET.wall(g, { top: type === 'bunker' ? '#16171a' : type === 'command-tent' ? '#1a160f' : '#14120f', bottom: '#050505', pattern: type === 'bunker' ? 'concrete' : type === 'command-tent' ? 'none' : 'panels', wainscot: type === 'bunker' ? 0 : 0.6 });
          if (type === 'plotting-room') {
            // tote board with lights & galleries
            g.fillStyle = '#060606';
            g.fillRect(200, 60, 1520, 250);
            for (let r = 0; r < 4; r++) for (let c = 0; c < 18; c++) {
              g.fillStyle = (r + c) % 5 === 0 ? 'rgba(255,190,110,0.5)' : 'rgba(255,255,255,0.06)';
              g.fillRect(240 + c * 82, 90 + r * 52, 50, 26);
            }
          } else {
            g.fillStyle = '#0b0c0a';
            g.fillRect(1180, 110, 560, 360);
            g.strokeStyle = 'rgba(200,180,140,0.14)';
            g.lineWidth = 2;
            g.strokeRect(1195, 125, 530, 330);
          }
        });
        S.world(0.95, (g) => FX.lamp(g, t, { x: 960, y: 120, color: lamp, r: 44, cone: 520, spread: 1200, alpha: 0.2, seed, flick: type === 'bunker' ? 0.2 : 0.05 }));
        // table with glowing map
        S.world(1, (g) => {
          g.save();
          g.translate(960, 640);
          g.transform(1, 0, -0.5, 0.28, 0, 0);
          g.fillStyle = '#1b1812';
          g.fillRect(-700, -420, 1400, 840);
          g.strokeStyle = 'rgba(200,180,140,0.25)';
          g.lineWidth = 3;
          for (let i = 0; i < 10; i++) {
            g.beginPath();
            g.moveTo(-650, -380 + i * 80);
            g.bezierCurveTo(-200, -420 + i * 90, 200, -300 + i * 70, 650, -360 + i * 85);
            g.stroke();
          }
          g.fillStyle = 'rgba(200,50,40,0.7)';
          for (let i = 0; i < 8; i++) g.fillRect(-400 + NF.hash(i + seed) * 800, -300 + NF.hash(i * 3 + seed) * 600, 26, 26);
          g.fillStyle = 'rgba(100,140,200,0.7)';
          for (let i = 0; i < 6; i++) g.fillRect(-400 + NF.hash(i * 5 + seed) * 800, -300 + NF.hash(i * 7 + seed) * 600, 26, 26);
          g.restore();
          NF.glow(g, 960, 640, 520, lamp, 0.18);
        });
        S.layer({ d: 1, rim: NF.rig([0, -1], lamp, 2.8, '#6f86a8'), fog: { color: '#16171a', amt: 0.05 } }, (g) => {
          chars.forEach((id, i) => {
            const x = 520 + i * (880 / Math.max(1, chars.length - 1 || 1));
            const face = x < 960 ? 1 : -1;
            NF.drawFigure(g, id, { x, y: 790, s: 1.55, face, pose: spk(info, id) ? 'point' : i % 2 ? 'lean_table' : 'behind', t, speaking: spk(info, id), seed: seed + i, body: '#050506' });
          });
          g.fillStyle = '#060505';
          g.fillRect(260, 670, 1400, 400);
        });
        S.world(1.1, (g) => FX.smoke(g, t, { x: 960, y: 560, rise: 500, spread: 900, count: 10, size: 320, color: '#a09080', alpha: 0.06, seed, speed: 0.025, tex: 'puff2' }));
      },
    };
  };

  // ================================================================== SIGNING (insert-led)
  K.signing = function (scene, film) {
    const p = scene.params || {};
    const signers = p.signers || (scene.characters || []).filter((c) => c !== 'narrator');
    const seed = seedFor(film, scene, 'sign');
    const conf = NF.KITS.conference(Object.assign({}, scene, { params: { room: p.room || 'palace', action: 'signing', time: p.time } , characters: signers.length ? signers : ['officer', 'officer'] }), film);
    let segs = null;
    const segOf = (info, t) => {
      if (!segs) {
        const d = info.dur;
        segs = [{ type: 'wide', a: 0, b: Math.min(2.6, d * 0.3) }, { type: 'insert', a: Math.min(2.6, d * 0.3), b: d * 0.78 }, { type: 'wide', a: d * 0.78, b: d }];
      }
      return SH.at(segs, t);
    };
    return {
      minDur: 8,
      grade: conf.grade,
      post: conf.post,
      cam: (t, info) => (segOf(info, t).type === 'insert' ? { x: 960, y: 402, z: 1.02 + 0.05 * NF.clamp(t / info.dur) } : conf.cam(t, info)),
      draw: (S, t, info) => {
        const seg = segOf(info, t);
        if (seg.type === 'insert') {
          const doc = (p.document && (p.document[info.lang] || p.document.en)) || (info.lang === 'tr' ? 'ANTLAŞMA' : 'AGREEMENT');
          return SH.insertSign(S, t, { seg, doc, signer: signers[0] || 'x', lamp: '#ffc27a', seed });
        }
        const info2 = Object.assign({}, info, { lines: [] });
        return conf.draw(S, t, info2);
      },
    };
  };

  // ================================================================== MEMORIAL
  K.memorial = function (scene, film) {
    const p = scene.params || {};
    const motif = p.motif || 'candles';
    const seed = seedFor(film, scene, motif);
    return {
      minDur: 8,
      grade: { sat: 0.35, contrast: 1.1, bloom: 0.8, thresh: 0.45, stint: [0, 0.006, 0.02], htint: [0.02, 0.01, 0.0], scratch: 0.3 },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        return { x: 960, y: 402, z: NF.lerp(1.0, 1.15, k) };
      },
      draw: (S, t, info) => {
        if (motif === 'candles') {
          S.world(0.3, (g) => {
            g.fillStyle = '#030303';
            g.fillRect(-800, -400, W + 1600, H + 800);
          });
          S.world(0.6, (g) => {
            for (let i = 0; i < 40; i++) {
              const x = 80 + NF.hash(i * 3 + seed) * 1760, y = 470 + NF.hash(i * 7 + seed) * 260;
              const s = 0.5 + (y - 470) / 260;
              g.fillStyle = 'rgba(210,200,180,0.5)';
              g.fillRect(x - 6 * s, y - 40 * s, 12 * s, 40 * s);
              const f = 0.7 + 0.3 * NF.flicker(t, i, 6);
              NF.glow(g, x, y - 48 * s, 70 * s, '#ffb45a', 0.55 * f);
              g.fillStyle = `rgba(255,230,170,${0.9 * f})`;
              g.beginPath();
              g.ellipse(x + Math.sin(t * 3 + i) * 1.5, y - 50 * s, 3.5 * s, 9 * s * f, 0, 0, NF.TAU);
              g.fill();
            }
          });
          S.world(1, (g) => FX.smoke(g, t, { x: W / 2, y: 500, rise: 600, spread: 1500, count: 10, size: 300, color: '#b0a898', alpha: 0.05, seed, speed: 0.02, tex: 'puff2' }));
          return;
        }
        if (motif === 'names') {
          S.world(0.3, (g) => {
            g.fillStyle = '#050506';
            g.fillRect(-800, -400, W + 1600, H + 800);
          });
          S.screen((g) => {
            const names = (p.names && (p.names[info.lang] || p.names.en)) || [];
            g.font = `500 34px ${NF.fonts.title}`;
            g.textAlign = 'center';
            names.forEach((n, i) => {
              const y = H + 60 + i * 70 - t * 55;
              const a = NF.smooth(H, H * 0.75, y) * NF.smooth(0, H * 0.25, y);
              g.fillStyle = `rgba(214,200,170,${0.85 * a})`;
              g.fillText(n.toUpperCase(), W / 2, y);
            });
          });
          return;
        }
        // outdoor motifs: rails, gate, wire, snowfield, empty-street
        const snow = motif === 'snowfield' || motif === 'wire' || p.weather === 'snow';
        S.world(0.08, (g) => FX.sky(g, snow ? 'snow' : 'storm'));
        S.world(0.2, (g) => FX.band(g, t, { y: 260, h: 400, color: '#8a939c', alpha: 0.2, speed: 4, seed, tex: 'fog' }));
        if (motif === 'rails' || motif === 'gate') {
          S.cached('mem-gate-' + seed, { d: 0.45, fog: { color: '#39414a', amt: 0.55 } }, (g) => {
            g.fillStyle = '#0b0d10';
            g.save();
            g.translate(960, 520);
            g.scale(0.55, 0.55);
            P.campGate(g, {});
            g.restore();
            g.fillRect(-800, 520, W + 1600, 10);
            for (const x of [200, 1700]) {
              g.save();
              g.translate(x, 530);
              g.scale(0.5, 0.5);
              P.watchtower(g, 520);
              g.restore();
            }
          });
          S.world(0.8, (g) => {
            SET.ground(g, { y: 520, top: snow ? '#2c3136' : '#15181b', bottom: '#050506', kind: snow ? 'snow' : 'field', seed });
            // rails converging to the gate
            g.strokeStyle = 'rgba(170,175,180,0.55)';
            g.lineWidth = 4;
            for (const s of [-1, 1]) {
              g.beginPath();
              g.moveTo(960 + s * 18, 525);
              g.lineTo(960 + s * 420, H + 200);
              g.stroke();
            }
            g.fillStyle = '#08090b';
            for (let i = 0; i < 26; i++) {
              const k = Math.pow(i / 26, 2);
              const y = 530 + k * (H + 150 - 530);
              const w = 60 + k * 1000;
              g.fillRect(960 - w / 2, y, w, 4 + k * 26);
            }
          });
        } else if (motif === 'wire') {
          S.world(0.8, (g) => SET.ground(g, { y: 600, top: '#2c3136', bottom: '#0a0b0c', kind: 'snow', seed }));
          S.layer({ d: 1, rim: NF.rig([0.3, -1], '#dfe6ee', 2) }, (g) => {
            g.fillStyle = '#060708';
            P.wire(g, -300, W + 300, 740, { h: 420, gap: 360, wire: 'rgba(200,205,210,0.6)' });
          });
        } else if (motif === 'empty-street') {
          S.cached('mem-street-' + seed, { d: 0.6, fog: { color: '#2a3038', amt: 0.4 } }, (g) => {
            g.fillStyle = '#0c0e11';
            P.skyline(g, { y: 640, seed, hmin: 300, hmax: 520, lit: 0 });
          });
          S.world(0.9, (g) => {
            SET.ground(g, { y: 640, top: '#15181c', bottom: '#040405', seed });
            FX.lamp(g, t, { x: 1300, y: 250, color: '#e8d8b0', r: 20, cone: 420, spread: 380, alpha: 0.14, seed, shade: false });
          });
        } else {
          S.world(0.8, (g) => SET.ground(g, { y: 560, top: '#30363c', bottom: '#0c0d0e', kind: 'snow', seed }));
          S.layer({ d: 0.9, rim: NF.rig([0, -1], '#cfd8e2', 1.6) }, (g) => {
            g.fillStyle = '#07080a';
            g.save();
            g.translate(1300, 560);
            P.tree(g, 360, seed, true);
            g.restore();
          });
        }
        S.world(1.2, (g) => {
          if (snow) FX.snow(g, t, { count: 300, speed: 40, alpha: 0.7, seed, wind: 20 });
          FX.fog(g, t, { y: 620, h: 320, color: '#7a838c', alpha: 0.25, seed });
        });
      },
    };
  };

  // ================================================================== TRAIN
  K.train = function (scene, film) {
    const p = scene.params || {};
    const type = p.type || 'troop-train';
    const seed = seedFor(film, scene, type);
    const chars = (scene.characters || []).filter((c) => c !== 'narrator' && c !== 'crowd');
    const closeIds = chars.filter((id) => !NF.charSpec(id).generic);
    const segOf = segger(closeIds, [], 2.8);
    const night = p.time === 'night';
    const winter = p.weather === 'snow';
    return {
      minDur: 7,
      segAt: segOf,
      info3d: { type, night, winter, chars, seed },
      grade: { sat: type === 'deportation' ? 0.35 : 0.7, contrast: 1.15, bloom: 0.8, thresh: 0.5 },
      cam: coverCam(segOf, seed, [1.0, 1.1]),
      draw: (S, t, info) => {
        const seg = segOf(info, t);
        if (seg.type === 'close') {
          const i = chars.indexOf(seg.who);
          const face = i % 2 ? -1 : 1;
          SH.closeBg(S, t, { wall: ['#1a1d22', '#050506'], lights: [{ x: face > 0 ? 1500 : 420, y: 200, r: 160, color: '#b8c4d0' }], seed });
          S.world(0.6, (g) => FX.smoke(g, t, { x: face > 0 ? 1500 : 400, y: 700, rise: 800, spread: 600, count: 8, size: 500, color: '#c8ccd0', alpha: 0.1, seed, speed: 0.03, tex: 'puff2' }));
          SH.bust(S, t, { who: seg.who, face, u: 300, key: { color: '#dfe6ee' }, speaking: spk(info, seg.who), seed: seed + i });
          return;
        }
        const forest = type === 'armistice-carriage';
        S.world(0.08, (g) => FX.sky(g, night ? 'night' : winter ? 'snow' : forest ? 'overcast' : 'dusk'));
        S.cached('train-bg-' + seed, { d: 0.35, fog: { color: '#39424c', amt: 0.5 } }, (g) => {
          if (forest) SET.treeline(g, { y: 560, h: 330, seed, color: '#0c0f12', kind: 'mixed' });
          else if (type === 'presidential') {
            g.fillStyle = '#0d1014';
            g.fillRect(260, 330, 520, 240);
            P.poly(g, [230, 330, 520, 250, 810, 330]);
            SET.ridge(g, { y: 520, amp: 60, freq: 0.003, seed, color: '#0f1216' });
          } else {
            g.fillStyle = '#0d1014';
            P.skyline(g, { y: 560, seed, hmin: 100, hmax: 260 });
          }
        });
        S.world(0.7, (g) => {
          SET.ground(g, { y: 560, top: winter ? '#2c3136' : '#121417', bottom: '#040405', kind: winter ? 'snow' : 'field', seed });
          P.rails(g, -800, W + 800, 700, { sleeper: '#0a0b0c', rail: 'rgba(170,175,180,0.5)' });
        });
        S.layer({ d: 0.95, rim: NF.rig(night ? [0.5, -1] : [-0.5, -1], night ? '#ffc27a' : '#cfd8e2', 2.4), fog: { color: '#20252b', amt: 0.12 } }, (g) => {
          g.fillStyle = '#060708';
          const move = type === 'troop-train' || type === 'armoured' ? ((t * 60) % 1600) : 0;
          g.save();
          g.translate(-200 + move * 0.05, 700);
          g.scale(0.62, 0.62);
          if (type === 'deportation') {
            for (let i = 0; i < 4; i++) {
              g.save();
              g.translate(i * 960, 0);
              P.boxcar(g, t, { hi: 'rgba(150,150,150,0.2)' });
              g.restore();
            }
          } else if (type === 'armistice-carriage' || type === 'presidential') {
            g.translate(1000, 0);
            P.carriage(g, t, { len: 1600, windows: 'rgba(255,200,130,0.35)' });
            if (type === 'presidential') {
              g.translate(1700, 0);
              P.carriage(g, t, { len: 1600, windows: 'rgba(255,200,130,0.3)' });
            }
          } else {
            g.translate(2400, 0);
            P.locomotive(g, t, { firebox: true });
            for (let i = 1; i < 4; i++) {
              g.save();
              g.translate(-i * 1200, 0);
              P.carriage(g, t, { len: 1100, windows: night ? 'rgba(255,200,130,0.3)' : null });
              g.restore();
            }
          }
          g.restore();
          // figures on the platform / clearing
          const ppl = chars.length ? chars : type === 'troop-train' ? ['soldier_de', 'soldier_de', 'civilian_woman'] : [];
          ppl.slice(0, 5).forEach((id, i) => NF.drawFigure(g, id, { x: 600 + i * 200, y: 760, s: 1.05, face: i % 2 ? -1 : 1, pose: type === 'troop-train' && i === 2 ? 'mourn' : i % 2 ? 'behind' : 'stand', t, speaking: spk(info, id), seed: seed + i, body: '#050506' }));
        });
        // steam
        if (type !== 'deportation' && type !== 'armistice-carriage') S.world(1, (g) => FX.smoke(g, t, { x: 1600, y: 380, rise: 520, spread: 500, count: 14, size: 320, color: '#c8ccd0', alpha: 0.28, seed, speed: 0.08, tex: 'puff2', wind: -200 }));
        S.world(1.2, (g) => {
          if (winter) FX.snow(g, t, { count: 260, alpha: 0.7, seed });
          FX.fog(g, t, { y: 640, h: 300, color: '#6d7780', alpha: type === 'deportation' ? 0.4 : 0.2, seed });
        });
      },
    };
  };

  // ================================================================== FLAG
  K.flag = function (scene, film) {
    const p = scene.params || {};
    const type = p.type || 'raising';
    const nation = p.flag || 'generic';
    const place = p.place || 'summit';
    const seed = seedFor(film, scene, place);
    return {
      minDur: 7,
      grade: { sat: 0.72, contrast: 1.2, bloom: 0.8, thresh: 0.5 },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        const d = drift(t, 0.6, seed);
        return { x: NF.lerp(1000, 960, k), y: NF.lerp(430, 390, k), z: NF.lerp(1.0, 1.12, k), sx: d.sx, sy: d.sy };
      },
      draw: (S, t, info) => {
        const k = NF.ease.inOut(NF.clamp((t - 1) / Math.max(3, info.dur * 0.55)));
        S.world(0.08, (g) => {
          FX.sky(g, place === 'rooftop' ? 'fire' : 'overcast');
          NF.glow(g, 1300, 260, 500, place === 'rooftop' ? '#ff7a30' : '#e8e0d0', 0.25);
        });
        S.world(0.15, (g) => FX.band(g, t, { y: 200, h: 360, color: place === 'rooftop' ? '#a04a28' : '#c0c8d0', alpha: 0.25, speed: 12, seed }));
        if (place === 'rooftop') S.cached('flag-city-' + seed, { d: 0.4, fog: { color: '#3a1c12', amt: 0.4 } }, (g) => {
          g.fillStyle = '#0d0a0a';
          P.skyline(g, { y: 740, seed, hmin: 120, hmax: 360, ruin: 0.7 });
        });
        if (place === 'rooftop') S.world(0.45, (g) => {
          FX.smoke(g, t, { x: 500, y: 700, rise: 700, spread: 300, count: 14, size: 200, color: '#0a0808', alpha: 0.7, seed, speed: 0.05, lit: { color: '#ff7a30', alpha: 0.5 }, wind: 140 });
          FX.fire(g, t, { x: 520, y: 700, w: 200, h: 90, seed });
        });
        S.layer({ d: 1, rim: NF.rig([0.6, -1], place === 'rooftop' ? '#ffb070' : '#e8eef4', 3, '#6f86a8') }, (g) => {
          g.fillStyle = '#050506';
          if (place === 'summit') {
            // rocky summit
            g.beginPath();
            g.moveTo(-600, H + 300);
            g.lineTo(-600, 660);
            g.lineTo(300, 610);
            g.lineTo(700, 560);
            g.lineTo(1100, 600);
            g.lineTo(1500, 650);
            g.lineTo(W + 600, 700);
            g.lineTo(W + 600, H + 300);
            g.fill();
          } else if (place === 'rooftop') {
            g.fillRect(-600, 620, W + 1200, 600);
            g.fillRect(700, 520, 260, 110);
          } else if (place === 'ship') {
            g.fillRect(-600, 640, W + 1200, 600);
          } else {
            g.fillRect(-600, 700, W + 1200, 600);
          }
          // pole + flag rising/raised
          const base = [760, place === 'summit' ? 570 : 630];
          const ang = type === 'raising' ? NF.lerp(-1.05, -0.12, k) : -0.1;
          const L = 560;
          g.save();
          g.translate(base[0], base[1]);
          g.rotate(ang);
          g.fillRect(-5, -L, 10, L);
          g.save();
          g.translate(0, -L);
          g.rotate(-ang);
          g.translate(0, L);
          P.flag(g, { nation, h: L - 10, w: 220, fh: 140, t, wind: 1.2, shade: 0.35, body: '#050506' });
          g.restore();
          g.restore();
          // figures straining at the pole
          if (type === 'raising') {
            const who = p.who || (nation === 'su' ? 'soldier_su' : nation === 'us' ? 'soldier_us' : 'soldier_uk');
            for (let i = 0; i < (place === 'summit' ? 6 : 2); i++) {
              const u = 0.15 + i * 0.13;
              const px = base[0] + Math.sin(ang) * -L * u * -1 + (i % 2 ? 26 : -26) - 30;
              NF.drawFigure(g, who, { x: base[0] - 60 - i * 55 + Math.sin(ang) * 40, y: base[1] + 30, s: 1.25, face: 1, pose: 'run', t: 0.4 + i * 0.3, seed: seed + i, body: '#050506' });
              void px;
            }
          } else {
            const crowd = place === 'square';
            if (crowd) NF.drawCrowd(g, { x0: -300, x1: W + 300, y: H + 40, rows: 4, count: 30, s: 1.6, seed, t, mood: 'celebration', color: '#050506', rowGap: 28 });
          }
        });
        S.world(1.2, (g) => {
          FX.smoke(g, t, { x: 1500, y: H + 50, rise: 700, spread: 800, count: 10, size: 400, color: '#1a1a1c', alpha: 0.35, seed, speed: 0.03, tex: 'puff2', wind: -100 });
          if (place === 'rooftop') FX.embers(g, t, { x: W / 2, y: H, w: W * 1.4, h: 700, count: 70, seed });
        });
      },
    };
  };

  // ================================================================== ENIGMA / INTELLIGENCE
  K.enigma = function (scene, film) {
    const p = scene.params || {};
    const type = p.type || 'enigma';
    const seed = seedFor(film, scene, type);
    return {
      minDur: 7,
      grade: { sat: 0.7, contrast: 1.15, bloom: 0.9, thresh: 0.45 },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        return { x: NF.lerp(920, 1000, k), y: 402, z: NF.lerp(1.0, 1.14, k) };
      },
      draw: (S, t) => {
        if (type === 'radar') {
          S.world(0.5, (g) => {
            g.fillStyle = '#030504';
            g.fillRect(-800, -400, W + 1600, H + 800);
            const cx = 960, cy = 420, R = 330;
            g.fillStyle = NF.radial(g, cx, cy, R, [[0, '#082a14'], [1, '#020a05']]);
            g.beginPath();
            g.arc(cx, cy, R, 0, NF.TAU);
            g.fill();
            g.strokeStyle = 'rgba(80,220,120,0.18)';
            g.lineWidth = 2;
            for (let r = 1; r <= 4; r++) {
              g.beginPath();
              g.arc(cx, cy, (R * r) / 4, 0, NF.TAU);
              g.stroke();
            }
            const a = (t * 1.3) % NF.TAU;
            for (let i = 0; i < 30; i++) {
              const aa = a - i * 0.025;
              g.strokeStyle = `rgba(90,255,140,${0.5 * (1 - i / 30)})`;
              g.beginPath();
              g.moveTo(cx, cy);
              g.lineTo(cx + Math.cos(aa) * R, cy + Math.sin(aa) * R);
              g.stroke();
            }
            for (let i = 0; i < 9; i++) {
              const ba = NF.hash(i + seed) * NF.TAU, br = R * (0.35 + 0.6 * NF.hash(i * 3 + seed));
              const since = (a - ba + NF.TAU * 10) % NF.TAU;
              const al = Math.max(0, 1 - since / 4);
              NF.glow(g, cx + Math.cos(ba) * br, cy + Math.sin(ba) * br, 26, '#6aff9a', al);
            }
            NF.glow(g, cx, cy, R * 1.4, '#2aff7a', 0.12);
          });
          S.layer({ d: 1.2, rim: NF.rig([0, -1], '#6aff9a', 2) }, (g) => {
            const op = Object.assign({}, NF.charSpec('civilian_woman'), { hat: 'none' });
            NF.drawFigure(g, op, { x: 300, y: 1000, s: 3, face: 1, pose: 'sit_listen', t, seed, body: '#030303' });
          });
          return;
        }
        if (type === 'cipher-office' || type === 'bombe') {
          S.cached('hut-' + seed, { d: 0.8 }, (g) => SET.wall(g, { top: '#15130f', bottom: '#050505', pattern: 'panels', wainscot: 0.6 }));
          S.world(0.9, (g) => {
            for (const x of [480, 1440]) FX.lamp(g, t, { x, y: 110, color: '#ffc27a', r: 34, cone: 480, spread: 700, alpha: 0.17, seed: x });
          });
          if (type === 'bombe') S.layer({ d: 1, rim: NF.rig([0, -1], '#ffc27a', 2) }, (g) => {
            g.fillStyle = '#0a0907';
            g.fillRect(420, 180, 1080, 520);
            const cols = ['#8a2a22', '#2a4a7a', '#2a6a3a', '#7a6a2a'];
            for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) {
              const x = 480 + c * 85, y = 240 + r * 150;
              g.fillStyle = cols[(r + c) % 4];
              g.beginPath();
              g.arc(x, y, 34, 0, NF.TAU);
              g.fill();
              g.save();
              g.translate(x, y);
              g.rotate(t * (1 + ((r * 12 + c) % 5) * 0.4));
              g.fillStyle = 'rgba(230,220,200,0.6)';
              g.fillRect(-2, -30, 4, 14);
              g.restore();
            }
          });
          S.layer({ d: 1.1, rim: NF.rig([0, -1], '#ffc27a', 2.6) }, (g) => {
            const op = Object.assign({}, NF.charSpec('civilian_woman'), { hat: 'none' });
            [360, 760, 1160, 1560].forEach((x, i) => NF.drawFigure(g, op, { x, y: 800 + (type === 'bombe' ? 80 : 0), s: 1.55, face: i % 2 ? -1 : 1, pose: type === 'bombe' ? 'stand' : 'sit_write', t, seed: seed + i, body: '#050506' }));
            if (type !== 'bombe') {
              g.fillStyle = '#070606';
              g.fillRect(-200, 680, W + 400, 30);
            }
          });
          return;
        }
        // Enigma machine close-up
        S.world(0.5, (g) => {
          g.fillStyle = '#040404';
          g.fillRect(-800, -400, W + 1600, H + 800);
          NF.glow(g, 960, 300, 800, '#ffc27a', 0.12);
          // wooden box
          g.fillStyle = '#1a120b';
          g.fillRect(300, 120, 1320, 760);
          g.fillStyle = '#0c0a08';
          g.fillRect(340, 150, 1240, 700);
          // rotors
          for (let i = 0; i < 3; i++) {
            const x = 820 + i * 140;
            g.fillStyle = '#2a2622';
            g.fillRect(x - 36, 150, 72, 120);
            g.fillStyle = 'rgba(230,220,200,0.8)';
            g.font = `700 34px ${NF.fonts.mono}`;
            g.textAlign = 'center';
            const letter = String.fromCharCode(65 + ((Math.floor(t * (0.7 + i * 0.13)) + i * 7) % 26));
            g.fillText(letter, x, 225);
          }
          // lampboard
          const rows = ['QWERTZUIO', 'ASDFGHJK', 'PYXCVBNML'];
          const lit = Math.floor(t * 2.2 + seed) % 26;
          let idx = 0;
          rows.forEach((row, r) => {
            for (let c = 0; c < row.length; c++) {
              const x = 560 + c * 100 + r * 50, y = 360 + r * 95;
              const on = idx === lit;
              g.fillStyle = on ? '#ffd88a' : '#1c1a17';
              g.beginPath();
              g.arc(x, y, 34, 0, NF.TAU);
              g.fill();
              if (on) NF.glow(g, x, y, 110, '#ffc060', 0.8);
              g.fillStyle = on ? '#3a2208' : 'rgba(200,190,170,0.35)';
              g.font = `700 30px ${NF.fonts.mono}`;
              g.textAlign = 'center';
              g.textBaseline = 'middle';
              g.fillText(row[c], x, y + 2);
              idx++;
            }
          });
          // keys row
          for (let c = 0; c < 9; c++) {
            g.fillStyle = '#0f0f0f';
            g.beginPath();
            g.arc(560 + c * 100, 690, 30, 0, NF.TAU);
            g.fill();
            g.fillStyle = 'rgba(220,210,190,0.25)';
            g.beginPath();
            g.arc(560 + c * 100, 686, 22, 0, NF.TAU);
            g.fill();
          }
        });
        S.layer({ d: 1.25, blur: 0.4, rim: NF.rig([0, -1], '#ffc27a', 3) }, (g) => {
          g.fillStyle = '#030303';
          const press = Math.floor(t * 2.2) % 2 ? 8 : 0;
          g.fill(NF.smoothPath([900, 760 + press, 1120, 700 + press, 1400, 760, 1500, H + 200, 900, H + 200], true));
        });
      },
    };
  };

  // ================================================================== FACTORY
  K.factory = function (scene, film) {
    const p = scene.params || {};
    const type = p.type || 'aircraft';
    const seed = seedFor(film, scene, type);
    return {
      minDur: 7,
      grade: { sat: 0.72, contrast: 1.18, bloom: 1.0, thresh: 0.45 },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        const d = drift(t, 0.5, seed);
        return { x: NF.lerp(860, 1060, k), y: 402, z: NF.lerp(1.02, 1.12, k), sx: d.sx, sy: d.sy };
      },
      draw: (S, t) => {
        const ship = type === 'ships';
        S.world(0.08, (g) => {
          if (ship) FX.sky(g, 'night');
          else {
            g.fillStyle = '#06070a';
            g.fillRect(-800, -400, W + 1600, H + 800);
          }
        });
        S.cached('fact-' + seed, { d: 0.6, fog: { color: '#2a2e36', amt: 0.35 } }, (g) => {
          g.fillStyle = '#0d0f13';
          if (ship) {
            for (let i = 0; i < 4; i++) {
              g.save();
              g.translate(200 + i * 520, 700);
              g.scale(1.2, 1.2);
              P.landmark.crane(g);
              g.restore();
            }
          } else {
            // roof trusses in perspective
            g.strokeStyle = '#111419';
            g.lineWidth = 10;
            for (let i = 0; i < 9; i++) {
              g.beginPath();
              g.moveTo(-400 + i * 330, 0);
              g.lineTo(960, -200);
              g.stroke();
            }
            for (let r = 0; r < 5; r++) {
              g.beginPath();
              g.moveTo(-600, 40 + r * 60);
              g.lineTo(W + 600, 40 + r * 60);
              g.stroke();
            }
          }
        });
        S.world(0.7, (g) => {
          for (let i = 0; i < 8; i++) NF.glow(g, 140 + i * 240, 90, 60, '#ffe0a0', 0.5);
          SET.ground(g, { y: 640, top: '#121417', bottom: '#040405', seed });
        });
        S.layer({ d: 0.9, rim: NF.rig([0, -1], '#ffd9a0', 2.4) }, (g) => {
          g.fillStyle = '#07080a';
          for (let i = 0; i < 4; i++) {
            g.save();
            g.translate(260 + i * 480, 600);
            if (type === 'aircraft') {
              g.scale(0.34, 0.34);
              P.plane(g, i % 2 ? 'b17' : 'b24', 0, {});
            } else if (type === 'tanks') {
              g.translate(0, 40);
              g.scale(0.38, 0.38);
              P.tank(g, 't34', 0, {});
            } else if (ship) {
              g.translate(0, 20);
              g.scale(0.25, 0.25);
              P.ship(g, 'liberty', 0);
            } else {
              for (let k = 0; k < 8; k++) g.fillRect(k * 26 - 100, -80, 18, 80);
            }
            g.restore();
          }
          const worker = NF.charSpec(type === 'munitions' ? 'civilian_woman' : 'worker');
          for (let i = 0; i < 6; i++) NF.drawFigure(g, worker, { x: 180 + i * 320, y: 800, s: 1.3, face: i % 2 ? -1 : 1, pose: i % 3 === 0 ? 'lean_table' : 'stand', t, seed: seed + i, body: '#050506' });
        });
        // welding sparks
        S.world(1, (g) => {
          for (let s = 0; s < 3; s++) {
            const x = 400 + s * 560 + Math.sin(t * 0.3 + s) * 40, y = 560;
            const on = NF.hash(Math.floor(t * 6) + s * 13) > 0.3;
            if (!on) continue;
            NF.glow(g, x, y, 120, '#bfe0ff', 0.9);
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.strokeStyle = 'rgba(255,220,150,0.9)';
            g.lineWidth = 2;
            for (let k = 0; k < 14; k++) {
              const a = -Math.PI / 2 + (NF.hash(k + Math.floor(t * 24) + s) - 0.5) * 2.4;
              const l = 30 + NF.hash(k * 7 + Math.floor(t * 24)) * 90;
              g.beginPath();
              g.moveTo(x, y);
              g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l + l * 0.6);
              g.stroke();
            }
            g.restore();
          }
        });
        S.world(1.1, (g) => FX.smoke(g, t, { x: W / 2, y: 700, rise: 600, spread: 1600, count: 12, size: 380, color: '#8a8278', alpha: 0.07, seed, speed: 0.02, tex: 'puff2' }));
      },
    };
  };
})();
