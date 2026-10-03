/* The Great War — film engine · player
   Compiles screenplays into timed segments (title card, part cards, shots, end card), renders them
   through a multiplane camera with a silent-era finish (tint, grain, dust, scratches, flicker, gate
   weave, vignette, iris), and drives the modal player, month posters and the home-page ambient loop. */
(function () {
  "use strict";
  var GW = window.GW, A = GW.A, ACT = GW.ACT, FX = GW.FX, W = GW.W, H = GW.H, M = A.M, BAR = GW.BAR, TAU = GW.TAU;
  var FILMS = (GW.FILMS = GW.FILMS || {}), SPK = (GW.SPEAKERS = GW.SPEAKERS || {});
  GW.film = function (id, def) { def.id = id; FILMS[id] = def; return def; };

  var TIME = (GW.TIME = { lead: 2600, tail: 2400, card: 5600, title: 7400, end: 7400, minTopic: 120000, cap: 1.6 });
  var ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
  var UI = {
    en: { play: "Play", pause: "Pause", prev: "Previous part", next: "Next part", close: "Close film", full: "Full screen", speed: "Speed",
      part: "Part", dev: "Developing the film…", chapters: "Parts", doc: "Quoted from a document", att: "Attributed — exact wording uncertain",
      para: "Close paraphrase of a documented statement", finis: "Finis", chronicle: "The Great War",
      endNote: "Lines marked ⁘ are quoted from documents, ≈ marks a close paraphrase, and ⁘? an attributed saying. Everything else is dramatised narration built on the sources listed on this site.",
      parts: function (n) { return "A film in " + n + " parts"; }, seek: "Position in film", replay: "Play again" },
    tr: { play: "Oynat", pause: "Duraklat", prev: "Önceki bölüm", next: "Sonraki bölüm", close: "Filmi kapat", full: "Tam ekran", speed: "Hız",
      part: "Bölüm", dev: "Film banyo ediliyor…", chapters: "Bölümler", doc: "Belgeden alıntı", att: "Atfedilen söz — kesin ifade belirsiz",
      para: "Belgelenmiş bir sözün yakın aktarımı", finis: "Son", chronicle: "Büyük Savaş",
      endNote: "⁘ işaretli sözler belgelerden alıntıdır; ≈ yakın aktarımı, ⁘? ise atfedilen bir sözü gösterir. Geri kalanı, bu sitede listelenen kaynaklara dayanan canlandırma anlatımıdır.",
      parts: function (n) { return n + " bölümlük bir film"; }, seek: "Filmdeki konum", replay: "Yeniden oynat" }
  };
  function lang() { return GW.lang(); }
  function ui(k) { return UI[lang()][k]; }
  function txt(v, l) { if (v == null) return ""; if (typeof v === "string") return v; if (Array.isArray(v)) return l === "tr" ? (v[1] || v[0]) : v[0]; return v[l] || v.en || ""; }
  function hr(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function fmt(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }

  /* ================= timing ================= */
  function beatDur(b) {
    if (b.pause) return b.pause;
    var n = Math.max(txt(b.say, "en").length, txt(b.say, "tr").length);
    return GW.clamp(2400 + 50 * n, 6000, 14500) + (b.hold || 0);
  }
  GW.beatDur = beatDur;
  function compile(film) {
    if (film._c) return film._c;
    var segs = [], topics = [], t = TIME.title;
    segs.push({ kind: "title", t0: 0, t1: TIME.title, film: film });
    film.topics.forEach(function (tp, ti) {
      var card = { kind: "card", t0: t, t1: t + TIME.card, topic: ti, film: film };
      segs.push(card); t = card.t1;
      var raw = 0, shots = tp.shots.map(function (sh) {
        var bd = (sh.beats || []).map(beatDur), d = TIME.lead + bd.reduce(function (a, b) { return a + b; }, 0) + TIME.tail + (sh.hold || 0);
        raw += d; return { sh: sh, bd: bd, raw: d };
      });
      var k = raw < TIME.minTopic ? Math.min(TIME.cap, TIME.minTopic / raw) : 1, t0 = t;
      shots.forEach(function (x, si) {
        var dur = x.raw * k, beats = [], bt = TIME.lead * k;
        x.bd.forEach(function (d, bi) { beats.push({ b: x.sh.beats[bi], t0: bt, t1: bt + d * k }); bt += d * k; });
        segs.push({ kind: "shot", t0: t, t1: t + dur, dur: dur, topic: ti, shot: si, sh: x.sh, beats: beats, k: k, film: film,
          first: si === 0, last: si === shots.length - 1 });
        t += dur;
      });
      topics.push({ t0: card.t0, t1: t, scene: t - t0, raw: raw, k: k, title: tp.title });
    });
    segs.push({ kind: "end", t0: t, t1: t + TIME.end, film: film });
    t += TIME.end;
    return (film._c = { segs: segs, topics: topics, dur: t });
  }
  GW.compileFilm = compile;
  GW.speaker = function (who, l) {
    if (!who) return "";
    if (typeof who !== "string") return txt(who, l);
    var s = SPK[who]; return s ? txt(s, l) : who;
  };

  /* ================= building a shot ================= */
  /* Cues are collected from the shot and from every beat, then run in time order, so a move cued on the
     shot and a later move cued on a beat chain correctly whatever order they were written in. */
  function cueTokens(str, t0, out) {
    var off = 0;
    String(str).trim().split(/\s+/).forEach(function (tok) {
      if (!tok) return;
      if (tok[0] === "+") { off = (parseFloat(tok.slice(1)) || 0) * 1000; return; }
      out.push({ t: t0 + off, tok: tok, n: out.length });
    });
  }
  function runCues(list, S, byId, fx) {
    list.sort(function (a, b) { return a.t - b.t || a.n - b.n; });
    list.forEach(function (c) { runCue(c.tok, c.t, S, byId, fx); });
  }
  function runCue(tok, t, S, byId, fx) {
    (function () {
      var p = tok.split(":"), id = p[0];
      if (id === "boom") { var bx = +p[1], by = +p[2], bs = +(p[3] || 1), bz = +(p[4] || 1), wat = p[5] === "w"; fx.at(t, function (f) { f.boom(bx, by, bs, { z: bz, water: wat }); }); return; }
      if (id === "mine") { /* a great mine or ammunition explosion: blast, then a column of fire and earth for seconds */
        var nx = +p[1], ny = +p[2], ns = +(p[3] || 2), nz = +(p[4] || 0.9);
        fx.at(t, function (f) { f.mine(nx, ny, ns, { z: nz }); });
        fx.add("fire", { x: nx, y: ny - 20 * ns, t0: t + 300, t1: t + 3600, rate: 0.03, size: 34 * ns, w: 60 * ns, h: 30 * ns, z: nz });
        fx.add("embers", { x: nx, y: ny - 200 * ns, t0: t + 600, t1: t + 6000, rate: 0.012, w: 200 * ns, h: 160 * ns, z: nz });
        return;
      }
      if (id === "flash") { var fa = +(p[1] || 0.6); fx.at(t, function (f) { f.flash = Math.max(f.flash, fa); }); return; }
      if (id === "shake") { var sa = +(p[1] || 8); fx.at(t, function (f) { f.shake = Math.max(f.shake, sa); }); return; }
      if (id === "muzzle") { var mx = +p[1], my = +p[2], ms = +(p[3] || 1); fx.at(t, function (f) { f.muzzle(mx, my, ms, 1); }); return; }
      if (id === "cheer") { S.cheerT = t; return; }
      var a = byId[id];
      if (!a) { if (GW.DEBUG) console.warn("cue for unknown actor", id); return; }
      a.cue(t, p[1], p[2], S, p[3]);
    })();
  }
  function camFn(spec, set, byId, dur) {
    var c = typeof spec === "string" ? { m: spec } : (spec || { m: "still" });
    var m = c.m || "still", foc = c.at, F = null;
    if (typeof foc === "string" && byId[foc]) F = null;
    else if (foc) F = set.pt ? set.pt(foc) : (foc.length === 2 ? foc : null);
    var track = typeof foc === "string" && byId[foc] ? byId[foc] : (m === "track" ? byId[c.id] : null);
    var k0 = c.k0, k1 = c.k1, x0 = c.x0, x1 = c.x1, y0 = c.y0, y1 = c.y1;
    if (m === "push") { k0 = k0 || 1.0; k1 = k1 || 1.16; }
    else if (m === "pull") { k0 = k0 || 1.18; k1 = k1 || 1.0; }
    else if (m === "panL") { k0 = k1 = c.k || 1.08; x0 = W / 2 + 75; x1 = W / 2 - 75; }
    else if (m === "panR") { k0 = k1 = c.k || 1.08; x0 = W / 2 - 75; x1 = W / 2 + 75; }
    else if (m === "rise") { k0 = k1 = c.k || 1.1; y0 = H / 2 + 55; y1 = H / 2 - 40; }
    else if (m === "sink") { k0 = k1 = c.k || 1.1; y0 = H / 2 - 40; y1 = H / 2 + 55; }
    else if (m === "track") { k0 = k1 = c.k || 1.12; }
    else { k0 = k0 || 1.03; k1 = k1 || 1.06; }
    var hand = c.hand ? (c.hand === true ? 1 : c.hand) : 0, yb = set.camY != null ? set.camY : 30;
    return function (t) {
      var u = GW.ease.io(GW.clamp(t / dur, 0, 1)), k = GW.lerp(k0, k1, u);
      var x = x0 != null ? GW.lerp(x0, x1, u) : W / 2, y = (y0 != null ? GW.lerp(y0, y1, u) : H / 2) + yb;
      if (m === "still") { x += Math.sin(t * 0.00021) * 10; y += Math.sin(t * 0.00017 + 1) * 5; }
      if (F) { x = F[0] - (F[0] - x) / k; y = F[1] - (F[1] - y) / k; }
      if (track) { var ax = track.xAt(t); x = GW.clamp(ax, W / 2 - 110, W / 2 + 110); }
      if (hand) { var q = Math.floor(t / 83.3); x += (hr(q) - 0.5) * 5 * hand + Math.sin(t * 0.0013) * 4 * hand; y += (hr(q + 9) - 0.5) * 4 * hand + Math.sin(t * 0.0011) * 3 * hand; }
      return { k: k, x: x, y: y, r: 0 };
    };
  }
  var DARK = { night: 0.82, dusk: 0.8, dawn: 0.76, day: 0.62, fire: 0.82, gas: 0.8, snow: 0.6, desert: 0.66, storm: 0.8, amber: 0.74 };
  function layerRes(L) { return L.res || (L.blur ? 0.5 : L.z < 0.5 ? 0.65 : L.z < 0.9 ? 0.85 : 1); }
  function paintLayer(L, scale) {
    var res = Math.min(1, layerRes(L)) * scale;
    var c = GW.mk((W + 2 * M) * res, (H + 2 * M) * res), g = c.getContext("2d");
    g.setTransform(res, 0, 0, res, M * res, M * res);
    try { L.paint(g); } catch (e) { if (window.console) console.error("layer paint failed", e); }
    if (L.blur) c = GW.softBlur(c, L.blur);
    return c;
  }
  /* Build a shot in steps so layer painting can be spread over frames. */
  function Shot(seg, scale, opts) {
    this.seg = seg; this.scale = scale; this.ready = false; this.step = 0; this.opts = opts || {};
    var sh = seg.sh, film = seg.film;
    var P = A.mood(sh.mood || film.mood || "night");
    var S = (this.S = { P: P, seed: (GW.hash(film.id + ":" + seg.topic + ":" + seg.shot) % 100000) + 1, dur: seg.dur, darken: DARK[sh.mood || film.mood] || 0.76, ground: 842 });
    var o = {}; for (var key in (sh.o || {})) o[key] = sh.o[key];
    /* let sets dress themselves for the people in them (e.g. an Ottoman ministry) */
    var trn = 0, all = 0;
    (sh.cast || []).forEach(function (d) {
      if (ACT.isVehicle(d.k || "soldier")) return; all++;
      if (d.side === "tr" || d.k === "pasha" || d.k === "sultan" || d.k === "imam" || d.hat === "fez" || d.hat === "kalpak") trn++;
    });
    S.ottoman = all > 0 && trn / all >= 0.5;
    S.castDefs = sh.cast || []; S.moodName = sh.mood || film.mood || "night";
    var set = (this.set = (GW.SETS[sh.set] || GW.SETS.field)(o, S));
    set.layers = set.layers || []; set.dyn = set.dyn || [];
    if (!set.props && GW.SETS._withProps && sh.set !== "hall" && o.props) GW.SETS._withProps(set, o, S);
    S.ground = Math.min(set.ground || 842, set.actorY || 800);
    S.lightDir = function (x, y) { var L = S.lightAt || set.light || [800, 200], dx = L[0] - x, dy = L[1] - y, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
    var cast = (this.cast = []), byId = (this.byId = {});
    /* soldiers are dressed for the film's year unless the screenplay says otherwise */
    var year = parseInt(film.id, 10) || (film.id === "aftermath" ? 1919 : 1916);
    /* seated figures get a seat that suits the place, unless one is already standing there */
    var seatKind = set.seat || (sh.set === "hall" ? ({ dugout: "crate", sub: "stool", cellar: "stool", tent: "stool" }[o.kind] || "chair") : ({ street: "chair", square: "chair", desert: "rock", mountain: "rock" }[sh.set] || "crate"));
    var seatProps = ((o.props || []).concat(set.props || [])).filter(function (p) { return p && /^(chair|armchair|throne|bench|bunk|bed|crate|dock)$/.test(p.k); });
    (sh.cast || []).forEach(function (d0) {
      var d = d0;
      if (d0.yr == null && !ACT.isVehicle(d0.k || "soldier")) { d = {}; for (var k in d0) d[k] = d0[k]; d.yr = year; }
      var a = new ACT.Actor(d, S);
      if (!ACT.isVehicle(a.k) && !d.noChair && d.seat !== false) {
        var x0 = a.x0;
        a.seat = d.seat || (seatProps.some(function (p) { return Math.abs((p.x || 0) - x0) < 70; }) ? null : seatKind);
      }
      a.isVeh = ACT.isVehicle(a.k); a.talk = []; a.z = d.depth || d.z || 1;
      if (!a.isVeh && d.s == null) a.s = set.fig || 1.4;
      if (d.y == null) a.y = S.ground + (d.dy || 0);
      if (a.isVeh) { a.fx = a.fx || {}; }
      cast.push(a); if (d.id) byId[d.id] = a;
    });
    var fx = (this.fx = new FX.Sys(S));
    if (set.init) set.init(fx);
    var cues = [];
    if (sh.cue) cueTokens(sh.cue, 0, cues);
    seg.beats.forEach(function (bt) {
      var b = bt.b, who = b.who;
      if (who) cast.forEach(function (a) { if (a.id === who || a.d.who === who || (b.by && b.by === a.id)) a.talk.push([bt.t0, bt.t1]); });
      if (b.cue) cueTokens(b.cue, bt.t0, cues);
    });
    runCues(cues, S, byId, fx);
    this.rigVehicles();
    if (sh.fx) {
      var wx = typeof sh.fx === "string" ? { k: sh.fx } : sh.fx;
      this.weather = wx;
    }
    this.cam = camFn(sh.cam, set, byId, seg.dur);
    /* Coverage: while a character on screen speaks, cut to a close shot of them (shot and reverse shot); narration
       stays on the wide shot. A screenplay can turn it off with cover: false on the film, the shot or the beat. */
    var cover = (this.cover = []);
    if (sh.cover !== false && film.cover !== false && !/^(map|sky)$/.test(sh.set)) {
      seg.beats.forEach(function (bt) {
        var b = bt.b;
        if (b.cover === false || typeof b.who !== "string" || b.who === "nar") return;
        var a = byId[b.who];
        if (!a) cast.forEach(function (c) { if (!a && c.d.who === b.who) a = c; });
        if (!a || a.isVeh || (a.fallT != null && a.fallT <= bt.t1)) return;
        if (a.d.t0 != null && bt.t0 < a.d.t0 * S.dur) return;
        if (a.d.t1 != null && bt.t1 > a.d.t1 * S.dur) return;
        var last = cover[cover.length - 1];
        if (last && last.a === a && bt.t0 - last.t1 < 600) last.t1 = bt.t1;
        else cover.push({ t0: bt.t0, t1: bt.t1, a: a });
      });
    }
    this.layers = [];
    this.lastT = null;
  }
  Shot.prototype.rigVehicles = function () {
    var S = this.S, fx = this.fx, dur = S.dur, scratch = GW.mk(8, 8).getContext("2d");
    this.cast.forEach(function (v) {
      if (!v.isVeh) return;
      try { ACT.VEH[v.k](scratch, v, 0, S, true); } catch (e) { }
      var s = v.s, f = v.face;
      function at(t, lx, ly) {
        var dy = 0;
        if (v.fx.sink != null && t > v.fx.sink) dy = 140 * GW.ease.inn(GW.seg(t, v.fx.sink, v.fx.sink + (v.d.sinkDur || 14000))) * s;
        return [v.xAt(t) + lx * s * f, v.y + dy + ly * s];
      }
      var z = v.z;
      (v._funnels || []).forEach(function (fn) {
        fx.add("smoke", { pos: function (t) { if (v.fx.sink != null && t > v.fx.sink + 6000) return null; return at(t, fn[0], fn[1]); }, rate: 0.006, size: 26 * s, rise: 0.02, wind: 0.02, life: 7000, z: z - 0.005, col: "#1f1c19", a: 0.6, w: 6 });
      });
      if (v._stack) fx.add("steam", { pos: function (t) { return at(t, v._stack[0], v._stack[1]); }, rate: 0.01, size: 30 * s, rise: 0.04, wind: 0.015, life: 5000, z: z - 0.005, a: 0.5, w: 6 });
      if (v.k === "ship" && v.d.wake !== false) fx.add("wake", { pos: function (t) { return Math.abs(v.speed(t)) > 0.002 ? at(t, -180, 6) : null; }, rate: 0.01, z: z + 0.001, dir: f, w: 30 });
      if (v.fx.fire != null) {
        var rate = v.d.rate || (v.k === "ship" ? 3400 : 2600);
        var pts = v.k === "gun" ? [v._muzzle] : v.k === "ship" ? (v._guns || []) : v.k === "mg" ? [v._muzzle] : [];
        if (v.k === "mg") { fx.add("smoke", { pos: function (t) { return t > v.fx.fire ? at(t, 74, -36) : null; }, rate: 0.004, size: 14, rise: 0.02, life: 2000, z: z, col: "#8a857a", a: 0.35, w: 4 }); return; }
        for (var tf = v.fx.fire; tf < dur; tf += rate) {
          (function (tf) { pts.forEach(function (mp, i) { if (!mp) return; fx.at(tf + i * 90, function (F) { var q = at(tf, mp[0], mp[1]); F.muzzle(q[0], q[1], v.k === "ship" ? 1.4 * s : 1.1 * s, z); F.shake = Math.max(F.shake, v.k === "gun" ? 3 : 1.5); }); }); })(tf);
        }
      }
    });
  };
  Shot.prototype.build = function (budget) {
    var t0 = performance.now(), L = this.set.layers;
    while (this.step < L.length) {
      var lay = L[this.step];
      var img = paintLayer(lay, this.scale), rec = { z: lay.z, blend: lay.blend, img: img, kind: 0, ord: this.step };
      /* close shots throw the scenery out of focus: a softened copy of every layer behind the actors */
      if (this.cover.length && lay.z < 0.97 && !lay.blend) rec.dof = GW.softBlur(img, lay.z < 0.5 ? 2.2 : 3.2);
      this.layers.push(rec);
      this.step++;
      if (budget && performance.now() - t0 > budget) return false;
    }
    if (!this.ready) this.finish();
    return true;
  };
  Shot.prototype.finish = function () {
    var list = this.layers.map(function (l) { return { z: l.z, kind: 0, ord: l.ord, l: l }; });
    this.set.dyn.forEach(function (d, i) { list.push({ z: d.z, kind: 1, ord: i, d: d }); });
    this.cast.forEach(function (a, i) { list.push({ z: a.z, kind: 2, ord: i, a: a }); });
    list.sort(function (p, q) { return p.z - q.z || p.kind - q.kind || p.ord - q.ord; });
    this.list = list; this.ready = true;
  };
  Shot.prototype.coverAt = function (t) {
    var c = this.cover;
    for (var i = 0; i < c.length; i++) if (t >= c[i].t0 && t < c[i].t1) return c[i];
    return null;
  };
  /* A close shot of the speaker, from about the knees up ("plan américain"), with look room ahead of the face. */
  Shot.prototype.coverCam = function (cv, t, base) {
    var a = cv.a, S = this.S, z = a.z || 1, s = a.s * (a.C.small ? 0.8 : 1);
    var P = ACT.pose(a, t, S), x = a.xAt(t) + 6 * s * a.face, headY = a.y + (-158 + (P.hy || 0)) * s;
    var kz = GW.clamp(4.2 / s, 2.2, 3.6);
    var Xs = W * (a.face > 0 ? 0.42 : 0.58), Ys = BAR + (H - 2 * BAR) * 0.37;
    var cxz = x - (Xs - W / 2) / kz, cyz = headY - (Ys - H / 2) / kz;
    var k = 1 + (kz - 1) / z, cx = W / 2 + (cxz - W / 2) / z, cy = H / 2 + (cyz - H / 2) / z;
    var hw = W / (2 * k), hh = H / (2 * k);
    cx = GW.clamp(cx, hw - M * 0.8, W - hw + M * 0.8); cy = GW.clamp(cy, hh - M * 0.8, H - hh + M * 0.8);
    var u = (t - cv.t0) / 1000;
    return { k: k * (1 + 0.004 * u), x: cx + Math.sin(t * 0.0004) * 3, y: cy + Math.sin(t * 0.0003 + 1) * 2, r: base.r || 0, close: true };
  };
  Shot.prototype.release = function () { this.layers = []; this.list = null; this.ready = false; this.step = 0; };

  function xform(g, cam, z, scale, off) {
    var k = 1 + (cam.k - 1) * z, cx = W / 2 + (cam.x - W / 2) * z, cy = H / 2 + (cam.y - H / 2) * z;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    if (cam.r) { g.translate(W / 2, H / 2); g.rotate(cam.r); g.translate(-W / 2, -H / 2); }
    g.translate(W / 2 - cx * k + off[0] * z, H / 2 - cy * k + off[1] * z);
    g.scale(k, k);
  }
  function inSpans(sp, t) { for (var i = 0; i < sp.length; i++) if (t >= sp[i][0] && t < sp[i][1]) return true; return false; }

  /* Render a shot frame at shot-time t (ms). */
  Shot.prototype.draw = function (g, t, opts) {
    var S = this.S, P = S.P, fx = this.fx, scale = this.scale;
    if (this.lastT == null || t < this.lastT || t - this.lastT > 400) fx.warm(t);
    else if (t > this.lastT) fx.update(t - this.lastT, t);
    this.lastT = t;
    var cam = this.cam(t), cv = this.cover.length ? this.coverAt(t) : null;
    if (cv) cam = this.coverCam(cv, t, cam);
    if (this.set.sway) cam.r = Math.sin(t * 0.0006) * this.set.sway + Math.sin(t * 0.00037) * this.set.sway * 0.4;
    var off = [0, 0], sh = opts && opts.calm ? fx.shake * 0.3 : fx.shake;
    if (sh > 0.3) { var q = Math.floor(t / 41.7); off = [(hr(q) - 0.5) * 2 * sh, (hr(q + 77) - 0.5) * 2 * sh]; }
    if (opts && opts.weave) { off[0] += opts.weave[0]; off[1] += opts.weave[1]; }
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.fillStyle = GW.css(P.ink); g.fillRect(0, 0, W, H);
    S.flare = 0; S.lightAt = null;
    var list = this.list, n = list.length;
    for (var i = 0; i < n; i++) {
      var e = list[i];
      xform(g, cam, e.z, scale, off);
      if (e.kind === 0) {
        g.globalCompositeOperation = e.l.blend || "source-over";
        g.drawImage(cam.close && e.l.dof ? e.l.dof : e.l.img, -M, -M, W + 2 * M, H + 2 * M);
        g.globalCompositeOperation = "source-over";
      } else if (e.kind === 1) {
        g.save(); if (e.d.blend) g.globalCompositeOperation = e.d.blend;
        try { e.d.draw(g, t); } catch (err) { if (GW.DEBUG) console.error(err); }
        g.restore();
      } else {
        var a = e.a;
        if (a.d.t0 != null && t < a.d.t0 * S.dur) continue;
        if (a.d.t1 != null && t > a.d.t1 * S.dur) continue;
        a.talking = inSpans(a.talk, t);
        if (a.isVeh) {
          var pos = ACT.drawVehicle(g, a, t, S, a.d.clip);
          if (a._flash && a._muzzle) { var mp = ACT.worldPt(a, a._muzzle[0], a._muzzle[1]); A.glow(g, mp[0], mp[1], 90 * a.s, "#ffd9a0", 0.9, "lighter"); }
          if (a.k === "ship" && a.fx.fire != null && a._guns) {
            var rate = a.d.rate || 3400, since = (t - a.fx.fire) % rate;
            if (t > a.fx.fire && since < 260) a._guns.forEach(function (gp) { var w = ACT.worldPt(a, gp[0], gp[1]); A.glow(g, w[0], w[1], 160 * a.s, "#ffcf90", 0.85 * (1 - since / 260), "lighter"); });
          }
          if (a.d.lamp || a.d.searchlight) { var lp = ACT.worldPt(a, a.d.searchlight ? 0 : 100, -60); g.save(); g.globalCompositeOperation = "lighter"; A.beam(g, lp[0], lp[1], (a.d.beam || -0.5) + Math.sin(t * 0.0005) * 0.3, 1100, 0.04, P.light, 0.16); g.restore(); }
        } else ACT.drawFigure(g, a, t, S);
      }
      var zn = i + 1 < n ? list[i + 1].z : 99;
      if (zn > e.z) { xform(g, cam, e.z, scale, off); fx.draw(g, e.z, zn); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
    }
    /* weather sits in front of everything but the lens */
    if (this.weather) {
      g.setTransform(scale, 0, 0, scale, 0, 0);
      var wx = this.weather;
      if (wx.k === "rain") FX.rain(g, t, wx);
      else if (wx.k === "snow") FX.snow(g, t, wx);
      else if (wx.k === "fog") FX.fog(g, t, wx, P);
      else if (wx.k === "gas") FX.fog(g, t, { col: "#a9b85a", a: wx.a || 0.45, y: wx.y || 700, n: 9, size: 1100, speed: 0.02 }, P);
    }
    this.flash = fx.flash; this.flare = S.flare || 0;
  };

  /* ================= film finish ================= */
  var FIN = null;
  function finishTex() {
    if (FIN) return FIN;
    var T = GW.tex();
    FIN = { grain: T.grain, vig: T.vig };
    return FIN;
  }
  /* Post-process in logical coords. o: {P, t (film time), flash, flare, fade, iris, calm, strength} */
  function finish(g, scale, o) {
    var T = finishTex(), P = o.P, fr = Math.floor(o.t / 83.333), s = o.strength == null ? 1 : o.strength;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.globalAlpha = 1;
    /* tinted stock */
    g.globalCompositeOperation = "multiply";
    g.fillStyle = GW.css(GW.mix(P.tint, "#ffffff", 0.5), 0.3); g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "soft-light";
    g.fillStyle = GW.css(P.glow, 0.12); g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
    if (o.flash > 0.01) { g.globalCompositeOperation = "lighter"; g.fillStyle = "rgba(255,214,160," + Math.min(0.6, o.flash * 0.55) + ")"; g.fillRect(0, 0, W, H); }
    if (o.flare > 0.01) { g.globalCompositeOperation = "lighter"; g.fillStyle = GW.css(P.light, Math.min(0.2, o.flare * 0.4)); g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = "source-over";
    /* vignette */
    g.globalAlpha = 0.8; g.drawImage(T.vig, 0, 0, W, H); g.globalAlpha = 1;
    /* flicker */
    var fl = (hr(fr) - 0.5) * 0.05 * s + Math.sin(o.t * 0.0023) * 0.012 * s;
    if (fl > 0) { g.fillStyle = "rgba(0,0,0," + fl + ")"; g.fillRect(0, 0, W, H); }
    else { g.globalCompositeOperation = "lighter"; g.fillStyle = "rgba(255,240,220," + (-fl * 0.5) + ")"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
    /* grain */
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "overlay"; g.globalAlpha = 0.13 * s;
    var gi = T.grain[fr % T.grain.length], cw = g.canvas.width, ch = g.canvas.height, gw = gi.width, gh = gi.height;
    var ox = -((hr(fr + 3) * gw) | 0), oy = -((hr(fr + 5) * gh) | 0);
    for (var gy = oy; gy < ch; gy += gh) for (var gx = ox; gx < cw; gx += gw) g.drawImage(gi, gx, gy);
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    g.setTransform(scale, 0, 0, scale, 0, 0);
    /* dust, hairs, scratches */
    if (s > 0.3) {
      var nd = (hr(fr * 3.1) * 4) | 0;
      for (var i = 0; i < nd; i++) {
        var dx = hr(fr * 7 + i) * W, dy = BAR + hr(fr * 11 + i) * (H - 2 * BAR), r = 1 + hr(fr * 13 + i) * 3.2, lite = hr(fr + i * 17) > 0.6;
        g.fillStyle = lite ? "rgba(255,246,228,0.5)" : "rgba(10,8,6,0.65)";
        g.beginPath(); g.ellipse(dx, dy, r, r * (0.6 + hr(fr + i) * 0.8), hr(i + fr) * 3, 0, TAU); g.fill();
      }
      if (hr(fr * 0.37) > 0.93) {
        var hx = hr(fr * 5) * W, hy = BAR + hr(fr * 9) * (H - 2 * BAR - 60);
        g.strokeStyle = "rgba(12,9,6,0.55)"; g.lineWidth = 1.1; g.beginPath(); g.moveTo(hx, hy);
        g.bezierCurveTo(hx + 20, hy + 10, hx - 10, hy + 30, hx + 14, hy + 52); g.stroke();
      }
      var sc = Math.floor(o.t / 2400);
      if (hr(sc * 1.7) > 0.55) {
        var sx = hr(sc * 3.3) * W + Math.sin(o.t * 0.002) * 4;
        g.strokeStyle = "rgba(240,232,214," + (0.12 + hr(fr) * 0.12) + ")"; g.lineWidth = 1;
        g.beginPath(); g.moveTo(sx, BAR); g.lineTo(sx + hr(sc) * 6 - 3, H - BAR); g.stroke();
      }
    }
    /* iris */
    if (o.iris != null && o.iris < 1) {
      var R = Math.hypot(W, H) * 0.55 * GW.ease.io(Math.max(0, o.iris)), cx = W / 2, cy = H / 2;
      g.fillStyle = "#000";
      g.beginPath(); g.rect(0, 0, W, H); g.moveTo(cx + R, cy); g.arc(cx, cy, Math.max(0.1, R), 0, TAU, true); g.fill("evenodd");
      if (R > 2) { var gr = g.createRadialGradient(cx, cy, R * 0.86, cx, cy, R); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,1)"); g.fillStyle = gr; g.fillRect(cx - R, cy - R, R * 2, R * 2); }
    }
    if (o.fade > 0) { g.fillStyle = "rgba(0,0,0," + Math.min(1, o.fade) + ")"; g.fillRect(0, 0, W, H); }
    /* letterbox */
    g.fillStyle = "#000"; g.fillRect(0, 0, W, BAR); g.fillRect(0, H - BAR, W, BAR);
  }
  GW.filmFinish = finish;

  /* ================= intertitles ================= */
  var GOLD = "#c9a23a", CREAM = "#e9dfc6";
  function decoFrame(g, x, y, w, h, a) {
    g.save(); g.globalAlpha = a;
    g.strokeStyle = GOLD; g.lineWidth = 2.2; g.strokeRect(x, y, w, h);
    g.lineWidth = 1; g.strokeRect(x + 10, y + 10, w - 20, h - 20);
    [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]].forEach(function (cn) {
      g.save(); g.translate(cn[0], cn[1]); g.rotate(cn[2]);
      g.beginPath(); for (var r = 22; r <= 58; r += 12) { g.moveTo(r, 0); g.arc(0, 0, r, 0, Math.PI / 2); } g.stroke();
      for (var i = 0; i <= 6; i++) { var an = i / 6 * Math.PI / 2; g.beginPath(); g.moveTo(Math.cos(an) * 12, Math.sin(an) * 12); g.lineTo(Math.cos(an) * 58, Math.sin(an) * 58); g.stroke(); }
      g.fillStyle = GOLD; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill();
      g.restore();
    });
    g.restore();
  }
  function ornament(g, cx, cy, w, a) {
    g.save(); g.globalAlpha = a; g.strokeStyle = GOLD; g.fillStyle = GOLD; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(cx - w, cy); g.lineTo(cx - 14, cy); g.moveTo(cx + 14, cy); g.lineTo(cx + w, cy); g.stroke();
    A.poly(g, [cx, cy - 8, cx + 8, cy, cx, cy + 8, cx - 8, cy]);
    g.beginPath(); g.arc(cx - w - 4, cy, 2.5, 0, TAU); g.arc(cx + w + 4, cy, 2.5, 0, TAU); g.fill();
    g.restore();
  }
  function spaced(s) { return s.split("").join(" "); }
  function fitFont(g, text, weight, size, family, maxW) {
    var fs = size;
    do { g.font = weight + " " + fs + "px " + family; if (g.measureText(text).width <= maxW) break; fs -= 2; } while (fs > 14);
    return fs;
  }
  function cardBase(g, scale, bgShot, bgT) {
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.fillStyle = "#050403"; g.fillRect(0, 0, W, H);
    if (bgShot && bgShot.ready) {
      bgShot.draw(g, bgT || 0, { calm: true });
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.fillStyle = "rgba(4,3,2,0.66)"; g.fillRect(0, 0, W, H);
    } else {
      var gr = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.6);
      gr.addColorStop(0, "#1a1511"); gr.addColorStop(1, "#040302"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
  }
  function drawTitleCard(g, scale, film, u, bgShot) {
    var l = lang(), a = Math.min(1, u * 3) * Math.min(1, (1 - u) * 4);
    cardBase(g, scale, bgShot, 1200 + u * 5000);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    decoFrame(g, 190, 150, W - 380, H - 300, a * 0.9);
    g.globalAlpha = a; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.fillStyle = GOLD; g.font = "600 22px " + GW.FONTS.display;
    g.fillText(spaced(GW.upper(ui("chronicle"))), W / 2, 262);
    ornament(g, W / 2, 292, 160, a);
    var title = GW.upper(txt(film.title, l));
    var fs = fitFont(g, title, "600", 76, GW.FONTS.display, W - 520);
    g.fillStyle = CREAM; g.fillText(title, W / 2, 400 + (76 - fs) * 0.4);
    g.font = "italic 30px " + GW.FONTS.text; g.fillStyle = "rgba(233,223,198,0.85)";
    g.fillText(txt(film.date, l), W / 2, 462);
    ornament(g, W / 2, 512, 110, a);
    g.font = "20px " + GW.FONTS.type; g.fillStyle = "rgba(201,162,58,0.9)";
    g.fillText(GW.upper(ui("parts")(film.topics.length)), W / 2, 580);
    var parts = film.topics.map(function (tp, i) { return ROMAN[i] + ". " + txt(tp.title, l); }).join("   ·   ");
    fitFont(g, parts, "italic", 21, GW.FONTS.text, W - 520);
    g.fillStyle = "rgba(233,223,198,0.7)"; g.fillText(parts, W / 2, 626);
    g.globalAlpha = 1;
  }
  function drawPartCard(g, scale, film, ti, u) {
    var l = lang(), tp = film.topics[ti], a = Math.min(1, u * 3.5) * Math.min(1, (1 - u) * 4);
    cardBase(g, scale, null);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    decoFrame(g, 260, 190, W - 520, H - 380, a * 0.85);
    g.globalAlpha = a; g.textAlign = "center";
    g.fillStyle = GOLD; g.font = "600 24px " + GW.FONTS.display;
    g.fillText(spaced(GW.upper(ui("part") + " " + ROMAN[ti])), W / 2, 318);
    ornament(g, W / 2, 346, 120, a);
    var title = txt(tp.title, l), fs = fitFont(g, title, "600", 60, GW.FONTS.display, W - 640);
    g.fillStyle = CREAM; g.fillText(title, W / 2, 440 - (60 - fs) * 0.2);
    if (tp.when) { g.font = "italic 26px " + GW.FONTS.text; g.fillStyle = "rgba(233,223,198,0.8)"; g.fillText(txt(tp.when, l), W / 2, 500); }
    ornament(g, W / 2, 560, 80, a);
    g.globalAlpha = 1;
  }
  function drawEndCard(g, scale, film, u) {
    var l = lang(), a = Math.min(1, u * 3) * Math.min(1, (1 - u) * 3);
    cardBase(g, scale, null);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    decoFrame(g, 220, 170, W - 440, H - 340, a * 0.85);
    g.globalAlpha = a; g.textAlign = "center";
    g.fillStyle = CREAM; g.font = "600 64px " + GW.FONTS.display; g.fillText(spaced(GW.upper(ui("finis"))), W / 2, 356);
    ornament(g, W / 2, 396, 140, a);
    g.font = "italic 22px " + GW.FONTS.text; g.fillStyle = "rgba(233,223,198,0.78)";
    var lines = GW.wrap(g, ui("endNote"), W - 640);
    lines.forEach(function (ln, i) { g.fillText(ln, W / 2, 460 + i * 34); });
    g.font = "18px " + GW.FONTS.type; g.fillStyle = "rgba(201,162,58,0.85)";
    g.fillText(GW.upper(txt(film.title, l)) + " · " + txt(film.date, l), W / 2, 460 + lines.length * 34 + 40);
    g.globalAlpha = 1;
  }

  /* ================= the renderer (shared by player, posters, ambient) ================= */
  function Renderer(canvas) {
    this.c = canvas; this.g = canvas.getContext("2d", { alpha: false });
    this.scale = 0.5; this.shots = {}; this.film = null;
  }
  Renderer.prototype.setScale = function (s) {
    s = Math.round(GW.clamp(s, 0.3, 1) * 10) / 10;
    if (s === this.scale && this.c.width === Math.round(W * s)) return false;
    this.scale = s; this.c.width = Math.round(W * s); this.c.height = Math.round(H * s);
    this.dropAll(); return true;
  };
  Renderer.prototype.dropAll = function () { for (var k in this.shots) this.shots[k].release(); this.shots = {}; };
  Renderer.prototype.shotFor = function (seg) {
    var key = seg.topic + ":" + seg.shot, s = this.shots[key];
    if (!s) s = this.shots[key] = new Shot(seg, this.scale);
    return s;
  };
  Renderer.prototype.keepOnly = function (keys) {
    for (var k in this.shots) if (keys.indexOf(k) < 0) { this.shots[k].release(); delete this.shots[k]; }
  };
  Renderer.prototype.segAt = function (C, t) {
    var segs = C.segs;
    for (var i = 0; i < segs.length; i++) if (t < segs[i].t1) return i;
    return segs.length - 1;
  };
  /* Draw the film at time t. Returns the segment. */
  var REDUCE = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  Renderer.prototype.frame = function (film, t, opts) {
    opts = opts || {};
    if (REDUCE) opts.calm = true;
    var C = compile(film), g = this.g, scale = this.scale, i = this.segAt(C, t), seg = C.segs[i], u = GW.clamp((t - seg.t0) / (seg.t1 - seg.t0), 0, 1);
    var P = A.mood("night"), flash = 0, flare = 0, fade = 0, iris = null, weave = [0, 0];
    var fr = Math.floor(t / 83.333);
    if (!opts.still && !REDUCE) weave = [(hr(fr * 1.3) - 0.5) * 1.6, (hr(fr * 2.1) - 0.5) * 1.2];
    if (seg.kind === "shot") {
      var sh = this.shotFor(seg);
      if (!sh.ready) sh.build(0);
      var st = t - seg.t0;
      sh.draw(g, st, { weave: weave, calm: opts.calm });
      P = sh.S.P; flash = sh.flash; flare = sh.flare;
      var fin = 420, fout = 420;
      if (st < fin) fade = 1 - st / fin;
      if (seg.dur - st < fout) fade = Math.max(fade, 1 - (seg.dur - st) / fout);
      if (seg.first && st < 1600) { iris = st / 1600; fade = 0; }
      if (seg.last && seg.dur - st < 1400) { iris = (seg.dur - st) / 1400; fade = 0; }
    } else {
      var first = C.segs[1 + 1];
      var bg = null;
      if (seg.kind === "title" && first && first.kind === "shot") { bg = this.shotFor(first); if (!bg.ready) bg.build(0); }
      if (seg.kind === "title") drawTitleCard(g, scale, film, u, bg);
      else if (seg.kind === "card") drawPartCard(g, scale, film, seg.topic, u);
      else drawEndCard(g, scale, film, u);
      P = A.mood("amber");
    }
    if (!opts.raw) finish(g, scale, { P: P, t: t, flash: REDUCE ? flash * 0.4 : flash, flare: flare, fade: fade, iris: iris, strength: opts.still ? 0.4 : REDUCE ? 0.3 : 1 });
    return { seg: seg, index: i, C: C };
  };
  GW.Renderer = Renderer;

  /* ================= subtitles ================= */
  var MARK = { doc: "⁘", att: "⁘?", para: "≈" };
  function subHTML(b) {
    var l = lang(), say = txt(b.say, l);
    if (!say) return "";
    var who = GW.speaker(b.who || "nar", l), q = b.q, mark = "";
    if (q && MARK[q]) mark = '<span class="gwf-q gwf-q--' + q + '" title="' + ui(q) + '">' + MARK[q] + "</span> ";
    return '<span class="gwf-spk">' + esc(who) + ":</span> " + mark + esc(say);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ================= modal player ================= */
  var PL = null;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function ico(name) {
    var d = {
      play: "M8 5v14l11-7z", pause: "M7 5h4v14H7zM13 5h4v14h-4z", prev: "M6 5h2v14H6zM20 5v14L9 12z", next: "M16 5h2v14h-2zM4 5l11 7L4 19z",
      full: "M4 9V4h5v2H6v3zM15 4h5v5h-2V6h-3zM20 15v5h-5v-2h3v-3zM9 20H4v-5h2v3h3z", close: "M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6z"
    }[name];
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
  }
  function Player() {
    var self = this;
    var root = (this.root = el("div", "gwf"));
    root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.hidden = true;
    root.innerHTML =
      '<div class="gwf-box">' +
      '<div class="gwf-stage"><canvas class="gwf-canvas"></canvas>' +
      '<div class="gwf-where" aria-hidden="true"></div>' +
      '<div class="gwf-sub" aria-live="polite"></div>' +
      '<div class="gwf-dev" hidden><span></span></div>' +
      '<button class="gwf-big" type="button"></button></div>' +
      '<div class="gwf-bar">' +
      '<button class="gwf-btn gwf-prev" type="button">' + ico("prev") + "</button>" +
      '<button class="gwf-btn gwf-play" type="button">' + ico("play") + "</button>" +
      '<button class="gwf-btn gwf-next" type="button">' + ico("next") + "</button>" +
      '<div class="gwf-track"><input class="gwf-seek" type="range" min="0" max="1000" step="1" value="0"><div class="gwf-ticks" aria-hidden="true"></div></div>' +
      '<span class="gwf-time">0:00 / 0:00</span>' +
      '<button class="gwf-btn gwf-speed" type="button">1×</button>' +
      '<button class="gwf-btn gwf-full" type="button">' + ico("full") + "</button>" +
      '<button class="gwf-btn gwf-close" type="button">' + ico("close") + "</button>" +
      "</div>" +
      '<ol class="gwf-parts"></ol>' +
      "</div>";
    document.body.appendChild(root);
    var q = function (s) { return root.querySelector(s); };
    this.canvas = q(".gwf-canvas"); this.R = new Renderer(this.canvas);
    this.sub = q(".gwf-sub"); this.where = q(".gwf-where"); this.dev = q(".gwf-dev"); this.big = q(".gwf-big");
    this.bPlay = q(".gwf-play"); this.bPrev = q(".gwf-prev"); this.bNext = q(".gwf-next"); this.seek = q(".gwf-seek");
    this.ticks = q(".gwf-ticks"); this.time = q(".gwf-time"); this.bSpeed = q(".gwf-speed"); this.bFull = q(".gwf-full"); this.bClose = q(".gwf-close");
    this.parts = q(".gwf-parts"); this.stage = q(".gwf-stage");
    this.t = 0; this.playing = false; this.speed = 1; this.last = 0; this.subKey = ""; this.whereKey = "";
    this.bPlay.onclick = function () { self.toggle(); };
    this.big.onclick = function () { self.toggle(); };
    this.canvas.onclick = function () { self.toggle(); };
    this.bPrev.onclick = function () { self.jumpPart(-1); };
    this.bNext.onclick = function () { self.jumpPart(1); };
    this.bClose.onclick = function () { self.close(); };
    this.bFull.onclick = function () { self.fullscreen(); };
    this.bSpeed.onclick = function () { var sp = [1, 1.25, 1.5, 0.75]; self.speed = sp[(sp.indexOf(self.speed) + 1) % sp.length]; self.bSpeed.textContent = self.speed + "×"; };
    this.seek.addEventListener("input", function () { self.t = +self.seek.value / 1000 * self.C.dur; self.render(true); });
    root.addEventListener("keydown", function (e) { self.key(e); });
    root.addEventListener("click", function (e) { if (e.target === root) self.close(); });
    window.addEventListener("resize", function () { if (!root.hidden) self.fit(); });
    this.loop = this.loop.bind(this);
  }
  Player.prototype.labels = function () {
    var r = this.root;
    this.bPlay.setAttribute("aria-label", this.playing ? ui("pause") : ui("play"));
    this.bPlay.innerHTML = ico(this.playing ? "pause" : "play");
    this.big.innerHTML = this.t >= (this.C ? this.C.dur - 50 : 1) ? "↻" : ico("play");
    this.big.setAttribute("aria-label", ui("play"));
    this.big.hidden = this.playing;
    this.bPrev.setAttribute("aria-label", ui("prev")); this.bNext.setAttribute("aria-label", ui("next"));
    this.bClose.setAttribute("aria-label", ui("close")); this.bFull.setAttribute("aria-label", ui("full"));
    this.bSpeed.setAttribute("aria-label", ui("speed")); this.seek.setAttribute("aria-label", ui("seek"));
    this.dev.querySelector("span").textContent = ui("dev");
    if (this.film) r.setAttribute("aria-label", txt(this.film.title, lang()) + " — " + txt(this.film.date, lang()));
  };
  Player.prototype.buildParts = function () {
    var self = this, C = this.C, l = lang();
    this.parts.innerHTML = ""; this.ticks.innerHTML = "";
    C.topics.forEach(function (tp, i) {
      var li = el("li"), b = el("button", "gwf-part", '<span class="gwf-part-n">' + ROMAN[i] + '</span> <span class="gwf-part-t">' + esc(txt(tp.title, l)) + '</span> <span class="gwf-part-d">' + fmt(tp.t1 - tp.t0) + "</span>");
      b.type = "button"; b.onclick = function () { self.t = tp.t0 + 1; self.render(true); if (!self.playing) self.play(); };
      li.appendChild(b); self.parts.appendChild(li);
      var tk = el("span", "gwf-tick"); tk.style.left = (tp.t0 / C.dur * 100) + "%"; self.ticks.appendChild(tk);
    });
    this.parts.setAttribute("aria-label", ui("chapters"));
  };
  Player.prototype.open = function (id, from) {
    var film = FILMS[id]; if (!film) return;
    this.film = film; this.C = compile(film); this.from = from || document.activeElement;
    this.R.dropAll(); this.t = 0; this.subKey = ""; this.whereKey = "";
    this.root.hidden = false; document.documentElement.classList.add("gwf-open");
    this.fit(); this.buildParts(); this.labels();
    this.sub.innerHTML = ""; this.where.textContent = "";
    var self = this;
    this.dev.hidden = false;
    fontsReady().then(function () { self.dev.hidden = true; self.render(true); self.play(); });
    this.bPlay.focus();
  };
  Player.prototype.close = function () {
    this.pause(); this.root.hidden = true; document.documentElement.classList.remove("gwf-open");
    this.R.dropAll();
    if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) { } }
    if (this.from && this.from.focus) this.from.focus();
  };
  Player.prototype.fit = function () {
    var w = this.stage.clientWidth || 960, dpr = window.devicePixelRatio || 1;
    var s = w * Math.min(dpr, 2) / W;
    if (this.R.setScale(Math.min(s, 1))) this.render(true);
  };
  Player.prototype.fullscreen = function () {
    var el2 = this.root.querySelector(".gwf-box");
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el2.requestFullscreen) el2.requestFullscreen().then(this.fit.bind(this)).catch(function () { });
    } catch (e) { }
  };
  Player.prototype.play = function () {
    if (this.t >= this.C.dur - 50) this.t = 0;
    this.playing = true; this.last = performance.now(); this.labels();
    cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.loop);
  };
  Player.prototype.pause = function () { this.playing = false; cancelAnimationFrame(this.raf); if (this.C) this.labels(); };
  Player.prototype.toggle = function () { if (this.playing) this.pause(); else this.play(); };
  Player.prototype.jumpPart = function (d) {
    var C = this.C, cur = 0;
    C.topics.forEach(function (tp, i) { if (this.t >= tp.t0) cur = i; }, this);
    var tgt = cur + d;
    if (d < 0 && this.t - C.topics[cur].t0 > 4000) tgt = cur;
    tgt = GW.clamp(tgt, 0, C.topics.length - 1);
    this.t = C.topics[tgt].t0 + 1; this.render(true);
  };
  Player.prototype.key = function (e) {
    var k = e.key;
    if (k === "Escape") { e.preventDefault(); this.close(); }
    else if (k === " " || k === "k" || k === "K") { if (e.target.tagName === "BUTTON" && k === " ") return; e.preventDefault(); this.toggle(); }
    else if (k === "ArrowRight" && e.target !== this.seek) { e.preventDefault(); this.t = Math.min(this.C.dur - 10, this.t + 5000); this.render(true); }
    else if (k === "ArrowLeft" && e.target !== this.seek) { e.preventDefault(); this.t = Math.max(0, this.t - 5000); this.render(true); }
    else if (k === "n" || k === "N" || k === "PageDown") { e.preventDefault(); this.jumpPart(1); }
    else if (k === "p" || k === "P" || k === "PageUp") { e.preventDefault(); this.jumpPart(-1); }
    else if (k === "f" || k === "F") { e.preventDefault(); this.fullscreen(); }
    else if (k === "Tab") {
      var f = [].slice.call(this.root.querySelectorAll("button:not([hidden]), input")).filter(function (x) { return x.offsetParent !== null; });
      var i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  };
  Player.prototype.loop = function (now) {
    if (!this.playing) return;
    var dt = Math.min(100, now - this.last); this.last = now;
    this.t += dt * this.speed;
    if (this.t >= this.C.dur) { this.t = this.C.dur - 1; this.render(); this.pause(); this.labels(); return; }
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };
  Player.prototype.render = function (jump) {
    var C = this.C; if (!C) return;
    var info = this.R.frame(this.film, this.t);
    /* keep the current and next shot, build the next one ahead of time */
    var i = info.index, keys = [], nx = null;
    for (var j = i; j < C.segs.length && keys.length < 2; j++) if (C.segs[j].kind === "shot") { keys.push(C.segs[j].topic + ":" + C.segs[j].shot); if (j > i || C.segs[i].kind !== "shot") nx = nx || C.segs[j]; }
    if (C.segs[1] && C.segs[2] && C.segs[2].kind === "shot" && i === 0) keys.push("0:0");
    this.R.keepOnly(keys);
    if (nx) { var s2 = this.R.shotFor(nx); if (!s2.ready) s2.build(8); }
    this.updateText(info.seg, jump);
    if (!this.dragging) this.seek.value = Math.round(this.t / C.dur * 1000);
    this.time.textContent = fmt(this.t) + " / " + fmt(C.dur);
    if (jump) this.labels();
    var cur = 0; C.topics.forEach(function (tp, k) { if (this.t >= tp.t0) cur = k; }, this);
    [].forEach.call(this.parts.children, function (li, k) { li.firstChild.setAttribute("aria-current", k === cur ? "true" : "false"); });
  };
  Player.prototype.updateText = function (seg, jump) {
    var l = lang(), key = "", html = "", wk = "", wtxt = "";
    if (seg.kind === "shot") {
      var st = this.t - seg.t0;
      for (var i = 0; i < seg.beats.length; i++) {
        var bt = seg.beats[i];
        if (st >= bt.t0 + 120 && st < bt.t1 - 200 && !bt.b.pause) { key = seg.topic + ":" + seg.shot + ":" + i + ":" + l; html = subHTML(bt.b); break; }
      }
      if (seg.sh.where && st < 9000) { wk = seg.topic + ":" + seg.shot + ":" + l; wtxt = GW.upper(txt(seg.sh.where, l)); }
    }
    if (key !== this.subKey) { this.subKey = key; this.sub.setAttribute("lang", l); this.sub.innerHTML = html ? "<p>" + html + "</p>" : ""; this.sub.classList.toggle("is-on", !!html); }
    if (wk !== this.whereKey) { this.whereKey = wk; this.where.textContent = wtxt; this.where.classList.toggle("is-on", !!wtxt); }
  };
  Player.prototype.relang = function () {
    if (this.root.hidden || !this.C) return;
    var self = this;
    Object.keys(this.R.shots).forEach(function (k) { var s = self.R.shots[k]; if (s.seg.sh.set === "map" || s.seg.sh.set === "square") { s.release(); delete self.R.shots[k]; } });
    this.subKey = ""; this.whereKey = ""; this.buildParts(); this.labels(); this.render(true);
  };

  /* ================= fonts ================= */
  var FONTP = null;
  function fontsReady() {
    if (FONTP) return FONTP;
    if (!document.fonts || !document.fonts.load) return (FONTP = Promise.resolve());
    var want = ['600 30px "Bodoni Moda"', 'italic 20px "Libre Caslon Text"', '20px "Libre Caslon Text"', '700 18px "Libre Caslon Text"', '20px "Courier Prime"', '700 20px "Courier Prime"'];
    var all = Promise.all(want.map(function (f) { return document.fonts.load(f).catch(function () { }); }));
    var timeout = new Promise(function (r) { setTimeout(r, 2500); });
    return (FONTP = Promise.race([all, timeout]));
  }
  GW.fontsReady = fontsReady;

  /* ================= posters ================= */
  var PQ = [], PBUSY = false;
  function posterSeg(film) {
    var C = compile(film), want = film.poster || [0, 0, 0.45];
    for (var i = 0; i < C.segs.length; i++) { var s = C.segs[i]; if (s.kind === "shot" && s.topic === want[0] && s.shot === want[1]) return { seg: s, t: s.t0 + s.dur * (want[2] == null ? 0.45 : want[2]) }; }
    for (i = 0; i < C.segs.length; i++) if (C.segs[i].kind === "shot") return { seg: C.segs[i], t: C.segs[i].t0 + C.segs[i].dur * 0.45 };
    return null;
  }
  function renderPoster(canvas) {
    var film = FILMS[canvas.getAttribute("data-film")]; if (!film) return;
    var w = canvas.clientWidth || 480, dpr = Math.min(2, window.devicePixelRatio || 1), s = GW.clamp(w * dpr / W, 0.3, 0.6);
    var R = new Renderer(canvas); R.setScale(s);
    var ps = posterSeg(film); if (!ps) return;
    R.frame(film, ps.t, { still: true, calm: true });
    R.dropAll();
    canvas.setAttribute("data-lang", lang());
    canvas.classList.add("is-ready");
  }
  function pump() {
    if (PBUSY) return; PBUSY = true;
    var next = function () {
      var c = PQ.shift();
      if (!c) { PBUSY = false; return; }
      try { renderPoster(c); } catch (e) { if (window.console) console.error(e); }
      (window.requestIdleCallback || function (f) { return setTimeout(f, 30); })(next);
    };
    fontsReady().then(next);
  }
  GW.posters = function (root) {
    var list = [].slice.call((root || document).querySelectorAll("canvas[data-film]"));
    if (!("IntersectionObserver" in window)) { list.forEach(function (c) { PQ.push(c); }); pump(); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); PQ.push(e.target); pump(); } });
    }, { rootMargin: "300px 0px" });
    list.forEach(function (c) { io.observe(c); });
    GW._posterIO = io;
  };

  /* ================= ambient loop (home hero) ================= */
  GW.ambient = function (canvas, id) {
    var film = FILMS[id]; if (!film) return;
    var R = new Renderer(canvas), C = compile(film), start = 0, t = 0, raf = 0, visible = true, last = 0;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function fit() { var w = canvas.clientWidth || 960, dpr = Math.min(1.5, window.devicePixelRatio || 1); R.setScale(Math.min(0.8, w * dpr / W)); }
    function segs() { return C.segs.filter(function (s) { return s.kind === "shot"; }); }
    var shots = segs(), total = shots.reduce(function (a, s) { return a + s.dur; }, 0);
    function at(tt) {
      tt = tt % total;
      for (var i = 0; i < shots.length; i++) { if (tt < shots[i].dur) return { seg: shots[i], st: tt, i: i }; tt -= shots[i].dur; }
      return { seg: shots[0], st: 0, i: 0 };
    }
    function draw() {
      var a = at(t), sh = R.shotFor(a.seg);
      if (!sh.ready) sh.build(0);
      var keep = [a.seg.topic + ":" + a.seg.shot], nx = shots[(a.i + 1) % shots.length];
      keep.push(nx.topic + ":" + nx.shot); R.keepOnly(keep);
      var n2 = R.shotFor(nx); if (!n2.ready && a.st > a.seg.dur * 0.5) n2.build(8);
      var fr = Math.floor(t / 83.333);
      sh.draw(R.g, a.st, { weave: [(hr(fr) - 0.5) * 1.4, (hr(fr + 1) - 0.5) * 1.1] });
      var fade = 0; if (a.st < 900) fade = 1 - a.st / 900; if (a.seg.dur - a.st < 900) fade = Math.max(fade, 1 - (a.seg.dur - a.st) / 900);
      finish(R.g, R.scale, { P: sh.S.P, t: t, flash: sh.flash, flare: sh.flare, fade: fade * 0.9 });
    }
    function loop(now) {
      if (!visible) return;
      var dt = Math.min(100, now - (last || now)); last = now; t += dt;
      draw(); raf = requestAnimationFrame(loop);
    }
    fontsReady().then(function () {
      fit();
      if (reduce) { t = shots[0].dur * 0.5; draw(); return; }
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); } }).observe(canvas);
      } else raf = requestAnimationFrame(loop);
    });
    window.addEventListener("resize", function () { fit(); });
    return { stop: function () { visible = false; cancelAnimationFrame(raf); } };
  };

  /* ================= wiring ================= */
  GW.openFilm = function (id, from) { if (!PL) PL = new Player(); PL.open(id, from); };
  GW.filmStats = function (id) {
    var f = FILMS[id], C = compile(f);
    return { id: id, dur: C.dur, topics: C.topics.map(function (t) { return { title: txt(t.title, "en"), scene: t.scene, raw: t.raw, k: t.k }; }) };
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-play]");
    if (!b) return;
    e.preventDefault(); GW.openFilm(b.getAttribute("data-play"), b);
  });
  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (PL) PL.relang();
      [].forEach.call(document.querySelectorAll("canvas[data-film].is-ready"), function (c) { if (c.getAttribute("data-lang") !== lang()) { PQ.push(c); pump(); } });
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-lang"] });
  }
})();
