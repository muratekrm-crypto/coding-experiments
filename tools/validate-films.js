#!/usr/bin/env node
/* Validates the film screenplays without a browser.
   usage: node tools/validate-films.js [js/films/1914.js ...]   (default: every file in js/films)
   Checks vocabulary (sets, moods, kinds, actions, cues), bilingual text, speakers,
   and the rule that every part (topic) of every film runs for at least two minutes. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const stub = () => new Proxy(function () {}, { get: () => stub(), apply: () => stub() });
const ctx = { console, Math, JSON, Object, Array, String, Number, Promise, setTimeout, performance: { now: () => 0 } };
ctx.window = ctx;
ctx.document = { createElement: () => ({ getContext: () => stub() }), documentElement: { getAttribute: () => "en", classList: { add() {}, remove() {} } }, addEventListener() {}, querySelectorAll: () => [], fonts: null };
ctx.MutationObserver = undefined; ctx.IntersectionObserver = undefined;
vm.createContext(ctx);
const load = (f) => vm.runInContext(fs.readFileSync(path.resolve(ROOT, f), "utf8"), ctx, { filename: f });
["js/film/core.js", "js/film/geo-land.js", "js/film/geo-places.js", "js/film/art.js", "js/film/actors.js", "js/film/figures.js", "js/film/fx.js", "js/film/sets.js", "js/film/sets2.js", "js/film/player.js"].forEach(load);
const files = process.argv.slice(2).length ? process.argv.slice(2) : ["js/films/speakers.js"].concat(fs.readdirSync(path.join(ROOT, "js/films")).filter(f => /^(19\d\d|aftermath).*\.js$/.test(f)).sort().map(f => "js/films/" + f));
if (files.indexOf("js/films/speakers.js") < 0) files.unshift("js/films/speakers.js");
files.forEach(load);
const GW = ctx.GW;
const MOODS = Object.keys(GW.A.MOODS), SETS = Object.keys(GW.SETS).filter(k => k[0] !== "_" && typeof GW.SETS[k] === "function");
const HALLS = ["palace", "club", "office", "parliament", "carriage", "wardroom", "sub", "versailles", "court", "cellar", "hospital", "tent", "bridge", "dugout"];
const KINDS = ["soldier", "officer", "pasha", "kaiser", "emperor", "tsar", "sultan", "diplomat", "minister", "civ", "worker", "lenin", "woman", "nurse", "sailor", "admiral", "arab", "imam", "clerk", "child", "pope", "priest", "orthodox"];
const VEH = Object.keys(GW.ACT.VEH);
const ACTS = ["stand", "idle", "attention", "walk", "march", "limp", "run", "charge", "sit", "sign", "type", "sitTalk", "read", "point", "salute", "raise", "cheer", "wave", "shake", "bow", "kneel", "aim", "crouch", "carry", "look", "shoot", "fall", "dead", "turn", "face", "stop"];
const VACTS = ["move", "fire", "sink", "dive", "stop"];
const CAMS = ["still", "push", "pull", "panL", "panR", "rise", "sink", "track"];
const Q = ["doc", "att", "para"];
const HATS = ["peak", "cap", "boater", "pickel", "stahl", "brodie", "adrian", "kepi", "kabalak", "kalpak", "fez", "papakha", "top", "bowler", "slouch", "campaign", "keffiyeh", "turban", "sailor", "flatcap", "nurse", "womanhat", "bun", "bare", "zucchetto", "biretta", "kalimavkion", "scarf"];
let errors = 0, warnings = 0;
const err = (id, m) => { errors++; console.log("  ✗ " + id + ": " + m); };
const warn = (id, m) => { warnings++; console.log("  ! " + id + ": " + m); };
const bil = (v) => Array.isArray(v) && v.length === 2 && typeof v[0] === "string" && typeof v[1] === "string" && v[0].trim() && v[1].trim();
const want = files.filter(f => /\d{4}|aftermath/.test(f));
const ids = Object.keys(GW.FILMS).sort();
let total = 0;
ids.forEach(id => {
  const f = GW.FILMS[id], where = id;
  console.log("• " + id + "  " + (Array.isArray(f.title) ? f.title[0] : "?"));
  if (!bil(f.title)) err(where, "title must be [en, tr]");
  if (!bil(f.date)) err(where, "date must be [en, tr]");
  if (f.mood && MOODS.indexOf(f.mood) < 0) err(where, "unknown film mood " + f.mood);
  if (!Array.isArray(f.topics) || f.topics.length < 2) err(where, "a film needs at least 2 parts (topics)");
  let C;
  try { C = GW.compileFilm(f); } catch (e) { err(where, "compile failed: " + e.message); return; }
  C.topics.forEach((tp, ti) => {
    const s = (tp.scene / 1000).toFixed(1), raw = (tp.raw / 1000).toFixed(1);
    const tag = where + " part " + (ti + 1);
    if (tp.scene < 119999) err(tag, "runs " + s + " s (raw " + raw + " s) — every part must run ≥ 120 s; add beats");
    else if (tp.k > 1.45) warn(tag, "stretched ×" + tp.k.toFixed(2) + " to reach 120 s (raw " + raw + " s) — consider more beats");
    console.log("    part " + (ti + 1) + ": " + s + " s  (raw " + raw + " s)  " + (Array.isArray(tp.title) ? tp.title[0] : ""));
  });
  total += C.dur;
  f.topics.forEach((tp, ti) => {
    if (!bil(tp.title)) err(where + " part " + (ti + 1), "title must be [en, tr]");
    (tp.shots || []).forEach((sh, si) => {
      const w = where + " " + (ti + 1) + "." + (si + 1);
      if (SETS.indexOf(sh.set) < 0) err(w, "unknown set " + sh.set);
      if (sh.set === "hall" && HALLS.indexOf((sh.o || {}).kind) < 0) err(w, "hall needs o.kind in " + HALLS.join("/"));
      if (sh.mood && MOODS.indexOf(sh.mood) < 0) err(w, "unknown mood " + sh.mood);
      if (!sh.mood && !f.mood) warn(w, "no mood (defaults to night)");
      const cam = typeof sh.cam === "string" ? sh.cam : sh.cam && sh.cam.m;
      if (sh.cam && CAMS.indexOf(cam) < 0) err(w, "unknown camera " + cam);
      if (sh.where && !bil(sh.where)) err(w, "where must be [en, tr]");
      const cast = sh.cast || [], castIds = {};
      cast.forEach((a, ai) => {
        const k = a.k || "soldier";
        if (KINDS.indexOf(k) < 0 && VEH.indexOf(k) < 0) err(w, "cast " + (a.id || ai) + ": unknown kind " + k);
        if (a.id) { if (castIds[a.id]) err(w, "duplicate cast id " + a.id); castIds[a.id] = VEH.indexOf(k) >= 0 ? "veh" : "fig"; }
        if (a.act && ACTS.indexOf(a.act) < 0) err(w, "cast " + a.id + ": unknown act " + a.act);
        if (a.hat && HATS.indexOf(a.hat) < 0) err(w, "cast " + a.id + ": unknown hat " + a.hat);
        if (a.move && (!Array.isArray(a.move) || a.move.length < 2)) err(w, "cast " + a.id + ": move must be [x0, x1, from, to]");
      });
      const beats = sh.beats || [];
      if (!beats.length) err(w, "shot has no beats");
      const cues = [];
      if (sh.cue) cues.push(sh.cue);
      beats.forEach((b, bi) => {
        const bw = w + " beat " + (bi + 1);
        if (b.pause) { if (typeof b.pause !== "number" || b.pause < 1500) err(bw, "pause must be ≥ 1500 ms"); }
        else {
          if (!bil(b.say)) err(bw, "say must be [en, tr] with both texts");
          else {
            if (b.say[0] === b.say[1]) warn(bw, "English and Turkish lines are identical");
            if (b.say[0].length > 230 || b.say[1].length > 250) warn(bw, "line is long (" + b.say[0].length + "/" + b.say[1].length + " chars) — split it");
          }
          const who = b.who || "nar";
          if (typeof who === "string" && !GW.SPEAKERS[who]) err(bw, "speaker '" + who + "' is not registered in GW.SPEAKERS");
          if (typeof who !== "string" && !bil(who)) err(bw, "inline speaker must be [en, tr]");
        }
        if (b.q && Q.indexOf(b.q) < 0) err(bw, "q must be doc | att | para");
        if (b.q && !b.src) warn(bw, "quoted line (q) without src");
        if (b.cue) cues.push(b.cue);
      });
      cues.forEach(cs => String(cs).trim().split(/\s+/).forEach(tok => {
        if (!tok || tok[0] === "+") return;
        const p = tok.split(":");
        if (["boom", "mine", "flash", "shake", "muzzle", "cheer"].indexOf(p[0]) >= 0) {
          if ((p[0] === "boom" || p[0] === "mine" || p[0] === "muzzle") && (isNaN(+p[1]) || isNaN(+p[2]))) err(w, "bad cue " + tok);
          return;
        }
        if (!castIds[p[0]]) { err(w, "cue for unknown cast id '" + p[0] + "' (" + tok + ")"); return; }
        const list = castIds[p[0]] === "veh" ? VACTS : ACTS;
        if (list.indexOf(p[1]) < 0) err(w, "unknown action '" + p[1] + "' in cue " + tok);
      }));
    });
  });
});
const mins = (total / 60000).toFixed(1);
console.log("\n" + ids.length + " films, " + mins + " minutes in total · " + errors + " errors, " + warnings + " warnings");
process.exit(errors ? 1 : 0);
