#!/usr/bin/env node
/* Checks the structure of content/*.js files. usage: node tools/check-content.js [content/1915.js ...] */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(ROOT, "content")).filter(f => /^19\d\d\.js$/.test(f)).map(f => "content/" + f);
let errors = 0, warnings = 0;
const E = (w, m) => { errors++; console.log("  ✗ " + w + ": " + m); };
const Wn = (w, m) => { warnings++; console.log("  ! " + w + ": " + m); };
const pair = v => Array.isArray(v) && v.length === 2 && typeof v[0] === "string" && typeof v[1] === "string";
const TRCH = /[çğışöüÇĞİŞÖÜ]/;
const words = a => a.join(" ").split(/\s+/).filter(Boolean).length;
function bil(v, w, allowEmpty) {
  if (!pair(v)) { E(w, "must be [English, Turkish]"); return false; }
  if (!allowEmpty && (!v[0].trim() || !v[1].trim())) { E(w, "empty text"); return false; }
  if (v[0].trim() && v[0] === v[1] && v[0].length > 24) Wn(w, "English and Turkish identical");
  if (v[1].length > 60 && !TRCH.test(v[1])) Wn(w, "Turkish text has no Turkish letters — untranslated?");
  return true;
}
function paras(v, w, min, max) {
  if (!Array.isArray(v) || v.length !== 2 || !Array.isArray(v[0]) || !Array.isArray(v[1])) { E(w, "must be [[en paragraphs], [tr paragraphs]]"); return; }
  if (v[0].length !== v[1].length) E(w, "EN has " + v[0].length + " paragraphs, TR has " + v[1].length);
  if (v[0].length < min || v[0].length > max) Wn(w, v[0].length + " paragraphs (expected " + min + "–" + max + ")");
  v[1].forEach((p, i) => { if (p.length > 80 && !TRCH.test(p)) Wn(w + " ¶" + (i + 1), "Turkish paragraph without Turkish letters"); });
}
files.forEach(f => {
  console.log("• " + f);
  let c;
  try { delete require.cache[require.resolve(path.resolve(ROOT, f))]; c = require(path.resolve(ROOT, f)); } catch (e) { E(f, "cannot load: " + e.message); return; }
  if (typeof c.year !== "number") E(f, "year missing");
  bil(c.title, "title"); bil(c.lede, "lede"); paras(c.intro, "intro", 2, 4);
  if (!Array.isArray(c.glance) || c.glance.length !== 4) Wn(f, "glance should have 4 figures");
  (c.glance || []).forEach((g, i) => { if (!g.v) E("glance " + i, "value missing"); bil(g.l, "glance " + i); });
  const ids = {};
  (c.months || []).forEach(m => {
    const w = m.id || "?";
    if (!/^(19\d\d-\d\d|aftermath)$/.test(m.id || "")) E(w, "bad id");
    if (ids[m.id]) E(w, "duplicate id"); ids[m.id] = 1;
    bil(m.name, w + " name"); bil(m.title, w + " title"); bil(m.lede, w + " lede");
    paras(m.narrative, w + " narrative", 8, 12);
    if (m.narrative && m.narrative[0]) { const n = words(m.narrative[0]); if (n < 750) Wn(w, "narrative is " + n + " English words (target 800–1,200)"); console.log("    " + w + ": " + n + " words EN, " + words(m.narrative[1] || []) + " TR"); }
    if (!Array.isArray(m.diary) || m.diary.length < 6 || m.diary.length > 12) Wn(w, "diary should have 6–12 entries (" + (m.diary || []).length + ")");
    (m.diary || []).forEach((d, i) => { if (!d.d) E(w + " diary " + (i + 1), "date missing"); bil(d.p, w + " diary " + (i + 1) + " place"); bil(d.e, w + " diary " + (i + 1) + " events"); if (d.r) bil(d.r, w + " diary " + (i + 1) + " remarks", true); });
    if (!m.ottoman) E(w, "ottoman box missing"); else { bil(m.ottoman.t, w + " ottoman title"); paras(m.ottoman.p, w + " ottoman", 2, 4); }
    if (!Array.isArray(m.voices) || m.voices.length < 2) Wn(w, "voices: 2–4 historians expected");
    (m.voices || []).forEach((v, i) => { if (!v.who || !v.work) E(w + " voice " + (i + 1), "who/work missing"); if (["quote", "para"].indexOf(v.k) < 0) E(w + " voice " + (i + 1), "k must be quote|para"); bil(v.q, w + " voice " + (i + 1)); });
    (m.myths || []).forEach((x, i) => { bil(x.m, w + " myth " + (i + 1)); bil(x.r, w + " record " + (i + 1)); if (["false", "legend", "disputed", "partly", "true"].indexOf(x.v) < 0) E(w + " myth " + (i + 1), "bad verdict"); });
    if (!Array.isArray(m.numbers) || m.numbers.length < 3) Wn(w, "numbers: 3–5 expected");
    (m.numbers || []).forEach((x, i) => { if (!x.v) E(w + " number " + (i + 1), "value missing"); bil(x.l, w + " number " + (i + 1)); });
    if (!Array.isArray(m.sources) || m.sources.length < 3) Wn(w, "sources: 4–8 expected");
  });
});
console.log("\n" + errors + " errors, " + warnings + " warnings");
process.exit(errors ? 1 : 0);
