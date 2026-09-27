/* The Great War — film engine · effects
   Particle smoke, fire, sparks, debris, water splashes; deterministic weather (rain, snow,
   fog, gas, dust motes); explosion bursts with screen flash. Seekable via warm(). */
(function () {
  "use strict";
  var GW = window.GW, TAU = GW.TAU, W = GW.W, H = GW.H;
  var FX = (GW.FX = {});
  var FLAME = null;
  function flameTex() {
    if (FLAME) return FLAME;
    var c = GW.mk(64, 64), g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,244,210,1)");
    gr.addColorStop(0.25, "rgba(255,190,90,0.85)");
    gr.addColorStop(0.6, "rgba(220,90,30,0.35)");
    gr.addColorStop(1, "rgba(160,40,10,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (FLAME = c);
  }

  function Sys(S) {
    this.S = S; this.em = []; this.p = []; this.flash = 0; this.flashCol = [255, 214, 160];
    this.shake = 0; this.R = GW.rng(S.seed || 1); this.t = 0; this.scheduled = [];
  }
  FX.Sys = Sys;
  Sys.prototype.add = function (type, o) { o.type = type; o.acc = 0; o.z = o.z == null ? 1 : o.z; this.em.push(o); return o; };
  Sys.prototype.at = function (t, fn) { this.scheduled.push({ t: t, fn: fn, done: false }); };
  Sys.prototype.spawn = function (p) { if (this.p.length < 700) this.p.push(p); };

  Sys.prototype.boom = function (x, y, s, o) {
    o = o || {};
    var R = this.R, z = o.z == null ? 1 : o.z;
    s = s || 1;
    this.flash = Math.max(this.flash, (o.flash == null ? 0.55 : o.flash) * Math.min(1, s));
    this.shake = Math.max(this.shake, 9 * s * (o.shake == null ? 1 : o.shake));
    var i;
    for (i = 0; i < 26 * s; i++) {
      var a = -Math.PI / 2 + (R() - 0.5) * 2.2, v = (0.25 + R() * 0.55) * s;
      this.spawn({ k: "spark", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.0009, life: 500 + R() * 700, age: 0, z: z, r: 2 + R() * 2 });
    }
    for (i = 0; i < 14 * s; i++) {
      var b = -Math.PI / 2 + (R() - 0.5) * 1.6, w = (0.2 + R() * 0.45) * s;
      this.spawn({ k: "debris", x: x, y: y, vx: Math.cos(b) * w, vy: Math.sin(b) * w, g: 0.0011, life: 900 + R() * 900, age: 0, z: z, r: 3 + R() * 6 * s, rot: R() * 6 });
    }
    this.spawn({ k: "blast", x: x, y: y, life: 520, age: 0, z: z, r: 160 * s });
    for (i = 0; i < 8 * s; i++) {
      this.spawn({ k: "smoke", x: x + (R() - 0.5) * 60 * s, y: y - R() * 40 * s, vx: (R() - 0.5) * 0.02, vy: -0.03 - R() * 0.03, life: 4200 + R() * 3000, age: 0, z: z, r: (50 + R() * 60) * s, gr: 0.04 * s, col: o.smoke || "#2a2622", a: 0.8, sp: (R() * 4) | 0 });
    }
    if (o.water) {
      for (i = 0; i < 40 * s; i++) {
        var c = -Math.PI / 2 + (R() - 0.5) * 0.5, u = (0.35 + R() * 0.5) * s;
        this.spawn({ k: "drop", x: x + (R() - 0.5) * 20 * s, y: y, vx: Math.cos(c) * u, vy: Math.sin(c) * u, g: 0.0012, life: 1300, age: 0, z: z, r: 2 + R() * 3 });
      }
    }
  };
  /* A great mine or ammunition explosion: a column of fire and thrown earth that climbs for seconds. */
  Sys.prototype.mine = function (x, y, s, o) {
    o = o || {}; s = s || 2;
    var R = this.R, z = o.z == null ? 0.9 : o.z, i;
    this.boom(x, y, s * 0.8, { z: z, flash: 0.95, shake: 1.4, smoke: "#2a241d" });
    this.flashCol = [255, 180, 110];
    for (i = 0; i < 34 * s; i++) {
      this.spawn({ k: "flame", x: x + (R() - 0.5) * 46 * s, y: y - R() * 30 * s, vx: (R() - 0.5) * 0.03, vy: -(0.07 + R() * 0.2), life: 900 + R() * 1400, age: 0, z: z, r: (22 + R() * 26) * s });
    }
    for (i = 0; i < 26 * s; i++) {
      var a = -Math.PI / 2 + (R() - 0.5) * 0.9, v = 0.22 + R() * 0.42;
      this.spawn({ k: "debris", x: x + (R() - 0.5) * 40 * s, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.0006, life: 1800 + R() * 1400, age: 0, z: z, r: (2 + R() * 4) * Math.sqrt(s), rot: R() * 6 });
    }
    /* the column: a stream of puffs, released over seven seconds, that spread as they climb (so the top mushrooms) */
    for (i = 0; i < 64; i++) {
      var ox = (R() - 0.5) * 60 * s, late = i / 64;
      this.spawn({ k: "smoke", x: x + ox, y: y - 30 * s, vx: ox * 0.0005 + (R() - 0.5) * 0.012, vy: -(0.06 + R() * 0.05) * (1 - late * 0.6), life: 6500 + R() * 3000, age: -i * 110, z: z, r: (34 + R() * 30) * s, gr: 0.06 * s * (1 - late * 0.5), col: i % 5 ? "#2a241d" : "#4a3d30", a: 0.8, sp: (R() * 4) | 0 });
    }
  };
  Sys.prototype.muzzle = function (x, y, s, z) {
    this.spawn({ k: "blast", x: x, y: y, life: 160, age: 0, z: z == null ? 1 : z, r: 70 * (s || 1) });
    this.flash = Math.max(this.flash, 0.12 * (s || 1));
    this.spawn({ k: "smoke", x: x, y: y, vx: 0.03, vy: -0.02, life: 2600, age: 0, z: z == null ? 1 : z, r: 26 * (s || 1), gr: 0.03, col: "#6d6860", a: 0.5, sp: 1 });
  };

  Sys.prototype.update = function (dt, t) {
    var R = this.R, S = this.S;
    this.t = t;
    for (var q = 0; q < this.scheduled.length; q++) { var sc = this.scheduled[q]; if (!sc.done && t >= sc.t) { sc.done = true; sc.fn(this); } }
    for (var i = 0; i < this.em.length; i++) {
      var e = this.em[i];
      if ((e.t0 != null && t < e.t0) || (e.t1 != null && t > e.t1)) continue;
      var pos = e.pos ? e.pos(t) : [e.x, e.y];
      if (!pos) continue;
      e.acc += dt * (e.rate || 0.01);
      while (e.acc >= 1) {
        e.acc -= 1;
        var wx = pos[0] + (R() - 0.5) * (e.w || 10), wy = pos[1] + (R() - 0.5) * (e.h || 4);
        if (e.type === "smoke" || e.type === "steam") {
          this.spawn({ k: "smoke", x: wx, y: wy, vx: (e.wind || 0.012) + (R() - 0.5) * 0.01, vy: -(e.rise || 0.03) * (0.7 + R() * 0.6), life: (e.life || 5000) * (0.7 + R() * 0.6), age: 0, z: e.z, r: (e.size || 30) * (0.7 + R() * 0.6), gr: e.grow || 0.02, col: e.col || (e.type === "steam" ? "#d8d4ca" : "#2b2723"), a: e.a || 0.7, sp: (R() * 4) | 0 });
        } else if (e.type === "fire") {
          this.spawn({ k: "flame", x: wx, y: wy, vx: (R() - 0.5) * 0.02, vy: -0.05 - R() * 0.05, life: 500 + R() * 600, age: 0, z: e.z, r: (e.size || 22) * (0.6 + R() * 0.7) });
          if (R() < 0.25) this.spawn({ k: "spark", x: wx, y: wy, vx: (R() - 0.5) * 0.05, vy: -0.08 - R() * 0.1, g: -0.00002, life: 1400 + R() * 1200, age: 0, z: e.z, r: 1.4 + R() * 1.4 });
        } else if (e.type === "embers") {
          this.spawn({ k: "spark", x: wx, y: wy, vx: (e.wind || 0.02) + (R() - 0.5) * 0.03, vy: -0.03 - R() * 0.05, g: 0, life: 3000 + R() * 2000, age: 0, z: e.z, r: 1.2 + R() * 1.6 });
        } else if (e.type === "wake") {
          this.spawn({ k: "foam", x: wx, y: wy, vx: -(e.dir || 1) * 0.02, vy: 0, life: 2200, age: 0, z: e.z, r: 18 + R() * 20 });
        }
      }
    }
    var ps = this.p, keep = [];
    for (var j = 0; j < ps.length; j++) {
      var p = ps[j];
      if (p.age < 0) { p.age += dt; keep.push(p); continue; } /* not born yet */
      p.age += dt;
      if (p.age >= p.life) continue;
      p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
      if (p.g) p.vy += p.g * dt;
      if (p.gr) p.r += p.gr * dt * 0.1;
      keep.push(p);
    }
    this.p = keep;
    this.flash *= Math.pow(0.992, dt);
    this.shake *= Math.pow(0.986, dt);
  };

  Sys.prototype.draw = function (g, z0, z1) {
    var T = GW.tex(), S = this.S, ps = this.p;
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      if (p.z < z0 || p.z >= z1 || p.age < 0) continue;
      var u = p.age / p.life;
      switch (p.k) {
        case "smoke": {
          var a = (p.a || 0.7) * Math.min(1, u * 5) * (1 - u);
          var spr = GW.tinted(T.puff[p.sp || 0], p.col, "puff" + (p.sp || 0));
          g.globalAlpha = a;
          g.drawImage(spr, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
          break;
        }
        case "flame": {
          g.globalCompositeOperation = "lighter";
          g.globalAlpha = (1 - u) * 0.9;
          var r = p.r * (1 - u * 0.5);
          g.drawImage(flameTex(), p.x - r, p.y - r, r * 2, r * 2);
          g.globalCompositeOperation = "source-over";
          break;
        }
        case "spark": {
          g.globalCompositeOperation = "lighter";
          g.globalAlpha = 1 - u;
          g.fillStyle = "rgb(255," + (200 - u * 120 | 0) + ",120)";
          g.fillRect(p.x, p.y, p.r, p.r);
          g.globalCompositeOperation = "source-over";
          break;
        }
        case "debris": {
          g.globalAlpha = 1 - u * u;
          g.fillStyle = GW.css(S.P.ink);
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot + p.age * 0.01);
          g.fillRect(-p.r / 2, -p.r / 3, p.r, p.r * 0.66); g.restore();
          break;
        }
        case "blast": {
          g.globalCompositeOperation = "lighter";
          var k = 1 - u;
          var gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * (0.5 + u));
          gr.addColorStop(0, "rgba(255,240,200," + 0.95 * k + ")");
          gr.addColorStop(0.3, "rgba(255,170,80," + 0.6 * k + ")");
          gr.addColorStop(1, "rgba(200,70,20,0)");
          g.globalAlpha = 1; g.fillStyle = gr;
          g.fillRect(p.x - p.r * 1.6, p.y - p.r * 1.6, p.r * 3.2, p.r * 3.2);
          g.globalCompositeOperation = "source-over";
          break;
        }
        case "drop": {
          g.globalAlpha = (1 - u) * 0.8; g.fillStyle = GW.css(S.P.light);
          g.fillRect(p.x, p.y, p.r, p.r * 2.2);
          break;
        }
        case "foam": {
          g.globalAlpha = (1 - u) * 0.3; g.fillStyle = GW.css(S.P.light);
          g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * 0.18, 0, 0, TAU); g.fill();
          break;
        }
      }
    }
    g.globalAlpha = 1;
  };
  Sys.prototype.warm = function (tl) {
    var start = Math.max(0, tl - 9000);
    this.p = []; this.scheduled.forEach(function (s) { s.done = s.t < start; });
    for (var t = start; t < tl; t += 60) this.update(60, t);
    this.flash = 0; this.shake = 0;
  };

  /* ---------- deterministic screen-space weather ---------- */
  FX.rain = function (g, t, o) {
    var n = o.n || 260, a = o.a || 0.32, ang = o.ang || 0.3, L = o.len || 34;
    g.save(); g.strokeStyle = GW.css(o.col || "#c9d2dc", a); g.lineWidth = o.w || 1.3;
    g.beginPath();
    for (var i = 0; i < n; i++) {
      var sp = 1.1 + (i % 7) * 0.12;
      var x = ((i * 137.7 + t * 0.35 * sp * ang) % (W + 200)) - 100, y = ((i * 91.3 + t * 1.25 * sp) % (H + 120)) - 60;
      g.moveTo(x, y); g.lineTo(x - ang * L, y - L);
    }
    g.stroke(); g.restore();
  };
  FX.snow = function (g, t, o) {
    var n = o.n || 220;
    g.save();
    for (var i = 0; i < n; i++) {
      var d = (i % 5) / 5, sp = 0.035 + d * 0.06, r = 1 + d * 2.6;
      var x = ((i * 173.1 + t * (o.wind || 0.03) * (0.5 + d) + Math.sin(t * 0.001 + i) * 18) % (W + 100)) - 50;
      var y = ((i * 57.7 + t * sp) % (H + 60)) - 30;
      g.fillStyle = GW.css(o.col || "#eef2f7", 0.35 + d * 0.5);
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    g.restore();
  };
  FX.fog = function (g, t, o, P) {
    var T = GW.tex(), c = GW.tinted(T.cloud[o.v || 0], o.col || P.fog, "fog" + (o.v || 0));
    var n = o.n || 7, y = o.y || 720, band = o.band || 140;
    for (var i = 0; i < n; i++) {
      var w = (o.size || 900) * (0.7 + (i % 3) * 0.25), h = w * 0.3;
      var x = ((i * 397 + t * (o.speed || 0.012) * (1 + (i % 2) * 0.5)) % (W + w)) - w;
      g.globalAlpha = (o.a || 0.35) * (0.6 + (i % 3) * 0.2);
      g.drawImage(c, x, y - h / 2 + ((i * 53) % band) - band / 2, w, h);
    }
    g.globalAlpha = 1;
  };
  FX.motes = function (g, t, box, col) {
    g.save(); g.fillStyle = GW.css(col, 0.55);
    for (var i = 0; i < 60; i++) {
      var x = box[0] + ((i * 71.3 + t * 0.006 * (1 + i % 3)) % box[2]);
      var y = box[1] + ((i * 43.7 + Math.sin(t * 0.0007 + i) * 20 + t * 0.004) % box[3]);
      g.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 0.001 + i));
      g.fillRect(x, y, 1.6, 1.6);
    }
    g.restore();
  };
})();
