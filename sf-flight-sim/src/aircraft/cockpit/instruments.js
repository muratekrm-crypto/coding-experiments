// Cockpit instrument drawing (Canvas 2D), driven by the flight state. Aviation units in the cockpit
// (kt, ft, fpm) whatever the UI setting. Static backgrounds are cached; only needles/tapes redraw.
const KT = 1 / 0.514444;
const FT = 1 / 0.3048;
const FPM = FT * 60;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

/** Values the gauges need, extracted once per redraw. */
export function readInstruments(st) {
  const av = st.angularVelocity;
  return {
    ias: num(st.ias, num(st.airspeed)) * KT,
    tas: num(st.airspeed) * KT,
    gs: num(st.groundSpeed) * KT,
    alt: num(st.altitudeMSL, st.position?.y ?? 0) * FT,
    agl: num(st.altitudeAGL) * FT,
    vs: num(st.verticalSpeed, st.velocity?.y ?? 0) * FPM,
    hdg: (num(st.heading) + 360) % 360,
    pitch: num(st.pitch),
    roll: num(st.roll),
    aoa: num(st.aoa),
    slip: num(st.sideslip),
    g: num(st.gForce, 1),
    rpm: clamp(num(st.engineRpm), 0, 1.1),
    throttle: clamp(num(st.throttle), 0, 1),
    ab: clamp(num(st.afterburner), 0, 1),
    flaps: num(st.flapsAngle, num(st.flaps) * 30),
    flaps01: clamp(num(st.flaps), 0, 1),
    gear: clamp(num(st.gearPosition, st.gearDown === false ? 0 : 1), 0, 1),
    turn: av ? -num(av.y) / DEG : 0, // deg/s, + = right
    mach: num(st.mach),
    stall: !!st.stallWarning,
    brake: !!st.parkingBrake,
    speedbrake: clamp(num(st.speedbrake), 0, 1),
    onGround: !!st.onGround,
  };
}

export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  if (typeof document !== 'undefined') return Object.assign(document.createElement('canvas'), { width: w, height: h });
  return null;
}

// ---------------------------------------------------------------------------------------------
// Steam gauges (C172)
// ---------------------------------------------------------------------------------------------

function bezel(g, cx, cy, r) {
  const grad = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.2, cx, cy, r * 1.12);
  grad.addColorStop(0, '#4a4d52');
  grad.addColorStop(1, '#141517');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cy, r * 1.12, 0, TAU);
  g.fill();
  g.fillStyle = '#0c0d0f';
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
}

function ticks(g, cx, cy, r, a0, a1, n, len, w, color = '#e8e8e8') {
  g.strokeStyle = color;
  g.lineWidth = w;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    g.beginPath();
    g.moveTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r);
    g.lineTo(cx + Math.sin(a) * (r - len), cy - Math.cos(a) * (r - len));
    g.stroke();
  }
}

function label(g, text, x, y, size, color = '#e8e8e8', weight = 700) {
  g.fillStyle = color;
  g.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}

function needle(g, cx, cy, a, len, w, color = '#f2f2f2', tail = 0.18) {
  g.save();
  g.translate(cx, cy);
  g.rotate(a);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-w, len * tail);
  g.lineTo(w, len * tail);
  g.lineTo(w * 0.5, -len);
  g.lineTo(-w * 0.5, -len);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = '#222';
  g.beginPath();
  g.arc(cx, cy, w * 1.6, 0, TAU);
  g.fill();
}

const asiAngle = (kt) => {
  // non-linear C172 ASI: 40 kt at ~-150°, 200 kt at +150°
  const k = clamp(kt, 0, 200);
  const t = k < 40 ? (k / 40) * 0.08 : 0.08 + ((k - 40) / 160) * 0.92;
  return (-150 + 300 * t) * DEG;
};

