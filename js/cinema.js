/* ============================================================
   GW CINEMA v2 — engine for the dark-deco animated shorts
   "Premium period" render layer: painterly texture, layered
   atmosphere, rim light, silent-era artifacts.
   Style rules: docs/animation-style-notes.md
   Data API unchanged: window.GW_FILMS (one entry per month id).
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- period palettes ----------------
     sky[3] zenith→horizon · glow (bloom) · light (key/rim)
     haze (air) · far/mid (depth planes) · ink (foreground)   */
  var PAL = {
    blood: { sky: ["#171008", "#432010", "#7c3d1c"], glow: "#c98a4a", light: "#ecc98f", haze: "#59371f", far: "#2a1a10", mid: "#170e08", ink: "#080502", w1: "#2e1c10", w2: "#0c0704" },
    night: { sky: ["#0b1214", "#1b2a2c", "#39544c"], glow: "#a8c8b4", light: "#d8e8d0", haze: "#24403c", far: "#152422", mid: "#0d1614", ink: "#040807", w1: "#15302c", w2: "#050a09" },
    steel: { sky: ["#272a22", "#4a4f3e", "#7d8266"], glow: "#c5c8a8", light: "#e8e9d2", haze: "#565b45", far: "#343827", mid: "#1e2116", ink: "#0a0b06", w1: "#3a4030", w2: "#101208" },
    dawn:  { sky: ["#1d1216", "#502a2c", "#96543a"], glow: "#d99a5f", light: "#f2d0a0", haze: "#5c3a2c", far: "#2c1a16", mid: "#180d0b", ink: "#080403", w1: "#342018", w2: "#0d0705" },
    gold:  { sky: ["#241808", "#6b4818", "#b08038"], glow: "#e2b365", light: "#f5dca6", haze: "#7a5a28", far: "#3d2c10", mid: "#231808", ink: "#0c0803", w1: "#4a3a1a", w2: "#120d05" },
    gas:   { sky: ["#181c0e", "#3b4420", "#6f7838"], glow: "#a9b25c", light: "#d8de96", haze: "#48512a", far: "#282e14", mid: "#171b0a", ink: "#0a0c04", w1: "#333a1c", w2: "#0d0f06" }
  };
  function M(o, d) { return PAL[(o && o.mood) || d] || PAL.night; }

  /* ---------------- per-scene defs: gradients + painterly filters ---------------- */
  function DEFS(m) {
    return '<defs>' +
      '<linearGradient id="gSky" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + m.sky[0] + '"/><stop offset=".56" stop-color="' + m.sky[1] + '"/><stop offset="1" stop-color="' + m.sky[2] + '"/></linearGradient>' +
      '<linearGradient id="gSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + m.w1 + '"/><stop offset="1" stop-color="' + m.w2 + '"/></linearGradient>' +
      '<radialGradient id="gGlow"><stop offset="0" stop-color="' + m.light + '" stop-opacity=".9"/><stop offset=".38" stop-color="' + m.glow + '" stop-opacity=".34"/><stop offset="1" stop-color="' + m.glow + '" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="gLamp"><stop offset="0" stop-color="' + m.light + '" stop-opacity=".5"/><stop offset="1" stop-color="' + m.light + '" stop-opacity="0"/></radialGradient>' +
      '<filter id="fLand" x="-6%" y="-8%" width="112%" height="118%"><feTurbulence type="fractalNoise" baseFrequency="0.011 0.021" numOctaves="3" seed="7" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="17"/></filter>' +
      '<filter id="fLand2" x="-6%" y="-8%" width="112%" height="118%"><feTurbulence type="fractalNoise" baseFrequency="0.02 0.032" numOctaves="2" seed="11" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="8"/></filter>' +
      '<filter id="fChar" x="-35%" y="-25%" width="170%" height="150%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.032" numOctaves="2" seed="4" result="t"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="t" scale="5" result="rough"/>' +
      '<feMorphology in="rough" operator="dilate" radius="2" result="fat"/>' +
      '<feOffset in="fat" dx="-5" dy="-4" result="off"/>' +
      '<feComposite in="off" in2="rough" operator="out" result="ring"/>' +
      '<feFlood flood-color="' + m.light + '" flood-opacity=".3"/>' +
      '<feComposite in2="ring" operator="in" result="rim"/>' +
      '<feMerge><feMergeNode in="rim"/><feMergeNode in="rough"/></feMerge></filter>' +
      '<filter id="fPuff" x="-60%" y="-70%" width="220%" height="240%"><feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="2" seed="9" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="36" result="d"/><feGaussianBlur in="d" stdDeviation="7"/></filter>' +
      '<filter id="fBlur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="14"/></filter>' +
      '<filter id="fBlur6" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="6"/></filter>' +
      '<filter id="fSmoke" x="-80%" y="-90%" width="260%" height="300%"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="28" result="d"/><feGaussianBlur in="d" stdDeviation="5"/></filter>' +
      '<filter id="fNoise"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 0.72 0 0 0 0 0.66 0 0 0 0 0.54 0 0 0 0.5 0"/><feComposite operator="in" in2="SourceGraphic"/></filter>' +
      '</defs>';
  }

  /* ---------------- painterly helpers ---------------- */
  function skyBlock(m, hy) {
    return '<rect x="-60" y="-60" width="1720" height="1020" fill="url(#gSky)"/>' +
      '<ellipse cx="800" cy="' + (hy || 620) + '" rx="1040" ry="170" fill="' + m.glow + '" opacity=".3" filter="url(#fBlur)"/>';
  }
  function stars(op) {
    var pts = [[140, 90], [320, 170], [540, 70], [780, 140], [1000, 62], [1250, 115], [1445, 185], [1530, 72], [220, 250], [1100, 215], [670, 225]];
    return '<g opacity="' + (op || 0.35) + '">' + pts.map(function (p, i) {
      return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i % 3 ? 1.3 : 2) + '" fill="#e8e4d4" class="' + (i % 2 ? "gw-winkA" : "gw-winkB") + '"/>';
    }).join("") + '</g>';
  }
  function celest(m, x, y, r, strong) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 3.2) + '" fill="url(#gGlow)"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + m.light + '" opacity="' + (strong ? ".95" : ".85") + '"/>' +
      (strong ? "" : '<circle cx="' + (x + r * 0.28) + '" cy="' + (y - r * 0.18) + '" r="' + (r * 0.92) + '" fill="' + m.sky[1] + '" opacity=".16"/>') +
      '<ellipse cx="' + x + '" cy="' + (y + r * 0.15) + '" rx="' + (r * 1.9) + '" ry="' + (r * 0.16) + '" fill="' + m.far + '" opacity=".5" filter="url(#fBlur6)"/>';
  }
  function clouds(m, y, sc, op, cls) {
    var rows = [[180, 90, 26], [520, 150, 34], [900, 120, 28], [1300, 170, 38], [700, 80, 20], [1520, 90, 24]];
    return '<g class="' + (cls || "plx-a") + '"><g filter="url(#fPuff)" opacity="' + (op || 0.5) + '">' +
      rows.map(function (c) {
        return '<ellipse cx="' + c[0] + '" cy="' + (y + (c[0] % 3) * 14) + '" rx="' + (c[1] * sc) + '" ry="' + (c[2] * sc) + '" fill="' + m.haze + '"/>';
      }).join("") + '</g></g>';
  }
  function hazeBand(m, y, h, op) {
    return '<rect x="-60" y="' + y + '" width="1720" height="' + h + '" fill="' + m.haze + '" opacity="' + op + '" filter="url(#fBlur)"/>';
  }
  function smokeCol(m, x, y, s, d) {
    return '<g class="gw-smokedrift" style="animation-delay:' + (d || 0) + 's"><g filter="url(#fSmoke)" transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
      '<ellipse cx="0" cy="-24" rx="30" ry="22" fill="' + m.far + '" opacity=".8"/>' +
      '<ellipse cx="16" cy="-56" rx="24" ry="17" fill="' + m.mid + '" opacity=".7"/></g></g>';
  }
  function boom(m, x, y, s, extra) {
    return '<g class="gw-boom ' + (extra || "") + '" transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
      '<circle cx="0" cy="-60" r="120" fill="url(#gGlow)"/>' +
      '<g filter="url(#fLand2)"><path d="M0,0 L-14,-52 L-34,-30 L-20,-78 L-46,-66 L-10,-104 L0,-150 L10,-104 L46,-66 L20,-78 L34,-30 L14,-52 Z" fill="' + m.glow + '" opacity=".95"/>' +
      '<circle cx="0" cy="-58" r="18" fill="' + m.light + '"/></g></g>';
  }
  function occluder(m, where) {
    var d = "";
    if (where === "bl") d = '<path d="M-80,960 L-80,660 C140,640 300,760 470,830 C580,872 660,900 740,960 Z"/>';
    else if (where === "br") d = '<path d="M1680,960 L1680,660 C1460,640 1300,760 1130,830 C1020,872 940,900 860,960 Z"/>';
    else if (where === "b") d = '<path d="M-80,960 L-80,810 C240,770 520,838 820,806 C1120,776 1380,844 1680,800 L1680,960 Z"/>';
    else if (where === "tl") d = '<path d="M-80,-60 L560,-60 C450,66 260,128 -80,150 Z"/>';
    else if (where === "tr") d = '<path d="M1680,-60 L1040,-60 C1150,66 1340,128 1680,150 Z"/>';
    return '<g class="plx-c"><g filter="url(#fBlur)" fill="' + m.ink + '" opacity=".96">' + d + '</g></g>';
  }
  function texRect() {
    return '<rect width="1600" height="900" fill="#808080" filter="url(#fNoise)" style="mix-blend-mode:overlay" opacity=".32"/>';
  }
  function heads(x0, x1, y, r, step, fill) {
    var s = "";
    for (var x = x0; x <= x1; x += step) {
      var jy = ((x * 13) % 17) - 8, rr = r + ((x * 7) % 5) - 2;
      s += '<circle cx="' + x + '" cy="' + (y + jy * 0.7) + '" r="' + rr + '"/>' +
        ((x % 3 === 0) ? '<rect x="' + (x - rr - 3) + '" y="' + (y + jy * 0.7 - rr + 1) + '" width="' + (rr * 2 + 6) + '" height="3.4" rx="1.7"/>' : "");
    }
    return '<g fill="' + fill + '">' + s + "</g>";
  }
  function minaret(x, base, h, fill) {
    return '<g fill="' + fill + '"><rect x="' + (x - 7) + '" y="' + (base - h) + '" width="14" height="' + h + '"/>' +
      '<rect x="' + (x - 13) + '" y="' + (base - h * 0.62) + '" width="26" height="10"/>' +
      '<path d="M' + (x - 11) + ',' + (base - h) + ' L' + x + ',' + (base - h - 42) + ' L' + (x + 11) + ',' + (base - h) + ' Z"/>' +
      '<circle cx="' + x + '" cy="' + (base - h - 50) + '" r="5" fill="none" stroke="' + fill + '" stroke-width="3"/></g>';
  }
  function lampGlow(x, y, r) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#gLamp)"/>';
  }
  function tinyColumn(m, n, x0, y0, dx, dy, s, cls) {
    var g = '<g class="' + (cls || "gw-march") + '"><g filter="url(#fLand2)" fill="' + m.ink + '">';
    for (var i = 0; i < n; i++) {
      var x = x0 + i * dx, y = y0 + i * dy;
      g += '<g class="gw-rock" style="animation-delay:-' + ((i % 5) * 0.11) + 's" transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
        '<path d="M-8,0 L-3,-30 Q-6,-46 0,-48 Q7,-46 4,-30 L8,0 Z"/><circle cx="1" cy="-56" r="7"/>' +
        (i % 3 === 0 ? '<rect x="4" y="-70" width="2" height="34" transform="rotate(12 5 -53)"/>' : "") + "</g>";
    }
    return g + "</g></g>";
  }
  function ship(m, t, x, y, s, cls, sunk) {
    var ink = m.ink, body = "";
    if (t === "dread") {
      body = '<path d="M-150,0 L150,0 L162,8 L140,28 L-140,28 L-158,10 Z"/>' +
        '<rect x="-44" y="-30" width="88" height="30"/><rect x="-12" y="-52" width="24" height="22"/>' +
        '<rect x="-66" y="-34" width="13" height="34"/><rect x="30" y="-34" width="13" height="34"/>' +
        '<path d="M-96,-4 L-90,-72 L-86,-72 L-82,-4 Z"/><rect x="-95" y="-72" width="16" height="9"/>' +
        '<rect x="-132" y="-12" width="40" height="12"/><rect x="-130" y="-18" width="52" height="5" transform="rotate(-5 -130 -18)"/>' +
        '<rect x="92" y="-12" width="40" height="12"/><rect x="88" y="-18" width="52" height="5" transform="rotate(5 88 -18)"/>';
    } else if (t === "liner") {
      body = '<path d="M-190,0 L190,0 L200,6 L178,30 L-178,30 L-198,8 Z"/>' +
        '<rect x="-120" y="-26" width="240" height="26"/>' +
        '<rect x="-96" y="-58" width="15" height="32"/><rect x="-52" y="-58" width="15" height="32"/><rect x="-8" y="-58" width="15" height="32"/><rect x="36" y="-58" width="15" height="32"/>' +
        Array.apply(null, Array(12)).map(function (_, i) { return '<circle cx="' + (-150 + i * 26) + '" cy="12" r="3" fill="' + m.light + '" opacity=".8" class="gw-winkA"/>'; }).join("");
    } else if (t === "small") {
      body = '<path d="M-90,0 L90,0 L98,6 L82,20 L-82,20 L-96,6 Z"/>' +
        '<rect x="-26" y="-20" width="52" height="20"/><rect x="-6" y="-36" width="10" height="18"/>' +
        '<path d="M-52,-2 L-48,-46 L-45,-46 L-43,-2 Z"/>';
    } else if (t === "boat") {
      body = '<path d="M-52,0 Q0,16 52,0 L44,-10 Q0,-2 -44,-10 Z"/>' +
        '<g>' + [-30, -15, 0, 15, 30].map(function (hx) { return '<circle cx="' + hx + '" cy="-16" r="7"/>'; }).join("") + '</g>';
    }
    var funnelSmoke = (t === "dread") ? smokeCol(m, x - 60 * s, y - 34 * s, 0.9 * s, 0) + smokeCol(m, x + 36 * s, y - 34 * s, 0.8 * s, 2.4) :
      (t === "liner") ? smokeCol(m, x - 88 * s, y - 58 * s, 0.8 * s, 0) + smokeCol(m, x + 2 * s, y - 58 * s, 0.9 * s, 1.8) :
      (t === "small") ? smokeCol(m, x, y - 36 * s, 0.6 * s, 0.7) : "";
    return '<g class="' + (cls || "gw-bob") + '"><g filter="url(#fChar)"><g fill="' + ink + '" transform="translate(' + x + ',' + y + ') scale(' + s + ')">' + body + "</g></g></g>" + (sunk ? "" : funnelSmoke);
  }

  /* ---------------- silhouette sprites (feet at y=0) ---------------- */
  var HATS = {
    peak: '<rect x="-16" y="-238" width="32" height="11"/><path d="M-16,-238 Q0,-250 16,-238 Z"/><path d="M2,-228 L27,-228 L21,-221 L2,-222 Z"/>',
    fez: '<path d="M-12,-227 L-9,-253 L9,-253 L12,-227 Z"/><rect x="13" y="-249" width="2.6" height="17"/>',
    kalpak: '<path d="M-15,-227 L-13,-254 Q0,-260 13,-254 L15,-227 Z"/>',
    kabalak: '<path d="M-15,-227 Q-16,-249 0,-251 Q16,-249 15,-227 Z"/>',
    brodie: '<path d="M-13,-229 Q0,-246 13,-229 Z"/><rect x="-22" y="-231" width="44" height="6" rx="3"/>',
    spike: '<path d="M-14,-228 Q0,-248 14,-228 Z"/><path d="M-2.5,-246 L0,-259 L2.5,-246 Z"/>',
    bowler: '<path d="M-11,-229 Q0,-245 11,-229 Z"/><rect x="-17" y="-231" width="34" height="5" rx="2.5"/>',
    sailor: '<rect x="-14" y="-236" width="28" height="8"/><ellipse cx="0" cy="-236" rx="16" ry="4.5"/>'
  };
  var HEAD = '<circle cx="0" cy="-213" r="15"/><rect x="-6" y="-202" width="12" height="10"/>';
  var LEGS = '<path d="M-16,0 L-5,0 L-4,-62 L-14,-62 Z"/><path d="M5,0 L16,0 L14,-62 L4,-62 Z"/>';
  var COAT = '<path d="M-27,-56 Q-23,-150 -20,-182 Q-9,-197 0,-197 Q9,-197 20,-182 Q23,-150 27,-56 L18,-52 L8,-58 L-4,-52 L-16,-58 Z"/>';
  var ARM = '<path d="M8,-178 L60,-152 L57,-142 L6,-165 Z"/><circle cx="60" cy="-148" r="5"/>';
  var RIFLE = '<path d="M16,-34 L22,-34 L26,-212 L23,-212 Z"/><rect x="23.4" y="-243" width="2.6" height="31"/>';
  function stand(hat, extra) { return "<g>" + LEGS + COAT + HEAD + HATS[hat] + (extra || "") + "</g>"; }
  function adv(hat) {
    return '<g transform="rotate(-13)">' +
      '<path d="M3,-62 L32,-9 L22,0 L-3,-56 Z"/><path d="M-3,-62 L-34,-6 L-43,-12 L-13,-58 Z"/>' +
      '<path d="M-21,-58 Q-19,-140 -16,-170 Q-7,-186 0,-186 Q7,-186 16,-170 Q19,-140 21,-58 Z"/>' +
      '<path d="M-24,-152 L58,-136 L58,-128 L-24,-142 Z"/><path d="M58,-136 L86,-131 L58,-129 Z"/>' +
      HEAD + HATS[hat] + "</g>";
  }
  var SPRITES = {
    officer: stand("peak"), officer_pt: stand("peak", ARM),
    kalpak: stand("kalpak"), kalpak_pt: stand("kalpak", ARM),
    fez: stand("fez"), fez_pt: stand("fez", ARM),
    civ: stand("bowler"), sailor: stand("sailor"),
    tr: stand("kabalak", RIFLE), uk: stand("brodie", RIFLE), de: stand("spike", RIFLE),
    tr_adv: adv("kabalak"), uk_adv: adv("brodie"), de_adv: adv("spike"),
    woman: '<g><path d="M-27,0 Q-15,-92 -10,-150 Q0,-163 10,-150 Q15,-92 27,0 L14,-6 L0,0 L-14,-6 Z"/>' +
      '<circle cx="0" cy="-176" r="13"/><path d="M-14,-184 Q0,-199 14,-184 L9,-158 L-9,-158 Z"/></g>',
    horse: '<g><ellipse cx="0" cy="-96" rx="66" ry="27"/>' +
      '<path d="M36,-108 L72,-172 L88,-165 L56,-98 Z"/><path d="M72,-172 L104,-154 L97,-143 L74,-155 Z"/>' +
      '<path d="M84,-176 L90,-188 L95,-175 Z"/><path d="M-62,-104 Q-86,-74 -78,-38 L-70,-42 Q-74,-74 -56,-96 Z"/>' +
      '<path d="M-56,-92 L-46,-2 L-34,0 L-38,-90 Z"/><path d="M-26,-94 L-31,-2 L-19,0 L-13,-92 Z"/>' +
      '<path d="M22,-92 L13,-2 L25,0 L32,-90 Z"/><path d="M46,-90 L52,-2 L64,0 L60,-88 Z"/>' +
      '<path d="M-8,-118 Q-5,-160 2,-168 Q8,-160 12,-118 Z"/><circle cx="3" cy="-181" r="12"/>' +
      '<path d="M-9,-190 Q3,-200 15,-190 Z"/><rect x="-13" y="-190" width="30" height="5" rx="2.5"/>' +
      '<path d="M12,-150 L58,-160 L59,-155 L13,-145 Z"/></g>',
    camel: '<g><ellipse cx="0" cy="-112" rx="58" ry="26"/>' +
      '<path d="M-18,-132 Q2,-162 20,-130 Z"/><path d="M40,-122 Q60,-152 56,-190 L68,-188 Q76,-148 56,-114 Z"/>' +
      '<path d="M56,-194 L86,-186 L82,-175 L58,-182 Z"/>' +
      '<path d="M-44,-110 L-40,0 L-33,0 L-32,-108 Z"/><path d="M-16,-112 L-20,0 L-13,0 L-6,-110 Z"/>' +
      '<path d="M18,-110 L12,0 L19,0 L26,-108 Z"/><path d="M42,-106 L46,0 L53,0 L52,-104 Z"/>' +
      '<path d="M-12,-158 Q-8,-196 0,-200 Q8,-196 10,-156 Z"/><circle cx="0" cy="-212" r="11"/>' +
      '<path d="M-12,-218 L14,-218 L20,-196 L-14,-198 Z"/></g>',
    tank: '<g><path d="M-180,0 L-158,-64 L-96,-104 L84,-104 L172,-52 L150,0 Z"/>' +
      '<path d="M-180,0 L-158,-64 L-96,-104 L84,-104 L172,-52 L150,0 Z" fill="none" stroke="#2a2418" stroke-width="6" stroke-dasharray="16 12"/>' +
      '<path d="M6,-70 L96,-70 L96,-50 L6,-50 Z"/><rect x="92" y="-66" width="58" height="9"/>' +
      '<circle cx="-196" cy="-16" r="16"/><circle cx="-214" cy="-16" r="10"/>' +
      '<rect x="-40" y="-118" width="26" height="16"/></g>'
  };
  function castLayer(shot, r, m) {
    return (shot.cast || []).map(function (c) {
      var type = c[0], x = c[1], sc = c[2] || 1, flip = c[3] ? -1 : 1;
      var gy = c[4] != null ? c[4] : r.ground;
      var anim = /_adv$/.test(type) || type === "horse" ? "gw-rock" : (type === "tank" ? "" : "gw-idle");
      var dl = ((x % 7) / 2.6).toFixed(2);
      return '<g transform="translate(' + x + ',' + gy + ')"><g class="' + anim + '" style="animation-delay:-' + dl + 's">' +
        '<g filter="url(#fChar)"><g fill="' + m.ink + '" transform="scale(' + (sc * flip) + ',' + sc + ')">' + (SPRITES[type] || "") + '</g></g></g></g>';
    }).join("");
  }

  /* ---------------- scene builders ---------------- */
  var BG = {

    skyline: function (o) {
      o = o || {}; var m = M(o, "night");
      var s = DEFS(m) + skyBlock(m, 640);
      if ((o.mood || "night") === "night") s += stars(0.35);
      if (!o.nomoon) s += celest(m, o.moonx || 1180, 200, 64, false);
      s += clouds(m, 220, 1, 0.4, "plx-a");
      if (o.zeppelin) s += '<g class="gw-driftslow"><g filter="url(#fChar)" fill="' + m.far + '" transform="translate(0,150)"><ellipse cx="0" cy="0" rx="120" ry="27"/><rect x="-18" y="24" width="46" height="12" rx="4"/><path d="M-120,0 L-150,-14 L-150,14 Z"/></g></g>';
      var blocks = [[0, 540, 150], [130, 500, 220], [330, 570, 120], [430, 470, 260], [570, 555, 150], [700, 430, 300], [830, 525, 190], [1000, 480, 240], [1120, 560, 130], [1230, 500, 210], [1420, 545, 170], [1560, 520, 40]];
      s += '<g class="plx-a"><g filter="url(#fLand2)" fill="' + m.far + '">' + blocks.map(function (b) { return '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + (900 - b[1]) + '"/>'; }).join("") + "</g></g>";
      s += hazeBand(m, 560, 130, 0.32);
      s += '<g class="plx-b"><g filter="url(#fLand2)" fill="' + m.ink + '">' +
        '<path d="M700,430 L700,380 L720,380 L720,350 L745,350 L745,320 L775,320 L775,300 L790,300 L790,430 Z"/>' +
        '<path d="M1000,480 L1000,440 L1030,440 L1030,410 L1060,410 L1060,480 Z"/>' +
        '<rect x="0" y="640" width="1600" height="260"/>' +
        '<rect x="60" y="600" width="70" height="60"/><rect x="240" y="612" width="90" height="48"/><rect x="520" y="590" width="60" height="80"/>' +
        '<rect x="900" y="604" width="80" height="56"/><rect x="1180" y="596" width="66" height="70"/><rect x="1440" y="610" width="84" height="52"/>' +
        '<rect x="95" y="560" width="12" height="46"/><rect x="930" y="566" width="12" height="44"/></g>';
      if (o.minarets) {
        s += '<g filter="url(#fLand2)" fill="' + m.ink + '"><path d="M540,640 A115,115 0 0 1 770,640 Z"/><path d="M600,560 A56,56 0 0 1 712,560 L712,640 L600,640 Z"/></g>' +
          minaret(500, 640, 260, m.ink) + minaret(810, 640, 260, m.ink) + minaret(360, 650, 190, m.ink);
      }
      var wx = [90, 110, 270, 300, 455, 540, 730, 760, 950, 1030, 1210, 1260, 1460, 1500, 680, 860, 1330], wins = "";
      wx.forEach(function (x, i) {
        var wy = 660 + (i % 5) * 38;
        wins += lampGlow(x + 4, wy + 7, 20) + '<rect x="' + x + '" y="' + wy + '" width="9" height="14" fill="' + m.light + '" opacity=".85" class="' + (i % 2 ? "gw-winkA" : "gw-winkB") + '"/>';
      });
      s += wins + "</g>";
      if (o.lights) {
        s += '<g filter="url(#fBlur6)"><polygon class="gw-sway" points="380,660 300,40 480,40" fill="' + m.light + '" opacity=".1"/>' +
          '<polygon class="gw-sway s2" points="1150,660 1040,30 1240,30" fill="' + m.light + '" opacity=".09"/></g>';
      }
      if (o.fires) {
        s += lampGlow(420, 650, 130) + '<ellipse cx="420" cy="655" rx="90" ry="24" fill="' + m.glow + '" opacity=".5" class="gw-shimmer"/>' + smokeCol(m, 420, 640, 1.7, 0) +
          lampGlow(1240, 656, 100) + '<ellipse cx="1240" cy="660" rx="66" ry="18" fill="' + m.glow + '" opacity=".45" class="gw-shimmer"/>' + smokeCol(m, 1240, 646, 1.3, 2);
      }
      if (o.harbor) {
        s += '<rect x="-60" y="700" width="1720" height="260" fill="url(#gSea)"/>';
        for (var i = 0; i < 5; i++) s += '<rect x="' + ((o.moonx || 1180) - 50 - i * 9) + '" y="' + (716 + i * 24) + '" width="' + (100 + i * 18) + '" height="4" fill="' + m.light + '" opacity="' + (0.2 - i * 0.03) + '" filter="url(#fBlur6)"/>';
        (o.ships || []).forEach(function (sh) { s += ship(m, sh[0], sh[1], 740, sh[2] || 1, sh[3]); });
        s += hazeBand(m, 690, 60, 0.22);
      }
      s += occluder(m, "bl");
      return { inner: s, ground: 845, m: m };
    },

    street: function (o) {
      o = o || {}; var m = M(o, "blood");
      var s = DEFS(m) + skyBlock(m, 560) + celest(m, 1220, 170, 52, false) + clouds(m, 180, 0.9, 0.4, "plx-a");
      s += '<g class="plx-a">' + hazeBand(m, 260, 140, 0.25) + '</g>';
      s += '<g filter="url(#fLand2)">' +
        '<path d="M0,900 L0,120 L120,150 L430,300 L430,900 Z" fill="' + m.mid + '"/>' +
        '<path d="M1600,900 L1600,120 L1480,150 L1170,300 L1170,900 Z" fill="' + m.mid + '"/>' +
        '<path d="M430,300 L1170,300 L1600,900 L0,900 Z" fill="' + m.far + '"/>' +
        '<path d="M430,300 L1170,300 L1170,620 L430,620 Z" fill="' + m.haze + '" opacity=".5"/></g>';
      var i;
      for (i = 0; i < 6; i++) s += '<path d="M' + (60 + i * 56) + ',' + (220 + i * 26) + ' l30,14 l0,44 l-30,-12 Z" fill="' + m.light + '" opacity="' + (i % 2 ? ".4" : ".16") + '" class="' + (i % 2 ? "gw-winkA" : "") + '"/>';
      for (i = 0; i < 6; i++) s += '<path d="M' + (1510 - i * 56) + ',' + (220 + i * 26) + ' l-30,14 l0,44 l30,-12 Z" fill="' + m.light + '" opacity="' + (i % 2 ? ".14" : ".36") + '"/>';
      for (i = 0; i < 5; i++) s += lampGlow(533 + i * 130, 380, 30) + '<rect x="' + (520 + i * 130) + '" y="360" width="26" height="40" fill="' + m.light + '" opacity=".3"/>';
      if (o.minarets) s += minaret(640, 620, 210, m.ink) + '<path d="M760,620 A80,80 0 0 1 920,620 Z" fill="' + m.ink + '" filter="url(#fLand2)"/>';
      if (o.banners) for (i = 0; i < o.banners; i++)
        s += '<g class="gw-sway ' + (i % 2 ? "s2" : "") + '"><g filter="url(#fLand2)"><path d="M' + (560 + i * 210) + ',300 l64,0 l0,150 l-32,26 l-32,-26 Z" fill="#3d1712" opacity=".92"/></g></g>';
      if (o.ruin) {
        s += '<g filter="url(#fLand)"><path d="M1170,300 L1600,120 L1600,560 L1440,430 L1380,560 L1260,470 L1170,560 Z" fill="' + m.mid + '"/>' +
          '<ellipse cx="1300" cy="820" rx="200" ry="60" fill="' + m.ink + '"/></g>' +
          lampGlow(1310, 700, 120) + '<ellipse cx="1310" cy="700" rx="70" ry="20" fill="' + m.glow + '" opacity=".55" class="gw-shimmer"/>' + smokeCol(m, 1310, 690, 1.8, 0.8);
      }
      s += '<g filter="url(#fChar)" fill="' + m.ink + '"><rect x="470" y="520" width="8" height="200"/><path d="M458,520 h32 l-6,-18 h-20 Z"/></g>' + lampGlow(474, 512, 46);
      s += '<path d="M430,620 L1170,620 L1600,900 L0,900 Z" fill="url(#gSea)" opacity=".35"/>';
      s += lampGlow(760, 760, 90);
      var over = hazeBand(m, 610, 70, 0.2);
      if (o.crowd) {
        over += '<g filter="url(#fLand2)"><rect x="-40" y="812" width="1700" height="100" fill="' + m.ink + '"/>' + heads(40, 1560, 806, 15, 34, m.ink) +
          '<rect x="-40" y="856" width="1700" height="60" fill="#020202"/>' + heads(20, 1580, 852, 19, 46, "#020202") + '</g>';
      }
      over += occluder(m, o.ruin ? "tl" : "br");
      return { inner: s, over: over, ground: o.crowd ? 828 : 838, m: m };
    },

    palace: function (o) {
      o = o || {}; var m = M(o, "night");
      var lm = o.mood === "blood" ? "#d8794a" : "#b9c9e2";
      var s = DEFS(m) +
        '<rect x="-60" y="-60" width="1720" height="1020" fill="#191219"/>' +
        '<radialGradient id="gPal" cx=".5" cy=".38"><stop offset="0" stop-color="#392a38"/><stop offset="1" stop-color="#120d13"/></radialGradient>' +
        '<rect x="-60" y="-60" width="1720" height="1020" fill="url(#gPal)"/>';
      [250, 700, 1150].forEach(function (x, i) {
        s += '<g filter="url(#fLand2)"><path d="M' + x + ',560 L' + x + ',210 Q' + (x + 100) + ',110 ' + (x + 200) + ',210 L' + (x + 200) + ',560 Z" fill="' + lm + '" opacity="' + (i === 1 ? ".32" : ".22") + '"/></g>' +
          '<rect x="' + (x + 94) + '" y="140" width="12" height="420" fill="#191219"/>' +
          '<rect x="' + x + '" y="330" width="200" height="10" fill="#191219"/>' +
          '<g filter="url(#fBlur6)"><polygon points="' + x + ',560 ' + (x + 200) + ',560 ' + (x + 320) + ',900 ' + (x - 120) + ',900" fill="' + lm + '" opacity=".09"/></g>';
      });
      s += '<g filter="url(#fChar)" fill="' + m.ink + '"><rect x="796" y="60" width="8" height="90"/>' +
        '<ellipse cx="800" cy="170" rx="90" ry="16"/><ellipse cx="800" cy="205" rx="56" ry="12"/></g>';
      [[-84, 158], [-42, 150], [0, 146], [42, 150], [84, 158]].forEach(function (c) {
        s += '<rect x="' + (800 + c[0] - 2) + '" y="' + (c[1] - 20) + '" width="4" height="16" fill="' + m.ink + '"/>' + lampGlow(800 + c[0], c[1] - 24, 22) +
          '<circle cx="' + (800 + c[0]) + '" cy="' + (c[1] - 24) + '" r="4" fill="' + m.light + '" class="gw-winkA"/>';
      });
      var n = o.seated == null ? 6 : o.seated, tbl = "";
      if (n) {
        tbl = '<g filter="url(#fLand2)"><rect x="300" y="700" width="1000" height="26" fill="#151019"/><rect x="300" y="726" width="1000" height="100" fill="' + m.ink + '"/>' +
          '<rect x="330" y="690" width="940" height="12" fill="#241b26"/></g>';
        for (var i = 0; i < n; i++) {
          var x = 400 + i * (800 / Math.max(1, n - 1));
          tbl += '<g class="gw-idle" style="animation-delay:-' + (i * 0.7) + 's"><g filter="url(#fChar)" fill="' + m.ink + '"><circle cx="' + x + '" cy="640" r="17"/><path d="M' + (x - 26) + ',700 Q' + (x - 22) + ',652 ' + x + ',650 Q' + (x + 22) + ',652 ' + (x + 26) + ',700 Z"/></g></g>';
        }
        [[470, 697], [790, 697], [1090, 697]].forEach(function (p) {
          tbl += '<rect x="' + p[0] + '" y="' + p[1] + '" width="58" height="6" fill="#c9bd9c" opacity=".5" transform="rotate(-4 ' + p[0] + ' ' + p[1] + ')"/>';
        });
        tbl += '<rect x="640" y="668" width="4" height="26" fill="' + m.ink + '"/>' + lampGlow(642, 664, 26) + '<circle cx="642" cy="664" r="5" fill="' + m.light + '" class="gw-winkB"/>' +
          '<rect x="960" y="668" width="4" height="26" fill="' + m.ink + '"/>' + lampGlow(962, 664, 26) + '<circle cx="962" cy="664" r="5" fill="' + m.light + '" class="gw-winkA"/>';
      }
      var over = occluder(m, "bl") + occluder(m, "tr");
      return { inner: s + tbl, over: over, ground: 858, m: m };
    },

    trench: function (o) {
      o = o || {}; var m = M(o, "night");
      var s = DEFS(m) + skyBlock(m, 600);
      if ((o.mood || "night") === "night") s += stars(0.3) + celest(m, 280, 170, 56, false);
      s += clouds(m, 200, 1.1, 0.45, "plx-a");
      s += '<g class="plx-a"><g filter="url(#fLand)"><rect x="-60" y="600" width="1720" height="140" fill="' + m.far + '"/></g>' + hazeBand(m, 590, 90, 0.3) + '</g>';
      var wire = "";
      for (var x = 80; x < 1600; x += 150) {
        wire += '<g stroke="' + m.mid + '" stroke-width="7"><line x1="' + (x - 22) + '" y1="668" x2="' + (x + 22) + '" y2="596"/><line x1="' + (x + 22) + '" y1="668" x2="' + (x - 22) + '" y2="596"/></g>';
      }
      wire += '<path d="M0,632 Q200,616 400,630 T800,628 T1200,632 T1600,626" fill="none" stroke="' + m.mid + '" stroke-width="3"/>';
      s += '<g class="plx-b"><g filter="url(#fLand2)">' + wire + '</g></g>';
      if (o.flare) s += '<g class="gw-flare"><circle cx="1120" cy="240" r="60" fill="url(#gGlow)"/><circle cx="1120" cy="240" r="9" fill="' + m.light + '"/></g>' +
        '<g filter="url(#fBlur6)"><polygon points="1120,240 1010,620 1230,620" fill="' + m.light + '" opacity=".07"/></g>';
      var over = '<g filter="url(#fLand)"><path d="M-40,760 Q160,712 340,724 Q520,736 700,706 Q880,680 1060,700 Q1240,718 1420,690 L1640,700 L1640,940 L-40,940 Z" fill="' + m.ink + '"/></g>';
      var bags = "";
      [[60, 742], [150, 722], [260, 716], [430, 724], [600, 704], [760, 694], [930, 688], [1100, 696], [1260, 700], [1430, 682]].forEach(function (b) {
        bags += '<ellipse cx="' + b[0] + '" cy="' + b[1] + '" rx="44" ry="14"/>';
      });
      over += '<g filter="url(#fLand2)" fill="#0d0b06">' + bags + '</g>' +
        '<g filter="url(#fLand2)" stroke="' + m.ink + '" stroke-width="6"><line x1="330" y1="726" x2="322" y2="640"/><line x1="1120" y1="700" x2="1128" y2="618"/></g>' +
        occluder(m, "br");
      return { inner: s, over: over, ground: 800, m: m };
    },

    field: function (o) {
      o = o || {}; var m = M(o, "blood");
      var s = DEFS(m) + skyBlock(m, 580) + celest(m, 1260, 160, 50, false) + clouds(m, 190, 1.2, 0.5, "plx-a");
      s += '<g class="plx-a"><g filter="url(#fLand)"><path d="M-60,620 Q400,586 800,610 T1660,600 L1660,710 L-60,710 Z" fill="' + m.far + '"/></g>' + hazeBand(m, 596, 80, 0.3) + '</g>';
      s += '<g class="plx-b"><g filter="url(#fLand)"><path d="M-60,690 Q420,648 880,676 T1660,668 L1660,940 L-60,940 Z" fill="' + m.mid + '"/></g>';
      if (o.river) s += '<path d="M-60,700 Q400,688 800,700 T1660,694 L1660,742 Q800,752 -60,746 Z" fill="url(#gSea)" opacity=".8"/>' +
        '<rect x="600" y="702" width="380" height="5" fill="' + m.light + '" opacity=".16" filter="url(#fBlur6)"/>';
      if (o.trees) [180, 420, 1180, 1420, 760].forEach(function (x) {
        s += '<g filter="url(#fChar)" fill="' + m.ink + '"><path d="M' + x + ',700 L' + (x - 9) + ',540 L' + (x + 7) + ',540 L' + (x + 12) + ',700 Z"/>' +
          '<path d="M' + (x - 4) + ',560 L' + (x - 52) + ',508 L' + (x - 46) + ',504 L' + (x - 2) + ',548 Z"/>' +
          '<path d="M' + (x + 2) + ',588 L' + (x + 44) + ',536 L' + (x + 50) + ',542 Z"/></g>';
      });
      s += '</g>';
      s += '<g filter="url(#fLand)"><path d="M-60,760 Q300,724 700,748 Q1100,770 1660,738 L1660,940 L-60,940 Z" fill="' + m.ink + '"/></g>';
      [[300, 800, 60], [720, 840, 80], [1150, 810, 66]].forEach(function (c) {
        s += '<g filter="url(#fLand2)"><ellipse cx="' + c[0] + '" cy="' + c[1] + '" rx="' + c[2] + '" ry="16" fill="#030302"/>' +
          '<path d="M' + (c[0] - c[2]) + ',' + c[1] + ' Q' + c[0] + ',' + (c[1] - 16) + ' ' + (c[0] + c[2]) + ',' + c[1] + '" fill="none" stroke="' + m.haze + '" stroke-width="4" opacity=".5"/></g>';
      });
      s += '<g filter="url(#fLand2)" stroke="' + m.ink + '" stroke-width="7"><line x1="240" y1="812" x2="230" y2="742"/><line x1="1330" y1="820" x2="1342" y2="748"/><line x1="880" y1="836" x2="872" y2="768"/></g>';
      if (o.bursts) s += boom(m, 430, 596, 1, "") + boom(m, 900, 580, 1.25, "b2") + boom(m, 1320, 600, 0.9, "b3") +
        smokeCol(m, 520, 600, 2.2, 1.1) + smokeCol(m, 1050, 590, 1.8, 2.6);
      if (o.wrecks) s += '<g filter="url(#fChar)" fill="' + m.mid + '" transform="translate(1050,650) scale(.5) rotate(6)"><path d="M-180,0 L-158,-64 L-96,-104 L84,-104 L172,-52 L150,0 Z"/></g>';
      var advs = "";
      if (o.adv) {
        var t = { uk: "uk_adv", de: "de_adv", tr: "tr_adv" }[o.adv.side || "uk"];
        for (var i = 0; i < (o.adv.n || 4); i++) {
          var xx = 200 + i * 300, yy = 664 + (i % 2) * 90, sc = 0.55 + (i % 2) * 0.3;
          advs += '<g class="gw-charge" style="animation-delay:' + (-i * 1.7) + 's"><g transform="translate(' + xx + ',' + yy + ')"><g class="gw-rock" style="animation-delay:-' + (i * 0.13) + 's"><g filter="url(#fChar)" fill="' + m.ink + '" ><g transform="scale(' + sc + ')">' + SPRITES[t] + "</g></g></g></g></g>";
        }
      }
      var over = hazeBand(m, 700, 90, 0.16) + occluder(m, "b");
      return { inner: s + advs, over: over, ground: 788, m: m };
    },

    sea: function (o) {
      o = o || {}; var m = M(o, "night");
      var night = (o.mood || "night") === "night";
      var s = DEFS(m) + skyBlock(m, 540);
      if (night) s += stars(0.35) + celest(m, o.moonx || 1150, 170, 60, false);
      else s += celest(m, o.moonx || 1150, 200, 74, true);
      s += clouds(m, 230, 1.3, 0.5, "plx-a");
      s += '<rect x="-60" y="540" width="1720" height="420" fill="url(#gSea)"/>';
      for (var i = 0; i < 6; i++) s += '<rect x="' + ((o.moonx || 1150) - 60 - i * 12) + '" y="' + (560 + i * 30) + '" width="' + (120 + i * 26) + '" height="5" fill="' + m.light + '" opacity="' + (0.22 - i * 0.03) + '" filter="url(#fBlur6)"/>';
      s += '<g class="gw-bob"><g filter="url(#fLand2)"><path d="M-60,598 Q200,588 400,598 T800,596 T1200,600 T1660,594 L1660,610 Q1200,616 800,612 T-60,614 Z" fill="' + m.haze + '" opacity=".2"/></g></g>' +
        '<g class="gw-bob2"><g filter="url(#fLand2)"><path d="M-60,698 Q260,686 520,698 T1040,696 T1660,700 L1660,716 Q1040,722 520,718 T-60,720 Z" fill="' + m.haze + '" opacity=".16"/></g></g>';
      if (o.mine) s += '<g class="gw-bob2"><g filter="url(#fChar)" fill="' + m.ink + '" transform="translate(' + (o.mine[0] || 800) + ',560)">' +
        '<circle cx="0" cy="0" r="17"/><line x1="0" y1="-26" x2="0" y2="26" stroke="' + m.ink + '" stroke-width="5"/><line x1="-26" y1="0" x2="26" y2="0" stroke="' + m.ink + '" stroke-width="5"/><line x1="-19" y1="-19" x2="19" y2="19" stroke="' + m.ink + '" stroke-width="5"/></g></g>';
      if (o.peri) s += '<g class="gw-bob2"><g filter="url(#fChar)" fill="' + m.ink + '" transform="translate(' + o.peri + ',560)"><rect x="-4" y="-34" width="8" height="34"/><rect x="-4" y="-34" width="18" height="8"/><path d="M-70,6 L70,6 L96,12 L-96,12 Z" opacity=".5"/></g></g>';
      (o.ships || []).forEach(function (sh) {
        var cls = sh.sink ? "gw-sink" : (sh.big ? "gw-bob" : "gw-bob2");
        s += ship(m, sh.t, sh.x, sh.y || 590, sh.s || 1, cls, sh.sink);
        if (sh.fire) s += boom(m, sh.x + 30, (sh.y || 590), 1.5, "") + smokeCol(m, sh.x + 20, (sh.y || 590) - 30, 2.4, 0.5) + lampGlow(sh.x + 30, (sh.y || 590) - 40, 130);
      });
      var over = hazeBand(m, 640, 120, 0.14) +
        '<g class="plx-c"><g filter="url(#fBlur)"><path d="M-80,960 L-80,830 Q300,800 700,838 Q1100,872 1680,822 L1680,960 Z" fill="' + m.w2 + '"/></g></g>';
      return { inner: s, over: over, ground: 880, m: m };
    },

    mountain: function (o) {
      o = o || {}; var m = M(o, "night");
      var s = DEFS(m) + skyBlock(m, 520);
      if ((o.mood || "night") === "night") s += stars(0.3) + celest(m, 360, 150, 52, false);
      s += clouds(m, 250, 1.4, 0.55, "plx-a");
      s += '<g class="plx-a"><g filter="url(#fLand)"><path d="M-60,560 L200,300 L340,470 L520,240 L700,480 L900,300 L1080,500 L1280,330 L1440,470 L1660,380 L1660,940 L-60,940 Z" fill="' + m.far + '"/></g>';
      [[200, 300], [520, 240], [900, 300], [1280, 330]].forEach(function (p) {
        s += '<g filter="url(#fLand2)"><path d="M' + (p[0] - 46) + ',' + (p[1] + 62) + ' L' + p[0] + ',' + p[1] + ' L' + (p[0] + 46) + ',' + (p[1] + 62) + ' L' + (p[0] + 18) + ',' + (p[1] + 50) + ' L' + (p[0] - 12) + ',' + (p[1] + 66) + ' Z" fill="' + m.light + '" opacity=".5"/></g>';
      });
      s += hazeBand(m, 430, 160, 0.3) + '</g>';
      s += '<g class="plx-b"><g filter="url(#fLand)"><path d="M-60,700 L300,560 L640,680 L980,570 L1300,690 L1660,600 L1660,940 L-60,940 Z" fill="' + m.mid + '"/></g>';
      if (o.fort) s += '<g filter="url(#fLand2)" fill="' + m.ink + '"><rect x="880" y="470" width="240" height="100"/><rect x="860" y="450" width="40" height="120"/><rect x="1100" y="450" width="40" height="120"/>' +
        '<path d="M880,470 h240 v-16 h-22 v10 h-30 v-10 h-30 v10 h-30 v-10 h-30 v10 h-30 v-10 h-30 v10 h-38 Z"/></g>' +
        lampGlow(1000, 500, 60);
      s += '</g>';
      s += '<g filter="url(#fLand)"><path d="M-60,830 L1660,690 L1660,940 L-60,940 Z" fill="' + m.ink + '"/></g>';
      if (o.column) s += '<g transform="translate(0,-6) rotate(-5 800 800)">' + tinyColumn(m, o.column, 1500, 806, -78, -7, 0.9, "gw-march") + "</g>";
      var over = hazeBand(m, 740, 110, 0.2) + occluder(m, "bl");
      return { inner: s, over: over, ground: 802, m: m };
    },

    desert: function (o) {
      o = o || {}; var m = M(o, "gold");
      var s = DEFS(m) + skyBlock(m, 560) + celest(m, 1180, 330, 110, true) + clouds(m, 170, 1.1, 0.3, "plx-a");
      s += '<g class="plx-a"><g filter="url(#fLand)"><path d="M-60,600 Q300,540 640,586 T1660,570 L1660,940 L-60,940 Z" fill="' + m.far + '"/></g>' + hazeBand(m, 560, 90, 0.3) + '</g>';
      s += '<g class="plx-b"><g filter="url(#fLand)"><path d="M-60,700 Q420,630 900,688 T1660,660 L1660,940 L-60,940 Z" fill="' + m.mid + '"/></g>';
      if (o.walls) s += '<g filter="url(#fLand2)" fill="' + m.ink + '"><rect x="180" y="470" width="620" height="120"/>' +
        '<path d="M180,470 h620 v-18 h-26 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-30 Z"/>' +
        '<path d="M430,590 L430,510 Q470,468 510,510 L510,590 Z" fill="' + m.mid + '"/><rect x="770" y="430" width="34" height="160"/><path d="M765,430 L787,392 L809,430 Z"/></g>' + minaret(880, 590, 170, m.ink) +
        lampGlow(470, 545, 46);
      if (o.camels) {
        var g = '<g class="gw-march" style="animation-duration:36s"><g filter="url(#fChar)" fill="' + m.ink + '">';
        for (var i = 0; i < o.camels; i++) g += '<g class="gw-idle" style="animation-delay:-' + i * 0.9 + 's"><g transform="translate(' + (1480 - i * 200) + ',700) scale(.5)">' + SPRITES.camel + "</g></g>";
        s += g + "</g></g>";
      }
      s += '</g>';
      if (o.palms) [260, 1350].forEach(function (x) {
        s += '<g filter="url(#fChar)" fill="' + m.ink + '"><path d="M' + x + ',780 Q' + (x + 14) + ',640 ' + (x + 4) + ',560 L' + (x + 16) + ',560 Q' + (x + 30) + ',650 ' + (x + 14) + ',780 Z"/>' +
          [[-60, -16], [-38, -34], [0, -42], [38, -34], [60, -16]].map(function (f) {
            return '<path d="M' + (x + 10) + ',560 Q' + (x + 10 + f[0] * 0.6) + ',' + (548 + f[1]) + ' ' + (x + 10 + f[0]) + ',' + (560 + f[1] * 0.2) + ' Q' + (x + 10 + f[0] * 0.7) + ',' + (556 + f[1] * 0.4) + ' ' + (x + 10) + ',566 Z"/>';
          }).join("") + "</g>";
      });
      s += '<g filter="url(#fLand)"><path d="M-60,810 Q500,740 1050,800 T1660,780 L1660,940 L-60,940 Z" fill="' + m.ink + '"/></g>';
      var over = hazeBand(m, 720, 100, 0.16) + occluder(m, "br");
      return { inner: s, over: over, ground: 782, m: m };
    },

    map: function (o) {
      o = o || {}; var m = M(o, "blood");
      var s = DEFS(m) + '<rect x="-60" y="-60" width="1720" height="1020" fill="#100c0a"/>' +
        '<g filter="url(#fBlur6)"><polygon points="800,0 330,700 1270,700" fill="' + m.light + '" opacity=".08"/></g>' +
        '<g filter="url(#fChar)" fill="' + m.ink + '"><rect x="794" y="0" width="10" height="90"/><path d="M744,90 h112 l-16,44 h-80 Z"/></g>' +
        lampGlow(800, 128, 60) +
        '<g filter="url(#fLand2)"><rect x="330" y="120" width="940" height="540" fill="#8a7c5e" opacity=".92"/></g>' +
        '<rect x="330" y="120" width="940" height="540" fill="none" stroke="#4a3c1e" stroke-width="5"/>' +
        '<rect x="344" y="134" width="912" height="512" fill="none" stroke="#2c2410" stroke-width="2"/>';
      if (o.region === "anatolia") {
        s += '<g filter="url(#fLand2)"><path d="M420,300 Q560,240 760,270 Q980,240 1130,300 Q1230,360 1180,440 Q1050,520 850,500 Q640,530 520,470 Q420,410 420,300 Z" fill="#6e7460" opacity=".9"/>' +
          '<path d="M420,300 Q470,270 540,262 L560,300 Q500,320 470,350 Z" fill="#8a7c5e"/></g>';
      } else {
        s += '<g filter="url(#fLand2)"><path d="M480,520 Q430,420 500,360 Q470,300 560,250 Q640,180 760,210 Q860,150 960,210 Q1080,180 1140,260 Q1230,300 1200,380 Q1240,460 1160,520 Q1020,580 860,540 Q660,590 480,520 Z" fill="#6e7460" opacity=".9"/>' +
          '<path d="M700,210 L690,160 L730,150 L740,205 Z" fill="#6e7460"/></g>';
      }
      s += '<g filter="url(#fLand2)"><polyline points="' + (o.line || "700,240 720,320 690,400 730,480 700,560") + '" fill="none" stroke="#7c2a1c" stroke-width="5" stroke-dasharray="14 10"/></g>';
      (o.pins || [[760, 300], [900, 380], [640, 430]]).forEach(function (p) {
        s += '<rect x="' + (p[0] - 6) + '" y="' + (p[1] - 6) + '" width="12" height="12" transform="rotate(45 ' + p[0] + ' ' + p[1] + ')" fill="#c9a24a"/>';
      });
      s += '<rect x="330" y="120" width="940" height="540" fill="url(#gLamp)" opacity=".4"/>' +
        '<g filter="url(#fLand2)"><rect x="-60" y="780" width="1720" height="180" fill="' + m.ink + '"/></g>' +
        '<rect x="240" y="770" width="180" height="12" fill="#c9bd9c" opacity=".35" transform="rotate(-3 240 770)"/>' +
        '<rect x="1180" y="774" width="150" height="10" fill="#c9bd9c" opacity=".3" transform="rotate(2 1180 774)"/>' +
        smokeCol(m, 1240, 800, 0.7, 1.2);
      var over = occluder(m, "tl");
      return { inner: s, over: over, ground: 845, m: m };
    },

    podium: function (o) {
      o = o || {}; var m = M(o, "blood");
      var s = DEFS(m) + '<rect x="-60" y="-60" width="1720" height="1020" fill="#120d0d"/>' +
        '<radialGradient id="gHall" cx=".72" cy=".3"><stop offset="0" stop-color="#33241e"/><stop offset="1" stop-color="#0f0b0a"/></radialGradient>' +
        '<rect x="-60" y="-60" width="1720" height="1020" fill="url(#gHall)"/>';
      for (var x = 60; x < 1600; x += 160) s += '<g filter="url(#fLand2)"><rect x="' + x + '" y="60" width="52" height="620" fill="' + m.mid + '"/></g>';
      s += '<rect x="-60" y="60" width="1720" height="26" fill="' + m.mid + '"/>' +
        '<g filter="url(#fBlur6)"><polygon points="1240,120 1070,900 1440,900" fill="' + m.light + '" opacity=".12"/></g>' +
        '<g opacity=".5">' + [[1150, 400], [1220, 520], [1300, 320], [1260, 620], [1180, 700]].map(function (p) {
          return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2" fill="' + m.light + '" class="gw-winkA"/>';
        }).join("") + '</g>' +
        '<g filter="url(#fLand2)" fill="' + m.ink + '"><rect x="1060" y="640" width="440" height="320"/><rect x="1100" y="600" width="340" height="46"/><rect x="1180" y="520" width="150" height="84"/></g>';
      if (o.flag) s += '<g class="gw-sway s2"><g filter="url(#fLand2)"><path d="M1330,300 l150,0 l0,190 l-75,44 l-75,-44 Z" fill="#3d1712"/></g></g><rect x="1326" y="240" width="8" height="70" fill="' + m.ink + '"/>';
      s += '<g filter="url(#fLand2)"><rect x="-60" y="700" width="1120" height="260" fill="' + m.mid + '"/>' + heads(30, 1030, 700, 13, 30, m.mid) +
        '<rect x="-60" y="760" width="1120" height="200" fill="' + m.far + '"/>' + heads(10, 1040, 758, 16, 38, m.far) +
        '<rect x="-60" y="828" width="1120" height="132" fill="' + m.ink + '"/>' + heads(24, 1044, 824, 20, 48, m.ink) + '</g>';
      var over = occluder(m, "bl");
      return { inner: s, over: over, ground: 600, m: m };
    },

    railcar: function (o) {
      o = o || {}; var m = M(o, "night");
      var s = DEFS(m) + skyBlock(m, 700) + stars(0.3) + celest(m, 220, 150, 46, false);
      s += '<g class="plx-a"><g filter="url(#fBlur6)">';
      for (var x = 20; x < 1600; x += 120) s += '<rect x="' + x + '" y="' + (700 - (300 + ((x * 5) % 140))) + '" width="' + (16 + (x % 3) * 5) + '" height="' + (300 + ((x * 5) % 140)) + '" fill="' + m.far + '"/>';
      s += '</g>' + hazeBand(m, 480, 180, 0.3) + '</g>';
      s += '<g class="plx-b"><g filter="url(#fLand2)">';
      for (x = 70; x < 1600; x += 90) {
        var h = 320 + ((x * 7) % 160);
        s += '<rect x="' + x + '" y="' + (720 - h) + '" width="' + (14 + (x % 3) * 4) + '" height="' + h + '" fill="' + m.mid + '"/>';
      }
      s += '</g></g>';
      s += '<g filter="url(#fLand2)"><rect x="-60" y="690" width="1720" height="70" fill="' + m.far + '"/></g>';
      s += '<g filter="url(#fLand2)" fill="' + m.ink + '"><path d="M250,470 Q255,428 300,428 L1300,428 Q1345,428 1350,470 L1350,722 L250,722 Z"/></g>' +
        '<rect x="250" y="700" width="1100" height="22" fill="#020202"/>' +
        [[380, 0], [560, 1], [740, 0], [920, 1], [1100, 0], [1250, 1]].map(function (w) {
          var seated = '<circle cx="' + (w[0] + 34) + '" cy="555" r="13" fill="' + m.ink + '"/><path d="M' + (w[0] + 14) + ',600 Q' + (w[0] + 18) + ',568 ' + (w[0] + 34) + ',566 Q' + (w[0] + 52) + ',568 ' + (w[0] + 56) + ',600 Z" fill="' + m.ink + '"/>' +
            (w[1] ? '<circle cx="' + (w[0] + 78) + '" cy="552" r="12" fill="' + m.ink + '"/><path d="M' + (w[0] + 60) + ',600 Q' + (w[0] + 64) + ',566 ' + (w[0] + 78) + ',564 Q' + (w[0] + 94) + ',566 ' + (w[0] + 98) + ',600 Z" fill="' + m.ink + '"/>' : "");
          return lampGlow(w[0] + 56, 550, 66) + '<rect x="' + w[0] + '" y="500" width="112" height="100" fill="' + m.light + '" opacity=".7"/>' + seated;
        }).join("") +
        '<g filter="url(#fLand2)">' +
        '<circle cx="330" cy="760" r="36" fill="' + m.far + '" stroke="' + m.ink + '" stroke-width="9"/><circle cx="480" cy="760" r="36" fill="' + m.far + '" stroke="' + m.ink + '" stroke-width="9"/>' +
        '<circle cx="1120" cy="760" r="36" fill="' + m.far + '" stroke="' + m.ink + '" stroke-width="9"/><circle cx="1270" cy="760" r="36" fill="' + m.far + '" stroke="' + m.ink + '" stroke-width="9"/></g>' +
        '<rect x="-60" y="792" width="1720" height="10" fill="#2a2318" opacity=".8"/>' +
        '<rect x="700" y="795" width="260" height="4" fill="' + m.light + '" opacity=".12" filter="url(#fBlur6)"/>' +
        smokeCol(m, 300, 430, 1.5, 0) + smokeCol(m, 360, 430, 1.2, 2.2) +
        lampGlow(1370, 590, 44) + '<circle cx="1370" cy="590" r="9" fill="' + m.light + '" class="gw-winkA"/>';
      var over = hazeBand(m, 720, 90, 0.2) + occluder(m, "bl");
      return { inner: s, over: over, ground: 835, m: m };
    },

    ruins: function (o) {
      o = o || {}; var m = M(o, "blood");
      var s = DEFS(m) + skyBlock(m, 600) + celest(m, 1240, 180, 54, false) + clouds(m, 210, 1, 0.45, "plx-a");
      s += '<g class="plx-a">' + hazeBand(m, 540, 130, 0.28) + '</g>';
      s += '<g class="plx-b"><g filter="url(#fLand)" fill="' + m.mid + '">' +
        '<path d="M240,900 L240,360 L300,300 L300,240 L340,240 L340,300 L420,360 L420,540 L380,540 L380,420 Q330,380 280,420 L280,900 Z"/>' +
        '<path d="M300,300 L330,270 L360,300 L345,300 L345,330 L315,330 L315,300 Z"/>' +
        '<path d="M520,900 L520,470 Q600,380 680,470 L680,620 L640,620 L640,500 Q600,450 560,500 L560,900 Z"/></g></g>';
      s += '<g filter="url(#fLand)" fill="' + m.ink + '">' +
        '<path d="M900,900 L900,560 L1010,470 L1010,900 Z"/><path d="M1050,900 L1050,520 L1130,600 L1130,900 Z"/>' +
        '<ellipse cx="800" cy="866" rx="360" ry="46"/><ellipse cx="1250" cy="880" rx="280" ry="40"/></g>';
      if (o.fires) s += lampGlow(760, 790, 160) + '<ellipse cx="760" cy="800" rx="120" ry="28" fill="' + m.glow + '" opacity=".5" class="gw-shimmer"/>' + smokeCol(m, 760, 780, 2.2, 0) +
        lampGlow(1180, 822, 110) + '<ellipse cx="1180" cy="830" rx="80" ry="20" fill="' + m.glow + '" opacity=".4" class="gw-shimmer"/>' + smokeCol(m, 1180, 812, 1.5, 1.6);
      s += '<g class="gw-drift" style="animation-duration:40s"><path d="M300,220 l16,8 l-16,8 M340,240 l14,7 l-14,7" stroke="' + m.ink + '" stroke-width="4" fill="none"/></g>';
      var over = hazeBand(m, 760, 90, 0.18) + occluder(m, "tl") + occluder(m, "br");
      return { inner: s, over: over, ground: 822, m: m };
    },

    airsky: function (o) {
      o = o || {}; var m = M(o, "steel");
      var s = DEFS(m) + skyBlock(m, 760) + celest(m, 320, 190, 66, true);
      s += clouds(m, 560, 2.2, 0.7, "plx-a") + clouds(m, 680, 2.8, 0.85, "plx-b");
      function plane(x, y, sc, cls) {
        return '<g class="' + cls + '"><g filter="url(#fChar)"><g fill="' + m.ink + '" transform="translate(' + x + ',' + y + ') scale(' + sc + ')">' +
          '<ellipse cx="0" cy="0" rx="60" ry="11"/><rect x="-14" y="-34" width="70" height="7"/><rect x="-14" y="18" width="70" height="7"/>' +
          '<rect x="-6" y="-30" width="6" height="52"/><rect x="34" y="-30" width="6" height="52"/>' +
          '<path d="M-60,-2 L-86,-20 L-86,2 Z"/><rect x="-88" y="-4" width="18" height="7"/>' +
          '<g class="gw-prop"><rect x="58" y="-22" width="5" height="44"/></g></g></g></g>';
      }
      if (o.planes) {
        s += plane(480, 330, 1, "gw-bob") + plane(900, 210, 0.8, "gw-bob2") + plane(1240, 400, 0.9, "gw-bob");
        s += '<line x1="560" y1="322" x2="850" y2="230" stroke="' + m.light + '" stroke-width="3" stroke-dasharray="18 26" opacity=".6" filter="url(#fBlur6)"/>';
      }
      if (o.burn) s += boom(m, 910, 240, 1.2, "b2") + smokeCol(m, 920, 220, 1.8, 0.4) +
        '<path d="M910,235 Q1010,300 1140,480" stroke="' + m.far + '" stroke-width="16" fill="none" opacity=".55" filter="url(#fSmoke)"/>';
      if (o.city) s += '<g filter="url(#fLand2)" fill="' + m.ink + '"><rect x="-60" y="830" width="1720" height="130"/><rect x="140" y="790" width="60" height="46"/><rect x="420" y="780" width="80" height="54"/><rect x="900" y="792" width="66" height="42"/><rect x="1300" y="784" width="90" height="50"/></g>' + hazeBand(m, 800, 70, 0.3);
      var over = clouds(m, 850, 3.4, 0.95, "plx-c");
      return { inner: s, over: over, ground: 890, m: m };
    }
  };

  /* ---------------- fx ---------------- */
  var FX = {
    rain: ["gw-rain", "gw-rain2"], snow: ["gw-snow", "gw-snow2"], embers: ["gw-embers"],
    fog: ["gw-fog", "gw-fog2"], gas: ["gw-gas"], flashes: ["gw-flashes"], bigflash: ["gw-bigflash"]
  };

  /* ---------------- player ---------------- */
  var modal, frame, stage, subsBox, dotsBox, endOv, headTitle, btnPlay;
  var film = null, filmKey = "", shotI = 0, timers = [], playing = false, shotStart = 0, shotElapsed = 0;

  function lang() { return document.documentElement.getAttribute("data-lang") === "tr" ? "tr" : "en"; }
  function T(v) { return typeof v === "string" ? v : (v ? v[lang()] : ""); }
  function fmt(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2);
  }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  /* Cinematic pacing: subtitle hold scales with reading length; every
     scene gets an establishing lead-in and a tail hold; each film is
     stretched to a minimum runtime that grows with its topic count
     (2 minutes floor, ~38s per scene-topic). */
  function subMs(sub) {
    var len = Math.max((sub.en || "").length, (sub.tr || "").length) + (sub.who ? 30 : 10);
    return Math.min(12500, Math.max(6200, 2800 + len * 46));
  }
  function prepFilm(f) {
    var scenes = 0, cards = 0;
    f.shots.forEach(function (s) {
      if (s.card) { s._dur = s.dur || 8000; cards++; return; }
      scenes++;
      var t = 3000; s._subT = [];
      (s.subs || []).forEach(function (sub) { s._subT.push(t); t += subMs(sub); });
      s._dur = s.dur || (t + 2600);
    });
    var total = 0, sceneTime = 0;
    f.shots.forEach(function (s) { total += s._dur; if (!s.card) sceneTime += s._dur; });
    var target = Math.max(120000, scenes * 38000 + cards * 8000);
    if (total < target) {
      var need = target - total;
      var cardX = Math.min(need * 0.15, cards * 4000);
      if (cards) f.shots.forEach(function (s) { if (s.card) s._dur += cardX / cards; });
      need -= cardX;
      if (sceneTime > 0) {
        var fct = Math.min(1.6, (sceneTime + need) / sceneTime);
        f.shots.forEach(function (s) {
          if (s.card) return;
          s._dur = Math.round(s._dur * fct);
          s._subT = s._subT.map(function (t) { return Math.round(t * fct); });
        });
      }
    }
    f._pre = []; f._tot = 0;
    f.shots.forEach(function (s) { f._pre.push(f._tot); f._tot += s._dur; });
  }

  function ensureModal() {
    if (modal) return;
    modal = document.createElement("div");
    modal.className = "gw-modal";
    modal.innerHTML =
      '<div class="gw-head"><span class="t"></span><span>GW · 1914–1918</span></div>' +
      '<div class="gw-frame">' +
      '  <div class="gw-stage"></div>' +
      '  <div class="gw-tint"></div><div class="gw-tint2"></div>' +
      '  <div class="gw-grain"></div><div class="gw-scan"></div><div class="gw-scratch"></div><div class="gw-dustspecks"></div>' +
      '  <div class="gw-vig"></div><div class="gw-flicker"></div>' +
      '  <div class="gw-bar top"></div><div class="gw-bar bot"></div>' +
      '  <div class="gw-subs"></div>' +
      '  <button class="gw-close" aria-label="Close">✕</button>' +
      '  <div class="gw-end"><p class="fin"></p><p class="note"></p><p class="srcs"></p><div class="row">' +
      '    <button class="re"></button><button class="cl"></button></div></div>' +
      '</div>' +
      '<div class="gw-ctrl">' +
      '  <button class="pv" title="Previous">⏮</button><button class="pp" title="Play/Pause">❚❚</button><button class="nx" title="Next">⏭</button>' +
      '  <div class="gw-dots"></div><span class="tm"></span>' +
      '</div>';
    document.body.appendChild(modal);
    frame = modal.querySelector(".gw-frame");
    stage = modal.querySelector(".gw-stage");
    subsBox = modal.querySelector(".gw-subs");
    dotsBox = modal.querySelector(".gw-dots");
    endOv = modal.querySelector(".gw-end");
    headTitle = modal.querySelector(".gw-head .t");
    btnPlay = modal.querySelector(".pp");
    modal.querySelector(".gw-close").addEventListener("click", close);
    modal.querySelector(".pv").addEventListener("click", function () { go(Math.max(0, shotI - 1)); });
    modal.querySelector(".nx").addEventListener("click", function () { advance(); });
    btnPlay.addEventListener("click", togglePause);
    endOv.querySelector(".re").addEventListener("click", function () { go(0); });
    endOv.querySelector(".cl").addEventListener("click", close);
    var tmEl = modal.querySelector(".gw-ctrl .tm");
    setInterval(function () {
      if (!modal.classList.contains("open") || !film || !film._pre) return;
      var cur = shotElapsed + (playing ? (performance.now() - shotStart) : 0);
      cur = Math.min(cur, film.shots[shotI]._dur);
      var el = endOv.classList.contains("on") ? film._tot : (film._pre[shotI] + cur);
      tmEl.textContent = fmt(el) + " / " + fmt(film._tot);
    }, 400);
    modal.addEventListener("click", function (e) { if (e.target === modal) close(); });
    document.addEventListener("keydown", function (e) {
      if (!modal.classList.contains("open")) return;
      if (e.key === "Escape") close();
      else if (e.key === " ") { e.preventDefault(); togglePause(); }
      else if (e.key === "ArrowRight") advance();
      else if (e.key === "ArrowLeft") go(Math.max(0, shotI - 1));
    });
  }

  function buildDots() {
    dotsBox.innerHTML = film.shots.map(function () { return "<i></i>"; }).join("");
    Array.prototype.forEach.call(dotsBox.children, function (d, i) {
      d.addEventListener("click", function () { go(i); });
    });
  }
  function markDot() {
    Array.prototype.forEach.call(dotsBox.children, function (d, i) {
      d.classList.toggle("on", i <= shotI);
    });
  }

  function open(key) {
    if (!window.GW_FILMS || !window.GW_FILMS[key]) return;
    filmKey = key; film = window.GW_FILMS[key];
    prepFilm(film);
    ensureModal();
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    headTitle.textContent = T(film.title);
    buildDots();
    go(0);
  }
  function close() {
    clearTimers();
    playing = false;
    modal.classList.remove("open");
    document.body.style.overflow = "";
    stage.innerHTML = "";
    subsBox.innerHTML = "";
    endOv.classList.remove("on");
  }

  function renderShot() {
    var s = film.shots[shotI];
    subsBox.innerHTML = "";
    endOv.classList.remove("on");
    var wrap = document.createElement("div");
    wrap.className = "gw-shotwrap";
    if (s.card) {
      var c = s.card[lang()] || s.card.en;
      wrap.innerHTML = '<div class="gw-card"><div class="inner">' +
        (c.k ? '<p class="pre">' + c.k + "</p>" : "") +
        '<h3 class="main">' + c.t + "</h3>" +
        (c.s ? '<p class="sub">' + c.s + "</p>" : "") + "</div></div>" +
        '<div class="gw-iris"></div>';
    } else {
      var b = BG[s.bg] || BG.skyline;
      var r = b(s.o || {});
      var pan = { lr: "gw-pan-lr", rl: "gw-pan-rl", zi: "gw-pan-zi", zo: "gw-pan-zo" }[s.pan || "zi"];
      wrap.innerHTML =
        '<svg class="gw-scene ' + pan + '" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" style="animation-duration:' + (s._dur + 900) + 'ms">' +
        r.inner + castLayer(s, r, r.m) + (r.over || "") + texRect() + "</svg>";
      var fxw = document.createElement("div");
      fxw.className = "gw-fx";
      (s.fx || []).forEach(function (name) {
        if (name === "quake") { wrap.classList.add("gw-quake"); return; }
        (FX[name] || []).forEach(function (cl) {
          var d = document.createElement("div");
          d.className = cl;
          fxw.appendChild(d);
        });
      });
      wrap.appendChild(fxw);
      var iris = document.createElement("div");
      iris.className = "gw-iris";
      wrap.appendChild(iris);
    }
    stage.innerHTML = "";
    stage.appendChild(wrap);
    requestAnimationFrame(function () { requestAnimationFrame(function () { wrap.classList.add("on"); }); });
    markDot();
  }

  function showSub(sub) {
    var L = lang();
    var name = "", ctx = "";
    if (sub.who) {
      var w = T(sub.who);
      var ix = w.search(/·|—/);
      if (ix > -1) { name = w.slice(0, ix).trim(); ctx = w.slice(ix + 1).trim(); }
      else name = w.trim();
    } else {
      name = L === "tr" ? "Anlatıcı" : "Narrator";
    }
    var mark = sub.a ? " ⁘" : "";
    subsBox.innerHTML =
      (ctx ? '<span class="who">' + ctx + mark + "</span>" : "") +
      '<span class="line' + (sub.who ? "" : " narr") + '">' +
      '<b class="spk">' + name + (ctx ? "" : mark) + ":</b> " + (sub[L] || sub.en) + "</span>";
  }

  function schedule() {
    var s = film.shots[shotI];
    shotStart = performance.now();
    var remain = s._dur - shotElapsed;
    (s.subs || []).forEach(function (sub, k) {
      var t = s._subT[k] - shotElapsed;
      if (t > -100) timers.push(setTimeout(function () { showSub(sub); }, Math.max(30, t)));
    });
    timers.push(setTimeout(advance, Math.max(400, remain)));
  }

  function go(i) {
    clearTimers();
    shotI = i; shotElapsed = 0; playing = true;
    stage.classList.remove("paused");
    btnPlay.textContent = "❚❚";
    renderShot();
    schedule();
  }

  function advance() {
    if (shotI < film.shots.length - 1) { go(shotI + 1); return; }
    clearTimers(); playing = false; btnPlay.textContent = "▶";
    var L = lang();
    endOv.querySelector(".fin").textContent = L === "tr" ? "· SON ·" : "· FIN ·";
    endOv.querySelector(".note").textContent = L === "tr"
      ? "Diyaloglar belgelerden, hatıratlardan ve resmî yazışmalardan derlenmiştir; ⁘ işaretli satırlar rivayet edilen sözlerdir. Rakamlar sitenin Kaynaklar sayfasındaki aralıkları izler."
      : "Dialogue is drawn from documents, memoirs and dispatches; lines marked ⁘ are attributed accounts. Figures follow the ranges given on this site's Sources page.";
    endOv.querySelector(".srcs").textContent = film.src ? ((L === "tr" ? "Kaynaklar: " : "Sources: ") + film.src) : "";
    endOv.querySelector(".re").textContent = L === "tr" ? "⟲ Baştan" : "⟲ Replay";
    endOv.querySelector(".cl").textContent = L === "tr" ? "✕ Kapat" : "✕ Close";
    endOv.classList.add("on");
  }

  function togglePause() {
    if (!film) return;
    if (playing) {
      playing = false;
      shotElapsed += performance.now() - shotStart;
      clearTimers();
      stage.classList.add("paused");
      btnPlay.textContent = "▶";
    } else {
      if (endOv.classList.contains("on")) { go(0); return; }
      playing = true;
      stage.classList.remove("paused");
      btnPlay.textContent = "❚❚";
      schedule();
    }
  }

  /* ---------------- play buttons under each month ---------------- */
  function inject() {
    var films = window.GW_FILMS || {};
    var bound = 0;
    Object.keys(films).forEach(function (key) {
      var sec = document.getElementById(key);
      if (!sec) { if (window.console) console.warn("GW cinema: no section for film", key); return; }
      var t = films[key].title;
      var strip = document.createElement("div");
      strip.className = "film-strip";
      strip.innerHTML =
        '<button class="film-btn" data-film="' + key + '">' +
        '<span class="reel"><span>▶</span></span>' +
        '<span class="fb-txt"><span class="fb-tag">GW Cinema · ' + (films[key].reel || "1914–1918") + "</span>" +
        '<span class="en">Watch: <i>' + t.en + "</i> — animated short</span>" +
        '<span class="tr">İzle: <i>' + t.tr + "</i> — canlandırma film</span></span>" +
        "</button>";
      strip.querySelector("button").addEventListener("click", function () { open(key); });
      sec.appendChild(strip);
      bound++;
    });
    if (window.console) console.log("GW cinema: " + bound + " film(s) bound.");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inject);
  else inject();

  window.GW_CINEMA = { open: open, close: close };
})();
