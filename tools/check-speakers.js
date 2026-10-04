#!/usr/bin/env node
/* Checks that every page can name every speaker its films use.
   Each year page loads only speakers.js and its own year's film files, so a speaker that is
   registered in another year's file would show up unnamed. Also reports speaker keys that
   two files register with different names (the file loaded last would win).
   usage: node tools/check-speakers.js */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const FILM_FILES = { 1914: ["1914.js", "1914b.js"], 1915: ["1915.js"], 1916: ["1916.js"], 1917: ["1917.js"], 1918: ["1918.js"] };
const ENGINE = ["core", "geo-land", "geo-places", "art", "actors", "figures", "fx", "sets", "sets2", "player"].map(m => "js/film/" + m + ".js");
function context() {
  const stub = () => new Proxy(function () {}, { get: () => stub(), apply: () => stub() });
  const ctx = { console, Math, JSON, Object, Array, String, Number, Promise, setTimeout, performance: { now: () => 0 } };
  ctx.window = ctx;
  ctx.document = { createElement: () => ({ getContext: () => stub() }), documentElement: { getAttribute: () => "en", classList: { add() {}, remove() {} } }, addEventListener() {}, querySelectorAll: () => [], fonts: null };
  vm.createContext(ctx);
  return ctx;
}
const load = (ctx, f) => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
let problems = 0, notes = 0;
/* 1. per page */
Object.keys(FILM_FILES).forEach(y => {
  const ctx = context();
  ENGINE.concat(["js/films/speakers.js"]).forEach(f => load(ctx, f));
  FILM_FILES[y].forEach(f => { if (fs.existsSync(path.join(ROOT, "js/films", f))) load(ctx, "js/films/" + f); });
  const GW = ctx.GW, missing = {};
  Object.keys(GW.FILMS).forEach(id => (GW.FILMS[id].topics || []).forEach(tp => (tp.shots || []).forEach(sh => (sh.beats || []).forEach(b => {
    if (typeof b.who === "string" && !GW.SPEAKERS[b.who]) (missing[b.who] = missing[b.who] || new Set()).add(id);
  }))));
  Object.keys(missing).forEach(k => { problems++; console.log("  ✗ " + y + ".html: speaker '" + k + "' is not registered on this page (used in " + [...missing[k]].join(", ") + ")"); });
});
/* 2. conflicting registrations */
const seen = {};
["speakers.js"].concat([].concat(...Object.values(FILM_FILES))).forEach(f => {
  if (!fs.existsSync(path.join(ROOT, "js/films", f))) return;
  const ctx = context(); ctx.GW = { SPEAKERS: {}, film() {} };
  load(ctx, "js/films/" + f);
  Object.entries(ctx.GW.SPEAKERS).forEach(([k, v]) => {
    const val = JSON.stringify(v);
    if (seen[k] && seen[k].val !== val) { notes++; console.log("  ! speaker '" + k + "' is " + seen[k].val + " in " + seen[k].file + " but " + val + " in " + f); }
    else if (!seen[k]) seen[k] = { val, file: f };
  });
});
console.log(problems ? problems + " speaker problems" : "speakers: every page names every speaker" + (notes ? " (" + notes + " names differ between years)" : ""));
process.exit(problems ? 1 : 0);
