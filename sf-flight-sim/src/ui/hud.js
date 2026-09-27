// MSFS-style glass PFD HUD: speed/altitude tapes, attitude indicator, heading tape, VS, G,
// bottom strip (throttle/engine/flaps/gear/brakes/trim/AP/lights) and warnings. Canvas 2D for the
// instrument graphics (crisp at devicePixelRatio, redrawn every frame with no per-frame
// allocations beyond a couple of short-lived gradients), DOM for the bottom strip / warnings
// (cheap text updates, easy to style/localise). Hidden PFD + compact strip in cockpit view.
import { FT, KT, FPM, MAG_VAR } from '../core/geo.js';

const DEG = Math.PI / 180;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function angDiff(a, b) { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function cssVar(name, fallback) {
  try { const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fallback; } catch { return fallback; }
}

export function createHud(engine, root) {
  const ACCENT = cssVar('--accent', '#e8663d');
  const ACCENT2 = cssVar('--accent-2', '#ffb066');
  const DANGER = cssVar('--danger', '#ff5a5f');

  const wrap = document.createElement('div');
  wrap.className = 'hud-root';
  root.appendChild(wrap);

  const canvas = document.createElement('canvas');
  canvas.className = 'hud-canvas';
  wrap.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const strip = document.createElement('div');
  strip.className = 'hud-strip glass';
  wrap.appendChild(strip);

  function valCell(label) {
    const d = document.createElement('div'); d.className = 'hud-cell';
    d.innerHTML = `<span class="l">${label}</span><span class="v">--</span>`;
    strip.appendChild(d);
    return { wrap: d, label: d.querySelector('.l'), val: d.querySelector('.v') };
  }
  const cThrottle = valCell('THR');
  const cEngine = valCell('RPM');
  const cFlaps = valCell('FLAPS');
  const cGear = (() => {
    const d = document.createElement('div'); d.className = 'hud-cell';
    d.innerHTML = '<span class="l">GEAR</span><span class="gear-lights"><i></i><i></i><i></i></span>';
    strip.appendChild(d);
    return { wrap: d, lights: [...d.querySelectorAll('i')] };
  })();
  const cBrake = valCell('BRK');
  const cTrim = valCell('TRIM');
  const cAp = valCell('AP');
  const cSplr = valCell('SPLR');
  const cLts = (() => {
    const d = document.createElement('div'); d.className = 'hud-cell';
    d.innerHTML = '<span class="l">LTS</span><span class="light-dots"><i data-l="nav"></i><i data-l="beacon"></i><i data-l="strobe"></i><i data-l="landing"></i><i data-l="taxi"></i></span>';
    strip.appendChild(d);
    const dots = {}; for (const i of d.querySelectorAll('i')) dots[i.dataset.l] = i;
    return { wrap: d, dots };
  })();

  const warnBox = document.createElement('div');
  warnBox.className = 'hud-warn';
  wrap.appendChild(warnBox);
  let lastWarnSig = '';

  let visible = engine.settings.get('showHud') !== false;
  const applyVisible = () => { wrap.style.display = visible ? '' : 'none'; };
  applyVisible();
  engine.events.on('settings', ({ key, value }) => { if (key === 'showHud') { visible = value; applyVisible(); } });

  let W = 0, H = 0, scale = 1;
  function onResize() {
    const cw = canvas.clientWidth || window.innerWidth;
    const ch = canvas.clientHeight || window.innerHeight;
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    canvas.width = Math.max(1, Math.round(cw * dpr));
    canvas.height = Math.max(1, Math.round(ch * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    W = cw; H = ch;
    scale = clamp(Math.min(W, H) / 720, 0.55, 1.15);
  }

  // ---------------------------------------------------------------- generic vertical tape
  function drawVTape(x, y, w, h, value, { step, bigStep, span, fmt, bands, min = -Infinity }) {
    const pxPerUnit = h / span;
    const valueToY = (v) => y + h / 2 - (v - value) * pxPerUnit;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = 'rgba(7,10,15,0.58)'; ctx.fillRect(x, y, w, h);
    if (bands) for (const b of bands) {
      // The tape rect is already clipped above, so an unclamped fillRect is simply cut to it —
      // clamping height to min(h, ...) here would be wrong when the band's top is off-tape.
      // `edge`: a thin warning strip along the tape's left edge (doesn't bury the numbers/ticks
      // under a big solid colour block — real PFD tapes only accent the edge).
      const y0 = valueToY(b.max), y1 = valueToY(b.min);
      ctx.fillStyle = b.color;
      ctx.fillRect(x, Math.min(y0, y1), b.edge ? Math.max(2.5, w * 0.16) : w, Math.abs(y1 - y0));
    }
    const start = Math.floor((value - span / 2) / step) * step;
    ctx.font = `600 ${Math.round(w * 0.19)}px ${FONT}`;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    for (let v = start; v <= value + span / 2; v += step) {
      if (v < min) continue;   // e.g. no negative airspeeds on the speed tape
      const yy = valueToY(v);
      const isBig = Math.abs(((v % bigStep) + bigStep) % bigStep) < step * 0.5;
      ctx.strokeStyle = 'rgba(234,241,251,0.9)';
      ctx.lineWidth = isBig ? 1.6 : 1;
      const tickW = isBig ? w * 0.4 : w * 0.22;
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + tickW, yy); ctx.stroke();
      if (isBig) { ctx.fillStyle = '#eaf1fb'; ctx.fillText(fmt(v), x + tickW + 4, yy); }
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(234,241,251,0.45)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  function drawPointerBox(x, w, cy, text, dir, color) {
    const h = w * 0.52, tip = w * 0.24;
    ctx.fillStyle = color;
    ctx.beginPath();
    if (dir > 0) { ctx.moveTo(x, cy); ctx.lineTo(x + tip, cy - h / 2); ctx.lineTo(x + tip + w, cy - h / 2); ctx.lineTo(x + tip + w, cy + h / 2); ctx.lineTo(x + tip, cy + h / 2); }
    else { ctx.moveTo(x, cy); ctx.lineTo(x - tip, cy - h / 2); ctx.lineTo(x - tip - w, cy - h / 2); ctx.lineTo(x - tip - w, cy + h / 2); ctx.lineTo(x - tip, cy + h / 2); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c0f07'; ctx.font = `800 ${Math.round(h * 0.58)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + dir * (tip + w / 2), cy + 1);
  }

  function drawTrend(x, cy, rate, color) {
    if (Math.abs(rate) < 1.5) return;
    const up = rate > 0;
    ctx.fillStyle = color;
    const n = clamp(Math.round(Math.abs(rate) / 6), 1, 2);
    for (let i = 0; i < n; i++) {
      const yy = cy + (up ? -1 : 1) * (10 + i * 9);
      ctx.beginPath();
      if (up) { ctx.moveTo(x, yy - 4); ctx.lineTo(x - 5, yy + 4); ctx.lineTo(x + 5, yy + 4); } else { ctx.moveTo(x, yy + 4); ctx.lineTo(x - 5, yy - 4); ctx.lineTo(x + 5, yy - 4); }
      ctx.closePath(); ctx.fill();
    }
  }

  // ---------------------------------------------------------------- attitude indicator
  function drawAttitude(cx, cy, size, pitchDeg, rollDeg, gLoad) {
    const r = size / 2;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(-rollDeg * DEG);
    const pxPerDeg = size / 34;
    const horizonY = pitchDeg * pxPerDeg;
    const big = size * 1.5;
    let g = ctx.createLinearGradient(0, horizonY - size, 0, horizonY);
    g.addColorStop(0, '#0f3f8f'); g.addColorStop(1, '#6fb3e8');
    ctx.fillStyle = g; ctx.fillRect(-big, horizonY - big, big * 2, big);
    g = ctx.createLinearGradient(0, horizonY, 0, horizonY + size);
    g.addColorStop(0, '#7a5230'); g.addColorStop(1, '#33220f');
    ctx.fillStyle = g; ctx.fillRect(-big, horizonY, big * 2, big);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-big, horizonY); ctx.lineTo(big, horizonY); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.fillStyle = '#fff'; ctx.font = `${Math.round(size * 0.042)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let L = -30; L <= 30; L += 10) {
      if (L === 0) continue;
      const yy = horizonY - L * pxPerDeg;
      const half = (Math.abs(L) === 20 ? size * 0.15 : size * 0.11);
      ctx.setLineDash(L < 0 ? [size * 0.018, size * 0.018] : []);
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-half, yy); ctx.lineTo(-half * 0.35, yy); ctx.moveTo(half * 0.35, yy); ctx.lineTo(half, yy); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillText(String(Math.abs(L)), -half - 13, yy);
      ctx.fillText(String(Math.abs(L)), half + 13, yy);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.92)';
    for (const b of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
      const a = b * DEG;
      const len = (b === 0 || Math.abs(b) === 30 || Math.abs(b) === 60) ? r * 0.15 : r * 0.08;
      ctx.lineWidth = b === 0 ? 2.4 : 1.3;
      ctx.beginPath(); ctx.moveTo(cx + Math.sin(a) * (r - 2), cy - Math.cos(a) * (r - 2)); ctx.lineTo(cx + Math.sin(a) * (r - 2 - len), cy - Math.cos(a) * (r - 2 - len)); ctx.stroke();
    }
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-rollDeg * DEG);
    ctx.fillStyle = ACCENT2;
    ctx.beginPath(); ctx.moveTo(0, -(r - 2)); ctx.lineTo(-6, -(r - 15)); ctx.lineTo(6, -(r - 15)); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.restore();
    ctx.strokeStyle = ACCENT2; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - size * 0.15, cy); ctx.lineTo(cx - size * 0.045, cy); ctx.moveTo(cx + size * 0.045, cy); ctx.lineTo(cx + size * 0.15, cy); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fillStyle = ACCENT2; ctx.fill();
    ctx.strokeStyle = 'rgba(234,241,251,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    // G readout, top-right of the ball
    ctx.fillStyle = Math.abs(gLoad - 1) > 3 ? DANGER : 'rgba(234,241,251,.85)';
    ctx.font = `700 ${Math.round(size * 0.06)}px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText(`${gLoad.toFixed(1)}G`, cx + r - 4, cy - r + 6);
  }

  function drawHeadingTape(x, y, w, h, hdgDeg) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = 'rgba(7,10,15,0.58)'; ctx.fillRect(x, y, w, h);
    const span = 60, pxPerDeg = w / span, cx = x + w / 2;
    ctx.strokeStyle = 'rgba(234,241,251,.9)'; ctx.fillStyle = '#eaf1fb'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let k = -7; k <= 7; k++) {
      const hv = (Math.round(hdgDeg / 5) + k) * 5;
      const diff = angDiff(hv, hdgDeg);
      if (Math.abs(diff) > span / 2 + 2) continue;
      const xx = cx + diff * pxPerDeg;
      const norm = ((hv % 360) + 360) % 360;
      const big = norm % 30 === 0;
      ctx.lineWidth = big ? 1.6 : 1;
      ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx, y + (big ? h * 0.5 : h * 0.3)); ctx.stroke();
      if (big) {
        const label = norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : norm === 270 ? 'W' : String(norm).padStart(3, '0');
        ctx.font = `700 ${Math.round(h * 0.42)}px ${FONT}`;
        ctx.fillText(label, xx, y + h * 0.52);
      }
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(234,241,251,0.45)'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = ACCENT2; ctx.beginPath(); ctx.moveTo(cx, y - 2); ctx.lineTo(cx - 6, y - 10); ctx.lineTo(cx + 6, y - 10); ctx.closePath(); ctx.fill();
    const mag = Math.round(((hdgDeg - MAG_VAR) % 360 + 360) % 360);
    ctx.fillStyle = ACCENT2; ctx.fillRect(cx - w * 0.11, y - h * 0.46, w * 0.22, h * 0.34);
    ctx.fillStyle = '#1c0f07'; ctx.font = `800 ${Math.round(h * 0.32)}px ${FONT}`; ctx.textBaseline = 'middle';
    ctx.fillText(String(mag).padStart(3, '0'), cx, y - h * 0.29);
  }

  function drawVsGauge(x, y, w, h, vsFpm) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = 'rgba(7,10,15,0.5)'; ctx.fillRect(x, y, w, h);
    const range = 2000, cy = y + h / 2;
    const vToY = (v) => cy - (v / range) * (h / 2) * 0.94;
    ctx.strokeStyle = 'rgba(234,241,251,.7)'; ctx.lineWidth = 1.2;
    for (const v of [-2000, -1000, -500, 0, 500, 1000, 2000]) { const yy = vToY(v); ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w * 0.4, yy); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(234,241,251,0.45)'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const py = vToY(clamp(vsFpm, -range, range));
    ctx.fillStyle = ACCENT2; ctx.beginPath(); ctx.moveTo(x - 6, py); ctx.lineTo(x, py - 6); ctx.lineTo(x, py + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eaf1fb'; ctx.font = `700 ${Math.round(w * 0.42)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(String(Math.round(vsFpm / 50) * 50), x + w / 2, y - 4);
  }

  function roundRectPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  let iasPrevKt = 0, iasRate = 0;

  // Compact secondary PFD panel (per coordinator review: NOT centre-screen — it must never cover
  // the aircraft/runway in external views). Anchored bottom-left, clear of the bottom status strip;
  // moved to top-left on touch devices, clear of the on-screen stick + throttle.
  function drawPfd(state, def, touchSafe) {
    ctx.clearRect(0, 0, W, H);
    const adiSize = 148 * scale, spW = 44 * scale, altW = 54 * scale, vsW = 14 * scale, gap = 4 * scale, pad = 8 * scale, hdgH = 20 * scale;
    const hdgGap = 10 * scale;
    const innerW = spW + gap + adiSize + gap + altW + gap + vsW;
    const panelW = innerW + pad * 2, panelH = pad * 2 + adiSize + hdgGap + hdgH;
    const panelX = touchSafe ? 14 : 14;
    const panelY = touchSafe ? 66 : Math.max(8, H - 70 * scale - panelH);

    ctx.fillStyle = 'rgba(8,11,16,0.58)';
    roundRectPath(panelX, panelY, panelW, panelH, 10 * scale); ctx.fill();
    ctx.strokeStyle = 'rgba(234,241,251,0.14)'; ctx.lineWidth = 1; ctx.stroke();

    const tapeY = panelY + pad;
    const spX = panelX + pad;
    const adiCx = spX + spW + gap + adiSize / 2, adiCy = tapeY + adiSize / 2;
    const altX = adiCx + adiSize / 2 + gap;
    const vsX = altX + altW + gap;
    const hdgY = tapeY + adiSize + hdgGap, hdgX = spX, hdgWfinal = innerW;

    const iasKt = (state.ias || 0) / KT;
    iasRate += ((iasKt - iasPrevKt) / Math.max(1 / 240, engine.time.dt || 1 / 60) - iasRate) * 0.08;
    iasPrevKt = iasKt;
    const vs0 = def?.perf?.vs0Kt || def?.perf?.vrefKt * 0.75 || 45;
    const vne = def?.perf?.vneKt || def?.perf?.vmoKt || (def?.perf?.mmo && 380) || 250;
    drawVTape(spX, tapeY, spW, adiSize, iasKt, {
      step: 5, bigStep: 20, span: 74, min: 0, fmt: (v) => String(Math.round(v)),
      bands: [
        ...(state.onGround ? [] : [{ min: -100, max: vs0, color: 'rgba(214,40,40,.9)', edge: true }]),
        { min: vne * 0.94, max: vne, color: 'rgba(224,190,20,.9)', edge: true },
        { min: vne, max: vne + 200, color: 'rgba(210,25,25,.95)', edge: true },
      ],
    });
    drawTrend(spX - 3, tapeY + adiSize / 2, iasRate, ACCENT2);
    drawPointerBox(spX + spW, spW * 0.62, tapeY + adiSize / 2, String(Math.round(iasKt)), 1, state.warnings?.stall || state.warnings?.overspeed ? DANGER : ACCENT);

    const altFt = (state.altitude || 0) / FT;
    const aglFt = (state.agl ?? state.altitude) / FT;
    const groundFt = altFt - aglFt;
    drawVTape(altX, tapeY, altW, adiSize, altFt, {
      step: 20, bigStep: 100, span: 440, fmt: (v) => String(Math.round(v)),
      bands: [{ min: -3000, max: groundFt, color: 'rgba(120,80,40,.55)' }],
    });
    drawPointerBox(altX, altW * 0.62, tapeY + adiSize / 2, String(Math.round(altFt)), -1, ACCENT);
    if (aglFt < 2500) {
      const rh = 13 * scale, ry = tapeY + adiSize - rh;
      ctx.fillStyle = 'rgba(7,10,15,.88)'; ctx.fillRect(altX, ry, altW, rh);
      ctx.strokeStyle = ACCENT2; ctx.lineWidth = 1; ctx.strokeRect(altX + 0.5, ry + 0.5, altW - 1, rh - 1);
      ctx.fillStyle = aglFt < 200 ? DANGER : '#eaf1fb'; ctx.font = `800 ${Math.round(rh * 0.68)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.max(0, Math.round(aglFt))}`, altX + altW / 2, ry + rh / 2 + 1);
    }

    drawVsGauge(vsX, tapeY, vsW, adiSize, (state.vs || 0) / FPM);
    drawAttitude(adiCx, adiCy, adiSize, state.pitch || 0, state.roll || 0, state.gLoad ?? 1);
    drawHeadingTape(hdgX, hdgY, hdgWfinal, hdgH, ((state.heading || 0) % 360 + 360) % 360);
  }

  function flapLabel(def, controls) {
    const detents = def?.flaps?.detents; if (!detents) return `${Math.round((controls.flapsPos ?? controls.flaps ?? 0) * 100)}%`;
    let idx = 0, best = Infinity;
    for (let i = 0; i < detents.length; i++) { const d = Math.abs(detents[i] - (controls.flapsPos ?? controls.flaps ?? 0)); if (d < best) { best = d; idx = i; } }
    if (def.flaps.names) return def.flaps.names[idx];
    if (def.flaps.anglesDeg) return `${def.flaps.anglesDeg[idx]}°`;
    return String(idx);
  }

  function updateStrip(state, def) {
    const c = state.controls || {};
    cThrottle.val.textContent = `${Math.round((c.throttle || 0) * 100)}%`;
    const eng = state.engine || {};
    // Jets report N1 (fan speed %) like a real engine display; pistons report propeller RPM.
    if (def?.category === 'piston' && eng.rpm) { cEngine.label.textContent = 'RPM'; cEngine.val.textContent = Math.round(eng.rpm); }
    else if (eng.n1 != null) { cEngine.label.textContent = 'N1'; cEngine.val.textContent = `${eng.n1.toFixed(0)}%`; }
    else { cEngine.label.textContent = 'RPM'; cEngine.val.textContent = eng.rpm ? Math.round(eng.rpm) : '--'; }
    cEngine.val.className = `v${eng.afterburner ? ' danger' : ''}`;
    cFlaps.val.textContent = flapLabel(def, c);
    const gearPos = c.gearPos ?? (c.gear ? 1 : 0);
    const gearState = gearPos >= 0.98 ? 'green' : gearPos <= 0.02 ? '' : 'red';
    for (const i of cGear.lights) i.className = gearState;
    const park = !!c.parkingBrake;
    cBrake.val.textContent = park ? 'PARK' : (c.brakes ? 'ON' : '--');
    cBrake.val.className = `v${park ? ' danger' : c.brakes ? ' warn' : ' dim'}`;
    cTrim.val.textContent = c.trim != null ? `${c.trim >= 0 ? '+' : ''}${Math.round(c.trim * 100)}%` : '--';
    const apOn = !!c.autopilot?.on;
    cAp.val.textContent = apOn ? 'ON' : 'OFF';
    cAp.val.className = `v${apOn ? ' good' : ' dim'}`;
    const hasSpoilers = !!def?.geometry?.wing?.spoilerSpan;
    cSplr.wrap.style.display = hasSpoilers ? '' : 'none';
    if (hasSpoilers) cSplr.val.textContent = c.spoilers > 0.02 ? `${Math.round(c.spoilers * 100)}%` : '--';
    const lights = state.lights || {};
    for (const k in cLts.dots) cLts.dots[k].classList.toggle('on', !!lights[k]);
  }

  function updateWarnings(state, L) {
    const w = state.warnings || {};
    const items = [];
    if (w.stall) items.push([L.warn.stall, '']);
    if (w.pullUp) items.push([L.warn.pullUp, '']);
    if (w.overspeed) items.push([L.warn.overspeed, 'amber']);
    if (w.gear) items.push([L.warn.gear, 'amber']);
    const sig = items.map((i) => i[0]).join(',');
    if (sig === lastWarnSig) return;
    lastWarnSig = sig;
    warnBox.innerHTML = items.map(([t, cls]) => `<div class="w ${cls}">${t}</div>`).join('');
  }

  return {
    toggle() { engine.settings.set('showHud', !engine.settings.get('showHud')); },
    onResize,
    update(dt, tAbs, L) {
      const p = engine.aircraft?.player;
      const touchSafe = !!engine.input.virtual?.active;
      wrap.classList.toggle('touch-safe', touchSafe);
      if (!visible || !p?.state || !p?.def) {
        canvas.style.display = 'none'; strip.style.display = 'none'; warnBox.style.display = 'none';
        return;
      }
      // Cockpit view: G2's 3D panel has real instruments — the PFD overlay would just duplicate
      // and cover them, so only the bottom status strip + warnings stay on screen.
      const cockpitView = engine.cameraRig?.mode === 'cockpit';
      // In the cockpit the 3D instrument panel fills the lower screen: move the strip to the top.
      wrap.classList.toggle('cockpit-view', cockpitView);
      strip.style.display = 'flex'; warnBox.style.display = 'flex';
      canvas.style.display = cockpitView ? 'none' : 'block';
      const { state, def } = p;
      if (!cockpitView) {
        if (!W) onResize();
        drawPfd(state, def, touchSafe);
      }
      updateStrip(state, def);
      updateWarnings(state, L);
    },
  };
}
