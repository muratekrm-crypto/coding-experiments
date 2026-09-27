/* The Great War — film engine · exterior sets
   Each set returns { layers:[{z,paint,res,blur}], dyn:[{z,draw}], ground, light, water, init }.
   z: parallax depth (0 = infinitely far, 1 = actor plane, >1 = foreground occluder). */
(function () {
  "use strict";
  var GW = window.GW, A = GW.A, B = A.B, FX = GW.FX, ACT = GW.ACT, W = GW.W, H = GW.H, M = A.M, TAU = GW.TAU;
  var SETS = (GW.SETS = GW.SETS || {});
  function c(col, a) { return GW.css(col, a); }
  function mix(a, b, t) { return GW.mix(a, b, t); }

  /* Out-of-focus foreground corner (painted, then softened by the engine). */
  function occluder(g, P, where, seed) {
    var R = GW.rng(seed || 3);
    g.fillStyle = c(P.ink);
    if (where === "none") return;
    if (where === "bl" || where === "both") A.poly(g, [-M, H + M, -M, 640 + R() * 60, 120, 700, 330, 800, 470, H + M]);
    if (where === "br" || where === "both") A.poly(g, [W + M, H + M, W + M, 620 + R() * 60, W - 150, 690, W - 330, 810, W - 480, H + M]);
    if (where === "b") A.poly(g, [-M, H + M, -M, 840, 300, 800, 700, 830, 1100, 795, W + M, 830, W + M, H + M]);
    if (where === "tl") A.poly(g, [-M, -M, 520, -M, 380, 60, 150, 130, -M, 170]);
    if (where === "tr") A.poly(g, [W + M, -M, W - 520, -M, W - 380, 60, W - 150, 130, W + M, 170]);
  }
  SETS._occluder = occluder;

  /* ---------------- city skyline, optional harbour ---------------- */
  SETS.skyline = function (o, S) {
    var P = S.P, hz = o.horizon || 650, water = o.harbor ? 705 : null;
    var cel = o.cel || (P.moon ? [1210, 180, 54] : P.sun ? [1120, hz - 150, 80] : null);
    var beams = o.lights || 0, R = GW.rng(S.seed);
    return {
      light: cel ? [cel[0], cel[1]] : [1200, 200], ground: water ? 860 : 830, water: water,
      layers: [
        { z: 0.05, res: 0.6, paint: function (g) {
          A.sky(g, P, { horizon: hz, seed: S.seed, cel: cel });
          A.ridge(g, { y: hz - 30, amp: 90, freq: 0.0028, seed: S.seed + 1, col: c(mix(P.far, P.sky[2], 0.55)) });
          A.haze(g, hz - 10, 90, P.glow, 0.22);
        } },
        { z: 0.3, paint: function (g) {
          var col = c(mix(P.mid, P.far, 0.42));
          var wins = A.city(g, o.city || "generic", hz + 26, col, S.seed);
          A.mottle(g, P.far, 0.3, S.seed, 16, 320);
          g.fillStyle = c(P.light, 0.8);
          wins.forEach(function (w, i) { if (i % 3) g.fillRect(w[0], w[1], 7, 10); });
          wins.forEach(function (w, i) { if (i % 5 === 0) A.glow(g, w[0] + 3, w[1] + 5, 24, P.glow, 0.25); });
          A.haze(g, hz + 20, 60, P.fog, 0.4);
        } },
        { z: 0.72, paint: function (g) {
          if (water) {
            var gr = g.createLinearGradient(0, water, 0, H + M);
            gr.addColorStop(0, P.sea[0]); gr.addColorStop(1, P.sea[1]);
            g.fillStyle = gr; g.fillRect(-M, water, W + 2 * M, H + M - water);
            if (cel) for (var i = 0; i < 12; i++) { g.fillStyle = c(P.light, 0.16 - i * 0.011); g.fillRect(cel[0] - 70 - i * 8 + R() * 30, water + 8 + i * 13, 140 + i * 16, 3); }
            g.fillStyle = c(P.ink); A.rect(g, -M, 870, W + 2 * M, 40 + M);
            A.rect(g, 180, 842, 22, 30); A.rect(g, 1320, 846, 26, 26);
          } else {
            g.fillStyle = c(mix(P.ink, P.mid, 0.2));
            B.houses(g, -M, W + M, H + M, S.seed + 7, o.city === "istanbul" ? "wood" : "mixed", 190, 290);
            g.fillStyle = c(P.ink);
            B.houses(g, -M, W + M, H + M, S.seed + 11, "flat", 90, 150);
          }
        } },
        { z: 1.32, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "bl", S.seed); } }
      ],
      dyn: [
        { z: 0.04, draw: function (g, t) {
          if (o.zeppelin) {
            var zx = -300 + ((t * 0.018) % (W + 700)), zy = 200;
            g.fillStyle = c(mix(P.ink, P.far, 0.2));
            g.save(); g.translate(zx, zy); g.scale(0.5, 0.5); ACT.VEH.zeppelin(g, {}, t, S); g.restore();
          }
          for (var b = 0; b < beams; b++) {
            var bx = 260 + b * (1100 / Math.max(1, beams - 1)), ang = -Math.PI / 2 + Math.sin(t * 0.00035 + b * 1.9) * 0.55;
            g.save(); g.globalCompositeOperation = "lighter";
            A.beam(g, bx, hz + 10, ang, 900, 0.035, P.light, 0.14);
            g.restore();
          }
        } },
        { z: 0.31, draw: function (g, t) {
          (o.fires || []).forEach(function (f, i) {
            var fl = 0.7 + 0.3 * Math.sin(t * 0.013 + i * 3) * Math.sin(t * 0.007 + i);
            A.glow(g, f[0], f[1], 160 * fl, "#ff8a3c", 0.4, "lighter");
          });
        } }
      ],
      init: function (fx) {
        (o.fires || []).forEach(function (f) {
          fx.add("smoke", { x: f[0], y: f[1] - 20, rate: 0.006, size: 60, rise: 0.02, wind: 0.01, life: 9000, z: 0.3, col: "#1b1512", a: 0.55, w: 60 });
          fx.add("fire", { x: f[0], y: f[1], rate: 0.03, size: 26, z: 0.31, w: 70 });
        });
      }
    };
  };

  /* ---------------- perspective street ---------------- */
  SETS.street = function (o, S) {
    var P = S.P, VX = 800, VY = o.vy || 450, R = GW.rng(S.seed);
    function px(xn, d) { return VX + (xn - VX) / d; }
    function py(yn, d) { return VY + (yn - VY) / d; }
    var nearL = -260, nearR = W + 260, roofY = -60, groundY = 1150, farD = o.far || 5.5;
    var lamps = [];
    return {
      light: o.light || [800, 330], ground: 850,
      layers: [
        { z: 0.05, res: 0.6, paint: function (g) {
          A.sky(g, P, { horizon: VY + 40, seed: S.seed, clouds: 6, cel: o.cel || (P.moon ? [800, 230, 34] : null) });
          g.fillStyle = c(mix(P.far, P.sky[2], 0.25));
          var vista = o.vista || "spire", bx = VX, by = py(groundY, farD) - 30;
          g.save(); g.translate(bx, by); g.scale(1.6, 1.6); g.translate(-bx, -by);
          if (vista === "minaret") { B.minaret(g, bx - 60, by, 230, 12); B.dome(g, bx + 30, by - 40, 50, 16); A.rect(g, bx - 20, by - 40, 110, 40); }
          else if (vista === "mosque") B.mosque(g, bx, by, 0.7, 4);
          else if (vista === "eiffel") B.eiffel(g, bx + 40, by, 360);
          else if (vista === "admiralty") { B.spire(g, bx - 16, by, 32, 120, 190); A.rect(g, bx - 200, by - 60, 400, 60); }
          else if (vista === "gate") B.brandenburg(g, bx, by, 0.8);
          else if (vista === "citywall") { /* Jerusalem: Ottoman walls, the Citadel tower and the Jaffa Gate */
            B.walls(g, bx - 330, bx + 330, by, 120); A.rect(g, bx - 70, by - 180, 110, 180);
            for (var cw = bx - 70; cw < bx + 40; cw += 16) A.rect(g, cw, by - 192, 9, 12);
            B.minaret(g, bx + 150, by - 110, 110, 10); B.dome(g, bx + 260, by - 130, 44, 12);
            g.save(); g.fillStyle = c(mix(P.far, P.ink, 0.55)); g.beginPath(); g.moveTo(bx - 40, by); g.lineTo(bx - 40, by - 70); g.arc(bx - 15, by - 70, 25, Math.PI, 0); g.lineTo(bx + 10, by); g.fill(); g.restore();
          }
          else if (vista === "clock") B.clocktower(g, bx - 20, by, 38, 190);
          else if (vista === "none") { }
          else B.spire(g, bx - 16, by, 32, 140, 120);
          g.restore();
          A.haze(g, by - 10, 70, P.fog, 0.3);
        } },
        { z: 0.55, paint: function (g) {
          var wall = c(mix(P.mid, P.far, 0.3)), wall2 = c(mix(P.mid, P.far, 0.18));
          /* facades */
          g.fillStyle = wall;
          A.poly(g, [nearL - M, roofY - 400, px(nearL, farD), py(roofY, farD), px(nearL, farD), py(groundY, farD), nearL - M, groundY + M]);
          g.fillStyle = wall2;
          A.poly(g, [nearR + M, roofY - 400, px(nearR, farD), py(roofY, farD), px(nearR, farD), py(groundY, farD), nearR + M, groundY + M]);
          g.fillStyle = c(mix(P.mid, P.far, 0.45));
          A.rect(g, px(nearL, farD), py(roofY + 560, farD), px(nearR, farD) - px(nearL, farD), py(groundY, farD) - py(roofY + 560, farD));
          g.fillStyle = c(mix(P.mid, P.far, 0.3)); B.houses(g, px(nearL, farD), px(nearR, farD), py(groundY, farD) - 40, S.seed + 5, "mixed", 16, 44);
          /* windows in perspective */
          [[nearL, 1], [nearR, -1]].forEach(function (side) {
            for (var d = 1.25; d < farD; d *= 1.22) {
              for (var fl = 0; fl < 4; fl++) {
                var yT = 80 + fl * 230, yB = yT + 150;
                var x1 = px(side[0], d), x2 = px(side[0], d * 1.12);
                var lit = R() < (o.lit == null ? 0.35 : o.lit);
                g.fillStyle = lit ? c(P.light, 0.55 + R() * 0.3) : c(P.ink, 0.55);
                A.poly(g, [x1, py(yT, d), x2, py(yT, d * 1.12), x2, py(yB, d * 1.12), x1, py(yB, d)]);
                if (lit) A.glow(g, (x1 + x2) / 2, (py(yT, d) + py(yB, d)) / 2, 60 / d, P.glow, 0.25);
              }
              g.fillStyle = c(P.ink, 0.35);
              A.poly(g, [px(side[0], d), py(20, d), px(side[0], d * 1.22), py(20, d * 1.22), px(side[0], d * 1.22), py(34, d * 1.22), px(side[0], d), py(34, d)]);
            }
          });
          /* road */
          var gr = g.createLinearGradient(0, VY, 0, H + M);
          gr.addColorStop(0, c(mix(P.far, P.mid, 0.5))); gr.addColorStop(1, c(P.ink));
          g.fillStyle = gr;
          A.poly(g, [px(nearL, farD), py(groundY, farD), px(nearR, farD), py(groundY, farD), nearR + M, H + M, nearL - M, H + M]);
          g.strokeStyle = c(P.light, 0.05); g.lineWidth = 1;
          for (var k = 0; k < 26; k++) { var yy = VY + 40 + k * k * 0.9; g.beginPath(); g.moveTo(-M, yy); g.lineTo(W + M, yy); g.stroke(); }
          A.mottle(g, P.far, 0.2, S.seed + 2, 14, 360);
          if (o.banners) {
            for (var bnr = 0; bnr < 6; bnr++) {
              var bd = 1.4 + bnr * 0.6;
              g.fillStyle = c(typeof o.banners === "string" ? o.banners : "#8f2a22", 0.85);
              A.poly(g, [px(nearL, bd) + 4, py(300, bd), px(nearL, bd) + 60 / bd * 2, py(300, bd), px(nearL, bd) + 60 / bd * 2, py(600, bd), px(nearL, bd) + 30 / bd * 2, py(660, bd), px(nearL, bd) + 4, py(600, bd)]);
            }
          }
        } },
        { z: 0.85, paint: function (g) {
          g.fillStyle = c(P.ink);
          [[180, 1.3], [1420, 1.3], [470, 2.3], [1130, 2.3]].forEach(function (lp) {
            var s = 1 / lp[1] * 1.4, x = px(lp[0] > 800 ? nearR - 120 : nearL + 120, lp[1]), base = py(groundY, lp[1]);
            lamps.push(A.lamppost(g, x, base, 300 * s, c(P.ink)));
          });
        } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "none", S.seed); } }
      ],
      dyn: [
        { z: 0.86, draw: function (g, t) {
          lamps.forEach(function (l, i) {
            var f = 0.85 + 0.15 * Math.sin(t * 0.02 + i * 2) * Math.sin(t * 0.013 + i);
            A.glow(g, l[0], l[1], 120 * f, P.glow, 0.5, "lighter");
            A.glow(g, l[0], l[1], 26, P.light, 0.9, "lighter");
          });
        } }
      ]
    };
  };

  /* ---------------- quay with river and stone bridge (Sarajevo) ---------------- */
  SETS.quay = function (o, S) {
    var P = S.P, river = 610, R = GW.rng(S.seed);
    return {
      light: o.light || [1240, 170], ground: 842, water: null,
      layers: [
        { z: 0.05, res: 0.6, paint: function (g) {
          A.sky(g, P, { horizon: 520, seed: S.seed, clouds: 7 });
          A.ridge(g, { y: 470, amp: 150, freq: 0.0026, seed: S.seed + 3, col: c(mix(P.far, P.sky[2], 0.45)) });
          A.ridge(g, { y: 530, amp: 90, freq: 0.004, seed: S.seed + 4, col: c(mix(P.far, P.sky[2], 0.25)) });
        } },
        { z: 0.34, paint: function (g) {
          A.city(g, o.city || "sarajevo", river - 6, c(mix(P.mid, P.far, 0.4)), S.seed);
          A.mottle(g, P.far, 0.25, S.seed, 14, 300);
          A.haze(g, river - 10, 50, P.fog, 0.4);
        } },
        { z: 0.55, paint: function (g) {
          var gr = g.createLinearGradient(0, river, 0, 700);
          gr.addColorStop(0, c(mix(P.sea[0], P.glow, 0.15))); gr.addColorStop(1, P.sea[1]);
          g.fillStyle = gr; g.fillRect(-M, river, W + 2 * M, 100);
          for (var i = 0; i < 18; i++) { g.fillStyle = c(P.light, 0.05 + R() * 0.07); g.fillRect(R() * W, river + 8 + R() * 80, 40 + R() * 120, 2); }
          g.fillStyle = c(mix(P.mid, P.far, 0.15));
          if (o.bridge !== false) B.bridge(g, 140, 640, 588, 640, 4);
          A.rect(g, -M, 694, W + 2 * M, 16);
        } },
        { z: 0.82, paint: function (g) {
          var gr = g.createLinearGradient(0, 700, 0, H + M);
          gr.addColorStop(0, c(mix(P.mid, P.far, 0.2))); gr.addColorStop(1, c(P.ink));
          g.fillStyle = gr; g.fillRect(-M, 706, W + 2 * M, H + M - 706);
          g.strokeStyle = c(P.light, 0.05);
          for (var k = 0; k < 12; k++) { g.beginPath(); g.moveTo(-M, 720 + k * k * 1.3); g.lineTo(W + M, 720 + k * k * 1.3); g.stroke(); }
          g.fillStyle = c(P.ink);
          A.poly(g, [1330, 706, 1330, 180, 1420, 150, W + M, 150, W + M, H + M, 1330, H + M]);
          for (var r = 0; r < 4; r++) for (var q = 0; q < 2; q++) { g.fillStyle = c(P.light, 0.45 + R() * 0.3); g.fillRect(1356 + q * 80, 230 + r * 110, 34, 56); }
          g.fillStyle = c(P.ink);
          A.lamppost(g, 1060, 830, 300, c(P.ink));
          A.lamppost(g, 360, 830, 300, c(P.ink));
        } }
      ],
      dyn: [{ z: 0.83, draw: function (g, t) { A.glow(g, 1060, 516, 110, P.glow, 0.45, "lighter"); A.glow(g, 360, 516, 110, P.glow, 0.45, "lighter"); } }]
    };
  };

  /* ---------------- trench interior ---------------- */
  SETS.trench = function (o, S) {
    var P = S.P, top = o.top || 330, R = GW.rng(S.seed);
    var flares = o.flares || 0;
    return {
      light: o.light || [1100, 120], ground: 842,
      layers: [
        { z: 0.05, res: 0.6, paint: function (g) { A.sky(g, P, { horizon: top + 30, seed: S.seed, clouds: 10 }); A.haze(g, top, 80, P.glow, 0.35); } },
        { z: 0.2, paint: function (g) {
          g.fillStyle = c(mix(P.far, P.sky[2], 0.3));
          for (var i = 0; i < 7; i++) B.deadTree(g, 80 + i * 240 + R() * 90, top + 10, 110 + R() * 90, S.seed + i);
          A.wire(g, -M, W + M, top + 8, c(mix(P.far, P.ink, 0.4)), S.seed);
        } },
        { z: 0.62, paint: function (g) {
          var wall = c(mix(P.mid, P.far, 0.25));
          g.fillStyle = wall;
          A.rough(g, [[-M, top + 20], [W + M, top + 12], [W + M, 790], [-M, 800]], 7, S.seed, true); g.fill();
          A.sandbags(g, -M, W + M, top + 40, 3, c(mix(P.mid, P.far, 0.38)), S.seed);
          g.fillStyle = c(mix(P.ink, P.mid, 0.4));
          for (var x = -M + 60; x < W + M; x += 150 + R() * 40) { A.rect(g, x, top + 60, 12, 700); }
          g.strokeStyle = c(P.ink, 0.5); g.lineWidth = 3;
          for (var yy = top + 120; yy < 760; yy += 36) { g.beginPath(); g.moveTo(-M, yy + R() * 4); g.lineTo(W + M, yy + R() * 4); g.stroke(); }
          g.fillStyle = c(mix(P.mid, P.ink, 0.3)); A.rect(g, -M, 690, W + 2 * M, 22);
          if (o.dugout !== false) {
            g.fillStyle = c(P.ink); A.rect(g, 1110, 520, 170, 272);
            A.rect(g, 1090, 505, 210, 22);
            A.glow(g, 1195, 700, 130, "#f0a050", 0.55);
            g.fillStyle = c("#ffc070", 0.5); A.rect(g, 1180, 690, 10, 16);
          }
          if (o.ladders !== false) {
            g.strokeStyle = c(mix(P.ink, P.mid, 0.3)); g.lineWidth = 7;
            [300, 760].forEach(function (lx) {
              g.beginPath(); g.moveTo(lx, 800); g.lineTo(lx - 30, top - 30); g.moveTo(lx + 44, 800); g.lineTo(lx + 14, top - 30); g.stroke();
              g.lineWidth = 5; for (var r = 0; r < 9; r++) { var ly = 780 - r * ((800 - top) / 9); g.beginPath(); g.moveTo(lx - (780 - ly) * 0.08, ly); g.lineTo(lx + 44 - (780 - ly) * 0.08, ly); g.stroke(); }
              g.lineWidth = 7;
            });
          }
          A.mottle(g, P.far, 0.25, S.seed + 5, 22, 260);
        } },
        { z: 0.95, paint: function (g) {
          g.fillStyle = c(mix(P.ink, P.mid, 0.25)); A.rect(g, -M, 800, W + 2 * M, H + M - 800);
          g.fillStyle = c(mix(P.mid, P.far, 0.2));
          for (var x = -M; x < W + M; x += 52) A.rect(g, x, 818, 44, 9);
          if (o.water) { g.fillStyle = c(P.sky[2], 0.18); A.rect(g, -M, 840, W + 2 * M, 60); }
        } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "br", S.seed); } }
      ],
      dyn: [
        { z: 0.1, draw: function (g, t) {
          for (var f = 0; f < flares; f++) {
            var per = 9000, ph = ((t + f * 4100) % per) / per, fx = 300 + f * 520 + Math.sin(f * 7) * 90;
            var fy = top - 220 + ph * 240;
            if (ph < 0.92) {
              var k = Math.sin(ph * Math.PI);
              A.glow(g, fx, fy, 420 * k, P.light, 0.26 * k, "lighter");
              A.glow(g, fx, fy, 30, "#fff4d8", 0.9 * k, "lighter");
              S.flare = Math.max(S.flare || 0, 0.25 * k);
            }
          }
          if (o.flashes) {
            var fl = Math.max(0, Math.sin(t * 0.0021) * Math.sin(t * 0.0053 + 1)) ;
            A.glow(g, 800 + Math.sin(t * 0.0007) * 500, top + 10, 500, "#ff9a50", 0.35 * fl, "lighter");
          }
        } }
      ]
    };
  };

  /* ---------------- battlefield panorama (also no-man's-land) ---------------- */
  SETS.field = function (o, S) {
    var P = S.P, hz = o.horizon || 600, R = GW.rng(S.seed), bursts = o.bursts || 0;
    var cel = o.cel || (P.moon ? [300, 170, 46] : P.sun ? [1180, hz - 110, 74] : null);
    return {
      light: o.light || (cel ? [cel[0], cel[1]] : [1100, 250]), ground: o.ground || 790,
      layers: [
        { z: 0.05, res: 0.6, paint: function (g) {
          A.sky(g, P, { horizon: hz, seed: S.seed, cel: cel, clouds: 11 });
          A.ridge(g, { y: hz + 10, amp: 50, freq: 0.0024, seed: S.seed + 2, col: c(mix(P.far, P.sky[2], 0.5)) });
        } },
        { z: 0.25, paint: function (g) {
          g.fillStyle = c(mix(P.far, P.sky[2], 0.22));
          A.ridge(g, { y: hz + 60, amp: 40, freq: 0.003, seed: S.seed + 4, col: c(mix(P.far, P.sky[2], 0.22)) });
          if (o.town) { g.fillStyle = c(mix(P.far, P.sky[2], 0.3)); A.city(g, o.town === true ? "town" : o.town, hz + 50, c(mix(P.far, P.sky[2], 0.3)), S.seed); }
          g.fillStyle = c(mix(P.far, P.ink, 0.25));
          for (var i = 0; i < 10; i++) { var tx = R() * W; if (o.trees === "poplar") B.poplar(g, tx, hz + 60, 90 + R() * 40); else B.deadTree(g, tx, hz + 60, 60 + R() * 60, S.seed + i); }
          A.haze(g, hz + 50, 60, P.fog, 0.45);
        } },
        { z: 0.55, paint: function (g) {
          A.ridge(g, { y: 730, amp: 60, freq: 0.0034, seed: S.seed + 6, col: c(mix(P.mid, P.far, 0.3)) });
          for (var k = 0; k < 9; k++) A.crater(g, R() * W, 700 + R() * 60, 40 + R() * 70, c(P.ink, 0.6), c(P.light, 0.08));
          if (o.wire !== false) A.wire(g, -M, W + M, 712, c(mix(P.ink, P.mid, 0.3)), S.seed + 2);
          if (o.river) {
            g.fillStyle = c(mix(P.sea[0], P.glow, 0.2));
            A.rough(g, [[-M, 744], [W + M, 732], [W + M, 764], [-M, 776]], 6, S.seed, true); g.fill();
          }
          A.mottle(g, P.far, 0.22, S.seed + 8, 16, 300);
        } },
        { z: 0.9, paint: function (g) {
          A.ridge(g, { y: 850, amp: 40, freq: 0.004, seed: S.seed + 9, col: c(mix(P.ink, P.mid, 0.35)) });
          for (var k = 0; k < 5; k++) A.crater(g, R() * W, 870 + R() * 30, 60 + R() * 90, c(P.ink, 0.8));
          g.fillStyle = c(P.ink);
          if (o.stumps !== false) for (var s = 0; s < 3; s++) B.deadTree(g, 100 + s * 620 + R() * 120, 870, 160 + R() * 120, S.seed + 30 + s);
        } },
        { z: 1.32, res: 0.5, blur: 5, paint: function (g) {
          if (o.parapet) { A.sandbags(g, -M, W + M, H + 30, 3, c(P.ink), S.seed); A.wire(g, -M, W + M, 790, c(P.ink), S.seed + 4); }
          else occluder(g, P, o.occ || "b", S.seed);
        } }
      ],
      dyn: [],
      init: function (fx) {
        (o.smoke || [[380, hz + 60], [1180, hz + 50]]).forEach(function (sm) { fx.add("smoke", { x: sm[0], y: sm[1], rate: 0.004, size: 90, rise: 0.012, wind: 0.008, life: 14000, z: 0.3, col: "#2b2622", a: 0.45, w: 50 }); });
        for (var b = 0; b < bursts; b++) {
          (function (b) {
            var every = o.every || 4200;
            for (var t = 800 + b * 1300; t < S.dur; t += every + (b * 977) % 1800) {
              (function (t) { var bx = 150 + ((b * 431 + t * 0.37) % 1300), by = 690 + ((b * 67 + t * 0.11) % 90); fx.at(t, function (f) { f.boom(bx, by, 0.9 + (b % 3) * 0.25, { z: 0.6, flash: 0.35, shake: 0.4 }); }); })(t);
            }
          })(b);
        }
      }
    };
  };
  SETS.nml = function (o, S) { o.parapet = true; o.ground = o.ground || 760; return SETS.field(o, S); };

  /* ---------------- sea, straits, coasts ---------------- */
  SETS.sea = function (o, S) {
    var P = S.P, hz = o.horizon || 620, R = GW.rng(S.seed);
    var cel = o.cel || (P.moon ? [1150, 170, 50] : P.sun ? [1060, hz - 120, 80] : null);
    return {
      light: cel ? [cel[0], cel[1]] : [1100, 220], ground: 800, water: hz,
      layers: [
        { z: 0.04, res: 0.6, paint: function (g) { A.sky(g, P, { horizon: hz, seed: S.seed, cel: cel, clouds: o.clouds == null ? 8 : o.clouds }); } },
        { z: 0.2, paint: function (g) {
          if (o.coast === "straits" || o.coast === "left" || o.coast === "both") {
            g.fillStyle = c(mix(P.far, P.sky[2], 0.35));
            A.rough(g, [[-M, hz + 4], [-M, hz - 150], [120, hz - 170], [300, hz - 110], [520, hz - 60], [680, hz - 14], [700, hz + 4]], 9, S.seed, true); g.fill();
            if (o.forts) { g.fillStyle = c(mix(P.far, P.ink, 0.35)); B.fortress(g, 180, hz - 150, 110, 24); }
          }
          if (o.coast === "straits" || o.coast === "right" || o.coast === "both") {
            g.fillStyle = c(mix(P.far, P.sky[2], 0.28));
            A.rough(g, [[W + M, hz + 4], [W + M, hz - 190], [1420, hz - 160], [1240, hz - 90], [1060, hz - 30], [930, hz + 4]], 9, S.seed + 1, true); g.fill();
            if (o.forts) { g.fillStyle = c(mix(P.far, P.ink, 0.35)); B.fortress(g, 1300, hz - 140, 120, 26); }
          }
          if (o.coast === "cliffs") { g.fillStyle = c(mix(P.far, P.sky[2], 0.3)); A.ridge(g, { y: hz - 60, amp: 120, freq: 0.003, seed: S.seed + 9, col: c(mix(P.far, P.sky[2], 0.3)) }); }
          A.haze(g, hz, 40, P.fog, 0.45);
          A.haze(g, hz - 6, 26, P.glow, 0.28);
        } },
        { z: 0.45, paint: function (g) {
          var gr = g.createLinearGradient(0, hz, 0, H + M);
          gr.addColorStop(0, c(mix(P.sea[0], P.sky[2], 0.35))); gr.addColorStop(0.3, P.sea[0]); gr.addColorStop(1, P.sea[1]);
          g.fillStyle = gr; g.fillRect(-M, hz, W + 2 * M, H + M - hz);
          if (cel) for (var i = 0; i < 16; i++) { var w = 60 + i * 22; g.fillStyle = c(P.light, 0.2 - i * 0.011); g.fillRect(cel[0] - w / 2 + (R() - 0.5) * 30, hz + 6 + i * i * 1.6, w, 2.4 + i * 0.25); }
          g.strokeStyle = c(P.light, 0.06); g.lineWidth = 1.4;
          for (var k = 0; k < 40; k++) { var y = hz + 10 + k * k * 0.25, x = R() * W; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + k * 3, y); g.stroke(); }
        } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { if (o.occ) occluder(g, P, o.occ, S.seed); } }
      ],
      dyn: [
        { z: 0.21, draw: function (g, t) {
          if (o.searchlights) {
            [[200, hz - 170], [1330, hz - 160]].forEach(function (p, i) {
              var ang = Math.PI * (i ? 0.78 : 0.22) + Math.sin(t * 0.0004 + i * 2) * 0.3;
              g.save(); g.globalCompositeOperation = "lighter"; A.beam(g, p[0], p[1], ang, 1200, 0.03, P.light, 0.18); g.restore();
              A.glow(g, p[0], p[1], 30, P.light, 0.8, "lighter");
            });
          }
          if (o.guns) {
            [[260, hz - 120], [1290, hz - 110], [520, hz - 50], [1150, hz - 60]].forEach(function (p, i) {
              var on = Math.sin(t * 0.004 + i * 2.3) > 0.97;
              if (on) A.glow(g, p[0], p[1], 90, "#ffb070", 0.7, "lighter");
            });
          }
        } },
        { z: 0.5, draw: function (g, t) {
          g.strokeStyle = c(P.light, 0.07); g.lineWidth = 1.6;
          for (var k = 0; k < 18; k++) {
            var y = hz + 30 + k * 22 + Math.sin(t * 0.001 + k) * 3, x = ((k * 211 + t * 0.012 * (1 + k % 3)) % (W + 300)) - 150;
            g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 60, y - 4, x + 140, y); g.stroke();
          }
        } },
        { z: 0.93, draw: function (g, t) {
          /* foreground swell: rolling crests with a catch of light on each */
          var rows = [[H - 150, 0.55, 26, 0.0006], [H - 95, 0.75, 34, 0.0008], [H - 30, 1, 44, 0.001]];
          rows.forEach(function (r, i) {
            var y0 = r[0], amp = r[2], sp = r[3];
            g.beginPath(); g.moveTo(-M, H + M);
            for (var x = -M; x <= W + M; x += 12) {
              var y = y0 + Math.sin(x * 0.006 + t * sp + i * 2) * amp * 0.5 + Math.sin(x * 0.017 - t * sp * 1.7 + i) * amp * 0.25;
              g.lineTo(x, y);
            }
            g.lineTo(W + M, H + M); g.closePath();
            g.fillStyle = c(mix(P.sea[1], P.sea[0], 0.35 - i * 0.12)); g.fill();
            g.strokeStyle = c(P.light, 0.1 + i * 0.03); g.lineWidth = 2; g.beginPath();
            for (var x2 = -M; x2 <= W + M; x2 += 12) {
              var y2 = y0 + Math.sin(x2 * 0.006 + t * sp + i * 2) * amp * 0.5 + Math.sin(x2 * 0.017 - t * sp * 1.7 + i) * amp * 0.25;
              if (Math.sin(x2 * 0.006 + t * sp + i * 2) > 0.55) g.lineTo(x2, y2 - 1); else g.moveTo(x2, y2 - 1);
            }
            g.stroke();
          });
        } }
      ]
    };
  };

  /* ---------------- landing beach & cliffs (Gallipoli) ---------------- */
  SETS.beach = function (o, S) {
    var P = S.P, R = GW.rng(S.seed);
    return {
      light: o.light || [1250, 250], ground: 800, water: 760,
      layers: [
        { z: 0.04, res: 0.6, paint: function (g) { A.sky(g, P, { horizon: 420, seed: S.seed, clouds: 7, cel: o.cel }); } },
        { z: 0.3, paint: function (g) {
          A.ridge(g, { y: 520, amp: 260, freq: 0.0032, seed: S.seed + 2, peaks: 160, col: c(mix(P.far, P.sky[2], 0.3)) });
          g.fillStyle = c(mix(P.far, P.ink, 0.3));
          if (o.sphinx !== false) { /* the Sphinx: an eroded spur of the same ridge, with gullies */
            g.fillStyle = c(mix(P.far, P.sky[2], 0.3));
            A.poly(g, [826, 600, 856, 486, 872, 462, 884, 404, 898, 384, 908, 330, 920, 312, 936, 308, 948, 324, 954, 352, 970, 368, 984, 420, 1004, 452, 1036, 600]);
            g.strokeStyle = c(mix(P.far, P.ink, 0.25), 0.55); g.lineWidth = 2.5;
            [[916, 330, 902, 420, 896, 520], [940, 322, 944, 410, 952, 520], [966, 372, 980, 450, 1000, 540]].forEach(function (q) { g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[2], q[3], q[4], q[5]); g.stroke(); });
          }
          A.haze(g, 480, 90, P.fog, 0.35);
        } },
        { z: 0.55, paint: function (g) {
          A.ridge(g, { y: 690, amp: 170, freq: 0.004, seed: S.seed + 5, col: c(mix(P.mid, P.far, 0.3)) });
          g.fillStyle = c(mix(P.mid, P.ink, 0.3));
          for (var i = 0; i < 90; i++) { g.beginPath(); g.arc(R() * W, 600 + R() * 110, 8 + R() * 14, 0, TAU); g.fill(); }
          g.fillStyle = c(mix(P.far, P.glow, 0.25));
          A.rough(g, [[-M, 760], [W + M, 740], [W + M, 770], [-M, 790]], 6, S.seed, true); g.fill();
        } },
        { z: 0.8, paint: function (g) {
          var gr = g.createLinearGradient(0, 770, 0, H + M);
          gr.addColorStop(0, P.sea[0]); gr.addColorStop(1, P.sea[1]);
          g.fillStyle = gr; g.fillRect(-M, 772, W + 2 * M, H + M - 772);
          g.strokeStyle = c(P.light, 0.12); g.lineWidth = 2;
          for (var k = 0; k < 10; k++) { g.beginPath(); g.moveTo(-M, 780 + k * 13); g.bezierCurveTo(400, 776 + k * 13, 900, 786 + k * 13, W + M, 778 + k * 13); g.stroke(); }
        } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "none", S.seed); } }
      ],
      dyn: [{ z: 0.56, draw: function (g, t) {
        if (o.fire !== false) for (var i = 0; i < 9; i++) { var on = Math.sin(t * 0.006 + i * 4.1) > 0.93; if (on) A.glow(g, 200 + i * 150, 560 + (i * 37) % 120, 30, "#ffd08a", 0.9, "lighter"); }
      } }]
    };
  };

  /* ---------------- mountains (Caucasus, Karst, Albania) ---------------- */
  SETS.mountain = function (o, S) {
    var P = S.P, R = GW.rng(S.seed);
    var cel = o.cel || (P.moon ? [380, 150, 44] : P.sun ? [1150, 300, 70] : null);
    return {
      light: cel ? [cel[0], cel[1]] : [400, 160], ground: 820,
      layers: [
        { z: 0.04, res: 0.6, paint: function (g) {
          A.sky(g, P, { horizon: 520, seed: S.seed, cel: cel, clouds: 8 });
          var farO = { y: 420, amp: 240, freq: 0.0026, seed: S.seed + 1, peaks: 200, col: c(mix(P.far, P.sky[2], 0.45)) };
          A.ridge(g, farO);
          if (o.snow !== false) A.snowcaps(g, { y: 420, amp: 240, freq: 0.0026, seed: S.seed + 1, peaks: 200, snow: P.light, a: 0.45 });
        } },
        { z: 0.3, paint: function (g) {
          var mo = { y: 560, amp: 210, freq: 0.0034, seed: S.seed + 3, peaks: 140, col: c(mix(P.far, P.mid, 0.4)) };
          A.ridge(g, mo);
          if (o.snow !== false) A.snowcaps(g, { y: 560, amp: 210, freq: 0.0034, seed: S.seed + 3, peaks: 140, snow: P.light, a: 0.35 });
          if (o.fort) { g.fillStyle = c(mix(P.mid, P.ink, 0.4)); B.fortress(g, 900, 470, 260, 60); A.glow(g, 1030, 450, 70, P.glow, 0.3); }
          A.haze(g, 540, 100, P.fog, 0.4);
        } },
        { z: 0.62, paint: function (g) {
          A.ridge(g, { y: 740, amp: 150, freq: 0.004, seed: S.seed + 5, col: c(mix(P.mid, P.ink, 0.2)) });
          if (o.snow !== false) { g.fillStyle = c(P.light, 0.12); A.ridge(g, { y: 745, amp: 150, freq: 0.004, seed: S.seed + 5, col: c(P.light, 0.1) }); }
          g.fillStyle = c(mix(P.ink, P.mid, 0.3));
          for (var i = 0; i < 14; i++) { var px = R() * W; g.beginPath(); g.moveTo(px, 700 + R() * 40); g.lineTo(px + 14, 600 + R() * 60); g.lineTo(px + 28, 700 + R() * 40); g.fill(); }
        } },
        { z: 0.95, paint: function (g) {
          A.ridge(g, { y: 880, amp: 60, freq: 0.003, seed: S.seed + 8, col: c(P.ink) });
          if (o.snow !== false) { g.fillStyle = c(P.light, 0.08); A.ridge(g, { y: 884, amp: 60, freq: 0.003, seed: S.seed + 8, col: c(P.light, 0.07) }); }
        } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "bl", S.seed); } }
      ],
      dyn: o.column ? [{ z: 0.6, draw: function (g, t) {
        ACT.drawColumn(g, { path: o.column === true ? [[1500, 730], [1100, 700], [700, 710], [300, 680], [-100, 690]] : o.column, n: o.n || 22, s: 0.36, period: o.period || 90000, rifles: true, snow: o.snow !== false, dir: 1, spread: 1 }, t, S);
      } }] : []
    };
  };

  /* ---------------- desert, oasis towns ---------------- */
  SETS.desert = function (o, S) {
    var P = S.P, R = GW.rng(S.seed), hz = 600;
    var cel = o.cel || (P.moon ? [1180, 170, 50] : [1160, 300, 96]);
    return {
      light: [cel[0], cel[1]], ground: 820,
      layers: [
        { z: 0.04, res: 0.6, paint: function (g) {
          A.sky(g, P, { horizon: hz, seed: S.seed, cel: cel, clouds: 4 });
          A.ridge(g, { y: hz, amp: 40, freq: 0.002, seed: S.seed + 1, col: c(mix(P.far, P.sky[2], 0.55)) });
          A.haze(g, hz, 60, P.glow, 0.35);
        } },
        { z: 0.3, paint: function (g) {
          A.ridge(g, { y: hz + 50, amp: 50, freq: 0.0022, seed: S.seed + 2, col: c(mix(P.far, P.sky[2], 0.3)) });
          if (o.town) A.city(g, o.town === true ? "baghdad" : o.town === "village" ? "eastvillage" : o.town, hz + 40, c(mix(P.mid, P.far, 0.35)), S.seed);
          if (o.arch) { /* Taq Kasra, the great arch of Ctesiphon: a parabolic vault and its one surviving facade wing */
            var ax = o.arch === true ? 1060 : +o.arch, ab = hz + 52, stone = c(mix(P.mid, P.far, 0.3));
            g.fillStyle = stone;
            A.rect(g, ax - 330, ab - 236, 236, 236);
            g.beginPath(); g.moveTo(ax - 112, ab); g.lineTo(ax - 112, ab - 60); g.quadraticCurveTo(ax, ab - 520, ax + 112, ab - 60); g.lineTo(ax + 112, ab); g.closePath(); g.fill();
            g.fillStyle = c(mix(P.mid, P.ink, 0.45));
            g.beginPath(); g.moveTo(ax - 80, ab); g.lineTo(ax - 80, ab - 40); g.quadraticCurveTo(ax, ab - 440, ax + 80, ab - 40); g.lineTo(ax + 80, ab); g.closePath(); g.fill();
            g.fillStyle = c(mix(P.mid, P.ink, 0.3));
            for (var bi = 0; bi < 4; bi++) for (var bj = 0; bj < 7; bj++) {
              var bw = bi === 0 ? 22 : 16, bh = bi === 0 ? 58 : 36, bx = ax - 318 + bj * 31 + (bi % 2) * 6, by = ab - 20 - bi * 54;
              g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by - bh + bw / 2); g.arc(bx + bw / 2, by - bh + bw / 2, bw / 2, Math.PI, 0); g.lineTo(bx + bw, by); g.closePath(); g.fill();
            }
          }
          if (o.palms) { g.fillStyle = c(mix(P.mid, P.far, 0.3)); for (var p = 0; p < 7; p++) B.palm(g, 80 + p * 230 + R() * 60, hz + 70, 120 + R() * 60, (R() - 0.5) * 0.4); }
          A.haze(g, hz + 60, 50, P.fog, 0.35);
        } },
        { z: 0.6, paint: function (g) {
          A.ridge(g, { y: 740, amp: 70, freq: 0.0021, seed: S.seed + 4, col: c(mix(P.mid, P.far, 0.25)) });
          if (o.river) { g.fillStyle = c(mix(P.sea[0], P.sky[2], 0.3)); A.rough(g, [[-M, 700], [W + M, 690], [W + M, 722], [-M, 734]], 6, S.seed, true); g.fill(); }
          if (o.wells) { g.fillStyle = c(P.ink, 0.8); for (var w = 0; w < 3; w++) { A.rect(g, 520 + w * 180, 700, 50, 26); A.rect(g, 540 + w * 180, 660, 6, 40); A.rect(g, 520 + w * 180, 660, 50, 5); } }
          A.mottle(g, P.glow, 0.2, S.seed + 4, 14, 320);
        } },
        { z: 0.95, paint: function (g) { A.ridge(g, { y: 900, amp: 60, freq: 0.0025, seed: S.seed + 7, col: c(mix(P.ink, P.mid, 0.3)) }); } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "br", S.seed); } }
      ],
      dyn: o.column ? [{ z: 0.58, draw: function (g, t) {
        ACT.drawColumn(g, { path: [[-100, 720], [600, 706], [1200, 716], [1700, 700]], n: o.n || 16, s: 0.34, period: 120000, rifles: true, dir: 1 }, t, S);
      } }] : []
    };
  };

  /* ---------------- river banks (Tigris, Marne, Piave) ---------------- */
  SETS.river = function (o, S) {
    var P = S.P, R = GW.rng(S.seed);
    return {
      light: o.light || [1150, 230], ground: 830, water: 640,
      layers: [
        { z: 0.04, res: 0.6, paint: function (g) { A.sky(g, P, { horizon: 560, seed: S.seed, clouds: 7 }); } },
        { z: 0.3, paint: function (g) {
          A.ridge(g, { y: 610, amp: 36, freq: 0.002, seed: S.seed + 1, col: c(mix(P.far, P.sky[2], 0.35)) });
          if (o.town) A.city(g, o.town === true ? (o.trees === "palm" ? "baghdad" : "town") : (o.town === "village" && o.trees === "palm") ? "eastvillage" : o.town, 610, c(mix(P.mid, P.far, 0.4)), S.seed);
          g.fillStyle = c(mix(P.mid, P.far, 0.35));
          for (var i = 0; i < 12; i++) { var x = R() * W; if (o.trees === "palm") B.palm(g, x, 626, 110 + R() * 70, (R() - 0.5) * 0.4); else B.poplar(g, x, 626, 110 + R() * 60); }
        } },
        { z: 0.5, paint: function (g) {
          var gr = g.createLinearGradient(0, 630, 0, 760);
          gr.addColorStop(0, c(mix(P.sea[0], P.sky[2], 0.3))); gr.addColorStop(1, P.sea[1]);
          g.fillStyle = gr; g.fillRect(-M, 630, W + 2 * M, 140);
          for (var k = 0; k < 20; k++) { g.fillStyle = c(P.light, 0.04 + R() * 0.06); g.fillRect(R() * W, 640 + R() * 110, 60 + R() * 140, 2); }
        } },
        { z: 0.85, paint: function (g) {
          A.ridge(g, { y: 820, amp: 40, freq: 0.003, seed: S.seed + 6, col: c(mix(P.ink, P.mid, 0.3)) });
          g.fillStyle = c(P.ink);
          for (var r = 0; r < 20; r++) { var rx = R() * W; A.poly(g, [rx, 820, rx + 3, 740 + R() * 40, rx + 6, 820]); }
        } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "bl", S.seed); } }
      ],
      dyn: []
    };
  };

  /* ---------------- railway station ---------------- */
  SETS.station = function (o, S) {
    var P = S.P, R = GW.rng(S.seed);
    return {
      light: [800, 120], ground: 850,
      layers: [
        { z: 0.1, res: 0.7, paint: function (g) {
          g.fillStyle = c(mix(P.far, P.sky[2], 0.3)); g.fillRect(-M, -M, W + 2 * M, H + 2 * M);
          for (var a = 0; a < 3; a++) {
            var cx = 800, r = 900 - a * 30;
            g.strokeStyle = c(P.ink, 0.8); g.lineWidth = 14 - a * 3;
            g.beginPath(); g.ellipse(cx, 700, r, 620, 0, Math.PI, 0); g.stroke();
          }
          g.strokeStyle = c(P.ink, 0.5); g.lineWidth = 3;
          for (var i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(800 + i * 110, 90); g.lineTo(800 + i * 20, 700); g.stroke(); }
          for (var j = 0; j < 9; j++) { var yy = 150 + j * 60; g.beginPath(); g.ellipse(800, 700, 900 - j * 60 * 0.9, 620 - j * 60, 0, Math.PI, 0); g.stroke(); }
          A.glow(g, 800, 200, 700, P.glow, 0.25);
          A.haze(g, 520, 160, P.fog, 0.4);
        } },
        { z: 0.7, paint: function (g) {
          g.fillStyle = c(mix(P.mid, P.far, 0.2)); A.rect(g, -M, 820, W + 2 * M, H + M - 820);
          g.fillStyle = c(P.ink); A.rect(g, -M, 812, W + 2 * M, 12);
          for (var p = 0; p < 6; p++) { A.rect(g, 60 + p * 300, 120, 16, 700); A.rect(g, 36 + p * 300, 120, 64, 12); }
          A.rect(g, 640, 240, 320, 50); g.fillStyle = c(P.light, 0.5); g.beginPath(); g.arc(800, 200, 36, 0, TAU); g.fill();
        } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "none", S.seed); } }
      ],
      dyn: [],
      init: function (fx) { fx.add("steam", { x: 400, y: 700, rate: 0.004, size: 90, rise: 0.02, wind: 0.01, life: 9000, z: 0.8, col: "#cfc9bb", a: 0.35, w: 400 }); }
    };
  };

  /* ---------------- forest (Compiègne, Belleau, Argonne) ---------------- */
  SETS.forest = function (o, S) {
    var P = S.P, R = GW.rng(S.seed);
    return {
      light: o.light || [760, 60], ground: 840,
      layers: [
        { z: 0.05, res: 0.6, paint: function (g) {
          A.sky(g, P, { horizon: 640, seed: S.seed, clouds: 5 });
          g.fillStyle = c(mix(P.far, P.sky[2], 0.45));
          for (var i = 0; i < 40; i++) A.rect(g, R() * (W + 2 * M) - M, 0, 10 + R() * 14, 700);
          A.haze(g, 560, 220, P.fog, 0.4);
        } },
        { z: 0.35, paint: function (g) {
          g.fillStyle = c(mix(P.mid, P.far, 0.4));
          for (var i = 0; i < 22; i++) { var x = R() * (W + 2 * M) - M, w = 22 + R() * 20; if (o.shattered) B.deadTree(g, x, 760, 420 + R() * 200, S.seed + i); else A.rect(g, x, -M, w, 760 + M); }
          g.fillStyle = c(mix(P.mid, P.far, 0.25)); A.ridge(g, { y: 770, amp: 20, freq: 0.004, seed: S.seed + 2, col: c(mix(P.mid, P.far, 0.25)) });
        } },
        { z: 0.6, paint: function (g) {
          g.save(); g.globalCompositeOperation = "lighter";
          for (var b = 0; b < 5; b++) { var bx = 300 + b * 260; g.fillStyle = c(P.light, 0.05); A.poly(g, [bx, -M, bx + 80, -M, bx - 160, 840, bx - 260, 840]); }
          g.restore();
          if (o.rail) { g.fillStyle = c(P.ink); A.rect(g, -M, 812, W + 2 * M, 8); for (var s = -M; s < W + M; s += 40) A.rect(g, s, 818, 26, 8); }
        } },
        { z: 0.9, paint: function (g) {
          g.fillStyle = c(P.ink);
          for (var i = 0; i < 5; i++) { var x = [-60, 220, 1280, 1520, 40][i], w = 50 + R() * 40; A.rect(g, x, -M, w, 860 + M); }
          A.ridge(g, { y: 900, amp: 30, freq: 0.004, seed: S.seed + 5, col: c(P.ink) });
        } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "none", S.seed); } }
      ],
      dyn: []
    };
  };

  /* ---------------- open sky (air war, zeppelins) ---------------- */
  SETS.sky = function (o, S) {
    var P = S.P;
    var cel = o.cel || (P.moon ? [300, 180, 50] : [320, 200, 70]);
    return {
      light: [cel[0], cel[1]], ground: 900,
      layers: [
        { z: 0.03, res: 0.6, paint: function (g) { A.sky(g, P, { horizon: 900, seed: S.seed, cel: cel, clouds: 14 }); } },
        { z: 0.3, paint: function (g) {
          if (o.city) { g.fillStyle = c(mix(P.far, P.sky[2], 0.4)); B.houses(g, -M, W + M, H + M, S.seed, "mixed", 40, 90); A.haze(g, H - 40, 90, P.fog, 0.5); }
          var T = GW.tex(), cc = GW.tinted(T.cloud[0], P.far, "skyfar");
          var R = GW.rng(S.seed + 3);
          for (var i = 0; i < 9; i++) { var w = 500 + R() * 600; g.globalAlpha = 0.55; g.drawImage(cc, R() * W - w / 2, 560 + R() * 260, w, w * 0.3); }
          g.globalAlpha = 1;
        } }
      ],
      dyn: [{ z: 0.9, draw: function (g, t) { FX.fog(g, t, { y: 780, n: 5, size: 1100, a: 0.5, speed: 0.03, col: P.fog }, P); } }]
    };
  };

  /* ---------------- ruined town ---------------- */
  SETS.ruins = function (o, S) {
    var P = S.P, R = GW.rng(S.seed);
    return {
      light: o.light || [1250, 190], ground: 830,
      layers: [
        { z: 0.05, res: 0.6, paint: function (g) { A.sky(g, P, { horizon: 600, seed: S.seed, clouds: 9 }); } },
        { z: 0.3, paint: function (g) {
          A.city(g, o.town || "ypres", 640, c(mix(P.mid, P.far, 0.4)), S.seed);
          A.haze(g, 620, 80, P.fog, 0.45);
        } },
        { z: 0.62, paint: function (g) {
          g.fillStyle = c(mix(P.mid, P.far, 0.18));
          for (var i = 0; i < 6; i++) {
            var x = -60 + i * 300 + R() * 60, h = 180 + R() * 220, w = 90 + R() * 90;
            A.poly(g, [x, 790, x, 790 - h, x + w * 0.3, 790 - h - 30, x + w * 0.55, 790 - h + 40, x + w, 790 - h * 0.6, x + w, 790]);
            g.fillStyle = c(P.sky[2], 0.35); A.rect(g, x + w * 0.2, 790 - h * 0.7, w * 0.25, h * 0.2); g.fillStyle = c(mix(P.mid, P.far, 0.18));
          }
          A.ridge(g, { y: 800, amp: 50, freq: 0.006, seed: S.seed + 3, col: c(mix(P.mid, P.ink, 0.3)) });
        } },
        { z: 0.92, paint: function (g) { A.ridge(g, { y: 890, amp: 70, freq: 0.006, seed: S.seed + 6, col: c(P.ink) }); } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "tl", S.seed); } }
      ],
      dyn: [],
      init: function (fx) {
        (o.fires || [[700, 790], [1180, 800]]).forEach(function (f) {
          fx.add("fire", { x: f[0], y: f[1], rate: 0.035, size: 28, z: 0.63, w: 90 });
          fx.add("smoke", { x: f[0], y: f[1] - 40, rate: 0.005, size: 80, rise: 0.025, wind: 0.012, life: 9000, z: 0.62, col: "#1d1814", a: 0.6, w: 60 });
        });
      }
    };
  };

  /* ---------------- road (refugees, retreats) ---------------- */
  SETS.road = function (o, S) {
    var P = S.P, R = GW.rng(S.seed);
    return {
      light: o.light || [1200, 220], ground: 830,
      layers: [
        { z: 0.05, res: 0.6, paint: function (g) { A.sky(g, P, { horizon: 580, seed: S.seed, clouds: 9 }); A.ridge(g, { y: 560, amp: o.hills ? 200 : 60, freq: 0.003, seed: S.seed + 1, peaks: o.hills ? 120 : 0, col: c(mix(P.far, P.sky[2], 0.4)) }); } },
        { z: 0.35, paint: function (g) {
          A.ridge(g, { y: 690, amp: 60, freq: 0.003, seed: S.seed + 2, col: c(mix(P.mid, P.far, 0.35)) });
          g.fillStyle = c(mix(P.mid, P.far, 0.3));
          for (var i = 0; i < 9; i++) B.poplar(g, 60 + i * 190, 700, 150 + R() * 40);
          g.fillStyle = c(mix(P.far, P.glow, 0.2));
          A.poly(g, [-M, 760, W + M, 700, W + M, 730, -M, 800]);
        } },
        { z: 0.9, paint: function (g) { A.ridge(g, { y: 890, amp: 40, freq: 0.004, seed: S.seed + 4, col: c(P.ink) }); } },
        { z: 1.3, res: 0.5, blur: 5, paint: function (g) { occluder(g, P, o.occ || "br", S.seed); } }
      ],
      dyn: [{ z: 0.4, draw: function (g, t) {
        ACT.drawColumn(g, { path: [[-120, 790], [800, 745], [1760, 700]], n: o.n || 20, s0: 0.5, s1: 0.28, period: 140000, dir: 1, rifles: o.rifles, snow: o.snow }, t, S);
      } }]
    };
  };
})();
