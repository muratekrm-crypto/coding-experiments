#!/usr/bin/env node
/* Renders contact sheets (6 frames per sheet) of one film, to eyeball staging.
   usage: NODE_PATH=<dir containing playwright> node tools/film-sheet.js <filmId> <outDir> [fraction=0.55]
   Output: <outDir>/<filmId>-N.jpg — open them with an image viewer. */
"use strict";
const path = require("path"), fs = require("fs");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
(async () => {
  const [fid, outDir, fracArg] = process.argv.slice(2);
  if (!fid || !outDir) { console.log("usage: node tools/film-sheet.js <filmId> <outDir> [fraction]"); process.exit(1); }
  fs.mkdirSync(outDir, { recursive: true });
  const frac = +(fracArg || 0.55);
  const films = fs.readdirSync(path.join(ROOT, "js/films")).filter(f => /\.js$/.test(f) && f !== "speakers.js").sort();
  const mods = ["core", "geo-land", "geo-places", "art", "actors", "figures", "fx", "sets", "sets2", "player"].map(m => "js/film/" + m + ".js")
    .concat(["js/films/speakers.js"], films.map(f => "js/films/" + f));
  const html = '<!doctype html><html data-lang="en"><head><meta charset="utf-8"></head><body style="margin:0;background:#111"><canvas id="c"></canvas>' +
    mods.map(m => '<script src="file://' + path.join(ROOT, m) + '"></script>').join("") + "</body></html>";
  const tmp = path.join(outDir, "_sheet.html"); fs.writeFileSync(tmp, html);
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--allow-file-access-from-files"] });
  const page = await browser.newPage({ viewport: { width: 1300, height: 1200 } });
  const errs = [];
  page.on("pageerror", e => errs.push("PAGEERROR " + e.message));
  page.on("console", m => { if (m.type() === "error" && !/ERR_CERT|net::/.test(m.text())) errs.push(m.text()); });
  await page.goto("file://" + tmp);
  await page.waitForTimeout(600);
  const shots = await page.evaluate(fid => {
    const f = GW.FILMS[fid]; if (!f) return null;
    return GW.compileFilm(f).segs.filter(s => s.kind === "shot").map(s => [s.topic, s.shot, s.sh.set + (s.sh.o && s.sh.o.kind ? ":" + s.sh.o.kind : "") + "/" + (s.sh.mood || f.mood || "")]);
  }, fid);
  if (!shots) { console.log("no film " + fid); await browser.close(); process.exit(1); }
  for (let i = 0; i < shots.length; i += 6) {
    const group = shots.slice(i, i + 6);
    const url = await page.evaluate(async ([fid, group, frac]) => {
      const film = GW.FILMS[fid], C = GW.compileFilm(film);
      const sheet = document.createElement("canvas"); sheet.width = 1280; sheet.height = 3 * 386;
      const g = sheet.getContext("2d"); g.fillStyle = "#111"; g.fillRect(0, 0, sheet.width, sheet.height);
      for (let k = 0; k < group.length; k++) {
        const s = group[k]; let seg = null;
        C.segs.forEach(x => { if (x.kind === "shot" && x.topic === s[0] && x.shot === s[1]) seg = x; });
        const c = document.createElement("canvas"), R = new GW.Renderer(c); R.setScale(0.4);
        R.frame(film, seg.t0 + seg.dur * frac); R.dropAll();
        const x = (k % 2) * 640, y = Math.floor(k / 2) * 386;
        g.drawImage(c, x, y + 26, 640, 360);
        g.fillStyle = "#ddd"; g.font = "16px monospace"; g.fillText((s[0] + 1) + "." + (s[1] + 1) + " " + s[2], x + 8, y + 18);
      }
      return sheet.toDataURL("image/jpeg", 0.82);
    }, [fid, group, frac]);
    const file = path.join(outDir, fid + "-" + (i / 6) + ".jpg");
    fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
    console.log("wrote " + file);
  }
  if (errs.length) console.log("ERRORS:\n" + errs.join("\n"));
  await browser.close();
})();
