// Engine / systems panel (Canvas 2D). Two forms:
//   drawEnginePanel  — 204 × 184 base px card: RPM or N1 gauges (+ afterburner), throttle, flaps,
//                      gear (3 green / red in transit), trim, G, AoA, brake / park / speedbrake chips
//   drawEngineStrip  — one-line strip for phones (width × 40)
export const ENG_W = 204;
export const ENG_H = 200;

const RAD = Math.PI / 180;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans", "Liberation Sans", Arial, sans-serif';
const fontCache = new Map();
const font = (px, w = 700) => {
  const key = px * 10000 + w;
  let f = fontCache.get(key);
  if (!f) fontCache.set(key, (f = `${w} ${px}px ${FONT}`));
  return f;
};
const C = {
  white: '#f4f7fb',
  dim: 'rgba(244,247,251,0.6)',
  faint: 'rgba(244,247,251,0.18)',
  green: '#3ee08b',
  amber: '#ffb547',
  red: '#ff5046',
  cyan: '#5fd3ff',
  orange: '#ff6a3d',
  flame: '#ff8a2b',
};

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Arc gauge: value 0..1 over a 240° sweep; green band [g0, g1]; red line at `redline`. */
function arcGauge(g, cx, cy, r, value, { label, text, g0 = 0.78, g1 = 1, redline = 1, over = 0, warn = false }) {
  const a0 = 150 * RAD;
  const sweep = 240 * RAD;
  const at = (f) => a0 + sweep * f;
  g.lineCap = 'butt';
  g.lineWidth = 5;
  g.strokeStyle = C.faint;
  g.beginPath();
  g.arc(cx, cy, r, at(0), at(1));
  g.stroke();
  g.strokeStyle = 'rgba(62,224,139,0.55)';
  g.beginPath();
  g.arc(cx, cy, r, at(g0), at(g1));
  g.stroke();
  // value arc
  const v = Math.max(0, Math.min(1, value));
  g.strokeStyle = warn ? C.red : C.white;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(cx, cy, r, at(0), at(v));
  g.stroke();
  if (over > 0) {
    g.strokeStyle = C.flame;
    g.lineWidth = 7;
    g.beginPath();
    g.arc(cx, cy, r + 1, at(1), at(1) + sweep * 0.12 * over);
    g.stroke();
  }
  // redline tick
  g.strokeStyle = C.red;
  g.lineWidth = 2;
  const ar = at(redline);
  g.beginPath();
  g.moveTo(cx + Math.cos(ar) * (r - 6), cy + Math.sin(ar) * (r - 6));
  g.lineTo(cx + Math.cos(ar) * (r + 5), cy + Math.sin(ar) * (r + 5));
  g.stroke();
  // needle
  const an = at(v);
  g.strokeStyle = C.white;
  g.lineWidth = 2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(an) * (r - 7), cy + Math.sin(an) * (r - 7));
  g.stroke();
  g.fillStyle = C.white;
  g.beginPath();
  g.arc(cx, cy, 2.6, 0, Math.PI * 2);
  g.fill();
  // value inside the open bottom of the arc, label under it
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = font(r > 30 ? 15 : 13.5, 800);
  g.fillStyle = warn ? C.red : C.white;
  g.fillText(text, cx, cy + r * 0.66);
  g.font = font(9, 800);
  g.fillStyle = C.cyan;
  g.fillText(label, cx, cy + r * 0.66 + 14);
}

function label(g, text, x, y, color = C.dim) {
  g.font = font(9.5, 800);
  g.fillStyle = color;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}

function chip(g, text, x, y, color, filled) {
  g.font = font(9, 850);
  const w = g.measureText(text).width + 10;
  rr(g, x, y - 8, w, 16, 4);
  if (filled) {
    g.fillStyle = color;
    g.fill();
    g.fillStyle = '#0b0f15';
  } else {
    g.strokeStyle = color;
    g.lineWidth = 1.2;
    g.stroke();
    g.fillStyle = color;
  }
  g.textAlign = 'left';
  g.fillText(text, x + 5, y + 0.5);
  return w;
}

