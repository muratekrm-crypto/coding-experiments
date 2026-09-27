#!/usr/bin/env node
/* End-to-end check of the built site in Chromium.
   usage: NODE_PATH=<dir with playwright> node tools/site-test.js [outDir]
   - every page loads without script errors and without horizontal scrolling (desktop and phone)
   - the EN/TR switch changes the visible language
   - every film opens, renders frames at the start, middle and end of every part, and shows speaker-named subtitles */
"use strict";
const path = require("path"), fs = require("fs");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const out = process.argv[2] || path.join(ROOT, "..", "site-test-shots");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--allow-file-access-from-files"] });
  const problems = [];
  const pages = ["index", "1914", "1915", "1916", "1917", "1918", "perspectives", "films", "sources"].filter(p => fs.existsSync(path.join(ROOT, p + ".html")));
  for (const [w, h, tag] of [[1366, 900, "desktop"], [390, 844, "phone"]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    page.on("pageerror", e => problems.push(tag + " PAGEERROR " + e.message));
    page.on("console", m => { if (m.type() === "error" && !/ERR_CERT|net::|fonts\.g/.test(m.text())) problems.push(tag + " console: " + m.text()); });
    for (const p of pages) {
      await page.goto("file://" + path.join(ROOT, p + ".html"));
      await page.waitForTimeout(700);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      if (sw > w + 1) problems.push(tag + " " + p + ": horizontal overflow (" + sw + "px)");
      if (tag === "desktop") {
        await page.click('[data-set-lang="tr"]');
        const vis = await page.evaluate(() => { const en = [...document.querySelectorAll(".l-en")].filter(e => e.offsetParent !== null).length; const tr = [...document.querySelectorAll(".l-tr")].filter(e => e.offsetParent !== null).length; return { en, tr }; });
        if (vis.en > 0 || vis.tr === 0) problems.push(p + ": language switch failed " + JSON.stringify(vis));
        await page.click('[data-set-lang="en"]');
      }
    }
    await ctx.close();
  }
  /* films */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  page.on("pageerror", e => problems.push("film PAGEERROR " + e.message));
  let nFilms = 0, nFrames = 0;
  for (const y of ["1914", "1915", "1916", "1917", "1918"]) {
    if (!fs.existsSync(path.join(ROOT, y + ".html"))) continue;
    await page.goto("file://" + path.join(ROOT, y + ".html"));
    await page.waitForTimeout(500);
    const ids = await page.evaluate(() => [...document.querySelectorAll("[data-play]")].map(b => b.getAttribute("data-play")));
    for (const id of ids) {
      nFilms++;
      const res = await page.evaluate((id) => {
        try {
          const film = GW.FILMS[id], C = GW.compileFilm(film), c = document.createElement("canvas"), R = new GW.Renderer(c); R.setScale(0.3);
          let frames = 0, blank = 0;
          C.segs.forEach(s => {
            [0.08, 0.5, 0.92].forEach(f => {
              R.frame(film, s.t0 + (s.t1 - s.t0) * f); frames++;
              const d = R.g.getImageData(0, c.height * 0.2 | 0, c.width, c.height * 0.6 | 0).data; let sum = 0;
              for (let i = 0; i < d.length; i += 400) sum += d[i] + d[i + 1] + d[i + 2];
              if (sum < 10) blank++;
            });
          });
          R.dropAll();
          return { frames, blank, dur: C.dur };
        } catch (e) { return { error: e.message + " " + (e.stack || "").split("\n")[1] }; }
      }, id);
      if (res.error) problems.push(id + ": render error " + res.error);
      else { nFrames += res.frames; if (res.blank > 2) problems.push(id + ": " + res.blank + " near-black frames"); }
    }
    /* open one film in the real player and check the subtitle carries a speaker name */
    if (ids.length) {
      await page.click('[data-play="' + ids[0] + '"]');
      await page.waitForTimeout(2500);
      await page.evaluate((id) => { const C = GW.compileFilm(GW.FILMS[id]); const s = C.segs.find(x => x.kind === "shot"); const inp = document.querySelector(".gwf-seek"); inp.value = Math.round((s.t0 + s.beats[0].t0 + 1500) / C.dur * 1000); inp.dispatchEvent(new Event("input")); }, ids[0]);
      await page.waitForTimeout(900);
      const sub = await page.evaluate(() => { const s = document.querySelector(".gwf-sub .gwf-spk"); return s ? s.textContent : ""; });
      if (!/:\s*$/.test(sub)) problems.push(y + ": subtitle has no speaker name (got '" + sub + "')");
      await page.screenshot({ path: path.join(out, "player-" + y + ".jpg"), type: "jpeg", quality: 70 });
      await page.keyboard.press("Escape");
    }
  }
  await browser.close();
  console.log(pages.length + " pages, " + nFilms + " films, " + nFrames + " frames rendered");
  console.log(problems.length ? problems.join("\n") : "no problems found");
  process.exit(problems.length ? 1 : 0);
})();