/** Static faces for the six-pack etc. Returns nothing; draws onto g. */
export function drawSteamStatic(g, layout) {
  const { asi, ai, alt, tc, hi, vsi, tach } = layout;
  // ASI
  bezel(g, asi.x, asi.y, asi.r);
  const arc = (k0, k1, color, rr, w) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    g.arc(asi.x, asi.y, rr, asiAngle(k0) - Math.PI / 2, asiAngle(k1) - Math.PI / 2);
    g.stroke();
  };
  arc(33, 85, '#e8e8e8', asi.r * 0.8, asi.r * 0.07);
  arc(48, 129, '#2fae4a', asi.r * 0.88, asi.r * 0.07);
  arc(129, 163, '#e3c21c', asi.r * 0.88, asi.r * 0.07);
  for (let k = 40; k <= 200; k += 10) {
    const a = asiAngle(k);
    const big = k % 20 === 0;
    g.strokeStyle = '#eee';
    g.lineWidth = big ? 2 : 1;
    g.beginPath();
    g.moveTo(asi.x + Math.sin(a) * asi.r * 0.93, asi.y - Math.cos(a) * asi.r * 0.93);
    g.lineTo(asi.x + Math.sin(a) * asi.r * (big ? 0.78 : 0.84), asi.y - Math.cos(a) * asi.r * (big ? 0.78 : 0.84));
    g.stroke();
    if (big && k <= 180) label(g, String(k), asi.x + Math.sin(a) * asi.r * 0.62, asi.y - Math.cos(a) * asi.r * 0.62, asi.r * 0.17);
  }
  const vne = asiAngle(163);
  g.strokeStyle = '#d42a1e';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(asi.x + Math.sin(vne) * asi.r * 0.97, asi.y - Math.cos(vne) * asi.r * 0.97);
  g.lineTo(asi.x + Math.sin(vne) * asi.r * 0.78, asi.y - Math.cos(vne) * asi.r * 0.78);
  g.stroke();
  label(g, 'KNOTS', asi.x, asi.y + asi.r * 0.32, asi.r * 0.12);
  // ALT face
  bezel(g, alt.x, alt.y, alt.r);
  ticks(g, alt.x, alt.y, alt.r * 0.95, 0, TAU * 0.98, 49, alt.r * 0.08, 1);
  ticks(g, alt.x, alt.y, alt.r * 0.95, 0, TAU * 0.9, 9, alt.r * 0.16, 2);
  for (let i = 0; i < 10; i++) label(g, String(i), alt.x + Math.sin((i / 10) * TAU) * alt.r * 0.68, alt.y - Math.cos((i / 10) * TAU) * alt.r * 0.68, alt.r * 0.2);
  g.fillStyle = '#1b1b1b';
  g.fillRect(alt.x + alt.r * 0.28, alt.y - alt.r * 0.1, alt.r * 0.42, alt.r * 0.2);
  label(g, '29.92', alt.x + alt.r * 0.49, alt.y, alt.r * 0.12, '#ddd', 400);
  label(g, 'ALT', alt.x - alt.r * 0.35, alt.y + alt.r * 0.35, alt.r * 0.11);
  // VSI
  bezel(g, vsi.x, vsi.y, vsi.r);
  const vsiA = (fpm) => (-90 + clamp(fpm, -2000, 2000) * 0.0855) * DEG;
  for (let f = -2000; f <= 2000; f += 100) {
    const a = vsiA(f) - Math.PI / 2 + Math.PI / 2;
    const big = f % 500 === 0;
    g.strokeStyle = '#eee';
    g.lineWidth = big ? 2 : 1;
    const ang = a - Math.PI / 2;
    g.beginPath();
    g.moveTo(vsi.x + Math.cos(ang) * vsi.r * 0.93, vsi.y + Math.sin(ang) * vsi.r * 0.93);
    g.lineTo(vsi.x + Math.cos(ang) * vsi.r * (big ? 0.78 : 0.85), vsi.y + Math.sin(ang) * vsi.r * (big ? 0.78 : 0.85));
    g.stroke();
    if (big && f !== 0 && Math.abs(f) !== 2000) label(g, String(Math.abs(f / 100)), vsi.x + Math.cos(ang) * vsi.r * 0.62, vsi.y + Math.sin(ang) * vsi.r * 0.62, vsi.r * 0.17);
  }
  label(g, '0', vsi.x - vsi.r * 0.62, vsi.y, vsi.r * 0.18);
  label(g, 'UP', vsi.x - vsi.r * 0.2, vsi.y - vsi.r * 0.32, vsi.r * 0.11);
  label(g, 'DN', vsi.x - vsi.r * 0.2, vsi.y + vsi.r * 0.32, vsi.r * 0.11);
  label(g, 'VSI', vsi.x + vsi.r * 0.25, vsi.y, vsi.r * 0.1);
  // TC
  bezel(g, tc.x, tc.y, tc.r);
  label(g, 'L', tc.x - tc.r * 0.72, tc.y + tc.r * 0.28, tc.r * 0.15);
  label(g, 'R', tc.x + tc.r * 0.72, tc.y + tc.r * 0.28, tc.r * 0.15);
  label(g, 'TURN COORDINATOR', tc.x, tc.y - tc.r * 0.55, tc.r * 0.09, '#ccc', 400);
  g.fillStyle = '#e8e8e8';
  for (const s of [-1, 1]) {
    const a = s * 20 * DEG;
    g.save();
    g.translate(tc.x, tc.y);
    g.rotate(a);
    g.fillRect(-tc.r * 0.95, -1.5, tc.r * 0.18, 3);
    g.restore();
  }
  g.fillRect(tc.x - tc.r * 0.95, tc.y - 1.5, tc.r * 0.18, 3);
  g.fillRect(tc.x + tc.r * 0.77, tc.y - 1.5, tc.r * 0.18, 3);
  // ball tube
  g.fillStyle = '#d8d4c6';
  g.beginPath();
  g.ellipse(tc.x, tc.y + tc.r * 0.55, tc.r * 0.45, tc.r * 0.12, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#111';
  g.lineWidth = 1.5;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(tc.x + s * tc.r * 0.1, tc.y + tc.r * 0.43);
    g.lineTo(tc.x + s * tc.r * 0.1, tc.y + tc.r * 0.67);
    g.stroke();
  }
  // tach
  bezel(g, tach.x, tach.y, tach.r);
  for (let r = 0; r <= 35; r += 5) {
    const a = (-135 + (r / 35) * 270) * DEG;
    label(g, String(r), tach.x + Math.sin(a) * tach.r * 0.62, tach.y - Math.cos(a) * tach.r * 0.62, tach.r * 0.18);
  }
  ticks(g, tach.x, tach.y, tach.r * 0.95, -135 * DEG, 135 * DEG, 35, tach.r * 0.1, 1);
  g.strokeStyle = '#2fae4a';
  g.lineWidth = tach.r * 0.08;
  g.beginPath();
  g.arc(tach.x, tach.y, tach.r * 0.86, (-135 + (21 / 35) * 270 - 90) * DEG, (-135 + (27 / 35) * 270 - 90) * DEG);
  g.stroke();
  label(g, 'RPM', tach.x, tach.y + tach.r * 0.4, tach.r * 0.13);
  label(g, 'x100', tach.x, tach.y + tach.r * 0.58, tach.r * 0.1, '#bbb', 400);
  void ai;
  void hi;
}

