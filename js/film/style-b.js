/* The Great War — film engine · figure style B, "comic cut-out"
   People as painted paper cut-outs, in the manner of a 1910s lithographic poster or a bande dessinée
   brought to life: flat colour planes for coat, trousers, puttees, skin and hat; one hard-edged shadow
   tone on the side away from the key light, with fine printed hatching in it; a thin warm rim where the
   light catches an edge; a brushy ink contour, heavier on the shadow side; simple faces (eyes, brows,
   nose, moustache) that read at small sizes.
   Load after js/film/actors.js. It replaces ACT.drawFigure and keeps ACT.pose, ACT.dress and the
   costumes; if anything goes wrong for one figure it falls back to the engine's own silhouette. */
(function () {
  "use strict";
  var GW = window.GW;
  if (!GW || !GW.ACT || !GW.ACT._ || !GW.ACT.pose) return;
  var ACT = GW.ACT, OLD = ACT.drawFigure, LEN = ACT._.LEN;
  var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, sqrt = Math.sqrt;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ================= colour ================= */
  function hx(c) { return GW.hex(c); }
  function c8(x) { return x < 0 ? 0 : x > 255 ? 255 : x | 0; }
  function cs(v) { return "rgb(" + c8(v[0]) + "," + c8(v[1]) + "," + c8(v[2]) + ")"; }
  function mx(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function nrm(c) { var m = max(c[0], c[1], c[2], 1); return [c[0] / m, c[1] / m, c[2] / m]; }
  function isHex(c) { return typeof c === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c); }

  /* ================= wobble and path builders ================= */
  /* A fixed table of offsets: every control point of every shape is nudged by a seeded amount, so the cut
     edges are a little irregular, like paper cut with scissors, and stay the same from frame to frame. */
  var JIT = new Float32Array(2048);
  (function () { var R = GW.rng(1914); for (var i = 0; i < JIT.length; i++) JIT[i] = R() * 2 - 1; })();
  var PX = new Float64Array(600), QX = new Float64Array(600), PN = 0;
  function begin() { PN = 0; }
  function pt(x, y) { if (PN >= 299) return; var i = PN * 2; PX[i] = x; PX[i + 1] = y; PN++; }
  /* Normalise the winding (so shapes in one Path2D always add up as a union) and apply the wobble. */
  function prep(seed, amp) {
    var n = PN, area = 0, i, j;
    for (i = 0; i < n; i++) { j = i + 1 === n ? 0 : i + 1; area += PX[i * 2] * PX[j * 2 + 1] - PX[j * 2] * PX[i * 2 + 1]; }
    var rev = area < 0;
    for (i = 0; i < n; i++) {
      var k = rev ? n - 1 - i : i, jj = (seed + k * 7) & 2047;
      QX[i * 2] = PX[k * 2] + JIT[jj] * amp;
      QX[i * 2 + 1] = PX[k * 2 + 1] + JIT[(jj + 1013) & 2047] * amp;
    }
    return n;
  }
  /* Closed smooth shape: a quadratic spline through the mid-points of the control polygon.
     A repeated control point makes a corner. */
  function smooth(seed, amp, P) {
    P = P || new Path2D();
    var n = prep(seed, amp);
    if (n < 3) return P;
    var l = (n - 1) * 2;
    P.moveTo((QX[l] + QX[0]) * 0.5, (QX[l + 1] + QX[1]) * 0.5);
    for (var i = 0; i < n; i++) {
      var a = i * 2, b = (i + 1 === n ? 0 : i + 1) * 2;
      P.quadraticCurveTo(QX[a], QX[a + 1], (QX[a] + QX[b]) * 0.5, (QX[a + 1] + QX[b + 1]) * 0.5);
    }
    P.closePath();
    return P;
  }
  function sharp(seed, amp, P) {
    P = P || new Path2D();
    var n = prep(seed, amp);
    if (n < 2) return P;
    P.moveTo(QX[0], QX[1]);
    for (var i = 1; i < n; i++) P.lineTo(QX[i * 2], QX[i * 2 + 1]);
    P.closePath();
    return P;
  }
  function polyArr(arr, seed, amp, P, smoothIt) { begin(); for (var i = 0; i < arr.length; i += 2) pt(arr[i], arr[i + 1]); return smoothIt ? smooth(seed, amp, P) : sharp(seed, amp, P); }
  /* Native ellipses and domes (clockwise, the same winding as the normalised shapes). */
  function ell(P, cx, cy, rx, ry, r) {
    P = P || new Path2D(); r = r || 0;
    P.moveTo(cx + rx * cos(r), cy + rx * sin(r)); P.ellipse(cx, cy, rx, ry, r, 0, TAU); P.closePath();
    return P;
  }
  function dome(P, cx, cy, rx, ry, r) {
    P = P || new Path2D(); r = r || 0;
    P.moveTo(cx - rx * cos(r), cy - rx * sin(r)); P.ellipse(cx, cy, rx, ry, r, PI, TAU); P.closePath();
    return P;
  }
  /* A tapered capsule from A (radius ra) to B (radius rb), as eight control points. */
  function capsule(ax, ay, ra, bx, by, rb) {
    var dx = bx - ax, dy = by - ay, l = sqrt(dx * dx + dy * dy);
    if (l < 1e-3) { dx = 0; dy = 1; } else { dx /= l; dy /= l; }
    var nx = -dy, ny = dx;
    pt(ax + nx * ra, ay + ny * ra);
    pt((ax + bx) * 0.5 + nx * (ra + rb) * 0.53, (ay + by) * 0.5 + ny * (ra + rb) * 0.53);
    pt(bx + nx * rb, by + ny * rb);
    pt(bx + (nx + dx * 0.9) * rb, by + (ny + dy * 0.9) * rb);
    pt(bx + (dx * 0.9 - nx) * rb, by + (dy * 0.9 - ny) * rb);
    pt(bx - nx * rb, by - ny * rb);
    pt((ax + bx) * 0.5 - nx * (ra + rb) * 0.5, (ay + by) * 0.5 - ny * (ra + rb) * 0.5);
    pt(ax - nx * ra, ay - ny * ra);
    pt(ax - (nx + dx * 0.9) * ra, ay - (ny + dy * 0.9) * ra);
    pt(ax + (nx - dx * 0.9) * ra, ay + (ny - dy * 0.9) * ra);
  }
  /* Points of a shape given in a local frame (origin o, x axis along unit d, y axis along n = rot90(d)). */
  function ptsFrame(arr, ox, oy, dx, dy, k) {
    var nx = -dy, ny = dx;
    for (var i = 0; i < arr.length; i += 2) pt(ox + (dx * arr[i] + nx * arr[i + 1]) * k, oy + (dy * arr[i] + ny * arr[i + 1]) * k);
  }

  /* ================= costume palettes (1910s poster colours) ================= */
  var NAT = {
    de: { coat: "#7c8670", legs: "#6b7262", helm: "#5c6556", band: "#a3392d", boot: "jack", belt: "#2e231b", web: "#2e231b", metal: "#a9a796", cover: "#8a8a70" },
    at: { coat: "#8794a6", legs: "#79859a", helm: "#6b727c", band: "#8794a6", putt: "#75808f", belt: "#3a2a1e", web: "#3a2a1e" },
    fr14: { coat: "#2e3e7a", legs: "#ad3329", helm: "#ad3329", band: "#2e3e7a", putt: "#3b2b20", belt: "#3a2a1e", web: "#3a2a1e" },
    fr: { coat: "#8ea3c1", legs: "#8095b3", helm: "#7487a4", band: "#2e3e7a", putt: "#7c8fab", belt: "#5a3c26", web: "#5a3c26" },
    uk: { coat: "#8e7a4b", legs: "#847044", helm: "#6e6b47", band: "#7a6840", putt: "#7b6940", belt: "#a49668", web: "#a49668" },
    au: { coat: "#8c7a4f", legs: "#816f46", helm: "#806d49", band: "#6b5a3b", putt: "#7a6844", belt: "#5a3c26", web: "#5a3c26" },
    tr: { coat: "#8e8156", legs: "#84794f", helm: "#8a7c52", band: "#766a45", putt: "#7c7049", belt: "#4a3424", web: "#4a3424" },
    ru: { coat: "#9b9467", legs: "#5e6449", helm: "#7f7c58", band: "#7f7c58", boot: "jack", belt: "#4a3424", web: "#4a3424" },
    us: { coat: "#74713f", legs: "#6a6740", helm: "#605e3b", band: "#5f5d3a", putt: "#6c6541", belt: "#9a8e62", web: "#9a8e62" },
    it: { coat: "#7d8670", legs: "#727a66", helm: "#6b735f", band: "#6b735f", putt: "#6f775f", belt: "#4a3424", web: "#4a3424" },
    rs: { coat: "#7a7960", legs: "#6e6d56", helm: "#6e6d56", band: "#6a6950", putt: "#6f6c55" },
    bg: { coat: "#77765c", legs: "#6c6b53", helm: "#6c6b53", band: "#9a3a2c", putt: "#6c6a52" },
    in: { coat: "#8e7b4e", legs: "#847147", helm: "#9c8c5e", band: "#7a6840", putt: "#7b6940", belt: "#a49668", web: "#a49668" },
    be: { coat: "#2f3a5a", legs: "#3a4664", helm: "#22283a", band: "#ad3329", putt: "#2b2b2b", belt: "#2a2018", web: "#e4ddcb" },
    be15: { coat: "#7c7854", legs: "#727050", helm: "#6f6b4c", band: "#6a664a", putt: "#6f6c4c" },
    gr: { coat: "#7b7954", legs: "#71704e", helm: "#6b6a4a", band: "#6a684a", putt: "#6e6c4c" },
    pt: { coat: "#6b7683", legs: "#636d79", helm: "#5d6157", band: "#5d6670", putt: "#5e6873" },
    ro: { coat: "#79796a", legs: "#6f6f61", helm: "#6d6f63", band: "#6a6a5c", putt: "#6c6c5e" },
    jp: { coat: "#6d6a4e", legs: "#646249", helm: "#625f47", band: "#a3392d", putt: "#646249" },
    ie: { coat: "#5a6545", legs: "#535d40", helm: "#4e573c", band: "#4e573c", putt: "#4e573c" },
    me: { coat: "#6a6655", legs: "#625e4e", helm: "#5e5a4a", band: "#a3392d", putt: "#5e5a4a" },
    cz: { coat: "#79795b", legs: "#6f6f53", helm: "#6b6b50", band: "#6a6a50", putt: "#6c6c51" }
  };
  (function () {
    for (var k in NAT) {
      var N = NAT[k];
      if (!N.putt && N.boot !== "jack") N.putt = N.legs;
      N.boot = N.boot || "boot"; N.belt = N.belt || "#4a3424"; N.web = N.web || N.belt; N.metal = N.metal || "#c9a24a";
    }
  })();
  var SKIN = ["#f0c6a4", "#e9b690", "#dfa47e", "#d0926a", "#be7f59", "#a66b47", "#8b5739", "#704530"];
  var HAIR = ["#1d1511", "#2d1f17", "#42291b", "#5b3a22", "#79502f", "#9a7247", "#aca69c", "#e4ded2"];
  var SUITS = ["#4a3f35", "#3e434a", "#2e3446", "#57503f", "#3b3530", "#45402f"];
  var DRESSES = ["#5e2c3a", "#2f4b3e", "#2c3a5c", "#6b3a2a", "#4a3a5a", "#2e2a2c", "#5a4a30"];
  var TIES = ["#7a2a24", "#2a3450", "#2e4a34", "#1e1c1c", "#5a2a40"];
  var WHATS = ["#1e1a20", "#4a2232", "#d6c08a", "#2a3352", "#3a4a3a", "#5a3a2a"];
  var SCARF = ["#7a3a2a", "#3a4a6a", "#5a5a3a", "#8a6a3a", "#5a3a4a", "#4a5a5a"];
  var CHILD = ["#2e3a5c", "#5a4636", "#4a5a3a", "#6a3a2a"];
  var GOLD = "#d2ab52", BRASS = "#c9a24a", STEEL = "#8c9094", WOOD = "#6c4528", BLACK = "#1c1a19", WHITE = "#ece7dc", PAPER = "#ede3c8";

  function pick(R, arr) { return arr[(R() * arr.length) | 0]; }
  function skinFor(side, k, R) {
    var lo = 0, hi = 4;
    if (side === "tr" || k === "pasha" || k === "sultan") { lo = 2; hi = 5; }
    if (side === "me" || side === "rs" || side === "bg" || side === "gr" || side === "ro" || side === "it" || side === "pt") { lo = 1; hi = 5; }
    if (side === "arab" || k === "arab" || k === "imam") { lo = 3; hi = 7; }
    if (side === "in") { lo = 4; hi = 8; }
    return SKIN[lo + ((R() * (hi - lo)) | 0)];
  }

  /* Everything about one person's look, worked out once per actor. */
  function makeLook(a) {
    var C = a.C, d = a.d || {}, k = a.k, side = C.side || d.side || "uk", yr = d.yr || 1916;
    var R = GW.rng(GW.hash((d.id || k) + ":" + side + ":" + (d.x || 0)) + 11);
    var uniKey = null;
    for (var u in ACT.UNI) if (ACT.UNI[u] === C.col) { uniKey = u; break; }
    var nk = side;
    if (side === "fr" && yr < 1915) nk = "fr14";
    if (side === "be" && yr >= 1915) nk = "be15";
    var N = NAT[nk] || NAT[side] || NAT.uk;
    var K = { k: k, side: side, yr: yr, N: N, coatT: C.coat || "great", hat: C.hat || "bare", seed: ((a.seed || 0) * 977) | 0 };
    var custom = !!d.col && isHex(d.col);
    var mil = k === "soldier" || k === "officer";
    K.coat = custom ? d.col : N.coat;
    K.legs = N.legs; K.boot = "boot"; K.putt = null; K.belt = null; K.web = null; K.metal = BRASS;
    K.shirt = null; K.tie = null; K.collar = null; K.trim = null; K.skirt2 = null; K.cloak = null; K.cape = null;
    K.skin = skinFor(side, k, R);
    var hi = (R() * 6) | 0;
    K.hair = HAIR[hi];
    K.mus = C.mus || null;
    K.female = k === "woman" || k === "nurse";
    K.small = !!C.small;
    K.old = false;
    switch (k) {
      case "soldier":
        K.legs = N.legs; K.boot = N.boot; K.putt = N.boot === "jack" ? null : N.putt; K.belt = N.belt; K.web = N.web; K.metal = N.metal;
        if (side === "fr" && yr < 1915) { K.legs = "#ad3329"; K.putt = "#3b2b20"; }
        break;
      case "officer":
        K.coat = custom ? d.col : (side === "uk" ? "#97824f" : N.coat);
        K.legs = side === "uk" ? "#a08b5a" : N.legs; K.boot = "riding"; K.belt = "#6a4228"; K.metal = side === "de" ? "#b6b2a0" : GOLD;
        K.sam = side === "uk" || side === "us" || side === "au" || side === "in" || side === "ie";
        if (side === "fr" && yr < 1915) { K.coat = custom ? d.col : "#2e3e7a"; K.legs = "#ad3329"; }
        break;
      case "pasha": K.coat = NAT.tr.coat; K.legs = "#6d6448"; K.boot = "riding"; K.belt = "#5a3c26"; K.metal = GOLD; K.trim = "#a3392d"; K.decor = 1; break;
      case "kaiser": K.coat = NAT.de.coat; K.legs = "#68705f"; K.boot = "riding"; K.belt = "#4a3a2a"; K.metal = GOLD; K.cape = "#8a9282"; K.hair = "#5b4a3a"; K.decor = 2; K.trim = "#a3392d"; break;
      case "emperor": K.coat = custom ? d.col : "#8592a6"; K.legs = "#2e3a52"; K.boot = "riding"; K.belt = GOLD; K.metal = GOLD; K.hair = HAIR[7]; K.old = true; K.decor = 2; K.trim = "#a3392d"; break;
      case "tsar": K.coat = "#9b9467"; K.legs = "#4b503c"; K.boot = "jack"; K.belt = "#4a3424"; K.metal = GOLD; K.hair = "#5b3a22"; K.decor = 1; break;
      case "sultan": K.coat = custom ? d.col : "#22222a"; K.legs = "#26252b"; K.boot = "shoe"; K.hair = HAIR[6]; K.old = true; K.shirt = WHITE; K.decor = 2; break;
      case "diplomat": K.coat = custom ? d.col : "#201f24"; K.legs = "#5f5f66"; K.stripe = true; K.boot = "shoe"; K.shirt = WHITE; K.tie = "#1c1a1c"; if (R() < 0.4) K.hair = HAIR[6]; break;
      case "minister": K.coat = custom ? d.col : "#262428"; K.legs = "#38363a"; K.boot = "shoe"; K.shirt = WHITE; K.tie = "#1c1a1c"; break;
      case "civ": K.coat = custom ? d.col : pick(R, SUITS); K.legs = K.coat; K.boot = "shoe"; K.shirt = WHITE; K.tie = pick(R, TIES); break;
      case "worker": K.coat = custom ? d.col : "#5b4636"; K.legs = "#3f3a34"; K.boot = "boot"; K.shirt = "#b9ae94"; K.tie = "#9a2e26"; K.scarfTie = true; break;
      case "lenin": K.coat = custom ? d.col : "#3a3632"; K.legs = "#2e2c2a"; K.boot = "shoe"; K.shirt = WHITE; K.tie = "#2a2a30"; K.hair = "#7a4a2a"; break;
      case "woman": K.coat = custom ? d.col : pick(R, DRESSES); K.boot = "lady"; K.shirt = WHITE; K.hair = HAIR[(R() * 6) | 0]; break;
      case "nurse": K.coat = custom ? d.col : "#6f86a9"; K.boot = "lady"; K.apron = WHITE; K.hair = HAIR[(R() * 6) | 0]; break;
      case "sailor": K.coat = custom ? d.col : "#1f2a44"; K.legs = K.coat; K.boot = "shoe"; K.sailor = true; break;
      case "admiral": K.coat = custom ? d.col : "#1c2438"; K.legs = K.coat; K.boot = "shoe"; K.metal = GOLD; K.navy = true; K.decor = 1; break;
      case "arab": K.coat = custom ? d.col : "#e0d6bc"; K.cloak = "#6b4a2e"; K.boot = "slipper"; K.web = "#5a3c26"; break;
      case "imam": K.coat = custom ? d.col : "#cfc6b0"; K.cloak = "#3e4a3e"; K.boot = "slipper"; K.hair = HAIR[6 + (R() < 0.5 ? 1 : 0)]; K.old = true; break;
      case "clerk": K.coat = custom ? d.col : "#33363c"; K.legs = K.coat; K.boot = "shoe"; K.shirt = WHITE; K.tie = pick(R, TIES); break;
      case "child": K.coat = custom ? d.col : pick(R, CHILD); K.legs = K.coat; K.boot = "boot"; K.shirt = WHITE; K.childSailor = K.coat === "#2e3a5c"; K.hair = HAIR[1 + ((R() * 5) | 0)]; break;
      case "pope": K.coat = custom ? d.col : "#efe9dc"; K.boot = "slipper"; K.shoe = "#9a2a24"; K.cape = null; K.mozzetta = "#a3292a"; K.hair = "#4a3a2e"; K.cross = GOLD; break;
      case "priest": K.coat = custom ? d.col : "#1d1b1d"; K.boot = "shoe"; K.roman = true; break;
      case "orthodox": K.coat = custom ? d.col : "#1e1c1e"; K.boot = "shoe"; K.cross = GOLD; K.hair = HAIR[(R() < 0.5 ? 2 : 6)]; break;
      default:
        if (!custom && uniKey && NAT[uniKey]) K.coat = NAT[uniKey].coat;
        K.legs = K.coat; K.boot = "boot";
    }
    if (C.legs && isHex(C.legs)) K.legs = C.legs === ACT.RED ? "#ad3329" : C.legs;
    if (K.coatT === "dress" || K.coatT === "robe") K.legs = null;
    K.bootCol = K.shoe || (K.boot === "riding" && (side === "uk" || side === "us" || side === "au") ? "#5a3622" : K.boot === "lady" ? "#2a2020" : K.boot === "slipper" ? "#6a4a2e" : "#2a201a");
    /* men of 1914 mostly wore moustaches */
    if (!K.mus && !K.female && !K.small && !C.gasmask && (k === "soldier" || k === "civ" || k === "worker" || k === "officer" || k === "clerk" || k === "sailor")) {
      var r = R();
      K.mus = r < 0.22 ? "brush" : r < 0.36 ? "walrus" : (side === "fr" && yr >= 1915 && k === "soldier" && r < 0.48) ? "beard" : null;
    }
    K.musCol = K.hair;
    if (k === "kaiser") K.musCol = "#4a3a2c";
    K.nose = 0.92 + R() * 0.3; if (K.female) K.nose = 0.72; if (K.small) K.nose = 0.62;
    K.jaw = R() * 1.4 - 0.5;
    K.brow = R() * 1.4 - 0.7;
    K.stub = (k === "soldier" && !K.small) ? 0.12 : 0;
    /* hat colours */
    var h = K.hat, hm = K.coat, hb = BLACK, ht = null;
    switch (h) {
      case "peak":
        hm = K.navy ? "#1f2a44" : (side === "de" ? NAT.de.coat : side === "tr" ? NAT.tr.coat : K.coat);
        hb = K.navy ? "#14161e" : side === "de" ? "#a3392d" : side === "ru" ? "#2a2a2a" : mx(hx(hm), [0, 0, 0], 0.22);
        ht = K.navy || k === "officer" || k === "kaiser" ? GOLD : BRASS; break;
      case "cap":
        hm = (k === "tsar" || side === "ru") ? NAT.ru.helm : (N.coat && mil ? N.coat : K.coat);
        hb = side === "de" ? "#a3392d" : side === "bg" ? "#a3392d" : mx(hx(hm), [0, 0, 0], 0.2); ht = BRASS; break;
      case "boater": hm = "#d8c48c"; hb = "#26202a"; break;
      case "pickel": hm = (k === "soldier" && yr < 1916) ? NAT.de.cover : "#1d1a19"; hb = "#1d1a19"; ht = k === "soldier" ? "#b4ac8e" : GOLD; break;
      case "stahl": hm = side === "at" ? "#6e736a" : NAT.de.helm; break;
      case "brodie": hm = side === "us" ? "#605e3b" : side === "pt" ? "#5d6157" : "#6e6b47"; break;
      case "adrian": hm = side === "fr" ? NAT.fr.helm : side === "it" ? NAT.it.helm : side === "be" ? NAT.be15.helm : side === "ro" ? NAT.ro.helm : side === "ru" ? "#6f7058" : "#73786a"; ht = BRASS; break;
      case "kepi":
        if (side === "fr") { hm = yr < 1916 || k === "officer" ? "#ad3329" : NAT.fr.coat; hb = "#2e3e7a"; ht = k === "officer" ? GOLD : null; }
        else if (k === "emperor") { hm = "#3e4452"; hb = "#3e4452"; ht = GOLD; }
        else if (side === "at") { hm = custom ? d.col : NAT.at.coat; hb = hm; ht = k === "officer" ? GOLD : null; }
        else if (side === "be") { hm = "#24293a"; hb = "#ad3329"; }
        else { hm = (N && N.coat) || K.coat; hb = mx(hx(hm), [0, 0, 0], 0.2); }
        break;
      case "kabalak": hm = NAT.tr.helm; hb = "#776b46"; break;
      case "kalpak": hm = k === "pasha" ? "#4f4a45" : "#35312d"; hb = "#7a2a24"; break;
      case "fez": hm = "#a52d27"; hb = "#151212"; break;
      case "papakha": hm = "#6a6058"; break;
      case "zucchetto": hm = k === "pope" ? "#f2ede2" : "#1d1b1d"; break;
      case "biretta": hm = "#1c1a1b"; break;
      case "kalimavkion": hm = "#1c1a1b"; break;
      case "top": hm = "#1a181c"; hb = "#0f0e11"; break;
      case "bowler": hm = pick(R, ["#1c1916", "#2a2018", "#3a2c20"]); hb = "#0f0d0c"; break;
      case "slouch": hm = "#86724c"; hb = "#5e4e34"; ht = BRASS; break;
      case "campaign": hm = "#86724c"; hb = "#5e4e34"; break;
      case "keffiyeh": hm = "#ece6d6"; hb = "#151313"; ht = "#a8342c"; break;
      case "turban": hm = side === "in" ? "#a0905e" : k === "imam" ? "#f0ebe0" : "#e0d6be"; hb = mx(hx(hm), [0, 0, 0], 0.15); break;
      case "sailor": hm = "#ece8de"; hb = "#1f2a44"; break;
      case "flatcap": hm = k === "lenin" ? "#2e2b29" : k === "worker" ? "#5d5448" : "#4e4a44"; hb = mx(hx(hm), [0, 0, 0], 0.2); break;
      case "nurse": hm = "#f2eee6"; hb = "#ad2f28"; break;
      case "womanhat": hm = pick(R, WHATS); hb = pick(R, ["#7a2a34", "#e8e0cc", "#2a3352", "#a83a2c"]); ht = R() < 0.5 ? "#efe8da" : "#b8342c"; K.feather = R() < 0.55; break;
      case "scarf": hm = pick(R, SCARF); hb = mx(hx(hm), [255, 240, 220], 0.45); break;
      default: hm = K.hair; break;
    }
    K.hatM = typeof hm === "string" ? hm : rgbHex(hm);
    K.hatB = typeof hb === "string" ? hb : rgbHex(hb);
    K.hatT = ht;
    return K;
  }
  function rgbHex(v) { return "#" + ((1 << 24) + (c8(v[0]) << 16) + (c8(v[1]) << 8) + c8(v[2])).toString(16).slice(1); }

  /* ================= light ================= */
  /* Per mood: key-light exposure, shadow-side exposure, rim strength. Colours come from the mood palette. */
  var EXPO = {
    night: [0.62, 0.3, 0.55], dusk: [0.8, 0.33, 0.62], dawn: [0.84, 0.37, 0.58], day: [1.0, 0.56, 0.42], fire: [0.84, 0.32, 0.64],
    gas: [0.72, 0.34, 0.5], snow: [0.97, 0.6, 0.42], desert: [1.02, 0.5, 0.5], storm: [0.68, 0.34, 0.5], amber: [0.9, 0.38, 0.6]
  };
  var MCTX = new Map(), PID = new WeakMap(), pidN = 0;
  function moodCtx(S, haze, talk) {
    var P = S.P, id = PID.get(P);
    if (id == null) { id = ++pidN; PID.set(P, id); }
    var key = id + "|" + (S.moodName || "") + "|" + haze + "|" + (talk ? 1 : 0);
    var M = MCTX.get(key);
    if (M) return M;
    var ex = EXPO[S.moodName] || [0.8, 0.36, 0.52];
    var kc = nrm(mx(hx(P.light), [255, 255, 255], 0.3));
    var ac = nrm(mx(mx(hx(P.fog), hx(P.far), 0.5), [255, 255, 255], 0.35));
    M = {
      k: [kc[0] * ex[0], kc[1] * ex[0], kc[2] * ex[0]], d: [ac[0] * ex[1], ac[1] * ex[1], ac[2] * ex[1]],
      rimK: ex[2] + (talk ? 0.12 : 0), rim: hx(P.rim), ink: mx([24, 16, 11], hx(P.ink), 0.45), fog: hx(P.fog), haze: haze, tones: new Map()
    };
    M.inkS = cs(M.ink);
    M.shadowS = cs(mx(hx(P.ink), [0, 0, 0], 0.2));
    MCTX.set(key, M);
    return M;
  }
  function tone(hex) {
    var M = F.M, T = M.tones.get(hex);
    if (T) return T;
    var c = hx(hex);
    var lit = [c[0] * M.k[0], c[1] * M.k[1], c[2] * M.k[2]], dk = [c[0] * M.d[0], c[1] * M.d[1], c[2] * M.d[2]];
    dk = mx(dk, M.ink, 0.12);
    if (M.haze) { lit = mx(lit, M.fog, M.haze); dk = mx(dk, M.fog, M.haze * 0.9); }
    var rim = mx(lit, M.rim, M.rimK);
    rim = [rim[0] * 1.08, rim[1] * 1.08, rim[2] * 1.08];
    var bl = mx(lit, dk, 0.42), bd = mx(dk, M.ink, 0.2), br = mx(bl, M.rim, M.rimK * 0.55);
    T = { L: cs(lit), D: cs(dk), R: cs(rim), BL: cs(bl), BD: cs(bd), BR: cs(br), lit: lit, dk: dk };
    M.tones.set(hex, T);
    return T;
  }

  /* ================= printed textures (built once) ================= */
  var TILES = null, PATS = new WeakMap();
  function mkHatch(res, sp) {
    var n = max(4, Math.round(sp * res * 1.4142)), c = GW.mk(n, n), g = c.getContext("2d");
    g.strokeStyle = "rgba(20,13,8,1)"; g.lineWidth = max(1, sp * res * 0.3); g.lineCap = "butt";
    g.beginPath(); g.moveTo(-n, n); g.lineTo(n, -n); g.moveTo(0, n); g.lineTo(n, 0); g.moveTo(0, 2 * n); g.lineTo(2 * n, 0); g.stroke();
    return { c: c, res: res };
  }
  function mkGrain() {
    var res = 2, n = 128, c = GW.mk(n, n), g = c.getContext("2d"), R = GW.rng(1916);
    for (var i = 0; i < 260; i++) {
      var x = R() * n, y = R() * n, l = (3 + R() * 7) * res, w = (0.8 + R() * 1.8) * res, an = -0.75 + (R() - 0.5) * 0.7, dark = R() < 0.55;
      g.fillStyle = dark ? "rgba(25,16,10," + (0.05 + R() * 0.16) + ")" : "rgba(255,244,222," + (0.04 + R() * 0.12) + ")";
      for (var ox = -n; ox <= n; ox += n) for (var oy = -n; oy <= n; oy += n) {
        g.save(); g.translate(x + ox, y + oy); g.rotate(an);
        g.beginPath(); g.ellipse(0, 0, l / 2, w / 2, 0, 0, TAU); g.fill(); g.restore();
      }
    }
    return { c: c, res: res };
  }
  function tiles() {
    if (TILES) return TILES;
    TILES = { hatch: [mkHatch(1, 5.4), mkHatch(2, 4.4), mkHatch(3, 3.8)], grain: mkGrain() };
    return TILES;
  }
  function patsFor(g) {
    var P = PATS.get(g);
    if (P) return P;
    var T = tiles();
    function mk(t) {
      var p = g.createPattern(t.c, "repeat");
      if (p && p.setTransform && typeof DOMMatrix !== "undefined") p.setTransform(new DOMMatrix([1 / t.res, 0, 0, 1 / t.res, 0, 0]));
      return p;
    }
    P = { hatch: T.hatch.map(mk), grain: mk(T.grain) };
    PATS.set(g, P);
    return P;
  }

  /* ================= the painter ================= */
  /* State of the figure being drawn (drawing is synchronous, so one shared object will do). */
  var F = { g: null, lod: 2, e: 1, lx: 0.6, ly: -0.5, iw: 1.4, rw: 1.6, M: null, depth: 0, hatch: null, hatchA: 0, grain: null, grainA: 0, back: false, seed: 0 };

  /* A cut-out piece: brush-ink contour (heavier away from the light), then the flat colour, one hard shadow
     shape on the side away from the light (with hatching), and a thin rim on the side facing it.
     d: how far the shadow reaches into the piece, in figure units. flags: 1 no hatching, 2 thin ink, 4 no rim */
  function part(p, T, d, flags) {
    var g = F.g, iw = F.iw * (flags & 2 ? 0.7 : 1);
    var Lc = F.back ? T.BL : T.L, Dc = F.back ? T.BD : T.D, Rc = F.back ? T.BR : T.R;
    g.strokeStyle = F.M.inkS; g.lineWidth = iw * 2;
    g.stroke(p);
    if (F.lod === 0) { g.fillStyle = Lc; g.fill(p); return; }
    var ox = -F.lx * iw * 0.75, oy = -F.ly * iw * 0.75;
    g.translate(ox, oy); g.stroke(p); g.translate(-ox, -oy);
    g.save(); F.depth++;
    g.clip(p);
    var rw = flags & 4 ? 0 : F.rw, rx = F.lx * rw, ry = F.ly * rw;
    if (rw) { g.fillStyle = Rc; g.fill(p); g.translate(-rx, -ry); }
    g.fillStyle = Dc; g.fill(p);
    if (F.hatchA > 0 && !(flags & 1)) { g.globalAlpha = F.hatchA; g.fillStyle = F.hatch; g.fill(p); g.globalAlpha = 1; }
    if (rw) g.clip(p);
    var sx = F.lx * d, sy = F.ly * d * 0.8;
    g.translate(rx + sx, ry + sy);
    g.fillStyle = Lc; g.fill(p);
    if (F.grainA > 0) { g.translate(-sx, -sy); g.globalAlpha = F.grainA; g.fillStyle = F.grain; g.fill(p); g.globalAlpha = 1; }
    g.restore(); F.depth--;
  }
  /* A coloured region inside a piece (a hat band, a collar): light and shadow, a thin ink line. */
  function sub(p, T, d, lw) {
    var g = F.g, Lc = F.back ? T.BL : T.L, Dc = F.back ? T.BD : T.D;
    if (F.lod === 0) { g.fillStyle = Lc; g.fill(p); return; }
    g.save(); F.depth++;
    g.clip(p);
    g.fillStyle = Dc; g.fill(p);
    g.translate(F.lx * d, F.ly * d * 0.8);
    g.fillStyle = Lc; g.fill(p);
    g.restore(); F.depth--;
    if (lw) { g.strokeStyle = F.M.inkS; g.lineWidth = F.iw * lw; g.stroke(p); }
  }
  function flat(p, css) { F.g.fillStyle = css; F.g.fill(p); }
  function inkP(p, w) { var g = F.g; g.strokeStyle = F.M.inkS; g.lineWidth = F.iw * w; g.stroke(p); }
  function seg(x1, y1, x2, y2, w, css) {
    var g = F.g; g.strokeStyle = css || F.M.inkS; g.lineWidth = w;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  }
  function qseg(x1, y1, cx, cy, x2, y2, w, css) {
    var g = F.g; g.strokeStyle = css || F.M.inkS; g.lineWidth = w;
    g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke();
  }
  function dot(x, y, r, css) { var g = F.g; g.fillStyle = css; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function oval(x, y, rx, ry, rot, css) { var g = F.g; g.fillStyle = css; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fill(); }

  /* ================= body geometry ================= */
  var U = [1, 0], VV = [0, -1];
  function V(o, a, b) { return [o[0] + U[0] * a + VV[0] * b, o[1] + U[1] * a + VV[1] * b]; }
  function vpt(o, a, b) { pt(o[0] + U[0] * a + VV[0] * b, o[1] + U[1] * a + VV[1] * b); }
  function limbPts(o, A, l1, l2) {
    var a0 = A[0], k = A[1], kx = o[0] + sin(a0) * l1, ky = o[1] + cos(a0) * l1;
    return [o[0], o[1], kx, ky, kx + sin(a0 + k) * l2, ky + cos(a0 + k) * l2];
  }
  var TORSO = {
    def: [13.2, 11.2, 10.6, 0.6], officer: [14.4, 11.6, 11, 1.2], pasha: [14.6, 11.8, 11.4, 2], kaiser: [14.8, 11.6, 11, 1.4],
    emperor: [14, 11.4, 10.8, 1.6], tsar: [14.2, 11.6, 11, 1], admiral: [14.4, 11.6, 11.2, 2.4], sultan: [13.6, 11.6, 11.8, 3.6],
    diplomat: [13.6, 11.4, 11.4, 3], minister: [13.6, 11.6, 11.8, 3.8], woman: [12.6, 9.6, 8.4, 0], nurse: [12.6, 9.8, 8.8, 0],
    clerk: [12.2, 10.4, 9.8, 0.4], worker: [14.2, 12.2, 11, 0], lenin: [13, 11.2, 10.8, 0.6]
  };

  /* hand shapes in hand space: x along the forearm, y to the little-finger side (thumb at -y) */
  var HAND_OPEN = [-2.4, -3.6, 1.8, -4.4, 4.0, -6.6, 6.2, -5.0, 9.0, -2.8, 9.8, 0.8, 8.0, 3.9, 3.0, 4.7, -2.4, 3.6];
  var HAND_FIST = [-2.4, -3.8, 3.0, -5.2, 7.4, -3.9, 8.6, 0.0, 7.4, 3.9, 3.0, 4.9, -2.4, 3.8];
  var HAND_POINT = [-2.4, -3.8, 2.6, -5.0, 5.6, -4.8, 6.6, -2.4, 13.8, -2.2, 14.4, -0.4, 7.6, 0.6, 7.6, 3.8, 3.0, 4.8, -2.4, 3.8];
  var HAND_FLAT = [-2.4, -3.4, 4.0, -3.8, 10.0, -2.8, 10.8, 0.4, 9.6, 2.6, 3.0, 3.6, -2.4, 3.4];

  function hand(px, py, dx, dy, kind, skin, k, seed) {
    var l = sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l;
    var arr = kind === "fist" ? HAND_FIST : kind === "point" ? HAND_POINT : kind === "flat" ? HAND_FLAT : HAND_OPEN;
    begin(); ptsFrame(arr, px - dx * 3 * k, py - dy * 3 * k, dx, dy, k);
    var p = smooth(seed, 0.25);
    part(p, tone(skin), 3.2 * k, 1);
    if (F.lod === 2 && kind === "fist") {
      var nx = -dy, ny = dx, bx = px + dx * 2.2 * k, by = py + dy * 2.2 * k;
      seg(bx - nx * 1.5 * k, by - ny * 1.5 * k, bx + nx * 3.6 * k, by + ny * 3.6 * k, F.iw * 0.55);
    }
  }

  /* ---------- legs ---------- */
  var BOOT = [-6.4, -8.4, 4.6, -8.2, 6.4, -5.8, 14.6, -3.4, 17.0, 0.0, 16.4, 3.0, 16.4, 3.0, -6.8, 3.0, -6.8, 3.0, -7.4, -2.6];
  var SHOE = [-5.8, -6.2, 4.0, -6.2, 6.0, -4.6, 13.6, -2.6, 15.6, 0.2, 15.0, 3.0, 15.0, 3.0, -6.0, 3.0, -6.0, 3.0, -6.6, -2.0];
  var LADY = [-4.6, -6.6, 3.4, -6.0, 5.6, -3.8, 12.6, -1.4, 13.6, 1.6, 12.0, 2.6, -1.6, 1.8, -2.8, 3.0, -2.8, 3.0, -5.4, 3.0, -5.4, 3.0, -5.6, -2.0];
  function foot(ax, ay, tilt, K, k, seed) {
    var c = cos(tilt), s = sin(tilt), arr = K.boot === "shoe" || K.boot === "slipper" ? SHOE : K.boot === "lady" ? LADY : BOOT;
    begin();
    for (var i = 0; i < arr.length; i += 2) pt(ax + (c * arr[i] - s * arr[i + 1]) * k, ay + (s * arr[i] + c * arr[i + 1]) * k);
    var p = smooth(seed, 0.2);
    part(p, tone(K.bootCol), 3.0 * k, 1);
    if (F.lod === 2 && K.boot !== "lady") {
      var sx = ax + (c * -6.4 - s * 1.2) * k, sy = ay + (s * -6.4 + c * 1.2) * k, ex = ax + (c * 15.6 - s * 1.2) * k, ey = ay + (s * 15.6 + c * 1.2) * k;
      seg(sx, sy, ex, ey, F.iw * 0.5);
    }
  }
  function leg(Lp, K, back, P, k, seed) {
    F.back = back;
    var sm = k;
    if (K.legs) {
      begin(); capsule(Lp[0], Lp[1], 8.6 * sm, Lp[2], Lp[3], 6.8 * sm); var p = smooth(seed + 11, 0.3);
      begin(); capsule(Lp[2], Lp[3], 6.4 * sm, Lp[4], Lp[5] - 2 * sm, 5.0 * sm); smooth(seed + 37, 0.3, p);
      part(p, tone(K.legs), 5.6 * sm);
      if (K.stripe && F.lod === 2) { /* striped trousers of the morning dress */
        for (var q = -2; q <= 2; q++) seg(Lp[2] + q * 2.2, Lp[3] - 4, Lp[4] + q * 1.7, Lp[5] - 6, F.iw * 0.35, "rgba(20,14,10,0.35)");
      }
      if ((K.k === "kaiser" || K.k === "emperor" || K.k === "pasha") && F.lod === 2) {
        seg(Lp[0] - 1, Lp[1] + 4, Lp[2] - 1.5, Lp[3], 1.6, tone("#a3392d").L);
        seg(Lp[2] - 1.5, Lp[3], Lp[4] - 1.2, Lp[5] - 8, 1.6, tone("#a3392d").L);
      }
    }
    var kx = Lp[2], ky = Lp[3], ax = Lp[4], ay = Lp[5];
    if (K.legs && K.small && K.k === "child") { /* short trousers, long socks */
      var u0 = 0.0, sx0 = lerp(kx, ax, u0), sy0 = lerp(ky, ay, u0);
      begin(); capsule(sx0, sy0 + 2, 5.2 * sm, ax, ay - 2 * sm, 4.6 * sm);
      part(smooth(seed + 53, 0.25), tone("#3a3436"), 3.6 * sm, 1);
    } else if (K.legs && K.putt) {
      var ux = lerp(kx, ax, 0.32), uy = lerp(ky, ay, 0.32);
      begin(); capsule(ux, uy, 6.0 * sm, ax, ay - 2.4 * sm, 5.2 * sm);
      var pp = smooth(seed + 61, 0.25);
      part(pp, tone(K.putt), 4.6 * sm);
      if (F.lod === 2) {
        var dx = ax - ux, dy = ay - uy, l = sqrt(dx * dx + dy * dy) || 1, nx = -dy / l, ny = dx / l;
        for (var w = 1; w <= 4; w++) {
          var t0 = w / 5, cx = lerp(ux, ax, t0), cy = lerp(uy, ay, t0);
          seg(cx + nx * 5.4 * sm, cy + ny * 5.4 * sm, cx - nx * 5.4 * sm + dx / l * 3.4, cy - ny * 5.4 * sm + dy / l * 3.4, F.iw * 0.45);
        }
      }
    } else if (K.legs && (K.boot === "jack" || K.boot === "riding")) {
      var top = K.boot === "riding" ? 0.06 : 0.3, bx = lerp(kx, ax, top), by = lerp(ky, ay, top);
      begin(); capsule(bx, by - (K.boot === "riding" ? 1.5 : 0), 6.9 * sm, ax, ay - 2.4 * sm, 5.6 * sm);
      var bp = smooth(seed + 71, 0.2);
      part(bp, tone(K.bootCol), 4.8 * sm, 1);
      if (F.lod === 2) {
        var ddx = ax - bx, ddy = ay - by, dl = sqrt(ddx * ddx + ddy * ddy) || 1;
        seg(bx + ddx * 0.15 + F.lx * 2.6, by + ddy * 0.15, bx + ddx * 0.8 + F.lx * 2.6, by + ddy * 0.8, 1.1, "rgba(255,240,215,0.22)");
        if (dl < 0) return;
      }
    }
    foot(ax, ay, P.sit ? 0 : (P.footTilt || 0), K, sm * (K.small ? 1.05 : 1.08), seed + 83);
    F.back = false;
  }

  /* ---------- arms ---------- */
  function sleeve(Ap, K, back, k, seed, col) {
    F.back = back;
    begin(); capsule(Ap[0], Ap[1], 6.3 * k, Ap[2], Ap[3], 5.4 * k); var p = smooth(seed + 101, 0.3);
    begin(); capsule(Ap[2], Ap[3], 5.2 * k, Ap[4], Ap[5], 4.5 * k); smooth(seed + 131, 0.3, p);
    part(p, tone(col || K.coat), 4.8 * k);
    if (F.lod === 2) {
      var dx = Ap[4] - Ap[2], dy = Ap[5] - Ap[3], l = sqrt(dx * dx + dy * dy) || 1, nx = -dy / l, ny = dx / l;
      var cx = Ap[4] - dx / l * 4.6 * k, cy = Ap[5] - dy / l * 4.6 * k;
      if (K.navy) { seg(cx + nx * 4.6 * k, cy + ny * 4.6 * k, cx - nx * 4.6 * k, cy - ny * 4.6 * k, 1.5, tone(GOLD).L); seg(cx + nx * 4.6 * k - dx / l * 2.6, cy + ny * 4.6 * k - dy / l * 2.6, cx - nx * 4.6 * k - dx / l * 2.6, cy - ny * 4.6 * k - dy / l * 2.6, 1.0, tone(GOLD).L); }
      else seg(cx + nx * 4.8 * k, cy + ny * 4.8 * k, cx - nx * 4.8 * k, cy - ny * 4.8 * k, F.iw * 0.5);
    }
    F.back = false;
  }

  /* ---------- torso, skirts and costume details ---------- */
  function torsoShape(sh, hip, tp, k, seed) {
    var ch = tp[0] * k, bk = tp[1] * k, wa = tp[2] * k, bel = tp[3] * k;
    begin();
    vpt(sh, -bk + 1, -1.5);
    vpt(sh, -3.5 * k, 3.0);
    vpt(sh, 6.0 * k, 2.6);
    vpt(sh, ch - 0.5, -3.0);
    vpt(sh, ch + 0.6, -15);
    vpt(hip, wa + bel + 0.6, 12);
    vpt(hip, wa, -1.5);
    vpt(hip, -wa - 0.6, -1.5);
    vpt(hip, -wa - 1.6, 14);
    vpt(sh, -bk - 1.2, -16);
    return smooth(seed + 151, 0.35);
  }
  function skirtShape(K, P, hip, Lb, Lf, wa, seed) {
    var ct = K.coatT, wB = V(hip, -wa - 0.8, 4), wF = V(hip, wa + 0.8, 4);
    begin();
    if (ct === "great" || ct === "officer" || ct === "frock") {
      var kxm = max(Lb[2], Lf[2]), kxn = min(Lb[2], Lf[2]), ky = max(Lb[3], Lf[3]);
      if (P.sit) {
        pt(wB[0], wB[1]); pt(wF[0] + 3, wF[1]); pt(kxm + 6, hip[1] + 4); pt(kxm + 7, hip[1] + 11); pt(kxm + 7, hip[1] + 11);
        pt(wB[0] - 4, hip[1] + 15); pt(wB[0] - 4, hip[1] + 15);
      } else {
        var hem = ct === "frock" ? ky - 4 : ct === "officer" ? ky - 7 : ky + 8;
        var fx = max(kxm, wF[0]) + 9, bx = min(kxn, wB[0]) - 9 - (ct === "frock" ? 6 : 0), bhem = hem + (ct === "frock" ? 9 : 0);
        pt(wB[0], wB[1]); pt(wF[0], wF[1]); pt(wF[0] + 2.5, lerp(wF[1], hem, 0.5)); pt(fx, hem); pt(fx, hem);
        pt(lerp(fx, bx, 0.5), lerp(hem, bhem, 0.5) + 1.5); pt(bx, bhem); pt(bx, bhem); pt(wB[0] - 3, lerp(wB[1], bhem, 0.45));
      }
    } else if (ct === "dress" || ct === "robe") {
      if (P.sit) {
        pt(wB[0], wB[1]); pt(wF[0] + 4, wF[1]); pt(hip[0] + 50, hip[1] + 6); pt(hip[0] + 51, hip[1] + 12); pt(hip[0] + 46, -2); pt(hip[0] + 46, -2);
        pt(hip[0] - 10, -2); pt(hip[0] - 10, -2); pt(wB[0] - 4, lerp(wB[1], -2, 0.5));
      } else {
        var sp = (Lf[4] - Lb[4]) * 0.5, fh = hip[0] + 24 + max(0, sp), bh = hip[0] - 27 + min(0, sp);
        pt(wB[0], wB[1]); pt(wF[0], wF[1]); pt(lerp(wF[0], fh, 0.55) + 2, lerp(wF[1], -3, 0.5)); pt(fh, -3); pt(fh, -3);
        pt(lerp(fh, bh, 0.5), -1.5); pt(bh, -3); pt(bh, -3); pt(lerp(wB[0], bh, 0.5) - 2, lerp(wB[1], -3, 0.5));
      }
    } else if (ct === "suit") {
      var dn = K.small ? 16 : 22;
      pt(wB[0], wB[1]); pt(wF[0], wF[1]); pt(wF[0] + 3, wF[1] + dn); pt(wF[0] + 3, wF[1] + dn); pt(wB[0] - 3, wB[1] + dn); pt(wB[0] - 3, wB[1] + dn);
    } else return null;
    return smooth(seed + 171, 0.4);
  }

  /* ================= heads ================= */
  var HEAD = [-1.0, -11.8, 5.8, -10.6, 9.8, -7.0, 11.0, -3.2, 10.4, -0.6, 12.6, 1.6, 15.0, 4.0, 14.2, 5.4, 11.6, 5.8, 11.8, 7.8, 11.0, 9.6, 10.6, 11.6, 7.6, 13.4,
    2.6, 12.0, -1.6, 8.6, -5.6, 6.6, -10.4, 2.6, -11.8, -3.6, -8.6, -9.6];
  var EAR = [-4.8, -2.2, -1.6, -2.8, -0.4, 0.8, -1.6, 4.8, -4.4, 4.4, -5.2, 1.0];
  var HAIR_BARE = [10.8, -6.0, 10.6, -9.6, 5.0, -13.4, -3.0, -13.8, -10.2, -10.6, -13.0, -3.6, -11.6, 3.4, -8.0, 4.8, -6.6, 0.6, -4.6, -3.6, 0.2, -3.8, 0.8, 1.6, 2.2, -4.8, 6.0, -6.6];
  var HAIR_NAPE = [-12.4, -7.4, -12.9, -1.0, -10.8, 4.4, -7.4, 4.8, -6.0, 0.2, -5.6, -5.8, -8.6, -8.6];
  var HAIR_LADY = [11.2, -6.4, 10.4, -10.8, 4.0, -14.8, -4.0, -15.0, -11.4, -11.2, -13.8, -4.4, -12.6, 2.0, -8.8, 3.0, -6.6, -1.6, -4.6, -4.4, 0.0, -5.0, 3.4, -6.6, 7.4, -7.4];
  var MUS = {
    brush: [9.6, 5.6, 13.4, 5.6, 13.6, 7.6, 9.4, 7.6],
    walrus: [7.6, 5.2, 12.8, 5.0, 14.8, 6.6, 13.8, 9.8, 11.4, 8.6, 8.8, 9.8, 7.2, 7.8],
    beard: [-1.4, 3.6, 3.6, 8.0, 9.4, 6.4, 12.8, 6.6, 13.2, 10.4, 11.2, 15.2, 6.4, 18.0, 1.4, 16.2, -2.6, 11.0, -3.0, 6.4],
    goatee: [8.4, 10.2, 11.8, 9.8, 11.8, 14.6, 9.8, 17.6, 8.0, 13.8],
    mutton: [-1.8, -1.8, 1.8, -0.8, 4.4, 4.4, 8.6, 5.2, 12.6, 5.0, 15.8, 6.2, 16.8, 9.0, 14.0, 8.6, 11.6, 8.4, 8.2, 9.4, 5.4, 12.6, 2.0, 12.4, -0.8, 8.4],
    kaiserA: [11.0, 5.4, 7.4, 6.6, 4.2, 4.2, 3.4, 1.0, 4.8, 3.0, 8.0, 4.4],
    kaiserB: [12.2, 5.2, 15.4, 4.8, 17.2, 1.2, 17.8, 2.4, 16.4, 6.6, 12.4, 7.2]
  };

  /* expression: brows (inner end offset), eyes (1 open, 0 closed, -1 squint), mouth (0..1 open) */
  function expression(a, act, t, S, K, rot) {
    var X = { bi: 0, bo: 0, eye: 1, mouth: 0, look: 0 };
    var q = Math.floor(t / 83.333), sd = K.seed;
    if (rot || act === "dead" || act === "fall") { X.eye = 0; X.mouth = 0.25; return X; }
    X.bi = K.brow * 0.5;
    var m = S.moodName;
    if (m === "gas" || m === "fire" || m === "storm") X.bi -= 0.9;
    if (act === "charge" || act === "run") { X.bi += 1.4; X.mouth = 0.8; }
    else if (act === "cheer") { X.bi -= 1.0; X.mouth = 0.9; }
    else if (act === "aim") { X.eye = -1; X.bi += 1.2; }
    else if (act === "attention" || act === "salute") { X.bi += 0.6; }
    else if (act === "sign" || act === "type" || act === "read") { X.look = 1; }
    if (K.k === "kaiser" || K.k === "pasha" || K.k === "officer") X.bi += 0.5;
    if (a.talking) {
      var lv = [0.15, 0.75, 0.4, 1, 0.55, 0.2, 0.85][((q * 5 + sd) % 7 + 7) % 7];
      X.mouth = max(X.mouth, lv);
      X.bo -= 0.4 * lv;
    }
    if (X.eye === 1 && (((q + sd * 3) % 53) + 53) % 53 === 0) X.eye = 0; /* a blink */
    return X;
  }

  function face(K, X, lod, act) {
    var ink = F.M.inkS, g = F.g;
    var browC = cs(mx(tone(K.hair).dk, F.M.ink, 0.35));
    var ey = X.look ? 0.6 : -0.8;
    /* brows */
    if (!K.gas) {
      g.lineCap = "round";
      qseg(2.4, -4.6 - X.bo * 0.5, 5.2, -6.4 - X.bo * 0.4 + X.bi * 0.2, 7.9, -5.2 + X.bi * 0.9, K.female ? 1.2 : 1.9, browC);
      if (lod === 2) qseg(9.4, -5.4 + X.bi * 0.8, 10.6, -6.0, 11.7, -4.8, K.female ? 1.0 : 1.5, browC);
    }
    /* eyes */
    var er = K.small ? 1.35 : 1.0;
    if (X.eye === 1) {
      oval(5.6, ey, 1.3 * er, 1.8 * er, 0, ink);
      if (lod === 2) { oval(10.0, ey - 0.1, 0.85 * er, 1.5 * er, 0, ink); dot(5.95, ey - 0.7, 0.42 * er, "rgba(255,248,236,0.85)"); }
      if (K.female && lod === 2) seg(6.6, ey - 1.6, 7.9, ey - 2.3, 0.6, ink);
    } else if (X.eye === -1) {
      seg(4.2, ey, 7.2, ey - 0.3, 0.9, ink);
      if (lod === 2) seg(9.4, ey - 0.2, 10.8, ey - 0.3, 0.7, ink);
    } else {
      qseg(4.0, ey - 0.2, 5.6, ey + 0.9, 7.2, ey - 0.2, 0.8, ink);
      if (lod === 2) qseg(9.3, ey - 0.2, 10.1, ey + 0.6, 10.9, ey - 0.2, 0.6, ink);
    }
    if (lod < 2 && X.mouth < 0.3) return;
    /* nose shading and nostril */
    if (lod === 2) qseg(12.2, 4.9, 13.0, 5.6, 13.8, 5.0, 0.55, ink);
    /* cheek */
    if (lod === 2) { g.globalAlpha = K.female || K.small ? 0.4 : 0.22; oval(7.2, 4.4, 2.8, 2.0, 0, tone("#c4584a").L); g.globalAlpha = 1; }
    /* mouth */
    var lipC = K.female ? tone("#a8433c").L : ink;
    if (X.mouth > 0.3) {
      var mo = X.mouth;
      oval(10.4, 8.5 + mo * 0.5, 1.5 + mo * 0.3, 0.6 + mo * 1.3, -0.1, "#2a0e0b");
      if (lod === 2 && mo > 0.6) seg(9.4, 8.2, 11.4, 8.0, 0.7, "rgba(240,232,216,0.8)");
    } else if (lod === 2) {
      qseg(8.8, 8.3, 10.1, 8.7 + (X.bi > 0.8 ? -0.3 : 0.2), 11.5, 8.1, K.female ? 1.0 : 0.75, lipC);
    }
  }

  function moustache(K, lod) {
    var m = K.mus;
    if (!m || K.gas) return;
    var T = tone(K.musCol), arr;
    if (m === "kaiser") {
      part(polyArr(MUS.kaiserB, F.seed + 301, 0.12, null, true), T, 1.2, 3);
      part(polyArr(MUS.kaiserA, F.seed + 307, 0.12, null, true), T, 1.2, 3);
      return;
    }
    if (m === "goatee") { part(polyArr(MUS.brush, F.seed + 311, 0.1, null, true), T, 1, 3); arr = MUS.goatee; }
    else arr = MUS[m];
    if (!arr) return;
    part(polyArr(arr, F.seed + 313, 0.15, null, true), T, m === "beard" || m === "mutton" ? 3.2 : 1.3, m === "beard" || m === "mutton" ? 2 : 3);
    if (lod === 2 && (m === "beard" || m === "mutton" || m === "walrus")) {
      var g = F.g; g.lineCap = "round";
      var hl = cs(mx(tone(K.musCol).lit, [255, 245, 230], 0.25));
      if (m === "beard") { qseg(2, 10, 5, 13, 8, 14.5, 0.6, hl); qseg(4, 9, 7.5, 11, 10.5, 11.5, 0.5, hl); }
      if (m === "mutton") { qseg(0.4, 2, 2.4, 6.6, 4.6, 9.6, 0.6, hl); }
      if (m === "walrus") qseg(9, 6.4, 11.4, 6.8, 13.4, 7.4, 0.5, hl);
    }
  }

  function hairShape(K) {
    var h = K.hat;
    if (h === "keffiyeh" || h === "nurse" || h === "scarf" || h === "kalimavkion") return null;
    if (K.female || h === "bun") return polyArr(HAIR_LADY, F.seed + 401, 0.3, null, true);
    if (h === "bare" || h === "zucchetto" || !HATS[h]) return polyArr(HAIR_BARE, F.seed + 403, 0.3, null, true);
    return polyArr(HAIR_NAPE, F.seed + 405, 0.3, null, true);
  }
  function drawHair(K, lod) {
    var p = hairShape(K);
    if (!p) return;
    if (K.female || K.hat === "bun") {
      ell(p, -12.2, -7.2, 5.4, 5.0, 0.3);
    }
    var T = tone(K.hair);
    part(p, T, 3.4, 3);
    if (lod === 2) {
      var hl = cs(mx(T.lit, [255, 246, 230], 0.28)), g = F.g;
      g.lineCap = "round";
      if (K.female || K.hat === "bun") { qseg(-2, -13.2, 4, -13.2, 8.6, -9.6, 0.8, hl); qseg(-13.6, -8.6, -12.6, -11, -10, -11.4, 0.7, hl); }
      else if (K.hat === "bare" || K.hat === "zucchetto" || !HATS[K.hat]) { qseg(-6, -11.8, 0, -13.2, 6.4, -11.2, 0.8, hl); seg(5.8, -10.6, 3.2, -12.6, 0.6, cs(T.dk)); }
    }
  }

  /* ---------- hats (head space: centre 0,0, radius 11.5, facing +x) ---------- */
  var HATS = {
    peak: function (K, lod) {
      var cr = ell(null, 0.5, -17, 14.2, 5.0); polyArr([-10.8, -13.6, -11.6, -17, 11.6, -17, 10.8, -13.6], 0, 0, cr);
      polyArr([-10.6, -9, -10.9, -13.8, 10.9, -13.8, 10.6, -9], 0, 0, cr);
      part(cr, tone(K.hatM), 5.0);
      sub(polyArr([-10.6, -9, -10.9, -13.6, 10.9, -13.6, 10.6, -9], F.seed + 501, 0.1), tone(K.hatB), 4, 0.6);
      part(polyArr([4.4, -10.4, 12.6, -10.4, 20.4, -8.0, 19.6, -5.8, 12.0, -6.6, 4.4, -7.0], F.seed + 503, 0.1), tone(BLACK), 1.8, 1);
      if (lod === 2) { oval(6.0, -11.4, 1.7, 2.0, 0, tone(K.hatT || BRASS).L); seg(13.4, -9.0, 19.0, -7.4, 0.6, "rgba(255,240,215,0.28)"); }
    },
    cap: function (K, lod) {
      var cr = ell(null, -1, -15, 13, 5.5, -0.06); polyArr([-10.5, -9, -11, -15, 11, -15, 10.5, -9], 0, 0, cr);
      part(cr, tone(K.hatM), 5.0);
      sub(polyArr([-10.5, -9, -10.8, -12.6, 10.8, -12.6, 10.5, -9], F.seed + 511, 0.1), tone(K.hatB), 4, 0.6);
      part(polyArr([5.6, -10.4, 17.2, -8.6, 16.2, -6.4, 5.6, -7.4], F.seed + 513, 0.1), tone(BLACK), 1.6, 1);
      if (lod === 2) oval(5.4, -13.6, 1.2, 1.3, 0, tone(K.side === "de" || K.side === "ru" ? "#c8a050" : BRASS).L);
    },
    boater: function (K, lod) {
      var b = ell(null, 0, -10.5, 19, 2.6); polyArr([-10, -19, 10, -19, 10, -10, -10, -10], 0, 0, b);
      part(b, tone(K.hatM), 3.5);
      sub(polyArr([-10, -13.6, 10, -13.6, 10, -10.6, -10, -10.6], F.seed + 521, 0), tone(K.hatB), 2, 0.5);
      if (lod === 2) for (var i = -8; i < 9; i += 3) seg(i, -18.4, i + 0.6, -14, 0.35, "rgba(60,40,20,0.35)");
    },
    pickel: function (K, lod) {
      var mt = tone(K.hatT || GOLD);
      part(polyArr([-2.6, -19.4, 0, -32.6, 2.6, -19.4], F.seed + 531, 0.05), mt, 1.2, 1);
      var p = dome(null, 0, -9, 12.5, 11);
      polyArr([8, -9.6, 19.6, -6.2, 8.4, -4.6], 0, 0, p); polyArr([-9, -8.6, -18.6, -3.0, -9, -3.6], 0, 0, p);
      part(p, tone(K.hatM), 5.0);
      part(ell(null, 0, -19.6, 4.2, 1.6), mt, 1, 3);
      if (F.lod >= 1) { var pl = ell(null, 5.4, -13.6, 2.8, 3.6, 0.1); sub(pl, mt, 1.2, 0.5); }
      if (lod === 2) { qseg(9, -6.6, 4, -1, -2, -3.6, 1.1, mt.L); }
    },
    stahl: function (K, lod) {
      var p = dome(null, 0, -7, 13.5, 13);
      polyArr([12, -7.4, 17.4, -3, 10, -3], 0, 0, p); polyArr([-13, -7, -17, 5, -10, 5, -9, -1], 0, 0, p);
      part(p, tone(K.hatM), 6.0);
      if (lod === 2) { oval(-2.2, -11.2, 1.7, 1.7, 0, tone("#4c5348").D); qseg(-9, -3, -4, 4, 4, 10.6, 0.8, tone("#3a2a1e").L); seg(-3, -19.4, 6, -19.2, 0.6, "rgba(255,240,215,0.2)"); }
    },
    brodie: function (K, lod) {
      var p = dome(null, 0, -11, 10.5, 8); ell(p, 0, -10.5, 19, 2.8, 0.05);
      part(p, tone(K.hatM), 4.5);
      if (lod === 2) { qseg(-1, -9, 1, 2, 4, 11, 0.8, tone("#4a3a26").L); seg(-17, -12.2, 17, -10.4, 0.6, "rgba(255,240,215,0.25)"); }
    },
    adrian: function (K, lod) {
      var p = dome(null, 0, -9, 12, 10); ell(p, 0, -18.5, 7, 3.2); ell(p, 0, -8.5, 17, 2.4);
      part(p, tone(K.hatM), 5.0);
      if (lod === 2) { oval(5.0, -12.6, 1.4, 2.0, 0, tone(K.hatT || BRASS).D); seg(-6, -18.8, 6, -18.8, 0.5, "rgba(20,14,10,0.4)"); }
    },
    kepi: function (K, lod) {
      var p = polyArr([-10, -8, -10, -8, -8, -26, -8, -26, 9, -24, 9, -24, 10, -8, 10, -8], F.seed + 541, 0.1, null, true);
      part(p, tone(K.hatM), 5.0);
      sub(polyArr([-10, -8, -9.4, -14.2, 9.4, -13.8, 10, -8], F.seed + 543, 0.05), tone(K.hatB), 4, 0.6);
      part(polyArr([7.8, -9.4, 19.6, -8.2, 8.2, -5.6], F.seed + 545, 0.05), tone(BLACK), 1.4, 1);
      if (lod === 2 && K.hatT) { seg(-9.4, -14.6, 9.4, -14.2, 0.9, tone(K.hatT).L); seg(-9.6, -11.2, 9.8, -11.0, 0.7, tone(K.hatT).L); }
      if (lod === 2) oval(0.5, -25, 8.4, 1.4, 0.12, tone(K.hatM).D);
    },
    kabalak: function (K, lod) {
      var p = dome(null, 0, -10, 13, 12.5); polyArr([-13.5, -11, 13.5, -11, 13.5, -6.5, -13.5, -6.5], 0, 0, p); polyArr([-4, -21, 0, -25, 4, -21], 0, 0, p);
      part(p, tone(K.hatM), 5.0);
      if (lod === 2) for (var i = 0; i < 4; i++) qseg(-12 + i * 2, -9 - i * 3.2, 0, -12 - i * 3.6, 12.4 - i * 2.2, -8 - i * 3.0, 0.5, "rgba(30,20,10,0.4)");
    },
    kalpak: function (K, lod) {
      begin(); pt(-11, -9); pt(-12.5, -29);
      for (var i = 0; i <= 8; i++) pt(-12.5 + i * 3.1, -29 - (i % 2 ? 2.2 : 0));
      pt(11, -9);
      var p = sharp(F.seed + 551, 0.2);
      part(p, tone(K.hatM), 5.0);
      if (lod === 2) {
        var g = F.g, T = tone(K.hatM), c = cs(mx(T.lit, [255, 248, 236], 0.25));
        g.save(); F.depth++; g.clip(p);
        for (var y = -27; y < -9; y += 3.4) for (var x = -12 + ((y * 7) & 3); x < 12; x += 4) { g.strokeStyle = c; g.lineWidth = 0.6; g.beginPath(); g.arc(x, y, 1.2, 0.3, 3.6); g.stroke(); }
        g.restore(); F.depth--;
      }
    },
    fez: function (K, lod) {
      part(polyArr([-9, -9, -7, -26, 7, -26, 9, -9], F.seed + 561, 0.1), tone(K.hatM), 4.6);
      if (lod >= 1) {
        var g = F.g; g.lineCap = "round";
        qseg(0, -26, -6, -24, -9, -15, 1.6, tone(K.hatB).L);
        oval(-9, -14.6, 1.4, 2.4, 0.2, tone(K.hatB).L);
      }
      if (lod === 2) oval(0, -26, 7, 1.2, 0, tone(K.hatM).D);
    },
    papakha: function (K, lod) {
      begin(); pt(-13, -9); pt(-15, -33);
      for (var j = 0; j <= 10; j++) pt(-15 + j * 3, -33 - (j % 2 ? 2.8 : 0));
      pt(13, -9);
      part(sharp(F.seed + 571, 0.3), tone(K.hatM), 5.4);
    },
    zucchetto: function (K) { part(dome(null, -2, -10.4, 8.6, 4.2, -0.1), tone(K.hatM), 2.4, 1); },
    biretta: function (K, lod) {
      var p = polyArr([-11, -9, -11, -20, 11, -20, 11, -9], F.seed + 581, 0.1);
      polyArr([-9, -20, -5, -26, -1, -20], 0, 0, p); polyArr([1, -20, 5, -26, 9, -20], 0, 0, p); ell(p, 0, -23, 2.6, 2.6);
      part(p, tone(K.hatM), 4.4);
    },
    kalimavkion: function (K) {
      var p = polyArr([-11, -9, -12, -30, 12, -30, 11, -9], F.seed + 591, 0.1); polyArr([-14, -32, 14, -32, 14, -29, -14, -29], 0, 0, p);
      part(p, tone(K.hatM), 5.0);
    },
    top: function (K, lod) {
      var p = ell(null, 0, -10.5, 16, 2.6); polyArr([-10, -10, -10.5, -38, 10.5, -38, 10, -10], 0, 0, p);
      part(p, tone(K.hatM), 5.0);
      sub(polyArr([-10.1, -12, -10.2, -16.6, 10.2, -16.6, 10.1, -12], F.seed + 601, 0), tone(K.hatB), 3, 0.4);
      if (lod === 2) { seg(3.6 + F.lx * 2, -36, 3.2 + F.lx * 2, -18, 1.6, "rgba(255,245,230,0.16)"); }
    },
    bowler: function (K, lod) {
      var p = dome(null, 0, -11, 11, 10); ell(p, 0, -10.5, 16, 2.5);
      part(p, tone(K.hatM), 4.4);
      if (lod === 2) { sub(polyArr([-10.8, -11.6, 10.8, -11.6, 10.6, -14, -10.6, -14], F.seed + 611, 0), tone(K.hatB), 2, 0.3); seg(-3, -19.4, 4, -19.6, 0.9, "rgba(255,245,230,0.18)"); }
    },
    slouch: function (K, lod) {
      part(polyArr([-11, -11, -14, -29, -9, -28, -6, -11], F.seed + 621, 0.2, null, true), tone(K.hatM), 2.6);
      var p = dome(null, 0, -13, 11, 8); polyArr([-2, -12.4, 19, -11.2, 18, -8.8, -2, -9], 0, 0, p);
      part(p, tone(K.hatM), 4.6);
      if (lod >= 1) sub(polyArr([-11, -13.6, 11, -13.6, 11, -10.6, -11, -10.6], F.seed + 623, 0.1), tone(K.hatB), 3, 0.4);
      if (lod === 2) { oval(-10.4, -20, 1.8, 1.8, 0, tone(BRASS).L); }
      if (K.side === "au" && lod >= 1) { var g = F.g; g.lineCap = "round"; qseg(-10, -26, -18, -34, -22, -30, 2.2, tone("#3a2e22").L); }
    },
    campaign: function (K, lod) {
      var p = polyArr([-9, -12, -5, -27, 0, -23, 5, -27, 9, -12], F.seed + 631, 0.1); ell(p, 0, -11.5, 20, 2.8);
      part(p, tone(K.hatM), 4.6);
      if (lod === 2) seg(-9, -13.2, 9, -13.2, 1.0, tone(BRASS).D);
    },
    keffiyeh: function (K, lod) {
      var p = polyArr([-12.4, -8, -12.0, -13.6, -6, -16.8, 3, -16.6, 10.4, -13.4, 13.0, -8.4, 9.6, -7.8, 4, -8.6, -1.4, -6.4, -3.6, -1.6, -4.0, 6, -6.6, 9.8, -10.6, 7.6, -12.8, 1], F.seed + 641, 0.3, null, true);
      part(p, tone(K.hatM), 3.6);
      if (lod === 2) {
        var g = F.g, c = tone(K.hatT || "#a8342c").L;
        g.save(); F.depth++; g.clip(p);
        for (var i = -16; i < 14; i += 3.4) seg(i, -18, i - 4, 12, 0.5, c);
        for (var j = -16; j < 12; j += 3.4) seg(-14, j, 14, j - 3, 0.5, c);
        g.restore(); F.depth--;
      }
      var ag = ell(null, 0.4, -12.4, 13.2, 2.4); part(ag, tone(K.hatB), 1, 3);
      if (lod === 2) seg(-12.6, -14.6, 12.6, -14.8, 0.8, F.M.inkS);
    },
    keffiyehBack: function (K) { part(polyArr([-6, -12, -14, -6, -18.6, 4, -18, 24, -8, 23, 0, 17, 3, 11], F.seed + 645, 0.3, null, true), tone(K.hatM), 3); },
    turban: function (K, lod) {
      var p = dome(null, 0, -11, 14, 10); ell(p, 1, -17, 11.5, 7, 0.1);
      part(p, tone(K.hatM), 4.6);
      if (lod === 2) { qseg(-12, -12, 0, -20, 12, -14, 0.6, "rgba(30,20,10,0.4)"); qseg(-10, -16, 2, -23, 11, -18, 0.6, "rgba(30,20,10,0.4)"); }
    },
    sailor: function (K, lod) {
      var p = ell(null, 0, -15, 14, 4); polyArr([-11, -15, 11, -15, 11, -10, -11, -10], 0, 0, p);
      part(p, tone(K.hatM), 3.2);
      sub(polyArr([-11, -13.6, 11, -13.6, 11, -10, -11, -10], F.seed + 651, 0), tone(K.hatB), 2, 0.5);
      if (lod === 2) { seg(-10.4, -11, -13.6, -4, 1.0, tone(K.hatB).D); seg(-9.4, -11, -11.4, -3.4, 1.0, tone(K.hatB).D); }
    },
    flatcap: function (K, lod) {
      var p = dome(null, 0, -11, 12.5, 7.5); polyArr([6, -11.4, 19, -10, 18, -7.6, 6, -7.2], 0, 0, p);
      part(p, tone(K.hatM), 4.4);
      if (lod === 2) { qseg(-10, -12, 0, -18.6, 11, -12, 0.5, "rgba(20,14,10,0.4)"); dot(0, -18.6, 1.0, tone(K.hatB).L); }
    },
    nurse: function (K, lod) {
      part(polyArr([-12, -14, 10, -13, 12.4, -8, -6, -6, -16, 14, -21, 22, -12, 6, -13, -4], F.seed + 661, 0.3, null, true), tone(K.hatM), 3.6);
      sub(polyArr([-7, -8.8, 11.4, -10.2, 11.8, -7.4, -6.6, -6.2], F.seed + 663, 0.1), tone(K.hatM), 1.5, 0.4);
      if (lod >= 1) { var r = tone(K.hatB).L; F.g.fillStyle = r; F.g.fillRect(3.4, -10.6, 1.4, 3.6); F.g.fillRect(2.3, -9.5, 3.6, 1.4); }
    },
    womanhat: function (K, lod) {
      var p = ell(null, 0, -12, 20, 3.5, -0.08); dome(p, -1, -15.6, 10, 6.4);
      part(p, tone(K.hatM), 3.8);
      sub(polyArr([-10.6, -13.8, 9.0, -14.6, 9.0, -12.0, -10.6, -11.4], F.seed + 671, 0.1), tone(K.hatB), 2, 0.4);
      if (lod >= 1) {
        if (K.feather) part(polyArr([-6, -19, -12, -25, -13, -31, -6, -33, -2, -31.4, -7.4, -28, -4, -21], F.seed + 673, 0.3, null, true), tone(K.hatT || WHITE), 2.4, 2);
        else { part(ell(null, 6.6, -16.4, 3.0, 2.6), tone(K.hatT || "#b8342c"), 1.4, 2); }
      }
    },
    bun: function () { },
    scarf: function (K, lod) {
      var p = polyArr([-14.6, 4, -14, -8, -7, -16.2, 3, -17.6, 10.4, -13.4, 13.2, -7.0, 9.4, -6.2, 3.4, -6.4, -0.6, -2.0, -0.6, 4.2, 1.8, 9.2, 6.4, 11.8, 9.8, 12.8, 8.4, 15.2, 2.4, 15.0, -4.4, 12.6, -9.6, 10.2], F.seed + 681, 0.3, null, true);
      part(p, tone(K.hatM), 3.6);
      if (lod === 2) {
        var g = F.g, c = tone(K.hatB).L;
        g.save(); F.depth++; g.clip(p);
        for (var y = -16; y < 16; y += 4.2) for (var x = -14 + (((y + 16) / 4.2) & 1) * 2.1; x < 12; x += 4.2) dot(x, y, 0.75, c);
        g.restore(); F.depth--;
      }
    },
    scarfBack: function (K) { part(polyArr([-10, -8, -15.4, 0, -17, 22, -7, 24, 1, 17, 3, 12], F.seed + 685, 0.3, null, true), tone(K.hatM), 3); },
    bare: function () { }
  };

  /* ================= props ================= */
  /* A rifle from butt (bx,by) to muzzle (mx,my) in figure space; bayonet adds a blade beyond the muzzle. */
  function rifle(bx, by, mx2, my2, bay, seed) {
    var dx = mx2 - bx, dy = my2 - by, L = sqrt(dx * dx + dy * dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    function P2(a, b) { pt(bx + ux * a + nx * b, by + uy * a + ny * b); }
    begin();
    P2(0, -3.0); P2(0, 3.6); P2(L * 0.06, 3.8); P2(L * 0.26, 1.8); P2(L * 0.31, 1.7); P2(L * 0.86, 1.6); P2(L * 0.86, 0.9); P2(L, 0.9); P2(L, -0.9);
    P2(L * 0.86, -0.9); P2(L * 0.86, -1.7); P2(L * 0.31, -1.9); P2(L * 0.25, -1.6); P2(L * 0.08, -2.6);
    var p = sharp(seed + 701, 0.1);
    part(p, tone(WOOD), 1.6, 1);
    if (F.lod >= 1) {
      begin(); P2(L * 0.84, 1.0); P2(L, 1.0); P2(L, -1.0); P2(L * 0.84, -1.0);
      if (F.lod === 2) { P2(L * 0.84, -1.0); }
      flat(sharp(0, 0), tone(STEEL).D);
      begin(); P2(L * 0.3, -1.9); P2(L * 0.42, -1.9); P2(L * 0.42, -1.0); P2(L * 0.3, -1.0); flat(sharp(0, 0), tone(STEEL).L);
      if (F.lod === 2) {
        seg(bx + ux * L * 0.36 + nx * -1.9, by + uy * L * 0.36 + ny * -1.9, bx + ux * L * 0.36 + nx * -4.4, by + uy * L * 0.36 + ny * -4.4, 1.1, tone(STEEL).L);
        seg(bx + ux * L * 0.6 + nx * 1.7, by + uy * L * 0.6 + ny * 1.7, bx + ux * L * 0.6 - nx * 1.7, by + uy * L * 0.6 - ny * 1.7, 0.9, tone(STEEL).D);
        qseg(bx + ux * L * 0.12 + nx * 3.4, by + uy * L * 0.12 + ny * 3.4, bx + ux * L * 0.4 + nx * 7, by + uy * L * 0.4 + ny * 7, bx + ux * L * 0.66 + nx * 1.6, by + uy * L * 0.66 + ny * 1.6, 0.9, tone("#5a4a30").L);
      }
    }
    if (bay) {
      begin(); P2(L - 2, -0.8); P2(L + 36, -0.3); P2(L + 40, 0.4); P2(L - 2, 1.2);
      part(sharp(seed + 709, 0.05), tone("#c8ccd0"), 0.8, 3);
    }
  }
  function drawRifleMode(mode, hF, hB, P, seed) {
    if (mode === "ground") rifle(hF[0] + 3, 2, hF[0] + 5, hF[1] - 38, false, seed);
    else if (mode === "shoulder") { var r = -0.42, s1 = sin(r), c1 = cos(r); rifle(hB[0] - s1 * -6, hB[1] + c1 * 6, hB[0] - s1 * -104 * -1 + 0, hB[1] - c1 * 104, false, seed); }
    else if (mode === "port") { var r2 = -0.95, s2 = sin(r2), c2 = cos(r2); rifle(hF[0] - s2 * 36, hF[1] + c2 * 36, hF[0] + s2 * 80, hF[1] - c2 * 80, false, seed); }
    else if (mode === "aim" || mode === "charge") {
      var ang = (mode === "aim" ? -PI / 2 : -PI / 2 + 0.28) + (P.rifleTilt || 0), s3 = sin(ang), c3 = cos(ang);
      /* rotate(ang) maps local (0, y) to (-y sin, y cos): butt at y = -40, muzzle at y = +78 */
      rifle(hF[0] + 40 * s3, hF[1] - 40 * c3, hF[0] - 78 * s3, hF[1] + 78 * c3, mode === "charge", seed);
    }
  }

  /* ================= seats ================= */
  var SEATC = { chair: "#6e4a2e", stool: "#6e4a2e", crate: "#9a7a4a", rock: "#837a6c" };
  function seat(k, seed) {
    var T = tone(SEATC[k] || SEATC.chair), g = F.g;
    if (k === "crate") {
      var p = polyArr([-30, -42, 32, -42, 32, 0, -30, 0], seed + 801, 0.3);
      part(p, T, 12);
      if (F.lod >= 1) {
        var c = F.M.inkS;
        seg(-30, -29, 32, -29, F.iw * 0.6, c); seg(-30, -15, 32, -15, F.iw * 0.6, c); seg(-2, -42, -2, 0, F.iw * 0.6, c);
        if (F.lod === 2) { g.globalAlpha = 0.5; g.fillStyle = tone("#2a1e14").D; g.fillRect(6, -26, 16, 3); g.fillRect(6, -21, 10, 2.4); g.globalAlpha = 1; for (var i = 0; i < 4; i++) dot(-27 + (i % 2) * 57, -39 + (i >> 1) * 36, 0.8, F.M.inkS); }
      }
    } else if (k === "rock") {
      part(polyArr([-36, 0, -32, -24, -18, -39, 6, -44, 26, -37, 37, -19, 40, 0], seed + 811, 0.6, null, true), T, 14);
      if (F.lod === 2) { qseg(-14, -36, -6, -24, 2, -10, F.iw * 0.5); qseg(14, -38, 18, -26, 30, -16, F.iw * 0.5); }
    } else if (k === "stool") {
      part(polyArr([-14, -40, -8, -40, -18, 0, -24, 0], seed + 821, 0.2), T, 2);
      part(polyArr([14, -40, 20, -40, 28, 0, 22, 0], seed + 823, 0.2), T, 2);
      part(polyArr([-18, -44, 22, -44, 22, -38, -18, -38], seed + 825, 0.2), T, 2.5);
    } else {
      part(polyArr([-23, -42, -18, -42, -13, -112, -20, -114], seed + 831, 0.2), T, 2.5);
      part(polyArr([-21.5, -106, -11, -106, -11, -100, -21.5, -100], seed + 833, 0.2), T, 2);
      part(polyArr([-19, -40, -14, -40, -14, 0, -19, 0], seed + 835, 0.2), T, 2);
      part(polyArr([16, -40, 21, -40, 21, 0, 16, 0], seed + 837, 0.2), T, 2);
      part(polyArr([-17, -17, 19, -17, 19, -14, -17, -14], seed + 839, 0.2), T, 1.5);
      part(polyArr([-20, -44, 22, -44, 22, -38, -20, -38], seed + 841, 0.2), T, 2.5);
    }
  }

  /* ================= one figure ================= */
  var FALLP = { aF: [0.5, 0.5], aB: [-0.4, 0.3], lF: [0.18, -0.35], lB: [-0.08, 0.05] };
  function body(g, a, P, K, t, S, rot) {
    var C = a.C, small = K.small, sm = small ? 0.72 : 1, wk = small ? 0.84 : 1, lod = F.lod, seed = F.seed;
    var cur = a.act(t), act = cur.act;
    var fallU = F.fallU;
    if (fallU > 0) {
      P = Object.assign({}, P);
      P.aF = [lerp(P.aF[0], FALLP.aF[0], fallU), lerp(P.aF[1], FALLP.aF[1], fallU)];
      P.aB = [lerp(P.aB[0], FALLP.aB[0], fallU), lerp(P.aB[1], FALLP.aB[1], fallU)];
      P.lF = [lerp(P.lF[0], FALLP.lF[0], fallU), lerp(P.lF[1], FALLP.lF[1], fallU)];
      P.lB = [lerp(P.lB[0], FALLP.lB[0], fallU), lerp(P.lB[1], FALLP.lB[1], fallU)];
      P.head = (P.head || 0) * (1 - fallU) - 0.25 * fallU;
      P.sit = false;
    }
    var hip = [P.hx || 0, (-86 + (P.hy || 0)) * sm];
    var lean = P.lean || 0;
    U = [cos(lean), sin(lean)]; VV = [sin(lean), -cos(lean)];
    var ts = LEN.torso * sm;
    var sh = [hip[0] + sin(lean) * ts, hip[1] - cos(lean) * ts];
    var nk = [sh[0] + sin(lean) * LEN.neck, sh[1] - cos(lean) * LEN.neck];
    var ha = lean + (P.head || 0), HS = small ? 1.08 : 1.12;
    var hd = [nk[0] + sin(ha) * LEN.head * 0.92 * HS, nk[1] - cos(ha) * LEN.head * 0.92 * HS];
    var lB = limbPts(hip, P.lB, 44 * sm, 42 * sm), lF = limbPts(hip, P.lF, 44 * sm, 42 * sm);
    var shA = V(sh, 0, -2.5);
    var aB = limbPts(shA, P.aB, LEN.ua * sm * 1.0, LEN.fa * sm), aF = limbPts(shA, P.aF, LEN.ua * sm, LEN.fa * sm);
    var hF = [aF[4], aF[5]], hB = [aB[4], aB[5]];
    var tp = TORSO[K.k] || TORSO.def, ct = K.coatT, longCoat = ct === "dress" || ct === "robe";
    var rifleOn = C.rifle && P.rifle && !fallU ? P.rifle : (C.rifle && P.rifle && fallU ? "ground" : null);
    var gas = !!C.gasmask; K.gas = gas;
    var holdF = rifleOn === "ground" || rifleOn === "port" || rifleOn === "aim" || rifleOn === "charge" || (C.pistol && P.pistol) || C.flag || C.cane || C.lamp ? "fist" : "open";
    var holdB = rifleOn === "shoulder" || rifleOn === "aim" || rifleOn === "charge" || C.bag || (P.binoc && C.binoc) ? "fist" : "open";
    if (act === "point") holdF = "point";
    if (act === "salute") holdF = "flat";
    if (C.paper && P.paper) holdF = "open";
    var skinC = K.skin, coatC = K.coat;

    /* --- behind the body: cape, far arm, pack --- */
    if (K.cape || C.cape) {
      begin(); vpt(sh, 7, 1); vpt(sh, -8, 3.4); vpt(sh, -16, -18); pt(sh[0] - 30, hip[1] + 62); pt(sh[0] - 30, hip[1] + 62); pt(hip[0] - 2, hip[1] + 66); pt(hip[0] + 8, hip[1] + 46); vpt(sh, 13, -18);
      part(smooth(seed + 901, 0.5), tone(K.cape || "#8a9282"), 9);
    }
    sleeve(aB, K, true, wk, seed + 0, longCoat && K.cloak ? K.cloak : coatC);
    if (C.bag) { F.back = true; part(polyArr([hB[0] - 9, hB[1] + 1, hB[0] + 9, hB[1] + 1, hB[0] + 10, hB[1] + 15, hB[0] - 10, hB[1] + 15], seed + 911, 0.3, null, false), tone("#5a3a24"), 4); F.back = false; }
    hand(hB[0], hB[1], aB[4] - aB[2], aB[5] - aB[3], holdB, skinC, wk, seed + 921);
    if (C.pack) {
      var px = sh[0] - U[0] * 13, py = sh[1] + 6, cl = cos(lean), sl = sin(lean);
      begin(); ptsFrame([-1, -12.8, 34, -13.6, 34.6, 2.4, 0, 2.8], px, py, -sl, cl, 1);
      var pk = smooth(seed + 931, 0.35);
      begin(); capsule(px - cl * 15 + sl * 1, py - sl * 15 - cl * 1, 4.4, px + cl * 3.5 + sl * 1, py + sl * 3.5 - cl * 1, 4.4);
      smooth(seed + 933, 0.3, pk);
      part(pk, tone(K.side === "de" ? "#6a4a32" : K.N && K.N.web ? (K.side === "uk" || K.side === "in" || K.side === "us" ? "#8f8259" : "#6f6448") : "#7a6a48"), 6);
      if (lod === 2) { seg(px - sl * 6 - cl * 13.5, py + cl * 6 - sl * 13.5, px - sl * 6 + cl * 2.4, py + cl * 6 + sl * 2.4, F.iw * 0.5); }
    }

    /* --- legs --- */
    if (!longCoat) {
      leg(lB, K, true, P, sm, seed + 1000);
      leg(lF, K, false, P, sm, seed + 2000);
    } else {
      /* only the shoes show under a long skirt */
      F.back = true; foot(lB[4], lB[5], P.sit ? 0 : (P.footTilt || 0), K, sm * 1.04, seed + 1083); F.back = false;
      if (!P.sit) foot(lF[4], lF[5], P.footTilt || 0, K, sm * 1.04, seed + 2083);
    }

    /* --- coat skirt, torso and its details --- */
    var wa = tp[2] * wk;
    var sk = skirtShape(K, P, hip, lB, lF, wa, seed);
    if (sk) part(sk, tone(coatC), 9);
    if (longCoat && P.sit) foot(lF[4], lF[5], 0, K, sm * 1.04, seed + 2083);
    if (K.apron && !P.sit && sk) {
      begin(); vpt(hip, -wa * 0.2, 4); vpt(hip, wa + 1.4, 4); pt(lerp(hip[0] + wa, max(lF[4], hip[0] + 20), 0.8) + 3, -10); pt(hip[0] - 2, -10);
      part(smooth(seed + 941, 0.3), tone(K.apron), 4, 2);
    }
    var tor = torsoShape(sh, hip, tp, wk, seed);
    part(tor, tone(coatC), 7.5);
    if (K.cloak && longCoat) {
      begin(); vpt(sh, 3, 2.6); vpt(sh, -tp[1] - 2, -1); vpt(sh, -tp[1] - 3.4, -26); pt(hip[0] - wa - 8, P.sit ? hip[1] + 14 : hip[1] + 64); pt(hip[0] - wa - 8, P.sit ? hip[1] + 14 : hip[1] + 64); pt(hip[0] - 2, P.sit ? hip[1] + 10 : hip[1] + 60); vpt(hip, 1, 10); vpt(sh, 1, -18);
      part(smooth(seed + 951, 0.4), tone(K.cloak), 6);
      if (lod === 2 && K.k === "arab") { var gc = tone(GOLD).L; qseg(V(sh, 2, 2)[0], V(sh, 2, 2)[1], V(sh, 0.5, -24)[0], V(sh, 0.5, -24)[1], V(hip, 1, 10)[0], V(hip, 1, 10)[1], 0.9, gc); }
    }
    /* collar, shirt front, tie */
    var ch = tp[0] * wk;
    if (K.shirt && (ct === "frock" || ct === "suit" || ct === "great") && !K.sailor) {
      begin(); vpt(sh, 4.4, 2.2); vpt(sh, 9.6, 1.6); vpt(sh, ch - 1.4, -4); vpt(sh, ch - 2.2, ct === "great" ? -8 : -15); vpt(sh, 6.2, -6);
      part(smooth(seed + 961, 0.2), tone(K.shirt), 2, 3);
      if (K.tie && lod >= 1) {
        if (K.scarfTie) { begin(); vpt(sh, 5, 2.2); vpt(sh, ch - 1.4, -1.2); vpt(sh, ch - 3.4, -7); vpt(sh, 6.4, -2.4); part(smooth(seed + 963, 0.2), tone(K.tie), 1.5, 2); }
        else { begin(); vpt(sh, 8.4, 0.8); vpt(sh, 10.6, 0.6); vpt(sh, 11.2, -3); vpt(sh, ch - 2.6, ct === "great" ? -8 : -14); vpt(sh, 8.8, -3); part(smooth(seed + 965, 0.15), tone(K.tie), 1.2, 3); }
      }
      if (lod >= 1 && ct !== "great") { var l1 = V(sh, 5, 1.6), l2 = V(sh, ch - 3.4, -16), l3 = V(sh, ch - 0.6, -4.4); qseg(l1[0], l1[1], l3[0], l3[1], l2[0], l2[1], F.iw * 0.7); }
    }
    if (K.sailor && lod >= 1) {
      begin(); vpt(sh, 5.2, 2.0); vpt(sh, ch - 0.6, -3.6); vpt(sh, ch - 4.8, -16); vpt(sh, 4.4, -4);
      part(smooth(seed + 967, 0.2), tone("#e8e2d2"), 1.5, 3);
      begin(); vpt(sh, -tp[1] + 0.6, 1.6); vpt(sh, 2, 3); vpt(sh, 2, -12); vpt(sh, -tp[1] - 0.6, -13);
      part(sharp(seed + 969, 0.2), tone(coatC), 3, 2);
      if (lod === 2) { var s1 = V(sh, -tp[1] + 1.8, -11), s2 = V(sh, 0.8, -10.6); seg(s1[0], s1[1], s2[0], s2[1], 0.8, tone("#e8e2d2").L); }
    }
    if (K.childSailor && lod >= 1) {
      begin(); vpt(sh, -9, 2); vpt(sh, 6, 2.4); vpt(sh, ch - 1, -3); vpt(sh, ch - 4, -12); vpt(sh, 2, -7); vpt(sh, -10, -9);
      part(smooth(seed + 971, 0.2), tone("#e8e2d2"), 2, 2);
    }
    /* belt and webbing */
    var beltCol = K.belt || (ct === "great" && !K.shirt ? null : null);
    if (K.web && (K.k === "soldier") && lod >= 1) {
      var w1 = V(sh, 3.2, 1.6), w2 = V(hip, wa * 0.42, 6);
      seg(w1[0], w1[1], w2[0], w2[1], 2.6 + F.iw * 2, F.M.inkS); seg(w1[0], w1[1], w2[0], w2[1], 2.6, tone(K.web).L);
      if (gas) { /* the box respirator's haversack on the chest */
        begin(); vpt(sh, 3, -7); vpt(sh, ch + 2.4, -8); vpt(sh, ch + 3, -24); vpt(sh, 2.4, -24);
        part(smooth(seed + 973, 0.2), tone("#857a52"), 3);
      }
    }
    if (K.sam && lod >= 1) {
      var s3 = V(sh, ch - 4, -1.5), s4 = V(hip, -wa * 0.6, 6.5);
      seg(s3[0], s3[1], s4[0], s4[1], 2.4 + F.iw * 2, F.M.inkS); seg(s3[0], s3[1], s4[0], s4[1], 2.4, tone(K.belt).L);
    }
    if (beltCol && (ct === "great" || ct === "officer" || ct === "frock" || K.k === "tsar")) {
      begin(); vpt(hip, -wa - 1.2, 2.6); vpt(hip, wa + tp[3] * 0.4 + 1.2, 2.6); vpt(hip, wa + tp[3] * 0.4 + 1.4, 7.8); vpt(hip, -wa - 1.4, 7.8);
      part(sharp(seed + 975, 0.15), tone(beltCol), 2.2, 3);
      if (lod >= 1) { var bk = V(hip, wa * 0.66, 5.2); oval(bk[0], bk[1], 2.0, 2.8, lean, tone(K.metal || BRASS).L); }
      if (K.k === "soldier" && lod === 2) {
        for (var pc = 0; pc < 2; pc++) { begin(); vpt(hip, wa * (0.0 + pc * 0.42) - 1, 8.6); vpt(hip, wa * (0.0 + pc * 0.42) + 4.4, 8.6); vpt(hip, wa * (0.0 + pc * 0.42) + 4.6, 14.2); vpt(hip, wa * (0.0 + pc * 0.42) - 1.2, 14.4); part(smooth(seed + 977 + pc, 0.15), tone(K.web || K.belt), 1.5, 3); }
      }
    }
    if (ct === "dress" && lod >= 1) {
      begin(); vpt(hip, -wa - 0.6, 3.4); vpt(hip, wa + 0.8, 3.4); vpt(hip, wa + 0.8, 7.4); vpt(hip, -wa - 0.6, 7.4);
      sub(sharp(seed + 979, 0.1), tone(K.apron ? WHITE : mx(hx(coatC), [0, 0, 0], 0.3)), 1.5, 0.5);
      if (K.apron) { begin(); vpt(sh, 2, -2); vpt(sh, ch - 0.8, -3.4); vpt(hip, wa + 0.8, 7.4); vpt(hip, 1, 7.4); part(smooth(seed + 981, 0.2), tone(K.apron), 2.5, 2);
        if (lod >= 1) { var cc = V(sh, ch * 0.62, -11), rr = tone("#ad2f28").L; F.g.fillStyle = rr; F.g.fillRect(cc[0] - 0.8, cc[1] - 2.6, 1.6, 5.2); F.g.fillRect(cc[0] - 2.6, cc[1] - 0.8, 5.2, 1.6); } }
      if (K.shirt && !K.apron) { begin(); vpt(sh, 4.6, 3.6); vpt(sh, 9.4, 3.4); vpt(sh, 10.4, -1.6); vpt(sh, 4.0, -1.2); part(smooth(seed + 983, 0.15), tone(K.shirt), 1, 3); }
    }
    /* buttons, pockets, decorations */
    if (lod === 2) {
      var met = tone(K.metal || BRASS).L;
      if (ct === "great" && !K.shirt) { for (var bi = 0; bi < 4; bi++) { var b1 = V(sh, ch * 0.5, -6 - bi * 9.6), b2 = V(sh, ch * 0.84, -6 - bi * 9.6); dot(b1[0], b1[1], 1.1, met); dot(b2[0], b2[1], 1.1, met); } }
      else if (ct === "officer" || (ct === "great" && K.k === "lenin")) { for (var bj = 0; bj < 5; bj++) { var b3 = V(sh, ch * 0.78, -5 - bj * 9); dot(b3[0], b3[1], 1.05, met); } }
      else if (ct === "robe" && K.k === "priest") { for (var bm = 0; bm < 9; bm++) { var b5 = V(sh, ch * 0.92, -4 - bm * 5.6); dot(b5[0], b5[1], 0.7, tone("#3a3436").L); } }
      if (ct === "officer" || (K.k === "soldier" && ct === "great")) {
        begin(); vpt(sh, ch * 0.28, -9.6); vpt(sh, ch * 0.86, -9.6); vpt(sh, ch * 0.86, -13.6); vpt(sh, ch * 0.28, -13.4);
        sub(sharp(seed + 985, 0.1), tone(coatC), 1.5, 0.5);
      }
      if (K.decor && !C.medals) {
        var st = V(sh, ch * 0.5, -22); star(st[0], st[1], 2.6, tone(K.decor === 2 ? "#d8dcdf" : GOLD).L);
        var rb = V(sh, ch * 0.42, -12); oval(rb[0], rb[1], 2.6, 0.9, lean, tone("#a3392d").L);
      }
      if (K.roman) { var rc = V(sh, 7.6, 1.2); oval(rc[0], rc[1], 1.2, 1.4, 0, tone(WHITE).L); }
    }
    if (K.cross && lod >= 1) {
      var c1 = V(sh, 6.4, 1.6), c2 = V(sh, ch * 0.6, -22);
      qseg(c1[0], c1[1], c2[0] - 4, c2[1] - 6, c2[0], c2[1] - 2.4, 0.6, tone(GOLD).L);
      var cc2 = tone(GOLD).L; F.g.fillStyle = cc2; F.g.fillRect(c2[0] - 0.9, c2[1] - 2.6, 1.8, 6.4); F.g.fillRect(c2[0] - 2.6, c2[1] - 0.9, 5.2, 1.8);
    }
    if (K.mozzetta && lod >= 1) {
      begin(); vpt(sh, -tp[1] - 1.6, 1.4); vpt(sh, ch, 1.6); vpt(sh, ch + 1.6, -16); vpt(sh, -tp[1] - 2.6, -17);
      part(smooth(seed + 987, 0.3), tone(K.mozzetta), 4);
    }
    if (C.medals && lod >= 1) {
      for (var mi = 0; mi < 3; mi++) {
        var mp = V(sh, ch * 0.42 + mi * 2.6, -10 - mi * 0.6);
        F.g.fillStyle = tone(["#a3392d", "#2e3e7a", "#d8c890"][mi]).L; F.g.fillRect(mp[0] - 1.2, mp[1] - 1.6, 2.4, 3);
        dot(mp[0], mp[1] + 3.4, 1.2, tone(GOLD).L);
      }
    }
    if (C.epaul && lod >= 1) {
      var ep = V(sh, 1.2, 1.2);
      var epp = ell(null, ep[0], ep[1], 9.4, 3.6, lean); part(epp, tone(GOLD), 1.6, 2);
      if (lod === 2) for (var fi = -3; fi <= 3; fi++) seg(ep[0] + fi * 2.4, ep[1] + 2.2, ep[0] + fi * 2.5, ep[1] + 6.2, 0.9, tone(GOLD).D);
    }
    /* sword */
    if (C.sword && !P.sit && !fallU) {
      begin(); capsule(hip[0] - 4, hip[1] + 6, 2.1, hip[0] - 26, hip[1] + 74, 1.7);
      part(smooth(seed + 991, 0.1), tone(K.k === "pasha" || K.k === "emperor" ? "#3a3030" : STEEL), 1.2, 1);
      begin(); capsule(hip[0] - 1, hip[1] + 1, 1.5, hip[0] + 5, hip[1] - 9, 1.5); part(smooth(seed + 993, 0.1), tone(BLACK), 0.8, 3);
      if (lod >= 1) oval(hip[0] - 2, hip[1] + 3, 3.2, 1.6, -0.6, tone(GOLD).L);
    }
    /* rifle at the slope, then the far hand that holds it */
    if (rifleOn === "shoulder") {
      drawRifleMode("shoulder", hF, hB, P, seed);
      hand(hB[0], hB[1], aB[4] - aB[2], aB[5] - aB[3], "fist", skinC, wk, seed + 921);
    }
    if (C.shell && P.carry) shell(sh, seed);

    /* --- neck and head --- */
    begin(); capsule(V(sh, 2.2, -1.5)[0], V(sh, 2.2, -1.5)[1], 4.7 * wk, nk[0] + U[0] * 2.2, nk[1] + U[1] * 2.2 + 2, 4.4 * wk);
    part(smooth(seed + 1101, 0.15), tone(skinC), 2.6, 1);
    if (!longCoat || K.k !== "arab") {
      var colC = K.shirt && (ct === "frock" || ct === "suit") ? K.shirt : (K.sailor || K.childSailor) ? "#e8e2d2" : K.roman ? "#1d1b1d" : coatC;
      begin(); vpt(sh, -5.6 * wk, 1.2); vpt(sh, 7.2 * wk, 1.0); vpt(sh, 8.2 * wk, 5.6); vpt(sh, -5 * wk, 6.4);
      part(smooth(seed + 1103, 0.15), tone(colC), 2.4, 3);
      if (lod === 2 && (K.trim || ct === "officer") && !K.shirt) { var tp1 = V(sh, 3.4, 2), tp2 = V(sh, 7.2, 1.8), tp3 = V(sh, 7.6, 5.2); F.g.fillStyle = tone(K.trim || "#a3392d").L; F.g.beginPath(); F.g.moveTo(tp1[0], tp1[1]); F.g.lineTo(tp2[0], tp2[1]); F.g.lineTo(tp3[0], tp3[1]); F.g.closePath(); F.g.fill(); }
    }
    g.save(); F.depth++;
    g.translate(hd[0], hd[1]); g.rotate(ha); g.scale(HS, HS);
    var iw0 = F.iw; F.iw = iw0 / HS;
    var X = expression(a, act, t, S, K, rot || fallU);
    var hatFn = HATS[K.hat];
    if (K.hat === "keffiyeh") HATS.keffiyehBack(K, lod);
    if (K.hat === "scarf") HATS.scarfBack(K, lod);
    if ((K.female || K.hat === "bun") && K.hat !== "scarf" && K.hat !== "nurse") { /* the bun sits behind the head */
      part(ell(null, -12.6, -7.4, 5.6, 5.2, 0.3), tone(K.hair), 2.4, 3);
    }
    /* skin */
    var nl = K.nose, jw = K.jaw;
    begin();
    for (var hi = 0; hi < HEAD.length; hi += 2) {
      var x = HEAD[hi], y = HEAD[hi + 1];
      if (x > 10.4 && y > -1 && y < 6.2) x = 10.4 + (x - 10.4) * nl;
      if (y > 9 && x > 0) { y += jw * 0.5; }
      if (K.female && y > 8) { x -= 0.6; }
      pt(x, y);
    }
    var head = smooth(seed + 1201, 0.18);
    part(head, tone(skinC), 4.4, 1);
    /* ear */
    if (K.hat !== "keffiyeh" && K.hat !== "scarf" && K.hat !== "nurse" && !(K.female && lod < 2)) {
      part(polyArr(EAR, seed + 1211, 0.1, null, true), tone(skinC), 1.6, 3);
      if (lod === 2) qseg(-3.6, -0.6, -2.0, 0.6, -3.2, 2.8, 0.5, F.M.inkS);
    }
    if (K.stub && lod === 2 && !gas) {
      g.globalAlpha = 0.12; begin(); pt(-0.6, 5.8); pt(4, 8.4); pt(9.6, 9.0); pt(10.6, 11.6); pt(7.6, 13.0); pt(2.6, 11.8); pt(-1.4, 8.4);
      flat(smooth(0, 0), F.M.inkS); g.globalAlpha = 1;
    }
    drawHair(K, lod);
    if (gas) gasMask(lod);
    else face(K, X, lod, act);
    moustache(K, lod);
    if (C.glasses && !gas) {
      g.strokeStyle = F.M.inkS; g.lineWidth = 0.6;
      g.beginPath(); g.arc(5.6, -0.8, 2.9, 0, TAU); g.moveTo(11.6, -0.9); g.ellipse(10.2, -0.9, 1.4, 2.6, 0, 0, TAU); g.moveTo(8.5, -1.3); g.lineTo(8.8, -1.3); g.moveTo(2.7, -1.0); g.lineTo(-2.2, -0.6); g.stroke();
      if (lod >= 1) { g.globalAlpha = 0.35; dot(5.0, -1.8, 1.2, "rgba(255,250,235,1)"); g.globalAlpha = 1; }
    }
    if (hatFn && K.hat !== "bare" && K.hat !== "bun") hatFn(K, lod);
    F.iw = iw0;
    g.restore(); F.depth--;
    if (gas && lod >= 1) {
      /* hose from the face piece down to the haversack */
      var c0 = cos(ha) * HS, s0 = sin(ha) * HS, mxp = hd[0] + c0 * 13 - s0 * 11, myp = hd[1] + s0 * 13 + c0 * 11, tx = V(sh, tp[0] * 0.7, -10);
      g.lineCap = "round";
      qseg(mxp, myp, mxp + 6, myp + 14, tx[0], tx[1], 3.4 + F.iw * 2, F.M.inkS);
      qseg(mxp, myp, mxp + 6, myp + 14, tx[0], tx[1], 3.4, tone("#4e4a3c").L);
    }
    if (C.bundle) part(ell(null, hd[0], hd[1] - 22, 16, 9), tone("#a8875a"), 5);

    /* --- in front: rifle, front arm, things in hand --- */
    if (rifleOn && rifleOn !== "shoulder") drawRifleMode(rifleOn, hF, hB, P, seed);
    if (C.cane) { begin(); capsule(hF[0], hF[1], 1.5, hF[0] + 8, 0, 1.3); part(smooth(seed + 1301, 0.1), tone("#3a2618"), 0.8, 3); }
    if (C.flag && P.flagUp !== false) flag(C, hF, P, seed);
    if (C.binoc && P.binoc) {
      var bx0 = hd[0] + 5, by0 = hd[1] - 4.4;
      part(polyArr([bx0, by0 - 3.6, bx0 + 15, by0 - 4.4, bx0 + 15, by0 + 4.6, bx0, by0 + 4.2], seed + 1311, 0.1), tone(BLACK), 2, 1);
      if (lod === 2) { seg(bx0 + 12.6, by0 - 4, bx0 + 12.6, by0 + 4.2, 1.2, tone(BRASS).L); }
    }
    sleeve(aF, K, false, wk, seed + 300, longCoat && K.cloak ? K.cloak : coatC);
    if (C.paper && P.paper) paper(hF, P, seed);
    hand(hF[0], hF[1], aF[4] - aF[2], aF[5] - aF[3], holdF, skinC, wk, seed + 1321);
    if (C.pistol && P.pistol) {
      var pa = P.pistolAng || 0, pc2 = cos(pa), ps2 = sin(pa);
      begin(); [0, -4, 17, -4, 17, 0.6, 5.4, 0.6, 5.4, 7.6, 0.6, 7.8, 0, 1].forEach(function (v, i, arr) { if (i % 2 === 0) pt(hF[0] + pc2 * v - ps2 * arr[i + 1], hF[1] + ps2 * v + pc2 * arr[i + 1]); });
      part(sharp(seed + 1331, 0.05), tone("#2a2a2c"), 1.4, 3);
    }
    if (C.lamp) {
      var lx0 = hF[0], ly0 = hF[1] + 2;
      part(polyArr([lx0 - 4, ly0, lx0 + 4, ly0, lx0 + 4.6, ly0 + 11, lx0 - 4.6, ly0 + 11], seed + 1341, 0.1), tone(BRASS), 2, 3);
      F.g.fillStyle = "rgba(255,214,140,0.95)"; F.g.fillRect(lx0 - 2.6, ly0 + 2.2, 5.2, 6.4);
      if (GW.A && GW.A.glow) GW.A.glow(F.g, lx0, ly0 + 5, 46, "#ffc880", 0.45, "lighter");
    }
    if (C.camera) camera(seed);
    return { head: hd, hand: hF };
  }

  function star(x, y, r, css) {
    var g = F.g; g.fillStyle = css; g.beginPath();
    for (var i = 0; i < 10; i++) { var an = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; if (i) g.lineTo(x + cos(an) * rr, y + sin(an) * rr); else g.moveTo(x + cos(an) * rr, y + sin(an) * rr); }
    g.closePath(); g.fill();
  }
  function gasMask(lod) {
    var p = polyArr([3.0, -8.4, 11.2, -7.0, 14.6, -2.6, 16.0, 3.2, 14.8, 8.8, 11.4, 13.0, 6.0, 14.2, 1.2, 11.0, 0.2, 2.0, 1.0, -4.8], F.seed + 1401, 0.2, null, true);
    part(p, tone("#7d7a58"), 3.4);
    var gl = tone("#c9d2c2");
    part(ell(null, 6.6, -2.2, 2.7, 2.7), gl, 1.2, 3);
    part(ell(null, 12.0, -2.4, 1.5, 2.4), gl, 1.0, 3);
    if (lod >= 1) { part(ell(null, 14.6, 7.0, 2.6, 2.2), tone("#4e4a3c"), 1, 3); seg(2.0, -6.4, -9.0, -4.4, 1.3, tone("#4e4a3c").L); }
    if (lod === 2) { dot(5.8, -3.2, 0.8, "rgba(255,255,245,0.8)"); }
  }
  function paper(hF, P, seed) {
    var a = P.paperAng || -0.3, c = cos(a), s = sin(a);
    begin(); [-4, -18, 11, -18, 11, 2, -4, 2].forEach(function (v, i, arr) { if (i % 2 === 0) pt(hF[0] + c * v - s * arr[i + 1], hF[1] + s * v + c * arr[i + 1]); });
    part(sharp(seed + 1501, 0.15), tone(PAPER), 2, 3);
    if (F.lod === 2) for (var i = 0; i < 4; i++) { var y = -15 + i * 3.6; seg(hF[0] + c * -1.6 - s * y, hF[1] + s * -1.6 + c * y, hF[0] + c * 8.6 - s * y, hF[1] + s * 8.6 + c * y, 0.55, "rgba(60,44,30,0.55)"); }
  }
  function flag(C, hF, P, seed) {
    begin(); capsule(hF[0], hF[1] + 30, 1.4, hF[0] + 4, hF[1] - 110, 1.2); part(smooth(seed + 1601, 0.05), tone("#5a3c24"), 0.8, 3);
    var col = isHex(C.flag) ? C.flag : "#e8e4da", ft = P.t || 0, fx = hF[0] + 4, fy = hF[1] - 110;
    begin();
    for (var q = 0; q <= 6; q++) pt(fx + q * 11, fy + sin(ft * 0.006 + q * 0.9) * 4 * (q / 6));
    for (q = 6; q >= 0; q--) pt(fx + q * 11, fy + 38 + sin(ft * 0.006 + q * 0.9 + 0.5) * 4 * (q / 6));
    part(sharp(seed + 1603, 0.1), tone(col), 7, 0);
  }
  function shell(sh, seed) {
    var g = F.g; g.save(); F.depth++;
    g.translate(sh[0] - 4, sh[1] - 15); g.rotate(-0.3);
    var p = new Path2D(); p.moveTo(-54, -12); p.lineTo(16, -12); p.quadraticCurveTo(40, -10, 46, 0); p.quadraticCurveTo(40, 10, 16, 12); p.lineTo(-54, 12); p.closePath();
    part(p, tone("#6f7268"), 7);
    if (F.lod >= 1) { sub(polyArr([-54, -12, -30, -12, -30, 12, -54, 12], 0, 0), tone(BRASS), 7, 0.6); sub(polyArr([-6, -12, -2, -12, -2, 12, -6, 12], 0, 0), tone("#a0603a"), 6, 0.5); }
    g.restore(); F.depth--;
  }
  function camera(seed) {
    var cx = 40, cy = -128, T = tone("#5a3a24");
    begin(); capsule(cx, cy + 12, 1.6, cx - 16, 0, 1.4); var p = smooth(seed + 1701, 0.1);
    begin(); capsule(cx, cy + 12, 1.6, cx + 20, 0, 1.4); smooth(seed + 1703, 0.1, p);
    begin(); capsule(cx, cy + 12, 1.6, cx + 3, 0, 1.4); smooth(seed + 1705, 0.1, p);
    part(p, T, 1, 3);
    part(polyArr([cx - 12, cy - 12, cx + 14, cy - 12, cx + 14, cy + 12, cx - 12, cy + 12], seed + 1707, 0.2), tone("#3a2a20"), 5);
    part(polyArr([cx + 14, cy - 8, cx + 26, cy - 5, cx + 26, cy + 5, cx + 14, cy + 8], seed + 1709, 0.1), tone(BLACK), 2);
    part(ell(null, cx + 26, cy, 2.6, 4.4), tone(BRASS), 1.2, 3);
  }

  /* ================= entry point ================= */
  function draw(g, a, t, S) {
    var C = a.C, P = ACT.pose(a, t, S), x = a.xAt(t), y = a.y;
    var K = a._styleB || (a._styleB = makeLook(a));
    var s = a.s * (K.small ? 0.8 : 1), f = a.face || 1;
    var rot = 0, fallU = 0;
    if (a.fallT != null && t >= a.fallT) { fallU = GW.ease.out(GW.seg(t, a.fallT, a.fallT + 650)); rot = -fallU * PI / 2 * 0.98; }
    var m = g.getTransform(), e = sqrt(m.a * m.a + m.b * m.b) * s;
    var hpx = 175 * e;
    F.g = g; F.e = e; F.lod = hpx < 40 ? 0 : hpx < 82 ? 1 : 2; F.seed = K.seed; F.fallU = fallU;
    F.iw = clamp(1.45, 0.62 / e, 3.4 / e);
    F.rw = F.lod === 2 ? 1.7 : 2.4;
    var L = S.lightDir ? S.lightDir(x, y - 90 * s) : [0.6, -0.8];
    var th = rot * f, lwx = L[0] * cos(-th) - L[1] * sin(-th), lwy = L[0] * sin(-th) + L[1] * cos(-th);
    var lx = lwx * f, ly = lwy;
    F.lx = clamp(lx * 1.7, -1, 1); F.ly = clamp(ly, -1, 0.7) * 0.8;
    var haze = a.z < 1 ? Math.round(clamp((1 - a.z) * 0.9, 0, 0.6) * 10) / 10 : 0;
    F.M = moodCtx(S, haze, a.talking);
    var pats = patsFor(g), hb = e < 0.75 ? 0 : e < 1.6 ? 1 : 2;
    F.hatch = pats.hatch[hb]; F.grain = pats.grain;
    F.hatchA = F.lod === 2 ? clamp((e - 0.3) * 0.75, 0, 0.36) : 0;
    F.grainA = F.lod === 2 ? clamp((e - 0.3) * 1.2, 0, 0.85) : 0;
    g.lineJoin = "round"; g.lineCap = "round";
    /* ground shadow: a hard, flat shape thrown away from the light */
    var sw = (24 + 64 * fallU) * s, sxo = x - L[0] * 7 * s - f * 82 * s * fallU;
    g.fillStyle = F.M.shadowS; g.globalAlpha = 0.5;
    g.beginPath(); g.ellipse(sxo, y + 2, sw, 5 * s, 0, 0, TAU); g.fill();
    g.globalAlpha = 1;
    g.save(); F.depth = 1;
    g.translate(x, y - 10 * s * fallU);
    if (rot) g.rotate(rot * f);
    g.scale(s * f, s);
    if (P.sit && a.seat && !rot) {
      g.save(); F.depth++;
      if (K.small) g.scale(1, 0.72);
      seat(a.seat, F.seed);
      g.restore(); F.depth--;
    }
    body(g, a, P, K, t, S, rot);
    g.restore(); F.depth = 0;
    return { x: x, y: y, s: s };
  }

  ACT.drawFigure = function (g, a, t, S) {
    try {
      return draw(g, a, t, S);
    } catch (err) {
      while (F.depth > 0) { g.restore(); F.depth--; }
      g.globalAlpha = 1;
      if (GW.DEBUG && window.console) console.error("style-b figure failed", err);
      try { return OLD(g, a, t, S); } catch (e2) { return { x: a.xAt(t), y: a.y, s: a.s }; }
    }
  };
  ACT.styleB = { makeLook: makeLook, NAT: NAT };
})();
