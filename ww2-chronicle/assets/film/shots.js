/* Noir Film engine — coverage planning (wide / close / insert cuts) and reusable close-up and
   insert compositions. */
(function () {
  'use strict';
  const NF = window.NF;
  const W = NF.W, H = NF.H;
  const FX = NF.fx;
  const SH = (NF.shots = {});

  /* Build a cut list from the subtitle schedule.
     opts: { closeIds: [ids that get close-ups], inserts: [insert names], establish: seconds } */
  SH.plan = function (lines, dur, opts) {
    opts = opts || {};
    const close = new Set(opts.closeIds || []);
    const inserts = opts.inserts || [];
    const segs = [];
    const est = opts.establish || 2.6;
    const push = (seg) => {
      const last = segs[segs.length - 1];
      if (last && last.type === seg.type && last.who === seg.who && last.ins === seg.ins) last.b = seg.b;
      else segs.push(seg);
    };
    let firstStart = lines.length ? lines[0].start : dur;
    push({ type: 'wide', a: 0, b: Math.min(dur, Math.max(est, firstStart - 0.15)) });
    let insIdx = 0, narrCount = 0;
    lines.forEach((L, i) => {
      const next = lines[i + 1];
      const a = Math.max(segs[segs.length - 1].b, L.start - 0.15);
      const b = next ? next.start - 0.15 : dur;
      if (b <= a + 0.05) return;
      if (close.has(L.speaker)) push({ type: 'close', who: L.speaker, a, b });
      else {
        narrCount++;
        if (inserts.length && narrCount % 2 === 1) push({ type: 'insert', ins: inserts[insIdx++ % inserts.length], a, b });
        else push({ type: 'wide', a, b });
      }
    });
    const last = segs[segs.length - 1];
    if (last.b < dur) {
      if (last.type === 'wide') last.b = dur;
      else segs.push({ type: 'wide', a: last.b, b: dur });
    }
    return segs;
  };
  SH.at = function (segs, t) {
    for (const s of segs) if (t < s.b) return s;
    return segs[segs.length - 1];
  };

  // ------------------------------------------------------------------ close-up background (bokeh room)
  SH.closeBg = function (S, t, o) {
    const { wall = ['#15120f', '#050505'], lights = [], shaft = null, seed = 1, smoke = true, windowGlow = null } = o || {};
    S.world(0.2, (g) => {
      g.fillStyle = NF.linear(g, 0, -200, 0, H + 200, [[0, wall[0]], [1, wall[1]]]);
      g.fillRect(-800, -400, W + 1600, H + 800);
      if (windowGlow) {
        g.fillStyle = NF.linear(g, windowGlow.x, 0, windowGlow.x + windowGlow.w, 0, [[0, NF.rgba(windowGlow.color, 0)], [0.5, NF.rgba(windowGlow.color, windowGlow.alpha || 0.12)], [1, NF.rgba(windowGlow.color, 0)]]);
        g.fillRect(windowGlow.x, -100, windowGlow.w, H + 200);
      }
      // out-of-focus practical lights (bokeh)
      for (const L of lights) {
        const f = 0.85 + 0.15 * NF.flicker(t, L.x | 0, 3);
        NF.glow(g, L.x, L.y, L.r * 3.2, L.color, 0.25 * f);
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = NF.radial(g, L.x, L.y, L.r, [[0, NF.rgba(L.color, 0.07 * f)], [0.85, NF.rgba(L.color, 0.09 * f)], [1, NF.rgba(L.color, 0)]]);
        g.beginPath();
        g.arc(L.x, L.y, L.r, 0, NF.TAU);
        g.fill();
        g.restore();
      }
    });
    if (shaft) S.world(0.4, (g) => FX.shaft(g, t, Object.assign({ motes: 50, seed }, shaft)));
    if (smoke) S.world(0.6, (g) => FX.smoke(g, t, { x: W * 0.55, y: H * 0.9, rise: 700, spread: 900, count: 9, size: 420, color: '#a0978a', alpha: 0.05, seed, speed: 0.02, tex: 'puff2', wind: 60 }));
  };

  // close-up bust: cel-lit silhouette (mid band + thin rim + cold back rim) then carved details.
  // o: {who, face, key:{color}, u, x, y, speaking, backColor, seed}
  // syllable-like mouth motion while a line is spoken
  function mouthAt(t, seed, speaking) {
    if (!speaking) return 0;
    const syl = NF.n1(t * 7.8, seed) * 0.7 + NF.n1(t * 13.3, seed + 4) * 0.3;
    return NF.clamp((syl - 0.28) * 1.8) * (0.55 + 0.45 * NF.n1(t * 1.3, seed + 8));
  }
  function blinkAt(t, seed) {
    const period = 3.2 + NF.hash(seed) * 2.4;
    const ph = (t + NF.hash(seed + 3) * period) % period;
    return ph < 0.16 ? Math.sin((ph / 0.16) * Math.PI) : 0;
  }
  SH.mouthAt = mouthAt;
  SH.blinkAt = blinkAt;
  // 3D close-up (three.js bust) composited as a stage layer
  function bust3d(S, t, o) {
    const face = o.face || 1;
    const u = o.u || 290;
    const x = o.x != null ? o.x : face > 0 ? W * 0.34 : W * 0.66;
    const y = o.y != null ? o.y : 400;
    const seed = o.seed || 1;
    const keyC = (o.key && o.key.color) || '#e8c89a';
    const amt = (o.key && o.key.amt) || 1;
    const back = o.backColor || '#7f97b8';
    const sizeD = 2.08 * u; // design px of the square render
    const px = Math.max(256, Math.min(1100, Math.round(sizeD * S.k * 1.15)));
    const spk = !!o.speaking;
    const L = o.light || {};
    const aspect = 1.5;
    const cv = NF.B3.render({
      who: o.who,
      face,
      t,
      size: px,
      aspect,
      yaw: 0.5 + 0.035 * Math.sin(t * 0.45 + seed) + (L.yaw || 0),
      pitch: 0,
      mouth: mouthAt(t, seed, spk),
      blink: blinkAt(t, seed),
      brow: spk ? 0.25 * NF.clamp(NF.n1(t * 0.9, seed + 2) * 2 - 1, -1, 1) : 0,
      gazeX: (L.gaze != null ? L.gaze : -0.18) * face,
      gazeY: -0.03,
      camY: 0.25 + 0.04 * Math.sin(t * 0.3 + seed),
      key: { dir: L.keyDir ? [L.keyDir[0] * face, L.keyDir[1], L.keyDir[2]] : [0.72 * face, 0.62, 0.42], color: keyC, amt: 1.55 * amt * (L.keyAmt || 1) },
      fill: { dir: [-0.6 * face, -0.2, 0.7], color: L.fill || '#34445a', amt: L.fillAmt != null ? L.fillAmt : 0.1 },
      rim1: { dir: [-0.95 * face, 0.35, -0.45], color: back, amt: L.rimAmt != null ? L.rimAmt : 0.85 },
      rim2: { dir: [0.9 * face, 0.15, -0.5], color: keyC, amt: 0.3 * amt },
      amb: L.amb || '#07080b',
      crisp: 0.06,
    });
    if (!cv) return false;
    // align: the render is centred on the head; ear canal sits ~0.47 of the height
    const x0 = x + face * 0.22 * u - sizeD / 2;
    const y0 = y - sizeD * 0.47;
    S.layer({ d: 1 }, (g) => g.drawImage(cv, 0, 0, cv.width, cv.height, x0, y0, sizeD, sizeD * aspect));
    return true;
  }
  // hats by setting: 'all' outdoors, 'military' (caps and helmets only) for indoor portraits,
  // 'none' at conferences, in parliaments and studios
  const MIL_HATS = /^(peaked|peaked_us|peaked_jp|naval|kepi|beret|ushanka|kalpak|pith|slouch|campaign|flying|sailor|garrison|fez_fascist|helmet_.*)$/;
  function hatPolicy(o) {
    const pol = o.hats || 'all';
    if (pol === 'all' || typeof o.who !== 'string') return o;
    const look = NF.B3 && NF.B3.lookFor ? NF.B3.lookFor(o.who) : null;
    const hat = look && look.hat;
    if (!hat || hat === 'none') return o;
    if (pol === 'military' && MIL_HATS.test(hat)) return o;
    return Object.assign({}, o, { who: { id: o.who, hat: 'none' } });
  }
  SH.bust = function (S, t, o) {
    o = hatPolicy(o);
    if (NF.B3 && NF.B3.ready && !o.flat2d && bust3d(S, t, o)) return;
    const face = o.face || 1;
    const u = o.u || 290;
    const x = o.x != null ? o.x : face > 0 ? W * 0.34 : W * 0.66;
    const y = o.y != null ? o.y : 400;
    const keyC = (o.key && o.key.color) || '#e8c89a';
    const amt = (o.key && o.key.amt) || 1;
    const mid = NF.rgba(NF.scalec(keyC, 0.42 * amt), 1);
    const back = o.backColor || '#7f97b8';
    const common = { x, y, u, face, t, speaking: o.speaking, seed: o.seed || 1 };
    S.layer({ d: 1, rim: [
      { mode: 'wrap', dir: [face, -0.5], color: keyC, w: u * 0.1, alpha: 0.28 * amt, blur: 0.9 },
      { dir: [face, -0.6], color: keyC, w: u * 0.008, alpha: 0.6, soft: false },
      { mode: 'wrap', dir: [-face, -0.8], color: back, w: u * 0.03, alpha: 0.4, blur: 0.3 },
    ] }, (g) => NF.bustSilhouette(g, o.who, Object.assign({ part: 'torso' }, common)));
    S.layer({ d: 1, rim: [
      { mode: 'wrap', dir: [face, -0.35], color: keyC, w: u * 0.16, alpha: 0.55 * amt, blur: 0.9 },
      { mode: 'wrap', dir: [face, -0.5], color: keyC, w: u * 0.05, alpha: 0.6 * amt, blur: 0.3 },
      { dir: [face, -0.55], color: keyC, w: u * 0.01, alpha: 0.95, soft: false },
      { mode: 'wrap', dir: [-face, -0.8], color: back, w: u * 0.03, alpha: 0.55, blur: 0.3 },
      { mode: 'wrap', dir: [-face, 0.1], color: '#6a7c96', w: u * 0.2, alpha: 0.12, blur: 0.9 },
    ] }, (g) => NF.bustSilhouette(g, o.who, Object.assign({ part: 'head' }, common)));
    S.layer({ d: 1, blur: 0.25 }, (g) => NF.bustDetails(g, o.who, Object.assign({ key: keyC, carveOnly: true }, common)));
    S.layer({ d: 1 }, (g) => NF.bustDetails(g, o.who, Object.assign({ key: keyC, glintsOnly: true }, common)));
    void mid;
  };

  // foreground bokeh / smoke wipe for depth
  SH.foreground = function (S, t, o) {
    S.layer({ d: 1.4, blur: 0.9, alpha: 0.9 }, (g) => {
      g.fillStyle = '#010101';
      const side = o && o.side === 'left' ? -1 : 1;
      g.beginPath();
      g.ellipse(W / 2 + side * 1040, H * 0.75, 260, 560, 0.12 * side, 0, NF.TAU);
      g.fill();
    });
  };

  // ------------------------------------------------------------------ inserts
  function tablePool(g, t, color, cx, cy) {
    g.fillStyle = NF.linear(g, 0, 0, 0, H, [[0, '#0e0a07'], [1, '#040302']]);
    g.fillRect(-800, -400, W + 1600, H + 800);
    // wood grain
    g.strokeStyle = 'rgba(255,200,150,0.025)';
    g.lineWidth = 3;
    for (let i = 0; i < 40; i++) {
      g.beginPath();
      g.moveTo(-800, 40 + i * 26);
      g.bezierCurveTo(300, 30 + i * 26 + Math.sin(i) * 10, 1200, 50 + i * 26, W + 800, 40 + i * 26 + Math.cos(i) * 12);
      g.stroke();
    }
    const f = 0.9 + 0.1 * NF.flicker(t, 2, 3);
    g.fillStyle = NF.radial(g, cx, cy, 900, [[0, NF.rgba(color, 0.35 * f)], [0.4, NF.rgba(color, 0.12 * f)], [1, 'rgba(0,0,0,0)']]);
    g.fillRect(-800, -400, W + 1600, H + 800);
  }
  // pseudo handwriting path seeded by a name
  function signaturePath(name, x, y, w) {
    const R = NF.rng(NF.seedOf(name || 'x'));
    const pts = [];
    const n = 28;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const loop = Math.sin(u * Math.PI * (6 + R() * 3)) * (18 + R() * 16) * (i % 7 === 0 ? 1.8 : 1);
      pts.push([x + u * w, y + loop * (0.4 + 0.6 * Math.sin(u * Math.PI)) - u * 10]);
    }
    return pts;
  }
  SH.insertSign = function (S, t, o) {
    const { seg = { a: 0, b: 6 }, doc = 'AGREEMENT', signer = 'x', lamp = '#ffc27a', seed = 1 } = o;
    const k = NF.clamp((t - seg.a) / Math.max(1, seg.b - seg.a - 0.5));
    S.world(0.9, (g) => tablePool(g, t, lamp, W * 0.5, H * 0.45));
    S.layer({ d: 1, rim: [{ dir: [0.2, -1], color: lamp, w: 3, alpha: 0.8 }] }, (g) => {
      // document
      g.save();
      g.translate(W * 0.5, H * 0.52);
      g.rotate(-0.06);
      g.fillStyle = '#d9d1bd';
      g.fillRect(-430, -330, 860, 700);
      g.fillStyle = 'rgba(80,60,40,0.18)';
      g.fillRect(-430, -330, 860, 700);
      g.fillStyle = '#231d17';
      g.font = `600 34px ${NF.fonts.serif}`;
      g.textAlign = 'center';
      g.fillText(doc.toUpperCase(), 0, -250);
      g.fillStyle = 'rgba(35,29,23,0.55)';
      const R = NF.rng(seed);
      for (let i = 0; i < 12; i++) {
        const ww = 700 - (i === 11 ? 300 : R() * 60);
        g.fillRect(-350, -190 + i * 30, ww, 4);
      }
      // signature line
      g.fillStyle = 'rgba(35,29,23,0.7)';
      g.fillRect(-60, 250, 380, 2);
      // animated signature
      const pts = signaturePath(signer, -40, 225, 340);
      const m = Math.floor(k * (pts.length - 1));
      g.strokeStyle = '#0d0b18';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= m; i++) g.lineTo(pts[i][0], pts[i][1]);
      g.stroke();
      const tip = pts[Math.max(0, m)];
      // hand + pen
      g.save();
      g.translate(tip[0], tip[1]);
      g.fillStyle = '#070707';
      g.save();
      g.rotate(-0.75);
      g.fillRect(-4, -150, 8, 150);
      g.fillStyle = 'rgba(220,200,150,0.6)';
      g.fillRect(-4, -12, 8, 10);
      g.restore();
      g.fillStyle = '#070707';
      g.fill(NF.smoothPath([10, -60, 90, -120, 170, -110, 230, -60, 210, -10, 120, 10, 40, -20], true));
      // cuff + sleeve
      g.fillStyle = 'rgba(215,210,195,0.8)';
      g.fill(NF.smoothPath([200, -120, 250, -150, 290, -80, 250, -40], true));
      g.fillStyle = '#050505';
      g.fillRect(270, -200, 600, 200);
      g.restore();
      g.restore();
    });
    // inkwell & blotter glints
    S.world(1, (g) => {
      g.fillStyle = '#040404';
      g.beginPath();
      g.ellipse(W * 0.16, H * 0.72, 70, 40, 0, 0, NF.TAU);
      g.fill();
      NF.glow(g, W * 0.15, H * 0.66, 60, lamp, 0.35);
    });
    SH.foreground(S, t, { side: 'left' });
  };

  SH.insertToast = function (S, t, o) {
    const { lamp = '#ffc27a', seed = 1, n = 3 } = o;
    S.world(0.3, (g) => {
      g.fillStyle = '#060504';
      g.fillRect(-800, -400, W + 1600, H + 800);
      for (let i = 0; i < 7; i++) NF.glow(g, 200 + i * 260, 160 + (i % 3) * 60, 160, lamp, 0.2);
    });
    const k = NF.ease.inOut(NF.clamp((t % 6) / 2.2));
    S.layer({ d: 1, rim: [{ dir: [0, -1], color: lamp, w: 4, alpha: 0.9 }] }, (g) => {
      for (let i = 0; i < n; i++) {
        const side = i - (n - 1) / 2;
        const x = W / 2 + side * 220 * (1 - k * 0.55);
        const y = H * 0.44 + Math.abs(side) * 30;
        g.save();
        g.translate(x, y);
        g.rotate(-side * 0.12 * (1 - k * 0.5));
        // arm & hand
        g.fillStyle = '#060606';
        g.fill(NF.smoothPath([-40, 120, 40, 120, 60 + side * 40, 700, -120 + side * 40, 700], true));
        g.fill(NF.smoothPath([-46, 60, 44, 60, 50, 140, -50, 140], true));
        // glass
        g.fillStyle = 'rgba(210,225,235,0.12)';
        g.beginPath();
        g.moveTo(-38, -120);
        g.lineTo(38, -120);
        g.lineTo(26, 40);
        g.lineTo(-26, 40);
        g.closePath();
        g.fill();
        g.fillStyle = 'rgba(230,200,120,0.28)';
        g.fillRect(-30, -40, 60, 78);
        g.strokeStyle = 'rgba(235,240,245,0.7)';
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.6)';
        g.fillRect(-28, -110, 5, 120);
        g.restore();
      }
    });
    if (k > 0.95) S.world(1, (g) => NF.glow(g, W / 2, H * 0.3, 90, '#ffffff', 0.5 * (1 - NF.clamp(((t % 6) - 2.1) / 0.4))));
  };

  SH.insertHands = function (S, t, o) {
    const { lamp = '#e8dccb', seed = 1 } = o;
    S.world(0.3, (g) => {
      g.fillStyle = '#050506';
      g.fillRect(-800, -400, W + 1600, H + 800);
      NF.glow(g, W / 2, H * 0.35, 700, lamp, 0.12);
    });
    const k = NF.ease.inOut(NF.clamp((t % 8) / 1.8));
    S.layer({ d: 1, rim: [{ dir: [0, -1], color: lamp, w: 4, alpha: 0.9 }, { dir: [1, 0], color: '#8fa6c8', w: 3, alpha: 0.4 }] }, (g) => {
      const shake = Math.sin(t * 5) * 6 * (k > 0.99 ? 1 : 0);
      [[-1, '#070707'], [1, '#08080a']].forEach(([side, col]) => {
        g.save();
        g.translate(W / 2 + side * (70 + (1 - k) * 380), H * 0.5 + shake);
        g.scale(side, 1);
        g.fillStyle = col;
        g.fillRect(-900, -70, 800, 170);
        g.fillStyle = 'rgba(220,215,200,0.8)';
        g.fillRect(-130, -64, 30, 150);
        g.fillStyle = '#070707';
        g.fill(NF.smoothPath([-110, -60, 40, -70, 110, -30, 120, 30, 60, 80, -110, 90], true));
        g.restore();
      });
    });
  };

  SH.insertRadio = function (S, t, o) {
    const { seed = 1 } = o || {};
    S.world(0.4, (g) => {
      g.fillStyle = '#0a0706';
      g.fillRect(-800, -400, W + 1600, H + 800);
      // walnut cabinet front with grille and glowing dial
      g.fillStyle = '#140d08';
      g.beginPath();
      g.moveTo(420, H + 50);
      g.lineTo(420, 260);
      g.quadraticCurveTo(420, -60, 960, -80);
      g.quadraticCurveTo(1500, -60, 1500, 260);
      g.lineTo(1500, H + 50);
      g.closePath();
      g.fill();
      const f = 0.85 + 0.15 * NF.flicker(t, seed, 3);
      g.fillStyle = NF.radial(g, 960, 300, 420, [[0, `rgba(255,150,70,${0.35 * f})`], [1, 'rgba(0,0,0,0)']]);
      g.fillRect(520, 20, 880, 520);
      g.strokeStyle = 'rgba(20,12,6,0.95)';
      g.lineWidth = 16;
      for (let i = -7; i <= 7; i++) {
        g.beginPath();
        g.moveTo(960 + i * 52, 60 + Math.abs(i) * 14);
        g.lineTo(960 + i * 52, 520);
        g.stroke();
      }
      // dial
      g.fillStyle = `rgba(255,205,130,${0.95 * f})`;
      g.beginPath();
      g.arc(960, 690, 130, Math.PI, 0);
      g.fill();
      g.fillStyle = 'rgba(40,20,8,0.8)';
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI + (i / 12) * Math.PI;
        g.fillRect(960 + Math.cos(a) * 105, 690 + Math.sin(a) * 105, 4, 14);
      }
      g.save();
      g.translate(960, 690);
      g.rotate(-0.6 + Math.sin(t * 0.2) * 0.02);
      g.fillStyle = '#1a0a04';
      g.fillRect(-2, -125, 4, 125);
      g.restore();
      NF.glow(g, 960, 650, 260, '#ffa040', 0.5 * f);
      // knobs
      g.fillStyle = '#0a0604';
      g.beginPath();
      g.arc(640, 700, 60, 0, NF.TAU);
      g.arc(1280, 700, 60, 0, NF.TAU);
      g.fill();
    });
    S.world(1, (g) => FX.smoke(g, t, { x: 960, y: 900, rise: 800, spread: 900, count: 8, size: 380, color: '#a09080', alpha: 0.05, seed, speed: 0.02, tex: 'puff2' }));
  };

  SH.insertPaper = function (S, t, o) {
    const { lamp = '#ffc27a', title = '', seed = 1 } = o || {};
    S.world(0.9, (g) => tablePool(g, t, lamp, W * 0.5, H * 0.4));
    S.layer({ d: 1, rim: [{ dir: [0, -1], color: lamp, w: 3, alpha: 0.8 }] }, (g) => {
      g.save();
      g.translate(W / 2 + Math.sin(t * 0.7) * 6, H * 0.52);
      g.rotate(0.04);
      g.fillStyle = '#dcd4c2';
      g.fillRect(-380, -360, 760, 760);
      g.fillStyle = '#231d17';
      g.font = `600 30px ${NF.fonts.mono}`;
      g.textAlign = 'center';
      if (title) g.fillText(title.toUpperCase(), 0, -280);
      g.fillStyle = 'rgba(35,29,23,0.5)';
      const R = NF.rng(seed);
      for (let i = 0; i < 16; i++) g.fillRect(-320, -220 + i * 30, 640 - R() * 120, 4);
      // thumbs
      g.fillStyle = '#070707';
      g.fill(NF.smoothPath([-420, 200, -330, 160, -300, 260, -400, 330], true));
      g.fill(NF.smoothPath([420, 180, 330, 150, 300, 250, 400, 320], true));
      g.restore();
    });
  };
})();