/** Dynamic parts (needles, horizon, compass card). */
export function drawSteamDynamic(g, layout, I) {
  const { asi, ai, alt, tc, hi, vsi, tach } = layout;
  needle(g, asi.x, asi.y, asiAngle(I.ias), asi.r * 0.85, asi.r * 0.05);
  // altimeter: 100s, 1000s, 10000s
  const a100 = ((I.alt % 1000) / 1000) * TAU;
  const a1000 = ((I.alt % 10000) / 10000) * TAU;
  needle(g, alt.x, alt.y, a1000, alt.r * 0.55, alt.r * 0.07);
  needle(g, alt.x, alt.y, a100, alt.r * 0.86, alt.r * 0.04);
  // VSI
  needle(g, vsi.x, vsi.y, (-90 + clamp(I.vs, -2000, 2000) * 0.0855) * DEG, vsi.r * 0.85, vsi.r * 0.05);
  // tach
  needle(g, tach.x, tach.y, (-135 + clamp((I.rpm * 2700) / 100 / 35, 0, 1) * 270) * DEG, tach.r * 0.85, tach.r * 0.05);
  // attitude indicator
  {
    const { x, y, r } = ai;
    g.save();
    g.beginPath();
    g.arc(x, y, r * 1.12, 0, TAU);
    g.fillStyle = '#222';
    g.fill();
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.clip();
    g.translate(x, y);
    g.rotate(-I.roll * DEG);
    const pp = r / 22; // px per degree of pitch
    const off = clamp(I.pitch, -40, 40) * pp;
    g.fillStyle = '#2f6db5';
    g.fillRect(-r * 2, -r * 3 + off, r * 4, r * 3);
    g.fillStyle = '#6b4a2b';
    g.fillRect(-r * 2, off, r * 4, r * 3);
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-r * 2, off);
    g.lineTo(r * 2, off);
    g.stroke();
    g.lineWidth = 1.2;
    for (const p of [-20, -10, 10, 20]) {
      const yy = off - p * pp;
      const w = Math.abs(p) === 10 ? r * 0.28 : r * 0.42;
      g.beginPath();
      g.moveTo(-w, yy);
      g.lineTo(w, yy);
      g.stroke();
    }
    g.restore();
    // bank scale + fixed aircraft symbol
    g.save();
    g.translate(x, y);
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    for (const b of [-60, -30, -20, -10, 0, 10, 20, 30, 60]) {
      const a = b * DEG;
      g.beginPath();
      g.moveTo(Math.sin(a) * r * 0.98, -Math.cos(a) * r * 0.98);
      g.lineTo(Math.sin(a) * r * (Math.abs(b) % 30 === 0 ? 0.82 : 0.88), -Math.cos(a) * r * (Math.abs(b) % 30 === 0 ? 0.82 : 0.88));
      g.stroke();
    }
    g.rotate(-I.roll * DEG);
    g.fillStyle = '#f5f5f5';
    g.beginPath();
    g.moveTo(0, -r * 0.82);
    g.lineTo(-r * 0.06, -r * 0.7);
    g.lineTo(r * 0.06, -r * 0.7);
    g.fill();
    g.restore();
    g.strokeStyle = '#f0a020';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x - r * 0.55, y);
    g.lineTo(x - r * 0.18, y);
    g.lineTo(x - r * 0.1, y + r * 0.1);
    g.moveTo(x + r * 0.55, y);
    g.lineTo(x + r * 0.18, y);
    g.lineTo(x + r * 0.1, y + r * 0.1);
    g.stroke();
    g.fillStyle = '#f0a020';
    g.beginPath();
    g.arc(x, y, 3, 0, TAU);
    g.fill();
  }
  // heading indicator (rotating card)
  {
    const { x, y, r } = hi;
    bezel(g, x, y, r);
    g.save();
    g.translate(x, y);
    g.rotate(-I.hdg * DEG);
    for (let d = 0; d < 360; d += 5) {
      const a = d * DEG;
      const big = d % 30 === 0;
      g.strokeStyle = '#eee';
      g.lineWidth = big ? 2 : 1;
      g.beginPath();
      g.moveTo(Math.sin(a) * r * 0.95, -Math.cos(a) * r * 0.95);
      g.lineTo(Math.sin(a) * r * (d % 10 === 0 ? 0.8 : 0.87), -Math.cos(a) * r * (d % 10 === 0 ? 0.8 : 0.87));
      g.stroke();
      if (big) {
        const txt = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d] ?? String(d / 10);
        g.save();
        g.rotate(a);
        label(g, txt, 0, -r * 0.62, r * 0.17);
        g.restore();
      }
    }
    g.restore();
    g.strokeStyle = '#f0a020';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, y - r * 0.5);
    g.lineTo(x, y + r * 0.35);
    g.moveTo(x - r * 0.25, y - r * 0.05);
    g.lineTo(x + r * 0.25, y - r * 0.05);
    g.moveTo(x - r * 0.12, y + r * 0.3);
    g.lineTo(x + r * 0.12, y + r * 0.3);
    g.stroke();
    g.fillStyle = '#f0a020';
    g.beginPath();
    g.moveTo(x, y - r);
    g.lineTo(x - r * 0.07, y - r * 0.86);
    g.lineTo(x + r * 0.07, y - r * 0.86);
    g.fill();
  }
  // turn coordinator: little aircraft banks with the turn rate (standard rate = 3°/s → 20°)
  {
    const { x, y, r } = tc;
    g.save();
    g.translate(x, y);
    g.rotate(clamp(I.turn / 3, -1.6, 1.6) * 20 * DEG);
    g.fillStyle = '#f2f2f2';
    g.fillRect(-r * 0.75, -3, r * 1.5, 6);
    g.beginPath();
    g.arc(0, 0, r * 0.1, 0, TAU);
    g.fill();
    g.fillRect(-2, -r * 0.25, 4, r * 0.2);
    g.restore();
    const ball = clamp(-I.slip / 8, -1, 1) * r * 0.32;
    g.fillStyle = '#111';
    g.beginPath();
    g.arc(x + ball, y + r * 0.55, r * 0.09, 0, TAU);
    g.fill();
  }
}

