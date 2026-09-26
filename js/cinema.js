/* ============================================================
   GW CINEMA — engine for the dark-deco animated shorts
   Plays data-driven, bilingual (EN/TR) subtitled screenplays
   defined in window.GW_FILMS (one entry per month section id).
   ============================================================ */
(function () {
  "use strict";

  var SIL = "#04050a";        /* silhouette ink */
  var OCH = "#d3a94f";        /* ochre light   */

  /* ---------------- sprites (feet at y=0, bottom-centre anchor) ---------------- */
  var HATS = {
    peak:   '<rect x="-16" y="-238" width="32" height="11"/><path d="M-16,-238 Q0,-250 16,-238 Z"/><path d="M2,-228 L27,-228 L21,-221 L2,-222 Z"/>',
    fez:    '<path d="M-12,-227 L-9,-253 L9,-253 L12,-227 Z"/><rect x="13" y="-249" width="2.6" height="17"/>',
    kalpak: '<path d="M-15,-227 L-13,-254 Q0,-260 13,-254 L15,-227 Z"/>',
    kabalak:'<path d="M-15,-227 Q-16,-249 0,-251 Q16,-249 15,-227 Z"/>',
    brodie: '<path d="M-13,-229 Q0,-246 13,-229 Z"/><rect x="-22" y="-231" width="44" height="6" rx="3"/>',
    spike:  '<path d="M-14,-228 Q0,-248 14,-228 Z"/><path d="M-2.5,-246 L0,-259 L2.5,-246 Z"/>',
    bowler: '<path d="M-11,-229 Q0,-245 11,-229 Z"/><rect x="-17" y="-231" width="34" height="5" rx="2.5"/>',
    sailor: '<rect x="-14" y="-236" width="28" height="8"/><ellipse cx="0" cy="-236" rx="16" ry="4.5"/>'
  };
  var HEAD = '<circle cx="0" cy="-213" r="15"/><rect x="-6" y="-202" width="12" height="10"/>';
  var LEGS = '<path d="M-16,0 L-5,0 L-4,-62 L-14,-62 Z"/><path d="M5,0 L16,0 L14,-62 L4,-62 Z"/>';
  var COAT = '<path d="M-27,-56 Q-23,-150 -20,-182 Q-9,-197 0,-197 Q9,-197 20,-182 Q23,-150 27,-56 Z"/>';
  var ARM  = '<path d="M8,-178 L60,-152 L57,-142 L6,-165 Z"/><circle cx="60" cy="-148" r="5"/>';
  var RIFLE= '<path d="M16,-34 L22,-34 L26,-212 L23,-212 Z"/><rect x="23.4" y="-243" width="2.6" height="31"/>';

  function stand(hat, extra) {
    return '<g fill="' + SIL + '">' + LEGS + COAT + HEAD + HATS[hat] + (extra || "") + "</g>";
  }
  function adv(hat) {
    return '<g fill="' + SIL + '" transform="rotate(-13)">' +
      '<path d="M3,-62 L32,-9 L22,0 L-3,-56 Z"/><path d="M-3,-62 L-34,-6 L-43,-12 L-13,-58 Z"/>' +
      '<path d="M-21,-58 Q-19,-140 -16,-170 Q-7,-186 0,-186 Q7,-186 16,-170 Q19,-140 21,-58 Z"/>' +
      '<path d="M-24,-152 L58,-136 L58,-128 L-24,-142 Z"/><path d="M58,-136 L86,-131 L58,-129 Z"/>' +
      HEAD + HATS[hat] + "</g>";
  }
  var SPRITES = {
    officer:    stand("peak"),
    officer_pt: stand("peak", ARM),
    kalpak:     stand("kalpak"),
    kalpak_pt:  stand("kalpak", ARM),
    fez:        stand("fez"),
    fez_pt:     stand("fez", ARM),
    civ:        stand("bowler"),
    sailor:     stand("sailor"),
    tr:         stand("kabalak", RIFLE),
    uk:         stand("brodie", RIFLE),
    de:         stand("spike", RIFLE),
    tr_adv:     adv("kabalak"),
    uk_adv:     adv("brodie"),
    de_adv:     adv("spike"),
    woman: '<g fill="' + SIL + '"><path d="M-27,0 Q-15,-92 -10,-150 Q0,-163 10,-150 Q15,-92 27,0 Z"/>' +
           '<circle cx="0" cy="-176" r="13"/><path d="M-14,-184 Q0,-199 14,-184 L9,-158 L-9,-158 Z"/></g>',
    horse: '<g fill="' + SIL + '"><ellipse cx="0" cy="-96" rx="66" ry="27"/>' +
           '<path d="M36,-108 L72,-172 L88,-165 L56,-98 Z"/><path d="M72,-172 L104,-154 L97,-143 L74,-155 Z"/>' +
           '<path d="M84,-176 L90,-188 L95,-175 Z"/><path d="M-62,-104 Q-86,-74 -78,-38 L-70,-42 Q-74,-74 -56,-96 Z"/>' +
           '<path d="M-52,-92 L-44,0 L-35,0 L-40,-90 Z"/><path d="M-24,-94 L-28,0 L-19,0 L-15,-92 Z"/>' +
           '<path d="M20,-92 L14,0 L23,0 L30,-90 Z"/><path d="M46,-90 L52,0 L61,0 L58,-88 Z"/>' +
           '<path d="M-8,-118 Q-5,-160 2,-168 Q8,-160 12,-118 Z"/><circle cx="3" cy="-181" r="12"/>' +
           '<path d="M-9,-190 Q3,-200 15,-190 Z"/><rect x="-13" y="-190" width="30" height="5" rx="2.5"/>' +
           '<path d="M12,-150 L58,-160 L59,-155 L13,-145 Z"/></g>',
    camel: '<g fill="' + SIL + '"><ellipse cx="0" cy="-112" rx="58" ry="26"/>' +
           '<path d="M-18,-132 Q2,-162 20,-130 Z"/><path d="M40,-122 Q60,-152 56,-190 L68,-188 Q76,-148 56,-114 Z"/>' +
           '<path d="M56,-194 L86,-186 L82,-175 L58,-182 Z"/>' +
           '<path d="M-44,-110 L-40,0 L-33,0 L-32,-108 Z"/><path d="M-16,-112 L-20,0 L-13,0 L-6,-110 Z"/>' +
           '<path d="M18,-110 L12,0 L19,0 L26,-108 Z"/><path d="M42,-106 L46,0 L53,0 L52,-104 Z"/>' +
           '<path d="M-12,-158 Q-8,-196 0,-200 Q8,-196 10,-156 Z"/><circle cx="0" cy="-212" r="11"/>' +
           '<path d="M-12,-218 L14,-218 L20,-196 L-14,-198 Z"/></g>',
    tank:  '<g fill="' + SIL + '"><path d="M-180,0 L-158,-64 L-96,-104 L84,-104 L172,-52 L150,0 Z"/>' +
           '<path d="M-180,0 L-158,-64 L-96,-104 L84,-104 L172,-52 L150,0 Z" fill="none" stroke="#1c2028" stroke-width="6" stroke-dasharray="16 12"/>' +
           '<path d="M6,-70 L96,-70 L96,-50 L6,-50 Z"/><rect x="92" y="-66" width="58" height="9"/>' +
           '<circle cx="-196" cy="-16" r="16"/><circle cx="-214" cy="-16" r="10"/>' +
           '<rect x="-40" y="-118" width="26" height="16"/></g>'
  };

  /* ---------------- palette / helpers ---------------- */
  var MOODS = {
    blood: ["#2a1016", "#5c1a1c", "#c8402c"],
    night: ["#0a1020", "#1c2c4e", "#3f5788"],
    steel: ["#232c36", "#46596a", "#7e95a8"],
    dawn:  ["#2a1630", "#713048", "#c87840"],
    gold:  ["#2c1c0e", "#7c5220", "#d99a3a"],
    gas:   ["#1a2210", "#48561e", "#8a9440"]
  };
  function sky(mood, hy) {
    var m = MOODS[mood] || MOODS.night; hy = hy || 620;
    return '<defs><linearGradient id="gsky" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + m[0] + '"/><stop offset=".62" stop-color="' + m[1] + '"/>' +
      '<stop offset="1" stop-color="' + m[2] + '"/></linearGradient></defs>' +
      '<rect width="1600" height="900" fill="url(#gsky)"/>' +
      '<ellipse cx="800" cy="' + hy + '" rx="980" ry="150" fill="' + m[2] + '" opacity=".42"/>';
  }
  function moon(x, y, r) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 2.4) + '" fill="#d8cfae" opacity=".06"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 1.55) + '" fill="#d8cfae" opacity=".08"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#ded5b2" opacity=".9"/>' +
      '<rect x="' + (x - r * 1.5) + '" y="' + (y - 6) + '" width="' + (r * 3) + '" height="9" fill="#0a0c14" opacity=".5"/>';
  }
  function stars() {
    var pts = [[120,90],[300,160],[520,70],[760,130],[980,60],[1240,110],[1430,180],[1520,70],[210,240],[1090,210],[660,220],[1330,300]];
    return pts.map(function (p, i) {
      return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i % 3 ? 1.4 : 2.2) + '" fill="#cfd3de" opacity=".7"/>';
    }).join("");
  }
  function heads(x0, x1, y, r, step, fill) {
    var s = "";
    for (var x = x0; x <= x1; x += step) {
      var jy = ((x * 13) % 17) - 8;
      s += '<circle cx="' + x + '" cy="' + (y + jy * 0.6) + '" r="' + r + '" fill="' + fill + '"/>';
    }
    return s;
  }
  function boom(x, y, s, extra) {
    return '<g class="gw-boom ' + (extra || "") + '" transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
      '<path d="M0,0 L-14,-52 L-34,-30 L-20,-78 L-46,-66 L-10,-104 L0,-150 L10,-104 L46,-66 L20,-78 L34,-30 L14,-52 Z" fill="#f0b25e" opacity=".9"/>' +
      '<circle cx="0" cy="-58" r="18" fill="#fff3d8"/></g>';
  }
  function smoke(x, y, s, d) {
    return '<g class="gw-smoke" style="animation-delay:' + (d || 0) + 's" transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
      '<ellipse cx="0" cy="-20" rx="26" ry="18" fill="#20242c" opacity=".55"/>' +
      '<ellipse cx="14" cy="-46" rx="20" ry="14" fill="#262b34" opacity=".45"/></g>';
  }
  function minaret(x, base, h) {
    return '<g fill="' + SIL + '"><rect x="' + (x - 7) + '" y="' + (base - h) + '" width="14" height="' + h + '"/>' +
      '<rect x="' + (x - 13) + '" y="' + (base - h * 0.62) + '" width="26" height="10"/>' +
      '<path d="M' + (x - 11) + ',' + (base - h) + ' L' + x + ',' + (base - h - 42) + ' L' + (x + 11) + ',' + (base - h) + ' Z"/>' +
      '<circle cx="' + x + '" cy="' + (base - h - 50) + '" r="5" fill="none" stroke="' + SIL + '" stroke-width="3"/></g>';
  }
  function ship(t, x, y, s, cls, style) {
    var body = "";
    if (t === "dread") {
      body = '<path d="M-150,0 L150,0 L162,8 L140,28 L-140,28 L-158,10 Z"/>' +
        '<rect x="-44" y="-30" width="88" height="30"/><rect x="-12" y="-52" width="24" height="22"/>' +
        '<rect x="-66" y="-34" width="13" height="34"/><rect x="30" y="-34" width="13" height="34"/>' +
        smoke(-60, -34, 0.9, 0) + smoke(36, -34, 0.8, 2.4) +
        '<path d="M-96,-4 L-90,-72 L-86,-72 L-82,-4 Z"/><rect x="-95" y="-72" width="16" height="9"/>' +
        '<rect x="-132" y="-12" width="40" height="12"/><rect x="-130" y="-18" width="52" height="5" transform="rotate(-5 -130 -18)"/>' +
        '<rect x="92" y="-12" width="40" height="12"/><rect x="88" y="-18" width="52" height="5" transform="rotate(5 88 -18)"/>';
    } else if (t === "liner") {
      body = '<path d="M-190,0 L190,0 L200,6 L178,30 L-178,30 L-198,8 Z"/>' +
        '<rect x="-120" y="-26" width="240" height="26"/>' +
        '<rect x="-96" y="-58" width="15" height="32"/><rect x="-52" y="-58" width="15" height="32"/><rect x="-8" y="-58" width="15" height="32"/><rect x="36" y="-58" width="15" height="32"/>' +
        smoke(-88, -58, 0.8, 0) + smoke(0, -58, 0.9, 1.8) + smoke(44, -58, 0.7, 3.1) +
        Array.apply(null, Array(12)).map(function (_, i) { return '<circle cx="' + (-150 + i * 26) + '" cy="12" r="3" fill="' + OCH + '" opacity=".8" class="gw-winkA"/>'; }).join("");
    } else if (t === "small") {
      body = '<path d="M-90,0 L90,0 L98,6 L82,20 L-82,20 L-96,6 Z"/>' +
        '<rect x="-26" y="-20" width="52" height="20"/><rect x="-6" y="-36" width="10" height="18"/>' +
        smoke(0, -36, 0.6, 0.7) + '<path d="M-52,-2 L-48,-46 L-45,-46 L-43,-2 Z"/>';
    } else if (t === "boat") {
      body = '<path d="M-52,0 Q0,16 52,0 L44,-10 Q0,-2 -44,-10 Z"/>' +
        heads(-30, 30, -16, 7, 15, SIL);
    }
    return '<g class="' + (cls || "gw-bob") + '"' + (style ? ' style="' + style + '"' : "") +
      '><g fill="' + SIL + '" transform="translate(' + x + ',' + y + ') scale(' + s + ')">' + body + "</g></g>";
  }
  function waterRefl(x, y) {
    var s = "";
    for (var i = 0; i < 5; i++) {
      s += '<rect x="' + (x - 40 - i * 8) + '" y="' + (y + 14 + i * 22) + '" width="' + (80 + i * 16) + '" height="4" fill="#d8cfae" opacity="' + (0.16 - i * 0.025) + '"/>';
    }
    return s;
  }
  function tinyColumn(n, x0, y0, dx, dy, s, cls) {
    var g = '<g class="' + (cls || "gw-march") + '">';
    for (var i = 0; i < n; i++) {
      var x = x0 + i * dx, y = y0 + i * dy;
      g += '<g fill="' + SIL + '" transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
        '<path d="M-8,0 L-3,-30 Q-6,-46 0,-48 Q7,-46 4,-30 L8,0 Z"/><circle cx="1" cy="-56" r="7"/>' +
        (i % 3 === 0 ? '<rect x="4" y="-70" width="2" height="34" transform="rotate(12 5 -53)"/>' : "") + "</g>";
    }
    return g + "</g>";
  }

  /* ---------------- scene builders ---------------- */
  var BG = {

    skyline: function (o) {
      o = o || {};
      var s = sky(o.mood || "night", 640);
      if ((o.mood || "night") === "night") s += stars();
      if (!o.nomoon) s += moon(o.moonx || 1180, 200, 64);
      if (o.zeppelin) s += '<g class="gw-driftslow"><g fill="#0b0d15" transform="translate(0,150)"><ellipse cx="0" cy="0" rx="120" ry="27"/><rect x="-18" y="24" width="46" height="12" rx="4"/><path d="M-120,0 L-150,-14 L-150,14 Z"/></g></g>';
      var blocks = [[0,540,150],[130,500,220],[330,570,120],[430,470,260],[570,555,150],[700,430,300],[830,525,190],[1000,480,240],[1120,560,130],[1230,500,210],[1420,545,170],[1560,520,40]];
      s += '<g fill="#161c30">' + blocks.map(function (b) { return '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + (900 - b[1]) + '"/>'; }).join("") + "</g>";
      s += '<g fill="' + SIL + '">' +
        '<path d="M700,430 L700,380 L720,380 L720,350 L745,350 L745,320 L775,320 L775,300 L790,300 L790,430 Z"/>' +
        '<path d="M1000,480 L1000,440 L1030,440 L1030,410 L1060,410 L1060,480 Z"/>' +
        '<rect x="0" y="640" width="1600" height="260"/>' +
        '<rect x="60" y="600" width="70" height="60"/><rect x="240" y="612" width="90" height="48"/><rect x="520" y="590" width="60" height="80"/>' +
        '<rect x="900" y="604" width="80" height="56"/><rect x="1180" y="596" width="66" height="70"/><rect x="1440" y="610" width="84" height="52"/>' +
        '<rect x="95" y="560" width="12" height="46"/><rect x="930" y="566" width="12" height="44"/></g>';
      if (o.minarets) {
        s += '<g fill="' + SIL + '"><path d="M540,640 A115,115 0 0 1 770,640 Z"/><path d="M600,560 A56,56 0 0 1 712,560 L712,640 L600,640 Z"/></g>' +
          minaret(500, 640, 260) + minaret(810, 640, 260) + minaret(360, 650, 190);
      }
      var wins = "", wx = [90,110,270,300,455,540,730,760,950,1030,1210,1260,1460,1500,680,860,1330];
      wx.forEach(function (x, i) {
        wins += '<rect x="' + x + '" y="' + (660 + (i % 5) * 38) + '" width="9" height="14" fill="' + OCH + '" opacity=".85" class="' + (i % 2 ? "gw-winkA" : "gw-winkB") + '"/>';
      });
      s += wins;
      if (o.lights) {
        s += '<polygon class="gw-sway" points="380,660 300,40 480,40" fill="#e8dfc0" opacity=".12"/>' +
             '<polygon class="gw-sway s2" points="1150,660 1040,30 1240,30" fill="#e8dfc0" opacity=".10"/>';
      }
      if (o.fires) {
        s += '<ellipse cx="420" cy="655" rx="90" ry="26" fill="#c06a28" opacity=".5"/>' + smoke(420, 640, 1.6, 0) +
             '<ellipse cx="1240" cy="660" rx="70" ry="20" fill="#c05a20" opacity=".45"/>' + smoke(1240, 646, 1.3, 2);
      }
      if (o.harbor) {
        s += '<rect x="0" y="700" width="1600" height="200" fill="#070a12"/>' + waterRefl(o.moonx || 1180, 700);
        (o.ships || []).forEach(function (sh) { s += ship(sh[0], sh[1], 740, sh[2] || 1, sh[3]); });
      }
      return { inner: s, ground: 845 };
    },

    street: function (o) {
      o = o || {};
      var s = sky(o.mood || "blood", 560);
      s += moon(1220, 170, 52);
      s += '<path d="M0,900 L0,120 L120,150 L430,300 L430,900 Z" fill="#100e18"/>' +
        '<path d="M1600,900 L1600,120 L1480,150 L1170,300 L1170,900 Z" fill="#12101a"/>' +
        '<path d="M430,300 L1170,300 L1600,900 L0,900 Z" fill="#14161e"/>' +
        '<path d="M430,300 L1170,300 L1170,620 L430,620 Z" fill="#1a1c28"/>';
      var i, wl = "";
      for (i = 0; i < 6; i++) wl += '<path d="M' + (60 + i * 56) + ',' + (220 + i * 26) + ' l30,14 l0,44 l-30,-12 Z" fill="' + OCH + '" opacity="' + (i % 2 ? ".5" : ".22") + '"/>';
      for (i = 0; i < 6; i++) wl += '<path d="M' + (1510 - i * 56) + ',' + (220 + i * 26) + ' l-30,14 l0,44 l30,-12 Z" fill="' + OCH + '" opacity="' + (i % 2 ? ".2" : ".45") + '"/>';
      s += wl;
      for (i = 0; i < 5; i++) wl = '', s += '<rect x="' + (520 + i * 130) + '" y="360" width="26" height="40" fill="' + OCH + '" opacity=".3"/>';
      if (o.minarets) s += minaret(640, 620, 210) + '<path d="M760,620 A80,80 0 0 1 920,620 Z" fill="' + SIL + '"/>';
      if (o.banners) for (i = 0; i < o.banners; i++)
        s += '<g class="gw-sway ' + (i % 2 ? "s2" : "") + '"><path d="M' + (560 + i * 210) + ',300 l64,0 l0,150 l-32,26 l-32,-26 Z" fill="#4a1512" opacity=".9"/></g>';
      if (o.ruin) {
        s += '<path d="M1170,300 L1600,120 L1600,560 L1440,430 L1380,560 L1260,470 L1170,560 Z" fill="#0b0a12"/>' +
          '<ellipse cx="1300" cy="820" rx="200" ry="60" fill="#0a0a10"/>' +
          '<ellipse cx="1310" cy="700" rx="70" ry="22" fill="#b85c22" opacity=".55"/>' + smoke(1310, 690, 1.7, 0.8);
      }
      s += '<g fill="' + SIL + '"><rect x="470" y="520" width="8" height="200"/><path d="M458,520 h32 l-6,-18 h-20 Z"/></g>' +
           '<circle cx="474" cy="512" r="26" fill="' + OCH + '" opacity=".14"/>';
      var over = "";
      if (o.crowd) {
        over = '<rect x="0" y="812" width="1600" height="88" fill="#04040a"/>' + heads(40, 1560, 806, 15, 34, "#04040a") +
               '<rect x="0" y="856" width="1600" height="44" fill="#030309"/>' + heads(20, 1580, 852, 19, 46, "#030309");
      }
      return { inner: s, over: over, ground: o.crowd ? 828 : 838 };
    },

    palace: function (o) {
      o = o || {};
      var lm = o.mood === "blood" ? "#d86a4a" : "#b8c8ea";
      var s = '<rect width="1600" height="900" fill="#141018"/>' +
        '<rect width="1600" height="900" fill="url(#gpal)"/>' +
        '<defs><radialGradient id="gpal" cx=".5" cy=".38"><stop offset="0" stop-color="#332635"/><stop offset="1" stop-color="#100c14"/></radialGradient></defs>';
      [250, 700, 1150].forEach(function (x, i) {
        s += '<path d="M' + x + ',560 L' + x + ',210 Q' + (x + 100) + ',110 ' + (x + 200) + ',210 L' + (x + 200) + ',560 Z" fill="' + lm + '" opacity="' + (i === 1 ? ".3" : ".2") + '"/>' +
          '<rect x="' + (x + 94) + '" y="140" width="12" height="420" fill="#141018"/>' +
          '<rect x="' + x + '" y="330" width="200" height="10" fill="#141018"/>' +
          '<polygon points="' + x + ',560 ' + (x + 200) + ',560 ' + (x + 320) + ',900 ' + (x - 120) + ',900" fill="' + lm + '" opacity=".08"/>';
      });
      s += '<g fill="' + SIL + '"><rect x="796" y="60" width="8" height="90"/>' +
        '<ellipse cx="800" cy="170" rx="90" ry="16"/><ellipse cx="800" cy="205" rx="56" ry="12"/>' +
        [[-84,158],[-42,150],[0,146],[42,150],[84,158]].map(function (c) {
          return '<rect x="' + (800 + c[0] - 2) + '" y="' + (c[1] - 20) + '" width="4" height="16"/><circle cx="' + (800 + c[0]) + '" cy="' + (c[1] - 24) + '" r="4" fill="' + OCH + '" class="gw-winkA"/>';
        }).join("") + "</g>";
      var n = o.seated == null ? 6 : o.seated, tbl = "";
      if (n) {
        tbl = '<rect x="300" y="700" width="1000" height="26" fill="#0a0c12"/><rect x="300" y="726" width="1000" height="90" fill="#05060a"/>' +
          '<rect x="330" y="690" width="940" height="12" fill="#12141c"/>';
        for (var i = 0; i < n; i++) {
          var x = 400 + i * (800 / Math.max(1, n - 1));
          tbl += '<g fill="' + SIL + '"><circle cx="' + x + '" cy="' + 640 + '" r="17"/><path d="M' + (x - 26) + ',700 Q' + (x - 22) + ',652 ' + x + ',650 Q' + (x + 22) + ',652 ' + (x + 26) + ',700 Z"/></g>';
        }
        [[470, 697], [790, 697], [1090, 697]].forEach(function (p) {
          tbl += '<rect x="' + p[0] + '" y="' + p[1] + '" width="58" height="6" fill="#cfc4a2" opacity=".5" transform="rotate(-4 ' + p[0] + ' ' + p[1] + ')"/>';
        });
        tbl += '<rect x="640" y="668" width="4" height="26" fill="' + SIL + '"/><circle cx="642" cy="664" r="5" fill="' + OCH + '" class="gw-winkB"/>' +
               '<rect x="960" y="668" width="4" height="26" fill="' + SIL + '"/><circle cx="962" cy="664" r="5" fill="' + OCH + '" class="gw-winkA"/>';
      }
      return { inner: s + tbl, ground: 858 };
    },

    trench: function (o) {
      o = o || {};
      var s = sky(o.mood || "night", 600);
      if ((o.mood || "night") === "night") s += stars() + moon(280, 170, 56);
      s += '<rect x="0" y="600" width="1600" height="120" fill="#151a28"/>';
      for (var x = 80; x < 1600; x += 150) {
        s += '<g stroke="' + SIL + '" stroke-width="7"><line x1="' + (x - 22) + '" y1="668" x2="' + (x + 22) + '" y2="596"/><line x1="' + (x + 22) + '" y1="668" x2="' + (x - 22) + '" y2="596"/></g>';
      }
      s += '<path d="M0,632 Q200,616 400,630 T800,628 T1200,632 T1600,626" fill="none" stroke="' + SIL + '" stroke-width="3"/>';
      if (o.flare) s += '<g class="gw-flare"><circle cx="1120" cy="240" r="9" fill="#fff2c8"/><circle cx="1120" cy="240" r="30" fill="#ffe9a8" opacity=".25"/></g>';
      var over = '<path d="M0,760 Q160,712 340,724 Q520,736 700,706 Q880,680 1060,700 Q1240,718 1420,690 L1600,700 L1600,900 L0,900 Z" fill="' + SIL + '"/>';
      var bags = "";
      [[60,742],[150,722],[260,716],[430,724],[600,704],[760,694],[930,688],[1100,696],[1260,700],[1430,682]].forEach(function (b) {
        bags += '<ellipse cx="' + b[0] + '" cy="' + b[1] + '" rx="44" ry="14" fill="#070810"/>';
      });
      return { inner: s, over: over + bags, ground: 800 };
    },

    field: function (o) {
      o = o || {};
      var s = sky(o.mood || "blood", 580);
      s += moon(1260, 160, 50);
      s += '<path d="M0,620 Q400,588 800,610 T1600,600 L1600,700 L0,700 Z" fill="#161927"/>' +
           '<path d="M0,690 Q420,650 880,676 T1600,668 L1600,900 L0,900 Z" fill="#0a0c14"/>';
      if (o.river) s += '<path d="M0,700 Q400,688 800,700 T1600,694 L1600,742 Q800,752 0,746 Z" fill="#10141f"/>';
      if (o.trees) [180, 420, 1180, 1420, 760].forEach(function (x, i) {
        s += '<g fill="' + SIL + '"><path d="M' + x + ',700 L' + (x - 9) + ',540 L' + (x + 7) + ',540 L' + (x + 12) + ',700 Z"/>' +
          '<path d="M' + (x - 4) + ',560 L' + (x - 52) + ',508 L' + (x - 46) + ',504 L' + (x - 2) + ',548 Z"/>' +
          '<path d="M' + (x + 2) + ',588 L' + (x + 44) + ',536 L' + (x + 50) + ',542 Z"/></g>';
      });
      [[300, 800, 60], [720, 840, 80], [1150, 810, 66]].forEach(function (c) {
        s += '<ellipse cx="' + c[0] + '" cy="' + c[1] + '" rx="' + c[2] + '" ry="16" fill="#020207"/>' +
             '<path d="M' + (c[0] - c[2]) + ',' + c[1] + ' Q' + c[0] + ',' + (c[1] - 14) + ' ' + (c[0] + c[2]) + ',' + c[1] + '" fill="none" stroke="#14161f" stroke-width="4"/>';
      });
      if (o.bursts) s += boom(430, 596, 1, "") + boom(900, 580, 1.25, "b2") + boom(1320, 600, 0.9, "b3");
      if (o.wrecks) s += '<g fill="' + SIL + '" opacity=".9" transform="translate(1050,650) scale(.5) rotate(6)">' + '<path d="M-180,0 L-158,-64 L-96,-104 L84,-104 L172,-52 L150,0 Z"/></g>';
      var adv = "";
      if (o.adv) {
        var t = { uk: "uk_adv", de: "de_adv", tr: "tr_adv" }[o.adv.side || "uk"];
        for (var i = 0; i < (o.adv.n || 4); i++) {
          var xx = 200 + i * 300, yy = 664 + (i % 2) * 90, sc = 0.55 + (i % 2) * 0.3;
          adv += '<g class="gw-charge" style="animation-delay:' + (-i * 1.7) + 's"><g transform="translate(' + xx + ',' + yy + ') scale(' + sc + ')">' + SPRITES[t] + "</g></g>";
        }
      }
      return { inner: s + adv, ground: 788 };
    },

    sea: function (o) {
      o = o || {};
      var night = (o.mood || "night") === "night";
      var s = sky(o.mood || "night", 540);
      if (night) s += stars() + moon(o.moonx || 1150, 170, 60);
      s += '<defs><linearGradient id="gsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2846"/><stop offset="1" stop-color="#0a1020"/></linearGradient></defs>' +
        '<rect x="0" y="540" width="1600" height="360" fill="url(#gsea)"/>' + (night ? waterRefl(o.moonx || 1150, 540) : "") +
        '<path class="gw-bob" d="M0,600 Q200,592 400,600 T800,598 T1200,602 T1600,596" fill="none" stroke="#324a78" stroke-width="4" opacity=".7"/>' +
        '<path class="gw-bob2" d="M0,700 Q260,690 520,700 T1040,698 T1600,702" fill="none" stroke="#2a3f66" stroke-width="5" opacity=".6"/>';
      if (o.mine) s += '<g class="gw-bob2" ><g fill="' + SIL + '" transform="translate(' + (o.mine[0] || 800) + ',560)">' +
        '<circle cx="0" cy="0" r="17"/><line x1="0" y1="-26" x2="0" y2="26" stroke="' + SIL + '" stroke-width="5"/><line x1="-26" y1="0" x2="26" y2="0" stroke="' + SIL + '" stroke-width="5"/><line x1="-19" y1="-19" x2="19" y2="19" stroke="' + SIL + '" stroke-width="5"/></g></g>';
      if (o.peri) s += '<g class="gw-bob2"><g fill="' + SIL + '" transform="translate(' + o.peri + ',560)"><rect x="-4" y="-34" width="8" height="34"/><rect x="-4" y="-34" width="18" height="8"/><path d="M-70,6 L70,6 L96,12 L-96,12 Z" opacity=".5"/></g></g>';
      (o.ships || []).forEach(function (sh) {
        var cls = sh.sink ? "gw-sink" : (sh.big ? "gw-bob" : "gw-bob2");
        s += ship(sh.t, sh.x, sh.y || 590, sh.s || 1, cls);
        if (sh.fire) s += boom(sh.x + 30, sh.y || 590, 1.5, "") + smoke(sh.x + 20, (sh.y || 590) - 30, 2.2, 0.5);
      });
      return { inner: s, ground: 880 };
    },

    mountain: function (o) {
      o = o || {};
      var s = sky(o.mood || "night", 520);
      if ((o.mood || "night") === "night") s += stars() + moon(360, 150, 52);
      s += '<path d="M0,560 L200,300 L340,470 L520,240 L700,480 L900,300 L1080,500 L1280,330 L1440,470 L1600,380 L1600,900 L0,900 Z" fill="#1c2334"/>';
      [[200,300],[520,240],[900,300],[1280,330],[1600,380]].forEach(function (p) {
        s += '<path d="M' + (p[0] - 46) + ',' + (p[1] + 62) + ' L' + p[0] + ',' + p[1] + ' L' + (p[0] + 46) + ',' + (p[1] + 62) + ' L' + (p[0] + 18) + ',' + (p[1] + 50) + ' L' + (p[0] - 12) + ',' + (p[1] + 66) + ' Z" fill="#cfd6e2" opacity=".55"/>';
      });
      s += '<path d="M0,700 L300,560 L640,680 L980,570 L1300,690 L1600,600 L1600,900 L0,900 Z" fill="#121826"/>';
      if (o.fort) s += '<g fill="' + SIL + '"><rect x="880" y="470" width="240" height="100"/><rect x="860" y="450" width="40" height="120"/><rect x="1100" y="450" width="40" height="120"/>' +
        '<path d="M880,470 h240 v-16 h-22 v10 h-30 v-10 h-30 v10 h-30 v-10 h-30 v10 h-30 v-10 h-30 v10 h-38 Z"/></g>';
      s += '<path d="M0,830 L1600,690 L1600,900 L0,900 Z" fill="' + SIL + '"/>';
      if (o.column) s += '<g transform="translate(0,-6) rotate(-5 800 800)">' + tinyColumn(o.column, 1500, 806, -78, -7, 0.9, "gw-march") + "</g>";
      return { inner: s, ground: 802 };
    },

    desert: function (o) {
      o = o || {};
      var s = sky(o.mood || "gold", 560);
      s += '<circle cx="1180" cy="330" r="120" fill="#e8b45a" opacity=".85"/><circle cx="1180" cy="330" r="190" fill="#e8b45a" opacity=".12"/>';
      s += '<path d="M0,600 Q300,540 640,586 T1600,570 L1600,900 L0,900 Z" fill="#3a2812"/>' +
           '<path d="M0,700 Q420,630 900,688 T1600,660 L1600,900 L0,900 Z" fill="#241806"/>' +
           '<path d="M0,810 Q500,740 1050,800 T1600,780 L1600,900 L0,900 Z" fill="#120c04"/>';
      if (o.walls) s += '<g fill="' + SIL + '"><rect x="180" y="470" width="620" height="120"/>' +
        '<path d="M180,470 h620 v-18 h-26 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-34 v-12 h-34 v12 h-30 Z"/>' +
        '<path d="M430,590 L430,510 Q470,468 510,510 L510,590 Z" fill="#241806"/><rect x="770" y="430" width="34" height="160"/><path d="M765,430 L787,392 L809,430 Z"/></g>' + minaret(880, 590, 170);
      if (o.palms) [260, 1350].forEach(function (x) {
        s += '<g fill="' + SIL + '"><path d="M' + x + ',760 Q' + (x + 14) + ',640 ' + (x + 4) + ',560 L' + (x + 16) + ',560 Q' + (x + 30) + ',650 ' + (x + 14) + ',760 Z"/>' +
          [[-60,-16],[-38,-34],[0,-42],[38,-34],[60,-16]].map(function (f) {
            return '<path d="M' + (x + 10) + ',560 Q' + (x + 10 + f[0] * 0.6) + ',' + (548 + f[1]) + ' ' + (x + 10 + f[0]) + ',' + (560 + f[1] * 0.2) + ' Q' + (x + 10 + f[0] * 0.7) + ',' + (556 + f[1] * 0.4) + ' ' + (x + 10) + ',566 Z"/>';
          }).join("") + "</g>";
      });
      if (o.camels) {
        var g = '<g class="gw-march" style="animation-duration:34s">';
        for (var i = 0; i < o.camels; i++) g += '<g transform="translate(' + (1500 - i * 210) + ',742) scale(.62)">' + SPRITES.camel + "</g>";
        s += g + "</g>";
      }
      return { inner: s, ground: 782 };
    },

    map: function (o) {
      o = o || {};
      var s = '<rect width="1600" height="900" fill="#0b0a0c"/>' +
        '<polygon points="800,0 330,700 1270,700" fill="#e8dfc0" opacity=".07"/>' +
        '<g fill="' + SIL + '"><rect x="794" y="0" width="10" height="90"/><path d="M744,90 h112 l-16,44 h-80 Z"/></g>' +
        '<circle cx="800" cy="128" r="30" fill="' + OCH + '" opacity=".2"/>' +
        '<rect x="330" y="120" width="940" height="540" fill="#12161c" stroke="#6a5423" stroke-width="4"/>' +
        '<rect x="344" y="134" width="912" height="512" fill="none" stroke="#3a2f18" stroke-width="2"/>';
      if (o.region === "anatolia") {
        s += '<path d="M420,300 Q560,240 760,270 Q980,240 1130,300 Q1230,360 1180,440 Q1050,520 850,500 Q640,530 520,470 Q420,410 420,300 Z" fill="#23282e"/>' +
          '<path d="M420,300 Q470,270 540,262 L560,300 Q500,320 470,350 Z" fill="#12161c"/>' +
          '<path d="M980,430 L1060,470 M760,270 L780,240" stroke="#12161c" stroke-width="8"/>';
      } else {
        s += '<path d="M480,520 Q430,420 500,360 Q470,300 560,250 Q640,180 760,210 Q860,150 960,210 Q1080,180 1140,260 Q1230,300 1200,380 Q1240,460 1160,520 Q1020,580 860,540 Q660,590 480,520 Z" fill="#23282e"/>' +
          '<path d="M700,210 L690,160 L730,150 L740,205 Z" fill="#23282e"/>';
      }
      s += '<polyline points="' + (o.line || "700,240 720,320 690,400 730,480 700,560") + '" fill="none" stroke="#a5433a" stroke-width="5" stroke-dasharray="14 10"/>';
      (o.pins || [[760, 300], [900, 380], [640, 430]]).forEach(function (p) {
        s += '<rect x="' + (p[0] - 6) + '" y="' + (p[1] - 6) + '" width="12" height="12" transform="rotate(45 ' + p[0] + ' ' + p[1] + ')" fill="' + OCH + '"/>';
      });
      s += '<rect x="0" y="780" width="1600" height="120" fill="#05060a"/>' +
        '<rect x="240" y="770" width="180" height="12" fill="#cfc4a2" opacity=".35" transform="rotate(-3 240 770)"/>' +
        '<rect x="1180" y="774" width="150" height="10" fill="#cfc4a2" opacity=".3" transform="rotate(2 1180 774)"/>';
      return { inner: s, ground: 845 };
    },

    podium: function (o) {
      o = o || {};
      var s = '<rect width="1600" height="900" fill="#0c0a0e"/>';
      for (var x = 60; x < 1600; x += 160) s += '<rect x="' + x + '" y="60" width="52" height="620" fill="#080709"/>';
      s += '<rect x="0" y="60" width="1600" height="26" fill="#080709"/>' +
        '<polygon points="1240,120 1070,900 1440,900" fill="#e8dfc0" opacity=".10"/>' +
        '<g fill="' + SIL + '"><rect x="1060" y="640" width="420" height="260"/><rect x="1100" y="600" width="340" height="46"/><rect x="1180" y="520" width="150" height="84"/></g>';
      if (o.flag) s += '<g class="gw-sway s2"><path d="M1330,300 l150,0 l0,190 l-75,44 l-75,-44 Z" fill="#4a1512"/></g><rect x="1326" y="240" width="8" height="70" fill="' + SIL + '"/>';
      s += '<rect x="0" y="700" width="1060" height="200" fill="#060509"/>' +
        heads(30, 1030, 700, 13, 30, "#050409") +
        '<rect x="0" y="760" width="1060" height="140" fill="#050408"/>' +
        heads(10, 1040, 758, 16, 38, "#040308") +
        '<rect x="0" y="828" width="1060" height="72" fill="#030307"/>' +
        heads(24, 1044, 824, 20, 48, "#030307");
      return { inner: s, ground: 600 };
    },

    railcar: function (o) {
      o = o || {};
      var s = sky(o.mood || "night", 700);
      s += stars() + moon(220, 150, 46);
      for (var x = 30; x < 1600; x += 90) {
        var h = 320 + ((x * 7) % 160);
        s += '<rect x="' + x + '" y="' + (720 - h) + '" width="' + (14 + (x % 3) * 4) + '" height="' + h + '" fill="#141a2c"/>';
      }
      s += '<rect x="0" y="690" width="1600" height="60" fill="#0e1220"/>';
      s += '<g fill="#07080d"><path d="M250,470 Q255,428 300,428 L1300,428 Q1345,428 1350,470 L1350,720 L250,720 Z"/></g>' +
        '<rect x="250" y="700" width="1100" height="22" fill="' + SIL + '"/>' +
        [[380, 0], [560, 1], [740, 0], [920, 1], [1100, 0], [1250, 1]].map(function (w) {
          var seated = '<circle cx="' + (w[0] + 34) + '" cy="' + 555 + '" r="13" fill="' + SIL + '"/><path d="M' + (w[0] + 14) + ',600 Q' + (w[0] + 18) + ',568 ' + (w[0] + 34) + ',566 Q' + (w[0] + 52) + ',568 ' + (w[0] + 56) + ',600 Z" fill="' + SIL + '"/>' +
                       (w[1] ? '<circle cx="' + (w[0] + 78) + '" cy="' + 552 + '" r="12" fill="' + SIL + '"/><path d="M' + (w[0] + 60) + ',600 Q' + (w[0] + 64) + ',566 ' + (w[0] + 78) + ',564 Q' + (w[0] + 94) + ',566 ' + (w[0] + 98) + ',600 Z" fill="' + SIL + '"/>' : "");
          return '<rect x="' + w[0] + '" y="500" width="112" height="100" fill="' + OCH + '" opacity=".72"/>' + seated;
        }).join("") +
        '<circle cx="330" cy="760" r="36" fill="#0a0c12" stroke="' + SIL + '" stroke-width="9"/><circle cx="480" cy="760" r="36" fill="#0a0c12" stroke="' + SIL + '" stroke-width="9"/>' +
        '<circle cx="1120" cy="760" r="36" fill="#0a0c12" stroke="' + SIL + '" stroke-width="9"/><circle cx="1270" cy="760" r="36" fill="#0a0c12" stroke="' + SIL + '" stroke-width="9"/>' +
        '<rect x="0" y="792" width="1600" height="10" fill="#101218"/>' +
        smoke(300, 430, 1.4, 0) + smoke(360, 430, 1.1, 2.2) +
        '<circle cx="1370" cy="590" r="9" fill="' + OCH + '" class="gw-winkA"/><circle cx="1370" cy="590" r="26" fill="' + OCH + '" opacity=".15"/>';
      return { inner: s, ground: 835 };
    },

    ruins: function (o) {
      o = o || {};
      var s = sky(o.mood || "blood", 600);
      s += moon(1240, 180, 54);
      s += '<g fill="' + SIL + '">' +
        '<path d="M240,900 L240,360 L300,300 L300,240 L340,240 L340,300 L420,360 L420,540 L380,540 L380,420 Q330,380 280,420 L280,900 Z"/>' +
        '<path d="M300,300 L330,270 L360,300 L345,300 L345,330 L315,330 L315,300 Z" opacity=".9"/>' +
        '<path d="M520,900 L520,470 Q600,380 680,470 L680,620 L640,620 L640,500 Q600,450 560,500 L560,900 Z"/>' +
        '<path d="M900,900 L900,560 L1010,470 L1010,900 Z"/><path d="M1050,900 L1050,520 L1130,600 L1130,900 Z"/>' +
        '<ellipse cx="800" cy="866" rx="360" ry="46"/><ellipse cx="1250" cy="880" rx="280" ry="40"/></g>';
      if (o.fires) s += '<ellipse cx="760" cy="800" rx="120" ry="30" fill="#b85c22" opacity=".5"/>' + smoke(760, 780, 2, 0) +
        '<ellipse cx="1180" cy="830" rx="80" ry="22" fill="#a84c1c" opacity=".4"/>' + smoke(1180, 812, 1.4, 1.6);
      s += '<g class="gw-drift" style="animation-duration:38s"><path d="M300,220 l16,8 l-16,8 M340,240 l14,7 l-14,7" stroke="' + SIL + '" stroke-width="4" fill="none"/></g>';
      return { inner: s, ground: 822 };
    },

    airsky: function (o) {
      o = o || {};
      var s = sky(o.mood || "steel", 760);
      s += '<ellipse cx="300" cy="620" rx="420" ry="60" fill="#1a222c" opacity=".8"/>' +
        '<ellipse cx="1200" cy="680" rx="520" ry="70" fill="#161d26" opacity=".9"/>' +
        '<ellipse cx="820" cy="540" rx="300" ry="40" fill="#20293400" opacity=".6"/>';
      function plane(x, y, sc, cls) {
        return '<g class="' + cls + '"><g fill="' + SIL + '" transform="translate(' + x + ',' + y + ') scale(' + sc + ')">' +
          '<ellipse cx="0" cy="0" rx="60" ry="11"/><rect x="-14" y="-34" width="70" height="7"/><rect x="-14" y="18" width="70" height="7"/>' +
          '<rect x="-6" y="-30" width="6" height="52"/><rect x="34" y="-30" width="6" height="52"/>' +
          '<path d="M-60,-2 L-86,-20 L-86,2 Z"/><rect x="-88" y="-4" width="18" height="7"/>' +
          '<g class="gw-prop"><rect x="58" y="-22" width="5" height="44"/></g></g></g>';
      }
      if (o.planes) {
        s += plane(480, 330, 1, "gw-bob") + plane(900, 210, 0.8, "gw-bob2") + plane(1240, 400, 0.9, "gw-bob");
        s += '<line x1="560" y1="322" x2="850" y2="230" stroke="#ffd9a0" stroke-width="3" stroke-dasharray="18 26" opacity=".7"/>';
      }
      if (o.burn) s += boom(910, 240, 1.2, "b2") + smoke(920, 220, 1.5, 0.4);
      if (o.city) s += '<g fill="' + SIL + '"><rect x="0" y="830" width="1600" height="70"/><rect x="140" y="790" width="60" height="46"/><rect x="420" y="780" width="80" height="54"/><rect x="900" y="792" width="66" height="42"/><rect x="1300" y="784" width="90" height="50"/></g>';
      return { inner: s, ground: 890 };
    }
  };

  /* ---------------- fx ---------------- */
  var FX = {
    rain: ["gw-rain"], snow: ["gw-snow", "gw-snow2"], embers: ["gw-embers"],
    fog: ["gw-fog"], gas: ["gw-gas"], flashes: ["gw-flashes"], bigflash: ["gw-bigflash"]
  };

  /* ---------------- player ---------------- */
  var modal, frame, stage, subsBox, dotsBox, endOv, headTitle, btnPlay;
  var film = null, filmKey = "", shotI = 0, timers = [], playing = false, shotStart = 0, shotElapsed = 0;

  function lang() { return document.documentElement.getAttribute("data-lang") === "tr" ? "tr" : "en"; }
  function T(v) { return typeof v === "string" ? v : (v ? v[lang()] : ""); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  function prepFilm(f) {
    f.shots.forEach(function (s) {
      if (s.card) { s._dur = s.dur || 5000; return; }
      var n = (s.subs || []).length;
      s._dur = s.dur || Math.max(6200, 1400 + n * 4300);
      s._subT = [];
      var slot = (s._dur - 1300) / Math.max(1, n);
      for (var k = 0; k < n; k++) s._subT.push(650 + k * slot);
    });
  }

  function ensureModal() {
    if (modal) return;
    modal = document.createElement("div");
    modal.className = "gw-modal";
    modal.innerHTML =
      '<div class="gw-head"><span class="t"></span><span>GW · 1914–1918</span></div>' +
      '<div class="gw-frame">' +
      '  <div class="gw-stage"></div>' +
      '  <div class="gw-grain"></div><div class="gw-scan"></div><div class="gw-vig"></div><div class="gw-flicker"></div>' +
      '  <div class="gw-bar top"></div><div class="gw-bar bot"></div>' +
      '  <div class="gw-subs"></div>' +
      '  <button class="gw-close" aria-label="Close">✕</button>' +
      '  <div class="gw-end"><p class="fin"></p><p class="note"></p><p class="srcs"></p><div class="row">' +
      '    <button class="re"></button><button class="cl"></button></div></div>' +
      '</div>' +
      '<div class="gw-ctrl">' +
      '  <button class="pv" title="Previous">⏮</button><button class="pp" title="Play/Pause">❚❚</button><button class="nx" title="Next">⏭</button>' +
      '  <div class="gw-dots"></div>' +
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
        (c.s ? '<p class="sub">' + c.s + "</p>" : "") + "</div></div>";
    } else {
      var b = BG[s.bg] || BG.skyline;
      var r = b(s.o || {});
      var cast = (s.cast || []).map(function (cst) {
        var type = cst[0], x = cst[1], sc = cst[2] || 1, flip = cst[3] ? -1 : 1;
        var gy = cst[4] != null ? cst[4] : r.ground;
        return '<g transform="translate(' + x + "," + gy + ") scale(" + (sc * flip) + "," + sc + ')">' + (SPRITES[type] || "") + "</g>";
      }).join("");
      var pan = { lr: "gw-pan-lr", rl: "gw-pan-rl", zi: "gw-pan-zi", zo: "gw-pan-zo" }[s.pan || "zi"];
      wrap.innerHTML =
        '<svg class="gw-scene ' + pan + '" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" style="animation-duration:' + (s._dur + 900) + 'ms">' +
        r.inner + cast + (r.over || "") + "</svg>";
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
    }
    stage.innerHTML = "";
    stage.appendChild(wrap);
    requestAnimationFrame(function () { requestAnimationFrame(function () { wrap.classList.add("on"); }); });
    markDot();
  }

  function showSub(sub) {
    var whoTxt = sub.who ? T(sub.who) + (sub.a ? " ⁘" : "") : "";
    subsBox.innerHTML =
      (whoTxt ? '<span class="who">' + whoTxt + "</span>" : "") +
      '<span class="line' + (sub.who ? "" : " narr") + '">' + (sub[lang()] || sub.en) + "</span>";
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
    /* film over → end overlay */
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
