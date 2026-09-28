#!/usr/bin/env node
// Validates a film script: node tools/validate-film.mjs data/films/<id>.json [more files…]
// Checks structure, known set/prop/fx/pose/camera types, subtitle timing and reading speed,
// sourced character lines, and total length. Exit code 1 if any file has errors.
import fs from "node:fs";
import path from "node:path";

globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }) };
const film = await import("../js/film/director.js");
const { SETS } = await import("../js/film/sets.js");
const { PROPS } = await import("../js/film/props.js");
const { FX } = await import("../js/film/fx.js");
const { POSES } = await import("../js/film/figures.js");
void film;

const CAMS = new Set(["ecu", "closeup", "medium", "cowboy", "full", "wide", "vista", "ots", "two", "keys"]);
const MOVES = new Set(["static", "push", "pull", "orbit", "drift", "rise", "descend", "truck", "pan", "zoom"]);
const TRANS = new Set(["cut", "fade", "flash", "redflash", "dissolve"]);
const WHO_SPECIAL = new Set(["narrator", "caption"]);

function check(file) {
  const errors = [], warns = [];
  const E = (m) => errors.push(m), Wn = (m) => warns.push(m);
  let f;
  try { f = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return { errors: ["invalid JSON: " + e.message], warns }; }
  const bi = (o, where) => { if (!o || typeof o !== "object" || typeof o.en !== "string" || typeof o.tr !== "string" || !o.en.trim() || !o.tr.trim()) E(`${where}: needs {en, tr}`); };
  if (!f.id) E("id missing");
  if (f.id && path.basename(file, ".json") !== f.id) E(`id "${f.id}" does not match file name`);
  bi(f.title, "title");
  const casting = JSON.parse(fs.readFileSync(new URL("../data/films/_casting.json", import.meta.url), "utf8"));
  const cast = {};
  for (const [id, c] of Object.entries(f.cast || {})) {
    if (c && c.ref) { if (!casting[c.ref]) E(`cast.${id}: unknown ref "${c.ref}"`); cast[id] = { ...(casting[c.ref] || {}), ...c }; }
    else cast[id] = c;
  }
  for (const [id, c] of Object.entries(cast)) bi(c.name, `cast.${id}.name`);
  if (!Array.isArray(f.shots) || !f.shots.length) { E("shots missing"); return { errors, warns }; }
  let total = 0;
  const quoted = [];
  f.shots.forEach((s, i) => {
    const at = `shot ${i + 1}`;
    const dur = s.dur ?? 6;
    total += dur;
    if (dur < 1.5 || dur > 14) Wn(`${at}: dur ${dur}s is unusual (1.5–14)`);
    const st = s.set?.type || "void";
    if (!SETS[st]) E(`${at}: unknown set type "${st}"`);
    const ids = new Set();
    for (const a of s.actors || []) {
      if (!a.id) { E(`${at}: actor without id`); continue; }
      ids.add(a.id);
      const castId = a.as || a.id;
      if (!cast[castId] && !a.look) E(`${at}: actor "${a.id}" not in cast (use "as" or add to cast)`);
      const poses = [a.pose, ...(a.acts || []).map((x) => x.pose)].filter(Boolean);
      for (const p of poses) if (typeof p === "string" && !POSES[p]) E(`${at}: unknown pose "${p}"`);
      for (const x of a.acts || []) if (typeof x.t !== "number") E(`${at}: act without numeric t for "${a.id}"`); else if (x.t > dur) Wn(`${at}: act at t=${x.t} after the shot ends`);
    }
    for (const p of s.props || []) { if (!PROPS[p.type]) E(`${at}: unknown prop type "${p.type}"`); if (p.id) ids.add(p.id); }
    for (const x of s.fx || []) if (!FX[x.type]) E(`${at}: unknown fx type "${x.type}"`);
    const cam = s.cam || {};
    if (!CAMS.has(cam.type)) E(`${at}: camera type "${cam.type}" (use ${[...CAMS].join(", ")})`);
    if (cam.type === "keys") { if (!Array.isArray(cam.keys) || cam.keys.length < 1) E(`${at}: keys camera needs keys`); }
    else if (cam.on && !ids.has(cam.on) && !(typeof cam.on === "string" && ["center", "window", "street", "map"].includes(cam.on))) Wn(`${at}: camera "on" = "${cam.on}" is not an actor/prop in this shot (ok only if it is a set anchor)`);
    if (cam.move && !MOVES.has(cam.move)) E(`${at}: camera move "${cam.move}"`);
    if (s.in && !TRANS.has(s.in)) E(`${at}: transition in "${s.in}"`);
    if (s.out && !TRANS.has(s.out)) E(`${at}: transition out "${s.out}"`);
    if (s.title) { bi(s.title, `${at} title`); if (s.title.sub) bi(s.title.sub, `${at} title.sub`); }
    for (const [k, sub] of (s.subs || []).entries()) {
      const w = `${at} sub ${k + 1}`;
      bi(sub, w);
      if (typeof sub.t !== "number" || typeof sub.d !== "number") { E(`${w}: needs numeric t and d`); continue; }
      if (sub.t < 0 || sub.t + sub.d > dur + 0.05) E(`${w}: runs outside the shot (t ${sub.t} + d ${sub.d} > dur ${dur})`);
      if (sub.d < 1.4) Wn(`${w}: only ${sub.d}s on screen`);
      for (const lang of ["en", "tr"]) {
        const n = (sub[lang] || "").length;
        const cps = n / Math.max(0.1, sub.d);
        if (cps > 19) Wn(`${w}: ${lang} reads at ${cps.toFixed(1)} chars/s (aim ≤ 17): lengthen d or split`);
        if (n > 150) Wn(`${w}: ${lang} is ${n} chars (split it)`);
      }
      if (sub.src) quoted.push(sub.src);   // document captions with a source are credited too
      if (!sub.who || WHO_SPECIAL.has(sub.who)) continue;
      if (!cast[sub.who]) E(`${w}: speaker "${sub.who}" not in cast`);
      if (!sub.src) E(`${w}: a character line needs "src" (the documented source of the words)`);
    }
  });
  if (total < 50 || total > 120) Wn(`total length ${total.toFixed(1)}s (aim 60–100s)`);
  const srcs = new Set((f.sources || []).map((x) => (typeof x === "string" ? x : x.en)));
  for (const q of quoted) if (![...srcs].some((s) => s.includes(q) || q.includes(s))) Wn(`quoted source not listed in film.sources: ${q.slice(0, 80)}`);
  return { errors, warns, total };
}

let bad = 0;
for (const file of process.argv.slice(2)) {
  const r = check(file);
  const name = path.basename(file);
  if (r.errors.length) { bad++; console.log(`✘ ${name}`); for (const e of r.errors) console.log("  error:", e); }
  else console.log(`✔ ${name}${r.total ? ` (${r.total.toFixed(1)}s)` : ""}`);
  for (const w of r.warns) console.log("  warn:", w);
}
process.exit(bad ? 1 : 0);