// ---------------------------------------------------------------------------------------------
// Glass displays (737): PFD, ND, EICAS
// ---------------------------------------------------------------------------------------------

function screenFrame(g, x, y, w, h) {
  g.fillStyle = '#050607';
  g.fillRect(x, y, w, h);
}

export function drawPFD(g, x, y, w, h, I) {
  screenFrame(g, x, y, w, h);
  const cx = x + w * 0.5;
  const cy = y + h * 0.46;
  const R = w * 0.3;
  g.save();
  g.beginPath();
  g.rect(cx - R, cy - R, R * 2, R * 2);
  g.clip();
  g.translate(cx, cy);
  g.rotate(-I.roll * DEG);
  const pp = R / 25;
  const off = clamp(I.pitch, -60, 60) * pp;
  g.fillStyle = '#1d6fd1';
  g.fillRect(-R * 3, -R * 4 + off, R * 6, R * 4);
  g.fillStyle = '#8a5a2b';
  g.fillRect(-R * 3, off, R * 6, R * 4);
  g.strokeStyle = '#fff';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(-R * 3, off);
  g.lineTo(R * 3, off);
  g.stroke();
  g.lineWidth = 1;
  for (let p = -30; p <= 30; p += 2.5) {
    if (p === 0) continue;
    const yy = off - p * pp;
    const ww = p % 10 === 0 ? R * 0.35 : p % 5 === 0 ? R * 0.18 : R * 0.08;
    g.beginPath();
    g.moveTo(-ww, yy);
    g.lineTo(ww, yy);
    g.stroke();
    if (p % 10 === 0) label(g, String(Math.abs(p)), -ww - 9, yy, 9, '#fff');
  }
  g.restore();
  // aircraft symbol
  g.strokeStyle = '#000';
  g.fillStyle = '#f7f7f7';
  g.lineWidth = 1;
  for (const s of [-1, 1]) {
    g.fillRect(cx + s * R * 0.62 - (s > 0 ? 0 : R * 0.28), cy - 2, R * 0.28, 5);
  }
  g.fillRect(cx - 3, cy - 3, 6, 6);
  // speed tape
  const tapeW = w * 0.14;
  const sx = x + w * 0.03;
  g.fillStyle = '#3b3f45';
  g.fillRect(sx, cy - R, tapeW, R * 2);
  const ppk = (R * 2) / 80;
  g.save();
  g.beginPath();
  g.rect(sx, cy - R, tapeW, R * 2);
  g.clip();
  for (let k = Math.floor((I.ias - 45) / 10) * 10; k <= I.ias + 45; k += 10) {
    if (k < 0) continue;
    const yy = cy - (k - I.ias) * ppk;
    g.fillStyle = '#fff';
    g.fillRect(sx + tapeW - 8, yy - 0.5, 8, 1);
    if (k % 20 === 0) label(g, String(k), sx + tapeW * 0.45, yy, 10, '#fff');
  }
  g.restore();
  g.fillStyle = '#000';
  g.fillRect(sx, cy - 9, tapeW, 18);
  g.strokeStyle = '#fff';
  g.strokeRect(sx, cy - 9, tapeW, 18);
  label(g, String(Math.round(I.ias)), sx + tapeW / 2, cy, 12, '#fff');
  // altitude tape
  const ax = x + w * 0.83;
  g.fillStyle = '#3b3f45';
  g.fillRect(ax, cy - R, tapeW, R * 2);
  const ppf = (R * 2) / 800;
  g.save();
  g.beginPath();
  g.rect(ax, cy - R, tapeW, R * 2);
  g.clip();
  for (let a = Math.floor((I.alt - 450) / 100) * 100; a <= I.alt + 450; a += 100) {
    const yy = cy - (a - I.alt) * ppf;
    g.fillStyle = '#fff';
    g.fillRect(ax, yy - 0.5, 7, 1);
    if (a % 200 === 0) label(g, String(a), ax + tapeW * 0.58, yy, 9, '#fff');
  }
  g.restore();
  g.fillStyle = '#000';
  g.fillRect(ax, cy - 9, tapeW, 18);
  g.strokeRect(ax, cy - 9, tapeW, 18);
  label(g, String(Math.round(I.alt / 10) * 10), ax + tapeW / 2, cy, 11, '#fff');
  // heading
  label(g, `${String(Math.round(I.hdg) % 360).padStart(3, '0')}`, cx, y + h * 0.93, 12, '#fff');
  label(g, 'MAG', cx - 34, y + h * 0.93, 8, '#2fdc5a');
  // flight mode annunciators
  label(g, 'SPD', x + w * 0.3, y + h * 0.05, 9, '#2fdc5a');
  label(g, 'LNAV', x + w * 0.5, y + h * 0.05, 9, '#2fdc5a');
  label(g, 'VNAV PTH', x + w * 0.72, y + h * 0.05, 9, '#2fdc5a');
  // vertical speed
  label(g, `${Math.round(I.vs / 50) * 50}`, x + w * 0.965, cy + R * 0.9, 8, '#fff');
}