function gearLights(g, x, y, e, size = 12, gap = 5) {
  const inTransit = e.gearPos > 0.02 && e.gearPos < 0.98;
  const down = e.gearPos >= 0.98;
  for (let i = 0; i < 3; i++) {
    const cx = x + i * (size + gap) + size / 2;
    rr(g, cx - size / 2, y - size / 2, size, size, 3);
    if (!e.retractable || down) {
      g.fillStyle = C.green;
      g.fill();
    } else if (inTransit) {
      g.fillStyle = C.red;
      g.fill();
    } else {
      g.strokeStyle = 'rgba(255,255,255,0.28)';
      g.lineWidth = 1.2;
      g.stroke();
    }
  }
  return 3 * size + 2 * gap;
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {object} e engine/systems data (see hud/index.js makeEngineData())
 * @param {number} k scale
 */
export function drawEnginePanel(g, e, k) {
  g.clearRect(0, 0, ENG_W * k, ENG_H * k);
  g.save();
  g.scale(k, k);
  g.textBaseline = 'middle';

  // header
  g.font = font(11, 850);
  g.fillStyle = C.white;
  g.textAlign = 'left';
  g.fillText(e.short, 12, 14);
  g.font = font(9, 750);
  g.fillStyle = C.dim;
  g.textAlign = 'right';
  g.fillText(e.engineLabel, ENG_W - 12, 14);
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(12, 25, ENG_W - 24, 1);

  // gauges
  if (e.engine === 'jet') {
    const n = Math.min(2, Math.max(1, e.engineCount));
    const xs = n === 2 ? [44, 110] : [76];
    for (const x of xs) {
      arcGauge(g, x, 60, 27, e.n1 / 105, {
        label: 'N1',
        text: e.n1.toFixed(1),
        g0: 0.2,
        g1: 0.95,
        redline: 100 / 105,
        over: e.afterburner,
      });
    }
    if (e.hasAB && e.afterburner > 0.02) chip(g, 'A/B', 62, 14, C.flame, true);
  } else {
    arcGauge(g, 72, 62, 32, e.rpm / (e.maxRpm * 1.08), {
      label: 'RPM',
      text: String(Math.round(e.rpm / 10) * 10),
      g0: (e.maxRpm * 0.78) / (e.maxRpm * 1.08),
      g1: e.maxRpm / (e.maxRpm * 1.08),
      redline: 1 / 1.08,
      warn: e.rpm > e.maxRpm * 1.02,
    });
  }

  // throttle lever
  const tx = 164;
  const ty = 42;
  const th = 56;
  rr(g, tx, ty, 14, th, 5);
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fill();
  const tf = Math.max(0, Math.min(1, e.throttle));
  rr(g, tx, ty + th * (1 - tf), 14, th * tf, 5);
  const grad = g.createLinearGradient(0, ty + th, 0, ty);
  grad.addColorStop(0, 'rgba(192,54,44,0.9)');
  grad.addColorStop(1, e.afterburner > 0.02 ? C.flame : 'rgba(255,120,90,0.9)');
  g.fillStyle = grad;
  g.fill();
  g.font = font(9, 800);
  g.textAlign = 'center';
  g.fillStyle = C.dim;
  g.fillText('THR', tx + 7, ty - 8);
  g.font = font(11, 800);
  g.fillStyle = C.white;
  g.fillText(`${Math.round(tf * 100)}%`, tx + 7, ty + th + 12);

  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(12, 118, ENG_W - 24, 1);

  // flaps
  let y = 131;
  label(g, 'FLAPS', 12, y);
  const n = Math.max(1, e.flapDetents.length - 1);
  const segW = Math.min(18, 96 / n - 3);
  for (let i = 1; i <= n; i++) {
    const x = 60 + (i - 1) * (segW + 3);
    rr(g, x, y - 5, segW, 10, 2.5);
    const fill = Math.max(0, Math.min(1, e.flapsFrac * n - (i - 1)));
    g.fillStyle = 'rgba(255,255,255,0.1)';
    g.fill();
    if (fill > 0) {
      rr(g, x, y - 5, segW * fill, 10, 2.5);
      g.fillStyle = C.cyan;
      g.fill();
    }
  }
  g.font = font(11, 800);
  g.fillStyle = C.white;
  g.textAlign = 'right';
  g.fillText(`${Math.round(e.flapsAngle)}°`, ENG_W - 12, y);

  // gear
  y = 149;
  label(g, 'GEAR', 12, y);
  gearLights(g, 60, y, e);
  g.font = font(9.5, 800);
  g.textAlign = 'right';
  if (!e.retractable) {
    g.fillStyle = C.dim;
    g.fillText('FIXED', ENG_W - 12, y);
  } else {
    const transit = e.gearPos > 0.02 && e.gearPos < 0.98;
    g.fillStyle = transit ? C.red : e.gearPos >= 0.98 ? C.green : C.dim;
    g.fillText(transit ? 'TRANSIT' : e.gearPos >= 0.98 ? 'DOWN' : 'UP', ENG_W - 12, y);
  }

  // trim + G + AoA
  y = 167;
  label(g, 'TRIM', 12, y);
  const trx = 60;
  g.fillStyle = 'rgba(255,255,255,0.14)';
  g.fillRect(trx, y - 1, 40, 2);
  g.fillRect(trx + 19.5, y - 5, 1, 10);
  const tp = trx + 20 + Math.max(-1, Math.min(1, e.trim)) * 18;
  g.fillStyle = C.cyan;
  g.beginPath();
  g.moveTo(tp, y - 5);
  g.lineTo(tp + 4, y + 3);
  g.lineTo(tp - 4, y + 3);
  g.closePath();
  g.fill();
  g.font = font(10.5, 800);
  g.textAlign = 'left';
  g.fillStyle = e.gWarn ? C.amber : C.white;
  g.fillText(`G ${e.g.toFixed(1)}`, 110, y);
  g.fillStyle = e.aoaWarn ? C.red : C.white;
  g.textAlign = 'right';
  g.fillText(`AoA ${Math.round(e.aoa)}°`, ENG_W - 12, y);

  // status chips (top-right of the header when something is engaged)
  y = 186;
  let x = 12;
  if (e.parking) x += chip(g, 'PARK BRK', x, y, C.red, true) + 5;
  else if (e.brake > 0.05) x += chip(g, 'BRAKES', x, y, C.amber, true) + 5;
  if (e.hasSpeedbrake && e.speedbrake > 0.02) x += chip(g, 'SPD BRK', x, y, C.cyan, true) + 5;
  if (e.lights) x += chip(g, 'LIGHTS', x, y, 'rgba(255,255,255,0.5)', false) + 5;
  if (x === 12) {
    g.font = font(9, 700);
    g.fillStyle = 'rgba(244,247,251,0.35)';
    g.textAlign = 'left';
    g.fillText(e.assist ? 'ASSIST' : 'MANUAL', 12, y);
  }
  g.restore();
}

/** Compact one-row strip (phones): items in order of importance, dropped when they don't fit. */
export function drawEngineStrip(g, e, w, h) {
  g.clearRect(0, 0, w, h);
  g.textBaseline = 'middle';
  const cy = h / 2;
  let x = 10;
  const measure = (k, v) => {
    g.font = font(9, 800);
    const a = g.measureText(k).width + 4;
    g.font = font(12, 800);
    return a + g.measureText(v).width + 12;
  };
  const item = (k, v, color = C.white) => {
    if (x + measure(k, v) > w - 4) return false;
    g.font = font(9, 800);
    g.fillStyle = C.dim;
    g.textAlign = 'left';
    g.fillText(k, x, cy);
    x += g.measureText(k).width + 4;
    g.font = font(12, 800);
    g.fillStyle = color;
    g.fillText(v, x, cy);
    x += g.measureText(v).width + 12;
    return true;
  };
  if (e.engine === 'jet') item('N1', `${e.n1.toFixed(0)}%`, e.afterburner > 0.02 ? C.flame : C.white);
  else item('RPM', String(Math.round(e.rpm / 10) * 10));
  item('THR', `${Math.round(e.throttle * 100)}%`);
  if (e.retractable) {
    g.font = font(9, 800);
    const gw = g.measureText('GEAR').width + 5 + 33 + 12;
    if (x + gw <= w - 4) {
      g.fillStyle = C.dim;
      g.textAlign = 'left';
      g.fillText('GEAR', x, cy);
      x += g.measureText('GEAR').width + 5;
      x += gearLights(g, x, cy, e, 9, 3) + 12;
    }
  }
  item('FLAPS', `${Math.round(e.flapsAngle)}°`);
  if (x < w - 50) {
    if (e.parking) chip(g, 'PARK', x, cy, C.red, true);
    else if (e.brake > 0.05) chip(g, 'BRK', x, cy, C.amber, true);
    else if (e.hasSpeedbrake && e.speedbrake > 0.02) chip(g, 'SPD BRK', x, cy, C.cyan, true);
  }
}
