/* Noir Film engine — close-up busts in a comic-noir cel style.
   A bust is drawn in two passes so the stage's rim pass can light the silhouette:
     NF.bustSilhouette(ctx, who, o)  → black silhouette (head, hair, hat, neck, shoulders, props)
     NF.bustDetails(ctx, who, o)     → carved shadows, eyes, glints, collar, medals, smoke
   o = { x, y (base of neck), u (head height, px), face (1 = facing right), t, speaking, seed } */
(function () {
  'use strict';
  const NF = window.NF;
  const TAU = NF.TAU;

  // per-character refinements (merged over NF.CHAR.head)
  const LOOK = {
    hitler: { forelock: 1, brow: 0.4, nose: 1.1, lipThin: 1, hairFlat: 1 },
    churchill: { jowl: 1.5, skull: 1.1, nose: 0.72, noseUp: 0.5, lips: 1.6, chin: -0.35, neckFat: 1.2, cheeks: 1 },
    stalin: { nose: 1.05, droop: 0.3, brow: 0.6, pock: 1, hairVol: 1.25, bushyBrow: 1 },
    roosevelt: { chin: 0.9, nose: 1.1, brow: 0.3, skull: 1.05, jawLong: 0.45 },
    mussolini: { chin: 1.4, jawLong: 0.55, skull: 1.12, jowl: 0.6, neckFat: 1.3 },
    chamberlain: { nose: 1.5, droop: 0.6, brow: 0.9, bushyBrow: 1, neckThin: 1 },
    de_gaulle: { nose: 1.8, droop: 0.45, chin: -0.55, neckThin: 1 },
    molotov: { skull: 1.15, nose: 0.85, chin: 0.15, jowl: 0.35 },
    goering: { jowl: 1.2, nose: 1.05, neckFat: 1 },
    goebbels: { nose: 1.15, chin: -0.2, neckThin: 1, hollow: 1 },
    inonu: { nose: 1.35, droop: 0.35, ear: 1.7, chin: 0.05, neckThin: 1 },
    tojo: { skull: 1.16, nose: 0.9, chin: 0.1 },
    macarthur: { nose: 1.3, chin: 0.65, jawLong: 0.3 },
    montgomery: { nose: 1.5, droop: 0.25, chin: -0.25, neckThin: 1, hollow: 1 },
    truman: { nose: 1.0, chin: 0.3, lipThin: 1 },
    eisenhower: { nose: 0.95, chin: 0.45, skull: 1.08 },
    rommel: { chin: 0.7, nose: 1.0 },
    zhukov: { chin: 0.9, jowl: 0.7, neckFat: 1 },
    ribbentrop: { chin: 0.5, nose: 1.05 },
    einstein: { nose: 1.1, bushyBrow: 1 },
    oppenheimer: { nose: 1.1, hollow: 1, neckThin: 1 },
  };
  const look = (spec) => Object.assign({ nose: 1, droop: 0, chin: 0, jowl: 0, brow: 0, skull: 1, lips: 1, noseUp: 0, ear: 1, jawLong: 0 }, spec.head || {}, LOOK[spec.id] || {});

  // jaw opening from speech (syllable rhythm)
  function jawOpen(t, seed, speaking) {
    if (!speaking) return 0;
    const syl = NF.n1(t * 7.8, seed) * 0.7 + NF.n1(t * 13.3, seed + 4) * 0.3;
    return NF.clamp((syl - 0.3) * 1.9) * (0.55 + 0.45 * NF.n1(t * 1.3, seed + 8));
  }

  // ---------------------------------------------------------------- head silhouette (profile, facing +x)
  // origin = ear canal. u = head height (crown to chin ≈ 1.08u).
  function headPath(h, u, J) {
    const n = h.nose, d = h.droop, c = h.chin, sk = h.skull, jl = h.jawLong, up = h.noseUp || 0;
    const X = (v) => v * u, Y = (v) => v * u;
    const jd = J * 0.055 * u; // jaw drop
    const p = new Path2D();
    p.moveTo(X(-0.05), Y(-0.58 * sk));
    // skull top → forehead
    p.bezierCurveTo(X(0.18), Y(-0.6 * sk), X(0.4), Y(-0.44), X(0.455), Y(-0.24));
    // brow ridge
    p.quadraticCurveTo(X(0.49 + 0.015 * h.brow), Y(-0.16), X(0.46), Y(-0.09));
    // nose: bridge → tip → columella → subnasale
    const tipx = 0.5 + 0.1 * n, tipy = 0.1 + 0.045 * d - 0.03 * up;
    p.quadraticCurveTo(X(0.47 + 0.05 * n), Y(-0.02), X(tipx), Y(tipy));
    p.quadraticCurveTo(X(tipx + 0.012), Y(tipy + 0.04), X(tipx - 0.035 * n), Y(0.155 + 0.02 * d));
    p.quadraticCurveTo(X(0.49), Y(0.165), X(0.47), Y(0.175));
    // upper lip
    const lp = 0.012 * (h.lips || 1) * (h.lipThin ? 0.5 : 1);
    p.quadraticCurveTo(X(0.495 + lp), Y(0.2), X(0.495 + lp), Y(0.245));
    p.lineTo(X(0.47), Y(0.268));
    // lower lip & chin follow the jaw
    p.lineTo(X(0.468), Y(0.272) + jd * 0.5);
    p.quadraticCurveTo(X(0.495 + lp * 0.9), Y(0.29) + jd, X(0.475 + lp * 0.4), Y(0.33) + jd);
    p.quadraticCurveTo(X(0.44), Y(0.355) + jd, X(0.455 + 0.07 * c), Y(0.43 + 0.04 * jl) + jd);
    p.quadraticCurveTo(X(0.455 + 0.05 * c), Y(0.5 + 0.04 * jl) + jd, X(0.36), Y(0.51 + 0.04 * jl) + jd * 0.9);
    // under-jaw and jowl → throat
    const jw = h.jowl || 0;
    p.quadraticCurveTo(X(0.27 + 0.04 * jw), Y(0.53 + 0.06 * jw + 0.03 * jl) + jd * 0.6, X(0.22), Y(0.6 + 0.04 * jw));
    const nf = (h.neckFat || 0) * 0.05 - (h.neckThin ? 0.035 : 0);
    p.quadraticCurveTo(X(0.2 + nf), Y(0.75), X(0.24 + nf), Y(1.05));
    p.lineTo(X(-0.26 - nf), Y(1.05));
    p.quadraticCurveTo(X(-0.24 - nf * 0.5), Y(0.62), X(-0.3), Y(0.38));
    // back of skull
    p.quadraticCurveTo(X(-0.42 * sk), Y(0.2), X(-0.47 * sk), Y(-0.05));
    p.bezierCurveTo(X(-0.5 * sk), Y(-0.36 * sk), X(-0.32 * sk), Y(-0.58 * sk), X(-0.05), Y(-0.58 * sk));
    p.closePath();
    return p;
  }

  function hairPath(spec, h, u) {
    const S = (arr) => NF.smoothPath(arr.map((v) => v * u), true, new Path2D(), 0.5);
    const v = h.hairVol || 1;
    switch (spec.hair) {
      case 'sidepart': // slicked flat top, short sides, forelock over the brow
        return S([-0.48, 0.08, -0.52, -0.32, -0.3, -0.58, 0.06, -0.63, 0.3, -0.54, 0.45, -0.36, 0.5, -0.2, 0.46, -0.14, 0.4, -0.28, 0.22, -0.4, -0.12, -0.46, -0.36, -0.14]);
      case 'swept':
        return S([-0.5, 0.18, -0.6 * v, -0.28, -0.44 * v, -0.6 * v, -0.04, -0.72 * v, 0.3, -0.62 * v, 0.44, -0.44, 0.4, -0.38, 0.14, -0.47, -0.22, -0.34, -0.4, 0.1]);
      case 'wild':
        return S([-0.64, 0.26, -0.78, -0.26, -0.5, -0.8, 0.06, -0.84, 0.46, -0.6, 0.44, -0.4, 0.1, -0.46, -0.36, -0.1, -0.42, 0.2]);
      case 'short':
      case 'short_grey':
      case 'wavy':
      case 'grey':
      case 'grey_part':
        return S([-0.49, 0.08, -0.53, -0.3, -0.3, -0.6, 0.06, -0.64, 0.33, -0.52, 0.44, -0.38, 0.28, -0.44, -0.1, -0.46, -0.36, -0.12]);
      case 'receding':
        return S([-0.49, 0.1, -0.53, -0.26, -0.34, -0.56, -0.08, -0.6, -0.1, -0.5, -0.32, -0.18, -0.36, 0.06]);
      case 'bun':
        return S([-0.52, 0.14, -0.66, -0.02, -0.58, -0.4, -0.24, -0.64, 0.2, -0.6, 0.44, -0.38, 0.28, -0.44, -0.16, -0.44, -0.38, -0.1]);
      default:
        return null;
    }
  }

  // shoulders and chest (facing +x). top = y of collar line relative to origin
  function torsoPath(spec, u) {
    const wide = { stout: 1.28, stocky: 1.16, broad: 1.22, slim: 0.9, tall: 1.0, short: 0.95 }[spec.build] || 1;
    const top = 0.7 * u;
    const p = new Path2D();
    p.moveTo(-0.34 * u, top - 0.12 * u);
    p.lineTo(0.24 * u, top - 0.1 * u);
    p.bezierCurveTo(0.55 * u, top, 0.78 * u * wide, top + 0.25 * u, 0.86 * u * wide, top + 0.9 * u);
    p.lineTo(0.95 * u * wide, top + 3 * u);
    p.lineTo(-1.5 * u * wide, top + 3 * u);
    p.lineTo(-1.45 * u * wide, top + 0.7 * u);
    p.bezierCurveTo(-1.35 * u * wide, top + 0.18 * u, -0.9 * u, top - 0.02 * u, -0.34 * u, top - 0.12 * u);
    p.closePath();
    if (spec.outfit === 'cape') {
      p.moveTo(-0.4 * u, top - 0.14 * u);
      p.bezierCurveTo(0.5 * u, top - 0.12 * u, 1.1 * u, top + 0.4 * u, 1.35 * u, top + 3 * u);
      p.lineTo(-1.9 * u, top + 3 * u);
      p.bezierCurveTo(-1.8 * u, top + 0.3 * u, -1.0 * u, top - 0.12 * u, -0.4 * u, top - 0.14 * u);
      p.closePath();
    }
    return { p, top, wide };
  }

  function nodOf(o, seed) {
    const t = o.t || 0;
    return (o.speaking ? Math.sin(t * 2.3 + seed) * 0.022 + (NF.n1(t * 1.1, seed + 2) - 0.5) * 0.05 : (NF.n1(t * 0.3, seed + 2) - 0.5) * 0.035) + (o.tilt || 0);
  }

  // ---------------------------------------------------------------- pass 1: silhouette
  NF.bustSilhouette = function (ctx, who, o) {
    const spec = typeof who === 'string' ? NF.charSpec(who) : who;
    if (!spec || spec.invisible) return;
    const h = look(spec);
    const u = o.u || 280, face = o.face || 1, t = o.t || 0, seed = o.seed || 1;
    const body = o.body || '#060709';
    const J = jawOpen(t, seed, o.speaking);
    const breathe = Math.sin(t * 1.4 + seed) * 0.01 * u;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(face, 1);
    ctx.fillStyle = body;
    const tp = torsoPath(spec, u);
    if (o.part !== 'head') {
      ctx.save();
      ctx.translate(0, breathe);
      ctx.fill(tp.p);
      ctx.restore();
    }
    if (o.part === 'torso') {
      ctx.restore();
      return;
    }
    // head
    ctx.save();
    ctx.translate(0, breathe * 0.6);
    ctx.rotate(nodOf(o, seed));
    ctx.fill(headPath(h, u, J));
    const hp = hairPath(spec, h, u);
    if (hp) ctx.fill(hp);
    if (h.forelock) ctx.fill(NF.smoothPath([0.12 * u, -0.5 * u, 0.42 * u, -0.4 * u, 0.535 * u, -0.2 * u, 0.52 * u, -0.1 * u, 0.47 * u, -0.13 * u, 0.44 * u, -0.26 * u, 0.26 * u, -0.4 * u], true));
    // ear
    ctx.beginPath();
    ctx.ellipse(-0.02 * u, 0.02 * u, 0.055 * u * h.ear, 0.1 * u * h.ear, 0.2, 0, TAU);
    ctx.fill();
    // moustache
    const mx = 0.47 * u;
    if (spec.beard === 'toothbrush') ctx.fillRect(mx - 0.035 * u, 0.172 * u, 0.07 * u, 0.068 * u);
    else if (spec.beard === 'walrus' || spec.beard === 'walrus_white') ctx.fill(NF.smoothPath([mx - 0.1 * u, 0.16 * u, mx + 0.045 * u, 0.168 * u, mx + 0.07 * u, 0.235 * u, mx + 0.03 * u, 0.31 * u, mx - 0.03 * u, 0.26 * u, mx - 0.15 * u, 0.29 * u], true));
    else if (spec.beard === 'small') ctx.fillRect(mx - 0.05 * u, 0.178 * u, 0.065 * u, 0.045 * u);
    else if (spec.beard === 'goatee') ctx.fill(NF.smoothPath([mx - 0.06 * u, 0.17 * u, mx + 0.03 * u, 0.18 * u, mx + 0.02 * u, 0.36 * u, mx - 0.02 * u, 0.6 * u, mx - 0.12 * u, 0.48 * u], true));
    // hat
    if (spec.hat && spec.hat !== 'none' && NF.drawHatProfile) {
      ctx.save();
      ctx.translate(0.07 * u, -0.06 * u);
      ctx.scale(1.08, 1.08);
      NF.drawHatProfile(ctx, spec, u, body, body, body);
      ctx.restore();
    }
    // mouth props (silhouette part)
    const acc = spec.acc || [];
    const mouthY = 0.262 * u + J * 0.03 * u;
    if (acc.includes('cigar')) {
      ctx.save();
      ctx.translate(0.49 * u, mouthY);
      ctx.rotate(0.16 + J * 0.1);
      ctx.fillRect(0, -0.032 * u, 0.36 * u, 0.064 * u);
      ctx.restore();
    }
    if (acc.includes('holder')) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = body;
      ctx.lineWidth = 0.028 * u;
      ctx.beginPath();
      ctx.moveTo(0.49 * u, mouthY);
      ctx.lineTo(1.05 * u, -0.08 * u);
      ctx.stroke();
      ctx.restore();
    }
    if (acc.includes('corncob') || acc.includes('pipe')) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = body;
      ctx.lineWidth = 0.03 * u;
      ctx.beginPath();
      ctx.moveTo(0.48 * u, mouthY + 0.01 * u);
      ctx.lineTo(0.78 * u, mouthY + 0.1 * u);
      ctx.stroke();
      ctx.fillRect(0.74 * u, mouthY - 0.08 * u, 0.1 * u, acc.includes('corncob') ? 0.2 * u : 0.14 * u);
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
  };

  // ---------------------------------------------------------------- pass 2: carved shadows & details
  NF.bustDetails = function (ctx, who, o) {
    const spec = typeof who === 'string' ? NF.charSpec(who) : who;
    if (!spec || spec.invisible) return;
    const h = look(spec);
    const u = o.u || 280, face = o.face || 1, t = o.t || 0, seed = o.seed || 1;
    const key = o.key || '#e8c89a';
    const J = jawOpen(t, seed, o.speaking);
    const breathe = Math.sin(t * 1.4 + seed) * 0.01 * u;
    const ink = 'rgba(3,3,4,0.96)';
    const blinkPh = (t + NF.hash(seed) * 5) % 4.6;
    const blink = blinkPh < 0.13;
    const CV = !o.glintsOnly, GL = !o.carveOnly;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(face, 1);
    // --- clothing details (collar, tie, lapels, insignia)
    const top = 0.7 * u;
    const outfit = spec.outfit;
    const acc = spec.acc || [];
    ctx.save();
    ctx.translate(0, breathe);
    if (CV) {
    if (outfit === 'suit' || outfit === 'morning' || outfit === 'overcoat' || outfit === 'cape' || outfit === 'naval' || outfit === 'naval_white') {
      // shirt collar catching light
      ctx.fillStyle = NF.rgba(NF.mixc('#d8d2c2', key, 0.3), 0.8);
      ctx.beginPath();
      ctx.moveTo(0.06 * u, top - 0.12 * u);
      ctx.lineTo(0.3 * u, top - 0.08 * u);
      ctx.lineTo(0.36 * u, top + 0.2 * u);
      ctx.lineTo(0.18 * u, top + 0.05 * u);
      ctx.closePath();
      ctx.fill();
      if (acc.includes('bowtie')) {
        ctx.fillStyle = '#0c0d11';
        ctx.fill(NF.smoothPath([0.26 * u, top + 0.02 * u, 0.44 * u, top - 0.06 * u, 0.46 * u, top + 0.18 * u, 0.26 * u, top + 0.1 * u], true));
        ctx.fillStyle = NF.rgba(key, 0.35);
        for (let i = 0; i < 6; i++) ctx.fillRect((0.29 + (i % 3) * 0.05) * u, top + (0.0 + Math.floor(i / 3) * 0.08) * u, 0.014 * u, 0.014 * u);
      } else if (outfit !== 'naval' && outfit !== 'naval_white') {
        ctx.fillStyle = '#0b0c10';
        ctx.beginPath();
        ctx.moveTo(0.3 * u, top + 0.04 * u);
        ctx.lineTo(0.4 * u, top + 0.08 * u);
        ctx.lineTo(0.48 * u, top + 1.0 * u);
        ctx.lineTo(0.34 * u, top + 1.1 * u);
        ctx.closePath();
        ctx.fill();
      }
      // lapel edge
      ctx.strokeStyle = NF.rgba(key, 0.3);
      ctx.lineWidth = 0.012 * u;
      ctx.beginPath();
      ctx.moveTo(0.36 * u, top + 0.2 * u);
      ctx.lineTo(0.58 * u, top + 0.9 * u);
      ctx.lineTo(0.7 * u, top + 0.62 * u);
      ctx.stroke();
      if (outfit === 'naval' || outfit === 'naval_white') {
        ctx.fillStyle = NF.rgba(key, 0.45);
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(0.6 * u, top + (0.5 + i * 0.35) * u, 0.028 * u, 0, TAU);
          ctx.fill();
        }
      }
    } else {
      // tunic: stand collar with tabs, shoulder board, buttons, pocket flap
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-0.3 * u, top - 0.14 * u, 0.58 * u, 0.02 * u);
      ctx.fillStyle = NF.rgba(key, 0.3);
      ctx.fillRect(0.1 * u, top - 0.08 * u, 0.12 * u, 0.06 * u);
      ctx.fillRect(-1.1 * u, top + 0.16 * u, 0.55 * u, 0.06 * u);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0.58 * u, top + (0.36 + i * 0.38) * u, 0.024 * u, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0.02 * u, top + 0.7 * u, 0.36 * u, 0.02 * u);
      if (spec.id === 'hitler') {
        // Iron Cross on the breast pocket
        const cx = 0.2 * u, cy = top + 0.95 * u, r = 0.07 * u;
        ctx.fillStyle = NF.rgba(key, 0.5);
        ctx.fillRect(cx - r, cy - r * 0.32, r * 2, r * 0.64);
        ctx.fillRect(cx - r * 0.32, cy - r, r * 0.64, r * 2);
      }
      if (acc.includes('medals')) {
        ctx.fillStyle = NF.rgba(key, 0.45);
        for (let i = 0; i < 6; i++) ctx.fillRect((-0.05 + i * 0.07) * u, top + 0.55 * u, 0.05 * u, 0.12 * u);
      }
    }
    }
    ctx.restore();

    // --- head details
    ctx.save();
    ctx.translate(0, breathe * 0.6);
    ctx.rotate(nodOf(o, seed));
    const hp = headPath(h, u, J);
    if (CV) {
    ctx.save();
    ctx.clip(hp);
    ctx.fillStyle = ink;
    // eye socket
    ctx.beginPath();
    ctx.ellipse(0.37 * u, -0.055 * u, 0.085 * u, 0.05 * u, 0.1, 0, TAU);
    ctx.fill();
    // under-nose & mouth shadows
    ctx.beginPath();
    ctx.moveTo(0.47 * u, 0.175 * u);
    ctx.quadraticCurveTo(0.42 * u, 0.2 * u, 0.4 * u, 0.17 * u);
    ctx.lineTo(0.43 * u, 0.15 * u);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(0.38 * u, 0.264 * u + J * 0.03 * u, 0.1 * u, 0.012 * u + J * 0.03 * u);
    // lower lip shadow & chin groove
    ctx.beginPath();
    ctx.ellipse(0.46 * u, 0.345 * u + J * 0.055 * u, 0.035 * u, 0.012 * u, 0, 0, TAU);
    ctx.fill();
    // cheek hollow / nasolabial wedge
    ctx.beginPath();
    ctx.moveTo(0.36 * u, 0.1 * u);
    ctx.quadraticCurveTo(0.32 * u, 0.22 * u, 0.36 * u, 0.36 * u + J * 0.04 * u);
    ctx.lineTo(0.3 * u, 0.36 * u);
    ctx.quadraticCurveTo(0.27 * u, 0.2 * u, 0.33 * u, 0.08 * u);
    ctx.closePath();
    ctx.fill();
    if (h.hollow) {
      ctx.beginPath();
      ctx.ellipse(0.28 * u, 0.2 * u, 0.06 * u, 0.1 * u, 0.2, 0, TAU);
      ctx.fill();
    }
    // jawline shadow onto neck
    ctx.beginPath();
    ctx.moveTo(0.36 * u, 0.52 * u + J * 0.05 * u);
    ctx.quadraticCurveTo(0.2 * u, 0.62 * u, 0.18 * u, 1.1 * u);
    ctx.lineTo(0.0, 1.1 * u);
    ctx.lineTo(0.05 * u, 0.4 * u);
    ctx.closePath();
    ctx.fill();
    // temple shadow
    ctx.beginPath();
    ctx.ellipse(0.2 * u, -0.18 * u, 0.1 * u, 0.14 * u, 0.3, 0, TAU);
    ctx.fill();
    // pockmarks
    if (h.pock) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let i = 0; i < 30; i++) ctx.fillRect((0.36 + NF.hash(i * 3) * 0.12) * u, (0.05 + NF.hash(i * 7) * 0.3) * u, 0.008 * u, 0.008 * u);
    }
    // ear inner shadow
    ctx.strokeStyle = ink;
    ctx.lineWidth = 0.014 * u;
    ctx.beginPath();
    ctx.ellipse(-0.015 * u, 0.02 * u, 0.03 * u * h.ear, 0.065 * u * h.ear, 0.2, -1.2, 2.4);
    ctx.stroke();
    ctx.restore();
    // eyebrow (bushy brows protrude)
    ctx.fillStyle = '#050506';
    ctx.beginPath();
    const bb = h.bushyBrow ? 1.5 : 1;
    ctx.ellipse(0.4 * u, -0.12 * u, 0.075 * u, 0.017 * u * bb, -0.12, 0, TAU);
    ctx.fill();
    }
    // eye: lit almond with dark iris and a catchlight / blink
    if (GL && !blink) {
      ctx.save();
      ctx.fillStyle = NF.rgba(NF.scalec(key, 0.55), 0.9);
      ctx.beginPath();
      ctx.moveTo(0.37 * u, -0.056 * u);
      ctx.quadraticCurveTo(0.41 * u, -0.078 * u, 0.44 * u, -0.058 * u);
      ctx.quadraticCurveTo(0.41 * u, -0.042 * u, 0.37 * u, -0.056 * u);
      ctx.fill();
      ctx.fillStyle = 'rgba(8,8,10,0.95)';
      ctx.beginPath();
      ctx.arc(0.418 * u, -0.058 * u, 0.012 * u, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(250,248,240,0.95)';
      ctx.beginPath();
      ctx.arc(0.424 * u, -0.063 * u, 0.0055 * u, 0, TAU);
      ctx.fill();
      NF.glow(ctx, 0.424 * u, -0.063 * u, 0.035 * u, '#ffffff', 0.25);
      ctx.restore();
    } else if (GL) {
      ctx.strokeStyle = NF.rgba(key, 0.4);
      ctx.lineWidth = 0.008 * u;
      ctx.beginPath();
      ctx.moveTo(0.35 * u, -0.05 * u);
      ctx.lineTo(0.43 * u, -0.045 * u);
      ctx.stroke();
    }
    // hair strands (highlights)
    const hpth = hairPath(spec, h, u);
    if (CV && hpth) {
      ctx.save();
      ctx.clip(hpth);
      ctx.strokeStyle = NF.rgba(key, spec.hair && /grey/.test(spec.hair) ? 0.22 : 0.1);
      ctx.lineWidth = 0.005 * u;
      const R = NF.rng(seed + 31);
      for (let i = 0; i < 6; i++) {
        const y0 = (-0.6 + i * 0.05 + R() * 0.02) * u;
        ctx.beginPath();
        ctx.moveTo((0.3 - R() * 0.06) * u, y0 + 0.03 * u);
        ctx.quadraticCurveTo(0.12 * u, y0 - 0.02 * u, (-0.05 - R() * 0.1) * u, y0 + 0.02 * u);
        ctx.stroke();
      }
      ctx.restore();
    }
    // walrus moustache texture
    if (CV && (spec.beard === 'walrus' || spec.beard === 'walrus_white')) {
      ctx.strokeStyle = NF.rgba(spec.beard === 'walrus_white' ? '#d6d4cc' : key, 0.3);
      ctx.lineWidth = 0.005 * u;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo((0.38 + i * 0.015) * u, 0.18 * u);
        ctx.lineTo((0.37 + i * 0.017) * u, 0.27 * u);
        ctx.stroke();
      }
    }
    // glasses: thin lit rims + lens flare
    if (GL && (spec.glasses === 'round' || spec.glasses === 'pince' || spec.glasses === 'aviator')) {
      const gr = spec.glasses === 'aviator' ? 0.09 : 0.066;
      ctx.save();
      if (spec.glasses === 'aviator') {
        ctx.fillStyle = 'rgba(8,8,10,0.95)';
        ctx.beginPath();
        ctx.ellipse(0.42 * u, -0.05 * u, gr * 0.45 * u, gr * u, 0, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = NF.rgba(key, 0.85);
      ctx.lineWidth = 0.009 * u;
      ctx.beginPath();
      ctx.ellipse(0.425 * u, -0.055 * u, gr * 0.42 * u, gr * u, 0, 0, TAU);
      ctx.stroke();
      if (spec.glasses !== 'pince') {
        ctx.beginPath();
        ctx.moveTo(0.4 * u, -0.07 * u);
        ctx.lineTo(0.0, -0.045 * u);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(0.43 * u, -0.1 * u, 0.012 * u, 0.04 * u);
      ctx.restore();
    }
    // hat badges
    if (GL && /peaked|naval/.test(spec.hat || '')) {
      NF.glow(ctx, 0.36 * u, -0.66 * u, 0.04 * u, key, 0.5);
      ctx.fillStyle = NF.rgba(key, 0.6);
      ctx.fillRect(0.33 * u, -0.69 * u, 0.05 * u, 0.05 * u);
    }
    // glowing tips & smoke
    const mouthY = 0.262 * u + J * 0.03 * u;
    if (GL && acc.includes('cigar')) {
      const glow = 0.55 + 0.45 * NF.flicker(t, seed + 5, 2);
      ctx.save();
      ctx.translate(0.49 * u, mouthY);
      ctx.rotate(0.16 + J * 0.1);
      ctx.fillStyle = 'rgba(150,110,70,0.35)';
      ctx.fillRect(0.02 * u, -0.032 * u, 0.33 * u, 0.012 * u);
      ctx.fillStyle = `rgba(255,120,40,${0.95 * glow})`;
      ctx.fillRect(0.345 * u, -0.03 * u, 0.018 * u, 0.06 * u);
      NF.glow(ctx, 0.36 * u, 0, 0.14 * u, '#ff6a20', glow);
      ctx.restore();
      NF.fx.smoke(ctx, t, { x: 0.86 * u, y: 0.3 * u, rise: 1.5 * u, spread: 0.5 * u, count: 9, size: 0.34 * u, color: '#bdb5a8', alpha: 0.16, seed, speed: 0.055, tex: 'puff2', wind: -0.25 * u });
    }
    if (GL && acc.includes('holder')) {
      const glow = 0.6 + 0.4 * NF.flicker(t, seed + 7, 2);
      NF.glow(ctx, 1.05 * u, -0.08 * u, 0.09 * u, '#ff6a20', glow);
      NF.fx.smoke(ctx, t, { x: 1.05 * u, y: -0.12 * u, rise: 1.2 * u, spread: 0.3 * u, count: 7, size: 0.22 * u, color: '#bdb5a8', alpha: 0.14, seed, speed: 0.07, tex: 'puff2', wind: -0.1 * u });
    }
    ctx.restore();
    ctx.restore();
  };

  // convenience: draw both passes without stage lighting (thumbnails, fallbacks)
  NF.drawBust = function (ctx, who, o) {
    NF.bustSilhouette(ctx, who, o);
    NF.bustDetails(ctx, who, o);
  };
})();