export function drawND(g, x, y, w, h, I) {
  screenFrame(g, x, y, w, h);
  const cx = x + w / 2;
  const cy = y + h * 0.78;
  const R = h * 0.62;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.strokeStyle = '#f0f0f0';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(cx, cy, R, Math.PI * 1.15, Math.PI * 1.85);
  g.stroke();
  for (let d = 0; d < 360; d += 5) {
    const rel = (((d - I.hdg + 540) % 360) - 180) * DEG;
    if (Math.abs(rel) > 0.6) continue;
    const ang = rel - Math.PI / 2;
    const l = d % 10 === 0 ? 8 : 4;
    g.beginPath();
    g.moveTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
    g.lineTo(cx + Math.cos(ang) * (R - l), cy + Math.sin(ang) * (R - l));
    g.stroke();
    if (d % 30 === 0) label(g, String(d / 10), cx + Math.cos(ang) * (R - 16), cy + Math.sin(ang) * (R - 16), 10, '#f0f0f0');
  }
  // range ring + own ship
  g.setLineDash([3, 4]);
  g.beginPath();
  g.arc(cx, cy, R * 0.5, Math.PI * 1.15, Math.PI * 1.85);
  g.stroke();
  g.setLineDash([]);
  g.strokeStyle = '#f0f0f0';
  g.beginPath();
  g.moveTo(cx, cy - 10);
  g.lineTo(cx - 7, cy + 6);
  g.lineTo(cx + 7, cy + 6);
  g.closePath();
  g.stroke();
  // magenta route line ahead
  g.strokeStyle = '#e052e8';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(cx, cy - 12);
  g.lineTo(cx + Math.sin(-I.hdg * DEG * 0.0) * 0, cy - R * 0.95);
  g.stroke();
  g.restore();
  label(g, `GS ${Math.round(I.gs)}`, x + w * 0.14, y + h * 0.06, 10, '#fff');
  label(g, `TAS ${Math.round(I.tas)}`, x + w * 0.38, y + h * 0.06, 10, '#fff');
  label(g, `HDG ${String(Math.round(I.hdg) % 360).padStart(3, '0')}`, x + w * 0.5, y + h * 0.16, 11, '#fff');
  label(g, 'SFO', x + w * 0.86, y + h * 0.06, 10, '#e052e8');
}

