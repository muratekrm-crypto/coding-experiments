/* The Great War — film engine · actors
   Articulated silhouette figures (rim-lit), costumes of 1914–18, poses & actions,
   crowds, distant columns, and vehicles (ships, U-boats, aircraft, zeppelins, tanks,
   trains, motor cars, guns, horses, camels, boats). Local units: figure height ≈ 180. */
(function () {
  "use strict";
  var GW = window.GW, A = GW.A, TAU = GW.TAU;
  var ACT = (GW.ACT = {});

  ACT.UNI = {
    de: "#6f7462", at: "#7c8391", fr14: "#2b3964", fr: "#7b8da6", uk: "#77683f", tr: "#7c714c", ru: "#707050",
    us: "#666240", it: "#707664", rs: "#6e6c57", bg: "#6c6b51", au: "#7a6b45", arab: "#9c8d6d", robe: "#b8ad93",
    civ: "#2e2c2a", dark: "#1f1e1d", navy: "#242a3a", nurse: "#bcb6a9", rev: "#3b2f2a", in: "#7d6e4a",
    be: "#2f3446", be15: "#6f6a4f", gr: "#6d6a4c", pt: "#5c636b", ro: "#6c6c5c", jp: "#5b5a48", ie: "#4a5238", me: "#5d5a4a", cz: "#6a6a50"
  };
  ACT.RED = "#8f2a22";
  var LEN = { thigh: 44, shin: 42, ua: 31, fa: 29, torso: 58, neck: 7, head: 11.5 };

  /* ---------- costume presets ---------- */
  ACT.dress = function (d) {
    var side = d.side || "uk", yr = d.yr || 1916, k = d.k || "soldier", C = { side: side };
    C.col = d.col || ACT.UNI[side] || ACT.UNI.civ;
    C.coat = "great";
    var helmet = { de: yr >= 1916 ? "stahl" : "pickel", at: yr >= 1917 ? "stahl" : "kepi", fr: yr >= 1916 ? "adrian" : "kepi", uk: yr >= 1916 ? "brodie" : "cap", au: "slouch", tr: "kabalak", ru: "cap", us: "brodie", it: yr >= 1916 ? "adrian" : "kepi", rs: "cap", bg: "cap", in: "turban", be: yr >= 1916 ? "adrian" : "kepi", gr: "cap", pt: "brodie", ro: yr >= 1917 ? "adrian" : "cap", jp: "cap", ie: "slouch", me: "cap", cz: "cap" };
    switch (k) {
      case "soldier": C.hat = helmet[side] || "cap"; C.rifle = true; C.pack = true;
        if (side === "fr" && yr < 1915) { C.col = ACT.UNI.fr14; C.legs = ACT.RED; }
        if (side === "be" && yr >= 1915) C.col = ACT.UNI.be15;
        break;
      case "officer": C.hat = side === "tr" ? "kalpak" : side === "ru" ? "cap" : side === "fr" ? "kepi" : "peak"; C.sword = true; C.coat = "officer"; break;
      case "pasha": C.hat = "kalpak"; C.col = ACT.UNI.tr; C.coat = "officer"; C.epaul = true; C.sword = d.sword !== false; break;
      case "kaiser": C.hat = "pickel"; C.col = ACT.UNI.de; C.mus = "kaiser"; C.coat = "officer"; C.cape = true; break;
      case "emperor": C.hat = "kepi"; C.col = "#3b4250"; C.mus = "mutton"; C.coat = "officer"; break;
      case "tsar": C.hat = "cap"; C.col = ACT.UNI.ru; C.mus = "beard"; C.coat = "officer"; break;
      case "sultan": C.hat = "fez"; C.col = ACT.UNI.dark; C.mus = "beard"; C.coat = "frock"; break;
      case "diplomat": C.hat = d.hat || "top"; C.col = ACT.UNI.dark; C.coat = "frock"; break;
      case "minister": C.hat = side === "tr" ? "fez" : "bare"; C.col = ACT.UNI.dark; C.coat = "frock"; break;
      case "civ": C.hat = d.hat || "bowler"; C.col = ACT.UNI.civ; C.coat = "suit"; break;
      case "worker": C.hat = "flatcap"; C.col = ACT.UNI.rev; C.coat = "suit"; break;
      case "lenin": C.hat = "flatcap"; C.col = ACT.UNI.civ; C.coat = "great"; C.mus = "goatee"; break;
      case "woman": C.hat = d.hat || "womanhat"; C.col = d.col || "#3a302c"; C.coat = "dress"; break;
      case "nurse": C.hat = "nurse"; C.col = ACT.UNI.nurse; C.coat = "dress"; break;
      case "sailor": C.hat = "sailor"; C.col = ACT.UNI.navy; C.coat = "suit"; break;
      case "admiral": C.hat = "peak"; C.col = ACT.UNI.navy; C.coat = "officer"; break;
      case "arab": C.hat = "keffiyeh"; C.col = ACT.UNI.robe; C.coat = "robe"; C.rifle = d.rifle !== false; break;
      case "imam": C.hat = "turban"; C.col = ACT.UNI.robe; C.coat = "robe"; C.mus = "beard"; break;
      case "clerk": C.hat = "bare"; C.col = ACT.UNI.civ; C.coat = "suit"; break;
      case "child": C.hat = "bare"; C.col = "#3a302c"; C.coat = "suit"; C.small = true; break;
      case "pope": C.hat = "zucchetto"; C.col = "#d6d0c2"; C.coat = "robe"; break;
      case "priest": C.hat = d.hat || "biretta"; C.col = ACT.UNI.dark; C.coat = "robe"; break;
      case "orthodox": C.hat = "kalimavkion"; C.col = ACT.UNI.dark; C.coat = "robe"; C.mus = "beard"; break;
    }
    ["hat", "mus", "coat", "legs", "glasses", "medals", "paper", "flag", "pistol", "cane", "shell", "lamp", "bag", "bundle", "binoc", "camera", "gasmask"].forEach(function (p) { if (d[p] !== undefined) C[p] = d[p]; });
    if (d.rifle !== undefined) C.rifle = d.rifle;
    if (d.sword !== undefined) C.sword = d.sword;
    if (d.pack !== undefined) C.pack = d.pack;
    return C;
  };

  /* ---------- geometry ---------- */
  function limb(g, x1, y1, x2, y2, w) { g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function legPts(hip, L) {
    var a = L[0], k = L[1];
    var kn = [hip[0] + Math.sin(a) * LEN.thigh, hip[1] + Math.cos(a) * LEN.thigh];
    var an = [kn[0] + Math.sin(a + k) * LEN.shin, kn[1] + Math.cos(a + k) * LEN.shin];
    return [hip, kn, an];
  }
  function armPts(sh, Aa) {
    var a = Aa[0], k = Aa[1];
    var el = [sh[0] + Math.sin(a) * LEN.ua, sh[1] + Math.cos(a) * LEN.ua];
    var hd = [el[0] + Math.sin(a + k) * LEN.fa, el[1] + Math.cos(a + k) * LEN.fa];
    return [sh, el, hd];
  }

  function hat(g, h, light) {
    switch (h) {
      case "peak":
        g.beginPath(); g.ellipse(0, -17, 13.5, 4.5, 0, 0, TAU); g.fill();
        A.poly(g, [-10.5, -9, -11.5, -17, 11.5, -17, 10.5, -9]);
        A.poly(g, [5, -10, 20, -8, 19, -6, 5, -7]); break;
      case "cap":
        g.beginPath(); g.ellipse(-1, -15, 13, 5.5, -0.06, 0, TAU); g.fill();
        A.poly(g, [-10.5, -9, -11, -15, 11, -15, 10.5, -9]);
        A.poly(g, [6, -10, 17, -8.5, 16, -6.5, 6, -7.5]); break;
      case "boater":
        A.rect(g, -10, -19, 20, 9);
        g.beginPath(); g.ellipse(0, -10.5, 19, 2.6, 0, 0, TAU); g.fill(); break;
      case "pickel":
        g.beginPath(); g.ellipse(0, -9, 12.5, 11, 0, Math.PI, 0); g.fill();
        A.poly(g, [-2.6, -19, 0, -32, 2.6, -19]);
        A.poly(g, [8, -9, 19, -6, 8, -5]);
        A.poly(g, [-9, -8, -18, -3, -9, -4]); break;
      case "stahl":
        g.beginPath(); g.ellipse(0, -7, 13.5, 13, 0, Math.PI, 0); g.fill();
        A.poly(g, [12, -7, 17, -3, 10, -3]);
        A.poly(g, [-13, -7, -17, 5, -10, 5, -9, -1]); break;
      case "brodie":
        g.beginPath(); g.ellipse(0, -11, 10.5, 8, 0, Math.PI, 0); g.fill();
        g.beginPath(); g.ellipse(0, -10.5, 19, 2.8, 0.05, 0, TAU); g.fill(); break;
      case "adrian":
        g.beginPath(); g.ellipse(0, -9, 12, 10, 0, Math.PI, 0); g.fill();
        g.beginPath(); g.ellipse(0, -18.5, 7, 3.2, 0, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(0, -8.5, 17, 2.4, 0, 0, TAU); g.fill(); break;
      case "kepi":
        A.poly(g, [-10, -8, -8, -26, 9, -24, 10, -8]);
        A.poly(g, [8, -9, 19, -8, 8, -6]); break;
      case "kabalak":
        g.beginPath(); g.ellipse(0, -10, 13, 12.5, 0, Math.PI, 0); g.fill();
        A.rect(g, -13.5, -11, 27, 4.5);
        A.poly(g, [-4, -21, 0, -25, 4, -21]); break;
      case "kalpak":
        g.beginPath(); g.moveTo(-11, -9); g.lineTo(-12.5, -29);
        for (var i = 0; i <= 8; i++) g.lineTo(-12.5 + i * 3.1, -29 - (i % 2 ? 2.2 : 0));
        g.lineTo(11, -9); g.closePath(); g.fill(); break;
      case "fez":
        A.poly(g, [-9, -9, -7, -26, 7, -26, 9, -9]);
        g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -26); g.quadraticCurveTo(-6, -24, -9, -15); g.stroke(); break;
      case "papakha":
        g.beginPath(); g.moveTo(-13, -9); g.lineTo(-15, -33);
        for (var j = 0; j <= 10; j++) g.lineTo(-15 + j * 3, -33 - (j % 2 ? 2.8 : 0));
        g.lineTo(13, -9); g.closePath(); g.fill(); break;
      case "zucchetto":
        g.beginPath(); g.ellipse(-2, -9.5, 8, 4, -0.1, Math.PI, 0); g.fill(); break;
      case "biretta":
        A.poly(g, [-11, -9, -11, -20, 11, -20, 11, -9]); A.poly(g, [-9, -20, -5, -26, -1, -20]); A.poly(g, [1, -20, 5, -26, 9, -20]);
        g.beginPath(); g.arc(0, -23, 2.4, 0, TAU); g.fill(); break;
      case "kalimavkion":
        A.poly(g, [-11, -9, -12, -30, 12, -30, 11, -9]); A.rect(g, -14, -32, 28, 3); break;
      case "top":
        g.beginPath(); g.ellipse(0, -10.5, 16, 2.6, 0, 0, TAU); g.fill();
        A.poly(g, [-10, -10, -10.5, -38, 10.5, -38, 10, -10]); break;
      case "bowler":
        g.beginPath(); g.ellipse(0, -11, 11, 10, 0, Math.PI, 0); g.fill();
        g.beginPath(); g.ellipse(0, -10.5, 16, 2.5, 0, 0, TAU); g.fill(); break;
      case "slouch":
        g.beginPath(); g.ellipse(0, -13, 11, 8, 0, Math.PI, 0); g.fill();
        A.poly(g, [-2, -12, 19, -11, 18, -9, -2, -9]);
        A.poly(g, [-11, -11, -14, -29, -9, -28, -6, -11]);
        g.lineWidth = 2; g.beginPath(); g.moveTo(-10, -26); g.quadraticCurveTo(-18, -34, -22, -30); g.stroke(); break;
      case "campaign":
        A.poly(g, [-9, -12, -5, -27, 0, -23, 5, -27, 9, -12]);
        g.beginPath(); g.ellipse(0, -11.5, 20, 2.8, 0, 0, TAU); g.fill(); break;
      case "keffiyeh":
        A.poly(g, [-12, -14, 3, -15, 14, -11, 13, 4, 7, 18, -16, 24, -18, 2]);
        g.beginPath(); g.ellipse(0, -12, 13, 3, 0, 0, TAU); g.fill(); break;
      case "turban":
        g.beginPath(); g.ellipse(0, -11, 14, 10, 0, Math.PI, 0); g.fill();
        g.beginPath(); g.ellipse(1, -17, 11.5, 7, 0.1, 0, TAU); g.fill(); break;
      case "sailor":
        g.beginPath(); g.ellipse(0, -15, 14, 4, 0, 0, TAU); g.fill(); A.rect(g, -11, -15, 22, 5); break;
      case "flatcap":
        g.beginPath(); g.ellipse(0, -11, 12.5, 7.5, 0, Math.PI, 0); g.fill();
        A.poly(g, [6, -11, 19, -10, 6, -7]); break;
      case "nurse":
        A.poly(g, [-12, -14, 10, -13, 12, -8, -6, -6, -16, 14, -21, 22, -12, 6, -13, -4]); break;
      case "womanhat":
        g.beginPath(); g.ellipse(0, -12, 20, 3.5, -0.08, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(-1, -16, 10, 6, 0, Math.PI, 0); g.fill();
        g.lineWidth = 1.8; g.beginPath(); g.moveTo(-6, -19); g.quadraticCurveTo(-14, -30, -4, -32); g.stroke(); break;
      case "bun": /* hair drawn up over the crown, gathered in a bun at the back */
        g.beginPath(); g.ellipse(-1.5, -4.5, 12.6, 9.8, 0, Math.PI, 0); g.fill();
        g.beginPath(); g.arc(-11, -8, 5.6, 0, TAU); g.fill(); break;
      case "scarf": /* a headscarf over the hair, wrapped under the chin, falling behind the neck */
        A.poly(g, [-15, 8, -14, -8, -7, -16, 3, -17, 10, -12, 12.5, -4, 8, -3, 6, 7, 9, 12, 3, 16, -7, 24, -17, 22]); break;
      case "bare":
        g.beginPath(); g.ellipse(-1.5, -4.5, 12.4, 9.5, 0, Math.PI, 0); g.fill(); break;
    }
  }
  function beard(g, m) {
    g.lineWidth = 2.2;
    switch (m) {
      case "kaiser":
        g.beginPath(); g.moveTo(8, 3.2); g.quadraticCurveTo(14, 4.5, 16.5, -2.5); g.stroke();
        g.beginPath(); g.moveTo(8, 3.2); g.quadraticCurveTo(3, 4, 1, 0.5); g.stroke(); break;
      case "walrus": A.poly(g, [7, 1.5, 15, 3.5, 13, 7, 7, 6]); break;
      case "brush": A.rect(g, 9, 2, 5, 2.6); break;
      case "beard": A.poly(g, [-2, 3, 12, 4, 10.5, 14, 3, 17, -6, 10]); break;
      case "goatee": A.poly(g, [7, 7, 11.5, 16, 4.5, 11]); A.rect(g, 8, 2.2, 5, 2); break;
      case "mutton": A.poly(g, [-5, -2, 3, 2, 12, 3, 15, 8, 6, 11, -5, 8]); break;
    }
  }

  /* A seat under a seated figure: figure units, facing right, the thighs rest at y ≈ -43. */
  ACT.SEATS = { chair: "#3d2c20", stool: "#3d2c20", crate: "#5a4830", rock: "#5d564a" };
  function drawSeat(g, k, pass) {
    if (k === "crate") {
      A.rect(g, -30, -42, 62, 42);
      if (pass === "body") { g.save(); g.globalAlpha = 0.22; g.fillStyle = "#000"; A.rect(g, -30, -29, 62, 1.6); A.rect(g, -30, -15, 62, 1.6); A.rect(g, -2, -42, 1.6, 42); g.restore(); }
    } else if (k === "rock") {
      A.poly(g, [-36, 0, -32, -24, -18, -39, 6, -44, 26, -37, 37, -19, 40, 0]);
    } else if (k === "stool") {
      A.rect(g, -18, -44, 40, 6); A.poly(g, [-14, -40, -8, -40, -18, 0, -24, 0]); A.poly(g, [14, -40, 20, -40, 28, 0, 22, 0]);
    } else {
      A.rect(g, -20, -44, 42, 6); A.rect(g, -19, -40, 5, 40); A.rect(g, 16, -40, 5, 40); A.rect(g, -17, -17, 36, 3);
      A.poly(g, [-23, -42, -18, -42, -13, -112, -20, -114]); A.rect(g, -21, -106, 10, 4);
    }
  }

  /* Draw one figure. pass: "rim" (flat colour, no light details) or "body". */
  function drawFig(g, P, C, col, legCol, pass) {
    g.fillStyle = col; g.strokeStyle = col; g.lineCap = "round"; g.lineJoin = "round";
    var small = C.small ? 0.72 : 1;
    var hip = [P.hx || 0, (-86 + (P.hy || 0)) * small];
    var lean = P.lean || 0;
    var ts = LEN.torso * small;
    var sh = [hip[0] + Math.sin(lean) * ts, hip[1] - Math.cos(lean) * ts];
    var nk = [sh[0] + Math.sin(lean) * LEN.neck, sh[1] - Math.cos(lean) * LEN.neck];
    var ha = lean + (P.head || 0);
    var hd = [nk[0] + Math.sin(ha) * LEN.head * 0.92, nk[1] - Math.cos(ha) * LEN.head * 0.92];
    var lB = legPts(hip, P.lB), lF = legPts(hip, P.lF), aB = armPts(sh, P.aB), aF = armPts(sh, P.aF);
    var perp = [Math.cos(lean), Math.sin(lean)];
    /* cape behind */
    if (C.cape) A.poly(g, [sh[0] - perp[0] * 8, sh[1] - 2, sh[0] - 30, hip[1] + 60, hip[0] + 6, hip[1] + 44]);
    if (C.pack && pass) { /* pack drawn in both passes */ }
    if (C.pack) {
      g.save(); g.translate(sh[0] - perp[0] * 13, sh[1] + 6); g.rotate(lean);
      A.rect(g, -12, 0, 14, 34); g.restore();
    }
    /* back leg & arm */
    function leg(L, c) {
      g.strokeStyle = c; g.fillStyle = c;
      limb(g, L[0][0], L[0][1], L[1][0], L[1][1], 15);
      limb(g, L[1][0], L[1][1], L[2][0], L[2][1], 11.5);
      var ang = P.sit ? 0 : (P.footTilt || 0);
      g.save(); g.translate(L[2][0], L[2][1]); g.rotate(ang);
      A.poly(g, [-5, -6, 5, -6, 15, -1, 15, 3, -6, 3]); g.restore();
      g.strokeStyle = col; g.fillStyle = col;
    }
    var lc = legCol || col;
    if (C.coat !== "dress" && C.coat !== "robe") leg(lB, lc);
    limb(g, aB[0][0], aB[0][1], aB[1][0], aB[1][1], 10);
    limb(g, aB[1][0], aB[1][1], aB[2][0], aB[2][1], 8.5);
    g.beginPath(); g.arc(aB[2][0], aB[2][1], 4.2, 0, TAU); g.fill();
    /* torso */
    var chF = [sh[0] + perp[0] * 12.5, sh[1] + perp[1] * 12.5 + 3], chB = [sh[0] - perp[0] * 11.5, sh[1] - perp[1] * 11.5 + 3];
    var wF = [hip[0] + perp[0] * 11, hip[1] + perp[1] * 11], wB = [hip[0] - perp[0] * 12, hip[1] - perp[1] * 12];
    g.beginPath(); g.moveTo(chB[0], chB[1]);
    g.quadraticCurveTo(sh[0], sh[1] - 5, chF[0], chF[1]);
    g.quadraticCurveTo(chF[0] + perp[0] * 3, (chF[1] + wF[1]) / 2, wF[0], wF[1] + 4);
    g.lineTo(wB[0], wB[1] + 4);
    g.quadraticCurveTo(chB[0] - perp[0] * 3, (chB[1] + wB[1]) / 2, chB[0], chB[1]);
    g.fill();
    if (C.epaul) { g.beginPath(); g.ellipse(sh[0] + 1, sh[1] + 1, 9, 3.5, lean, 0, TAU); g.fill(); }
    /* skirts */
    var kx = [lB[1][0], lF[1][0]], ky = Math.max(lB[1][1], lF[1][1]);
    var coat = C.coat;
    if (coat === "great" || coat === "officer" || coat === "frock") {
      var hem = coat === "frock" ? ky - 6 : coat === "officer" ? ky - 2 : ky + 8;
      if (P.sit) A.poly(g, [wB[0], wB[1], wF[0] + 4, wF[1], Math.max(kx[0], kx[1]) + 4, hip[1] + 8, wB[0] - 4, hip[1] + 14]);
      else A.poly(g, [wB[0], wB[1], wF[0], wF[1], Math.max(kx[0], kx[1], wF[0]) + 9, hem, Math.min(kx[0], kx[1], wB[0]) - 9 - (coat === "frock" ? 6 : 0), hem + (coat === "frock" ? 8 : 0)]);
    } else if (coat === "dress" || coat === "robe") {
      if (P.sit) A.poly(g, [wB[0], wB[1], wF[0] + 4, wF[1], hip[0] + 50, hip[1] + 8, hip[0] + 44, -2, hip[0] - 10, -2]);
      else {
        var sp = (lF[2][0] - lB[2][0]) * 0.5;
        A.poly(g, [wB[0], wB[1], wF[0], wF[1], hip[0] + 24 + Math.max(0, sp), -3, hip[0] - 27 + Math.min(0, sp), -3]);
        g.save(); g.fillStyle = lc;
        A.poly(g, [lF[2][0] - 4, -8, lF[2][0] + 14, -2, lF[2][0] + 14, 2, lF[2][0] - 4, 2]);
        g.restore();
      }
    } else if (coat === "suit") {
      A.poly(g, [wB[0], wB[1], wF[0], wF[1], wF[0] + 3, wF[1] + 22, wB[0] - 3, wB[1] + 22]);
    }
    /* neck + head */
    limb(g, sh[0], sh[1], nk[0], nk[1], 11);
    g.save(); g.translate(hd[0], hd[1]); g.rotate(ha);
    g.beginPath(); g.arc(0, 0, LEN.head, 0, TAU); g.fill();
    A.poly(g, [9.5, -3, 14.5, 3, 10, 5.5]);
    A.poly(g, [3, 8, 10, 9, 6, 12.5]);
    if (C.mus && !C.gasmask) beard(g, C.mus);
    if (C.gasmask) {
      /* a 1916-pattern respirator: face piece, goggles, hose to the box on the chest */
      A.poly(g, [-3, -7, 13, -8, 16.5, 1, 14, 10, 6, 14, -4, 9]);
      g.lineWidth = 3.2; g.beginPath(); g.moveTo(12, 11); g.quadraticCurveTo(14, 22, 6, 30); g.stroke();
      if (pass === "body") { g.fillStyle = "rgba(210,220,205,0.55)"; g.beginPath(); g.arc(9.5, -2.5, 3, 0, TAU); g.fill(); g.fillStyle = col; }
    }
    hat(g, C.hat || "bare", pass);
    if (pass === "body" && C.glasses) { g.fillStyle = "rgba(255,245,220,0.8)"; g.beginPath(); g.arc(9, -2, 2.4, 0, TAU); g.fill(); g.fillStyle = col; }
    g.restore();
    /* front leg & arm */
    if (C.coat !== "dress" && C.coat !== "robe") leg(lF, lc);
    limb(g, aF[0][0], aF[0][1], aF[1][0], aF[1][1], 10);
    limb(g, aF[1][0], aF[1][1], aF[2][0], aF[2][1], 8.5);
    g.beginPath(); g.arc(aF[2][0], aF[2][1], 4.4, 0, TAU); g.fill();
    /* carried things */
    var hF = aF[2], hB = aB[2];
    g.lineWidth = 3.4;
    if (C.rifle && P.rifle) {
      var r = P.rifle;
      if (r === "ground") { limb(g, hF[0] + 3, 2, hF[0] + 5, hF[1] - 38, 4); }
      else if (r === "shoulder") { g.save(); g.translate(hB[0], hB[1]); g.rotate(-0.42); A.rect(g, -2.5, -104, 5, 110); g.restore(); }
      else if (r === "port") { g.save(); g.translate(hF[0], hF[1]); g.rotate(-0.95); A.rect(g, -2.5, -80, 5, 116); g.restore(); }
      else if (r === "aim" || r === "charge") {
        var ang = r === "aim" ? -Math.PI / 2 : -Math.PI / 2 + 0.28;
        g.save(); g.translate(hF[0], hF[1]); g.rotate(ang + (P.rifleTilt || 0));
        A.rect(g, -2.6, -40, 5.2, 118); if (r === "charge") A.rect(g, -1, -76, 2, 38); g.restore();
      }
    }
    if (C.sword && !P.sit) { limb(g, hip[0] - 4, hip[1] + 6, hip[0] - 26, hip[1] + 74, 3.2); }
    if (C.cane) limb(g, hF[0], hF[1], hF[0] + 8, 0, 3);
    if (C.pistol && P.pistol) { g.save(); g.translate(hF[0], hF[1]); g.rotate(P.pistolAng || 0); A.rect(g, 0, -4, 16, 5); A.rect(g, 0, -4, 5, 11); g.restore(); }
    if (C.shell && P.carry) {
      /* a heavy shell (≈ 1 m long, 24 cm across) across the shoulders, nose forward and up */
      g.save(); g.translate(sh[0] - 4, sh[1] - 15); g.rotate(-0.3);
      g.beginPath(); g.moveTo(-54, -12); g.lineTo(16, -12); g.quadraticCurveTo(40, -10, 46, 0); g.quadraticCurveTo(40, 10, 16, 12); g.lineTo(-54, 12); g.closePath(); g.fill();
      if (pass === "body") { g.fillStyle = "rgba(255,226,170,0.28)"; A.rect(g, -46, -12, 6, 24); A.rect(g, -54, -12, 70, 4); }
      g.restore();
    }
    if (C.camera) {
      /* a plate camera on a tripod, in front of the figure at eye level */
      var cx = 40, cy = -128;
      limb(g, cx, cy + 12, cx - 16, 0, 3); limb(g, cx, cy + 12, cx + 20, 0, 3); limb(g, cx, cy + 12, cx + 3, 0, 3);
      A.rect(g, cx - 12, cy - 12, 26, 24); A.poly(g, [cx + 14, cy - 8, cx + 26, cy - 5, cx + 26, cy + 5, cx + 14, cy + 8]);
      if (pass === "body") { g.fillStyle = "rgba(255,240,210,0.35)"; g.beginPath(); g.arc(cx + 26, cy, 3, 0, TAU); g.fill(); }
    }
    if (C.bag) { A.rect(g, hB[0] - 9, hB[1], 18, 14); }
    if (C.bundle) { g.beginPath(); g.ellipse(hd[0], hd[1] - 22, 16, 9, 0, 0, TAU); g.fill(); }
    if (C.binoc && P.binoc) { A.rect(g, hd[0] + 6, hd[1] - 6, 14, 9); }
    if (C.flag && P.flagUp !== false) {
      limb(g, hF[0], hF[1] + 30, hF[0] + 4, hF[1] - 110, 3);
      if (pass === "body") {
        g.save(); g.fillStyle = GW.css(C.flag);
        var ft = P.t || 0, fx = hF[0] + 4, fy = hF[1] - 110;
        g.beginPath(); g.moveTo(fx, fy);
        for (var q = 0; q <= 6; q++) g.lineTo(fx + q * 11, fy + Math.sin(ft * 0.006 + q * 0.9) * 4 * (q / 6));
        for (q = 6; q >= 0; q--) g.lineTo(fx + q * 11, fy + 38 + Math.sin(ft * 0.006 + q * 0.9 + 0.5) * 4 * (q / 6));
        g.closePath(); g.fill(); g.restore();
      }
    }
    if (pass === "body") {
      if (C.paper && P.paper) { g.save(); g.fillStyle = "rgba(226,214,184,0.92)"; g.translate(hF[0], hF[1]); g.rotate(P.paperAng || -0.3); g.fillRect(-4, -18, 15, 20); g.restore(); }
      if (C.medals) { g.fillStyle = "rgba(255,226,160,0.75)"; for (var mm = 0; mm < 3; mm++) { g.beginPath(); g.arc(sh[0] + perp[0] * 6 + mm * 3, sh[1] + 14 + mm * 1.5, 1.6, 0, TAU); g.fill(); } }
      if (C.lamp) { g.fillStyle = "rgba(255,210,140,0.95)"; A.rect(g, hF[0] - 4, hF[1] + 2, 8, 10); }
    }
    return { head: hd, hand: hF, hip: hip, sh: sh };
  }

  /* ---------- poses ---------- */
  var q12 = function (t) { return Math.floor(t / 83.333) * 83.333; };
  ACT.pose = function (a, t, S) {
    var tq = q12(t), cur = a.act(t), act = cur.act, tt = tq - cur.t0, sd = a.seed;
    var P = { lean: 0.015 * Math.sin(tq * 0.0017 + sd), head: 0.03 * Math.sin(tq * 0.0011 + sd * 2), hx: 0, hy: 0,
      aF: [0.1, 0.16], aB: [-0.07, 0.12], lF: [0.07, 0], lB: [-0.07, 0], rifle: "ground", t: tq };
    var v = a.speed(t), moving = Math.abs(v) > 0.004;
    function gait(amp, knee, armAmp, rate) {
      var ph = a.dist(t) / (a.s * (rate || 64)) + sd;
      P.lF = [amp * Math.sin(ph), -knee * (1 + Math.sin(ph - 1.3)) * 0.5];
      P.lB = [amp * Math.sin(ph + Math.PI), -knee * (1 + Math.sin(ph + Math.PI - 1.3)) * 0.5];
      P.aF = [-armAmp * Math.sin(ph) + 0.05, 0.3];
      P.aB = [armAmp * Math.sin(ph) - 0.05, 0.3];
      P.hy = -2.2 * Math.abs(Math.cos(ph));
      P.footTilt = 0.18 * Math.sin(ph);
    }
    switch (act) {
      case "stand": case "idle": break;
      case "attention": P.aF = [0.02, 0.02]; P.aB = [-0.02, 0.02]; P.lF = [0.03, 0]; P.lB = [-0.03, 0]; P.lean = 0; break;
      case "walk": case "march": case "limp":
        if (moving) gait(act === "march" ? 0.36 : 0.42, act === "march" ? 0.45 : 0.55, act === "march" ? 0.42 : 0.35, act === "march" ? 58 : 64);
        if (act === "march") { P.rifle = "shoulder"; P.aB = [-0.25, 2.3]; }
        if (act === "limp") { P.lean = 0.12; P.head = 0.2; }
        break;
      case "run": case "charge":
        if (moving) {
          var ph = a.dist(t) / (a.s * 46) + sd;
          P.lF = [0.75 * Math.sin(ph), -0.95 * (1 + Math.sin(ph - 1.1)) * 0.5];
          P.lB = [0.75 * Math.sin(ph + Math.PI), -0.95 * (1 + Math.sin(ph + Math.PI - 1.1)) * 0.5];
          P.hy = -4 * Math.abs(Math.cos(ph));
        }
        P.lean = 0.32; P.head = -0.2;
        if (act === "charge") { P.aF = [1.25, 0.45]; P.aB = [0.95, 0.9]; P.rifle = "charge"; }
        else { P.aF = [0.9, 1.4]; P.aB = [-0.6, 1.2]; P.rifle = "port"; }
        break;
      case "sit": case "sign": case "type": case "sitTalk":
        P.sit = true; P.hy = 36; P.lF = [1.5, -1.52]; P.lB = [1.42, -1.44]; P.rifle = null;
        P.aF = [0.85, 0.75]; P.aB = [0.7, 0.9];
        if (act === "sign") { P.lean = 0.32; P.head = 0.28; P.aF = [1.1 + 0.05 * Math.sin(tq * 0.03), 0.35 + 0.08 * Math.sin(tq * 0.045)]; P.paper = false; }
        if (act === "type") { P.lean = 0.18; P.head = 0.25; P.aF = [1.05, 0.55 + 0.1 * Math.sin(tq * 0.05)]; P.aB = [0.95, 0.65 + 0.1 * Math.sin(tq * 0.05 + 2)]; }
        break;
      case "read": P.aF = [0.9, 1.2]; P.aB = [0.7, 1.35]; P.head = 0.32; P.paper = true; P.rifle = null; break;
      case "point": P.aF = [cur.arg != null ? cur.arg : 1.75, 0.02]; P.lean = 0.05; P.rifle = null; break;
      case "salute":
        var up = GW.seg(tt, 0, 330);
        P.aF = [GW.lerp(0.1, 2.35, up), GW.lerp(0.16, 1.55, up)]; P.head = -0.04; P.lean = 0; P.rifle = null; break;
      case "raise": case "cheer":
        P.aF = [2.9 + 0.12 * Math.sin(tq * 0.012 + sd), 0.1]; P.head = -0.12; P.rifle = null;
        if (act === "cheer") { P.aB = [2.6 + 0.2 * Math.sin(tq * 0.011 + sd), 0.2]; P.hy = -3 * Math.abs(Math.sin(tq * 0.008 + sd)); }
        break;
      case "wave": P.aF = [2.5, 0.35 + 0.45 * Math.sin(tq * 0.012)]; P.rifle = null; break;
      case "shake": P.aF = [1.2 + 0.06 * Math.sin(tq * 0.03), 0.28]; P.lean = 0.06; P.rifle = null; break;
      case "bow": P.lean = 0.55 * Math.sin(Math.min(1, tt / 900) * Math.PI); P.head = 0.2; P.rifle = null; break;
      case "kneel": case "aim":
        P.hy = 30; P.lF = [1.2, -1.2]; P.lB = [-0.4, -1.7]; P.lean = 0.1;
        if (act === "aim") { P.aF = [1.45, 0.05]; P.aB = [1.25, 0.9]; P.rifle = "aim"; P.head = 0.1; }
        break;
      case "crouch": P.hy = 22; P.lF = [0.9, -1.4]; P.lB = [0.5, -1.2]; P.lean = 0.35; P.head = 0.2; P.aF = [0.8, 0.9]; P.rifle = "port"; break;
      case "carry":
        if (moving) gait(0.3, 0.5, 0, 56);
        P.aF = [2.8, -1.4]; P.aB = [2.6, -1.1]; P.carry = true; P.lean = 0.08; P.rifle = null; break;
      case "look": P.aF = [2.0, 1.9]; P.aB = [1.8, 2.0]; P.binoc = true; P.rifle = null; P.head = -0.08; break;
      case "shoot": P.aF = [1.55, 0.05]; P.pistol = true; P.pistolAng = 0; P.rifle = null; break;
      case "fall": case "dead": break;
    }
    if (a.talking && !P.sit && ["stand", "idle", "attention", "read"].indexOf(act) >= 0) {
      var gt = tq * 0.001;
      P.aF = [0.55 + 0.35 * Math.sin(gt * 2.3 + sd), 0.95 + 0.4 * Math.sin(gt * 3.1 + sd)];
      P.head += 0.07 * Math.sin(gt * 4.2); P.lean += 0.04; P.rifle = P.rifle === "ground" ? "ground" : P.rifle;
    } else if (a.talking && (act === "sit" || act === "sitTalk")) {
      var st = tq * 0.001;
      P.aF = [1.0 + 0.3 * Math.sin(st * 2.4 + sd), 0.8 + 0.4 * Math.sin(st * 3.3 + sd)]; P.head += 0.06 * Math.sin(st * 4);
    }
    return P;
  };

  /* ---------- actor object ---------- */
  function Actor(d, S) {
    this.d = d; this.id = d.id; this.k = d.k || "soldier";
    this.x0 = d.x != null ? d.x : 800; this.y = d.y != null ? d.y : S.ground;
    this.s = d.s || 1; this.face = d.face || (d.flip ? -1 : 1); this.depth = d.depth || 1;
    this.seed = (GW.hash(d.id || this.k + this.x0) % 1000) / 97;
    this.acts = [{ t0: -1, act: d.act || (this.k === "soldier" && d.march ? "march" : "stand"), arg: d.arg }];
    this.segs = [];
    this.fallT = d.act === "dead" ? -1e9 : null; this.fx = {};
    if (d.move) {
      var mv = d.move, dur = S.dur;
      this.segs.push({ t0: (mv[2] || 0) * dur, t1: (mv[3] != null ? mv[3] : 1) * dur, x0: mv[0], x1: mv[1] });
      this.x0 = mv[0];
    }
    this.C = ACT.isVehicle(this.k) ? d : ACT.dress(d);
    if (ACT.isVehicle(this.k)) for (var key in d) if (this[key] === undefined) this[key] = d[key];
  }
  Actor.prototype.act = function (t) {
    var c = this.acts[0];
    for (var i = 1; i < this.acts.length; i++) if (this.acts[i].t0 <= t) c = this.acts[i];
    return c;
  };
  Actor.prototype.xAt = function (t) {
    if (this.fallT != null && t > this.fallT) t = this.fallT; /* the fallen stay where they fell */
    var x = this.x0;
    for (var i = 0; i < this.segs.length; i++) {
      var s = this.segs[i];
      if (t >= s.t1) x = s.x1;
      else if (t > s.t0) { x = GW.lerp(s.x0, s.x1, (t - s.t0) / (s.t1 - s.t0)); break; }
      else break;
    }
    return x;
  };
  Actor.prototype.speed = function (t) { return (this.xAt(t + 40) - this.xAt(t)) / 40; };
  Actor.prototype.dist = function (t) {
    var d = 0, prev = this.x0;
    for (var i = 0; i < this.segs.length; i++) {
      var s = this.segs[i];
      if (t <= s.t0) break;
      var e = Math.min(t, s.t1), x = GW.lerp(s.x0, s.x1, (e - s.t0) / (s.t1 - s.t0));
      d += Math.abs(x - s.x0);
    }
    return d;
  };
  Actor.prototype.cue = function (t, act, arg, S, arg2) {
    var a = this;
    if (act === "walk" || act === "march" || act === "run" || act === "charge" || act === "carry") {
      var x = a.xAt(t), to = arg != null ? +arg : x + 300 * a.face;
      var sp = (+arg2 || { walk: 0.11, march: 0.1, run: 0.28, charge: 0.25, carry: 0.07 }[act]) * a.s;
      a.segs.push({ t0: t, t1: t + Math.abs(to - x) / sp, x0: x, x1: to });
      if (to !== x && a.k !== "tank") a.face = to > x ? 1 : -1;
    }
    if (act === "fall" && a.fallT == null) a.fallT = t;
    if (act === "dead" && a.fallT == null) a.fallT = t - 700;
    if (act === "turn") { a.face = -a.face; return; }
    if (act === "face") { a.face = +arg || 1; return; }
    if (ACT.isVehicle(a.k)) {
      a.fx[act] = t;
      if (act === "move" && arg != null) {
        var vx = a.xAt(t), vsp = (+arg2 || a.d.speed || 0.05) * a.s;
        a.segs.push({ t0: t, t1: t + Math.abs(+arg - vx) / vsp, x0: vx, x1: +arg });
        if (+arg !== vx && a.k !== "tank" && a.d.reverse !== true) a.face = +arg > vx ? 1 : -1;
      }
      if (act === "stop") {
        var sx = a.xAt(t);
        a.segs = a.segs.filter(function (sg) { return sg.t0 < t; });
        a.segs.forEach(function (sg) { if (sg.t1 > t) { sg.x1 = GW.lerp(sg.x0, sg.x1, (t - sg.t0) / (sg.t1 - sg.t0)); sg.t1 = t; } });
        a.segs.push({ t0: t, t1: t + 1, x0: sx, x1: sx });
      }
      return;
    }
    a.acts.push({ t0: t, act: act === "stop" ? "stand" : act, arg: arg != null && !isNaN(+arg) ? +arg : undefined });
    a.acts.sort(function (p, q) { return p.t0 - q.t0; });
  };
  ACT.Actor = Actor;

  ACT.isVehicle = function (k) { return !!VEH[k]; };

  /* ---------- draw a figure with rim light ---------- */
  /* Internals shared with figure-style modules (js/film/*.js loaded after this file may replace
     ACT.drawFigure and reuse these). */
  ACT._ = { LEN: LEN, limb: limb, legPts: legPts, armPts: armPts, hat: hat, beard: beard, drawFig: drawFig, drawSeat: drawSeat };
  ACT.drawFigure = function (g, a, t, S) {
    var P = ACT.pose(a, t, S), x = a.xAt(t), y = a.y, s = a.s * (a.C.small ? 0.8 : 1), f = a.face;
    var rot = 0;
    if (a.fallT != null && t >= a.fallT) rot = -GW.ease.out(GW.seg(t, a.fallT, a.fallT + 650)) * Math.PI / 2 * 0.98;
    var L = S.lightDir(x, y - 90 * s), talk = a.talking;
    var rimA = talk ? 0.95 : 0.72, off = talk ? 3.4 : 2.4;
    var base = GW.css(GW.mix(a.C.col, S.P.ink, S.darken)), legC = a.C.legs ? GW.css(GW.mix(a.C.legs, S.P.ink, S.darken - 0.08)) : null;
    g.save();
    g.fillStyle = GW.css(S.P.ink, 0.42);
    g.beginPath(); g.ellipse(x + 4 * f, y + 2, 26 * s, 5 * s, 0, 0, TAU); g.fill();
    g.restore();
    var bodyRGB = GW.mix(a.C.col, S.P.ink, S.darken);
    if (P.sit && a.seat && !rot) {
      var seatRGB = GW.mix(ACT.SEATS[a.seat] || ACT.SEATS.chair, S.P.ink, Math.max(0.3, S.darken - 0.06));
      [["rim", GW.css(S.P.rim, 0.5), L[0] * off * 0.8, L[1] * off * 0.8], ["body", GW.css(seatRGB), 0, 0]].forEach(function (pass) {
        g.save(); g.translate(x + pass[2], y + pass[3]); g.scale(s * f, s * (a.C.small ? 0.72 : 1));
        g.fillStyle = pass[1]; drawSeat(g, a.seat, pass[0]); g.restore();
      });
    }
    [["rim", GW.css(GW.mix(S.P.rim, S.P.light, talk ? 0.4 : 0), rimA), L[0] * off, L[1] * off], ["body", base, 0, 0]].forEach(function (pass) {
      g.save();
      g.translate(x + pass[2], y + pass[3]);
      if (rot) g.rotate(rot * f);
      g.scale(s * f, s);
      var col = pass[1];
      if (pass[0] === "body") {
        /* form light: the side facing the key light is a shade warmer and lighter */
        var lx = L[0] * f, ly = L[1], gr = g.createLinearGradient(lx * 34, -92 + ly * 70, -lx * 34, -92 - ly * 70);
        gr.addColorStop(0, GW.css(GW.mix(bodyRGB, S.P.rim, 0.16))); gr.addColorStop(0.55, GW.css(bodyRGB)); gr.addColorStop(1, GW.css(GW.mix(bodyRGB, S.P.ink, 0.3)));
        col = gr;
      }
      drawFig(g, P, a.C, col, pass[0] === "rim" ? pass[1] : legC, pass[0]);
      g.restore();
    });
    return { x: x, y: y, s: s };
  };

  /* ---------- crowds & columns ---------- */
  ACT.drawCrowd = function (g, c, t, S) {
    var R = GW.rng(c.seed || 5), rows = c.rows || 3, tq = q12(t);
    var cheer = c.cheerT != null && t >= c.cheerT;
    var base = GW.css(GW.mix(c.col || "#2a2622", S.P.ink, 0.72)), rim = GW.css(S.P.rim, 0.55);
    for (var r = 0; r < rows; r++) {
      var y = c.y + r * (c.dy || 34), sc = (c.s || 0.8) * (1 + r * 0.22), gap = (c.gap || 34) * sc;
      var people = [];
      for (var x = c.x0 + R() * gap * 0.6; x < c.x1; x += gap * (0.65 + R() * 0.55)) people.push([x, R(), R(), R()]);
      [[rim, -1.8, -1.4], [base, 0, 0]].forEach(function (pass) {
        g.fillStyle = pass[0]; g.strokeStyle = pass[0]; g.lineCap = "round";
        people.forEach(function (p) {
          var px = p[0] + pass[1], bob = Math.sin(tq * 0.004 + p[1] * 9) * 1.4 * sc;
          var py = y + pass[2] + bob, h = sc * (0.9 + p[2] * 0.2);
          g.beginPath(); g.moveTo(px - 17 * h, py + 40 * h); g.quadraticCurveTo(px - 16 * h, py - 18 * h, px, py - 20 * h);
          g.quadraticCurveTo(px + 16 * h, py - 18 * h, px + 17 * h, py + 40 * h); g.fill();
          g.beginPath(); g.arc(px, py - 34 * h, 10.5 * h, 0, TAU); g.fill();
          var hk = c.hats ? c.hats[(p[3] * c.hats.length) | 0] : null;
          if (hk) { g.save(); g.translate(px, py - 34 * h); g.scale(h * 0.95, h * 0.95); hat(g, hk); g.restore(); }
          if ((cheer && p[3] < 0.55) || (c.raised && p[3] < c.raised)) {
            g.lineWidth = 6 * h; var ax = px + (p[2] - 0.5) * 16 * h, ay = py - (56 + 10 * Math.sin(tq * 0.01 + p[1] * 7)) * h;
            g.beginPath(); g.moveTo(px + 8 * h, py - 12 * h); g.lineTo(ax, ay); g.stroke();
            if (c.flags && p[3] < 0.12) { g.fillStyle = pass[1] ? pass[0] : GW.css(c.flags); g.fillRect(ax, ay - 30 * h, 26 * h, 17 * h); g.fillStyle = pass[0]; g.lineWidth = 2.4 * h; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, ay - 32 * h); g.stroke(); g.lineWidth = 6 * h; }
          }
        });
      });
    }
  };
  ACT.drawColumn = function (g, c, t, S) {
    var pts = c.path, n = c.n || 14, tq = q12(t), p0 = (t / (c.period || 60000)) % 1;
    var col = GW.css(GW.mix(c.col || "#2a2622", S.P.ink, 0.75));
    var total = 0, seglen = [];
    for (var i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seglen.push(l); total += l; }
    g.fillStyle = col; g.strokeStyle = col; g.lineCap = "round";
    for (var k = 0; k < n; k++) {
      var u = ((k / n) * (c.spread || 1) + p0 * (c.dir || 1) + 10) % 1, d = u * total, j = 0;
      while (j < seglen.length - 1 && d > seglen[j]) { d -= seglen[j]; j++; }
      var a = pts[j], b = pts[j + 1] || a, f = seglen[j] ? d / seglen[j] : 0;
      var x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
      var s = c.s0 != null ? GW.lerp(c.s0, c.s1, u) : (c.s || 0.3);
      var ph = tq * 0.009 + k * 1.7;
      g.lineWidth = 5 * s;
      g.beginPath(); g.moveTo(x, y - 48 * s); g.lineTo(x + Math.sin(ph) * 9 * s, y); g.stroke();
      g.beginPath(); g.moveTo(x, y - 48 * s); g.lineTo(x - Math.sin(ph) * 9 * s, y); g.stroke();
      g.lineWidth = 12 * s; g.beginPath(); g.moveTo(x, y - 50 * s); g.lineTo(x + 2 * s, y - 92 * s); g.stroke();
      g.beginPath(); g.arc(x + 2 * s, y - 104 * s, 8 * s, 0, TAU); g.fill();
      if (c.rifles && k % 2 === 0) { g.lineWidth = 2.2 * s; g.beginPath(); g.moveTo(x - 6 * s, y - 88 * s); g.lineTo(x - 20 * s, y - 140 * s); g.stroke(); }
      if (c.snow) { g.save(); g.fillStyle = "rgba(235,240,246,0.35)"; g.fillRect(x - 5 * s, y - 112 * s, 10 * s, 4 * s); g.restore(); }
    }
  };

  /* ---------- vehicles ---------- */
  var VEH = {};
  ACT.VEH = VEH;
  function wheel(g, x, y, r, t, spokes) {
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.arc(x, y, r * 0.78, 0, TAU, true); g.fill();
    g.beginPath(); g.arc(x, y, r * 0.2, 0, TAU); g.fill();
    g.lineWidth = r * 0.09;
    for (var i = 0; i < (spokes || 8); i++) { var a = i * TAU / (spokes || 8) + (t || 0); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.stroke(); }
  }
  VEH.ship = function (g, v, t, S, light) {
    var kind = v.ship || "dread";
    var hull = {
      dread: [-205, 12, -210, -14, 214, -20, 226, -23, 204, 12], pre: [-190, 12, -196, -16, 188, -22, 200, -24, 184, 12],
      bc: [-240, 12, -246, -14, 250, -18, 262, -21, 240, 12], cruiser: [-170, 10, -174, -12, 176, -16, 184, -18, 168, 10],
      destroyer: [-130, 8, -134, -8, 136, -12, 142, -14, 128, 8], minelayer: [-80, 8, -84, -12, 76, -16, 86, -20, 72, 8],
      liner: [-230, 14, -236, -26, 234, -30, 244, -34, 226, 14], steamer: [-110, 10, -114, -14, 106, -18, 114, -20, 100, 10],
      sub: [-150, 10, -155, -4, 120, -9, 158, -2, 140, 10], barge: [-80, 8, -82, -10, 80, -10, 82, 8], dhow: [-60, 6, -70, -14, 60, -12, 76, -24, 52, 6]
    }[kind] || [-200, 10, -205, -14, 205, -18, 215, -20, 195, 10];
    A.poly(g, hull);
    switch (kind) {
      case "dread": case "bc":
        var L = kind === "bc" ? 1.15 : 1;
        A.rect(g, 70 * L, -62, 52, 44); A.rect(g, 76 * L, -76, 38, 14);
        g.lineWidth = 4; g.beginPath(); g.moveTo(96 * L, -76); g.lineTo(100 * L, -160); g.moveTo(84 * L, -76); g.lineTo(98 * L, -150); g.moveTo(112 * L, -76); g.lineTo(101 * L, -150); g.stroke();
        A.rect(g, 90 * L, -168, 20, 12);
        A.poly(g, [26 * L, -18, 30 * L, -86, 54 * L, -86, 52 * L, -18]); A.poly(g, [-14 * L, -18, -10 * L, -80, 12 * L, -80, 10 * L, -18]);
        if (kind === "bc") A.poly(g, [-54, -18, -50, -76, -30, -76, -32, -18]);
        [[160, -34, 1], [124, -46, 1], [-118, -38, -1], [-160, -32, -1]].forEach(function (tu) {
          A.rect(g, tu[0] * L - 18, tu[1], 36, 16); A.rect(g, tu[0] * L + (tu[2] > 0 ? 14 : -52), tu[1] + 5, 38, 4);
        });
        g.lineWidth = 3; g.beginPath(); g.moveTo(-70 * L, -20); g.lineTo(-66 * L, -118); g.stroke();
        v._funnels = [[42 * L, -86], [0, -80]].concat(kind === "bc" ? [[-42, -76]] : []);
        v._guns = [[214 * L, -34], [176 * L, -44], [-206 * L, -34]];
        break;
      case "pre":
        A.rect(g, 60, -58, 44, 40); A.rect(g, -70, -52, 40, 34);
        A.poly(g, [10, -18, 12, -104, 30, -104, 28, -18]); A.poly(g, [-26, -18, -24, -100, -6, -100, -8, -18]);
        g.lineWidth = 5; g.beginPath(); g.moveTo(84, -58); g.lineTo(86, -150); g.moveTo(-50, -52); g.lineTo(-48, -140); g.stroke();
        A.rect(g, 74, -128, 24, 9); A.rect(g, -60, -118, 24, 9);
        A.rect(g, 130, -40, 36, 20); A.rect(g, 160, -32, 34, 4); A.rect(g, -150, -38, 34, 20); A.rect(g, -186, -30, 34, 4);
        v._funnels = [[21, -104], [-15, -100]]; v._guns = [[196, -30], [-188, -28]];
        break;
      case "cruiser":
        A.rect(g, 60, -48, 36, 30); A.rect(g, -40, -40, 110, 22);
        for (var f = 0; f < 4; f++) A.poly(g, [44 - f * 34, -20, 46 - f * 34, -80, 60 - f * 34, -80, 58 - f * 34, -20]);
        g.lineWidth = 3; g.beginPath(); g.moveTo(88, -48); g.lineTo(90, -120); g.moveTo(-120, -20); g.lineTo(-118, -104); g.stroke();
        v._funnels = [[52, -80], [18, -80], [-16, -80], [-50, -80]]; v._guns = [[176, -24], [-170, -22]];
        break;
      case "destroyer":
        A.rect(g, 70, -34, 30, 22);
        for (var d = 0; d < 3; d++) A.poly(g, [34 - d * 36, -12, 36 - d * 36, -52, 48 - d * 36, -52, 46 - d * 36, -12]);
        g.lineWidth = 2.5; g.beginPath(); g.moveTo(88, -34); g.lineTo(90, -90); g.stroke();
        v._funnels = [[41, -52], [5, -52], [-31, -52]]; v._guns = [[136, -16]];
        break;
      case "minelayer": case "steamer":
        A.rect(g, 10, -40, 40, 26); A.rect(g, 14, -50, 30, 10);
        A.poly(g, [-18, -16, -16, -74, -2, -74, -4, -16]);
        g.lineWidth = 2.6; g.beginPath(); g.moveTo(60, -20); g.lineTo(62, -104); g.moveTo(-60, -16); g.lineTo(-58, -86); g.stroke();
        if (kind === "minelayer") for (var mi = 0; mi < 5; mi++) { g.beginPath(); g.arc(-74 + mi * 12, -19, 5, 0, TAU); g.fill(); }
        v._funnels = [[-9, -74]]; v._guns = [];
        break;
      case "liner":
        A.rect(g, -170, -54, 360, 26); A.rect(g, -130, -68, 280, 14); A.rect(g, 120, -82, 40, 14);
        for (var fl = 0; fl < 4; fl++) A.poly(g, [86 - fl * 66, -66, 90 - fl * 66, -156, 116 - fl * 66, -156, 112 - fl * 66, -66]);
        g.lineWidth = 3; g.beginPath(); g.moveTo(196, -32); g.lineTo(200, -170); g.moveTo(-196, -30); g.lineTo(-194, -160); g.stroke();
        v._funnels = [[101, -156], [35, -156], [-31, -156], [-97, -156]]; v._guns = [];
        break;
      case "sub":
        A.poly(g, [-26, -9, -22, -44, 20, -44, 28, -9]);
        g.lineWidth = 3; g.beginPath(); g.moveTo(4, -44); g.lineTo(4, -78); g.lineTo(10, -78); g.stroke();
        A.rect(g, 60, -18, 22, 9); A.rect(g, 76, -16, 20, 3);
        v._funnels = []; v._guns = [[96, -15]];
        break;
      case "barge": A.rect(g, -60, -24, 110, 14); v._funnels = []; v._guns = []; break;
      case "dhow":
        g.lineWidth = 3; g.beginPath(); g.moveTo(0, -12); g.lineTo(-6, -120); g.stroke();
        A.poly(g, [-6, -120, 58, -30, -40, -26]); v._funnels = []; v._guns = []; break;
    }
    if (light && v.lights) {
      g.save(); g.fillStyle = GW.css(S.P.light, 0.8);
      for (var p = -150; p < 160; p += 22) if ((p * 7 + 13) % 3) g.fillRect(p, -8, 3.5, 3.5);
      g.restore();
    }
  };
  VEH.boat = function (g, v, t, S) {
    A.poly(g, [-56, 0, -62, -12, 58, -14, 66, -18, 50, 2]);
    var tq = q12(t);
    for (var i = 0; i < (v.men || 6); i++) {
      var x = -40 + i * 16, ph = tq * 0.006 + (v.seed || 0);
      g.beginPath(); g.arc(x, -34 + Math.sin(ph) * 2, 7, 0, TAU); g.fill();
      A.poly(g, [x - 8, -12, x - 7, -28, x + 7, -28, x + 8, -12]);
      if (v.row !== false) { g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, -20); g.lineTo(x + 26 * Math.cos(ph), 8 + 4 * Math.sin(ph)); g.stroke(); }
      if (v.helmets) { g.beginPath(); g.ellipse(x, -41, 9, 3, 0, 0, TAU); g.fill(); }
    }
  };
  VEH.plane = function (g, v, t) {
    var tri = v.plane === "tri";
    g.beginPath(); g.ellipse(0, 0, 52, 9, 0, 0, TAU); g.fill();
    A.poly(g, [-50, -2, -72, -18, -76, -18, -70, 4]);
    A.rect(g, -76, -3, 22, 5);
    var wings = tri ? [-24, -12, 0] : [-22, 4];
    wings.forEach(function (wy) { A.rect(g, -16, wy - 2, 44, 4.5); });
    g.lineWidth = 2; g.beginPath(); g.moveTo(-2, wings[0]); g.lineTo(-4, 4); g.moveTo(20, wings[0]); g.lineTo(18, 4); g.stroke();
    g.beginPath(); g.arc(8, 16, 5.5, 0, TAU); g.fill(); g.beginPath(); g.moveTo(8, 8); g.lineTo(4, 16); g.stroke();
    g.save(); g.globalAlpha *= 0.35; g.beginPath(); g.ellipse(55, 0, 4, 22, 0, 0, TAU); g.fill(); g.restore();
    A.rect(g, 50, -2, 6, 4);
  };
  VEH.zeppelin = function (g, v, t, S) {
    g.beginPath(); g.ellipse(0, 0, 240, 42, 0, 0, TAU); g.fill();
    A.poly(g, [-200, -10, -262, -52, -250, 0, -262, 50, -200, 10]);
    A.rect(g, 60, 36, 50, 16); A.rect(g, -120, 36, 40, 14);
    g.lineWidth = 1.2; g.strokeStyle = GW.css(S.P.rim, 0.25);
    for (var i = -200; i < 220; i += 26) { g.beginPath(); g.moveTo(i, -40 + Math.abs(i) * 0.02); g.lineTo(i, 40 - Math.abs(i) * 0.02); g.stroke(); }
  };
  VEH.tank = function (g, v, t, S) {
    A.poly(g, [-170, 0, -188, -30, -150, -96, 110, -96, 176, -40, 160, 0]);
    A.rect(g, -30, -76, 70, 44); A.rect(g, 36, -64, 60, 8);
    A.rect(g, -60, -112, 30, 18);
    g.save(); g.strokeStyle = GW.css(S.P.ink, 0.9); g.lineWidth = 7; g.setLineDash([12, 10]); g.lineDashOffset = -(v._dist || 0) * 0.6;
    g.beginPath(); g.moveTo(-170, 0); g.lineTo(-188, -30); g.lineTo(-150, -96); g.lineTo(110, -96); g.lineTo(176, -40); g.lineTo(160, 0); g.closePath(); g.stroke(); g.restore();
    A.rect(g, -212, -22, 40, 6); wheel(g, -212, -14, 14, 0, 6);
  };
  VEH.train = function (g, v, t, S, light) {
    var cars = v.cars == null ? 3 : v.cars, ang = -(v._dist || 0) / 26;
    A.rect(g, -10, -110, 170, 70); A.rect(g, -40, -150, 64, 110);
    A.rect(g, 150, -140, 18, 40); A.poly(g, [144, -140, 150, -162, 172, -162, 176, -140]);
    g.beginPath(); g.arc(94, -116, 12, Math.PI, 0); g.fill();
    A.poly(g, [168, -40, 196, -8, 160, -8]);
    A.rect(g, -44, -40, 216, 14);
    [0, 50, 100].forEach(function (wx) { wheel(g, wx, -14, 26, ang, 10); });
    wheel(g, 150, -10, 14, ang, 6); wheel(g, -26, -10, 14, ang, 6);
    g.lineWidth = 5; g.beginPath(); g.moveTo(Math.cos(ang) * 14, -14 + Math.sin(ang) * 14); g.lineTo(100 + Math.cos(ang) * 14, -14 + Math.sin(ang) * 14); g.stroke();
    A.rect(g, -150, -110, 100, 84); wheel(g, -130, -12, 14, ang, 6); wheel(g, -70, -12, 14, ang, 6);
    v._stack = [159, -162];
    for (var c = 0; c < cars; c++) {
      var x0 = -170 - (c + 1) * 250;
      A.rect(g, x0, -140, 236, 112); A.poly(g, [x0 - 4, -140, x0 + 6, -156, x0 + 230, -156, x0 + 240, -140]);
      wheel(g, x0 + 36, -12, 15, ang, 6); wheel(g, x0 + 70, -12, 15, ang, 6); wheel(g, x0 + 166, -12, 15, ang, 6); wheel(g, x0 + 200, -12, 15, ang, 6);
      if (light) { g.save(); g.fillStyle = GW.css(S.P.light, v.lit === false ? 0.15 : 0.78); for (var w = 0; w < 6; w++) g.fillRect(x0 + 16 + w * 36, -122, 24, 30); g.restore(); }
    }
  };
  VEH.car = function (g, v, t, S) {
    var ang = -(v._dist || 0) / 30;
    A.poly(g, [-120, -30, -116, -62, -40, -66, 10, -64, 60, -58, 104, -54, 118, -36, 118, -22, -120, -22]);
    A.poly(g, [-116, -62, -128, -86, -100, -92, -86, -66]);
    wheel(g, -74, -22, 26, ang, 12); wheel(g, 74, -22, 26, ang, 12);
    (v.occ || [[-60, "peak"], [20, "peak"]]).forEach(function (o) {
      g.beginPath(); g.arc(o[0], -92, 11, 0, TAU); g.fill(); A.rect(g, o[0] - 12, -84, 24, 24);
      g.save(); g.translate(o[0], -92); hat(g, o[1]); if (o[2]) { g.lineWidth = 3; g.beginPath(); g.moveTo(-2, -18); g.quadraticCurveTo(-12, -34, -20, -28); g.stroke(); } g.restore();
    });
  };
  /* A 1914–18 lorry (Berliet CBA, Thornycroft J): bonnet, open cab, canvas tilt over the load. */
  VEH.lorry = function (g, v, t, S, light) {
    var ang = -(v._dist || 0) / 24;
    A.rect(g, -170, -44, 322, 12);
    g.beginPath(); g.moveTo(-170, -44); g.lineTo(-170, -112); g.quadraticCurveTo(-78, -146, 16, -112); g.lineTo(16, -44); g.closePath(); g.fill();
    A.poly(g, [22, -44, 22, -120, 80, -122, 82, -114, 72, -112, 68, -76, 92, -72, 92, -44]);
    A.poly(g, [88, -74, 142, -70, 152, -60, 152, -40, 88, -40]);
    A.rect(g, 146, -72, 8, 34);
    wheel(g, -112, -24, 26, ang, 10); wheel(g, -62, -24, 26, ang, 10); wheel(g, 112, -22, 23, ang, 10);
    if (v.rider !== false) { g.beginPath(); g.arc(50, -98, 10, 0, TAU); g.fill(); g.save(); g.translate(50, -98); hat(g, v.hat || "cap"); g.restore(); }
    if (light) {
      g.save(); g.strokeStyle = "rgba(255,240,210,0.12)"; g.lineWidth = 2;
      for (var r = -150; r < 10; r += 36) { g.beginPath(); g.moveTo(r, -44); g.lineTo(r, -118 - Math.sin((r + 170) / 186 * Math.PI) * 14); g.stroke(); }
      g.restore();
    }
  };
  /* A Renault AG-1 landaulet, the Paris "taxi of the Marne": closed rear body, driver open under the canopy,
     the sloping coal-scuttle bonnet. */
  VEH.taxi = function (g, v, t, S, light) {
    var ang = -(v._dist || 0) / 22;
    g.beginPath(); g.moveTo(-86, -24); g.lineTo(-88, -70); g.quadraticCurveTo(-88, -100, -60, -102); g.lineTo(30, -102); g.lineTo(32, -97);
    g.lineTo(-2, -96); g.lineTo(-2, -60); g.lineTo(28, -58); g.quadraticCurveTo(72, -52, 90, -36); g.lineTo(90, -24); g.closePath(); g.fill();
    A.rect(g, 27, -100, 3, 44); A.rect(g, -92, -27, 188, 5);
    wheel(g, -50, -20, 21, ang, 10); wheel(g, 58, -20, 21, ang, 10);
    if (v.rider !== false) { g.beginPath(); g.arc(14, -79, 9, 0, TAU); g.fill(); A.rect(g, 6, -71, 16, 14); g.save(); g.translate(14, -79); hat(g, v.hat || "cap"); g.restore(); }
    if (light) { g.save(); g.fillStyle = "rgba(255,240,210,0.14)"; A.rect(g, -74, -90, 58, 26); g.restore(); }
  };
  VEH.gun = function (g, v, t, S) {
    var ft = v.fx.fire != null ? t - v.fx.fire : 99999, per = v.rate || 2600, since = v.fx.fire != null ? (t - v.fx.fire) % per : 99999;
    var rec = since < 300 ? Math.sin(since / 300 * Math.PI) * 14 : 0;
    wheel(g, 0, -34, 34, 0, 12);
    A.poly(g, [-20, -30, -130, -6, -128, 2, -18, -22]);
    g.save(); g.translate(0, -56); g.rotate(-(v.elev || 0.18));
    A.rect(g, -30 - rec, -8, 120, 16); A.rect(g, 60 - rec, -5, 70, 10);
    g.restore();
    A.poly(g, [10, -40, 18, -96, 30, -96, 28, -40]);
    v._muzzle = [0 + Math.cos(-(v.elev || 0.18)) * 130, -56 + Math.sin(-(v.elev || 0.18)) * 130];
    v._flash = since < 140;
    return ft;
  };
  VEH.horse = function (g, v, t, S) {
    var sp = Math.abs(v._speed || 0), ph = (v._dist || 0) / 42 + (v.seed || 0), gal = sp > 0.05, bob = gal ? Math.sin(ph * 2) * 3 : 0;
    g.save(); g.translate(0, bob);
    /* barrel, chest and quarters */
    g.beginPath(); g.moveTo(62, -122);
    g.bezierCurveTo(40, -134, -30, -132, -54, -124); g.bezierCurveTo(-72, -118, -74, -96, -62, -88);
    g.bezierCurveTo(-30, -80, 20, -78, 50, -86); g.bezierCurveTo(66, -92, 72, -110, 62, -122); g.closePath(); g.fill();
    /* arched neck and head */
    g.beginPath(); g.moveTo(30, -126); g.bezierCurveTo(46, -150, 62, -176, 80, -184);
    g.lineTo(90, -178); g.bezierCurveTo(100, -168, 110, -154, 114, -144); g.bezierCurveTo(114, -138, 106, -136, 100, -140);
    g.bezierCurveTo(92, -146, 86, -150, 80, -150); g.bezierCurveTo(74, -140, 70, -120, 64, -104); g.closePath(); g.fill();
    A.poly(g, [80, -182, 82, -196, 88, -184]); A.poly(g, [86, -180, 91, -192, 93, -178]);
    /* mane and tail */
    g.lineWidth = 4; g.beginPath(); g.moveTo(34, -130); for (var m = 0; m <= 8; m++) g.lineTo(34 + m * 5.5 - (m % 2) * 7, -132 - m * 6.2 - (m % 2) * 4); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(-64, -114); g.bezierCurveTo(-92, -110, -90 - (gal ? 20 : 0), -78, -84 - (gal ? 26 : 0), -52 + (gal ? 12 : 0)); g.stroke();
    g.restore();
    var legs = [[-46, 0], [-30, 1.2], [36, 2.4], [52, 3.6]];
    g.lineCap = "round";
    legs.forEach(function (l, i) {
      var a = gal ? 0.55 * Math.sin(ph + l[1]) : (i % 2 ? 0.06 : -0.04);
      var kx = l[0] + Math.sin(a) * 38, ky = -90 + Math.cos(a) * 38;
      g.lineWidth = 12; g.beginPath(); g.moveTo(l[0], -98); g.lineTo(kx, ky); g.stroke();
      var b = a + (gal ? -0.7 * Math.max(0, Math.sin(ph + l[1] + 1)) : 0);
      var fx = kx + Math.sin(b) * 46, fy = ky + Math.cos(b) * 46;
      g.lineWidth = 7; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
      A.poly(g, [fx - 6, fy - 4, fx + 8, fy - 4, fx + 9, fy + 2, fx - 6, fy + 2]);
    });
    if (v.rider !== false) {
      g.save(); g.translate(0, bob);
      A.poly(g, [-14, -126, -8, -172, 14, -172, 20, -126]);
      g.beginPath(); g.arc(4, -184, 10.5, 0, TAU); g.fill();
      g.save(); g.translate(4, -184); hat(g, v.hat || "slouch"); g.restore();
      g.lineWidth = 7; g.beginPath(); g.moveTo(10, -166); g.lineTo(46, gal ? -156 : -134); g.stroke();
      g.lineWidth = 10; g.beginPath(); g.moveTo(0, -126); g.lineTo(20, -98); g.lineTo(14, -72); g.stroke();
      if (v.weapon !== false) { g.lineWidth = 3; g.beginPath(); g.moveTo(42, -156); g.lineTo(gal ? 124 : 62, gal ? -170 : -220); g.stroke(); }
      g.restore();
    }
  };
  VEH.camel = function (g, v, t, S) {
    var sp = Math.abs(v._speed || 0), ph = (v._dist || 0) / 50 + (v.seed || 0), mv = sp > 0.02, sway = mv ? Math.sin(ph * 2) * 2.5 : 0;
    g.save(); g.translate(0, sway);
    /* body with the hump */
    g.beginPath(); g.moveTo(-66, -112);
    g.bezierCurveTo(-60, -140, -36, -186, -6, -186); g.bezierCurveTo(22, -186, 34, -150, 46, -136);
    g.bezierCurveTo(58, -130, 62, -114, 54, -104); g.bezierCurveTo(20, -92, -30, -90, -58, -98); g.closePath(); g.fill();
    /* long S-curved neck and head */
    g.beginPath(); g.moveTo(40, -132); g.bezierCurveTo(70, -124, 82, -120, 90, -150);
    g.bezierCurveTo(94, -168, 100, -182, 112, -186); g.bezierCurveTo(126, -186, 136, -178, 140, -170);
    g.bezierCurveTo(138, -164, 128, -164, 122, -166); g.bezierCurveTo(112, -160, 108, -150, 104, -136);
    g.bezierCurveTo(96, -110, 76, -100, 52, -104); g.closePath(); g.fill();
    A.poly(g, [110, -186, 112, -196, 116, -186]);
    g.lineWidth = 5; g.beginPath(); g.moveTo(-64, -110); g.quadraticCurveTo(-76, -100, -72, -76); g.stroke();
    g.restore();
    [[-50, 0], [-34, 1.6], [30, 3.1], [44, 4.6]].forEach(function (l) {
      var a = mv ? 0.34 * Math.sin(ph + l[1]) : 0.02;
      var kx = l[0] + Math.sin(a) * 52, ky = -100 + Math.cos(a) * 52;
      g.lineWidth = 11; g.lineCap = "round"; g.beginPath(); g.moveTo(l[0], -104); g.lineTo(kx, ky); g.stroke();
      var b = a - (mv ? 0.3 * Math.max(0, Math.sin(ph + l[1] + 1)) : 0), fx = kx + Math.sin(b) * 50, fy = ky + Math.cos(b) * 50;
      g.lineWidth = 7; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
      g.beginPath(); g.ellipse(fx + 3, fy - 1, 9, 4, 0, 0, TAU); g.fill();
    });
    if (v.rider !== false) {
      g.save(); g.translate(0, sway);
      A.poly(g, [-30, -180, 20, -176, 16, -164, -26, -166]);
      A.poly(g, [-12, -178, -8, -226, 12, -226, 16, -178]);
      g.beginPath(); g.arc(3, -238, 10, 0, TAU); g.fill();
      g.save(); g.translate(3, -238); hat(g, v.hat || "keffiyeh"); g.restore();
      g.lineWidth = 8; g.beginPath(); g.moveTo(-2, -180); g.lineTo(20, -156); g.lineTo(14, -128); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(-6, -220); g.lineTo(-34, -282); g.stroke();
      g.restore();
    }
  };
  VEH.cart = function (g, v, t, S) {
    var ang = -(v._dist || 0) / 28;
    A.rect(g, -70, -70, 110, 40); wheel(g, -30, -30, 28, ang, 8);
    g.lineWidth = 4; g.beginPath(); g.moveTo(40, -44); g.lineTo(96, -52); g.stroke();
    g.save(); g.translate(130, 0); VEH.horse(g, { rider: false, _speed: v._speed, _dist: v._dist, seed: 3 }, t, S); g.restore();
    if (v.load !== false) { g.beginPath(); g.ellipse(-20, -80, 46, 18, 0, Math.PI, 0); g.fill(); }
  };
  VEH.mg = function (g, v, t, S) {
    g.lineWidth = 4; g.beginPath(); g.moveTo(0, -30); g.lineTo(-26, 0); g.moveTo(0, -30); g.lineTo(24, 0); g.moveTo(0, -30); g.lineTo(0, 0); g.stroke();
    A.rect(g, -30, -44, 60, 16); A.rect(g, 28, -40, 44, 8);
    v._muzzle = [74, -36]; v._flash = v.fx.fire != null && t > v.fx.fire && (Math.floor(t / 70) % 2 === 0);
  };
  VEH.table = function (g, v) {
    A.rect(g, -(v.w || 300) / 2, -76, v.w || 300, 12);
    A.rect(g, -(v.w || 300) / 2 + 10, -64, 8, 64); A.rect(g, (v.w || 300) / 2 - 18, -64, 8, 64);
    if (v.cloth) A.poly(g, [-(v.w || 300) / 2 - 6, -76, (v.w || 300) / 2 + 6, -76, (v.w || 300) / 2 + 10, -26, -(v.w || 300) / 2 - 10, -26]);
  };

  /* Draw any vehicle with rim light. */
  ACT.drawVehicle = function (g, v, t, S, clipY) {
    var x = v.xAt(t), y = v.y, s = v.s, f = v.face;
    v._speed = v.speed(t); v._dist = v.dist(t);
    var rot = 0, dy = 0;
    if (v.fx.sink != null && t > v.fx.sink) { var p = GW.seg(t, v.fx.sink, v.fx.sink + (v.d.sinkDur || 14000)); rot = -0.16 * GW.ease.inn(p) * (v.d.sinkDir || 1); dy = 140 * GW.ease.inn(p) * s; }
    if (v.fx.dive != null && t > v.fx.dive) dy = 70 * GW.ease.sm(GW.seg(t, v.fx.dive, v.fx.dive + 5000)) * s;
    if (v.k === "plane" && v.d.bank) rot = v.d.bank;
    var fn = VEH[v.k], L = S.lightDir(x, y - 60 * s);
    var base = GW.css(GW.mix(v.d.col || "#35373a", S.P.ink, S.darken + 0.05));
    g.save();
    if (clipY != null) { g.beginPath(); g.rect(-2000, -2000, 6000, clipY + 2000); g.clip(); }
    [["rim", GW.css(S.P.rim, 0.6), L[0] * 2.2, L[1] * 2.2], ["body", base, 0, 0]].forEach(function (pass) {
      g.save(); g.translate(x + pass[2], y + dy + pass[3]); if (rot) g.rotate(rot * f); g.scale(s * f, s);
      g.fillStyle = pass[1]; g.strokeStyle = pass[1]; g.lineCap = "round";
      fn(g, v, t, S, pass[0] === "body");
      g.restore();
    });
    g.restore();
    v._pos = [x, y + dy, rot];
    return v._pos;
  };
  ACT.worldPt = function (v, lx, ly) {
    var p = v._pos || [v.xAt(0), v.y, 0], s = v.s, f = v.face, c = Math.cos(p[2] * f), sn = Math.sin(p[2] * f);
    var X = lx * s * f, Y = ly * s;
    return [p[0] + X * c - Y * sn, p[1] + X * sn + Y * c];
  };
})();
