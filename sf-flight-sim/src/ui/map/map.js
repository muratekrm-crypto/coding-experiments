// Moving map (M: small corner map <-> large overlay). North-up, zoomable; base imagery or terrain
// shading, runways, collision-aware landmark labels, player arrow + trail, AI traffic, mission rings.
import { h, setClass, fitCanvas, clamp } from '../dom.js';
import { t, tl, getLang } from '../i18n.js';
import { icon } from '../art.js';
import { createBasemap } from './basemap.js';
import { placeLabels } from './labels.js';
import { runwayGeometry } from '../hud/ils.js';
import { M_TO_NM } from '../units.js';

const RANGES = [1200, 2500, 5000, 10000, 20000, 32000]; // half-width (m) of the large map
const SMALL_RANGE = 3200;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans", "Liberation Sans", Arial, sans-serif';
const FAMOUS = /golden|alcatraz|coit|transamerica|salesforce|sutro|bay.?bridge|treasure|ferry|palace|oracle|twin.?peaks|angel|lombard|pier.?39|city.?hall|tamalpais|presidio/i;
const TRAIL_MAX = 900;

export function createMap(ctx, deps) {
  const basemap = createBasemap(ctx);
  // small map
  const small = h('div', { class: 'sf-map', 'aria-hidden': 'true' });
  const smallCanvas = h('canvas');
  small.appendChild(smallCanvas);
  // large map
  const largeCanvas = h('canvas');
  const titleEl = h('div', { class: 'sf-map-title' });
  const btn = (name, labelKey, fn) => {
    const b = h('button', { type: 'button', on: { click: fn } }, icon(name));
    b.dataset.label = labelKey;
    return b;
  };
  const bIn = btn('plus', 'map.zoomIn', () => zoom(-1));
  const bOut = btn('minus', 'map.zoomOut', () => zoom(1));
  const bCenter = btn('crosshair', 'map.recenter', () => {
    pan = null;
    draw(true);
  });
  const bClose = btn('close', 'map.close', () => deps.onClose?.());
  const legend = h('div', { class: 'sf-map-legend' });
  const large = h(
    'div',
    { class: 'sf-map large sf-hidden', role: 'dialog', 'aria-modal': 'false' },
    largeCanvas,
    h('div', { class: 'sf-map-bar' }, titleEl, h('div', { class: 'sf-map-tools' }, bIn, bOut, bCenter, bClose)),
    legend,
  );
  deps.root.append(small, large);

  let isLarge = false;
  let rangeIdx = 3;
  let pan = null; // {x, z} when the user dragged the large map
  let smallBox = null;
  let redrawT = 0;
  const trail = new Float32Array(TRAIL_MAX * 2);
  let trailN = 0;
  let trailHead = 0;
  let lastTrail = null;
  let trailClock = 0;
  const textW = new Map();

  function renderText() {
    titleEl.textContent = '';
    titleEl.append(t('map.title'), h('small', null, t('map.northUp')));
    for (const b of [bIn, bOut, bCenter, bClose]) {
      b.title = t(b.dataset.label);
      b.setAttribute('aria-label', t(b.dataset.label));
    }
    large.setAttribute('aria-label', t('map.title'));
    legend.textContent = '';
    const item = (color, key, shape = '50%') => h('span', null, h('i', { style: { background: color, borderRadius: shape } }), t(key));
    legend.append(item('#fff', 'map.you'), item('#ff6a3d', 'map.trail', '2px'), item('#5fd3ff', 'map.traffic'), item('#ffb547', 'map.ring'), item('#9aa4b1', 'map.runway', '2px'), h('span', null, t('map.dragHint')));
    textW.clear();
  }

  // ---- interactions (large map) --------------------------------------------------------------
  let drag = null;
  large.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: centre() };
    large.setPointerCapture(e.pointerId);
  });
  large.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const mpp = mppLarge();
    pan = { x: drag.start.x - (e.clientX - drag.x) * mpp, z: drag.start.z - (e.clientY - drag.y) * mpp };
    draw(true);
  });
  const endDrag = () => (drag = null);
  large.addEventListener('pointerup', endDrag);
  large.addEventListener('pointercancel', endDrag);
  large.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(e.deltaY > 0 ? 1 : -1);
    },
    { passive: false },
  );

  function zoom(dir) {
    rangeIdx = clamp(rangeIdx + dir, 0, RANGES.length - 1);
    bIn.disabled = rangeIdx === 0;
    bOut.disabled = rangeIdx === RANGES.length - 1;
    draw(true);
  }

  function player() {
    return ctx.aircraft?.state?.position ?? { x: 0, y: 0, z: 0 };
  }

  function centre() {
    return pan ?? player();
  }

  function mppLarge() {
    const r = large.getBoundingClientRect();
    return (RANGES[rangeIdx] * 2) / Math.max(1, Math.min(r.width, r.height));
  }

  // ---- drawing ---------------------------------------------------------------------------------
  function measure(g, text, fnt) {
    const key = fnt + text;
    let w = textW.get(key);
    if (w == null) {
      g.font = fnt;
      w = g.measureText(text).width;
      textW.set(key, w);
    }
    return w;
  }

  function drawMap(g, W, H, cx, cz, mpp, big) {
    const sx = (x) => W / 2 + (x - cx) / mpp;
    const sy = (z) => H / 2 + (z - cz) / mpp;
    g.save();
    g.fillStyle = '#0b2238';
    g.fillRect(0, 0, W, H);
    // base layer
    const bm = basemap;
    if (bm.ready && bm.image) {
      const b = bm.bounds;
      const iw = bm.image.width;
      const ih = bm.image.height;
      const x0 = cx - (W / 2) * mpp;
      const z0 = cz - (H / 2) * mpp;
      const x1 = cx + (W / 2) * mpp;
      const z1 = cz + (H / 2) * mpp;
      const cx0 = Math.max(x0, b.minX);
      const cz0 = Math.max(z0, b.minZ);
      const cx1 = Math.min(x1, b.maxX);
      const cz1 = Math.min(z1, b.maxZ);
      if (cx1 > cx0 && cz1 > cz0) {
        const u0 = ((cx0 - b.minX) / (b.maxX - b.minX)) * iw;
        const u1 = ((cx1 - b.minX) / (b.maxX - b.minX)) * iw;
        const v0 = ((cz0 - b.minZ) / (b.maxZ - b.minZ)) * ih;
        const v1 = ((cz1 - b.minZ) / (b.maxZ - b.minZ)) * ih;
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'medium';
        g.drawImage(bm.image, u0, v0, u1 - u0, v1 - v0, sx(cx0), sy(cz0), (cx1 - cx0) / mpp, (cz1 - cz0) / mpp);
      }
      // gentle darkening keeps overlays readable on bright imagery
      g.fillStyle = bm.kind === 'imagery' ? 'rgba(6,10,16,0.22)' : 'rgba(6,10,16,0.08)';
      g.fillRect(0, 0, W, H);
    } else {
      // no base yet: subtle grid
      g.strokeStyle = 'rgba(255,255,255,0.05)';
      g.lineWidth = 1;
      const step = 2000 / mpp;
      const ox = (((W / 2 - cx / mpp) % step) + step) % step;
      const oy = (((H / 2 - cz / mpp) % step) + step) % step;
      g.beginPath();
      for (let x = ox; x < W; x += step) {
        g.moveTo(x, 0);
        g.lineTo(x, H);
      }
      for (let y = oy; y < H; y += step) {
        g.moveTo(0, y);
        g.lineTo(W, y);
      }
      g.stroke();
    }

    // runways
    const runways = deps.runways() ?? [];
    const airportPts = new Map();
    g.lineCap = 'butt';
    for (const r of runways) {
      if (!r?.threshold) continue;
      const geo = runwayGeometry(r);
      const ax = sx(geo.startX);
      const ay = sy(geo.startZ);
      const bx = sx(geo.endX);
      const by = sy(geo.endZ);
      const wpx = Math.max(big ? 3 : 2.5, (geo.width / mpp) * 1.2);
      g.strokeStyle = 'rgba(8,10,14,0.9)';
      g.lineWidth = wpx + 2;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
      g.strokeStyle = '#c5ccd6';
      g.lineWidth = wpx;
      g.stroke();
      const ap = r.airport ?? 'APT';
      const acc = airportPts.get(ap) ?? { x: 0, z: 0, n: 0, maxHalf: 0 };
      acc.x += (geo.startX + geo.endX) / 2;
      acc.z += (geo.startZ + geo.endZ) / 2;
      acc.n++;
      acc.maxHalf = Math.max(acc.maxHalf, geo.length / 2);
      airportPts.set(ap, acc);
    }

    // trail
    if (trailN > 1) {
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.lineWidth = big ? 2.5 : 2;
      const n = trailN;
      const seg = 6;
      for (let s = 0; s < seg; s++) {
        g.strokeStyle = `rgba(255,106,61,${(0.15 + (0.75 * (s + 1)) / seg).toFixed(2)})`;
        g.beginPath();
        const i0 = Math.floor((s * (n - 1)) / seg);
        const i1 = Math.floor(((s + 1) * (n - 1)) / seg);
        for (let i = i0; i <= i1; i++) {
          const k = (trailHead - n + i + TRAIL_MAX) % TRAIL_MAX;
          const px = sx(trail[k * 2]);
          const py = sy(trail[k * 2 + 1]);
          if (i === i0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.stroke();
      }
    }
    const me = player();
    const heading = ctx.aircraft?.state?.heading ?? 0;
    // live segment from the last trail point to the aircraft
    if (trailN > 0) {
      const k = (trailHead - 1 + TRAIL_MAX) % TRAIL_MAX;
      g.strokeStyle = 'rgba(255,106,61,0.9)';
      g.beginPath();
      g.moveTo(sx(trail[k * 2]), sy(trail[k * 2 + 1]));
      g.lineTo(sx(me.x), sy(me.z));
      g.stroke();
    }

    // mission course
    const m = deps.missions()?.active;
    if (m && m.kind === 'rings' && !m.done) {
      g.setLineDash([5, 5]);
      g.strokeStyle = 'rgba(255,181,71,0.75)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(sx(me.x), sy(me.z));
      for (let i = m.index; i < m.rings.length; i++) g.lineTo(sx(m.rings[i].x), sy(m.rings[i].z));
      g.stroke();
      g.setLineDash([]);
      for (let i = m.rings.length - 1; i >= m.index; i--) {
        const r = m.rings[i];
        const rad = Math.max(big ? 5 : 3.5, r.radius / mpp);
        g.beginPath();
        g.arc(sx(r.x), sy(r.z), rad, 0, Math.PI * 2);
        if (i === m.index) {
          g.fillStyle = '#ff6a3d';
          g.fill();
          g.strokeStyle = '#fff';
          g.lineWidth = 1.5;
          g.stroke();
        } else {
          g.fillStyle = 'rgba(255,181,71,0.25)';
          g.fill();
          g.strokeStyle = '#ffb547';
          g.lineWidth = 1.5;
          g.stroke();
        }
        if (big && rad >= 5) {
          g.fillStyle = '#fff';
          g.font = `800 10px ${FONT}`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(String(i + 1), sx(r.x), sy(r.z) - rad - 8);
        }
      }
    }

    // traffic
    const traffic = deps.traffic();
    if (traffic) {
      g.fillStyle = '#5fd3ff';
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = 1;
      const showCalls = big && mpp < 30;
      for (const a of traffic) {
        const p = a?.position ?? a?.state?.position ?? a?.pos ?? a;
        if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
        const px = sx(p.x);
        const py = sy(p.z);
        if (px < -10 || py < -10 || px > W + 10 || py > H + 10) continue;
        const hd = ((a.heading ?? a.state?.heading ?? 0) * Math.PI) / 180;
        g.save();
        g.translate(px, py);
        g.rotate(hd);
        g.beginPath();
        g.moveTo(0, -5);
        g.lineTo(3.8, 4);
        g.lineTo(0, 2.2);
        g.lineTo(-3.8, 4);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
        if (showCalls && a.callsign) {
          g.font = `700 10px ${FONT}`;
          g.textAlign = 'left';
          g.textBaseline = 'middle';
          g.fillStyle = 'rgba(8,11,16,0.7)';
          const tw = measure(g, a.callsign, `700 10px ${FONT}`);
          g.fillRect(px + 7, py - 7, tw + 6, 14);
          g.fillStyle = '#9fe3ff';
          g.fillText(a.callsign, px + 10, py + 0.5);
          g.fillStyle = '#5fd3ff';
        }
      }
    }

    // labels: landmarks + airports (collision aware)
    const fontSize = big ? 12 : 10.5;
    const fnt = `700 ${fontSize}px ${FONT}`;
    const lang = getLang();
    const items = [];
    const lm = deps.landmarks() ?? [];
    const margin = 20;
    for (const l of lm) {
      if (!l || !Number.isFinite(l.x)) continue;
      const px = sx(l.x);
      const py = sy(l.z);
      if (px < -margin || py < -margin || px > W + margin || py > H + margin) continue;
      const name = tl(l.name, lang);
      if (!name) continue;
      items.push({ x: px, y: py, w: measure(g, name, fnt) + 8, h: fontSize + 6, r: 3, text: name, priority: (FAMOUS.test(`${l.id} ${tl(l.name, 'en')}`) ? 1000 : 0) + (l.height ?? 0) + (l.priority ?? 0), kind: 'lm' });
    }
    for (const [code, a] of airportPts) {
      const px = sx(a.x / a.n);
      const py = sy(a.z / a.n);
      if (px < -margin || py < -margin || px > W + margin || py > H + margin) continue;
      // airports: label beside the runway complex
      items.push({ x: px, y: py, w: measure(g, code, `850 ${fontSize + 1}px ${FONT}`) + 10, h: fontSize + 7, r: Math.min(18, a.maxHalf / mpp), text: code, priority: 5000, kind: 'apt' });
    }
    const ppx = sx(me.x);
    const ppy = sy(me.z);
    const reserved = [{ x0: ppx - 14, y0: ppy - 14, x1: ppx + 14, y1: ppy + 14 }];
    if (big) {
      reserved.push({ x0: 0, y0: 0, x1: W, y1: 58 }); // toolbar
      reserved.push({ x0: 0, y0: H - 48, x1: Math.min(W, 560), y1: H }); // legend
    } else {
      reserved.push({ x0: 0, y0: H - 26, x1: 86, y1: H }); // scale bar
      reserved.push({ x0: W - 22, y0: 0, x1: W, y1: 28 }); // north arrow
    }
    if (m && m.kind === 'rings' && !m.done) {
      for (let i = m.index; i < m.rings.length; i++) {
        const r = m.rings[i];
        const rad = Math.max(big ? 5 : 3.5, r.radius / mpp) + 2;
        reserved.push({ x0: sx(r.x) - rad, y0: sy(r.z) - rad, x1: sx(r.x) + rad, y1: sy(r.z) + rad });
      }
    }
    const placed = placeLabels(items, { x0: 4, y0: 4, x1: W - 4, y1: H - 4 }, reserved, { maxLabels: big ? 40 : 7, gap: 3 });
    const placedSet = new Set(placed.map((p) => p.item));
    for (const it of items) {
      if (it.kind !== 'lm' || !placedSet.has(it)) continue;
      g.beginPath();
      g.arc(it.x, it.y, 3, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.7)';
      g.lineWidth = 1.2;
      g.stroke();
    }
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    for (const p of placed) {
      const it = p.item;
      const apt = it.kind === 'apt';
      g.fillStyle = apt ? 'rgba(192,54,44,0.92)' : 'rgba(8,11,16,0.72)';
      roundRect(g, p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0, 4);
      g.fill();
      g.font = apt ? `850 ${fontSize + 1}px ${FONT}` : fnt;
      g.fillStyle = '#fff';
      g.fillText(it.text, p.x0 + (apt ? 5 : 4), (p.y0 + p.y1) / 2 + 0.5);
    }

    // player arrow
    g.save();
    g.translate(ppx, ppy);
    g.rotate((heading * Math.PI) / 180);
    if (big) g.scale(1.3, 1.3);
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 4;
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(7, 8);
    g.lineTo(0, 4.5);
    g.lineTo(-7, 8);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#c0362c';
    g.lineWidth = 2;
    g.stroke();
    g.restore();

    // scale bar + north (+ imagery attribution on the large map)
    drawScale(g, W, H, mpp, big);
    if (big && bm.kind === 'imagery') {
      g.font = `600 9.5px ${FONT}`;
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.textAlign = 'right';
      g.textBaseline = 'bottom';
      g.fillText('Contains modified Copernicus Sentinel data 2025', W - 12, H - 4);
      g.textBaseline = 'middle';
    }
    g.font = `850 ${big ? 12 : 10}px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.textAlign = 'center';
    if (!big) {
      g.fillText('N', W - 12, 12);
      g.beginPath();
      g.moveTo(W - 12, 17);
      g.lineTo(W - 15, 23);
      g.lineTo(W - 9, 23);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  function drawScale(g, W, H, mpp, big) {
    const metric = ctx.settings.units === 'metric';
    const target = (big ? 120 : 64) * mpp; // meters for ~64/120 px
    let unitM = metric ? 1000 : 1852;
    let label = metric ? 'km' : 'NM';
    let v = target / unitM;
    const steps = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20];
    let best = steps[0];
    for (const s of steps) if (s <= v) best = s;
    if (metric && best < 1) {
      unitM = 1;
      label = 'm';
      best = Math.max(100, Math.round((best * 1000) / 100) * 100);
    }
    const px = (best * unitM) / mpp;
    const x = big ? W - px - 20 : 10;
    const y = H - (big ? (W < 560 ? 70 : 28) : 12);
    g.strokeStyle = 'rgba(0,0,0,0.6)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, y - 4);
    g.lineTo(x, y);
    g.lineTo(x + px, y);
    g.lineTo(x + px, y - 4);
    g.stroke();
    g.strokeStyle = '#fff';
    g.lineWidth = 1.6;
    g.stroke();
    g.font = `750 ${big ? 11 : 9.5}px ${FONT}`;
    g.fillStyle = '#fff';
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.fillText(`${best} ${label}`, x + 3, y - 3);
    g.textBaseline = 'middle';
  }

  function roundRect(g, x, y, w, hh, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + hh, r);
    g.arcTo(x + w, y + hh, x, y + hh, r);
    g.arcTo(x, y + hh, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function draw(force = false) {
    if (isLarge) {
      const r = large.getBoundingClientRect();
      if (r.width < 10) return;
      const g = fitCanvas(largeCanvas, r.width, r.height);
      const c = centre();
      drawMap(g, r.width, r.height, c.x, c.z, mppLarge(), true);
    } else if (smallBox && small.style.display !== 'none') {
      const s = smallBox.size;
      const g = fitCanvas(smallCanvas, s, s);
      const p = player();
      drawMap(g, s, s, p.x, p.z, (SMALL_RANGE * 2) / s, false);
    }
    void force;
  }

  function recordTrail(dt) {
    const s = ctx.aircraft?.state;
    if (!s?.position || !(dt > 0)) return;
    trailClock += dt;
    const p = s.position;
    if (lastTrail && Math.hypot(p.x - lastTrail.x, p.z - lastTrail.z) > 3000) trailN = 0; // teleported
    if (!lastTrail || trailClock >= 1 || Math.hypot(p.x - lastTrail.x, p.z - lastTrail.z) > 120) {
      trail[trailHead * 2] = p.x;
      trail[trailHead * 2 + 1] = p.z;
      trailHead = (trailHead + 1) % TRAIL_MAX;
      trailN = Math.min(TRAIL_MAX, trailN + 1);
      lastTrail = { x: p.x, z: p.z };
      trailClock = 0;
    }
  }

  renderText();
  zoom(0);
  return {
    get large() {
      return isLarge;
    },
    setLarge(v) {
      isLarge = !!v;
      setClass(large, 'sf-hidden', !isLarge);
      setClass(small, 'sf-hidden', isLarge || !smallBox);
      if (isLarge) {
        pan = null;
        requestAnimationFrame(() => draw(true));
        draw(true);
      }
    },
    /** Positions the small map (null hides it). */
    setSmallBox(box) {
      smallBox = box;
      if (box) Object.assign(small.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.size}px`, height: `${box.size}px` });
      setClass(small, 'sf-hidden', !box || isLarge);
    },
    setLargeBox(css) {
      Object.assign(large.style, css);
    },
    setVisible(v) {
      small.style.display = v ? '' : 'none';
    },
    clearTrail() {
      trailN = 0;
      lastTrail = null;
    },
    zoom,
    renderText,
    update(dt) {
      basemap.update();
      recordTrail(dt);
      redrawT -= Math.max(dt, 1 / 60);
      if (redrawT <= 0) {
        redrawT = isLarge ? 1 / 30 : 1 / 20;
        draw();
      }
    },
    draw,
    basemap,
  };
}