export function drawEICAS(g, x, y, w, h, I) {
  screenFrame(g, x, y, w, h);
  const r = w * 0.15;
  for (const [k, cx] of [[0, x + w * 0.28], [1, x + w * 0.72]]) {
    const cy = y + h * 0.27;
    const n1 = clamp(I.rpm * 100, 0, 110);
    g.strokeStyle = '#ddd';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, r, Math.PI * 0.8, Math.PI * 2.2);
    g.stroke();
    g.fillStyle = 'rgba(200,200,200,0.35)';
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, r * 0.95, Math.PI * 0.8, Math.PI * 0.8 + (n1 / 110) * Math.PI * 1.4);
    g.closePath();
    g.fill();
    const a = Math.PI * 0.8 + (n1 / 110) * Math.PI * 1.4;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.stroke();
    g.fillStyle = '#000';
    g.fillRect(cx - r * 0.1, cy - r * 0.62, r * 1.05, r * 0.42);
    g.strokeStyle = '#fff';
    g.strokeRect(cx - r * 0.1, cy - r * 0.62, r * 1.05, r * 0.42);
    label(g, n1.toFixed(1), cx + r * 0.42, cy - r * 0.41, 11, '#fff');
    // EGT
    const cy2 = y + h * 0.62;
    const egt = 400 + I.rpm * 450;
    g.strokeStyle = '#ddd';
    g.beginPath();
    g.arc(cx, cy2, r * 0.8, Math.PI * 0.8, Math.PI * 2.2);
    g.stroke();
    const a2 = Math.PI * 0.8 + ((egt - 200) / 800) * Math.PI * 1.4;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.moveTo(cx, cy2);
    g.lineTo(cx + Math.cos(a2) * r * 0.8, cy2 + Math.sin(a2) * r * 0.8);
    g.stroke();
    label(g, String(Math.round(egt)), cx + r * 0.4, cy2 - r * 0.45, 10, '#fff');
    void k;
  }
  label(g, 'N1', x + w / 2, y + h * 0.27, 11, '#2fd6e0');
  label(g, 'EGT', x + w / 2, y + h * 0.62, 11, '#2fd6e0');
  // gear + flaps annunciators
  const gear = I.gear > 0.99 ? 'DOWN' : I.gear < 0.01 ? 'UP' : 'TRANSIT';
  const gc = I.gear > 0.99 ? '#2fdc5a' : I.gear < 0.01 ? '#666' : '#f0b429';
  label(g, `GEAR ${gear}`, x + w * 0.5, y + h * 0.86, 11, gc);
  label(g, `FLAPS ${Math.round(I.flaps)}`, x + w * 0.5, y + h * 0.95, 11, I.flaps > 0.5 ? '#2fdc5a' : '#666');
}

