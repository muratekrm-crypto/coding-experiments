/* Noir Film engine — shared set pieces: interiors, landscapes, city silhouettes, lighting helpers. */
(function () {
  'use strict';
  const NF = window.NF;
  const W = NF.W, H = NF.H;
  const P = NF.props;
  const SET = (NF.sets = {});

  // palette helpers
  SET.INK = '#050608';
  SET.INK2 = '#0a0c10';

  // camera path helper: keyframes [{t:0..1, x,y,z}] with easing
  SET.camPath = function (keys, ease = NF.ease.inOut) {
    return (p) => {
      if (p <= keys[0].t) return Object.assign({}, keys[0]);
      for (let i = 0; i < keys.length - 1; i++) {
        const a = keys[i], b = keys[i + 1];
        if (p <= b.t) {
          const k = ease(NF.clamp((p - a.t) / (b.t - a.t)));
          return { x: NF.lerp(a.x, b.x, k), y: NF.lerp(a.y, b.y, k), z: NF.lerp(a.z, b.z, k), rot: NF.lerp(a.rot || 0, b.rot || 0, k) };
        }
      }
      return Object.assign({}, keys[keys.length - 1]);
    };
  };
  // handheld drift / shake
  SET.drift = function (t, amt = 1, seed = 1) {
    return { sx: (NF.n1(t * 0.5, seed) - 0.5) * 14 * amt, sy: (NF.n1(t * 0.43, seed + 5) - 0.5) * 8 * amt };
  };
  SET.shake = function (t, t0, amt = 1) {
    const e = t - t0;
    if (e < 0 || e > 0.8) return { sx: 0, sy: 0 };
    const k = (1 - e / 0.8) * amt;
    return { sx: Math.sin(e * 90) * 18 * k, sy: Math.cos(e * 77) * 12 * k };
  };

  // ------------------------------------------------------------------ walls & rooms
  // wallpaper / panelled wall across the frame (design space, extended for camera)
  SET.wall = function (ctx, o) {
    const { top = '#16130f', bottom = '#0a0908', y0 = -300, y1 = H + 200, pattern = 'stripes', patColor = 'rgba(255,240,210,0.025)', wainscot = 0.72, seed = 1 } = o || {};
    ctx.fillStyle = NF.linear(ctx, 0, y0, 0, y1, [[0, top], [1, bottom]]);
    ctx.fillRect(-700, y0, W + 1400, y1 - y0);
    ctx.save();
    ctx.fillStyle = patColor;
    if (pattern === 'stripes') for (let x = -700; x < W + 700; x += 38) ctx.fillRect(x, y0, 12, y1 - y0);
    else if (pattern === 'panels') {
      ctx.strokeStyle = patColor;
      ctx.lineWidth = 3;
      for (let x = -680; x < W + 700; x += 260) ctx.strokeRect(x, 60, 210, H * wainscot - 120);
    } else if (pattern === 'stone') {
      for (let y = y0; y < y1; y += 70) for (let x = -700 + ((y / 70) % 2) * 60; x < W + 700; x += 120) ctx.fillRect(x, y, 116, 3);
    } else if (pattern === 'concrete') {
      const tex = NF.tinted('fog', '#d8d0c0');
      ctx.globalAlpha = 0.05;
      for (let x = -700; x < W + 700; x += 512) ctx.drawImage(tex, x, y0, 512, 512);
      ctx.globalAlpha = 1;
      for (let y = 40; y < y1; y += 180) ctx.fillRect(-700, y, W + 1400, 2);
    }
    ctx.restore();
    if (wainscot) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-700, H * wainscot, W + 1400, y1 - H * wainscot);
      ctx.fillStyle = 'rgba(255,230,190,0.05)';
      ctx.fillRect(-700, H * wainscot, W + 1400, 5);
    }
  };

  // tall window with frame; returns the glass rect. outside: fn(ctx, rect) to paint the view
  SET.window = function (ctx, t, o) {
    const { x, y, w, h, outside, rain = false, curtains = true, frame = '#050506', mullions = 2, blinds = 0 } = o;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (outside) outside(ctx, { x, y, w, h });
    if (rain) NF.fx.windowRain(ctx, t, { x, y, w, h, count: Math.round((w * h) / 9000) });
    ctx.restore();
    ctx.fillStyle = frame;
    ctx.fillRect(x - 14, y - 14, w + 28, 14);
    ctx.fillRect(x - 14, y + h, w + 28, 22);
    ctx.fillRect(x - 14, y - 14, 14, h + 28);
    ctx.fillRect(x + w, y - 14, 14, h + 28);
    for (let i = 1; i <= mullions; i++) ctx.fillRect(x + (w * i) / (mullions + 1) - 4, y, 8, h);
    ctx.fillRect(x, y + h * 0.42, w, 8);
    if (blinds) {
      for (let yy = y + 6; yy < y + h; yy += 22) ctx.fillRect(x, yy, w, 22 * blinds);
    }
    if (curtains) {
      const cw = w * 0.34;
      ctx.fillStyle = frame;
      const drape = (x0, dir) => {
        ctx.beginPath();
        ctx.moveTo(x0, y - 60);
        ctx.lineTo(x0 + dir * cw, y - 60);
        ctx.quadraticCurveTo(x0 + dir * cw * 0.5, y + h * 0.5, x0 + dir * cw * 0.75, y + h + 60);
        ctx.lineTo(x0 - dir * 30, y + h + 80);
        ctx.closePath();
        ctx.fill();
      };
      drape(x - 40, 1);
      drape(x + w + 40, -1);
      ctx.fillRect(x - 90, y - 80, w + 180, 30);
    }
  };

  // perspective floor with boards/rug
  SET.floor = function (ctx, o) {
    const { y = H * 0.78, color = '#0b0907', lines = 'rgba(255,220,170,0.04)', rug = null } = o || {};
    ctx.fillStyle = NF.linear(ctx, 0, y, 0, H + 200, [[0, color], [1, '#020202']]);
    ctx.fillRect(-700, y, W + 1400, H + 300 - y);
    ctx.strokeStyle = lines;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -20; i <= 20; i++) {
      ctx.moveTo(W / 2 + i * 60, y);
      ctx.lineTo(W / 2 + i * 260, H + 250);
    }
    ctx.stroke();
    if (rug) {
      ctx.fillStyle = rug;
      ctx.beginPath();
      ctx.ellipse(W / 2, y + 90, 700, 70, 0, 0, NF.TAU);
      ctx.fill();
    }
  };

  // silhouette of city roofs & chimneys to be seen through windows
  SET.roofs = function (ctx, rect, o) {
    const { sky = 'overcast', color = '#111418', seed = 5, landmark = null, t = 0 } = o || {};
    const { x, y, w, h } = rect;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = NF.linear(ctx, 0, 0, 0, h, NF.fx.SKIES[sky] || NF.fx.SKIES.overcast);
    ctx.fillRect(0, 0, w, h);
    NF.fx.band(ctx, t, { y: h * 0.25, h: h * 0.5, color: '#9aa8b8', alpha: 0.12, speed: 4, scale: 1.4, x0: 0, x1: w });
    ctx.fillStyle = color;
    const R0 = NF.rng(seed);
    let xx = -20;
    while (xx < w + 20) {
      const bw = 50 + R0() * 90, bh = h * (0.18 + R0() * 0.25);
      ctx.fillRect(xx, h - bh, bw, bh);
      if (R0() < 0.6) P.poly(ctx, [xx, h - bh, xx + bw / 2, h - bh - 30, xx + bw, h - bh]);
      if (R0() < 0.5) ctx.fillRect(xx + bw * 0.6, h - bh - 50, 12, 50);
      xx += bw + 2;
    }
    if (landmark && P.landmark[landmark]) {
      ctx.save();
      ctx.translate(w * 0.65, h * 0.86);
      ctx.scale(h / 1500, h / 1500);
      ctx.fillStyle = NF.rgba(color, 0.9);
      P.landmark[landmark](ctx);
      ctx.restore();
    }
    ctx.restore();
  };

  // ------------------------------------------------------------------ landscapes
  // horizon ridge silhouette line (y function) and fill
  SET.ridge = function (ctx, o) {
    const { y = H * 0.6, amp = 40, freq = 0.004, seed = 1, color = '#0a0d12', x0 = -800, x1 = W + 800, jag = 0 } = o;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x0, H + 400);
    for (let x = x0; x <= x1; x += 16) {
      let yy = y - amp * (NF.fbm(x * freq, seed * 7.1, 4, seed) - 0.5) * 2;
      if (jag) yy -= jag * Math.pow(NF.fbm(x * freq * 3, seed * 3.3, 3, seed + 9), 3) * 160;
      ctx.lineTo(x, yy);
    }
    ctx.lineTo(x1, H + 400);
    ctx.closePath();
    ctx.fill();
  };
  // tree line: noise canopy edge with conifer spires (reads as a real forest silhouette)
  SET.treeline = function (ctx, o) {
    const { y = H * 0.62, x0 = -800, x1 = W + 800, seed = 2, h = 140, color = '#07090c', kind = 'mixed', density = 1 } = o;
    ctx.fillStyle = color;
    if (kind === 'palm') {
      const R0 = NF.rng(seed);
      ctx.fillRect(x0, y - h * 0.2, x1 - x0, h * 0.2 + 400);
      ctx.beginPath();
      ctx.moveTo(x0, y);
      for (let x = x0; x <= x1; x += 6) ctx.lineTo(x, y - h * 0.35 * (0.6 + 0.8 * NF.fbm(x * 0.012, seed, 4, seed)));
      ctx.lineTo(x1, y + 400);
      ctx.lineTo(x0, y + 400);
      ctx.fill();
      for (let x = x0; x < x1; x += (60 + R0() * 120) / density) {
        ctx.save();
        ctx.translate(x, y - h * 0.2);
        const sc = (h * (0.7 + R0() * 0.8)) / 500;
        ctx.scale(sc, sc);
        P.palm(ctx, 500, 0, Math.floor(R0() * 999));
        ctx.restore();
      }
      return;
    }
    const conifer = kind === 'pine' ? 1 : kind === 'mixed' ? 0.45 : 0.08;
    ctx.beginPath();
    ctx.moveTo(x0, y + 400);
    let lastSpire = -1e9;
    const R0 = NF.rng(seed);
    for (let x = x0; x <= x1; x += 3) {
      const base = h * (0.45 + 0.55 * NF.fbm(x * 0.006, seed * 1.7, 5, seed));
      const leafy = h * 0.12 * (NF.noise(x * 0.09, seed, seed + 3) - 0.5);
      let top = y - base - leafy;
      // conifer spires
      if (x - lastSpire > 26 / density && R0() < 0.09 * conifer * density) {
        lastSpire = x;
        const sh = h * (0.3 + R0() * 0.6);
        ctx.lineTo(x - 8, top);
        ctx.lineTo(x, top - sh);
        ctx.lineTo(x + 8, top);
        continue;
      }
      ctx.lineTo(x, top);
    }
    ctx.lineTo(x1, y + 400);
    ctx.closePath();
    ctx.fill();
  };

  // ragged grass edge along a ground line (foreground detail)
  SET.grassEdge = function (ctx, o) {
    const { y = H * 0.9, x0 = -800, x1 = W + 800, seed = 5, h = 40, color = '#030304', t = 0, wind = 1 } = o;
    ctx.fillStyle = color;
    ctx.fillRect(x0, y, x1 - x0, 600);
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    const R0 = NF.rng(seed);
    for (let x = x0; x < x1; x += 5) {
      const hh = h * (0.3 + R0() * 1.0);
      const sway = Math.sin(t * 1.3 + x * 0.02) * 4 * wind;
      ctx.lineWidth = 1.5 + R0() * 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y + 2);
      ctx.quadraticCurveTo(x + sway * 0.5, y - hh * 0.5, x + sway + (R0() - 0.5) * 10, y - hh);
      ctx.stroke();
    }
  };

  // ground plane with texture strokes
  SET.ground = function (ctx, o) {
    const { y = H * 0.7, top = '#0d0f12', bottom = '#030304', strokes = 'rgba(180,190,200,0.04)', seed = 3, kind = 'field' } = o;
    ctx.fillStyle = NF.linear(ctx, 0, y, 0, H + 300, [[0, top], [1, bottom]]);
    ctx.fillRect(-800, y, W + 1600, H + 400 - y);
    ctx.strokeStyle = strokes;
    ctx.lineWidth = 2;
    const R0 = NF.rng(seed);
    ctx.beginPath();
    for (let i = 0; i < 160; i++) {
      const yy = y + Math.pow(R0(), 1.6) * (H + 200 - y);
      const xx = -800 + R0() * (W + 1600);
      const len = 20 + (yy - y) * 0.4 * R0();
      if (kind === 'snow') {
        ctx.moveTo(xx, yy);
        ctx.quadraticCurveTo(xx + len / 2, yy - 4, xx + len, yy);
      } else {
        ctx.moveTo(xx, yy);
        ctx.lineTo(xx + len, yy + (R0() - 0.5) * 4);
      }
    }
    ctx.stroke();
  };

  // column of soldiers (generic silhouettes) marching along a line
  SET.troops = function (ctx, t, o) {
    const { x0 = -400, x1 = W + 400, y = H * 0.75, n = 14, s = 0.9, who = 'soldier_de', dir = 1, speed = 40, pose = 'march', body = '#050608', seed = 3, spacing = 110, rows = 1 } = o;
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < n; i++) {
        const span = x1 - x0;
        let x = x0 + ((i * spacing + t * speed * dir + r * 37 + span * 10) % span);
        NF.drawFigure(ctx, who, { x, y: y + r * 14, s: s * (1 - r * 0.05), face: dir, pose, t: t + i * 0.37 + r, seed: seed + i + r * 11, body, tiny: s < 0.6 });
      }
    }
  };
})();
