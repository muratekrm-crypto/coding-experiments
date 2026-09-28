/* Noir Film engine — atmosphere and effects. All effects are pure functions of time. */
(function () {
  'use strict';
  const NF = window.NF;
  const W = NF.W, H = NF.H;
  const fx = (NF.fx = {});
  const PADX = 700, PADY = 420;

  // ---------------- skies ----------------
  const SKIES = {
    night: [[0, '#020306'], [0.45, '#070b12'], [0.8, '#0e1520'], [1, '#172230']],
    moon: [[0, '#03050a'], [0.4, '#0a1220'], [0.78, '#16233a'], [1, '#26354c']],
    dawn: [[0, '#07060b'], [0.35, '#1c1119'], [0.62, '#4a1c18'], [0.82, '#9a3a1c'], [0.93, '#d9772e'], [1, '#f0b05a']],
    dusk: [[0, '#05070c'], [0.4, '#141a28'], [0.7, '#3a2a36'], [0.88, '#8a4a30'], [1, '#c98840']],
    overcast: [[0, '#0d1116'], [0.5, '#232a33'], [0.85, '#39424c'], [1, '#4a525a']],
    storm: [[0, '#040507'], [0.5, '#10151b'], [0.85, '#1f262e'], [1, '#2b333b']],
    fire: [[0, '#030203'], [0.45, '#140806'], [0.75, '#3e1208'], [0.9, '#8a2a0c'], [1, '#d0581a']],
    desert: [[0, '#1c1a1c'], [0.4, '#4b4038'], [0.75, '#9a7a52'], [1, '#d4b07a']],
    day: [[0, '#1d2a38'], [0.5, '#3d5163'], [0.85, '#6d7f8a'], [1, '#8e9aa0']],
    snow: [[0, '#1a1f26'], [0.5, '#434b55'], [0.85, '#737b83'], [1, '#949aa0']],
    blood: [[0, '#040102'], [0.5, '#1a0406'], [0.85, '#4a0c0c'], [1, '#7a1a12']],
    interior: [[0, '#06070a'], [1, '#0d0f14']],
    tropic: [[0, '#06101a'], [0.45, '#123042'], [0.8, '#3c6068'], [1, '#b08a5a']],
  };
  fx.SKIES = SKIES;
  fx.sky = function (ctx, preset, y0 = -PADY, y1 = H + 60) {
    const stops = SKIES[preset] || SKIES.night;
    ctx.fillStyle = NF.linear(ctx, 0, y0, 0, y1, stops);
    ctx.fillRect(-PADX, -PADY, W + PADX * 2, H + PADY * 2);
  };

  fx.stars = function (ctx, t, { count = 180, y1 = H * 0.6, seed = 3, alpha = 0.8 } = {}) {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const x = NF.hash(i * 3 + seed) * (W + 600) - 300;
      const y = Math.pow(NF.hash(i * 7 + seed), 1.6) * y1 - 100;
      const tw = 0.55 + 0.45 * Math.sin(t * (1 + NF.hash(i) * 3) + i);
      const r = NF.hash(i * 11 + seed) < 0.06 ? 1.8 : 1;
      ctx.fillStyle = `rgba(210,220,235,${alpha * tw * (0.3 + 0.7 * NF.hash(i * 5))})`;
      ctx.fillRect(x, y, r, r);
    }
    ctx.restore();
  };

  fx.moon = function (ctx, x, y, r, { color = '#dfe4ea', halo = 0.5, phase = 0 } = {}) {
    NF.glow(ctx, x, y, r * 9, '#6f8fb8', 0.35 * halo);
    NF.glow(ctx, x, y, r * 3.2, '#c8d6ea', 0.5 * halo);
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, NF.TAU);
    ctx.fill();
    // subtle maria
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#6a7686';
    for (let i = 0; i < 6; i++) {
      const a = NF.hash(i + 40) * NF.TAU, d = NF.hash(i + 50) * r * 0.55;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.15 + NF.hash(i + 60) * 0.2), 0, NF.TAU);
      ctx.fill();
    }
    if (phase) {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(5,8,14,0.95)';
      ctx.beginPath();
      ctx.arc(x + r * phase, y - r * 0.1, r * 1.02, 0, NF.TAU);
      ctx.fill();
    }
    ctx.restore();
  };

  // horizontal band of drifting cloud/fog texture
  fx.band = function (ctx, t, o) {
    const { y = H * 0.3, h = 260, color = '#8aa0b8', alpha = 0.25, speed = 8, scale = 3.2, tex = 'cloud', seed = 0, blend = 'source-over', stretch = 2.6, x0 = -PADX, x1 = W + PADX } = o;
    const img = NF.tinted(tex, color);
    const tw = img.width * scale * stretch, th = h;
    const off = (((t * speed + seed * 997) % tw) + tw) % tw;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.globalCompositeOperation = blend;
    // vertical soft mask via gradient clip: draw in 2 passes with fading alpha rows
    for (let x = x0 - off; x < x1; x += tw) {
      ctx.drawImage(img, x, y - th / 2, tw, th);
    }
    ctx.restore();
  };

  // soft volumetric fog layer: several bands with vertical falloff
  fx.fog = function (ctx, t, { y = H * 0.75, h = 300, color = '#6d7f94', alpha = 0.35, speed = 6, seed = 1, layers = 3 } = {}) {
    for (let i = 0; i < layers; i++) {
      fx.band(ctx, t, {
        y: y + (i - (layers - 1) / 2) * h * 0.28,
        h: h * (0.7 + 0.25 * i),
        color,
        alpha: (alpha * (1 - i * 0.18)) / Math.sqrt(layers),
        speed: speed * (0.6 + i * 0.35) * (i % 2 ? -1 : 1),
        scale: 2.2 + i * 0.9,
        seed: seed + i * 13,
        tex: 'fog',
      });
    }
    // underlying haze gradient
    ctx.save();
    ctx.fillStyle = NF.linear(ctx, 0, y - h / 2, 0, y + h / 2, [
      [0, NF.rgba(color, 0)],
      [0.5, NF.rgba(color, alpha * 0.35)],
      [1, NF.rgba(color, 0)],
    ]);
    ctx.fillRect(-PADX, y - h / 2, W + PADX * 2, h);
    ctx.restore();
  };

  // light shaft (god ray) from a source towards a direction
  fx.shaft = function (ctx, t, { x, y, angle = Math.PI / 2, len = 900, w0 = 60, w1 = 420, color = '#c8d8f0', alpha = 0.18, flick = 0, seed = 0, motes = 0 } = {}) {
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const nx = -sa, ny = ca;
    const ex = x + ca * len, ey = y + sa * len;
    let a = alpha;
    if (flick) a *= 1 - flick + flick * NF.flicker(t, seed, 5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(x, y, ex, ey);
    g.addColorStop(0, NF.rgba(color, a));
    g.addColorStop(0.55, NF.rgba(color, a * 0.45));
    g.addColorStop(1, NF.rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + (nx * w0) / 2, y + (ny * w0) / 2);
    ctx.lineTo(ex + (nx * w1) / 2, ey + (ny * w1) / 2);
    ctx.lineTo(ex - (nx * w1) / 2, ey - (ny * w1) / 2);
    ctx.lineTo(x - (nx * w0) / 2, y - (ny * w0) / 2);
    ctx.closePath();
    ctx.fill();
    // inner brighter core
    const g2 = ctx.createLinearGradient(x, y, ex, ey);
    g2.addColorStop(0, NF.rgba(color, a * 0.8));
    g2.addColorStop(0.4, NF.rgba(color, a * 0.15));
    g2.addColorStop(1, NF.rgba(color, 0));
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.moveTo(x + (nx * w0) / 4, y + (ny * w0) / 4);
    ctx.lineTo(ex + (nx * w1) / 5, ey + (ny * w1) / 5);
    ctx.lineTo(ex - (nx * w1) / 5, ey - (ny * w1) / 5);
    ctx.lineTo(x - (nx * w0) / 4, y - (ny * w0) / 4);
    ctx.closePath();
    ctx.fill();
    // dust motes floating in the beam
    for (let i = 0; i < motes; i++) {
      const u = NF.hash(i * 13 + seed);
      const v = NF.hash(i * 29 + seed) - 0.5;
      const drift = (t * (0.012 + 0.02 * NF.hash(i * 3))) % 1;
      const uu = (u + drift) % 1;
      const wv = NF.lerp(w0, w1, uu) * v * 0.9 + Math.sin(t * 0.7 + i) * 6;
      const px = x + ca * len * uu + nx * wv, py = y + sa * len * uu + ny * wv;
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
      ctx.fillStyle = NF.rgba(color, a * 3.2 * tw * (1 - uu));
      const r = 0.8 + NF.hash(i * 7) * 1.8;
      ctx.fillRect(px, py, r, r);
    }
    ctx.restore();
  };

  // rain streaks; depth 0..1 scales size/brightness
  fx.rain = function (ctx, t, { count = 380, angle = 0.18, speed = 1500, len = 48, color = '#9fb3c8', alpha = 0.35, seed = 7, depth = 1, x0 = -200, x1 = W + 200, y0 = -100, y1 = H + 100 } = {}) {
    ctx.save();
    ctx.strokeStyle = NF.rgba(color, alpha);
    ctx.lineWidth = 1.1 * (0.5 + depth);
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    const spanY = y1 - y0 + len, spanX = x1 - x0;
    const dx = Math.sin(angle), dy = Math.cos(angle);
    for (let i = 0; i < count; i++) {
      const sp = speed * (0.75 + 0.5 * NF.hash(i + seed * 31)) * (0.5 + depth * 0.7);
      const yy = (NF.hash(i * 3 + seed) * spanY + t * sp) % spanY;
      const xx = ((NF.hash(i * 5 + seed) * spanX + yy * dx) % spanX + spanX) % spanX;
      const x = x0 + xx, y = y0 + yy;
      const l = len * (0.6 + 0.8 * NF.hash(i * 9)) * (0.5 + depth * 0.7);
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx * l, y + dy * l);
    }
    ctx.stroke();
    ctx.restore();
  };

  fx.snow = function (ctx, t, { count = 260, speed = 60, color = '#e6ecf2', alpha = 0.8, seed = 5, size = 2.4, wind = 30, x0 = -200, x1 = W + 200, y0 = -60, y1 = H + 60 } = {}) {
    ctx.save();
    ctx.fillStyle = NF.rgba(color, alpha);
    const spanY = y1 - y0, spanX = x1 - x0;
    for (let i = 0; i < count; i++) {
      const dep = NF.hash(i * 17 + seed);
      const sp = speed * (0.4 + dep);
      const yy = (NF.hash(i * 3 + seed) * spanY + t * sp) % spanY;
      const sway = Math.sin(t * (0.6 + dep) + i) * 14 * dep;
      const xx = ((NF.hash(i * 5 + seed) * spanX + t * wind * dep + sway) % spanX + spanX) % spanX;
      const r = size * (0.35 + dep * 1.1);
      ctx.globalAlpha = alpha * (0.35 + 0.65 * dep);
      ctx.beginPath();
      ctx.arc(x0 + xx, y0 + yy, r, 0, NF.TAU);
      ctx.fill();
    }
    ctx.restore();
  };

  fx.embers = function (ctx, t, { x = W / 2, y = H, w = 600, h = 500, count = 70, color = '#ff9a3a', seed = 9, size = 2.2, speed = 80 } = {}) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const life = 2.5 + NF.hash(i * 5 + seed) * 3;
      const ph = ((t + NF.hash(i * 7 + seed) * life) % life) / life;
      const px = x + (NF.hash(i * 3 + seed) - 0.5) * w + Math.sin(t * 1.3 + i) * 20 * ph + ph * 60 * (NF.hash(i) - 0.3);
      const py = y - ph * h * (0.6 + 0.6 * NF.hash(i * 11 + seed)) - (speed * 0.0);
      const a = (1 - ph) * (0.5 + 0.5 * Math.sin(t * 12 + i * 3));
      const r = size * (0.5 + NF.hash(i * 13));
      ctx.fillStyle = NF.rgba(color, NF.clamp(a));
      ctx.fillRect(px, py, r, r);
      if (r > 2) NF.glow(ctx, px, py, r * 5, color, a * 0.25);
    }
    ctx.restore();
  };

  /* smoke column: puffs rising from (x,y). lit = underside tint from fire */
  fx.smoke = function (ctx, t, { x = W / 2, y = H * 0.7, rise = 520, spread = 200, count = 16, size = 120, color = '#0c0d10', alpha = 0.75, seed = 1, speed = 0.08, lit = null, wind = 60, tex = 'puff' } = {}) {
    const img = NF.tinted(tex, color);
    const litImg = lit ? NF.tinted(tex, lit.color) : null;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const ph = (t * speed * (0.8 + NF.hash(i + seed) * 0.4) + i / count) % 1;
      const s = size * (0.45 + ph * 1.6) * (0.8 + 0.4 * NF.hash(i * 3 + seed));
      const px = x + (NF.hash(i * 7 + seed) - 0.5) * spread * 0.3 + ph * wind + Math.sin(ph * 5 + i) * spread * 0.18 * ph;
      const py = y - ph * rise;
      const a = alpha * Math.sin(Math.PI * Math.min(1, ph * 1.15)) * (0.7 + 0.3 * NF.hash(i * 5));
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(NF.hash(i * 9 + seed) * NF.TAU + ph * 0.8);
      ctx.globalAlpha = NF.clamp(a);
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
      if (litImg && ph < 0.55) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = NF.clamp(a * lit.alpha * (1 - ph / 0.55));
        ctx.drawImage(litImg, -s / 2, -s / 2 + s * 0.1, s, s);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    }
    ctx.restore();
  };

  // flickering fire (tongues + glow). intensity 0..1
  fx.fire = function (ctx, t, { x = W / 2, y = H * 0.8, w = 160, h = 180, seed = 1, intensity = 1, glow = true } = {}) {
    ctx.save();
    if (glow) {
      NF.glow(ctx, x, y - h * 0.3, Math.max(w, h) * 2.4, '#ff6a1e', 0.35 * intensity * (0.8 + 0.2 * NF.flicker(t, seed)));
      NF.glow(ctx, x, y - h * 0.2, Math.max(w, h) * 1.1, '#ffb050', 0.4 * intensity);
    }
    ctx.globalCompositeOperation = 'lighter';
    const n = Math.max(5, Math.round(w / 18));
    for (let i = 0; i < n; i++) {
      const fx0 = x + (i / (n - 1) - 0.5) * w * 0.9;
      const hh = h * (0.45 + 0.55 * NF.flicker(t * 1.4, seed + i * 7, 7)) * (1 - Math.abs(i / (n - 1) - 0.5) * 0.9) * intensity;
      const ww = (w / n) * 1.9;
      const sway = (NF.n1(t * 3 + i, seed + i) - 0.5) * ww * 0.9;
      const g = ctx.createLinearGradient(fx0, y, fx0, y - hh);
      g.addColorStop(0, 'rgba(255,240,200,0.85)');
      g.addColorStop(0.25, 'rgba(255,180,70,0.7)');
      g.addColorStop(0.6, 'rgba(230,80,20,0.45)');
      g.addColorStop(1, 'rgba(120,20,5,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(fx0 - ww / 2, y);
      ctx.bezierCurveTo(fx0 - ww * 0.55, y - hh * 0.45, fx0 + sway - ww * 0.15, y - hh * 0.7, fx0 + sway, y - hh);
      ctx.bezierCurveTo(fx0 + sway + ww * 0.12, y - hh * 0.65, fx0 + ww * 0.6, y - hh * 0.4, fx0 + ww / 2, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  /* explosion that starts at t0 (seconds, shot time). */
  fx.explosion = function (ctx, t, t0, { x = W / 2, y = H * 0.7, size = 160, seed = 1, smoke = true, color = '#ffb35a' } = {}) {
    const e = t - t0;
    if (e < 0) return 0;
    let flash = 0;
    ctx.save();
    if (e < 0.9) {
      const k = e / 0.9;
      const r = size * (0.3 + 1.4 * NF.ease.out(k));
      const a = 1 - k;
      NF.glow(ctx, x, y, r * 2.8, '#ff7a28', a * 0.9);
      NF.glow(ctx, x, y, r * 1.2, '#fff0c0', a);
      flash = a;
      // debris streaks
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = NF.rgba(color, a);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const ang = -Math.PI * (0.1 + 0.8 * NF.hash(i + seed * 13));
        const d0 = size * 0.3 * k * 3, d1 = d0 + size * 0.5 * (1 - k);
        ctx.moveTo(x + Math.cos(ang) * d0, y + Math.sin(ang) * d0 + e * e * 200);
        ctx.lineTo(x + Math.cos(ang) * d1, y + Math.sin(ang) * d1 + e * e * 200);
      }
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (smoke && e > 0.1) {
      const img = NF.tinted('puff2', '#0b0b0d');
      const k = NF.clamp((e - 0.1) / 6);
      for (let i = 0; i < 7; i++) {
        const s = size * (0.9 + 2.6 * NF.ease.out(k)) * (0.6 + 0.5 * NF.hash(i + seed));
        const px = x + (NF.hash(i * 3 + seed) - 0.5) * size * 1.4 * (0.5 + k);
        const py = y - size * 0.4 - k * size * 3 * (0.5 + NF.hash(i * 5 + seed));
        ctx.globalAlpha = 0.8 * (1 - k) * NF.smooth(0.1, 0.5, e);
        ctx.drawImage(img, px - s / 2, py - s / 2, s, s);
      }
    }
    ctx.restore();
    return flash;
  };

  // artillery flashes flickering behind a horizon line
  fx.horizonFlashes = function (ctx, t, { y = H * 0.62, x0 = -200, x1 = W + 200, rate = 2.2, color = '#ffb070', seed = 4, size = 320 } = {}) {
    ctx.save();
    const slots = 10;
    for (let i = 0; i < slots; i++) {
      const period = 1 / rate * slots;
      const ph = ((t + NF.hash(i * 3 + seed) * period) % period) / period;
      if (ph < 0.06) {
        const k = ph / 0.06;
        const cyc = Math.floor((t + NF.hash(i * 3 + seed) * period) / period);
        const x = NF.lerp(x0, x1, NF.hash(i * 7 + cyc * 13 + seed));
        const a = (1 - k) * (0.5 + 0.5 * NF.hash(cyc + i));
        NF.glow(ctx, x, y, size * (0.8 + NF.hash(cyc * 3 + i)), color, a * 0.8);
        NF.glow(ctx, x, y, size * 0.25, '#fff2d8', a * 0.9);
      }
    }
    ctx.restore();
  };

  fx.searchlights = function (ctx, t, { base = H + 40, xs = [300, 900, 1500], color = '#cfe0ff', alpha = 0.16, len = 1400, width = 70, sway = 0.35, seed = 2 } = {}) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    xs.forEach((x, i) => {
      const a0 = -Math.PI / 2 + (NF.n1(t * 0.12 + i * 10, seed + i) - 0.5) * sway * 2 + (i - (xs.length - 1) / 2) * 0.12;
      fx.shaft(ctx, t, { x, y: base, angle: a0, len, w0: 18, w1: width * 2.2, color, alpha });
      NF.glow(ctx, x, base, 60, color, 0.6);
    });
    ctx.restore();
  };

  fx.flak = function (ctx, t, { x0 = 0, x1 = W, y0 = 60, y1 = H * 0.5, rate = 3, seed = 6 } = {}) {
    const slots = 14;
    const img = NF.tinted('puff', '#07080a');
    ctx.save();
    for (let i = 0; i < slots; i++) {
      const life = 3.2;
      const off = NF.hash(i * 7 + seed) * life;
      const cyc = Math.floor((t + off) / life);
      const e = (t + off) % life;
      const x = NF.lerp(x0, x1, NF.hash(i * 11 + cyc * 17 + seed));
      const y = NF.lerp(y0, y1, NF.hash(i * 13 + cyc * 19 + seed));
      if (e < 0.12) NF.glow(ctx, x, y, 60, '#ffd08a', (1 - e / 0.12) * 0.9);
      const s = 26 + e * 22;
      ctx.globalAlpha = 0.85 * (1 - e / life);
      ctx.drawImage(img, x - s / 2, y - s / 2, s, s);
    }
    ctx.restore();
  };

  fx.tracers = function (ctx, t, { x = W / 2, y = H, angle = -1.2, spread = 0.3, count = 6, len = 900, color = '#ffcf7a', seed = 3, speed = 1.6 } = {}) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = NF.rgba(color, 0.9);
    ctx.lineWidth = 2;
    for (let i = 0; i < count; i++) {
      const ph = (t * speed + NF.hash(i + seed)) % 1;
      const a = angle + (NF.hash(i * 3 + seed) - 0.5) * spread;
      const d = ph * len;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - Math.cos(a) * 40, py - Math.sin(a) * 40);
      ctx.stroke();
      NF.glow(ctx, px, py, 10, color, 0.7);
    }
    ctx.restore();
  };

  // sea surface from horizon to bottom
  fx.sea = function (ctx, t, { horizon = H * 0.62, top = '#0b121b', bottom = '#020406', glint = '#8ea6c0', glintAlpha = 0.25, reflect = [], seed = 1, swell = 1, x0 = -PADX, x1 = W + PADX } = {}) {
    ctx.save();
    ctx.fillStyle = NF.linear(ctx, 0, horizon, 0, H + PADY, [[0, top], [1, bottom]]);
    ctx.fillRect(x0, horizon, x1 - x0, H + PADY - horizon);
    // wave lines
    const rows = 26;
    for (let r = 0; r < rows; r++) {
      const k = r / rows;
      const yy = horizon + Math.pow(k, 1.8) * (H + 100 - horizon);
      const amp = (1.5 + k * 9) * swell;
      const len = 30 + k * 160;
      ctx.strokeStyle = NF.rgba(glint, glintAlpha * (0.25 + 0.75 * k) * (0.6 + 0.4 * Math.sin(t * 0.8 + r)));
      ctx.lineWidth = 0.8 + k * 1.6;
      ctx.beginPath();
      for (let x = x0; x < x1; x += len) {
        const o = NF.hash(r * 131 + Math.floor((x - x0) / len) + seed);
        if (o < 0.45) continue;
        const xx = x + ((t * (6 + 20 * k) + o * len) % len);
        const yyy = yy + Math.sin(xx * 0.01 + t * 1.2 + r) * amp;
        ctx.moveTo(xx, yyy);
        ctx.quadraticCurveTo(xx + len * 0.25, yyy - amp * 0.6, xx + len * 0.5, yyy);
      }
      ctx.stroke();
    }
    // reflections (vertical broken streaks under lights)
    ctx.globalCompositeOperation = 'lighter';
    for (const rf of reflect) {
      for (let r = 0; r < 40; r++) {
        const k = r / 40;
        const yy = horizon + 4 + Math.pow(k, 1.4) * (H - horizon);
        const w = rf.w * (0.3 + k * 1.2) * (0.5 + NF.n1(t * 2 + r, r));
        const jitter = Math.sin(t * 2 + r * 1.7) * (4 + k * 18);
        ctx.fillStyle = NF.rgba(rf.color, (rf.alpha || 0.5) * (1 - k * 0.7) * NF.hash(r * 7 + Math.floor(t * 6)));
        ctx.fillRect(rf.x - w / 2 + jitter, yy, w, 2 + k * 4);
      }
    }
    ctx.restore();
  };

  // raindrops sliding on a window pane (in rect)
  fx.windowRain = function (ctx, t, { x, y, w, h, seed = 3, count = 50, color = '#9fb6cf' } = {}) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    for (let i = 0; i < count; i++) {
      const px = x + NF.hash(i * 3 + seed) * w;
      const sp = 20 + NF.hash(i * 5 + seed) * 90;
      const life = h / sp + 1;
      const ph = ((t + NF.hash(i * 7 + seed) * life) % life) / life;
      const py = y + ph * (h + 40) - 20;
      const r = 1.5 + NF.hash(i * 11 + seed) * 3;
      // trail
      ctx.strokeStyle = NF.rgba(color, 0.18);
      ctx.lineWidth = r * 0.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.sin(i) * 3, py - 40 - r * 10);
      ctx.stroke();
      ctx.fillStyle = NF.rgba(color, 0.5);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, NF.TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(px - r * 0.4, py - r * 0.5, r * 0.5, r * 0.5);
    }
    // static beads
    for (let i = 0; i < count * 2; i++) {
      const px = x + NF.hash(i * 17 + seed) * w, py = y + NF.hash(i * 19 + seed) * h;
      const r = 0.8 + NF.hash(i * 23) * 2;
      ctx.fillStyle = NF.rgba(color, 0.28);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, NF.TAU);
      ctx.fill();
    }
    ctx.restore();
  };

  // hanging lamp: returns nothing; draws cone + glow
  fx.lamp = function (ctx, t, { x, y, color = '#ffc070', r = 40, cone = 600, spread = 520, alpha = 0.22, seed = 1, flick = 0.05, shade = true } = {}) {
    const f = 1 - flick + flick * NF.flicker(t, seed, 6);
    fx.shaft(ctx, t, { x, y: y + 10, angle: Math.PI / 2, len: cone, w0: r * 2.2, w1: spread, color, alpha: alpha * f, motes: 40, seed });
    NF.glow(ctx, x, y + 6, r * 3.2, color, 0.8 * f);
    NF.glow(ctx, x, y + 6, r * 0.9, '#fff5de', 0.9 * f);
    if (shade) {
      ctx.save();
      ctx.fillStyle = '#050505';
      ctx.beginPath();
      ctx.moveTo(x - r * 1.3, y + 8);
      ctx.quadraticCurveTo(x - r * 1.1, y - r * 0.7, x - r * 0.25, y - r * 0.8);
      ctx.lineTo(x + r * 0.25, y - r * 0.8);
      ctx.quadraticCurveTo(x + r * 1.1, y - r * 0.7, x + r * 1.3, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(x - 1.5, y - r * 0.8 - 900, 3, 900);
      ctx.restore();
    }
  };

  // lightning / distant flash (returns flash intensity to feed post)
  fx.lightningFlash = function (t, seed = 1, rate = 0.12) {
    const cyc = Math.floor(t * 4);
    if (NF.hash(cyc * 7 + seed) > 1 - rate) {
      const ph = (t * 4) % 1;
      return (1 - ph) * 0.35;
    }
    return 0;
  };

  // ground-level dust/haze stripe
  fx.groundHaze = function (ctx, y, color, alpha, h = 180) {
    ctx.save();
    ctx.fillStyle = NF.linear(ctx, 0, y - h, 0, y + h * 0.3, [[0, NF.rgba(color, 0)], [0.7, NF.rgba(color, alpha)], [1, NF.rgba(color, alpha * 0.6)]]);
    ctx.fillRect(-PADX, y - h, W + PADX * 2, h * 1.3);
    ctx.restore();
  };
})();
