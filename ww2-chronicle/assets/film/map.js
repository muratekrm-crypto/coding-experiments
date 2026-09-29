/* Noir Film engine — animated war map in an engraved, vintage style.
   Geography: Natural Earth 1:50m land (public domain) + historical-basemaps 1938/1945 borders
   (A. Ourednik, GPL-3.0), simplified — see data/licenses. */
(function () {
  'use strict';
  const NF = window.NF;
  const W = NF.W, H = NF.H;
  let GEO = null;

  NF.loadGeo = async function (url) {
    if (GEO) return GEO;
    try {
      const raw = await (await fetch(url)).json();
      const S = raw.scale;
      const dec = (e) => {
        const out = new Float32Array(e.length);
        let x = 0, y = 0;
        for (let i = 0; i < e.length; i += 2) {
          x += e[i];
          y += e[i + 1];
          out[i] = x / S;
          out[i + 1] = y / S;
        }
        return out;
      };
      const bbox = (r) => {
        let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
        for (let i = 0; i < r.length; i += 2) {
          if (r[i] < a) a = r[i];
          if (r[i] > c) c = r[i];
          if (r[i + 1] < b) b = r[i + 1];
          if (r[i + 1] > d) d = r[i + 1];
        }
        return [a, b, c, d];
      };
      const land = raw.land.map(dec).map((r) => ({ r, b: bbox(r) }));
      const cs = (list) => list.map((c) => ({ n: c.n, rings: c.r.map(dec).map((r) => ({ r, b: bbox(r) })) }));
      GEO = { land, c1938: cs(raw.c1938), c1945: cs(raw.c1945) };
    } catch (e) {
      console.warn('geo load failed', e);
      GEO = { land: [], c1938: [], c1945: [] };
    }
    return GEO;
  };
  NF.geoReady = () => !!GEO;

  const REGIONS = {
    europe: [-11, 34, 46, 63],
    'west-europe': [-7, 42, 17, 56],
    'east-europe': [12, 43, 48, 62],
    mediterranean: [-8, 29, 37, 47],
    'north-africa': [-9, 24, 35, 40],
    'middle-east': [24, 24, 62, 44],
    atlantic: [-78, 12, 8, 66],
    pacific: [98, -18, 205, 48],
    'southeast-asia': [88, -12, 150, 28],
    china: [96, 17, 136, 45],
    japan: [122, 25, 147, 45],
    world: [-160, -48, 190, 72],
    turkey: [23, 34, 46, 44],
    balkans: [12, 34, 32, 48],
    scandinavia: [2, 54, 33, 71],
    normandy: [-3.5, 47.8, 2.5, 50.2],
    italy: [6, 36, 19, 47.5],
    ussr: [18, 40, 60, 66],
    'north-atlantic': [-65, 40, 5, 66],
    channel: [-6.5, 49.2, 4, 54],
  };

  // Turkish names for common map labels (countries & seas)
  const TR = {
    Germany: 'ALMANYA', Poland: 'POLONYA', France: 'FRANSA', 'United Kingdom': 'BİRLEŞİK KRALLIK', USSR: 'SSCB', Italy: 'İTALYA', Spain: 'İSPANYA', Turkey: 'TÜRKİYE', Romania: 'ROMANYA', Hungary: 'MACARİSTAN', Yugoslavia: 'YUGOSLAVYA', Greece: 'YUNANİSTAN', Bulgaria: 'BULGARİSTAN', Czechoslovakia: 'ÇEKOSLOVAKYA', Sweden: 'İSVEÇ', Norway: 'NORVEÇ', Finland: 'FİNLANDİYA', Egypt: 'MISIR', Libya: 'LİBYA', 'Empire of Japan': 'JAPONYA', Japan: 'JAPONYA', China: 'ÇİN', 'Chinese warlords': 'ÇİN', 'British Raj': 'HİNDİSTAN', India: 'HİNDİSTAN', Iran: 'İRAN', 'United States': 'ABD', 'Dutch East Indies': 'HOLLANDA DOĞU HİNT ADALARI', Australia: 'AVUSTRALYA', Portugal: 'PORTEKİZ', Switzerland: 'İSVİÇRE', Belgium: 'BELÇİKA', Netherlands: 'HOLLANDA', Denmark: 'DANİMARKA', Ireland: 'İRLANDA', Austria: 'AVUSTURYA', Albania: 'ARNAVUTLUK', Lithuania: 'LİTVANYA', Latvia: 'LETONYA', Estonia: 'ESTONYA', 'Syria (France)': 'SURİYE', 'Mesopotamia (GB)': 'IRAK', Iraq: 'IRAK', 'Mandatory Palestine (GB)': 'FİLİSTİN', 'Algeria (France)': 'CEZAYİR', 'Morocco (France)': 'FAS', Tunisia: 'TUNUS', Philippines: 'FİLİPİNLER', 'French Indo-China': 'FRANSIZ ÇİNHİNDİ', Siam: 'SİYAM', Mongolia: 'MOĞOLİSTAN', Manchukuo: 'MANÇUKUO', Canada: 'KANADA', 'Saudi Arabia': 'SUUDİ ARABİSTAN', Malaysia: 'MALAYA',
  };
  const LABEL_EN = { 'Empire of Japan': 'JAPAN', 'Chinese warlords': 'CHINA', 'British Raj': 'INDIA', 'Syria (France)': 'SYRIA', 'Mesopotamia (GB)': 'IRAQ', 'Mandatory Palestine (GB)': 'PALESTINE', 'Algeria (France)': 'ALGERIA', 'Morocco (France)': 'MOROCCO', 'French Indo-China': 'INDOCHINA', 'Dutch East Indies': 'NETHERLANDS EAST INDIES', Malaysia: 'MALAYA' };
  const SIDE = { axis: '#c23a2e', allies: '#78a6d6', soviet: '#e0a13a', japan: '#c23a2e', neutral: '#9a9486' };
  NF.MAP_SIDE = SIDE;

  function makeProj(bounds) {
    let [lo0, la0, lo1, la1] = bounds;
    const wrap = lo1 > 180;
    const midLat = (la0 + la1) / 2;
    const k = Math.cos((midLat * Math.PI) / 180);
    const spanX = (lo1 - lo0) * k, spanY = la1 - la0;
    const margin = 0.06;
    const s = Math.min((W * (1 - margin * 2)) / spanX, (H * (1 - margin * 2)) / spanY);
    const cx = (lo0 + lo1) / 2, cy = (la0 + la1) / 2;
    const raw = (lon, lat) => [W / 2 + (lon - cx) * k * s, H / 2 - (lat - cy) * s];
    const f = (lon, lat) => {
      if (wrap && lon < 0) lon += 360;
      return raw(lon, lat);
    };
    f.raw = raw;
    f.scale = s;
    f.wrap = wrap;
    f.bounds = [lo0, la0, lo1, la1];
    return f;
  }

  function ringPath(p, r, proj, wrap) {
    let first = true;
    let prev = null;
    for (let i = 0; i < r.length; i += 2) {
      let lon = r[i];
      if (wrap && lon < 0) lon += 360;
      if (prev != null) {
        while (lon - prev > 180) lon -= 360;
        while (prev - lon > 180) lon += 360;
      }
      prev = lon;
      const q = proj.raw ? proj.raw(lon, r[i + 1]) : proj(lon, r[i + 1]);
      if (first) {
        p.moveTo(q[0], q[1]);
        first = false;
      } else p.lineTo(q[0], q[1]);
    }
    p.closePath();
  }
  function inView(b, bounds, wrap) {
    let [a, c, e, d] = b;
    const [lo0, la0, lo1, la1] = bounds;
    const pad = 12;
    if (wrap && e < 0) {
      a += 360;
      e += 360;
    }
    if (wrap && a < 0 && e > 0) return true;
    return !(e < lo0 - pad || a > lo1 + pad || d < la0 - pad || c > la1 + pad);
  }

  function boundsFor(p) {
    const pts0 = [];
    (p.markers || []).forEach((m) => pts0.push([m.lon, m.lat]));
    (p.arrows || []).forEach((a) => {
      pts0.push(a.from);
      pts0.push(a.to);
    });
    const reg = p.region && REGIONS[p.region] ? REGIONS[p.region].slice() : null;
    if (reg && pts0.length) {
      // focus on the action when it is small compared with the region
      const wrap = reg[2] > 180;
      const L = pts0.map(([lo, la]) => [wrap && lo < 0 ? lo + 360 : lo, la]);
      let lo0 = 1e9, la0 = 1e9, lo1 = -1e9, la1 = -1e9;
      for (const [lo, la] of L) {
        lo0 = Math.min(lo0, lo);
        lo1 = Math.max(lo1, lo);
        la0 = Math.min(la0, la);
        la1 = Math.max(la1, la);
      }
      const spanLo = Math.max(lo1 - lo0, 6), spanLa = Math.max(la1 - la0, 4);
      if ((reg[2] - reg[0]) > spanLo * 2.6 && (reg[3] - reg[1]) > spanLa * 2.6) {
        const cx = (lo0 + lo1) / 2, cy = (la0 + la1) / 2;
        const hw = Math.max(spanLo * 0.95, 9), hh = Math.max(spanLa * 0.95, 5);
        return [cx - hw, cy - hh, cx + hw, cy + hh];
      }
      return reg;
    }
    if (reg) return reg;
    const pts = [];
    (p.markers || []).forEach((m) => pts.push([m.lon, m.lat]));
    (p.arrows || []).forEach((a) => {
      pts.push(a.from);
      pts.push(a.to);
    });
    if (!pts.length) return REGIONS.europe.slice();
    let lo0 = 1e9, la0 = 1e9, lo1 = -1e9, la1 = -1e9;
    for (const [lo, la] of pts) {
      lo0 = Math.min(lo0, lo);
      lo1 = Math.max(lo1, lo);
      la0 = Math.min(la0, la);
      la1 = Math.max(la1, la);
    }
    const pad = Math.max(4, (lo1 - lo0) * 0.35);
    return [lo0 - pad, la0 - pad * 0.6, lo1 + pad, la1 + pad * 0.6];
  }

  // ------------------------------------------------------------------ static map plate
  function drawPlate(g, proj, year, lang, seed) {
    const bounds = proj.bounds, wrap = proj.wrap;
    // sea
    g.fillStyle = NF.linear(g, 0, -300, 0, H + 300, [[0, '#071016'], [1, '#03070a']]);
    g.fillRect(-600, -400, W + 1200, H + 800);
    // engraved sea hatching
    g.strokeStyle = 'rgba(120,150,170,0.05)';
    g.lineWidth = 1;
    g.beginPath();
    for (let y = -400; y < H + 400; y += 7) {
      g.moveTo(-600, y);
      g.lineTo(W + 600, y);
    }
    g.stroke();
    // graticule
    g.strokeStyle = 'rgba(190,170,120,0.08)';
    g.lineWidth = 1;
    g.beginPath();
    const step = bounds[2] - bounds[0] > 80 ? 15 : bounds[2] - bounds[0] > 25 ? 5 : 1;
    for (let lon = Math.floor(bounds[0] / step) * step - step * 4; lon <= bounds[2] + step * 4; lon += step) {
      const a = proj(lon, bounds[1] - 30), b = proj(lon, bounds[3] + 30);
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
    }
    for (let lat = Math.floor(bounds[1] / step) * step - step * 3; lat <= bounds[3] + step * 3; lat += step) {
      const a = proj(bounds[0] - 60, lat), b = proj(bounds[2] + 60, lat);
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
    }
    g.stroke();
    if (!GEO) return;
    // land path
    const land = new Path2D();
    for (const L of GEO.land) if (inView(L.b, bounds, wrap)) ringPath(land, L.r, proj, wrap);
    // waterlines around the coast (engraving style)
    g.save();
    g.lineJoin = 'round';
    for (let i = 6; i >= 1; i--) {
      g.strokeStyle = `rgba(150,170,180,${0.035 * (7 - i) / 6})`;
      g.lineWidth = i * 9;
      g.stroke(land);
    }
    g.restore();
    g.fillStyle = '#16181a';
    g.fill(land);
    // paper texture on land
    g.save();
    g.clip(land);
    const tex = NF.tinted('fog', '#d8c8a0');
    g.globalAlpha = 0.07;
    for (let x = -600; x < W + 600; x += 400) for (let y = -400; y < H + 400; y += 400) g.drawImage(tex, x, y, 400, 400);
    g.globalAlpha = 1;
    // relief shading: subtle inner light
    g.restore();
    // borders
    const cs = year >= 1945 ? GEO.c1945 : GEO.c1938;
    g.save();
    g.strokeStyle = 'rgba(200,180,130,0.28)';
    g.lineWidth = 1.3;
    g.setLineDash([6, 5]);
    for (const c of cs) {
      const p = new Path2D();
      let any = false;
      for (const R of c.rings) if (inView(R.b, bounds, wrap)) {
        ringPath(p, R.r, proj, wrap);
        any = true;
      }
      if (any) g.stroke(p);
    }
    g.restore();
    // coastline
    g.strokeStyle = 'rgba(214,196,150,0.55)';
    g.lineWidth = 1.6;
    g.stroke(land);
    // country labels
    const span = bounds[2] - bounds[0];
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const c of cs) {
      // largest ring centroid
      let best = null, bestA = 0;
      for (const R of c.rings) {
        const b = R.b;
        const a = (b[2] - b[0]) * (b[3] - b[1]);
        if (a > bestA) {
          bestA = a;
          best = R;
        }
      }
      if (!best || bestA < span * span * 0.004) continue;
      const cxl = (best.b[0] + best.b[2]) / 2, cyl = (best.b[1] + best.b[3]) / 2;
      if (!inView([cxl, cyl, cxl, cyl], [bounds[0] + 2, bounds[1] + 1, bounds[2] - 2, bounds[3] - 1], wrap)) continue;
      const nm = lang === 'tr' ? TR[c.n] : LABEL_EN[c.n] || c.n.toUpperCase();
      if (!nm || nm.length > 22) continue;
      const q = proj(cxl, cyl);
      const fs = Math.max(13, Math.min(30, Math.sqrt(bestA) * proj.scale * 0.09));
      g.font = `600 ${fs}px ${NF.fonts.title}`;
      g.fillStyle = 'rgba(214,196,150,0.22)';
      g.fillText(nm.split('').join(' '), q[0], q[1]);
    }
    g.restore();
    void seed;
  }

  /* A printed paper map of a region, for map tables and wall maps in the 3D rooms. */
  NF.mapTexture = function (region, cw, ch, o = {}) {
    const bounds = (REGIONS[region] || REGIONS.europe).slice();
    const [lo0, la0, lo1, la1] = bounds;
    const wrap = lo1 > 180;
    const k = Math.cos((((la0 + la1) / 2) * Math.PI) / 180);
    const s = Math.max((cw * 0.98) / ((lo1 - lo0) * k), (ch * 0.98) / (la1 - la0));
    const cx = (lo0 + lo1) / 2, cy = (la0 + la1) / 2;
    const raw = (lon, lat) => [cw / 2 + (lon - cx) * k * s, ch / 2 - (lat - cy) * s];
    const proj = (lon, lat) => {
      if (wrap && lon < 0) lon += 360;
      return raw(lon, lat);
    };
    proj.raw = raw;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const g = c.getContext('2d');
    g.fillStyle = o.sea || '#a4b0ae';
    g.fillRect(0, 0, cw, ch);
    // graticule
    g.strokeStyle = 'rgba(40,50,60,0.25)';
    g.lineWidth = 1;
    const step = lo1 - lo0 > 80 ? 15 : lo1 - lo0 > 25 ? 5 : 1;
    g.beginPath();
    for (let lon = Math.floor(lo0 / step) * step; lon <= lo1 + step; lon += step) {
      const a2 = proj(lon, la0 - 5), b2 = proj(lon, la1 + 5);
      g.moveTo(a2[0], a2[1]);
      g.lineTo(b2[0], b2[1]);
    }
    for (let lat = Math.floor(la0 / step) * step; lat <= la1 + step; lat += step) {
      const a2 = proj(lo0 - 5, lat), b2 = proj(lo1 + 5, lat);
      g.moveTo(a2[0], a2[1]);
      g.lineTo(b2[0], b2[1]);
    }
    g.stroke();
    if (GEO) {
      const land = new Path2D();
      for (const L of GEO.land) if (inView(L.b, bounds, wrap)) ringPath(land, L.r, proj, wrap);
      g.save();
      for (let i = 4; i >= 1; i--) {
        g.strokeStyle = `rgba(60,80,90,${0.05 * (5 - i)})`;
        g.lineWidth = i * 5;
        g.stroke(land);
      }
      g.restore();
      g.fillStyle = o.land || '#d6cba8';
      g.fill(land);
      const cs = (o.year || 1940) >= 1945 ? GEO.c1945 : GEO.c1938;
      g.save();
      g.strokeStyle = 'rgba(110,40,30,0.55)';
      g.lineWidth = 1.6;
      g.setLineDash([7, 4]);
      for (const cc of cs) {
        const p2 = new Path2D();
        let any = false;
        for (const Rr of cc.rings)
          if (inView(Rr.b, bounds, wrap)) {
            ringPath(p2, Rr.r, proj, wrap);
            any = true;
          }
        if (any) g.stroke(p2);
      }
      g.restore();
      g.strokeStyle = 'rgba(30,34,36,0.85)';
      g.lineWidth = 1.8;
      g.stroke(land);
      // country names
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const span = lo1 - lo0;
      for (const cc of cs) {
        let best = null, bestA = 0;
        for (const Rr of cc.rings) {
          const bb = Rr.b;
          const ar = (bb[2] - bb[0]) * (bb[3] - bb[1]);
          if (ar > bestA) {
            bestA = ar;
            best = Rr;
          }
        }
        if (!best || bestA < span * span * 0.004) continue;
        const cxl = (best.b[0] + best.b[2]) / 2, cyl = (best.b[1] + best.b[3]) / 2;
        const nm = o.lang === 'tr' ? TR[cc.n] : LABEL_EN[cc.n] || cc.n.toUpperCase();
        if (!nm || nm.length > 20) continue;
        const q = proj(cxl, cyl);
        if (q[0] < 20 || q[0] > cw - 20 || q[1] < 20 || q[1] > ch - 20) continue;
        const fs = Math.max(12, Math.min(34, Math.sqrt(bestA) * s * 0.08));
        g.font = `600 ${fs}px ${NF.fonts.serif}`;
        g.fillStyle = 'rgba(40,34,26,0.7)';
        g.fillText(nm, q[0], q[1]);
      }
    }
    // paper wear
    const R = NF.rng ? NF.rng(cw + ch) : Math.random;
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(80,60,30,${R() * 0.06})`;
      g.fillRect(R() * cw, R() * ch, 1 + R() * 4, 1 + R() * 3);
    }
    for (const x of [cw / 3, (2 * cw) / 3]) {
      const gr = g.createLinearGradient(x - 6, 0, x + 6, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.5, 'rgba(60,50,30,0.14)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - 6, 0, 12, ch);
    }
    c.proj = proj;
    return c;
  };

  // ------------------------------------------------------------------ the kit
  NF.KITS = NF.KITS || {};
  NF.KITS.map = function (scene, film) {
    const p = scene.params || {};
    const year = +(String(film.id).slice(0, 4)) || 1942;
    const bounds = boundsFor(p);
    const proj = makeProj(bounds);
    const seed = NF.seedOf(film.id + 'map' + JSON.stringify(bounds));
    const markers = (p.markers || []).slice(0, 12);
    const layouts = {};
    const arrows = (p.arrows || []).slice(0, 10);
    // staggered timings
    const tArrow = arrows.map((a, i) => 1.0 + i * 0.9);
    const tMark = markers.map((m, i) => 0.8 + i * 0.7);
    // camera focus on the centroid of the action
    let fx = W / 2, fy = H / 2;
    const pts = [];
    markers.forEach((m) => pts.push(proj(m.lon, m.lat)));
    arrows.forEach((a) => pts.push(proj(a.to[0], a.to[1])));
    if (pts.length) {
      fx = pts.reduce((s, q) => s + q[0], 0) / pts.length;
      fy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    }
    const shot = {
      minDur: Math.max(8, 2.5 + Math.max(tArrow.length ? tArrow[tArrow.length - 1] + 2.4 : 0, tMark.length ? tMark[tMark.length - 1] + 1.5 : 0)),
      grade: { sat: 0.85, contrast: 1.08, bloom: 0.6, thresh: 0.6, ink: 0.1, vign: 0.95, htint: [0.02, 0.015, 0.0] },
      cam: (t, info) => {
        const k = NF.ease.inOut(NF.clamp(t / info.dur));
        return { x: NF.lerp(W / 2, NF.lerp(W / 2, fx, 0.35), k), y: NF.lerp(H / 2, NF.lerp(H / 2, fy, 0.35), k), z: NF.lerp(1.0, 1.12, k) };
      },
      draw: (S, t, info) => {
        const lang = info.lang || 'en';
        S.cached('map-' + seed + '-' + lang + '-' + (NF.geoReady() ? 1 : 0), { d: 1, pad: 300, res: 1.5 }, (g) => drawPlate(g, proj, year, lang, seed));
        // drifting mist over the map
        S.world(1, (g) => NF.fx.band(g, t, { y: H * 0.45, h: 700, color: '#8a9aa8', alpha: 0.07, speed: 6, seed, tex: 'fog' }));
        S.world(1, (g) => {
          // arrows
          arrows.forEach((a, i) => drawArrow(g, t - tArrow[i], a, proj, i + seed));
          // markers, their labels placed so that none covers another
          const lay = layouts[lang] || (layouts[lang] = layoutLabels(g, markers, proj, lang));
          markers.forEach((m, i) => drawMarker(g, t - tMark[i], m, proj, lang, i, lay[i]));
        });
        // legend
        S.screen((g) => {
          const used = [...new Set(arrows.map((a) => a.side || 'axis'))];
          if (!used.length) return;
          const names = { en: { axis: 'Axis', allies: 'Western Allies', soviet: 'Soviet Union', japan: 'Japan', neutral: 'Neutral' }, tr: { axis: 'Mihver', allies: 'Batılı Müttefikler', soviet: 'Sovyetler Birliği', japan: 'Japonya', neutral: 'Tarafsız' } }[lang] || {};
          g.font = `600 17px ${NF.fonts.mono}`;
          g.textBaseline = 'middle';
          let y = H - 60 - used.length * 30;
          const a = NF.smooth(0.5, 1.5, t);
          for (const sd of used) {
            g.fillStyle = NF.rgba(SIDE[sd] || SIDE.axis, 0.9 * a);
            g.fillRect(W - 300, y - 3, 44, 6);
            g.fillStyle = `rgba(214,196,150,${0.85 * a})`;
            g.fillText((names[sd] || sd).toUpperCase(), W - 244, y);
            y += 30;
          }
        });
      },
    };
    return shot;
  };

  function drawArrow(g, e, a, proj, seed) {
    if (e <= 0) return;
    const k = NF.ease.out(NF.clamp(e / 2.2));
    const A = proj(a.from[0], a.from[1]), B = proj(a.to[0], a.to[1]);
    const dx = B[0] - A[0], dy = B[1] - A[1];
    const len = Math.hypot(dx, dy) || 1;
    const bend = (NF.hash(seed * 13) < 0.5 ? -1 : 1) * 0.18 * len;
    const C = [(A[0] + B[0]) / 2 - (dy / len) * bend, (A[1] + B[1]) / 2 + (dx / len) * bend];
    const col = SIDE[a.side] || SIDE.axis;
    const pt = (u) => [(1 - u) * (1 - u) * A[0] + 2 * (1 - u) * u * C[0] + u * u * B[0], (1 - u) * (1 - u) * A[1] + 2 * (1 - u) * u * C[1] + u * u * B[1]];
    const N = 40;
    const wmax = Math.max(10, Math.min(30, len * 0.05));
    g.save();
    // glow
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = NF.rgba(col, 0.12);
    g.lineWidth = wmax * 2.2;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= N * k; i++) {
      const q = pt(i / N);
      if (i === 0) g.moveTo(q[0], q[1]);
      else g.lineTo(q[0], q[1]);
    }
    g.stroke();
    g.globalCompositeOperation = 'source-over';
    // tapered body
    const left = [], right = [];
    const m = Math.max(2, Math.floor(N * k));
    for (let i = 0; i <= m; i++) {
      const u = i / N;
      const q = pt(u), q2 = pt(Math.min(1, u + 0.01));
      const tx = q2[0] - q[0], ty = q2[1] - q[1];
      const tl = Math.hypot(tx, ty) || 1;
      const w = wmax * (0.35 + 0.65 * (i / m)) * 0.5;
      left.push([q[0] - (ty / tl) * w, q[1] + (tx / tl) * w]);
      right.push([q[0] + (ty / tl) * w, q[1] - (tx / tl) * w]);
    }
    const tip = pt(m / N), pre = pt(Math.max(0, m / N - 0.03));
    const hx = tip[0] - pre[0], hy = tip[1] - pre[1];
    const hl = Math.hypot(hx, hy) || 1;
    const ux = hx / hl, uy = hy / hl;
    g.fillStyle = NF.rgba(col, 0.88);
    g.beginPath();
    g.moveTo(left[0][0], left[0][1]);
    for (const q of left) g.lineTo(q[0], q[1]);
    g.lineTo(tip[0] - uy * wmax, tip[1] + ux * wmax);
    g.lineTo(tip[0] + ux * wmax * 1.4, tip[1] + uy * wmax * 1.4);
    g.lineTo(tip[0] + uy * wmax, tip[1] - ux * wmax);
    for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
    g.closePath();
    g.fill();
    // ink texture strokes inside the arrow
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 1;
    for (let i = -20; i < 20; i++) {
      g.beginPath();
      g.moveTo(A[0] + i * 9, A[1] - 400);
      g.lineTo(A[0] + i * 9 + 400, A[1] + 400);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = 'rgba(20,10,8,0.7)';
    g.lineWidth = 1.5;
    g.stroke();
    g.restore();
  }

  /* where each marker's name goes: beside its dot, on the side and at the height where it covers
     no other name and no other dot (tried in order of preference), with a leader line to it */
  function layoutLabels(g, markers, proj, lang) {
    g.save();
    g.font = `600 22px ${NF.fonts.mono}`;
    const dots = markers.map((m) => proj(m.lon, m.lat));
    const boxes = [];
    const hit = (b, pad) => boxes.some((o) => b.x0 < o.x1 + pad && b.x1 > o.x0 - pad && b.y0 < o.y1 + pad && b.y1 > o.y0 - pad) || dots.some((d) => d[0] > b.x0 - 12 && d[0] < b.x1 + 12 && d[1] > b.y0 - 12 && d[1] < b.y1 + 12);
    const out = markers.map((m, i) => {
      const name = m.name ? (m.name[lang] || m.name.en || '') : '';
      const q = dots[i];
      const w = g.measureText(name.toUpperCase()).width + 8, h = 28;
      const pref = NF.hash(i * 17 + 3) < 0.5 ? -1 : 1;
      let best = null, bestScore = Infinity;
      for (const dy of [-26, -52, 30, -78, 56, -104, 82, -130]) {
        for (const side of [pref, -pref]) {
          const lx = q[0] + 26 * side, ly = q[1] + dy;
          const b = side > 0 ? { x0: lx, x1: lx + w, y0: ly - h / 2, y1: ly + h / 2 } : { x0: lx - w, x1: lx, y0: ly - h / 2, y1: ly + h / 2 };
          const off = b.x0 < 12 || b.x1 > W - 12 || b.y0 < 12 || b.y1 > H - 12;
          const score = (hit(b, 4) ? 10 : 0) + (off ? 5 : 0) + Math.abs(dy) * 0.01;
          if (score < bestScore) {
            bestScore = score;
            best = { side, lx, ly, b };
          }
          if (score < 1) break;
        }
        if (bestScore < 1) break;
      }
      if (name) boxes.push(best.b);
      return { side: best.side, lx: best.lx, ly: best.ly };
    });
    g.restore();
    return out;
  }
  function drawMarker(g, e, m, proj, lang, i, lay) {
    if (e <= 0) return;
    const q = proj(m.lon, m.lat);
    const a = NF.smooth(0, 0.5, e);
    const kind = m.kind || 'city';
    const col = kind === 'battle' || kind === 'bombing' || kind === 'massacre' || kind === 'siege' || kind === 'sinking' ? '#e0553a' : kind === 'conference' || kind === 'surrender' ? '#e6c77a' : kind === 'landing' ? '#86b4e0' : '#e6d6b0';
    g.save();
    // pulse rings
    for (let r = 0; r < 2; r++) {
      const ph = ((e * 0.7 + r * 0.5) % 1);
      g.strokeStyle = NF.rgba(col, (1 - ph) * 0.6 * a);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(q[0], q[1], 8 + ph * 34, 0, NF.TAU);
      g.stroke();
    }
    NF.glow(g, q[0], q[1], 40, col, 0.5 * a);
    g.fillStyle = NF.rgba(col, a);
    if (kind === 'battle') {
      g.strokeStyle = NF.rgba(col, a);
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(q[0] - 8, q[1] - 8);
      g.lineTo(q[0] + 8, q[1] + 8);
      g.moveTo(q[0] + 8, q[1] - 8);
      g.lineTo(q[0] - 8, q[1] + 8);
      g.stroke();
    } else if (kind === 'conference' || kind === 'surrender') {
      g.save();
      g.translate(q[0], q[1]);
      g.rotate(Math.PI / 4);
      g.fillRect(-6, -6, 12, 12);
      g.restore();
    } else {
      g.beginPath();
      g.arc(q[0], q[1], 6, 0, NF.TAU);
      g.fill();
    }
    // label with leader line
    const name = m.name ? (m.name[lang] || m.name.en || '') : '';
    if (name) {
      const side = lay ? lay.side : NF.hash(i * 17 + 3) < 0.5 ? -1 : 1;
      const lx = lay ? lay.lx : q[0] + 26 * side, ly = lay ? lay.ly : q[1] - 26 - (i % 3) * 12;
      g.strokeStyle = NF.rgba('#d6c496', 0.5 * a);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(q[0] + 6 * side, q[1] + (ly < q[1] ? -6 : 6));
      g.lineTo(lx, ly);
      g.stroke();
      g.font = `600 22px ${NF.fonts.mono}`;
      g.textAlign = side > 0 ? 'left' : 'right';
      g.textBaseline = 'middle';
      const shown = name.toUpperCase().slice(0, Math.ceil(name.length * NF.clamp(e / 0.8)));
      g.fillStyle = `rgba(0,0,0,${0.7 * a})`;
      g.fillText(shown, lx + 4 * side + 1.5, ly + 1.5);
      g.fillStyle = `rgba(236,224,196,${0.95 * a})`;
      g.fillText(shown, lx + 4 * side, ly);
    }
    g.restore();
  }
})();