// ---------------------------------------------------------------------------------------------
// Fighter HUD + DDI (F/A-18)
// ---------------------------------------------------------------------------------------------

/**
 * Collimated HUD symbology. pxPerRad maps angles from the boresight to canvas pixels (the HUD glass
 * subtends a known angle from the eye), so the horizon line overlays the real horizon.
 */
export function drawHUD(g, W, H, I, pxPerRad, boresightY = 0.42) {
  g.clearRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H * boresightY;
  const green = 'rgba(90,255,130,1)';
  g.strokeStyle = green;
  g.fillStyle = green;
  g.lineWidth = 3.5;
  g.lineJoin = 'round';
  g.font = '700 24px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // pitch ladder (rotates with roll, offset with pitch)
  g.save();
  g.beginPath();
  g.rect(W * 0.12, H * 0.08, W * 0.76, H * 0.8);
  g.clip();
  g.translate(cx, cy);
  g.rotate(-I.roll * DEG);
  const p0 = I.pitch * DEG;
  for (let p = -90; p <= 90; p += 5) {
    const yy = (p0 - p * DEG) * pxPerRad;
    if (Math.abs(yy) > H) continue;
    const w = p === 0 ? W * 0.42 : W * 0.16;
    const gap = p === 0 ? W * 0.05 : W * 0.06;
    g.setLineDash(p < 0 ? [8, 6] : []);
    g.beginPath();
    g.moveTo(-gap - w, yy);
    g.lineTo(-gap, yy);
    g.moveTo(gap, yy);
    g.lineTo(gap + w, yy);
    if (p !== 0) {
      const tick = p > 0 ? 10 : -10;
      g.moveTo(-gap - w, yy);
      g.lineTo(-gap - w, yy + tick);
      g.moveTo(gap + w, yy);
      g.lineTo(gap + w, yy + tick);
    }
    g.stroke();
    g.setLineDash([]);
    if (p !== 0) {
      g.fillText(String(Math.abs(p)), -gap - w - 20, yy);
      g.fillText(String(Math.abs(p)), gap + w + 20, yy);
    }
  }
  g.restore();
  // waterline / boresight
  g.beginPath();
  g.moveTo(cx - 28, cy);
  g.lineTo(cx - 12, cy);
  g.lineTo(cx - 6, cy + 8);
  g.lineTo(cx, cy);
  g.lineTo(cx + 6, cy + 8);
  g.lineTo(cx + 12, cy);
  g.lineTo(cx + 28, cy);
  g.stroke();
  // velocity vector (flight path marker) offset by AoA
  const vy = cy + clamp(I.aoa, -10, 25) * DEG * pxPerRad;
  g.beginPath();
  g.arc(cx, vy, 9, 0, TAU);
  g.moveTo(cx - 9, vy);
  g.lineTo(cx - 22, vy);
  g.moveTo(cx + 9, vy);
  g.lineTo(cx + 22, vy);
  g.moveTo(cx, vy - 9);
  g.lineTo(cx, vy - 18);
  g.stroke();
  // heading tape (top)
  g.save();
  g.beginPath();
  g.rect(W * 0.25, H * 0.02, W * 0.5, 40);
  g.clip();
  const ppd = pxPerRad * DEG * 2;
  for (let d = Math.floor(I.hdg / 5) * 5 - 30; d <= I.hdg + 30; d += 5) {
    const xx = cx + (d - I.hdg) * ppd;
    g.beginPath();
    g.moveTo(xx, H * 0.02 + 30);
    g.lineTo(xx, H * 0.02 + (d % 10 === 0 ? 18 : 24));
    g.stroke();
    if (d % 10 === 0) g.fillText(String(((d % 360) + 360) % 360 / 10 | 0).padStart(2, '0'), xx, H * 0.02 + 8);
  }
  g.restore();
  g.beginPath();
  g.moveTo(cx, H * 0.02 + 32);
  g.lineTo(cx - 6, H * 0.02 + 42);
  g.lineTo(cx + 6, H * 0.02 + 42);
  g.closePath();
  g.stroke();
  // airspeed and altitude boxes
  g.strokeRect(W * 0.06, cy - 20, 92, 40);
  g.fillText(String(Math.round(I.ias)), W * 0.06 + 46, cy);
  g.strokeRect(W * 0.94 - 104, cy - 20, 104, 40);
  g.fillText(String(Math.round(I.alt / 10) * 10), W * 0.94 - 52, cy);
  // AoA, Mach, G
  g.textAlign = 'left';
  g.font = '700 22px Arial, sans-serif';
  g.fillText(`α ${I.aoa.toFixed(1)}`, W * 0.08, cy + 50);
  g.fillText(`M ${I.mach.toFixed(2)}`, W * 0.08, cy + 74);
  g.fillText(`G ${I.g.toFixed(1)}`, W * 0.08, cy + 98);
  g.textAlign = 'right';
  g.fillText(`${Math.round(I.vs)}`, W * 0.92, cy + 50);
  if (I.gear > 0.5) g.fillText('GEAR', W * 0.92, cy + 74);
  if (I.ab > 0.05) g.fillText('AB', W * 0.92, cy + 98);
  g.textAlign = 'center';
}

