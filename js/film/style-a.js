/* The Great War — film engine · figure style A, "dark deco cel"

   Loaded after actors.js, this replaces ACT.drawFigure. The cast become cels in the manner of
   early-1990s television animation (Bruce Timm's character design, Eric Radomski's lighting):

   - flat local colour for every part: cloth, skin, hair, leather, brass, steel, wood;
   - ONE hard-edged shadow shape per part, thrown away from the key light (two tones, no gradients);
   - a dark ink line round every part, and a rim of light on the lit edge in night, dusk and fire scenes;
   - geometric anatomy: a deep chest, tapered limbs, big hands, square jaws; simple readable profiles
     (heavy brow, eye, nose, mouth line) whose jaw flaps while the character's line is on screen and
     whose eyes blink now and then;
   - colour by nation and year (field grey, khaki, horizon blue, the French red trousers and kepi of
     1914, Ottoman khaki with kabalak, kalpak or fez, the black leather Pickelhaube with its brass
     spike), toned by the shot's mood so that night stays night.

   Speed: nothing allocates a canvas, gradient or pattern per frame. Colours are cached per actor and
   mood; the one sprite (a lamp's glow) is made once. Small figures drop detail in three steps. */
(function () {
  "use strict";
  var GW = window.GW;
  if (!GW || !GW.ACT || !GW.ACT._) return;
  var ACT = GW.ACT, LEN = ACT._.LEN, OLD = ACT.drawFigure, TAU = Math.PI * 2, PI = Math.PI;
  var sin = Math.sin, cos = Math.cos, hyp = Math.hypot, abs = Math.abs, max = Math.max, min = Math.min, atan2 = Math.atan2;

  /* ================= a reusable path buffer ================= */
  /* Each part is written once into PB, then replayed: to fill it, to clip to it, shifted toward or
     away from the light for its shadow and rim, and to ink it. */
  var PB = new Float64Array(8192), PN = 0;
  function S0() { PN = 0; }
  function mv(x, y) { PB[PN] = 0; PB[PN + 1] = x; PB[PN + 2] = y; PN += 3; }
  function ln(x, y) { PB[PN] = 1; PB[PN + 1] = x; PB[PN + 2] = y; PN += 3; }
  function qd(a, b, x, y) { PB[PN] = 2; PB[PN + 1] = a; PB[PN + 2] = b; PB[PN + 3] = x; PB[PN + 4] = y; PN += 5; }
  function cz() { PB[PN] = 3; PN += 1; }
  function el(cx, cy, rx, ry, ro, a0, a1) { PB[PN] = 4; PB[PN + 1] = cx; PB[PN + 2] = cy; PB[PN + 3] = rx; PB[PN + 4] = ry; PB[PN + 5] = ro; PB[PN + 6] = a0; PB[PN + 7] = a1; PN += 8; }
  function ov(cx, cy, rx, ry, ro) { el(cx, cy, rx, ry, ro || 0, 0, TAU); }
  function top(cx, cy, rx, ry) { el(cx, cy, rx, ry, 0, PI, TAU); } /* upper half of an ellipse, closed by its chord */
  function rc(x, y, w, h) { mv(x, y); ln(x + w, y); ln(x + w, y + h); ln(x, y + h); cz(); }
  function pl(p) { mv(p[0], p[1]); for (var i = 2; i < p.length; i += 2) ln(p[i], p[i + 1]); cz(); }
  function trace(g, ox, oy) {
    var i = 0;
    while (i < PN) {
      var c = PB[i];
      if (c === 1) { g.lineTo(PB[i + 1] + ox, PB[i + 2] + oy); i += 3; }
      else if (c === 2) { g.quadraticCurveTo(PB[i + 1] + ox, PB[i + 2] + oy, PB[i + 3] + ox, PB[i + 4] + oy); i += 5; }
      else if (c === 0) { g.moveTo(PB[i + 1] + ox, PB[i + 2] + oy); i += 3; }
      else if (c === 3) { g.closePath(); i += 1; }
      else {
        var cx = PB[i + 1] + ox, cy = PB[i + 2] + oy, rx = PB[i + 3], ry = PB[i + 4], ro = PB[i + 5], a0 = PB[i + 6];
        var ca = cos(a0), sa = sin(a0), cr = cos(ro), sr = sin(ro);
        g.moveTo(cx + rx * ca * cr - ry * sa * sr, cy + rx * ca * sr + ry * sa * cr);
        g.ellipse(cx, cy, rx, ry, ro, a0, PB[i + 7]); g.closePath(); i += 8;
      }
    }
  }

  /* ================= drawing state for the figure in hand ================= */
  var LX = 0.6, LY = -0.8;   /* unit vector toward the key light, in the current local frame */
  var RIM = null, RW = 1.4;  /* rim colour (null: none) and its width in local units */
  var LOD = 2, LWU = 1.5, SAV = 0, SMF = 1;
  var NOSH = 1, NORIM = 2, NOLINE = 4;

  /* One cel part: flat colour, one hard shadow shape away from the light, a rim on the lit edge, ink.
     The shadow is the part minus a copy of itself moved toward the light; the rim is the part minus a
     copy moved away from it. Both are filled inside a clip to the part. */
  function part(g, m, d, fl) {
    fl = fl | 0;
    g.beginPath(); trace(g, 0, 0); g.fillStyle = m.b; g.fill();
    var sh = d > 0 && LOD > 0 && !(fl & NOSH), rim = RIM !== null && LOD > 0 && !(fl & NORIM);
    if (sh || rim) {
      g.save(); g.clip();
      if (sh) { g.beginPath(); g.rect(-999, -999, 1998, 1998); trace(g, LX * d, LY * d); g.fillStyle = m.s; g.fill("evenodd"); }
      if (rim) { g.beginPath(); g.rect(-999, -999, 1998, 1998); trace(g, -LX * RW, -LY * RW); g.fillStyle = RIM; g.fill("evenodd"); }
      g.restore();
      if (!(fl & NOLINE)) { g.beginPath(); trace(g, 0, 0); }
    }
    if (!(fl & NOLINE)) g.stroke();
  }
  function flat(g, col) { g.beginPath(); trace(g, 0, 0); g.fillStyle = col; g.fill(); }
  function inked(g, col) { g.beginPath(); trace(g, 0, 0); g.fillStyle = col; g.fill(); g.stroke(); }
  /* an open stroke; k is the width as a fraction of the ink line */
  function line(g, col, k) {
    g.beginPath(); trace(g, 0, 0);
    var ow = g.lineWidth, os = g.strokeStyle;
    g.lineWidth = LWU * k; g.strokeStyle = col; g.stroke();
    g.lineWidth = ow; g.strokeStyle = os;
  }

  /* Enter a sub-frame (translate, rotate, uniform scale); the light vector follows it. */
  var FS = new Float64Array(512), FN = 0;
  function push(g, x, y, ang, sc) {
    g.save(); SAV++;
    FS[FN] = LX; FS[FN + 1] = LY; FS[FN + 2] = RW; FS[FN + 3] = LWU; FN += 4;
    g.translate(x, y);
    if (ang) { g.rotate(ang); var c = cos(ang), s = sin(ang), nx = LX * c + LY * s; LY = -LX * s + LY * c; LX = nx; }
    if (sc && sc !== 1) { g.scale(sc, sc); RW /= sc; LWU /= sc; g.lineWidth = LWU; }
  }
  function pop(g) { g.restore(); SAV--; FN -= 4; LX = FS[FN]; LY = FS[FN + 1]; RW = FS[FN + 2]; LWU = FS[FN + 3]; }

  /* ================= shapes ================= */
  /* A two-segment limb (shoulder-elbow-wrist or hip-knee-ankle) as ONE outline: a rounded root, an arc
     round the outside of the bend, a crease inside it, and a cut or rounded end. */
  function limb3(ax, ay, bx, by, cx, cy, wa, wb, wc, cap) {
    var ux = bx - ax, uy = by - ay, l = hyp(ux, uy) || 1; ux /= l; uy /= l;
    var vx = cx - bx, vy = cy - by, m = hyp(vx, vy) || 1; vx /= m; vy /= m;
    var n1x = -uy, n1y = ux, n2x = -vy, n2y = vx;
    var bend = vx * n1x + vy * n1y; /* > 0: the limb turns toward +n, so the + side is the inside */
    var dn = 1 + n1x * n2x + n1y * n2y, k = dn > 0.15 ? 1 / dn : 6.6;
    var mx = (n1x + n2x) * k, my = (n1y + n2y) * k, ml = hyp(mx, my);
    if (ml > 1.6) { mx *= 1.6 / ml; my *= 1.6 / ml; }
    mv(ax + n1x * wa, ay + n1y * wa);
    if (bend > 0.02) ln(bx + mx * wb, by + my * wb);
    else { ln(bx + n1x * wb, by + n1y * wb); qd(bx + mx * wb, by + my * wb, bx + n2x * wb, by + n2y * wb); }
    ln(cx + n2x * wc, cy + n2y * wc);
    if (cap) { qd(cx + (n2x + vx) * wc, cy + (n2y + vy) * wc, cx + vx * wc, cy + vy * wc); qd(cx + (vx - n2x) * wc, cy + (vy - n2y) * wc, cx - n2x * wc, cy - n2y * wc); }
    else ln(cx - n2x * wc, cy - n2y * wc);
    if (bend < -0.02) ln(bx - mx * wb, by - my * wb);
    else { ln(bx - n2x * wb, by - n2y * wb); qd(bx - mx * wb, by - my * wb, bx - n1x * wb, by - n1y * wb); }
    ln(ax - n1x * wa, ay - n1y * wa);
    qd(ax - (n1x + ux) * wa, ay - (n1y + uy) * wa, ax - ux * wa, ay - uy * wa);
    qd(ax + (n1x - ux) * wa, ay + (n1y - uy) * wa, ax + n1x * wa, ay + n1y * wa);
    cz();
  }
  /* A tapered band from a to b (half-widths wa, wb), optionally with round ends. */
  function band(ax, ay, bx, by, wa, wb, capA, capB) {
    var ux = bx - ax, uy = by - ay, l = hyp(ux, uy) || 1; ux /= l; uy /= l;
    var nx = -uy, ny = ux;
    mv(ax + nx * wa, ay + ny * wa); ln(bx + nx * wb, by + ny * wb);
    if (capB) { qd(bx + (nx + ux) * wb, by + (ny + uy) * wb, bx + ux * wb, by + uy * wb); qd(bx + (ux - nx) * wb, by + (uy - ny) * wb, bx - nx * wb, by - ny * wb); }
    else ln(bx - nx * wb, by - ny * wb);
    ln(ax - nx * wa, ay - ny * wa);
    if (capA) { qd(ax - (nx + ux) * wa, ay - (ny + uy) * wa, ax - ux * wa, ay - uy * wa); qd(ax + (nx - ux) * wa, ay + (ny - uy) * wa, ax + nx * wa, ay + ny * wa); }
    cz();
  }

  /* ================= colour ================= */
  function cl8(v) { return v < 0 ? 0 : v > 255 ? 255 : v | 0; }
  function rgb(c) { return "rgb(" + cl8(c[0]) + "," + cl8(c[1]) + "," + cl8(c[2]) + ")"; }
  function rgba(c, a) { return "rgba(" + cl8(c[0]) + "," + cl8(c[1]) + "," + cl8(c[2]) + "," + a + ")"; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function hx(c) { return Array.isArray(c) ? c : GW.hex(c); }
  function dark(c, t) { return mix(hx(c), [0, 0, 0], t); }
  /* Colours chosen for the old near-black silhouettes are very dark: lift them so a cel can show them. */
  function lift(c) {
    c = hx(c);
    var l = (max(c[0], c[1], c[2]) + min(c[0], c[1], c[2])) / 510;
    if (l >= 0.4) return c;
    var k = (0.15 + l * 0.66) / max(l, 0.04);
    return [c[0] * k + 6, c[1] * k + 6, c[2] * k + 6];
  }

  /* The key light per mood: its colour (multiplied into every local colour), exposure, the multiplier
     that turns a lit tone into its cel shadow, how far colours sink toward the scene's ink, and the
     strength of the rim. */
  var MOOD = {
    night:  { key: "#a3b8da", ex: 0.8, sh: [0.4, 0.45, 0.64], dk: 0.1, rim: 1 },
    dusk:   { key: "#f4b890", ex: 0.88, sh: [0.52, 0.35, 0.37], dk: 0.06, rim: 0.95 },
    dawn:   { key: "#f2c6a6", ex: 0.92, sh: [0.5, 0.41, 0.52], dk: 0.04, rim: 0.8 },
    day:    { key: "#f6eddb", ex: 1.0, sh: [0.56, 0.53, 0.56], dk: 0, rim: 0 },
    fire:   { key: "#f8b27c", ex: 0.9, sh: [0.5, 0.31, 0.27], dk: 0.06, rim: 1 },
    gas:    { key: "#d6dc9a", ex: 0.84, sh: [0.43, 0.48, 0.33], dk: 0.06, rim: 0.85 },
    snow:   { key: "#e9f0f7", ex: 0.98, sh: [0.5, 0.56, 0.68], dk: 0, rim: 0.35 },
    desert: { key: "#fde6bd", ex: 1.02, sh: [0.6, 0.47, 0.38], dk: 0, rim: 0.35 },
    storm:  { key: "#cad3d6", ex: 0.86, sh: [0.45, 0.5, 0.53], dk: 0.05, rim: 0.65 },
    amber:  { key: "#f9d6a6", ex: 0.97, sh: [0.55, 0.41, 0.33], dk: 0.02, rim: 0.65 }
  };

  /* Local colours of things that are the same on everyone. */
  var SHARED = {
    blackL: "#2c2623", brownL: "#734829", brass: "#d2aa55", gold: "#ddb862", steel: "#60656a", blade: "#b6babd",
    wood: "#8a542d", white: "#ede8db", paper: "#e9e0c7", red: "#af322b", mouth: "#4b1d1a", lips: "#a54f48",
    eyeW: "#f1ebdd", glass: "#27353b", sock: "#2e2d31", ribbon: "#1e1c1c", feather: "#ece6d6", scab: "#36322d",
    mask: "#706e4f", maskDe: "#4d4840", copper: "#a05e34", seatWood: "#5e3d26", crate: "#8a6a42", stone: "#77705f",
    lampF: "#3a3530", flagPole: "#6b4a2c"
  };

  /* Uniform colours (cel versions of the engine's ACT.UNI), by nation and period. */
  var NAT = {
    de: "#7b7f69", at: "#8796a6", at16: "#7e806c", fr14: "#34467e", fr: "#8ea3bc", uk: "#8e7d50", tr: "#998c5e",
    ru: "#8f8b63", us: "#78734c", it: "#7f8574", rs: "#807d63", bg: "#84805f", au: "#917d55", in: "#9b8859",
    be14: "#2f3752", be: "#8b8059", gr: "#8b8259", pt: "#727e8a", ro: "#83836b", jp: "#877c56", ie: "#65714f",
    me: "#7b795c", cz: "#847e5d", arab: "#d8cdb2"
  };
  var SKIN = ["#efc8a6", "#e6b893", "#dba57f", "#c99367", "#b27c52", "#8e5c3a", "#6f4428"];
  var HAIRS = ["#1e1813", "#2d2118", "#3d2b1c", "#4f3521", "#614126", "#282523"];
  /* the y of each brim in head units: the brim shades the eyes when the light is high */
  var BRIM = { peak: -7.4, cap: -7.6, brodie: -10.2, adrian: -8.4, stahl: -6.2, kepi: -7.2, bowler: -10.4, top: -10.2, boater: -10.2,
    campaign: -11.2, slouch: -10.2, womanhat: -12, flatcap: -8.4, kabalak: -6.8, pickel: -5.8, sailor: -10.4 };

  /* ================= costume: decided once per actor ================= */
  function spec(a, S) {
    var X = a.__celX;
    if (X) return X;
    var C = a.C, d = a.d || {}, k = a.k, side = C.side || d.side || "uk", yr = d.yr || 1916;
    var R = GW.rng((GW.hash((d.id || k) + "|" + side + "|" + Math.round(a.x0 || 0)) % 2147483646) + 1);
    var pick = function (arr) { return arr[(R() * arr.length) | 0]; };
    /* named people (speakers who are not anonymous voices) never get invented facial hair */
    var named = !!(d.id && GW.SPEAKERS && GW.SPEAKERS[d.id] && !/^(soldier|sentry|officer$|nurse$|witness|crowd|clerk$)/.test(d.id));
    var mil = /^(soldier|officer|pasha|kaiser|tsar|emperor)$/.test(k);
    X = a.__celX = { k: k, side: side, yr: yr, mil: mil };
    X.face = k === "woman" || k === "nurse" ? "f" : k === "child" ? "c" : "m";

    /* skin and hair */
    var si;
    if (side === "in") si = 5 + (R() < 0.5 ? 0 : 1);
    else if (k === "arab" || side === "arab" || k === "imam") si = 4 + (R() < 0.5 ? 0 : 1);
    else if (side === "tr" || k === "pasha" || k === "sultan") si = 2 + (R() < 0.5 ? 0 : 1);
    else if (/^(jp|it|gr|me|rs|bg|ro|pt)$/.test(side)) si = 1 + ((R() * 3) | 0);
    else si = pick([0, 1, 1, 2]);
    X.skin = SKIN[si];
    X.hair = k === "emperor" ? "#e6e2da" : k === "sultan" ? "#d4cfc6" : k === "pope" ? "#c4beb4" : k === "kaiser" ? "#75644f" :
      k === "tsar" ? "#5b3d27" : k === "lenin" ? "#6d4631" : (k === "imam" || k === "orthodox") ? pick(["#8f8a84", "#2a2420"]) :
      ((k === "diplomat" || k === "minister" || k === "admiral") && R() < 0.5) ? pick(["#8f8a84", "#a8a39b", "#6f6a64"]) :
      X.face === "f" ? pick(["#2c1f16", "#4a2e1c", "#6b3d22", "#9c7448", "#1c1714"]) :
      si >= 2 ? pick(["#16120e", "#211913", "#2a2019"]) : pick(HAIRS);
    X.hairStyle = k === "lenin" || k === "emperor" ? "bald" : X.face === "f" ? "long" : X.face === "c" ? "kid" : "short";
    X.mus = C.gasmask ? null : (C.mus || null);
    if (!X.mus && !C.gasmask && !named && X.face === "m" && /^(soldier|officer|civ|worker|clerk|sailor|arab)$/.test(k)) {
      var pr = { tr: 0.75, fr: 0.5, ru: 0.6, rs: 0.6, bg: 0.6, me: 0.6, it: 0.4, at: 0.45, de: 0.4, in: 0.6, gr: 0.5, ro: 0.5 }[side] || 0.3;
      if (k === "arab") pr = 0.75;
      if (R() < pr) X.mus = side === "in" || k === "arab" ? pick(["beard", "beard", "walrus"]) : (side === "ru" || side === "fr") ? pick(["walrus", "brush", "beard"]) : pick(["brush", "walrus", "brush"]);
    }

    /* coat, trousers */
    var uni;
    if (d.col) uni = lift(d.col);
    else switch (k) {
      case "soldier":
        uni = side === "fr" ? (yr < 1915 ? NAT.fr14 : NAT.fr) : side === "at" ? (yr < 1916 ? NAT.at : NAT.at16) : side === "be" ? (yr < 1915 ? NAT.be14 : NAT.be) : NAT[side] || NAT.uk; break;
      case "officer":
        uni = side === "fr" ? (yr < 1915 ? "#2d3550" : NAT.fr) : side === "at" ? (yr < 1916 ? NAT.at : NAT.at16) : side === "be" ? (yr < 1915 ? NAT.be14 : NAT.be) : NAT[side] || NAT.uk; break;
      case "pasha": uni = NAT.tr; break;
      case "kaiser": uni = NAT.de; break;
      case "emperor": uni = "#8a97a8"; break;
      case "tsar": uni = NAT.ru; break;
      case "sultan": case "diplomat": case "minister": case "lenin": uni = "#2e3037"; break;
      case "civ": uni = pick(["#3c3c42", "#4b4037", "#3b4251", "#56534d", "#5f5141"]); break;
      case "clerk": uni = pick(["#3b3c43", "#46413b", "#4c4c52"]); break;
      case "worker": uni = pick(["#5c4c3c", "#4e4b43", "#5b5149", "#4a4f55"]); break;
      case "woman": uni = pick(["#5c3137", "#31514b", "#4b4161", "#6b5141", "#3b4765", "#5b5b4b"]); break;
      case "nurse": uni = "#8c9db4"; break;
      case "sailor": uni = "#29334f"; break;
      case "admiral": uni = "#242d49"; break;
      case "arab": uni = "#ddd3ba"; break;
      case "imam": uni = "#e2dbc8"; break;
      case "child": uni = R() < 0.55 ? "#2f3b5c" : "#ddd8ca"; X.sailorSuit = true; break;
      case "pope": uni = "#ede7d9"; break;
      case "priest": case "orthodox": uni = "#29292f"; break;
      default: uni = C.col ? lift(C.col) : "#4a4a4a";
    }
    var legs;
    if (d.legs) legs = lift(d.legs);
    else if (C.legs) legs = C.legs === ACT.RED ? "#a9372c" : lift(C.legs);
    else if (k === "officer" && side === "fr" && yr < 1915) legs = "#a9372c";
    else if (k === "diplomat") legs = "#5d5d63";
    else if (k === "tsar") legs = "#343c4c";
    else if (k === "emperor") legs = "#2f3548";
    else if (k === "kaiser") legs = "#5e6153";
    else legs = uni;
    X.uni = uni; X.legs = legs;
    X.coat = C.coat || "great";
    /* nobody marches through the desert in a greatcoat */
    if (X.coat === "great" && k === "soldier" && S && S.moodName === "desert") X.coat = "officer";

    /* legs and feet */
    X.feet = (k === "woman" || k === "nurse") ? "lady" : k === "arab" ? "sandal" : mil ? "boot" : k === "child" ? "boot" : "shoe";
    X.shin = k === "soldier" ? (side === "ru" || (side === "de" && yr < 1917) ? "tall" : (side === "fr" && yr < 1915) ? "gaiter" : "puttee") :
      mil ? "tall" : k === "child" ? "sock" : null;
    X.breeches = (mil && k !== "soldier") || (k === "soldier" && side === "ru");
    X.shorts = k === "child";
    X.bootCol = (mil && k !== "soldier" && /^(uk|au|in|us|it|pt|gr)$/.test(side)) ? "#76492b" : (k === "child" ? "#3a2a20" : "#2c2622");
    X.putt = side === "fr" ? "#7f93ab" : rgbHex(dark(uni, 0.1));

    /* belts, straps, collars */
    var web = /^(uk|au|in|us|ie|pt)$/.test(side);
    X.belt = k === "soldier" ? (web ? "web" : "leather") : /^(officer|pasha|tsar|kaiser)$/.test(k) ? "sam" : k === "emperor" ? "sash" :
      (k === "arab" && C.rifle) ? "bandolier" : k === "pope" ? "fascia" : null;
    X.beltCol = X.belt === "web" ? "#a49d70" : X.belt === "sash" ? "#d2aa55" : X.belt === "fascia" ? "#ede8db" :
      (side === "de" || side === "at" || side === "be" || side === "it" || (side === "fr" && yr < 1915)) ? "#2c2622" : "#6e4528";
    X.collar = (mil || k === "admiral") && k !== "admiral" ? "stand" : /^(civ|clerk|diplomat|minister|sultan|lenin|admiral)$/.test(k) ? "shirt" :
      k === "worker" ? "open" : (k === "sailor" || X.sailorSuit) ? "sailor" : k === "woman" ? "blouse" : k === "nurse" ? "blouse" :
      (k === "priest" || k === "pope") ? "cleric" : null;
    X.tie = pick(["#3a2026", "#1e2230", "#2a2a2a", "#4a3a20"]);
    X.shirt = k === "worker" ? "#c9c0a8" : "#ede8db";
    X.buttons = mil || k === "admiral" ? (X.coat === "great" ? "double" : "single") : (k === "priest" ? "cassock" : (X.coat === "frock" || X.coat === "suit") ? "few" : null);
    X.pockets = mil && X.coat !== "great";
    X.btnCol = mil || k === "admiral" ? "#d2aa55" : "#1f1d1c";
    X.cuff = k === "admiral" ? "gold" : k === "nurse" ? "white" : null;

    /* the pack and its roll */
    X.packCol = side === "de" ? "#6f5139" : side === "fr" ? "#5b4a37" : web ? "#a49d70" : side === "tr" ? "#9a8e62" : "#8a8058";
    X.roll = /^(de|at|fr|ru|it|bg|rs|tr|ro|gr|me|cz)$/.test(side);
    X.rollCol = side === "fr" ? "#5f5a55" : side === "de" || side === "at" ? "#6f7262" : "#7a7262";

    /* cloaks: the kaiser's cape, the bisht over an Arab robe */
    X.cloak = k === "arab" || k === "imam";
    X.cloakCol = k === "imam" ? "#3c3a33" : pick(["#5e4430", "#3a2f26", "#6b5a40"]);
    X.capeCol = "#888b7d";

    /* the hat */
    var h = X.hat = C.hat || "bare", h1 = uni, h2 = null;
    switch (h) {
      case "pickel": h1 = "#26221f"; h2 = "#d2aa55"; break;
      case "stahl": h1 = side === "at" ? "#717466" : "#6b7064"; break;
      case "brodie": h1 = "#6c6947"; break;
      case "adrian":
        h1 = side === "fr" ? "#7f93aa" : side === "it" ? "#72786a" : side === "be" ? "#706d53" : (side === "ru" || side === "rs") ? "#6f7360" : side === "ro" ? "#75775f" : rgbHex(dark(uni, 0.12)); break;
      case "kepi":
        if (side === "fr" && (yr < 1915 || k !== "soldier")) { h1 = "#a3302a"; h2 = "#2b3456"; }
        else if (k === "emperor") { h1 = "#2e3448"; h2 = "#2e3448"; X.kepiGold = true; }
        else if (side === "be") { h1 = "#23283a"; h2 = "#23283a"; }
        else { h1 = uni; h2 = rgbHex(dark(uni, 0.22)); }
        if (k !== "soldier") X.kepiGold = true;
        break;
      case "peak":
        if (k === "admiral") { h1 = "#20273b"; h2 = "#16181e"; X.peakGold = true; }
        else { h1 = uni; h2 = side === "de" ? "#9a2c24" : rgbHex(dark(uni, 0.2)); }
        break;
      case "cap": h1 = uni; h2 = side === "de" ? "#9a2c24" : rgbHex(dark(uni, 0.2)); break;
      case "kabalak": h1 = "#a19363"; break;
      case "kalpak": h1 = k === "pasha" ? "#4a4540" : "#3c3732"; break;
      case "papakha": h1 = "#4b443b"; break;
      case "fez": h1 = "#a3272a"; h2 = "#1a1614"; break;
      case "top": h1 = "#222226"; break;
      case "bowler": h1 = pick(["#24221f", "#2e2924", "#3a3129"]); break;
      case "boater": h1 = "#d8c48c"; h2 = "#1e1c1c"; break;
      case "flatcap": h1 = pick(["#6b5e4b", "#5e5b56", "#4d4740", "#6a6255"]); break;
      case "slouch": h1 = "#8c7b52"; h2 = "#b7a679"; break;
      case "campaign": h1 = "#9a8456"; h2 = "#6a5a3a"; break;
      case "keffiyeh": h1 = "#ebe5d4"; h2 = "#1b1817"; X.checks = R() < 0.5; break;
      case "turban": h1 = k === "imam" ? "#efe9da" : side === "in" ? "#a49569" : pick(["#e8e0cc", "#a33a32", "#3a4a6a"]); h2 = k === "imam" ? "#9a2a28" : null; break;
      case "sailor": h1 = "#ece9e2"; h2 = "#1d2234"; break;
      case "nurse": h1 = "#f0ede6"; h2 = "#b32a26"; break;
      case "womanhat": h1 = pick(["#2a2426", "#3e2a36", "#2c3446", "#4a3a2c"]); h2 = pick(["#a8443a", "#d9cfb6", "#7a8a5a", "#5a6a8a"]); break;
      case "scarf": h1 = pick(["#6b2c29", "#3f4a5b", "#5b4735", "#2c2a28", "#5a5a3c"]); break;
      case "zucchetto": h1 = k === "pope" ? "#f0ebe0" : "#9c2a2a"; break;
      case "biretta": h1 = "#1f1f24"; h2 = "#1f1f24"; break;
      case "kalimavkion": h1 = "#1f1f24"; break;
    }
    X.h1 = h1; X.h2 = h2 || h1;
    X.hideHair = /^(keffiyeh|nurse|scarf|turban|kalimavkion)$/.test(h);
    X.noEar = /^(keffiyeh|nurse|scarf)$/.test(h);
    X.bundleCol = pick(["#8a7a5a", "#6a5a4a", "#7a4a3a", "#5a6a7a"]);
    return X;
  }
  function rgbHex(c) { return "#" + ((1 << 24) | (cl8(c[0]) << 16) | (cl8(c[1]) << 8) | cl8(c[2])).toString(16).slice(1); }

  /* ================= palette: costume colours toned by the mood, once per actor and shot ================= */
  function palette(a, S, X) {
    var P = S.P || GW.A.mood("night"), mood = S.moodName || "night", z = a.z || 1;
    var key = mood + "|" + P.ink + "|" + z;
    var c = a.__celP;
    if (c && c.key === key) return c;
    var Mo = MOOD[mood] || MOOD.night, kc = hx(Mo.key), ex = Mo.ex;
    var K0 = kc[0] / 255 * ex, K1 = kc[1] / 255 * ex, K2 = kc[2] / 255 * ex, SH = Mo.sh;
    var haze = z < 1 ? min(0.5, (1 - z) * 0.9) : 0, HZ = hx(P.fog || P.far || "#444444");
    var dk = Mo.dk || 0, INKC = hx(P.ink || "#000000");
    function mat(h) {
      var c0 = hx(h), lit = [c0[0] * K0, c0[1] * K1, c0[2] * K2];
      if (dk) lit = mix(lit, INKC, dk);
      var sh = [lit[0] * SH[0], lit[1] * SH[1], lit[2] * SH[2]];
      if (haze) { lit = mix(lit, HZ, haze); sh = mix(sh, HZ, haze * 0.8); }
      var far = mix(lit, sh, 0.38), farS = [sh[0] * 0.8, sh[1] * 0.8, sh[2] * 0.8];
      return { b: rgb(lit), s: rgb(sh), F: { b: rgb(far), s: rgb(farS) }, c: lit, cs: sh };
    }
    c = { key: key };
    c.uni = mat(X.uni); c.legs = mat(X.legs); c.skin = mat(X.skin); c.hair = mat(X.hair);
    c.h1 = mat(X.h1); c.h2 = mat(X.h2);
    c.belt = mat(X.beltCol); c.boot = mat(X.bootCol); c.putt = mat(X.putt); c.pack = mat(X.packCol); c.roll = mat(X.rollCol);
    c.cloak = mat(X.cloakCol); c.cape = mat(X.capeCol); c.tie = mat(X.tie); c.shirt = mat(X.shirt); c.btn = mat(X.btnCol);
    c.bundle = mat(X.bundleCol);
    for (var nm in SHARED) c[nm] = mat(SHARED[nm]);
    c.neck = { b: c.skin.s, s: rgb([c.skin.cs[0] * 0.78, c.skin.cs[1] * 0.78, c.skin.cs[2] * 0.78]) };
    c.ink = rgb(mix([7, 5, 4], INKC, 0.4));
    c.gsh = rgba(INKC, 0.5);
    if (Mo.rim > 0) {
      var rr = mix(hx(P.rim || "#ffffff"), [255, 255, 255], 0.12);
      c.rim = rgba(rr, min(1, 0.72 * Mo.rim)); c.rimT = rgba(rr, min(1, 0.95 * Mo.rim + 0.05));
    } else c.rim = c.rimT = null;
    c.glint = rgba([255, 250, 238], 0.8);
    c.sheen = rgba(mix(c.h1.c, [255, 255, 255], 0.45), 0.5);
    c.gloss = rgba(mix(hx(P.light || "#ffffff"), [255, 255, 255], 0.3), 0.45);
    c.flag = null;
    a.__celP = c;
    return c;
  }
  function flagMat(a, S, col) {
    var c = a.__celP;
    if (c.flag && c.flagKey === col) return c.flag;
    var Mo = MOOD[S.moodName] || MOOD.night, kc = hx(Mo.key), h = hx(col);
    var lit = [h[0] * kc[0] / 255 * Mo.ex, h[1] * kc[1] / 255 * Mo.ex, h[2] * kc[2] / 255 * Mo.ex];
    c.flagKey = col;
    return (c.flag = { b: rgb(lit), s: rgb([lit[0] * Mo.sh[0], lit[1] * Mo.sh[1], lit[2] * Mo.sh[2]]) });
  }

  /* ================= small timing helpers ================= */
  function h01(n) { n = n | 0; n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
  /* the jaw while talking: on twos (12 drawings a second), open on alternate drawings, with pauses */
  function flap(t, sd) {
    var q = Math.floor(t / 83.333), o = (sd * 977) | 0;
    if (h01(Math.floor(q / 6) * 31 + o) < 0.18) return 0;
    if (q % 2 === 0) return h01(q * 7 + o) < 0.3 ? 1.0 : 0;
    var v = h01(q * 13 + o);
    return v < 0.45 ? 1.2 : 2.3;
  }
  function blinkAt(t, sd) {
    var per = 2900 + ((sd * 1733) % 2400), ph = (t + sd * 7919) % per;
    return ph < 130;
  }

  /* ================= the head (local frame: centre 0,0, radius ≈ 11.5, facing +x) ================= */
  function headPath(fc, jy) {
    var j3 = jy * 0.3, j6 = jy * 0.6;
    if (fc === "f") {
      mv(-7, 7.5); qd(-12, 3.4, -11.6, -3.4); qd(-10.8, -11.6, -2.5, -12); qd(6.8, -12.2, 9.6, -6.2); ln(10.4, -3.0); ln(10.0, -1.4);
      ln(12.6, 2.6); qd(12.6, 3.8, 11.0, 4.0); ln(11.6, 5.8); ln(11.0, 7.0 + j3); ln(11.4, 8.2 + jy); qd(12, 10 + jy, 11.0, 11.8 + jy);
      qd(9.8, 13.2 + jy, 7.6, 13.0 + jy); ln(1.0, 11.0 + j6); qd(-2.0, 10.4, -2.6, 7.8); qd(-4.8, 8.2, -7, 7.5); cz();
    } else if (fc === "c") {
      mv(-7, 7.5); qd(-12.4, 3.6, -12, -3.6); qd(-11.2, -12, -2.5, -12.4); qd(7.2, -12.6, 10.0, -5.6); ln(10.6, -2.4); ln(10.2, -1.0);
      ln(12.4, 2.4); qd(12.4, 3.4, 10.8, 3.6); ln(11.2, 5.4); ln(10.6, 6.6 + j3); ln(11.0, 7.6 + jy); qd(11.6, 9.6 + jy, 10.0, 11.0 + jy);
      qd(8.4, 12.2 + jy, 6.0, 11.8 + jy); ln(0.6, 10.2 + j6); qd(-2.4, 9.6, -3.0, 7.4); qd(-5, 8, -7, 7.5); cz();
    } else {
      mv(-7.2, 7.5); qd(-12.2, 3.6, -11.8, -3.4); qd(-11, -11.8, -2.5, -12.2); qd(7.2, -12.4, 10.2, -6.2); ln(11.0, -3.2); ln(10.4, -1.6);
      ln(14.6, 3.4); qd(14.4, 4.6, 12.0, 4.7); ln(12.6, 6.3); ln(11.8, 7.4 + j3); ln(12.2, 8.6 + jy); qd(13.2, 10.2 + jy, 12.6, 12.0 + jy);
      qd(12.0, 13.8 + jy, 9.8, 13.8 + jy); ln(1.6, 12.4 + j6); qd(-1.6, 11.8, -2.4, 8.4); qd(-4.8, 8.6, -7.2, 7.5); cz();
    }
  }
  /* the skull and face: like part(), plus the shadow a brim throws over the eyes when the light is high */
  function headPart(g, m, d, brim) {
    g.beginPath(); trace(g, 0, 0); g.fillStyle = m.b; g.fill();
    if (LOD > 0) {
      g.save(); g.clip();
      g.beginPath(); g.rect(-999, -999, 1998, 1998); trace(g, LX * d, LY * d); g.fillStyle = m.s; g.fill("evenodd");
      if (brim != null) {
        var dep = 2.8 + 4.2 * max(0, -LY), sl = LX * 0.12;
        g.beginPath(); g.moveTo(-30, -40); g.lineTo(30, -40); g.lineTo(30, brim + dep - sl * 30); g.lineTo(-30, brim + dep + sl * 30); g.closePath(); g.fill();
      }
      if (RIM !== null) { g.beginPath(); g.rect(-999, -999, 1998, 1998); trace(g, -LX * RW, -LY * RW); g.fillStyle = RIM; g.fill("evenodd"); }
      g.restore();
      g.beginPath(); trace(g, 0, 0);
    }
    g.stroke();
  }
  function drawHair(g, X, pal) {
    var st = X.hairStyle;
    S0();
    if (st === "bald") {
      mv(-7.4, 7.4); qd(-12.6, 2.6, -12.0, -3.0); ln(-9.6, -2.8); qd(-8.4, 1.0, -5.2, 2.0); ln(-4.8, 7.6); cz(); part(g, pal.hair, 1.6);
      S0(); mv(-0.4, -3.2); ln(1.2, -2.8); ln(1.0, 2.0); ln(-0.6, 2.4); cz(); part(g, pal.hair, 0, NORIM);
      return;
    }
    if (st === "long") {
      mv(-7.6, 7.4); qd(-13.6, 2.6, -13.2, -5.0); qd(-12.4, -14.8, -2.0, -15.0); qd(9.0, -15.2, 11.6, -7.0); ln(9.6, -6.4); qd(4.6, -9.4, 1.4, -4.0);
      ln(1.0, 2.4); ln(-1.0, 3.0); qd(-3.0, -1.4, -5.0, 3.0); ln(-5.6, 7.6); cz();
      part(g, pal.hair, 3);
      S0(); ov(-11.8, -9.0, 5.0, 4.6, -0.3); part(g, pal.hair, 2);
      return;
    }
    if (st === "kid") {
      mv(-7.4, 7.2); qd(-12.9, 2.6, -12.4, -4.4); qd(-11.2, -13.2, -2.0, -13.4); qd(8.2, -13.6, 11.0, -6.4); ln(9.4, -4.4); ln(8.0, -5.6); ln(6.6, -4.2);
      ln(5.0, -5.4); qd(2.6, -4.6, 1.4, -2.4); ln(1.2, 1.8); ln(-0.8, 2.6); qd(-2.8, -1.6, -4.8, 2.8); ln(-5.2, 7.4); cz();
      part(g, pal.hair, 3);
      return;
    }
    mv(-7.4, 7.2); qd(-12.8, 2.6, -12.2, -4.2); qd(-11.0, -12.8, -2.4, -13.0); qd(7.2, -13.2, 10.6, -6.8); ln(9.0, -6.6); qd(4.0, -8.4, 1.6, -4.2);
    ln(1.4, 1.6); ln(-0.6, 2.4); qd(-2.6, -1.8, -4.8, 2.6); ln(-5.2, 7.4); cz();
    part(g, pal.hair, 3);
  }
  function features(g, a, t, X, pal, fc, jy) {
    var ink = pal.ink, blink = blinkAt(t, a.seed), big = fc !== "m";
    if (fc === "m") { S0(); pl([3.4, -4.7, 10.9, -4.5, 10.7, -3.0, 4.2, -3.3]); flat(g, ink); }
    else { S0(); mv(4.6, -4.5); qd(7.6, -6.3, 10.2, -4.5); line(g, ink, 0.55); }
    if (blink) { S0(); mv(5.9, -1.3); ln(9.1, -1.1); line(g, ink, 0.55); }
    else if (LOD > 1) {
      S0(); mv(5.9, -2.5); ln(9.4, -2.3); ln(8.8, big ? 0.0 : -0.4); qd(7.0, big ? 0.4 : -0.1, 5.9, -1.2); cz(); flat(g, pal.eyeW.b);
      S0(); ov(8.0, -1.3, big ? 1.05 : 0.85, big ? 1.4 : 1.15, 0); flat(g, ink);
      S0(); mv(5.6, -2.6); ln(9.5, -2.4); line(g, ink, big ? 0.6 : 0.5);
      if (fc === "f") { S0(); mv(9.3, -2.4); ln(10.7, -3.6); line(g, ink, 0.4); }
    } else { S0(); ov(7.8, -1.3, 0.95, 1.3, 0); flat(g, ink); }
    if (jy > 0.2) { S0(); pl(fc === "m" ? [12.4, 6.5, 9.6, 7.3 + jy * 0.4, 12.0, 8.4 + jy * 0.9] : [11.4, 6.0, 9.4, 7.0 + jy * 0.4, 11.2, 8.0 + jy * 0.9]); flat(g, pal.mouth.b); }
    if (fc === "f" && LOD > 1) { S0(); pl([11.6, 5.9, 10.2, 7.0 + jy * 0.3, 11.2, 8.2 + jy]); flat(g, pal.lips.b); }
    S0();
    if (fc === "m") { mv(11.8, 7.3 + jy * 0.2); ln(9.2, 7.6 + jy * 0.3); } else { mv(11.0, 6.9 + jy * 0.2); ln(9.2, 7.2 + jy * 0.3); }
    line(g, ink, 0.45);
    if (LOD > 1 && fc === "m") { S0(); mv(10.6, 4.8); qd(9.4, 6.2, 10.0, 8.2); line(g, pal.skin.s, 0.45); }
  }
  function drawMus(g, m, pal) {
    var H = pal.hair;
    S0();
    switch (m) {
      case "kaiser":
        mv(12.0, 4.8); qd(15.6, 5.6, 16.6, 0.6); ln(17.4, -2.0); ln(17.0, 1.8); qd(16.4, 7.0, 12.0, 6.6); cz(); part(g, H, 1, NORIM);
        S0(); mv(11.8, 5.0); qd(8.8, 6.4, 6.4, 4.8); qd(4.8, 3.4, 5.0, 0.6); ln(5.8, 1.0); qd(7.0, 3.8, 11.2, 4.6); cz(); part(g, H, 1, NORIM); break;
      case "walrus": mv(12.0, 4.6); qd(13.8, 5.0, 13.8, 8.9); ln(12.0, 9.3); qd(10.2, 7.6, 8.0, 8.4); ln(8.2, 6.0); qd(10, 4.6, 12.0, 4.6); cz(); part(g, H, 1.2, NORIM); break;
      case "brush": pl([9.8, 4.8, 12.6, 4.8, 12.8, 6.8, 9.8, 6.6]); part(g, H, 0.8, NORIM); break;
      case "beard":
        mv(-1.2, 3.8); ln(1.2, 2.0); qd(3.2, 6.6, 7.4, 7.8); ln(12.4, 8.0); qd(14.0, 9.6, 13.8, 12.2); qd(13.6, 16.4, 9.6, 17.6); qd(3.6, 18.0, -2.0, 12.6); cz(); part(g, H, 2.5);
        S0(); mv(12.0, 4.6); qd(13.4, 5.2, 13.2, 7.6); ln(9, 7.8); ln(8.6, 6.0); cz(); part(g, H, 1, NORIM); break;
      case "goatee":
        pl([9.6, 10.4, 13.2, 10.4, 12.6, 16.8, 9.8, 13.4]); part(g, H, 1);
        S0(); pl([9.6, 4.8, 12.6, 4.8, 12.6, 6.6, 9.6, 6.4]); part(g, H, 0.6, NORIM); break;
      case "mutton":
        mv(-1.6, 1.8); ln(1.6, 1.4); qd(4.4, 5.6, 8.6, 5.4); qd(12.8, 4.6, 14.6, 7.2); ln(13.4, 8.6); qd(9.6, 8.2, 6.4, 10.6); qd(1.2, 12.6, -1.8, 7.4); cz(); part(g, H, 2); break;
    }
  }
  /* fur texture for kalpak and papakha */
  function curls(g, pal, x0, x1, y0, y1) {
    S0();
    for (var y = y0; y < y1; y += 3.4) for (var x = x0 + ((y * 7) % 3); x < x1; x += 3.6) { mv(x, y); qd(x + 1.2, y - 1.6, x + 2.4, y); }
    line(g, pal.h1.s, 0.45);
  }
  function drawHat(g, X, pal, h) {
    var H1 = pal.h1, H2 = pal.h2, i;
    switch (h) {
      case "peak":
        S0(); mv(-11, -9.2); ln(-11.6, -13.6); qd(-12.4, -18.8, -4.4, -19.6); ln(9.6, -20.6); qd(15.4, -20.8, 13.8, -16.8); ln(11.2, -12.8); ln(10.8, -9.2); cz(); part(g, H1, 3.5);
        S0(); pl([-11.2, -9.0, 10.9, -9.0, 11.0, -13.0, -11.6, -13.2]); part(g, H2, 2, NORIM);
        S0(); mv(8.0, -10.0); qd(15.0, -10.6, 20.4, -7.0); ln(19.4, -5.4); qd(14.0, -7.4, 7.8, -7.4); cz(); part(g, pal.blackL, 1.2);
        if (LOD > 1) {
          S0(); ov(9.2, -15.6, 1.7, 2.0); part(g, X.peakGold ? pal.gold : pal.brass, 0.8, NORIM);
          if (X.peakGold) { S0(); mv(9.4, -8.6); qd(15, -9.2, 19.4, -6.6); line(g, pal.gold.b, 0.6); }
        }
        break;
      case "cap":
        S0(); mv(-11, -9.2); ln(-11.4, -13.4); qd(-11.6, -17.8, -3.4, -18.0); ln(7.4, -18.2); qd(12.4, -18.2, 11.4, -14.2); ln(10.9, -9.2); cz(); part(g, H1, 3.5);
        S0(); pl([-11.2, -9.0, 10.9, -9.0, 11.0, -12.4, -11.4, -12.6]); part(g, H2, 2, NORIM);
        S0(); mv(7.4, -9.8); qd(13.2, -10.2, 17.6, -7.4); ln(16.8, -6.0); qd(12.4, -7.6, 7.4, -7.6); cz(); part(g, pal.blackL, 1.2);
        if (LOD > 1) { S0(); ov(8.6, -14.8, 1.3, 1.5); part(g, pal.brass, 0.6, NORIM); }
        break;
      case "boater":
        S0(); pl([-10, -10.2, -10, -19.2, 10, -19.2, 10, -10.2]); part(g, H1, 3);
        S0(); pl([-10.2, -10.4, 10.2, -10.4, 10.2, -14.2, -10.2, -14.2]); part(g, H2, 1.5, NORIM);
        S0(); ov(0, -10.3, 19, 2.4); part(g, H1, 1.2);
        break;
      case "pickel":
        S0(); mv(-12.6, -7.8); ln(-18.6, -3.4); ln(-17.6, -2.0); ln(-9.6, -4.4); cz(); part(g, H1, 1.2);
        S0(); mv(8.0, -8.6); ln(19.8, -5.8); ln(19.0, -4.4); ln(8.0, -5.0); cz(); part(g, H1, 1.2);
        S0(); top(0, -8.4, 12.8, 11.6); part(g, H1, 4);
        S0(); pl([-4.4, -19.2, 4.4, -19.2, 3.4, -21.6, -3.4, -21.6]); part(g, pal.brass, 1, NORIM);
        S0(); pl([-2.4, -21.4, 0, -32.6, 2.4, -21.4]); part(g, pal.brass, 1.2);
        if (LOD > 0) { S0(); mv(6.0, -16.6); qd(12.8, -15.4, 11.4, -9.4); ln(6.4, -9.0); qd(4.0, -12.8, 6.0, -16.6); cz(); part(g, pal.brass, 1.2, NORIM); }
        if (LOD > 1) { S0(); mv(8.2, -8.4); ln(19.6, -5.6); line(g, pal.brass.b, 0.5); }
        break;
      case "stahl":
        S0(); mv(17.2, -5.2); qd(14.2, -6.6, 10.4, -6.4); ln(-7.6, -6.0); qd(-11.6, -4.6, -13.4, 2.8); ln(-16.2, 4.4); ln(-15.8, -3.4);
        qd(-15.4, -21.2, 0, -21.4); qd(12.8, -21.2, 14.4, -9.4); cz(); part(g, H1, 4.5);
        if (LOD > 0) { S0(); ov(-2.4, -11.8, 1.9, 1.9); part(g, H1, 0.8, NORIM); }
        break;
      case "brodie":
        S0(); top(0, -10.8, 10.6, 8.2); part(g, H1, 3.6);
        S0(); ov(0, -10.4, 19.4, 2.7, 0.04); part(g, H1, 1.4);
        break;
      case "adrian":
        S0(); ov(0, -8.4, 17.4, 2.5); part(g, H1, 1.2);
        S0(); top(0, -9.0, 12.2, 10.2); part(g, H1, 4);
        S0(); mv(-8.8, -16.4); qd(0, -24.6, 8.8, -16.4); ln(7.6, -15.4); qd(0, -21.4, -7.6, -15.4); cz(); part(g, H1, 1.2);
        if (LOD > 1) { S0(); ov(7.6, -12.8, 1.5, 1.9, 0.3); part(g, H1, 0, NORIM); }
        break;
      case "kepi":
        S0(); pl([-10, -8.2, -8.4, -25.6, 8.8, -23.8, 10.2, -8.2]); part(g, H1, 3.4);
        S0(); pl([-10.2, -8.0, 10.3, -8.0, 9.7, -14.6, -9.3, -15.2]); part(g, H2, 2, NORIM);
        S0(); mv(8.4, -9.0); ln(19.0, -7.6); ln(18.4, -6.0); ln(8.4, -6.4); cz(); part(g, pal.blackL, 1);
        if (LOD > 1 && X.kepiGold) { S0(); mv(-9.6, -13.6); ln(9.8, -13.0); mv(-9.0, -18.4); ln(9.2, -17.4); line(g, pal.gold.b, 0.6); }
        break;
      case "kabalak":
        S0(); top(0, -9.6, 13.2, 12.6); part(g, H1, 4);
        S0(); pl([-13.8, -6.4, 13.8, -6.4, 13.4, -11.4, -13.4, -11.4]); part(g, H1, 2);
        S0(); pl([-4, -21, 0, -25.2, 4, -21]); part(g, H1, 1);
        if (LOD > 1) { S0(); for (i = -2; i <= 2; i++) { mv(-9 + i * 4.6, -11.6); qd(-6 + i * 4.6, -17, i * 3.4, -20.4); } line(g, H1.s, 0.5); }
        break;
      case "kalpak":
        S0(); mv(-11.2, -8.6); ln(-12.6, -27.6); qd(0, -31.2, 12.4, -27.6); ln(11.2, -8.6); cz(); part(g, H1, 4);
        if (LOD > 1) curls(g, pal, -11, 10, -26, -10);
        break;
      case "papakha":
        S0(); mv(-13, -8.4); ln(-14.6, -31.6); qd(0, -35.4, 14.4, -31.6); ln(13, -8.4); cz(); part(g, H1, 4.5);
        if (LOD > 1) curls(g, pal, -13, 12, -30, -10);
        break;
      case "fez":
        S0(); pl([-9.4, -8.6, -7.2, -25.4, 7.2, -25.4, 9.4, -8.6]); part(g, H1, 3);
        S0(); mv(0, -25.4); qd(-6.6, -24.4, -9.6, -15.4); line(g, H2.b, 0.9);
        S0(); pl([-10.8, -16.6, -8.4, -16.2, -9.0, -11.4, -11.2, -12.0]); inked(g, H2.b);
        break;
      case "zucchetto":
        S0(); el(-2, -9.6, 8.4, 4.4, -0.1, PI, TAU); part(g, H1, 1.5);
        break;
      case "biretta":
        S0(); pl([-11, -8.6, -11, -19.6, 11, -19.6, 11, -8.6]); part(g, H1, 3);
        S0(); pl([-9, -19.4, -5, -25.6, -1, -19.4]); part(g, H1, 1);
        S0(); pl([1, -19.4, 5, -25.6, 9, -19.4]); part(g, H1, 1);
        S0(); ov(0, -23.2, 2.6, 2.6); part(g, H2, 0.8);
        break;
      case "kalimavkion":
        S0(); pl([-11, -8.6, -12, -29.6, 12, -29.6, 11, -8.6]); part(g, H1, 3.5);
        S0(); pl([-14.2, -29.2, 14.2, -29.2, 14.2, -32.2, -14.2, -32.2]); part(g, H1, 1);
        break;
      case "top":
        S0(); pl([-10, -10, -10.6, -38.4, 10.6, -38.4, 10, -10]); part(g, H1, 4);
        if (LOD > 0) { S0(); pl([-10.1, -10.2, 10.1, -10.2, 10.2, -14.6, -10.2, -14.6]); part(g, pal.ribbon, 1.5, NORIM); }
        if (LOD > 1) { S0(); pl([3.4, -15.4, 5.6, -15.4, 5.9, -37.6, 3.6, -37.6]); flat(g, pal.sheen); }
        S0(); ov(0, -10.4, 16.4, 2.6); part(g, H1, 1);
        break;
      case "bowler":
        S0(); top(0, -10.8, 11.2, 10.4); part(g, H1, 3.4);
        if (LOD > 0) { S0(); pl([-11.1, -10.6, 11.1, -10.6, 10.8, -13.2, -10.8, -13.2]); part(g, pal.ribbon, 1, NORIM); }
        S0(); mv(-16.4, -10.6); qd(-12, -8.2, 0, -9.4); qd(12, -8.2, 16.4, -10.6); qd(12, -11.8, 0, -11.2); qd(-12, -11.8, -16.4, -10.6); cz(); part(g, H1, 1);
        break;
      case "slouch":
        S0(); top(0, -12.8, 11.4, 8.4); part(g, H1, 3.4);
        S0(); pl([-11.2, -10.4, 11.2, -10.4, 11.0, -13.4, -11.0, -13.4]); part(g, H2, 1, NORIM);
        S0(); mv(-3, -11.8); ln(19.6, -11.0); ln(18.6, -8.8); ln(-3, -9.0); cz(); part(g, H1, 1.2);
        S0(); mv(-11.6, -10.6); ln(-14.4, -28.6); ln(-8.8, -27.6); ln(-5.8, -10.8); cz(); part(g, H1, 1.6);
        if (LOD > 1) { S0(); ov(-10.2, -21.4, 2.0, 2.4, -0.15); part(g, pal.brass, 0.6, NORIM); }
        break;
      case "campaign":
        S0(); pl([-9.2, -11.4, -5.2, -27.2, 0, -23.4, 5.2, -27.2, 9.2, -11.4]); part(g, H1, 3.4);
        if (LOD > 0) { S0(); pl([-9.2, -11.4, 9.2, -11.4, 9.0, -13.6, -9.0, -13.6]); part(g, H2, 1, NORIM); }
        S0(); ov(0, -11.4, 20.4, 2.8); part(g, H1, 1.2);
        break;
      case "keffiyeh":
        S0(); mv(-12.6, -13.8); qd(-3, -16.6, 9.2, -13.6); ln(11.8, -8.8); ln(7.0, -6.2); qd(4.4, 1.6, 5.0, 9.2); ln(5.6, 15.6); ln(3.2, 24.4);
        ln(-14.6, 26.4); qd(-19.2, 10, -15.8, -2.4); cz(); part(g, H1, 4.5);
        if (LOD > 1 && X.checks) { S0(); mv(-13, 4); qd(-6, -2, 4.4, 2); mv(-14, 14); qd(-6, 9, 4.8, 12); mv(-12, -6); qd(-3, -11, 8, -8); line(g, pal.red.b, 0.6); }
        S0(); mv(-12.6, -12.4); qd(-2, -15.6, 10.4, -11.6); line(g, H2.b, 1.7);
        if (LOD > 1) { S0(); mv(-12.6, -9.8); qd(-2, -12.8, 10.6, -9.0); line(g, H2.b, 1.2); }
        break;
      case "turban":
        S0(); top(0, -10.6, 14.2, 10.2); part(g, H1, 3.8);
        S0(); ov(1.2, -16.6, 11.8, 7.2, 0.1); part(g, H1, 3);
        if (LOD > 1) { S0(); mv(-10, -14); qd(-2, -21, 11, -18.6); mv(-12, -19); qd(0, -25, 10, -21.6); mv(-13, -9); qd(0, -16, 13.4, -12.4); line(g, H1.s, 0.5); }
        if (X.k === "imam") { S0(); el(1.6, -22.0, 5.6, 2.6, 0.1, PI, TAU); part(g, H2, 1); }
        break;
      case "sailor":
        S0(); pl([-11, -10.2, 11, -10.2, 11, -15.2, -11, -15.2]); part(g, H2, 1.6);
        S0(); ov(0, -15.6, 14.4, 4.2); part(g, H1, 1.6);
        if (LOD > 1) { S0(); pl([-10.6, -11, -15.0, -3.6, -13.2, -3.0, -9.4, -10.4]); part(g, H2, 0, NORIM); }
        break;
      case "flatcap":
        S0(); mv(-12.4, -9.4); qd(-13.6, -17.6, -2, -18.2); qd(9.8, -18.2, 13.4, -12.8); ln(19.4, -10.4); ln(18.8, -8.8); ln(6, -7.4); ln(-12.4, -8.6); cz(); part(g, H1, 3.4);
        if (LOD > 1) { S0(); mv(-10, -12.6); qd(2, -16.4, 13, -11.6); line(g, H1.s, 0.5); }
        break;
      case "nurse":
        S0(); mv(-12.4, -13.6); qd(-1, -16.4, 10.2, -13.2); ln(12.2, -8.2); ln(-5.2, -6.2); qd(-9.6, 2, -15.2, 13.6); ln(-21.6, 22.6); ln(-13.6, 24.2);
        qd(-14.4, 8, -13.8, -4); cz(); part(g, H1, 3.6);
        if (LOD > 0) { S0(); rc(3.0, -11.4, 4.8, 1.5); rc(4.65, -13.0, 1.5, 4.7); flat(g, H2.b); }
        break;
      case "womanhat":
        S0(); el(-1, -15.6, 10.2, 6.6, 0, PI, TAU); part(g, H1, 3);
        S0(); pl([-11, -12.6, 9, -12.6, 9, -15.6, -11, -15.6]); part(g, H2, 1, NORIM);
        S0(); ov(0, -12.2, 20.4, 3.4, -0.08); part(g, H1, 1.5);
        S0(); mv(-6, -18.6); qd(-14, -30, -3.6, -32.4); qd(-8, -27, -4.6, -19.4); cz(); part(g, pal.feather, 1, NORIM);
        break;
      case "scarf":
        S0(); pl([-15, 8, -14, -8, -7, -16, 3, -17, 10, -12, 12.5, -4, 8, -3, 6, 7, 9, 12, 3, 16, -7, 24, -17, 22]); part(g, H1, 4);
        if (LOD > 1) { S0(); mv(-8, -13); qd(-12, 2, -12, 16); mv(6, 8); ln(1, 15); line(g, H1.s, 0.5); }
        break;
      case "bare": case "bun": break;
      default:
        /* a hat this style does not know: the engine's own shape, in the hat's colour */
        if (ACT._.hat) { g.fillStyle = H1.b; ACT._.hat(g, h); }
    }
  }
  function drawMask(g, X, pal) {
    var de = X.side === "de" || X.side === "at";
    S0(); mv(3.6, -8.6); ln(12.6, -9.0); qd(16.4, -4.6, 16.8, 1.0); qd(16.8, 8.2, 14.2, 11.4); qd(9.8, 15.2, 3.6, 13.4); qd(0.8, 8, 1.6, 1); cz();
    part(g, de ? pal.maskDe : pal.mask, 3);
    S0(); ov(10.4, -2.6, 3.2, 3.4); part(g, pal.glass, 1, NORIM);
    if (LOD > 0) { S0(); mv(8.8, -4.6); qd(10.4, -5.6, 12.0, -4.4); line(g, pal.glint, 0.7); }
    if (de) { S0(); ov(15.6, 7.6, 3.8, 4.4, -0.5); part(g, pal.steel, 1.5); }
    else {
      S0(); mv(13.6, 10.6); qd(16.0, 22, 7.0, 30.5);
      line(g, pal.ink, 2.6); line(g, pal.mask.s, 1.6);
      if (LOD > 1) { S0(); for (var i = 1; i < 6; i++) { var u = i / 6, px = (1 - u) * (1 - u) * 13.6 + 2 * u * (1 - u) * 16 + u * u * 7, py = (1 - u) * (1 - u) * 10.6 + 2 * u * (1 - u) * 22 + u * u * 30.5; mv(px - 1.4, py); ln(px + 1.4, py); } line(g, pal.ink, 0.4); }
    }
  }
  function drawHead(g, a, t, X, pal, C, P, talk) {
    var fc = X.face, h = X.hat, jy = talk && !C.gasmask ? flap(t, a.seed) : 0;
    S0(); headPath(fc, jy);
    headPart(g, pal.skin, 5.2, LOD > 0 && BRIM[h] != null && !C.gasmask ? BRIM[h] : null);
    if (!X.hideHair) drawHair(g, X, pal);
    if (!X.noEar && LOD > 0) {
      S0(); ov(-1.5, 1.4, 2.5, 3.4, 0.12); part(g, pal.skin, 1.2, NORIM);
      if (LOD > 1) { S0(); mv(-0.6, -0.8); qd(-2.8, 0.4, -0.8, 3.4); line(g, pal.skin.s, 0.5); }
    }
    if (LOD > 0 && !C.gasmask) features(g, a, t, X, pal, fc, jy);
    if (X.mus && !C.gasmask) drawMus(g, X.mus, pal);
    if (C.glasses && !C.gasmask && LOD > 0) {
      S0(); ov(8.6, -1.4, 2.7, 2.6); line(g, pal.ink, 0.5);
      S0(); mv(5.9, -1.8); ln(-0.4, -0.6); line(g, pal.ink, 0.4);
      if (LOD > 1) { S0(); mv(7.6, -3.0); qd(8.8, -3.6, 9.8, -2.8); line(g, pal.glint, 0.45); }
    }
    if (C.gasmask) drawMask(g, X, pal);
    if (h !== "bare" && h !== "bun") drawHat(g, X, pal, h);
    if (C.binoc && P.binoc) {
      S0(); pl([7.4, -5.8, 19.4, -5.4, 19.4, 0.6, 7.4, 0.2]); part(g, pal.blackL, 1.4);
      S0(); pl([18.8, -6.4, 22.2, -6.4, 22.2, 1.2, 18.8, 1.2]); part(g, pal.blackL, 1);
      if (LOD > 1) { S0(); mv(20.4, -5.4); ln(20.4, 0.4); line(g, pal.glint, 0.5); }
    }
  }

  /* ================= limbs, hands, feet ================= */
  var LFa = new Float64Array(6), LBa = new Float64Array(6), AFa = new Float64Array(6), ABa = new Float64Array(6);
  function joint(o, x, y, J, l1, l2) {
    var a = J[0], k = J[1];
    o[0] = x; o[1] = y; o[2] = x + sin(a) * l1; o[3] = y + cos(a) * l1; o[4] = o[2] + sin(a + k) * l2; o[5] = o[3] + cos(a + k) * l2;
  }
  function handPath(kind) {
    if (LOD === 0) { ov(3.6, 0, 4.4, 3.8); return; }
    if (kind === 1) { /* a fist round something */
      mv(-0.8, 3.1); ln(-0.8, -3.3); ln(1.2, -3.6); qd(3.2, -6.6, 6.0, -5.2); ln(5.0, -3.8); qd(8.0, -3.8, 8.0, 0); qd(8.0, 3.7, 3.8, 3.6); cz();
    } else if (kind === 2) { /* pointing */
      mv(-0.8, 3.1); ln(-0.8, -3.3); ln(1.2, -3.5); qd(3.4, -6.8, 6.6, -5.0); ln(5.8, -3.4); ln(13.6, -2.6); qd(14.6, -1.6, 13.6, -0.8); ln(8.0, -0.6); qd(8.6, 3.4, 4.6, 3.5); cz();
    } else {
      mv(-0.8, 3.1); ln(-0.8, -3.3); ln(1.2, -3.5); qd(3.4, -6.8, 6.6, -5.0); ln(5.6, -3.7); qd(9.4, -3.7, 9.4, -0.2); qd(9.4, 3.5, 4.8, 3.5); cz();
    }
  }
  function drawArm(g, A, near, X, pal, kind) {
    var sm = SMF, um = near ? pal.uni : pal.uni.F, sk = near ? pal.skin : pal.skin.F;
    S0(); limb3(A[0], A[1], A[2], A[3], A[4], A[5], 5.7 * sm, 4.6 * sm, 3.9 * sm, false); part(g, um, 3.4);
    var ux = A[4] - A[2], uy = A[5] - A[3], l = hyp(ux, uy) || 1; ux /= l; uy /= l;
    if (LOD > 1 && X.cuff) {
      var nx = -uy * 4.2 * sm, ny = ux * 4.2 * sm, w = 3.4 * sm;
      S0(); mv(A[4] - ux * w + nx, A[5] - uy * w + ny); ln(A[4] - ux * w - nx, A[5] - uy * w - ny);
      if (X.cuff === "gold") { mv(A[4] - ux * w * 1.8 + nx, A[5] - uy * w * 1.8 + ny); ln(A[4] - ux * w * 1.8 - nx, A[5] - uy * w * 1.8 - ny); }
      line(g, X.cuff === "gold" ? pal.gold.b : pal.white.b, 0.8);
    }
    push(g, A[4], A[5], atan2(uy, ux), sm);
    S0(); handPath(kind); part(g, sk, 2.2);
    pop(g);
  }
  function footPath(kind) {
    switch (kind) {
      case "shoe": mv(-5.6, 3.2); ln(-5.8, -3.6); qd(-4.4, -5.6, -0.2, -5.4); ln(4.2, -5.0); qd(9.2, -2.6, 14.0, -1.8); qd(16.2, -1.0, 15.8, 1.8); ln(15.2, 3.2); cz(); break;
      case "lady": mv(-4.0, 3.2); ln(-4.6, -4.4); qd(-3.6, -6.0, 0, -5.8); ln(3.6, -5.2); qd(8.0, -2.6, 12.0, -1.6); qd(13.8, -0.6, 13.2, 1.8); ln(12.4, 3.2); ln(-0.8, 3.2); ln(-1.6, 0.8); ln(-3.0, 0.8); cz(); break;
      case "sandal": mv(-5.0, 3.0); ln(-5.2, -3.6); qd(-3.6, -5.6, 0.4, -5.2); qd(8.4, -2.4, 13.4, -0.8); qd(15.4, 0.4, 14.6, 2.4); ln(13.6, 3.0); cz(); break;
      default: mv(-6.0, 3.2); ln(-6.4, -4.6); qd(-6.0, -7.4, -2.0, -7.4); ln(4.0, -7.0); qd(7.4, -4.6, 11.8, -3.0); qd(16.2, -1.6, 16.2, 1.4); ln(15.6, 3.2); cz();
    }
  }
  function drawFoot(g, x, y, ang, near, X, pal) {
    push(g, x, y, ang, SMF);
    S0(); footPath(X.feet);
    if (X.feet === "sandal") {
      part(g, near ? pal.skin : pal.skin.F, 1.4);
      S0(); rc(-5.4, 1.8, 20.2, 1.6); flat(g, pal.brownL.s);
      if (LOD > 0) { S0(); mv(3.4, -4.4); ln(6.4, 1.8); line(g, pal.brownL.b, 0.8); }
    } else {
      part(g, near ? pal.boot : pal.boot.F, 1.6);
      if (LOD > 1) { S0(); mv(-5.8, 1.9); ln(15.8, 1.9); line(g, pal.ink, 0.4); }
    }
    pop(g);
  }
  function drawLeg(g, Lg, near, X, pal, sit, tilt) {
    var sm = SMF, mat = near ? pal.legs : pal.legs.F;
    var wa = (X.breeches ? 9.6 : 8.4) * sm, wb = (X.breeches ? 5.4 : 5.9) * sm, wc = 4.6 * sm;
    var kx = Lg[2], ky = Lg[3], ax = Lg[4], ay = Lg[5], ux = ax - kx, uy = ay - ky, l = hyp(ux, uy) || 1; ux /= l; uy /= l;
    if (X.shorts) {
      S0(); limb3(Lg[0], Lg[1], kx, ky, ax, ay, wa * 0.92, wb * 0.92, wc * 0.92, true); part(g, near ? pal.skin : pal.skin.F, 4);
      var tx = kx - Lg[0], ty = ky - Lg[1], tl = hyp(tx, ty) || 1;
      S0(); band(Lg[0], Lg[1], kx - tx / tl * 4 * sm, ky - ty / tl * 4 * sm, wa, wb + 1.2 * sm, true, false); part(g, near ? pal.uni : pal.uni.F, 4.4);
    } else {
      S0(); limb3(Lg[0], Lg[1], kx, ky, ax, ay, wa, wb, wc, true); part(g, mat, 5.2);
    }
    var sh = X.shin;
    if (sh === "tall") {
      S0(); band(kx + ux * 1.2 * sm, ky + uy * 1.2 * sm, ax + ux * 1.4 * sm, ay + uy * 1.4 * sm, 6.4 * sm, 5.0 * sm, false, false);
      part(g, near ? pal.boot : pal.boot.F, 2.6);
      if (near && LOD > 0) {
        var gx = LX * 2.6 * sm, gy = LY * 2.6 * sm;
        S0(); mv(kx + ux * 7 * sm + gx, ky + uy * 7 * sm + gy); ln(ax - ux * 9 * sm + gx * 0.8, ay - uy * 9 * sm + gy * 0.8); line(g, pal.gloss, 0.8);
      }
    } else if (sh === "puttee") {
      var p0x = kx + ux * 5 * sm, p0y = ky + uy * 5 * sm;
      S0(); band(p0x, p0y, ax, ay, 6.0 * sm, 4.9 * sm, false, false); part(g, near ? pal.putt : pal.putt.F, 2.6);
      if (LOD > 1) {
        var len = hyp(ax - p0x, ay - p0y), nx = -uy, ny = ux;
        S0();
        for (var i = 1; i < 5; i++) {
          var q = len * i / 5, cx = p0x + ux * q, cy = p0y + uy * q, w = (6.0 - 1.1 * i / 5) * sm;
          mv(cx + nx * w, cy + ny * w); ln(cx + ux * 3.2 * sm - nx * w, cy + uy * 3.2 * sm - ny * w);
        }
        line(g, near ? pal.putt.s : pal.putt.F.s, 0.5);
      }
    } else if (sh === "gaiter") {
      S0(); band(kx + ux * l * 0.45, ky + uy * l * 0.45, ax + ux * 1.4, ay + uy * 1.4, 5.8 * sm, 5.1 * sm, false, false); part(g, near ? pal.boot : pal.boot.F, 2);
    } else if (sh === "sock") {
      S0(); band(kx + ux * 9 * sm, ky + uy * 9 * sm, ax, ay, 5.0 * sm, 4.5 * sm, false, false); part(g, near ? pal.sock : pal.sock.F, 2);
    }
    drawFoot(g, ax, ay, sit ? 0 : tilt, near, X, pal);
  }

  /* ================= the coat: torso and skirt as one outline ================= */
  var GH = { x: 0, y: 0, sl: 0, cl: 1, sm: 1 };
  function tx(f, u) { return GH.x + (f * GH.cl + u * GH.sl) * GH.sm; }
  function ty(f, u) { return GH.y + (f * GH.sl - u * GH.cl) * GH.sm; }
  function TM(f, u) { mv(tx(f, u), ty(f, u)); }
  function TL(f, u) { ln(tx(f, u), ty(f, u)); }
  function TQ(a, b, f, u) { qd(tx(a, b), ty(a, b), tx(f, u), ty(f, u)); }
  function skirtPath(X, sit) {
    var c = X.coat, sm = GH.sm, hx0 = GH.x, hy0 = GH.y, kx, ky;
    if (sit) {
      kx = max(LFa[2], LBa[2]); ky = min(LFa[3], LBa[3]);
      if (c === "dress" || c === "robe") { TL(10.6, -2); ln(kx + 3 * sm, ky - 6.5 * sm); qd(kx + 10 * sm, ky - 2 * sm, kx + 8 * sm, -2.5); ln(hx0 - 12 * sm, -2.5); TL(-13, -4); }
      else if (c === "great" || c === "frock") {
        var hang = (c === "great" ? 18 : 8) * sm;
        TL(11.8, -2); ln(kx + 2 * sm, ky - 6.5 * sm); ln(kx + 6.5 * sm, ky + hang); ln(kx - 10 * sm, ky + hang + 2 * sm); ln(hx0 - 15 * sm, hy0 + 14 * sm); TL(-12.4, -2);
      } else if (c === "officer" || c === "suit") { TL(11.8, -2); ln(hx0 + 22 * sm, hy0 - 2.5 * sm); ln(hx0 + 21 * sm, hy0 + 6 * sm); ln(hx0 - 14 * sm, hy0 + 9 * sm); TL(-12.6, -4); }
      else { TL(10.6, 2); TQ(11.4, -2, 10.0, -4); TL(-11.2, -4); TQ(-12, 0, -11.2, 4); }
      return;
    }
    switch (c) {
      case "great": case "frock": {
        var hl = (c === "great" ? 58 : 47) * sm, fl = (c === "great" ? 10 : 7) * sm;
        var u1x = LFa[2] - LFa[0], u1y = LFa[3] - LFa[1], l1 = hyp(u1x, u1y) || 1, u2x = LBa[2] - LBa[0], u2y = LBa[3] - LBa[1], l2 = hyp(u2x, u2y) || 1;
        var p1x = hx0 + u1x / l1 * hl, p1y = hy0 + u1y / l1 * hl, p2x = hx0 + u2x / l2 * hl, p2y = hy0 + u2y / l2 * hl;
        var fx, fy, bx, by;
        if (p1x >= p2x) { fx = p1x; fy = p1y; bx = p2x; by = p2y; } else { fx = p2x; fy = p2y; bx = p1x; by = p1y; }
        TL(11.8, -2);
        ln(max(fx, tx(11.8, -2)) + fl, fy + 2 * sm);
        ln(min(bx, tx(-12.4, -2)) - fl - (c === "frock" ? 3 * sm : 0), by + (c === "frock" ? 6 : 2) * sm);
        TL(-12.4, -2);
        break;
      }
      case "officer": case "suit": TL(11.8, -4); TL(12.8, -19); TL(-13.4, -19); TL(-12.6, -4); break;
      case "dress": case "robe": {
        var ax = max(LFa[4], LBa[4]), bx2 = min(LFa[4], LBa[4]), hem = c === "dress" ? -2.6 : -1.4;
        TL(10.4, -4); qd(tx(16, -34), ty(16, -34), ax + 11 * sm, hem); ln(bx2 - 12 * sm, hem); qd(tx(-18, -34), ty(-18, -34), tx(-11.8, -4), ty(-11.8, -4));
        break;
      }
      default: TL(10.6, 2); TQ(11.4, -2, 10.0, -4); TL(-11.2, -4); TQ(-12, 0, -11.2, 4);
    }
  }
  function coatPath(X, sit) {
    if (X.face === "f") { TM(6.2, 55); TQ(12.2, 50, 13.0, 38); TQ(13.8, 28, 9.4, 16); TQ(8.6, 9, 9.0, 6); }
    else { TM(6.6, 56.6); TQ(13.0, 52, 13.8, 42); TQ(14.4, 32, 11.4, 20); TQ(10.4, 10, 10.6, 6); }
    skirtPath(X, sit);
    if (X.face === "f") { TL(-9.4, 6); TQ(-7.2, 16, -8.6, 26); TQ(-11.2, 36, -11.0, 47); TQ(-10.2, 56, -4.0, 58.6); }
    else { TL(-10.6, 6); TQ(-9.2, 16, -11.2, 28); TQ(-13.6, 38, -13.0, 48); TQ(-11.8, 57, -4.6, 59.6); }
    cz();
  }
  function drawCoat(g, X, pal, sit) {
    S0(); coatPath(X, sit); part(g, pal.uni, 8);
    if (LOD > 1 && !sit && (X.coat === "great" || X.coat === "frock")) {
      /* the centre vent at the back of the skirt */
      S0(); TM(-12, -6); ln((tx(-12, -6) + min(LFa[2], LBa[2])) / 2, ty(-12, -6) + 26 * GH.sm); line(g, pal.uni.s, 0.5);
    }
    if (X.k === "nurse") {
      var ax = max(LFa[4], LBa[4]);
      S0();
      if (sit) { mv(tx(2, -4), ty(2, -4)); ln(tx(11, -4), ty(11, -4)); ln(max(LFa[2], LBa[2]) + 6, min(LFa[3], LBa[3]) - 4); ln(max(LFa[2], LBa[2]) - 8, min(LFa[3], LBa[3]) - 6); cz(); }
      else { mv(tx(1.6, -5), ty(1.6, -5)); ln(tx(10.6, -5), ty(10.6, -5)); ln(ax + 8 * GH.sm, -6); ln(ax - 6 * GH.sm, -6); cz(); }
      part(g, pal.white, 3);
    }
  }
  /* things on the chest and waist, in the torso's frame (x forward, y down, hip at 0,0, adult units) */
  function details(g, X, pal, C) {
    var b = X.belt, i;
    if (X.k === "soldier" && LOD > 0 && C.pack !== false && (b === "web" || b === "leather")) { S0(); pl([0.6, -58.6, 3.4, -58.6, 9.6, -10.4, 6.8, -10.4]); part(g, pal.belt, 1, NORIM); }
    if (b === "sam" && LOD > 0) { S0(); pl([-3.6, -58.2, -0.2, -58.8, 10.8, -10, 7.4, -10]); part(g, pal.belt, 1, NORIM); }
    if (b === "bandolier") {
      S0(); pl([-4.6, -58, 0, -58.8, 11.6, -12, 7, -11]); part(g, pal.brownL, 1.2, NORIM);
      if (LOD > 1) { S0(); for (i = 0; i < 6; i++) { var u = 0.12 + i * 0.14, cx = -2.3 + u * 11.6, cy = -58.4 + u * 47; rc(cx - 0.7, cy - 1.2, 1.4, 2.4); } flat(g, pal.brass.b); }
    }
    if (b === "sash") { S0(); pl([-6, -57.6, -1, -58.8, 12.6, -12, 7.6, -8]); part(g, pal.belt, 1.4, NORIM); }
    if (b === "web" || b === "leather" || b === "sam" || b === "bandolier") {
      S0(); pl([-11.6, -5.2, 11.4, -5.2, 11.4, -10.6, -11.4, -10.8]); part(g, b === "bandolier" ? pal.brownL : pal.belt, 2, NORIM);
      if (LOD > 0) { S0(); rc(8.4, -10.2, 3.2, 4.6); part(g, pal.brass, 0.8, NORIM); }
      if (X.k === "soldier" && LOD > 0) {
        S0(); pl([5.6, -12.8, 13.8, -12.8, 13.6, -2.8, 5.6, -2.6]); part(g, pal.belt, 1.6, NORIM);
        if (LOD > 1) { S0(); mv(5.6, -9.6); ln(13.7, -9.8); line(g, pal.belt.s, 0.5); }
      }
    }
    if (b === "fascia") { S0(); pl([-11.4, -5.6, 11.2, -5.6, 11.2, -11.4, -11.2, -11.6]); part(g, pal.belt, 2, NORIM); S0(); pl([-11.6, -7, -9, -7, -10, 24, -13.4, 22]); part(g, pal.belt, 1, NORIM); }
    /* buttons */
    if (LOD > 1 && X.buttons) {
      var col = pal.btn.b;
      S0();
      if (X.buttons === "cassock") { for (i = 0; i < 9; i++) ov(11.4 - abs(i - 4) * 0.25, -14 - i * 4.6, 0.7, 0.7); }
      else if (X.buttons === "few") { ov(10.0, -18, 0.95, 0.95); ov(10.6, -25, 0.95, 0.95); ov(11.4, -32, 0.95, 0.95); }
      else {
        var B = [9.0, 14, 10.2, 24, 11.4, 34, 11.2, 44, 9.6, 52];
        for (i = 0; i < 10; i += 2) ov(B[i], -B[i + 1], 1.0, 1.0);
        if (X.buttons === "double") for (i = 2; i < 10; i += 2) ov(B[i] - 5.4, -B[i + 1], 0.95, 0.95);
      }
      inked(g, col);
    }
    if (LOD > 1 && X.pockets) {
      S0(); pl([2.0, -45.0, 9.6, -45.4, 9.2, -42.2, 5.6, -41.0, 2.2, -42.0]); part(g, pal.uni, 0.8, NORIM);
      S0(); ov(5.8, -42.6, 0.8, 0.8); inked(g, pal.btn.b);
    }
    /* the collar */
    var cl = X.collar;
    if (cl === "stand") { S0(); pl([-4.8, -59.4, 6.8, -56.6, 6.4, -63.6, -4.2, -65.2]); part(g, pal.uni, 1.4); }
    else if (cl === "shirt") {
      S0(); pl([6.0, -56.8, 12.6, -54.4, 13.6, -46, 11.2, -46.6]); part(g, pal.shirt, 0, NORIM);
      S0(); pl([-4.6, -59.6, 6.8, -56.8, 6.6, -63.2, -4.0, -65.0]); part(g, pal.shirt, 1, NORIM);
      S0(); pl([6.8, -57.4, 9.6, -56.0, 12.6, -46.6, 10.6, -47.0]); part(g, pal.tie, 0.6, NORIM);
    } else if (cl === "open") { S0(); pl([-4.4, -59.4, 6.6, -56.8, 6.4, -61.4, -4.0, -62.6]); part(g, pal.shirt, 1, NORIM); }
    else if (cl === "sailor") {
      S0(); pl([-4.6, -59.8, -15.2, -56.2, -14.2, -44.6, -6.6, -46.2, 2.6, -52.8, 7.2, -56.8]); part(g, X.sailorSuit && X.uni !== "#2f3b5c" ? pal.h2 : pal.uni, 1.4);
      if (LOD > 1) { S0(); mv(-13.4, -55.2); ln(-12.8, -46.2); ln(-6.8, -47.6); line(g, pal.white.b, 0.45); }
      S0(); pl([5.6, -56.6, 9.4, -54.6, 10.8, -46.6, 8.6, -47.4]); part(g, pal.ribbon, 0.6, NORIM);
    } else if (cl === "blouse") {
      S0(); pl([6.2, -55.0, 10.6, -52.6, 11.8, -45.4, 8.2, -48.2]); part(g, pal.white, 0.8, NORIM);
      S0(); pl([-4.0, -58.4, 6.4, -55.2, 6.4, -63.0, -3.6, -64.6]); part(g, pal.white, 1, NORIM);
    } else if (cl === "cleric") {
      S0(); pl([-4.6, -59.6, 6.8, -56.8, 6.6, -62.6, -4, -64.4]); part(g, X.k === "pope" ? pal.white : pal.ribbon, 1, NORIM);
      if (X.k !== "pope") { S0(); pl([5.0, -57.2, 6.9, -56.7, 6.7, -61.6, 4.8, -62.0]); flat(g, pal.white.b); }
    }
    if (X.k === "priest" || X.k === "orthodox" || X.k === "pope") {
      if (LOD > 0) { S0(); pl([9.6, -44, 11.0, -44, 11.0, -40.6, 13.0, -40.6, 13.0, -39.2, 11.0, -39.2, 11.0, -34, 9.6, -34, 9.6, -39.2, 7.6, -39.2, 7.6, -40.6, 9.6, -40.6]); part(g, X.k === "orthodox" ? pal.steel : pal.gold, 0.6, NORIM); }
    }
    if (C.medals && LOD > 0) {
      S0(); rc(3.0, -46.6, 2.2, 2.2); flat(g, pal.red.b);
      S0(); rc(5.2, -46.6, 2.2, 2.2); flat(g, pal.white.b);
      S0(); rc(7.4, -46.6, 2.2, 2.2); flat(g, pal.ribbon.b);
      if (LOD > 1) { S0(); ov(4.2, -41.6, 1.3, 1.3); ov(6.5, -41.4, 1.3, 1.3); ov(8.6, -41.6, 1.2, 1.2); inked(g, pal.brass.b); }
    }
    if (X.k === "nurse" && LOD > 0) {
      S0(); pl([1.6, -50.4, 12.6, -49.6, 11.6, -6.2, 1.2, -6.2]); part(g, pal.white, 2, NORIM);
      S0(); rc(4.0, -42.0, 6.0, 2.0); rc(6.0, -44.0, 2.0, 6.0); flat(g, pal.red.b);
    }
    if (C.gasmask && LOD > 0) {
      if (X.side === "de" || X.side === "at") { S0(); ov(9.2, -34, 4.6, 5.6); part(g, pal.steel, 1.6, NORIM); }
      else { S0(); pl([4.0, -45.2, 15.0, -44.4, 14.6, -30.4, 4.4, -31.0]); part(g, pal.pack, 2, NORIM); if (LOD > 1) { S0(); mv(4.1, -40.8); ln(14.9, -40.2); line(g, pal.pack.s, 0.5); } }
    }
  }
  function drawPack(g, X, pal) {
    S0(); mv(-24.4, -50); ln(-11, -51.4); ln(-10.4, -17.6); qd(-17.6, -15.4, -24.4, -17.6); cz(); part(g, pal.pack, 3.4);
    if (LOD > 0) { S0(); mv(-24.8, -50.2); ln(-10.8, -51.8); ln(-10.8, -40.6); qd(-17.8, -38.2, -24.8, -40.6); cz(); part(g, pal.pack, 2); }
    if (X.roll) { S0(); ov(-17.4, -53.8, 9.2, 4.2, -0.05); part(g, pal.roll, 2.4); }
    if (X.side === "fr" && LOD > 1) { S0(); rc(-21.6, -63.2, 8.4, 5.2); part(g, pal.steel, 1); }
  }
  function drawCape(g, pal, cloak) {
    S0();
    if (cloak) { mv(-3.6, -60); qd(-15.6, -58.4, -16.8, -46); ln(-21, 62); qd(-6, 66, 8, 62); ln(9.6, -40); qd(8.6, -54, 4, -57); cz(); part(g, pal.cloak, 6); }
    else { mv(-3.6, -60); qd(-15.4, -58.4, -16.8, -46); ln(-27, 42); qd(-10, 48, 7, 42); ln(4, -30); cz(); part(g, pal.cape, 6); }
  }
  function drawSword(g, hx0, hy0, pal) {
    var x0 = hx0 - 4, y0 = hy0 + 6, x1 = hx0 - 26, y1 = hy0 + 74;
    S0(); band(x0, y0, x1, y1, 1.9, 1.5, false, true); part(g, pal.scab, 1);
    if (LOD > 0) { S0(); band(x1 + 1.6, y1 - 5.0, x1, y1, 1.8, 1.5, false, true); part(g, pal.brass, 0, NORIM); }
    S0(); band(x0 + 3.4, y0 - 9.4, x0, y0 + 0.6, 1.2, 1.5, true, false); part(g, pal.brass, 0.6, NORIM);
  }

  /* ================= carried things ================= */
  /* a rifle from butt to muzzle: wooden stock, steel barrel, sling, and a bayonet when fixed */
  function drawRifle(g, bx, by, mx, my, near, pal, bay, sling) {
    var dx = mx - bx, dy = my - by, Lr = hyp(dx, dy) || 1, r = Lr / 118;
    push(g, bx, by, atan2(dy, dx), 1);
    var W = near ? pal.wood : pal.wood.F, St = near ? pal.steel : pal.steel.F;
    if (sling && LOD > 0) { S0(); mv(9 * r, 3.8); qd(40 * r, 12, 66 * r, 2.4); line(g, near ? pal.belt.s : pal.belt.F.s, 1.1); }
    S0(); mv(0, -3.4); ln(0.6, 4.6); qd(15 * r, 3.8, 30 * r, 2.4); ln(96 * r, 1.8); ln(96 * r, -1.8); ln(30 * r, -1.9); qd(15 * r, -2.4, 0, -3.4); cz(); part(g, W, 1.6);
    S0(); pl([30 * r, -3.2, 118 * r, -1.2, 118 * r, 0.7, 96 * r, 0.7, 96 * r, -1.7, 30 * r, -1.7]); part(g, St, 0.8, NORIM);
    if (LOD > 1) {
      S0(); pl([36 * r, 1.8, 43 * r, 1.8, 42.4 * r, 5.4, 36.6 * r, 5.4]); part(g, St, 0, NORIM);
      S0(); ov(40 * r, -4.4, 1.4, 1.4); part(g, St, 0, NORIM);
      S0(); rc(64 * r, -2.2, 1.6, 4.2); rc(92 * r, -2.2, 1.6, 4.2); flat(g, near ? pal.steel.s : pal.steel.F.s);
    }
    if (bay) {
      S0(); pl([116 * r, -0.9, 116 * r + 34, 0.1, 116 * r, 1.4]); part(g, pal.blade, 0.6);
      S0(); rc(112 * r, -1.8, 4.4, 3.6); part(g, St, 0, NORIM);
    }
    pop(g);
  }
  function drawFlag(g, a, S, x0, y0, pal, t) {
    var C = a.C;
    S0(); band(x0, y0 + 30, x0 + 4, y0 - 110, 1.6, 1.3, true, true); part(g, pal.flagPole, 0.8, NORIM);
    var fm = flagMat(a, S, C.flag), fx = x0 + 4, fy = y0 - 110, ft = t, q;
    S0(); mv(fx, fy);
    for (q = 0; q <= 6; q++) ln(fx + q * 11, fy + sin(ft * 0.006 + q * 0.9) * 4 * (q / 6));
    for (q = 6; q >= 0; q--) ln(fx + q * 11, fy + 38 + sin(ft * 0.006 + q * 0.9 + 0.5) * 4 * (q / 6));
    cz();
    g.beginPath(); trace(g, 0, 0); g.fillStyle = fm.b; g.fill();
    if (LOD > 0) {
      /* the folds that face away from the light are in shadow: one hard band per fold */
      g.save(); g.clip(); g.fillStyle = fm.s; g.beginPath();
      for (q = 0; q < 6; q++) {
        var slope = cos(ft * 0.006 + q * 0.9 + 0.45);
        if (slope * (LX > 0 ? 1 : -1) < 0) g.rect(fx + q * 11, fy - 10, 11, 60);
      }
      g.fill(); g.restore();
      g.beginPath(); trace(g, 0, 0);
    }
    g.stroke();
  }
  var GLOW = null;
  function glowSprite() {
    if (GLOW) return GLOW;
    var c = GW.mk(64, 64), x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,214,150,0.9)"); gr.addColorStop(0.3, "rgba(255,190,110,0.35)"); gr.addColorStop(1, "rgba(255,170,90,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return (GLOW = c);
  }
  function drawLamp(g, x, y, pal) {
    S0(); mv(x - 4, y + 2); qd(x, y - 4, x + 4, y + 2); line(g, pal.ink, 0.6);
    S0(); rc(x - 4.4, y + 3, 8.8, 2); part(g, pal.lampF, 0, NORIM);
    S0(); mv(x - 4, y + 5); qd(x - 6, y + 10.5, x - 4, y + 15); ln(x + 4, y + 15); qd(x + 6, y + 10.5, x + 4, y + 5); cz(); flat(g, "rgba(255,226,170,0.95)"); g.stroke();
    S0(); rc(x - 5, y + 15, 10, 2.6); part(g, pal.lampF, 0, NORIM);
    var o = g.globalCompositeOperation;
    g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.85;
    g.drawImage(glowSprite(), x - 30, y - 20, 60, 60);
    g.globalAlpha = 1; g.globalCompositeOperation = o;
  }

  /* ================= seats ================= */
  function drawSeat(g, k, sm, pal) {
    g.save(); SAV++;
    if (sm !== 1) g.scale(1, sm);
    if (k === "crate") {
      S0(); rc(-30, -42, 62, 42); part(g, pal.crate, 7);
      if (LOD > 0) {
        S0(); mv(-30, -28.6); ln(32, -28.6); mv(-30, -14.6); ln(32, -14.6); mv(-1, -42); ln(-1, 0); line(g, pal.crate.s, 0.7);
        if (LOD > 1) { S0(); ov(-26.6, -38.6, 0.8, 0.8); ov(28.6, -38.6, 0.8, 0.8); ov(-26.6, -3.6, 0.8, 0.8); ov(28.6, -3.6, 0.8, 0.8); flat(g, pal.ink); }
      }
    } else if (k === "rock") {
      S0(); pl([-36, 0, -32, -24, -18, -39, 6, -44, 26, -37, 37, -19, 40, 0]); part(g, pal.stone, 10);
      if (LOD > 1) { S0(); mv(-14, -36); ln(-8, -22); ln(-12, -8); mv(16, -38); ln(20, -24); line(g, pal.stone.s, 0.6); }
    } else if (k === "stool") {
      S0(); pl([-14, -40, -8, -40, -18, 0, -24, 0]); part(g, pal.seatWood, 1.5);
      S0(); pl([14, -40, 20, -40, 28, 0, 22, 0]); part(g, pal.seatWood, 1.5);
      S0(); rc(-18, -44, 40, 6); part(g, pal.seatWood, 2);
    } else {
      S0(); pl([-23, -42, -18, -42, -13, -112, -20, -114]); part(g, pal.seatWood, 1.5);
      S0(); rc(-21, -106, 10, 4); part(g, pal.seatWood, 1);
      S0(); rc(-19, -40, 5, 40); part(g, pal.seatWood, 1.5);
      S0(); rc(16, -40, 5, 40); part(g, pal.seatWood, 1.5);
      S0(); rc(-17, -17, 36, 3); part(g, pal.seatWood, 0.8, NORIM);
      S0(); rc(-20, -44, 42, 6); part(g, pal.seatWood, 2);
    }
    g.restore(); SAV--;
  }

  /* ================= poses ================= */
  /* a fallen figure goes limp: an arm flung back, a knee bent, the head lolling; what it held drops */
  function limp(P, fp) {
    function bl(a, b) { return [a[0] + (b[0] - a[0]) * fp, a[1] + (b[1] - a[1]) * fp]; }
    P.aF = bl(P.aF, [2.75, 0.35]); P.aB = bl(P.aB, [0.55, 0.85]);
    P.lF = bl(P.lF, [0.42, -0.85]); P.lB = bl(P.lB, [0.02, -0.1]);
    P.head = (P.head || 0) * (1 - fp) + 0.28 * fp; P.lean = (P.lean || 0) * (1 - fp);
    P.hy = (P.hy || 0) * (1 - fp); P.hx = (P.hx || 0) * (1 - fp); P.sit = false;
    if (fp > 0.35) { P.rifle = null; P.binoc = false; P.paper = false; P.pistol = false; P.carry = false; P.flagUp = false; }
  }

  /* ================= the figure ================= */
  function body(g, a, t, S, P, C, X, pal, talk) {
    var sm = C.small ? 0.72 : 1;
    SMF = sm;
    var hx0 = P.hx || 0, hy0 = (-86 + (P.hy || 0)) * sm, lean = P.lean || 0, sl = sin(lean), cl = cos(lean);
    var ts = LEN.torso * sm, sx = hx0 + sl * ts, sy = hy0 - cl * ts;
    var nkx = sx + sl * LEN.neck * sm, nky = sy - cl * LEN.neck * sm;
    var ha = lean + (P.head || 0), hr = C.small ? 0.88 : 1;
    var dx = nkx + sin(ha) * LEN.head * 0.92 * hr, dy = nky - cos(ha) * LEN.head * 0.92 * hr;
    GH.x = hx0; GH.y = hy0; GH.sl = sl; GH.cl = cl; GH.sm = sm;
    joint(LFa, hx0, hy0, P.lF, LEN.thigh * sm, LEN.shin * sm); joint(LBa, hx0, hy0, P.lB, LEN.thigh * sm, LEN.shin * sm);
    joint(AFa, sx, sy, P.aF, LEN.ua * sm, LEN.fa * sm); joint(ABa, sx, sy, P.aB, LEN.ua * sm, LEN.fa * sm);
    var robe = X.coat === "dress" || X.coat === "robe", sit = !!P.sit, tilt = P.footTilt || 0;
    var cur = a.act(t), act = cur && cur.act;
    var rifle = C.rifle && P.rifle ? P.rifle : null;

    /* 1 · behind the body */
    if (C.cape || X.cloak) { push(g, hx0, hy0, lean, sm); drawCape(g, pal, !C.cape); pop(g); }
    /* 2 · the far arm, and what it holds */
    drawArm(g, ABa, false, X, pal, rifle === "shoulder" || C.bag ? 1 : 0);
    if (C.bag) { S0(); rc(ABa[4] - 9 * sm, ABa[5] + 2 * sm, 18 * sm, 14 * sm); part(g, pal.brownL, 3); S0(); mv(ABa[4] - 4 * sm, ABa[5] + 2 * sm); qd(ABa[4], ABa[5] - 4 * sm, ABa[4] + 4 * sm, ABa[5] + 2 * sm); line(g, pal.ink, 0.8); }
    if (rifle === "shoulder") drawRifle(g, ABa[4] + 2.45, ABa[5] + 5.47, ABa[4] - 42.4, ABa[5] - 94.9, false, pal, false, true);
    /* 3 · the far leg */
    if (!robe) drawLeg(g, LBa, false, X, pal, sit, -tilt);
    else drawFoot(g, LBa[4], LBa[5], sit ? 0 : -tilt, false, X, pal);
    /* 4 · pack and sword */
    if (C.pack) { push(g, hx0, hy0, lean, sm); drawPack(g, X, pal); pop(g); }
    if (C.sword && !sit) drawSword(g, hx0, hy0, pal);
    /* 5 · the near leg */
    if (!robe) drawLeg(g, LFa, true, X, pal, sit, tilt);
    else drawFoot(g, LFa[4], LFa[5], sit ? 0 : tilt, true, X, pal);
    /* 6 · neck, coat, belt and chest */
    var hfx = cos(ha), hfy = sin(ha), hux = sin(ha), huy = -cos(ha);
    S0(); mv(sx - cl * 5.4 * sm, sy - sl * 5.4 * sm); ln(sx + cl * 5.8 * sm, sy + sl * 5.8 * sm);
    ln(dx - hux * 3 * hr + hfx * 5.8 * hr, dy - huy * 3 * hr + hfy * 5.8 * hr); ln(dx - hux * 3 * hr - hfx * 6.4 * hr, dy - huy * 3 * hr - hfy * 6.4 * hr); cz();
    part(g, pal.neck, 0, NORIM);
    drawCoat(g, X, pal, sit);
    push(g, hx0, hy0, lean, sm); details(g, X, pal, C); pop(g);
    /* 7 · the head */
    push(g, dx, dy, ha, hr); drawHead(g, a, t, X, pal, C, P, talk); pop(g);
    if (C.bundle) { S0(); ov(dx, dy - 22 * hr, 16, 9); part(g, pal.bundle, 4); if (LOD > 0) { S0(); mv(dx + 12, dy - 25 * hr); ln(dx + 18, dy - 30 * hr); ln(dx + 16, dy - 22 * hr); line(g, pal.ink, 0.7); } }
    /* 8 · held in front of the body */
    var hFx = AFa[4], hFy = AFa[5], grip = 0;
    if (rifle && rifle !== "shoulder") {
      var th, c0, s0;
      if (rifle === "ground") drawRifle(g, hx0 + 15, 2, hx0 + 17.5, -122, true, pal, false, true);
      else if (rifle === "port") { drawRifle(g, hFx + 29.3, hFy + 20.9, hFx - 65.1, hFy - 46.5, true, pal, false, true); grip = 1; }
      else {
        th = -PI / 2 + (rifle === "charge" ? 0.28 : 0) + (P.rifleTilt || 0); c0 = cos(th); s0 = sin(th);
        drawRifle(g, hFx + 40 * s0, hFy - 40 * c0, hFx - 78 * s0, hFy + 78 * c0, true, pal, rifle === "charge", true); grip = 1;
      }
    }
    if (C.cane) { S0(); band(hFx, hFy, hFx + 8, 0, 1.2, 1.0, true, true); part(g, pal.wood, 0.6, NORIM); grip = 1; }
    if (C.flag && P.flagUp !== false) { drawFlag(g, a, S, hFx, hFy, pal, P.t || t); grip = 1; }
    if (C.paper && P.paper) {
      push(g, hFx, hFy, P.paperAng || -0.3, 1);
      S0(); rc(-4, -18, 15, 20); part(g, pal.paper, 2.4);
      if (LOD > 1) { S0(); for (var i = 0; i < 5; i++) { mv(-1.6, -14.6 + i * 3.2); ln(8.6 - (i % 2) * 2.4, -14.6 + i * 3.2); } line(g, pal.paper.s, 0.45); }
      pop(g); grip = 1;
    }
    if (C.pistol && P.pistol) { push(g, hFx, hFy, P.pistolAng || 0, 1); S0(); pl([0, -4, 16, -4, 16, 0.6, 5, 0.6, 5, 7, 0, 7]); part(g, pal.steel, 1); pop(g); grip = 1; }
    if (C.shell && P.carry) {
      push(g, sx - 4, sy - 15, -0.3, 1);
      S0(); mv(-54, -12); ln(16, -12); qd(40, -10, 46, 0); qd(40, 10, 16, 12); ln(-54, 12); cz(); part(g, pal.brass, 7);
      if (LOD > 0) { S0(); rc(-46, -12, 6, 24); part(g, pal.copper, 1.2, NORIM); }
      pop(g); grip = 1;
    }
    if (C.binoc && P.binoc) grip = 1;
    /* 9 · the near arm */
    drawArm(g, AFa, true, X, pal, act === "point" && !grip ? 2 : grip);
    /* 10 · on top */
    if (C.epaul) { push(g, hx0, hy0, lean, sm); S0(); ov(0.6, -58.2, 7.6, 3.0); part(g, pal.gold, 1.2); if (LOD > 1) { S0(); for (var e = -5; e <= 6; e += 2.2) { mv(e, -56.2); ln(e - 0.3, -52.6); } line(g, pal.gold.s, 0.5); } pop(g); }
    if (C.lamp) drawLamp(g, hFx, hFy + 2, pal);
    if (C.camera) {
      var cx = 40, cy = -128;
      S0(); band(cx, cy + 12, cx - 16, 0, 1.4, 1.1, false, true); band(cx, cy + 12, cx + 20, 0, 1.4, 1.1, false, true); band(cx, cy + 12, cx + 3, 0, 1.4, 1.1, false, true); part(g, pal.wood, 0.6, NORIM);
      S0(); rc(cx - 12, cy - 12, 26, 24); part(g, pal.wood, 4);
      S0(); pl([cx + 14, cy - 8, cx + 26, cy - 5, cx + 26, cy + 5, cx + 14, cy + 8]); part(g, pal.blackL, 2);
      S0(); ov(cx + 26, cy, 2.6, 3.4); part(g, pal.brass, 0.8, NORIM);
    }
  }

  function drawCel(g, a, t, S) {
    var C = a.C, X = spec(a, S), P = ACT.pose(a, t, S);
    var x = a.xAt(t), y = a.y, f = a.face, small = !!C.small, s = a.s * (small ? 0.8 : 1);
    var rot = 0, fp = 0;
    if (a.fallT != null && t >= a.fallT) { fp = GW.ease.out(GW.seg(t, a.fallT, a.fallT + 650)); rot = -fp * PI / 2 * 0.98; }
    if (fp > 0) limp(P, fp);
    var pal = palette(a, S, X);
    /* on-screen size: picks the line weight and how much detail to draw */
    var E = s * 0.6;
    try { var m = g.getTransform(); E = Math.sqrt(abs(m.a * m.d - m.b * m.c)) * s; } catch (e) { }
    LOD = E < 0.3 ? 0 : E < 0.75 ? 1 : 2;
    LWU = min(max(1.5, 0.8 / E), 2.6 / E);
    RW = max(1.3, 0.9 / E);
    /* the key light, kept to the side so the cel shapes read */
    var Ls = S.lightDir ? S.lightDir(x, y - 90 * s) : [0.6, -0.8], lx = Ls[0], ly = Ls[1];
    if (ly > 0.25) ly = 0.25;
    if (abs(lx) < 0.5) lx = lx < 0 ? -0.5 : 0.5;
    var ll = hyp(lx, ly) || 1; lx /= ll; ly /= ll;
    var rr = -rot * f, cr = cos(rr), sr = sin(rr);
    LX = (lx * cr - ly * sr) * f; LY = lx * sr + ly * cr;
    FN = 0;
    var talk = !!a.talking;
    RIM = pal.rim ? ((talk || (S.flare || 0) > 0.05) ? pal.rimT : pal.rim) : null;
    /* a hard contact shadow on the ground, thrown away from the light */
    g.fillStyle = pal.gsh; g.beginPath();
    g.ellipse(x - lx * 7 * s - 80 * s * f * fp, y + 2.5 * s, (25 + 60 * fp) * s, (4.4 + 1.6 * fp) * s, 0, 0, TAU); g.fill();
    g.save(); SAV++;
    g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = pal.ink;
    if (fp > 0.35 && C.rifle && !small) {
      /* the dropped rifle lies on the ground beside the body */
      g.save(); SAV++; g.translate(x, y); g.scale(s * f, s); g.lineWidth = LWU;
      var oLX = LX, oLY = LY; LX = lx * f; LY = ly;
      drawRifle(g, -40, 3.5, -156, 1.5, true, pal, false, false);
      LX = oLX; LY = oLY;
      g.restore(); SAV--;
    }
    g.translate(x, y); if (rot) g.rotate(rot * f); g.scale(s * f, s);
    g.lineWidth = LWU;
    if (P.sit && a.seat && !rot) drawSeat(g, a.seat, small ? 0.72 : 1, pal);
    body(g, a, t, S, P, C, X, pal, talk);
    g.restore(); SAV--;
    return { x: x, y: y, s: s };
  }

  ACT.drawFigure = function (g, a, t, S) {
    SAV = 0;
    try { return drawCel(g, a, t, S); }
    catch (err) {
      while (SAV > 0) { g.restore(); SAV--; }
      if (GW.DEBUG && window.console) console.error("style-a figure failed", err);
      return OLD(g, a, t, S);
    }
  };
  ACT.STYLE = "dark-deco-cel";
})();
