/* Noir Film engine — props: vehicles, aircraft, ships, trains, furniture, flags and landmarks.
   Convention: drawn at the current transform with origin = bottom-centre (ground contact),
   facing +x, using the current fillStyle for the silhouette. `hi` = highlight colour. */
(function () {
  'use strict';
  const NF = window.NF;
  const P = (NF.props = {});
  const TAU = NF.TAU;

  const R = (ctx, x, y, w, h) => ctx.fillRect(x, y, w, h);
  const poly = (ctx, pts) => {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fill();
  };
  const circ = (ctx, x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  };
  P.poly = poly;
  P.circ = circ;

  // ---------------------------------------------------------------- tanks & vehicles
  // t = time (for wheel/track motion), o = { hi, turret (rad), recoil, dust }
  P.tank = function (ctx, type, t = 0, o = {}) {
    const hi = o.hi || 'rgba(160,175,190,0.35)';
    const tr = o.turret || 0;
    const gunRec = o.recoil || 0;
    ctx.save();
    const T = {
      panzer: { L: 560, H: 120, wheels: 8, wr: 30, trackH: 70, hullTop: 190, turret: [140, 70, 110], gun: [230, 9], cupola: true, front: 'box' },
      light: { L: 430, H: 100, wheels: 5, wr: 32, trackH: 62, hullTop: 165, turret: [110, 55, 90], gun: [120, 6], cupola: false, front: 'box' },
      tiger: { L: 620, H: 140, wheels: 8, wr: 42, trackH: 82, hullTop: 230, turret: [190, 90, 150], gun: [420, 12], cupola: true, front: 'box', brake: true },
      panther: { L: 680, H: 130, wheels: 8, wr: 40, trackH: 80, hullTop: 215, turret: [170, 78, 140], gun: [460, 10], cupola: true, front: 'slope', brake: true },
      t34: { L: 600, H: 120, wheels: 5, wr: 40, trackH: 75, hullTop: 200, turret: [160, 70, 120], gun: [300, 10], cupola: false, front: 'slope' },
      sherman: { L: 590, H: 150, wheels: 6, wr: 26, trackH: 70, hullTop: 250, turret: [150, 80, 120], gun: [230, 10], cupola: true, front: 'round' },
      chiha: { L: 550, H: 110, wheels: 6, wr: 26, trackH: 62, hullTop: 180, turret: [110, 60, 90], gun: [120, 8], cupola: false, front: 'box' },
      matilda: { L: 600, H: 130, wheels: 10, wr: 20, trackH: 90, hullTop: 220, turret: [140, 70, 110], gun: [120, 7], cupola: false, front: 'box' },
    }[type] || null;
    const S = T || {
      L: 560, H: 120, wheels: 8, wr: 30, trackH: 70, hullTop: 190, turret: [140, 70, 110], gun: [230, 9], cupola: true, front: 'box',
    };
    const L = S.L, half = L / 2;
    // tracks
    ctx.beginPath();
    ctx.moveTo(-half + 30, 0);
    ctx.lineTo(half - 40, 0);
    ctx.quadraticCurveTo(half + 5, -2, half + 5, -S.trackH * 0.55);
    ctx.lineTo(half - 20, -S.trackH);
    ctx.lineTo(-half + 10, -S.trackH);
    ctx.quadraticCurveTo(-half - 12, -S.trackH * 0.5, -half + 30, 0);
    ctx.fill();
    // hull
    const hb = -S.trackH + 4, ht = -S.hullTop;
    if (S.front === 'slope') poly(ctx, [-half - 5, hb, half + 25, hb, half - 40, ht + 20, half - 110, ht, -half + 10, ht, -half - 10, ht + 30]);
    else if (S.front === 'round') {
      ctx.beginPath();
      ctx.moveTo(-half, hb);
      ctx.lineTo(half + 10, hb);
      ctx.quadraticCurveTo(half + 20, ht + 30, half - 60, ht);
      ctx.lineTo(-half + 20, ht);
      ctx.lineTo(-half - 10, ht + 40);
      ctx.closePath();
      ctx.fill();
    } else poly(ctx, [-half - 10, hb, half + 20, hb, half + 10, ht + 40, half - 30, ht, -half + 10, ht, -half - 15, ht + 25]);
    // turret
    const [tw, th, tl] = S.turret;
    ctx.save();
    ctx.translate(-10, ht);
    ctx.rotate(tr);
    poly(ctx, [-tl * 0.7, 0, tw * 0.55, 0, tw * 0.62, -th * 0.7, tw * 0.35, -th, -tl * 0.6, -th, -tl * 0.8, -th * 0.4]);
    if (S.cupola) R(ctx, -tl * 0.55, -th - 22, 44, 24);
    // gun
    const gl = S.gun[0] - gunRec * 40;
    R(ctx, tw * 0.5, -th * 0.55 - S.gun[1] / 2, gl, S.gun[1]);
    if (S.brake) R(ctx, tw * 0.5 + gl - 22, -th * 0.55 - S.gun[1] * 0.9, 26, S.gun[1] * 1.8);
    R(ctx, tw * 0.45, -th * 0.55 - 14, 30, 28);
    ctx.restore();
    // wheels (visible detail as highlight rims)
    ctx.save();
    ctx.strokeStyle = hi;
    ctx.lineWidth = 2;
    const n = S.wheels;
    for (let i = 0; i < n; i++) {
      const x = -half + 50 + (i * (L - 90)) / (n - 1);
      ctx.beginPath();
      ctx.arc(x, -S.wr - 6, S.wr, 0, TAU);
      ctx.stroke();
      // spoke rotation hint
      const a = -t * 4 + i;
      ctx.beginPath();
      ctx.moveTo(x, -S.wr - 6);
      ctx.lineTo(x + Math.cos(a) * S.wr * 0.7, -S.wr - 6 + Math.sin(a) * S.wr * 0.7);
      ctx.stroke();
    }
    // track links
    ctx.globalAlpha *= 0.6;
    ctx.setLineDash([6, 10]);
    ctx.lineDashOffset = -t * 120;
    ctx.beginPath();
    ctx.moveTo(-half + 30, -2);
    ctx.lineTo(half - 40, -2);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  };

  P.truck = function (ctx, t = 0, o = {}) {
    const hi = o.hi || 'rgba(160,175,190,0.3)';
    // cab + bonnet
    poly(ctx, [120, -60, 250, -60, 262, -120, 200, -135, 170, -200, 80, -200, 70, -60]);
    // cargo bed with canvas tilt
    ctx.beginPath();
    ctx.moveTo(-280, -60);
    ctx.lineTo(70, -60);
    ctx.lineTo(70, -225);
    ctx.quadraticCurveTo(-100, -265, -280, -230);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = hi;
    ctx.lineWidth = 2;
    [-190, 160].forEach((x) => {
      ctx.fillStyle = ctx.fillStyle;
      circ(ctx, x, -38, 38);
      ctx.beginPath();
      ctx.arc(x, -38, 30, 0, TAU);
      ctx.stroke();
    });
    ctx.restore();
  };

  P.jeep = function (ctx) {
    poly(ctx, [-150, -40, 150, -40, 160, -90, 60, -95, 40, -140, 30, -95, -150, -95]);
    circ(ctx, -95, -32, 32);
    circ(ctx, 100, -32, 32);
  };

  P.halftrack = function (ctx) {
    poly(ctx, [-260, -60, 160, -60, 260, -110, 250, -150, 120, -170, -250, -170]);
    circ(ctx, 190, -35, 35);
    ctx.fillRect(-250, -70, 300, 70);
  };

  P.gun = function (ctx, t = 0, o = {}) {
    // field gun with shield, trail and wheels
    const rec = o.recoil || 0;
    poly(ctx, [-260, -5, -240, 5, -40, -70, -30, -95]);
    circ(ctx, 0, -60, 58);
    poly(ctx, [-30, -170, 40, -175, 45, -60, -25, -60]);
    ctx.save();
    ctx.translate(20, -120);
    ctx.rotate(-0.28);
    ctx.fillRect(-40 - rec * 30, -8, 330, 16);
    ctx.restore();
  };

  P.rocketTruck = function (ctx, t = 0) {
    P.truck(ctx, t);
    ctx.save();
    ctx.translate(-120, -230);
    ctx.rotate(-0.42);
    for (let i = 0; i < 4; i++) ctx.fillRect(-160, -i * 14, 380, 8);
    ctx.restore();
  };

  P.horse = function (ctx, t = 0, o = {}) {
    const g = Math.sin(t * 6);
    // body
    ctx.beginPath();
    ctx.ellipse(0, -140, 105, 42, 0, 0, TAU);
    ctx.fill();
    // neck & head
    ctx.beginPath();
    ctx.moveTo(70, -165);
    ctx.quadraticCurveTo(120, -230, 140, -250);
    ctx.lineTo(185, -205);
    ctx.lineTo(175, -190);
    ctx.lineTo(140, -205);
    ctx.quadraticCurveTo(115, -150, 95, -120);
    ctx.closePath();
    ctx.fill();
    poly(ctx, [140, -250, 150, -272, 158, -248]);
    // legs
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.strokeStyle = ctx.fillStyle;
    const leg = (x, ph) => {
      const a = Math.sin(t * 6 + ph) * 0.35;
      ctx.beginPath();
      ctx.moveTo(x, -120);
      const kx = x + Math.sin(a) * 50, ky = -120 + Math.cos(a) * 55;
      ctx.lineTo(kx, ky);
      ctx.lineTo(kx + Math.sin(a * 0.4) * 55, 0);
      ctx.stroke();
    };
    leg(-70, 0);
    leg(-55, Math.PI);
    leg(60, Math.PI * 0.5);
    leg(75, Math.PI * 1.5);
    // tail
    ctx.beginPath();
    ctx.moveTo(-100, -160);
    ctx.quadraticCurveTo(-140, -130 + g * 5, -130, -70);
    ctx.lineTo(-115, -80);
    ctx.quadraticCurveTo(-120, -130, -95, -150);
    ctx.fill();
    if (o.rider) {
      ctx.fillRect(-25, -250, 40, 80);
      circ(ctx, -5, -272, 17);
    }
  };

  // ---------------------------------------------------------------- aircraft
  const AIR = {
    // side profile params: len, fh (fuselage height), nose ('radial'|'inline'|'glazed'|'jet'), canopy [pos, len, h],
    // tail ('round'|'square'|'twin'|'tall'), wingY, eng (engines visible in side view), gear ('spats'|'none'), extra
    stuka: { len: 1100, fh: 120, nose: 'inline', canopy: [0.18, 0.33, 55], tail: 'square', gear: 'spats', wingY: 0.25 },
    bf109: { len: 900, fh: 95, nose: 'inline', canopy: [0.28, 0.2, 45], tail: 'square', gear: 'none', wingY: 0.35 },
    spitfire: { len: 910, fh: 95, nose: 'inline', canopy: [0.28, 0.18, 48], tail: 'round', gear: 'none', wingY: 0.4 },
    hurricane: { len: 970, fh: 115, nose: 'inline', canopy: [0.3, 0.18, 52], tail: 'round', gear: 'none', wingY: 0.4 },
    p51: { len: 980, fh: 100, nose: 'inline', canopy: [0.3, 0.18, 52], tail: 'square', gear: 'none', wingY: 0.4, scoop: true },
    p47: { len: 1100, fh: 140, nose: 'radial', canopy: [0.33, 0.17, 55], tail: 'round', gear: 'none', wingY: 0.4 },
    zero: { len: 910, fh: 105, nose: 'radial', canopy: [0.3, 0.3, 48], tail: 'round', gear: 'none', wingY: 0.4 },
    wildcat: { len: 880, fh: 130, nose: 'radial', canopy: [0.3, 0.16, 52], tail: 'round', gear: 'none', wingY: 0.45 },
    hellcat: { len: 1020, fh: 140, nose: 'radial', canopy: [0.33, 0.16, 55], tail: 'round', gear: 'none', wingY: 0.45 },
    val: { len: 1020, fh: 110, nose: 'radial', canopy: [0.25, 0.38, 50], tail: 'round', gear: 'spats', wingY: 0.3 },
    kate: { len: 1030, fh: 110, nose: 'radial', canopy: [0.25, 0.42, 50], tail: 'round', gear: 'none', wingY: 0.35 },
    dauntless: { len: 1010, fh: 120, nose: 'radial', canopy: [0.25, 0.35, 50], tail: 'round', gear: 'none', wingY: 0.35 },
    il2: { len: 1160, fh: 140, nose: 'inline', canopy: [0.28, 0.2, 60], tail: 'round', gear: 'none', wingY: 0.35 },
    yak: { len: 850, fh: 100, nose: 'inline', canopy: [0.3, 0.18, 46], tail: 'round', gear: 'none', wingY: 0.4 },
    he111: { len: 1640, fh: 190, nose: 'glazed', canopy: [0.0, 0.18, 0], tail: 'round', gear: 'none', wingY: 0.45, eng: 1 },
    ju88: { len: 1440, fh: 170, nose: 'glazed', canopy: [0.05, 0.14, 40], tail: 'square', gear: 'none', wingY: 0.4, eng: 1 },
    ju52: { len: 1890, fh: 230, nose: 'radial', canopy: [0.15, 0.1, 20], tail: 'round', gear: 'fixed', wingY: 0.55, eng: 1 },
    lancaster: { len: 2110, fh: 200, nose: 'turret', canopy: [0.15, 0.12, 55], tail: 'twin', gear: 'none', wingY: 0.35, eng: 1, dorsal: 0.5 },
    b17: { len: 2260, fh: 210, nose: 'glazed', canopy: [0.18, 0.1, 50], tail: 'tall', gear: 'none', wingY: 0.4, eng: 1, dorsal: 0.3 },
    b24: { len: 2050, fh: 250, nose: 'turret', canopy: [0.16, 0.1, 40], tail: 'twin', gear: 'none', wingY: 0.1, eng: 1 },
    b29: { len: 3020, fh: 280, nose: 'glazed_round', canopy: [0, 0.1, 0], tail: 'tall', gear: 'none', wingY: 0.4, eng: 1 },
    me262: { len: 1060, fh: 120, nose: 'jet', canopy: [0.4, 0.16, 48], tail: 'square', gear: 'none', wingY: 0.5, jet: 1 },
    v1: { len: 820, fh: 80, nose: 'jet', canopy: [0, 0, 0], tail: 'square', gear: 'none', wingY: 0.4, pulse: 1 },
  };
  P.AIR = AIR;
  // side profile, facing +x, centre at origin
  P.plane = function (ctx, type, t = 0, o = {}) {
    const A = AIR[type] || AIR.bf109;
    const L = A.len, fh = A.fh, h2 = fh / 2;
    const x0 = -L / 2, x1 = L / 2;
    const hi = o.hi || 'rgba(170,185,205,0.4)';
    ctx.save();
    // fuselage
    ctx.beginPath();
    if (A.nose === 'glazed' || A.nose === 'glazed_round') {
      ctx.moveTo(x1, -h2 * 0.1);
      ctx.quadraticCurveTo(x1 - 10, -h2 * 1.05, x1 - fh * 0.9, -h2 * 1.05);
    } else if (A.nose === 'jet') {
      ctx.moveTo(x1, 0);
      ctx.quadraticCurveTo(x1 - fh * 0.5, -h2 * 1.0, x1 - fh * 1.4, -h2);
    } else {
      ctx.moveTo(x1, -h2 * 0.35);
      ctx.lineTo(x1 - 25, -h2 * 0.9);
    }
    ctx.lineTo(x0 + L * 0.12, -h2 * 0.55);
    ctx.lineTo(x0, -h2 * 0.35);
    ctx.lineTo(x0, h2 * 0.15);
    ctx.lineTo(x0 + L * 0.12, h2 * 0.3);
    ctx.quadraticCurveTo(x1 - L * 0.25, h2 * 1.15, x1 - 20, h2 * 0.75);
    ctx.lineTo(x1, h2 * 0.25);
    ctx.closePath();
    ctx.fill();
    // radial cowling
    if (A.nose === 'radial') {
      ctx.fillRect(x1 - 45, -h2 * 1.08, 50, fh * 1.1);
    }
    // canopy
    if (A.canopy[1] > 0) {
      const cx = x1 - L * (A.canopy[0] + A.canopy[1]), cw = L * A.canopy[1];
      ctx.beginPath();
      ctx.moveTo(cx, -h2 * 0.8);
      ctx.quadraticCurveTo(cx + cw * 0.3, -h2 - A.canopy[2], cx + cw * 0.75, -h2 - A.canopy[2] * 0.9);
      ctx.lineTo(cx + cw, -h2 * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = hi;
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      ctx.moveTo(cx + cw * 0.2, -h2 * 0.9);
      ctx.quadraticCurveTo(cx + cw * 0.35, -h2 - A.canopy[2] * 0.8, cx + cw * 0.7, -h2 - A.canopy[2] * 0.75);
      ctx.lineTo(cx + cw * 0.7, -h2 - A.canopy[2] * 0.6);
      ctx.quadraticCurveTo(cx + cw * 0.35, -h2 - A.canopy[2] * 0.6, cx + cw * 0.25, -h2 * 0.9);
      ctx.fill();
      ctx.globalAlpha /= 0.5;
      ctx.fillStyle = o.body || '#050608';
    }
    if (A.dorsal) {
      ctx.beginPath();
      ctx.arc(x1 - L * A.dorsal, -h2, fh * 0.28, Math.PI, 0);
      ctx.fill();
    }
    // tail
    const tx = x0 + 10;
    if (A.tail === 'twin') {
      poly(ctx, [tx, -h2 * 0.3, tx + 80, -h2 * 0.3, tx + 70, -h2 - fh * 1.3, tx - 10, -h2 - fh * 1.4]);
    } else if (A.tail === 'tall') {
      poly(ctx, [tx - 10, -h2 * 0.3, tx + L * 0.22, -h2 * 0.5, tx + L * 0.06, -h2 - fh * 1.6, tx - 15, -h2 - fh * 1.7]);
    } else if (A.tail === 'round') {
      ctx.beginPath();
      ctx.moveTo(tx, -h2 * 0.3);
      ctx.lineTo(tx + L * 0.13, -h2 * 0.45);
      ctx.quadraticCurveTo(tx + L * 0.08, -h2 - fh * 1.2, tx + 5, -h2 - fh * 1.05);
      ctx.quadraticCurveTo(tx - 25, -h2 - fh * 0.5, tx, -h2 * 0.3);
      ctx.fill();
    } else {
      poly(ctx, [tx, -h2 * 0.3, tx + L * 0.12, -h2 * 0.45, tx + L * 0.04, -h2 - fh * 1.0, tx - 12, -h2 - fh * 1.0]);
    }
    // tailplane
    poly(ctx, [tx - 20, -h2 * 0.1, tx + L * 0.14, -h2 * 0.05, tx + L * 0.12, h2 * 0.12, tx - 30, h2 * 0.1]);
    // wing (seen edge-on) + engines
    const wy = -h2 + fh * A.wingY;
    const wx = x1 - L * 0.42;
    poly(ctx, [wx - L * 0.13, wy + 8, wx + L * 0.12, wy - 4, wx + L * 0.12, wy + 10, wx - L * 0.12, wy + 22]);
    if (A.eng) {
      ctx.beginPath();
      ctx.ellipse(wx + L * 0.12, wy + 12, L * 0.08, fh * 0.2, 0, 0, TAU);
      ctx.fill();
    }
    if (A.jet) {
      ctx.beginPath();
      ctx.ellipse(wx, wy + 40, L * 0.16, fh * 0.2, 0, 0, TAU);
      ctx.fill();
    }
    if (A.pulse) {
      ctx.fillRect(x0 - 40, -h2 - 70, L * 0.55, 40);
      const fl = 0.7 + 0.3 * Math.sin(t * 60);
      NF.glow(ctx, x0 - 60, -h2 - 50, 90, '#ffb050', fl);
    }
    if (A.scoop) ctx.fillRect(x1 - L * 0.62, h2 * 0.6, L * 0.2, 28);
    if (A.gear === 'spats') {
      poly(ctx, [wx + 30, wy + 20, wx + 80, wy + 20, wx + 95, wy + 150, wx + 40, wy + 160]);
    } else if (A.gear === 'fixed') {
      ctx.fillRect(wx + 30, wy + 20, 14, 120);
      circ(ctx, wx + 37, wy + 150, 30);
    }
    // propeller disc blur
    if (A.nose !== 'jet' && A.nose !== 'glazed' && A.nose !== 'glazed_round' && A.nose !== 'turret') {
      ctx.fillStyle = hi;
      ctx.globalAlpha *= 0.18;
      ctx.beginPath();
      ctx.ellipse(x1 + 6, 0, 10, fh * 1.35, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha /= 0.18;
    }
    ctx.restore();
  };

  // planform (seen from below), nose towards +x
  const PLAN = {
    b17: { span: 3160, len: 2260, chord: 420, taper: 0.45, sweep: 0.05, eng: 4, tail: 'wide', fw: 180 },
    b24: { span: 3350, len: 2050, chord: 330, taper: 0.4, sweep: 0.02, eng: 4, tail: 'twin', fw: 200 },
    b29: { span: 4300, len: 3020, chord: 450, taper: 0.4, sweep: 0.07, eng: 4, tail: 'wide', fw: 280 },
    lancaster: { span: 3100, len: 2110, chord: 440, taper: 0.5, sweep: 0.03, eng: 4, tail: 'twin', fw: 190 },
    he111: { span: 2260, len: 1640, chord: 420, taper: 0.4, sweep: 0.12, eng: 2, tail: 'round', fw: 170, elliptic: 1 },
    ju88: { span: 2000, len: 1440, chord: 330, taper: 0.5, sweep: 0.05, eng: 2, tail: 'round', fw: 160 },
    spitfire: { span: 1120, len: 910, chord: 250, taper: 0.3, sweep: 0.0, eng: 0, tail: 'round', fw: 100, elliptic: 1 },
    hurricane: { span: 1220, len: 970, chord: 250, taper: 0.55, sweep: 0.02, eng: 0, tail: 'round', fw: 110 },
    bf109: { span: 990, len: 900, chord: 200, taper: 0.5, sweep: 0.04, eng: 0, tail: 'square', fw: 95 },
    zero: { span: 1200, len: 910, chord: 230, taper: 0.45, sweep: 0.05, eng: 0, tail: 'round', fw: 110 },
    stuka: { span: 1380, len: 1100, chord: 250, taper: 0.5, sweep: 0.04, eng: 0, tail: 'square', fw: 120 },
    p51: { span: 1130, len: 980, chord: 240, taper: 0.45, sweep: 0.0, eng: 0, tail: 'square', fw: 100 },
    ju52: { span: 2930, len: 1890, chord: 450, taper: 0.5, sweep: 0.0, eng: 2, tail: 'round', fw: 230, nosEng: 1 },
  };
  P.PLAN = PLAN;
  P.planform = function (ctx, type, t = 0, o = {}) {
    const A = PLAN[type] || PLAN.b17;
    const s2 = A.span / 2, L = A.len, fw = A.fw;
    const hi = o.hi || 'rgba(170,185,205,0.25)';
    // fuselage
    ctx.beginPath();
    ctx.ellipse(0, 0, L / 2, fw / 2, 0, 0, TAU);
    ctx.fill();
    // wings
    const c = A.chord, ct = c * A.taper, sw = A.sweep * s2;
    const wx = L * 0.08;
    if (A.elliptic) {
      ctx.beginPath();
      ctx.ellipse(wx, 0, c * 0.6, s2, 0, 0, TAU);
      ctx.fill();
    } else {
      poly(ctx, [wx + c * 0.5, 0, wx + ct * 0.5 - sw, -s2, wx - ct * 0.5 - sw, -s2, wx - c * 0.5, 0, wx - ct * 0.5 - sw, s2, wx + ct * 0.5 - sw, s2]);
    }
    // engines
    for (let i = 0; i < A.eng; i++) {
      const side = i % 2 ? 1 : -1;
      const k = A.eng === 4 ? (i < 2 ? 0.28 : 0.55) : 0.32;
      const ey = side * s2 * k;
      ctx.beginPath();
      ctx.ellipse(wx + c * 0.45 - sw * k, ey, c * 0.45, fw * 0.28, 0, 0, TAU);
      ctx.fill();
      // prop blur
      ctx.save();
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.ellipse(wx + c * 0.9 - sw * k, ey, 8, fw * 0.8, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // tailplane
    const tx = -L / 2 + 40;
    if (A.tail === 'twin') {
      poly(ctx, [tx + 80, 0, tx + 50, -s2 * 0.34, tx - 20, -s2 * 0.34, tx - 10, 0, tx - 20, s2 * 0.34, tx + 50, s2 * 0.34]);
    } else {
      const ts = A.tail === 'wide' ? 0.36 : 0.26;
      ctx.beginPath();
      ctx.ellipse(tx + 20, 0, 70, s2 * ts, 0, 0, TAU);
      ctx.fill();
    }
    if (!A.eng) {
      ctx.save();
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.ellipse(L / 2 + 6, 0, 6, fw * 1.1, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  };

  // ---------------------------------------------------------------- ships (side, facing +x, waterline at y=0)
  P.ship = function (ctx, type, t = 0, o = {}) {
    const hi = o.hi || 'rgba(170,185,205,0.3)';
    const lights = o.lights;
    const hull = (L, fb, bow = 1.0, stern = 0.9) => {
      ctx.beginPath();
      ctx.moveTo(-L / 2, -fb * stern);
      ctx.lineTo(L / 2 - L * 0.08, -fb * 1.05);
      ctx.quadraticCurveTo(L / 2 + 10, -fb * bow * 1.3, L / 2 + L * 0.03, -fb * bow * 1.35);
      ctx.lineTo(L / 2 - L * 0.02, 20);
      ctx.lineTo(-L / 2 + L * 0.03, 20);
      ctx.quadraticCurveTo(-L / 2 - 10, 0, -L / 2, -fb * stern);
      ctx.closePath();
      ctx.fill();
    };
    const turret = (x, y, s, dir = 1, elev = 0) => {
      poly(ctx, [x - 45 * s, y, x + 45 * s, y, x + 38 * s, y - 34 * s, x - 38 * s, y - 34 * s]);
      ctx.save();
      ctx.translate(x + 30 * s * dir, y - 20 * s);
      ctx.rotate(-elev * dir);
      ctx.fillRect(dir > 0 ? 0 : -150 * s, -4 * s, 150 * s, 8 * s);
      ctx.restore();
    };
    switch (type) {
      case 'battleship':
      case 'yamato':
      case 'missouri': {
        const L = type === 'yamato' ? 2630 : 2700;
        hull(L, 90, 1.2);
        ctx.fillRect(-L * 0.28, -150, L * 0.5, 62);
        turret(L * 0.3, -150, 2.1, 1, o.elev || 0.12);
        turret(L * 0.18, -190, 2.1, 1, o.elev || 0.12);
        turret(-L * 0.3, -150, 2.1, -1, o.elev || 0.1);
        if (type === 'yamato') {
          poly(ctx, [-120, -150, 120, -150, 90, -330, 60, -460, 20, -560, -10, -560, -40, -430, -90, -330]);
          ctx.fillRect(-200, -330, 90, 180);
        } else {
          poly(ctx, [-140, -150, 180, -150, 150, -300, 60, -380, 40, -520, 10, -520, -10, -380, -110, -300]);
          ctx.fillRect(-260, -300, 80, 150);
        }
        ctx.fillRect(-20, -700, 8, 200);
        break;
      }
      case 'cruiser':
      case 'destroyer': {
        const k = type === 'destroyer' ? 0.62 : 1;
        const L = 1800 * k;
        hull(L, 70 * k, 1.25);
        ctx.fillRect(-L * 0.1, -130 * k, L * 0.35, 60 * k);
        poly(ctx, [L * 0.05, -130 * k, L * 0.2, -130 * k, L * 0.17, -250 * k, L * 0.08, -250 * k]);
        ctx.fillRect(-L * 0.1, -260 * k, 50 * k, 140 * k);
        ctx.fillRect(-L * 0.18, -240 * k, 50 * k, 120 * k);
        turret(L * 0.32, -100 * k, 1.2 * k);
        turret(-L * 0.33, -100 * k, 1.2 * k, -1);
        ctx.fillRect(L * 0.1, -420 * k, 6, 200 * k);
        break;
      }
      case 'carrier': {
        const L = 2600;
        hull(L, 110, 1.1);
        ctx.fillRect(-L / 2 - 30, -170, L + 80, 30);
        poly(ctx, [L * 0.12, -170, L * 0.25, -170, L * 0.24, -330, L * 0.13, -330]);
        ctx.fillRect(L * 0.16, -470, 10, 140);
        // parked aircraft silhouettes
        for (let i = 0; i < 7; i++) {
          const x = -L * 0.45 + i * 130;
          poly(ctx, [x, -170, x + 90, -170, x + 80, -200, x + 30, -205]);
        }
        break;
      }
      case 'uboat': {
        const L = 670;
        ctx.beginPath();
        ctx.moveTo(-L / 2, -10);
        ctx.quadraticCurveTo(0, -40, L / 2, -8);
        ctx.lineTo(L / 2 - 30, 12);
        ctx.lineTo(-L / 2 + 20, 12);
        ctx.closePath();
        ctx.fill();
        poly(ctx, [-60, -30, 60, -30, 50, -110, -30, -115, -50, -90]);
        ctx.fillRect(-20, -170, 6, 60);
        ctx.fillRect(110, -52, 40, 18);
        ctx.fillRect(140, -48, 60, 5);
        break;
      }
      case 'merchant':
      case 'liberty': {
        const L = 1350;
        hull(L, 120, 1.1, 1.0);
        poly(ctx, [-80, -130, 120, -130, 110, -260, -70, -260]);
        ctx.fillRect(10, -330, 55, 80);
        ctx.fillRect(-L * 0.3, -520, 8, 400);
        ctx.fillRect(L * 0.3, -520, 8, 400);
        ctx.save();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-L * 0.3, -480);
        ctx.lineTo(-L * 0.15, -140);
        ctx.moveTo(L * 0.3, -480);
        ctx.lineTo(L * 0.15, -140);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'lcvp': {
        poly(ctx, [-180, 10, 170, 10, 190, -80, -180, -95]);
        ctx.fillRect(-180, -105, 40, 20);
        break;
      }
      case 'smallboat': {
        ctx.beginPath();
        ctx.moveTo(-200, -30);
        ctx.quadraticCurveTo(0, -20, 220, -60);
        ctx.lineTo(180, 15);
        ctx.lineTo(-180, 15);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(-60, -110, 110, 80);
        ctx.fillRect(10, -250, 6, 150);
        break;
      }
      case 'lst': {
        const L = 1000;
        hull(L, 90, 1.0, 1.0);
        ctx.fillRect(-L / 2, -150, 220, 70);
        ctx.fillRect(-L / 2 + 40, -230, 60, 90);
        break;
      }
      default:
        hull(1400, 90);
    }
    if (lights) {
      ctx.save();
      ctx.fillStyle = lights;
      for (let i = 0; i < 5; i++) ctx.fillRect(-300 + i * 140, -110, 8, 6);
      ctx.restore();
    }
    void hi;
  };

  // ---------------------------------------------------------------- trains
  P.locomotive = function (ctx, t = 0, o = {}) {
    // boiler, cab, wheels; faces +x
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-300, -310, 560, 150, 60) : ctx.rect(-300, -310, 560, 150);
    ctx.fill();
    ctx.fillRect(-460, -400, 190, 330);
    ctx.fillRect(-480, -410, 230, 24);
    ctx.fillRect(170, -400, 60, 100);
    ctx.fillRect(-80, -360, 70, 60);
    ctx.fillRect(-470, -160, 780, 70);
    poly(ctx, [260, -100, 330, -40, 330, -20, 250, -60]);
    const hi = o.hi || 'rgba(170,185,205,0.35)';
    ctx.save();
    ctx.strokeStyle = hi;
    ctx.lineWidth = 3;
    [-360, -200, -40, 120].forEach((x, i) => {
      circ(ctx, x, -60, i === 0 ? 50 : 62);
      ctx.beginPath();
      ctx.arc(x, -60, i === 0 ? 44 : 55, 0, TAU);
      ctx.stroke();
    });
    // connecting rod
    const a = t * 6;
    ctx.beginPath();
    ctx.moveTo(-200 + Math.cos(a) * 30, -60 + Math.sin(a) * 30);
    ctx.lineTo(120 + Math.cos(a) * 30, -60 + Math.sin(a) * 30);
    ctx.stroke();
    ctx.restore();
    if (o.firebox) NF.glow(ctx, -380, -250, 120, '#ff8a3a', 0.6);
  };
  P.carriage = function (ctx, t = 0, o = {}) {
    const L = o.len || 1100;
    ctx.beginPath();
    ctx.moveTo(-L / 2, -120);
    ctx.lineTo(L / 2, -120);
    ctx.lineTo(L / 2, -390);
    ctx.quadraticCurveTo(0, -440, -L / 2, -390);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-L / 2 + 60, -120, 120, 60);
    ctx.fillRect(L / 2 - 180, -120, 120, 60);
    circ(ctx, -L / 2 + 90, -50, 45);
    circ(ctx, -L / 2 + 180, -50, 45);
    circ(ctx, L / 2 - 90, -50, 45);
    circ(ctx, L / 2 - 180, -50, 45);
    if (o.windows) {
      ctx.save();
      ctx.fillStyle = o.windows;
      const n = Math.floor((L - 160) / 110);
      for (let i = 0; i < n; i++) ctx.fillRect(-L / 2 + 90 + i * 110, -330, 70, 90);
      ctx.restore();
    }
  };
  P.boxcar = function (ctx, t = 0, o = {}) {
    const L = o.len || 900;
    ctx.fillRect(-L / 2, -400, L, 290);
    ctx.fillRect(-L / 2 - 10, -410, L + 20, 18);
    ctx.fillRect(-L / 2 + 60, -110, 110, 50);
    ctx.fillRect(L / 2 - 170, -110, 110, 50);
    circ(ctx, -L / 2 + 110, -50, 45);
    circ(ctx, L / 2 - 110, -50, 45);
    ctx.save();
    ctx.strokeStyle = o.hi || 'rgba(160,170,180,0.25)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-70, -380, 140, 250);
    ctx.beginPath();
    ctx.moveTo(-70, -380);
    ctx.lineTo(70, -130);
    ctx.moveTo(70, -380);
    ctx.lineTo(-70, -130);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.9)';
    ctx.fillRect(-L / 2 + 40, -370, 60, 22);
    ctx.restore();
  };
  P.rails = function (ctx, x0, x1, y, o = {}) {
    ctx.save();
    ctx.fillStyle = o.sleeper || ctx.fillStyle;
    for (let x = x0; x < x1; x += 60) ctx.fillRect(x, y - 6, 34, 12);
    ctx.strokeStyle = o.rail || 'rgba(150,160,170,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y - 8);
    ctx.lineTo(x1, y - 8);
    ctx.stroke();
    ctx.restore();
  };

  // ---------------------------------------------------------------- furniture & objects
  P.chair = function (ctx, face = 1) {
    ctx.save();
    ctx.scale(face, 1);
    ctx.fillRect(-26, -50, 52, 8);
    ctx.fillRect(-26, -50, 6, 50);
    ctx.fillRect(20, -50, 6, 50);
    ctx.fillRect(-30, -150, 9, 100);
    ctx.beginPath();
    ctx.moveTo(-32, -150);
    ctx.quadraticCurveTo(-26, -168, -16, -150);
    ctx.fill();
    ctx.restore();
  };
  P.radio = function (ctx, t = 0, o = {}) {
    // cathedral-style wireless set, 55 x 45 cm; glowing dial
    const glow = o.glow == null ? 1 : o.glow;
    ctx.beginPath();
    ctx.moveTo(-28, 0);
    ctx.lineTo(-28, -30);
    ctx.quadraticCurveTo(-28, -50, 0, -52);
    ctx.quadraticCurveTo(28, -50, 28, -30);
    ctx.lineTo(28, 0);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    // grille
    ctx.strokeStyle = 'rgba(120,90,60,0.35)';
    ctx.lineWidth = 1.2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 5, -44 + Math.abs(i) * 1.5);
      ctx.lineTo(i * 5, -22);
      ctx.stroke();
    }
    // dial
    const f = 0.85 + 0.15 * NF.flicker(t, 3, 3);
    ctx.fillStyle = `rgba(255,190,110,${0.9 * glow * f})`;
    ctx.beginPath();
    ctx.arc(0, -13, 6, Math.PI, 0);
    ctx.fill();
    NF.glow(ctx, 0, -14, 34, '#ffa850', 0.55 * glow * f);
    ctx.fillStyle = 'rgba(40,20,10,0.9)';
    ctx.fillRect(-0.6, -19, 1.2, 6);
    ctx.restore();
  };
  P.microphone = function (ctx, kind = 'ribbon') {
    // on a stand, height ~ 150
    ctx.fillRect(-2, -140, 4, 140);
    ctx.fillRect(-20, -3, 40, 4);
    if (kind === 'bottle') {
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-7, -196, 14, 56, 6) : ctx.rect(-7, -196, 14, 56);
      ctx.fill();
    } else if (kind === 'cluster') {
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(-12 + i * 8, -150);
        ctx.rotate(-0.4 + i * 0.25);
        ctx.fillRect(-4, -34, 9, 30);
        ctx.restore();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(0, -162, 11, 22, 0, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.strokeStyle = 'rgba(170,185,205,0.35)';
      ctx.lineWidth = 1;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-9, -162 + i * 6);
        ctx.lineTo(9, -162 + i * 6);
        ctx.stroke();
      }
      ctx.restore();
    }
  };
  P.podium = function (ctx, o = {}) {
    poly(ctx, [-60, 0, 60, 0, 52, -110, 66, -118, -66, -118, -52, -110]);
    if (o.emblem) {
      ctx.save();
      ctx.fillStyle = o.emblem;
      ctx.beginPath();
      ctx.arc(0, -62, 20, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  };
  P.table = function (ctx, w, o = {}) {
    // long table seen from the side, top at y = -76
    ctx.fillRect(-w / 2, -80, w, 10);
    ctx.fillRect(-w / 2 + 20, -76, 10, 76);
    ctx.fillRect(w / 2 - 30, -76, 10, 76);
    if (o.cloth) {
      ctx.save();
      ctx.fillStyle = o.cloth;
      ctx.fillRect(-w / 2 - 4, -82, w + 8, 34);
      ctx.restore();
    }
  };
  P.lampDesk = function (ctx, t, o = {}) {
    // banker's lamp, glowing shade
    ctx.fillRect(-14, -4, 28, 4);
    ctx.fillRect(-2, -36, 4, 34);
    ctx.save();
    ctx.fillStyle = o.shade || '#0b2a1a';
    ctx.beginPath();
    ctx.moveTo(-24, -36);
    ctx.quadraticCurveTo(0, -52, 24, -36);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    NF.glow(ctx, 0, -32, 120, '#ffc27a', 0.5 * (o.power || 1));
  };

  // flags: nation → drawing of a flag field (w x h) at origin top-left
  P.flagField = function (ctx, nation, w, h) {
    ctx.save();
    const F = (c, x, y, ww, hh) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, ww, hh);
    };
    switch (nation) {
      case 'fi':
        F('#ece8e0', 0, 0, w, h);
        F('#1a3a7a', w * 0.28, 0, h * 0.28, h);
        F('#1a3a7a', 0, h * 0.36, w, h * 0.28);
        break;
      case 'uk':
        F('#1a2a5a', 0, 0, w, h);
        ctx.strokeStyle = '#e8e2d8';
        ctx.lineWidth = h * 0.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, h);
        ctx.moveTo(w, 0);
        ctx.lineTo(0, h);
        ctx.stroke();
        ctx.strokeStyle = '#a3222a';
        ctx.lineWidth = h * 0.08;
        ctx.stroke();
        F('#e8e2d8', w * 0.42, 0, w * 0.16, h);
        F('#e8e2d8', 0, h * 0.37, w, h * 0.26);
        F('#a3222a', w * 0.45, 0, w * 0.1, h);
        F('#a3222a', 0, h * 0.42, w, h * 0.16);
        break;
      case 'us':
        for (let i = 0; i < 13; i++) F(i % 2 ? '#e8e2d8' : '#a3222a', 0, (i * h) / 13, w, h / 13 + 0.5);
        F('#1f2d5c', 0, 0, w * 0.4, h * 0.54);
        ctx.fillStyle = '#e8e2d8';
        for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) ctx.fillRect(w * 0.03 + c * w * 0.06, h * 0.05 + r * h * 0.1, 1.6, 1.6);
        break;
      case 'su':
        F('#a31c1c', 0, 0, w, h);
        ctx.fillStyle = '#d9b44a';
        ctx.beginPath();
        ctx.arc(w * 0.16, h * 0.28, h * 0.1, 0, TAU);
        ctx.fill();
        break;
      case 'tr':
        F('#c01e24', 0, 0, w, h);
        ctx.fillStyle = '#f2ece2';
        ctx.beginPath();
        ctx.arc(w * 0.36, h * 0.5, h * 0.25, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#c01e24';
        ctx.beginPath();
        ctx.arc(w * 0.4, h * 0.5, h * 0.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#f2ece2';
        star(ctx, w * 0.53, h * 0.5, h * 0.12, h * 0.05, -0.3);
        break;
      case 'fr':
        F('#23346a', 0, 0, w / 3, h);
        F('#e8e2d8', w / 3, 0, w / 3, h);
        F('#b0262c', (2 * w) / 3, 0, w / 3, h);
        break;
      case 'it':
        F('#2a6a3a', 0, 0, w / 3, h);
        F('#e8e2d8', w / 3, 0, w / 3, h);
        F('#b0262c', (2 * w) / 3, 0, w / 3, h);
        break;
      case 'pl':
        F('#e8e2d8', 0, 0, w, h / 2);
        F('#b0262c', 0, h / 2, w, h / 2);
        break;
      case 'jp':
        F('#e8e2d8', 0, 0, w, h);
        ctx.fillStyle = '#b0262c';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, h * 0.3, 0, TAU);
        ctx.fill();
        break;
      case 'cn':
        F('#b0262c', 0, 0, w, h);
        F('#1f2d6c', 0, 0, w / 2, h / 2);
        ctx.fillStyle = '#e8e2d8';
        ctx.beginPath();
        ctx.arc(w / 4, h / 4, h * 0.1, 0, TAU);
        ctx.fill();
        break;
      case 'un':
        F('#5b8fc4', 0, 0, w, h);
        ctx.strokeStyle = '#e8e2d8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, h * 0.25, 0, TAU);
        ctx.stroke();
        break;
      case 'de': // wartime German military banner without party symbol
        F('#8a1414', 0, 0, w, h);
        ctx.fillStyle = '#e8e2d8';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, h * 0.3, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#111';
        F('#111', w / 2 - h * 0.05, h * 0.26, h * 0.1, h * 0.48);
        F('#111', w / 2 - h * 0.24, h * 0.45, h * 0.48, h * 0.1);
        break;
      case 'gr':
        for (let i = 0; i < 9; i++) F(i % 2 ? '#e8e2d8' : '#2a5ca8', 0, (i * h) / 9, w, h / 9 + 0.5);
        F('#2a5ca8', 0, 0, w * 0.37, h * 0.55);
        F('#e8e2d8', w * 0.15, 0, w * 0.07, h * 0.55);
        F('#e8e2d8', 0, h * 0.22, w * 0.37, h * 0.11);
        break;
      default:
        F('#5a5048', 0, 0, w, h);
    }
    ctx.restore();
  };
  function star(ctx, x, y, r1, r2, rot = 0) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? r2 : r1;
      const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
  P.star = star;

  // waving flag on a pole. origin = pole base. o: {nation, h (pole), w, fh, t, wind, shade}
  P.flag = function (ctx, o) {
    const { nation = 'uk', h = 420, w = 150, fh = 95, t = 0, wind = 1, shade = 0.55, body } = o;
    if (body) ctx.fillStyle = body;
    ctx.fillRect(-3, -h, 6, h);
    circ(ctx, 0, -h - 4, 6);
    // flag field rendered in strips for waving effect
    const off = NF.canvas(64, 40);
    const oc = off.getContext('2d');
    P.flagField(oc, nation, 64, 40);
    const strips = 16;
    for (let i = 0; i < strips; i++) {
      const u0 = i / strips;
      const x = 3 + u0 * w;
      const wave = Math.sin(t * 3 * wind - u0 * 6) * 10 * u0 * wind;
      const bright = 0.75 + 0.25 * Math.cos(t * 3 * wind - u0 * 6);
      ctx.save();
      ctx.globalAlpha *= 1;
      ctx.drawImage(off, u0 * 64, 0, 64 / strips + 0.5, 40, x, -h + 4 + wave, w / strips + 1, fh);
      ctx.fillStyle = `rgba(0,0,0,${(1 - bright) * 0.9 + shade})`;
      ctx.fillRect(x, -h + 4 + wave, w / strips + 1, fh);
      ctx.restore();
    }
  };

  // ---------------------------------------------------------------- nature & battlefield objects
  P.pine = function (ctx, h = 400) {
    ctx.fillRect(-6, -h * 0.25, 12, h * 0.25);
    const tiers = 6;
    for (let i = 0; i < tiers; i++) {
      const y = -h * 0.18 - (i * h * 0.8) / tiers;
      const w = (h * 0.34 * (tiers - i)) / tiers + 12;
      poly(ctx, [-w, y, 0, y - h * 0.3, w, y]);
    }
  };
  P.tree = function (ctx, h = 380, seed = 1, bare = false) {
    const R0 = NF.rng(seed);
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineCap = 'round';
    const branch = (x, y, a, len, w, d) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      if (d > 0) {
        branch(x2, y2, a - 0.3 - R0() * 0.4, len * 0.72, w * 0.65, d - 1);
        branch(x2, y2, a + 0.3 + R0() * 0.4, len * 0.7, w * 0.65, d - 1);
      } else if (!bare) {
        ctx.beginPath();
        ctx.arc(x2, y2, 18 + R0() * 26, 0, TAU);
        ctx.fill();
      }
    };
    branch(0, 0, -Math.PI / 2 + (R0() - 0.5) * 0.15, h * 0.34, h * 0.05, 5);
    ctx.restore();
  };
  P.palm = function (ctx, h = 500, t = 0, seed = 1) {
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = h * 0.045;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const bend = (NF.hash(seed) - 0.5) * h * 0.4;
    ctx.quadraticCurveTo(bend * 0.2, -h * 0.5, bend, -h);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i - 3.5) * 0.42 + Math.sin(t * 1.4 + i) * 0.05;
      const L = h * (0.32 + 0.1 * NF.hash(seed + i));
      ctx.lineWidth = h * 0.02;
      ctx.beginPath();
      ctx.moveTo(bend, -h);
      const ex = bend + Math.cos(a) * L, ey = -h + Math.sin(a) * L * 0.5 + L * 0.35;
      ctx.quadraticCurveTo(bend + Math.cos(a) * L * 0.5, -h + Math.sin(a) * L * 0.6 - L * 0.1, ex, ey);
      ctx.stroke();
      // frond leaves
      ctx.lineWidth = h * 0.006;
      for (let k = 1; k < 8; k++) {
        const u = k / 8;
        const px = bend + (ex - bend) * u, py = -h + (ey + h) * u - Math.sin(u * Math.PI) * L * 0.2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(a + 1.2) * L * 0.12, py + L * 0.14);
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(a - 1.2) * L * 0.12, py + L * 0.14);
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  P.hedgehog = function (ctx, s = 1) {
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 9 * s;
    ctx.beginPath();
    ctx.moveTo(-60 * s, 0);
    ctx.lineTo(60 * s, -110 * s);
    ctx.moveTo(60 * s, 0);
    ctx.lineTo(-60 * s, -110 * s);
    ctx.moveTo(0, 5 * s);
    ctx.lineTo(0, -120 * s);
    ctx.stroke();
    ctx.restore();
  };
  P.wire = function (ctx, x0, x1, y, o = {}) {
    // barbed-wire fence with posts
    const hgt = o.h || 150;
    ctx.save();
    for (let x = x0; x <= x1; x += o.gap || 220) {
      ctx.fillRect(x - 4, y - hgt, 8, hgt);
    }
    ctx.strokeStyle = o.wire || 'rgba(150,160,170,0.55)';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 5; k++) {
      const yy = y - hgt * (0.15 + k * 0.19);
      ctx.beginPath();
      ctx.moveTo(x0, yy);
      for (let x = x0; x <= x1; x += 40) ctx.lineTo(x, yy + Math.sin(x * 0.05 + k) * 1.5);
      ctx.stroke();
      for (let x = x0; x <= x1; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x - 4, yy - 4);
        ctx.lineTo(x + 4, yy + 4);
        ctx.moveTo(x + 4, yy - 4);
        ctx.lineTo(x - 4, yy + 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  P.watchtower = function (ctx, h = 520) {
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-70, 0);
    ctx.lineTo(-45, -h + 140);
    ctx.moveTo(70, 0);
    ctx.lineTo(45, -h + 140);
    ctx.moveTo(-60, -h * 0.3);
    ctx.lineTo(60, -h * 0.55);
    ctx.moveTo(60, -h * 0.3);
    ctx.lineTo(-60, -h * 0.55);
    ctx.stroke();
    ctx.restore();
    ctx.fillRect(-75, -h + 150, 150, 18);
    ctx.fillRect(-70, -h + 60, 140, 70);
    poly(ctx, [-95, -h + 60, 0, -h, 95, -h + 60]);
  };
  P.campGate = function (ctx, o = {}) {
    // long low gatehouse with central tower and arch (railway passes through)
    const hi = o.hi || 'rgba(200,190,170,0.12)';
    ctx.fillRect(-900, -260, 1800, 260);
    ctx.fillRect(-150, -520, 300, 280);
    poly(ctx, [-190, -520, 0, -610, 190, -520]);
    ctx.fillRect(-60, -700, 120, 100);
    poly(ctx, [-80, -700, 0, -760, 80, -700]);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(-85, 0);
    ctx.lineTo(-85, -210);
    ctx.quadraticCurveTo(0, -300, 85, -210);
    ctx.lineTo(85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = hi;
    for (let i = 0; i < 14; i++) ctx.fillRect(-860 + i * 120, -200, 40, 40);
    ctx.restore();
  };
  P.crater = function (ctx, w = 300) {
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, w * 0.1, 0, Math.PI, TAU);
    ctx.fill();
  };
  P.sandbags = function (ctx, w = 300, rows = 3) {
    for (let r = 0; r < rows; r++) {
      for (let x = -w / 2 + (r % 2) * 25; x < w / 2; x += 50) {
        ctx.beginPath();
        ctx.ellipse(x, -18 - r * 28, 27, 16, 0, 0, TAU);
        ctx.fill();
      }
    }
  };
  P.ruinWall = function (ctx, w, h, seed = 1, o = {}) {
    const R0 = NF.rng(seed);
    const pts = [-w / 2, 0];
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const x = -w / 2 + (w * i) / n;
      pts.push(x, -h * (0.35 + R0() * 0.65));
    }
    pts.push(w / 2, 0);
    poly(ctx, pts);
    // window holes
    if (o.windows !== false) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < Math.floor(w / 90); i++) {
        const x = -w / 2 + 40 + i * 90;
        const top = -h * 0.72 + R0() * 40;
        if (R0() < 0.7) ctx.fillRect(x, top, 38, 60);
        if (R0() < 0.6) ctx.fillRect(x, top + 110, 38, 60);
      }
      ctx.restore();
    }
  };

  // ---------------------------------------------------------------- city skylines & landmarks
  // Each landmark drawn at origin bottom-centre in design units (heights ~ 200-700).
  const LM = (P.landmark = {});
  LM.bigben = (ctx) => {
    ctx.fillRect(-45, -520, 90, 520);
    ctx.fillRect(-55, -600, 110, 90);
    poly(ctx, [-55, -600, 0, -780, 55, -600]);
    ctx.fillRect(-4, -830, 8, 60);
  };
  LM.parliament = (ctx) => {
    ctx.fillRect(-500, -220, 1000, 220);
    for (let i = 0; i < 16; i++) poly(ctx, [-500 + i * 62, -220, -490 + i * 62, -270, -480 + i * 62, -220]);
    ctx.fillRect(-560, -420, 110, 420);
    poly(ctx, [-560, -420, -505, -470, -450, -420]);
  };
  LM.stpauls = (ctx) => {
    ctx.fillRect(-260, -200, 520, 200);
    ctx.fillRect(-120, -320, 240, 120);
    ctx.beginPath();
    ctx.ellipse(0, -320, 125, 150, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillRect(-20, -520, 40, 60);
    poly(ctx, [-12, -520, 0, -580, 12, -520]);
    ctx.fillRect(-250, -330, 60, 130);
    ctx.fillRect(190, -330, 60, 130);
    poly(ctx, [-250, -330, -220, -380, -190, -330]);
    poly(ctx, [190, -330, 220, -380, 250, -330]);
  };
  LM.towerbridge = (ctx) => {
    ctx.fillRect(-300, -420, 90, 420);
    ctx.fillRect(210, -420, 90, 420);
    poly(ctx, [-300, -420, -255, -500, -210, -420]);
    poly(ctx, [210, -420, 255, -500, 300, -420]);
    ctx.fillRect(-210, -360, 420, 22);
    ctx.fillRect(-210, -160, 420, 24);
    ctx.fillRect(-500, -150, 200, 16);
    ctx.fillRect(300, -150, 200, 16);
  };
  LM.eiffel = (ctx) => {
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-190, 0);
    ctx.quadraticCurveTo(-60, -260, -18, -700);
    ctx.lineTo(0, -880);
    ctx.lineTo(18, -700);
    ctx.quadraticCurveTo(60, -260, 190, 0);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let y = -80; y > -700; y -= 40) {
      const w = 190 * Math.pow(1 - y / -760, 1.8);
      ctx.beginPath();
      ctx.moveTo(-w, y);
      ctx.lineTo(w, y - 40);
      ctx.moveTo(w, y);
      ctx.lineTo(-w, y - 40);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillRect(-120, -210, 240, 14);
    ctx.fillRect(-60, -420, 120, 12);
    ctx.beginPath();
    ctx.moveTo(-150, 0);
    ctx.quadraticCurveTo(0, -150, 150, 0);
    ctx.lineTo(120, 0);
    ctx.quadraticCurveTo(0, -120, -120, 0);
    ctx.fill();
  };
  LM.arc = (ctx) => {
    ctx.fillRect(-150, -320, 300, 320);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(-50, 0);
    ctx.lineTo(-50, -170);
    ctx.arc(0, -170, 50, Math.PI, 0);
    ctx.lineTo(50, 0);
    ctx.fill();
    ctx.restore();
    ctx.fillRect(-160, -340, 320, 24);
  };
  LM.notredame = (ctx) => {
    ctx.fillRect(-160, -330, 110, 330);
    ctx.fillRect(50, -330, 110, 330);
    ctx.fillRect(-160, -200, 320, 200);
    ctx.fillRect(-300, -170, 150, 170);
    poly(ctx, [-8, -200, 0, -440, 8, -200]);
  };
  LM.brandenburg = (ctx) => {
    ctx.fillRect(-260, -60, 520, 20);
    for (let i = 0; i < 6; i++) ctx.fillRect(-240 + i * 90, -250, 30, 190);
    ctx.fillRect(-270, -300, 540, 50);
    ctx.fillRect(-120, -340, 240, 40);
    poly(ctx, [-60, -340, -30, -400, 30, -400, 60, -340]);
    ctx.fillRect(-270, -60, 540, 60);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 5; i++) ctx.fillRect(-210 + i * 90, -250, 60, 250);
    ctx.restore();
  };
  LM.reichstag = (ctx, o = {}) => {
    ctx.fillRect(-420, -240, 840, 240);
    ctx.fillRect(-460, -300, 100, 300);
    ctx.fillRect(360, -300, 100, 300);
    ctx.fillRect(-160, -300, 320, 60);
    // gutted dome frame
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) {
      ctx.moveTo(i * 30, -300);
      ctx.quadraticCurveTo(i * 20, -420, 0, -450);
    }
    ctx.moveTo(-130, -330);
    ctx.lineTo(130, -330);
    ctx.moveTo(-100, -390);
    ctx.lineTo(100, -390);
    ctx.stroke();
    ctx.restore();
  };
  LM.gedaechtnis = (ctx) => {
    ctx.fillRect(-60, -520, 120, 520);
    poly(ctx, [-60, -520, -20, -600, 0, -560, 30, -610, 60, -520]);
    ctx.fillRect(-200, -200, 400, 200);
  };
  LM.kremlin = (ctx) => {
    // wall with crenellations + Spasskaya tower with star
    ctx.fillRect(-700, -140, 1400, 140);
    for (let x = -700; x < 700; x += 36) poly(ctx, [x, -140, x + 6, -165, x + 12, -160, x + 18, -165, x + 24, -140]);
    ctx.fillRect(-60, -420, 120, 420);
    ctx.fillRect(-45, -500, 90, 80);
    poly(ctx, [-45, -500, 0, -640, 45, -500]);
    ctx.save();
    ctx.fillStyle = '#b8282a';
    star(ctx, 0, -670, 26, 11);
    ctx.restore();
    ctx.fillRect(400, -300, 90, 300);
    poly(ctx, [400, -300, 445, -410, 490, -300]);
  };
  LM.stbasil = (ctx) => {
    ctx.fillRect(-160, -220, 320, 220);
    const dome = (x, y, r, h) => {
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.quadraticCurveTo(x - r * 1.3, y - h * 0.5, x, y - h);
      ctx.quadraticCurveTo(x + r * 1.3, y - h * 0.5, x + r, y);
      ctx.fill();
      ctx.fillRect(x - 2, y - h - 30, 4, 30);
    };
    ctx.fillRect(-30, -420, 60, 200);
    dome(0, -420, 36, 110);
    ctx.fillRect(-130, -300, 44, 80);
    dome(-108, -300, 30, 80);
    ctx.fillRect(86, -300, 44, 80);
    dome(108, -300, 30, 80);
    dome(-50, -250, 24, 60);
    dome(50, -250, 24, 60);
  };
  LM.admiralty = (ctx) => {
    ctx.fillRect(-500, -160, 1000, 160);
    ctx.fillRect(-90, -300, 180, 140);
    ctx.fillRect(-50, -380, 100, 80);
    poly(ctx, [-12, -380, 0, -720, 12, -380]);
  };
  LM.stisaac = (ctx) => {
    ctx.fillRect(-240, -240, 480, 240);
    ctx.fillRect(-120, -340, 240, 100);
    ctx.beginPath();
    ctx.ellipse(0, -340, 120, 140, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillRect(-18, -530, 36, 60);
  };
  LM.elevator = (ctx) => {
    // Stalingrad grain elevator: tall block with silo drums
    ctx.fillRect(-220, -380, 440, 380);
    ctx.fillRect(-60, -520, 150, 140);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 6; i++) ctx.fillRect(-190 + i * 70, -300 + (i % 2) * 40, 20, 50);
    ctx.fillRect(-30, -480, 40, 30);
    ctx.restore();
  };
  LM.factory = (ctx, seed = 1) => {
    ctx.fillRect(-400, -180, 800, 180);
    for (let i = 0; i < 6; i++) poly(ctx, [-400 + i * 133, -180, -333 + i * 133, -240, -267 + i * 133, -180]);
    ctx.fillRect(-300, -520, 40, 340);
    ctx.fillRect(100, -600, 46, 420);
    ctx.fillRect(250, -470, 36, 290);
  };
  LM.colosseum = (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-420, 0);
    ctx.lineTo(-420, -220);
    ctx.quadraticCurveTo(0, -260, 380, -150);
    ctx.lineTo(420, 0);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) {
      const x = -390 + i * 72, y = -60 - r * 62;
      if (x > 300 && r === 2) continue;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 30);
      ctx.arc(x + 18, y - 30, 18, Math.PI, 0);
      ctx.lineTo(x + 36, y);
      ctx.fill();
    }
    ctx.restore();
  };
  LM.stpeters = (ctx) => {
    ctx.fillRect(-300, -200, 600, 200);
    ctx.fillRect(-110, -330, 220, 130);
    ctx.beginPath();
    ctx.ellipse(0, -330, 115, 160, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillRect(-16, -540, 32, 60);
  };
  LM.acropolis = (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-600, 0);
    ctx.quadraticCurveTo(-400, -200, -250, -230);
    ctx.lineTo(300, -240);
    ctx.quadraticCurveTo(450, -200, 600, 0);
    ctx.fill();
    ctx.fillRect(-180, -290, 360, 50);
    for (let i = 0; i < 9; i++) ctx.fillRect(-170 + i * 42, -380, 18, 90);
    poly(ctx, [-190, -380, 0, -430, 190, -380]);
  };
  LM.hagia = (ctx) => {
    // Hagia Sophia: great dome + four minarets
    ctx.fillRect(-300, -200, 600, 200);
    ctx.fillRect(-180, -280, 360, 80);
    ctx.beginPath();
    ctx.ellipse(0, -280, 170, 120, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillRect(-6, -410, 12, 30);
    [-380, -320, 320, 380].forEach((x) => {
      ctx.fillRect(x - 12, -560, 24, 560);
      poly(ctx, [x - 14, -560, x, -660, x + 14, -560]);
      ctx.fillRect(x - 18, -420, 36, 10);
    });
  };
  LM.bluemosque = (ctx) => {
    ctx.fillRect(-320, -180, 640, 180);
    ctx.beginPath();
    ctx.ellipse(0, -250, 160, 110, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillRect(-160, -250, 320, 72);
    ctx.beginPath();
    ctx.ellipse(-190, -190, 80, 50, 0, Math.PI, TAU);
    ctx.ellipse(190, -190, 80, 50, 0, Math.PI, TAU);
    ctx.fill();
    [-440, -400, 400, 440, -360, 360].forEach((x, i) => {
      const h = i < 4 ? 600 : 520;
      ctx.fillRect(x - 10, -h, 20, h);
      poly(ctx, [x - 12, -h, x, -h - 90, x + 12, -h]);
    });
  };
  LM.galata = (ctx) => {
    ctx.fillRect(-60, -420, 120, 420);
    ctx.fillRect(-70, -440, 140, 30);
    poly(ctx, [-70, -440, 0, -560, 70, -440]);
  };
  LM.ankaraCastle = (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-700, 0);
    ctx.quadraticCurveTo(-300, -260, 0, -280);
    ctx.quadraticCurveTo(300, -260, 700, 0);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      const x = -320 + i * 80;
      ctx.fillRect(x, -380 + Math.abs(i - 4) * 12, 50, 110);
      for (let k = 0; k < 3; k++) ctx.fillRect(x + k * 18, -392 + Math.abs(i - 4) * 12, 12, 14);
    }
  };
  LM.genbaku = (ctx) => {
    // Hiroshima Prefectural Industrial Promotion Hall — skeletal dome
    ctx.fillRect(-300, -220, 600, 220);
    ctx.fillRect(-90, -330, 180, 110);
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, -330, 80, 90, 0, Math.PI, TAU);
    for (let i = -3; i <= 3; i++) {
      ctx.moveTo(i * 24, -330);
      ctx.quadraticCurveTo(i * 18, -400, 0, -420);
    }
    ctx.stroke();
    ctx.restore();
  };
  LM.pagoda = (ctx) => {
    for (let i = 0; i < 5; i++) {
      const y = -i * 90, w = 150 - i * 20;
      ctx.fillRect(-w * 0.55, y - 70, w * 1.1, 70);
      ctx.beginPath();
      ctx.moveTo(-w - 30, y - 60);
      ctx.quadraticCurveTo(0, y - 110, w + 30, y - 60);
      ctx.lineTo(w, y - 80);
      ctx.lineTo(-w, y - 80);
      ctx.fill();
    }
    ctx.fillRect(-4, -560, 8, 110);
  };
  LM.citygate = (ctx) => {
    // Chinese city wall gate tower (Nanjing / Beijing type)
    ctx.fillRect(-700, -200, 1400, 200);
    for (let x = -700; x < 700; x += 40) ctx.fillRect(x, -222, 24, 24);
    ctx.fillRect(-200, -320, 400, 120);
    ctx.beginPath();
    ctx.moveTo(-280, -320);
    ctx.quadraticCurveTo(0, -370, 280, -320);
    ctx.lineTo(200, -360);
    ctx.lineTo(-200, -360);
    ctx.fill();
    ctx.fillRect(-150, -420, 300, 60);
    ctx.beginPath();
    ctx.moveTo(-220, -420);
    ctx.quadraticCurveTo(0, -470, 220, -420);
    ctx.lineTo(150, -460);
    ctx.lineTo(-150, -460);
    ctx.fill();
  };
  LM.parliamentBud = (ctx) => {
    ctx.fillRect(-600, -200, 1200, 200);
    ctx.fillRect(-120, -320, 240, 120);
    ctx.beginPath();
    ctx.ellipse(0, -320, 110, 160, 0, Math.PI, TAU);
    ctx.fill();
    poly(ctx, [-10, -470, 0, -560, 10, -470]);
    for (let i = 0; i < 12; i++) poly(ctx, [-560 + i * 100, -200, -550 + i * 100, -290, -540 + i * 100, -200]);
  };
  LM.hradcany = (ctx) => {
    ctx.fillRect(-600, -180, 1200, 180);
    poly(ctx, [-120, -180, -100, -480, -80, -180]);
    poly(ctx, [-40, -180, -20, -520, 0, -180]);
    ctx.fillRect(40, -380, 90, 200);
    poly(ctx, [40, -380, 85, -470, 130, -380]);
  };
  LM.stephansdom = (ctx) => {
    ctx.fillRect(-300, -220, 600, 220);
    poly(ctx, [-300, -220, 0, -320, 300, -220]);
    poly(ctx, [140, -220, 190, -700, 240, -220]);
  };
  LM.gables = (ctx, seed = 3, n = 6) => {
    n = Math.max(1, Math.min(12, n | 0));
    const R0 = NF.rng(seed);
    let x = -n * 60;
    for (let i = 0; i < n; i++) {
      const w = 80 + R0() * 60, h = 280 + R0() * 120;
      ctx.fillRect(x, -h, w, h);
      poly(ctx, [x, -h, x + w / 2, -h - 60 - R0() * 40, x + w, -h]);
      x += w + 4;
    }
  };
  LM.frauenkirche = (ctx) => {
    ctx.fillRect(-200, -260, 400, 260);
    ctx.beginPath();
    ctx.moveTo(-160, -260);
    ctx.quadraticCurveTo(-150, -470, 0, -500);
    ctx.quadraticCurveTo(150, -470, 160, -260);
    ctx.fill();
    ctx.fillRect(-30, -580, 60, 80);
    [-230, 230].forEach((x) => {
      ctx.fillRect(x - 25, -340, 50, 340);
    });
  };
  LM.customs = (ctx) => {
    ctx.fillRect(-420, -300, 840, 300);
    ctx.fillRect(-80, -520, 160, 220);
    poly(ctx, [-80, -520, 0, -580, 80, -520]);
    ctx.fillRect(-500, -240, 80, 240);
    ctx.fillRect(420, -260, 110, 260);
  };
  LM.cathedralRuin = (ctx) => {
    // Coventry: spire intact, nave walls gutted
    poly(ctx, [-20, -120, 0, -720, 20, -120]);
    ctx.fillRect(-60, -400, 120, 400);
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(120 + i * 90, -260 + (i % 2) * 40, 22, 260 - (i % 2) * 40);
    }
    ctx.fillRect(120, -30, 560, 30);
  };
  LM.laurenskerk = (ctx) => {
    ctx.fillRect(-300, -220, 600, 220);
    ctx.fillRect(-340, -460, 120, 460);
    ctx.fillRect(-330, -520, 100, 60);
  };
  LM.pyramid = (ctx) => {
    poly(ctx, [-420, 0, 0, -380, 420, 0]);
  };
  LM.minaret = (ctx) => {
    ctx.fillRect(-14, -460, 28, 460);
    poly(ctx, [-16, -460, 0, -540, 16, -460]);
    ctx.fillRect(-24, -340, 48, 10);
  };
  LM.crane = (ctx) => {
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-40, 0);
    ctx.lineTo(0, -420);
    ctx.lineTo(40, 0);
    ctx.moveTo(0, -420);
    ctx.lineTo(320, -380);
    ctx.lineTo(-120, -400);
    ctx.moveTo(300, -382);
    ctx.lineTo(300, -220);
    ctx.stroke();
    ctx.restore();
  };
  LM.prudential = (ctx) => {
    ctx.fillRect(-70, -660, 140, 660);
    ctx.fillRect(-120, -300, 240, 300);
    ctx.fillRect(-10, -720, 20, 60);
  };
  LM.domeGeneric = (ctx) => {
    ctx.fillRect(-160, -200, 320, 200);
    ctx.beginPath();
    ctx.ellipse(0, -200, 100, 110, 0, Math.PI, TAU);
    ctx.fill();
  };
  LM.hillsHouses = (ctx, seed = 4) => {
    // Chongqing style: stilt houses up a hill
    const R0 = NF.rng(seed);
    ctx.beginPath();
    ctx.moveTo(-800, 0);
    ctx.quadraticCurveTo(-200, -420, 800, -160);
    ctx.lineTo(800, 0);
    ctx.fill();
    for (let i = 0; i < 26; i++) {
      const x = -700 + i * 58, y = -Math.max(0, 380 - Math.abs(x + 150) * 0.45) - 20;
      ctx.fillRect(x, y - 60 - R0() * 40, 50, 80);
      poly(ctx, [x - 8, y - 60, x + 25, y - 90 - R0() * 20, x + 58, y - 60]);
    }
  };
  LM.harbourHills = (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-1000, 0);
    ctx.bezierCurveTo(-700, -260, -450, -200, -200, -120);
    ctx.bezierCurveTo(100, -60, 400, -320, 1000, -140);
    ctx.lineTo(1000, 0);
    ctx.fill();
  };

  // generic block skyline with windows (lit windows optional)
  P.skyline = function (ctx, o) {
    const { x0 = -500, x1 = NF.W + 500, y = NF.H * 0.7, seed = 1, hmin = 120, hmax = 380, lit = 0, litColor = '#ffc070', gap = 4, roofs = true, ruin = 0 } = o;
    const R0 = NF.rng(seed);
    let x = x0;
    const fill = ctx.fillStyle;
    while (x < x1) {
      const w = 60 + R0() * 120, h = hmin + R0() * (hmax - hmin);
      ctx.fillStyle = fill;
      if (ruin && R0() < ruin) {
        const pts = [x, y];
        const n = 5;
        for (let i = 0; i <= n; i++) pts.push(x + (w * i) / n, y - h * (0.3 + R0() * 0.7));
        pts.push(x + w, y);
        poly(ctx, pts);
      } else {
        ctx.fillRect(x, y - h, w, h);
        if (roofs) {
          const r = R0();
          if (r < 0.3) poly(ctx, [x - 4, y - h, x + w / 2, y - h - 50 - R0() * 30, x + w + 4, y - h]);
          else if (r < 0.45) ctx.fillRect(x + w * 0.3, y - h - 40, w * 0.12, 40);
          else if (r < 0.52) {
            ctx.beginPath();
            ctx.ellipse(x + w / 2, y - h, w * 0.35, w * 0.35, 0, Math.PI, TAU);
            ctx.fill();
          }
        }
        if (lit > 0) {
          ctx.fillStyle = litColor;
          for (let yy = y - h + 20; yy < y - 20; yy += 34) {
            for (let xx = x + 10; xx < x + w - 14; xx += 26) {
              if (R0() < lit) {
                ctx.globalAlpha = 0.35 + R0() * 0.6;
                ctx.fillRect(xx, yy, 10, 14);
              }
            }
          }
          ctx.globalAlpha = 1;
        }
      }
      x += w + gap;
    }
    ctx.fillStyle = fill;
  };
})();