export function drawDDI(g, x, y, w, h, I, page) {
  g.fillStyle = '#020403';
  g.fillRect(x, y, w, h);
  const green = '#48f07a';
  g.strokeStyle = green;
  g.fillStyle = green;
  g.lineWidth = 1.5;
  // push-buttons around the bezel
  g.fillStyle = '#2a2d2f';
  for (let i = 0; i < 5; i++) {
    g.fillRect(x + w * (0.14 + i * 0.18) - 7, y - 10, 14, 7);
    g.fillRect(x + w * (0.14 + i * 0.18) - 7, y + h + 3, 14, 7);
    g.fillRect(x - 10, y + h * (0.14 + i * 0.18) - 7, 7, 14);
    g.fillRect(x + w + 3, y + h * (0.14 + i * 0.18) - 7, 7, 14);
  }
  g.fillStyle = green;
  if (page === 'eng') {
    label(g, 'ENG', x + w / 2, y + 14, 12, green);
    for (const [k, xx] of [[0, x + w * 0.3], [1, x + w * 0.7]]) {
      const rpm = Math.round(I.rpm * 100);
      label(g, `RPM ${rpm}`, xx, y + h * 0.3, 12, green);
      label(g, `EGT ${Math.round(420 + I.rpm * 380 + I.ab * 200)}`, xx, y + h * 0.45, 12, green);
      label(g, `NOZ ${Math.round(I.ab > 0 ? 40 + I.ab * 60 : 10 + I.rpm * 15)}`, xx, y + h * 0.6, 12, green);
      g.strokeRect(xx - w * 0.06, y + h * 0.7, w * 0.12, h * 0.2);
      g.fillRect(xx - w * 0.06, y + h * 0.9 - h * 0.2 * I.throttle, w * 0.12, h * 0.2 * I.throttle);
      void k;
    }
  } else {
    // attitude/ADI page
    const cx = x + w / 2;
    const cy = y + h / 2;
    const R = Math.min(w, h) * 0.38;
    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, TAU);
    g.clip();
    g.translate(cx, cy);
    g.rotate(-I.roll * DEG);
    const off = clamp(I.pitch, -60, 60) * (R / 30);
    g.fillStyle = '#0d3a18';
    g.fillRect(-R * 2, off, R * 4, R * 3);
    g.strokeStyle = green;
    g.beginPath();
    g.moveTo(-R * 2, off);
    g.lineTo(R * 2, off);
    g.stroke();
    g.restore();
    g.strokeStyle = green;
    g.beginPath();
    g.arc(cx, cy, R, 0, TAU);
    g.stroke();
    g.beginPath();
    g.moveTo(cx - R * 0.4, cy);
    g.lineTo(cx - R * 0.12, cy);
    g.moveTo(cx + R * 0.12, cy);
    g.lineTo(cx + R * 0.4, cy);
    g.stroke();
    label(g, 'ADI', x + w / 2, y + 14, 12, green);
    label(g, `${Math.round(I.ias)}`, x + w * 0.12, cy, 12, green);
    label(g, `${Math.round(I.alt)}`, x + w * 0.86, cy, 12, green);
    label(g, `${String(Math.round(I.hdg) % 360).padStart(3, '0')}`, cx, y + h - 14, 12, green);
  }
}
