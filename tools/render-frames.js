#!/usr/bin/env node
/* Renders chosen film frames into one contact sheet, for comparing looks.
   usage: NODE_PATH=<dir with playwright> node tools/render-frames.js [options] spec...
     --root DIR      engine and films are loaded from DIR (default: this repository)
     --extra a.js,b  extra scripts loaded after the engine and films (style modules, QA films)
     --out FILE.jpg  output sheet (default: frames.jpg)
     --tile W        tile width in px (default 640; height is W*9/16)
     --cols N        tiles per row (default 2)
   spec:  filmId:T.S@frac        T = part, S = shot (both 1-based), frac of the shot (default 0.55)
          filmId:T.S@bK+sec      sec seconds after the start of beat K (0-based)
          append #z=2.4,x=800,y=520 to render a close-up crop: zoom 2.4 around stage point (800, 520)
   Example: node tools/render-frames.js --extra tools/qa-lineup.js --out /tmp/a.jpg qa-lineup:1.1@0.5 "qa-lineup:1.1@0.5#z=2.5,x=600,y=560" */
"use strict";
const path = require("path"), fs = require("fs");
const { chromium } = require("playwright");
const argv = process.argv.slice(2), opt = { root: path.join(__dirname, ".."), extra: "", out: "frames.jpg", tile: 640, cols: 2 }, specs = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--root") opt.root = path.resolve(argv[++i]);
  else if (a === "--extra") opt.extra = argv[++i];
  else if (a === "--out") opt.out = argv[++i];
  else if (a === "--tile") opt.tile = +argv[++i];
  else if (a === "--cols") opt.cols = +argv[++i];
  else specs.push(a);
}
if (!specs.length) { console.log("no frames requested; see the usage at the top of this file"); process.exit(1); }
(async () => {
  const R = opt.root;
  const engine = ["core", "geo-land", "geo-places", "art", "actors", "figures", "fx", "sets", "sets2"].map(m => path.join(R, "js/film", m + ".js"));
  const films = fs.readdirSync(path.join(R, "js/films")).filter(f => /\.js$/.test(f) && f !== "speakers.js").sort().map(f => path.join(R, "js/films", f));
  const extra = opt.extra ? opt.extra.split(",").map(f => path.resolve(R, f)) : [];
  const mods = engine.concat([path.join(R, "js/film/player.js"), path.join(R, "js/films/speakers.js")], films, extra);
  const html = '<!doctype html><html data-lang="en"><head><meta charset="utf-8"></head><body style="margin:0;background:#111">' +
    mods.map(m => '<script src="file://' + m + '"></script>').join("") + "</body></html>";
  const tmp = path.join(path.dirname(path.resolve(opt.out)), "._render-frames.html");
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, html);
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--allow-file-access-from-files"] });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  const errs = [];
  page.on("pageerror", e => errs.push("PAGEERROR " + e.message));
  page.on("console", m => { if (m.type() === "error" && !/ERR_CERT|net::/.test(m.text())) errs.push(m.text()); });
  await page.goto("file://" + tmp);
  await page.waitForTimeout(700);
  const list = specs.map(sp => {
    const [main, zs] = sp.split("#");
    const m = main.match(/^([^:]+):(\d+)\.(\d+)(?:@([\d.]+|b\d+\+[\d.]+))?$/);
    if (!m) throw new Error("bad spec " + sp);
    const z = {}; (zs || "").split(",").filter(Boolean).forEach(kv => { const [k, v] = kv.split("="); z[k] = +v; });
    return { fid: m[1], ti: +m[2] - 1, si: +m[3] - 1, at: m[4] || "0.55", z: zs ? z : null, label: sp };
  });
  const url = await page.evaluate(async ({ list, tile, cols }) => {
    const th = Math.round(tile * 9 / 16), rows = Math.ceil(list.length / cols);
    const sheet = document.createElement("canvas"); sheet.width = tile * cols; sheet.height = rows * (th + 24);
    const g = sheet.getContext("2d"); g.fillStyle = "#111"; g.fillRect(0, 0, sheet.width, sheet.height);
    const out = [];
    for (let k = 0; k < list.length; k++) {
      const it = list[k], film = GW.FILMS[it.fid];
      const x = (k % cols) * tile, y = Math.floor(k / cols) * (th + 24);
      g.fillStyle = "#ddd"; g.font = "14px monospace"; g.fillText(it.label, x + 6, y + 16);
      if (!film) { out.push("no film " + it.fid); continue; }
      const C = GW.compileFilm(film); let seg = null;
      C.segs.forEach(s => { if (s.kind === "shot" && s.topic === it.ti && s.shot === it.si) seg = s; });
      if (!seg) { out.push("no shot " + it.label); continue; }
      let tt;
      if (it.at[0] === "b") { const q = it.at.match(/^b(\d+)\+([\d.]+)$/); tt = seg.t0 + seg.beats[+q[1]].t0 + (+q[2]) * 1000; }
      else tt = seg.t0 + seg.dur * (+it.at);
      const c = document.createElement("canvas"), Rn = new GW.Renderer(c), base = tile / 1600;
      try {
        if (it.z) {
          const zf = it.z.z || 2.4; Rn.setScale(base * zf); Rn.frame(film, tt);
          const sx = (it.z.x || 800) * base * zf - tile / 2, sy = (it.z.y || 450) * base * zf - th / 2;
          g.drawImage(c, sx, sy, tile, th, x, y + 24, tile, th);
        } else { Rn.setScale(base); Rn.frame(film, tt); g.drawImage(c, x, y + 24, tile, th); }
      } catch (e) { out.push(it.label + ": " + e.message); }
      Rn.dropAll();
    }
    return { url: sheet.toDataURL("image/jpeg", 0.88), out };
  }, { list, tile: opt.tile, cols: opt.cols });
  fs.writeFileSync(opt.out, Buffer.from(url.url.split(",")[1], "base64"));
  url.out.concat(errs).forEach(e => console.log("! " + e));
  console.log("wrote " + opt.out);
  await browser.close();
})();
