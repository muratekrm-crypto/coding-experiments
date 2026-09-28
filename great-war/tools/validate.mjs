#!/usr/bin/env node
// Validates chapter JSON files in data/months/ against content/AUTHORING.md.
// Usage: node tools/validate.mjs <file.json> [...more]   (no args = all files)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const monthsDir = path.join(here, "..", "data", "months");

const FRONTS = new Set(["western", "eastern", "balkan", "italian", "caucasus", "gallipoli",
  "mesopotamia", "palestine", "arabia", "persia", "africa", "asia-pacific", "naval", "air",
  "diplomacy", "politics", "home-front", "revolution", "economy", "science-tech", "humanitarian"]);
const RELIABILITY = new Set(["documented", "memoir", "reported", "traditional"]);
const VERDICTS = new Set(["true", "false", "misleading", "disputed"]);
const TIMES = new Set(["dawn", "day", "dusk", "night"]);
const WEATHER = new Set(["clear", "rain", "snow", "fog", "storm", "heat", "overcast"]);
const SOURCE_TYPES = new Set(["book", "article", "web", "document"]);

const words = (s) => (typeof s === "string" ? s.trim().split(/\s+/).filter(Boolean).length : 0);

function check(file) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const warn = (m) => warnings.push(m);
  let d;
  try {
    d = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return { errors: [`invalid JSON: ${e.message}`], warnings };
  }

  const bi = (obj, where, min = 0, max = Infinity, required = true) => {
    if (obj == null) { if (required) err(`${where}: missing`); return; }
    if (typeof obj !== "object") { err(`${where}: must be {en, tr}`); return; }
    for (const lang of ["en", "tr"]) {
      const v = obj[lang];
      if (typeof v !== "string" || !v.trim()) { err(`${where}.${lang}: missing or empty`); continue; }
      const n = words(v);
      if (n < min) warn(`${where}.${lang}: ${n} words (target ≥ ${min})`);
      if (n > max) warn(`${where}.${lang}: ${n} words (target ≤ ${max})`);
      if (/\b(TODO|TBD|lorem)\b/i.test(v)) err(`${where}.${lang}: placeholder text`);
    }
    if (obj.en && obj.tr && obj.en.trim() === obj.tr.trim() && words(obj.en) > 3)
      warn(`${where}: en and tr are identical`);
  };
  const arr = (a, where, min, max) => {
    if (!Array.isArray(a)) { err(`${where}: must be an array`); return []; }
    if (a.length < min) warn(`${where}: ${a.length} items (target ≥ ${min})`);
    if (a.length > max) warn(`${where}: ${a.length} items (target ≤ ${max})`);
    return a;
  };
  const dateOk = (s) => /^\d{4}(-\d{2}(-\d{2})?)?(\/\d{4}(-\d{2}(-\d{2})?)?)?$/.test(s);

  const expectedId = path.basename(file, ".json");
  if (d.id !== expectedId) err(`id "${d.id}" must equal file name "${expectedId}"`);
  const isMonth = /^\d{4}-\d{2}$/.test(d.id);

  bi(d.title, "title", 1, 8);
  bi(d.tagline, "tagline", 5, 30);
  bi(d.lead, "lead", 110, 190);
  bi(d.context, "context", 60, 150);

  arr(d.events, "events", 9, 18).forEach((e, i) => {
    const w = `events[${i}]`;
    if (typeof e.date !== "string" || !dateOk(e.date)) err(`${w}.date: bad format "${e.date}"`);
    else if (isMonth && !e.date.startsWith(d.id) && !e.date.includes("/" + d.id))
      warn(`${w}.date ${e.date} lies outside ${d.id}`);
    if (e.time != null && !/^\d{2}:\d{2}$/.test(e.time)) err(`${w}.time: use HH:MM`);
    bi(e.place, `${w}.place`, 1, 12);
    if (!FRONTS.has(e.front)) err(`${w}.front: "${e.front}" not allowed`);
    if (![1, 2, 3].includes(e.importance)) err(`${w}.importance: 1, 2 or 3`);
    bi(e.title, `${w}.title`, 2, 16);
    bi(e.body, `${w}.body`, 70, 220);
  });
  if (Array.isArray(d.events)) {
    const ds = d.events.map((e) => (e.date || "").slice(0, 10));
    for (let i = 1; i < ds.length; i++) if (ds[i] < ds[i - 1]) warn(`events not chronological at [${i}] (${ds[i - 1]} → ${ds[i]})`);
  }

  arr(d.fronts, "fronts", 4, 10).forEach((f, i) => {
    if (!FRONTS.has(f.front)) err(`fronts[${i}].front: "${f.front}" not allowed`);
    bi(f.text, `fronts[${i}].text`, 25, 80);
  });

  if (!d.ottoman) err("ottoman: missing");
  else { bi(d.ottoman.title, "ottoman.title", 2, 12); bi(d.ottoman.body, "ottoman.body", 170, 400); }

  arr(d.voices ?? [], "voices", 0, 4).forEach((v, i) => {
    if (!v.historian) err(`voices[${i}].historian missing`);
    bi(v.text, `voices[${i}].text`, 20, 140);
    if (!v.source || String(v.source).length < 8) err(`voices[${i}].source missing: voices must be sourced`);
  });

  arr(d.historians, "historians", 2, 5).forEach((h, i) => {
    if (!h.historian) err(`historians[${i}].historian missing`);
    if (!h.work) err(`historians[${i}].work missing`);
    bi(h.text, `historians[${i}].text`, 40, 120);
  });

  arr(d.numbers, "numbers", 3, 9).forEach((n, i) => {
    bi(n.label, `numbers[${i}].label`, 1, 20);
    bi(n.value, `numbers[${i}].value`, 1, 20);
    if (n.note) bi(n.note, `numbers[${i}].note`, 0, 60);
  });

  arr(d.quotes, "quotes", 2, 7).forEach((q, i) => {
    bi(q.speaker, `quotes[${i}].speaker`, 1, 20);
    bi(q.text, `quotes[${i}].text`, 3, 120);
    if (!q.source) err(`quotes[${i}].source missing`);
    if (!RELIABILITY.has(q.reliability)) err(`quotes[${i}].reliability: "${q.reliability}" not allowed`);
    if (q.date && !dateOk(q.date)) err(`quotes[${i}].date bad format`);
  });

  arr(d.factcheck, "factcheck", 1, 5).forEach((f, i) => {
    bi(f.claim, `factcheck[${i}].claim`, 3, 45);
    if (!VERDICTS.has(f.verdict)) err(`factcheck[${i}].verdict: "${f.verdict}" not allowed`);
    bi(f.explanation, `factcheck[${i}].explanation`, 35, 130);
  });

  arr(d.people, "people", 5, 14).forEach((p, i) => {
    bi(p.name, `people[${i}].name`, 1, 8);
    bi(p.role, `people[${i}].role`, 2, 26);
  });

  arr(d.glossary, "glossary", 2, 7).forEach((g, i) => {
    bi(g.term, `glossary[${i}].term`, 1, 8);
    bi(g.definition, `glossary[${i}].definition`, 6, 60);
  });

  arr(d.sources, "sources", 10, 60).forEach((s, i) => {
    if (!SOURCE_TYPES.has(s.type)) err(`sources[${i}].type: "${s.type}" not allowed`);
    if (!s.title) err(`sources[${i}].title missing`);
    if (s.type === "web" && !/^https?:\/\//.test(s.url || "")) err(`sources[${i}].url missing for web source`);
    if (s.type === "book" && !s.author) err(`sources[${i}].author missing for book`);
  });

  const f = d.film;
  if (!f) err("film: missing");
  else {
    bi(f.title, "film.title", 1, 7);
    bi(f.logline, "film.logline", 6, 40);
    if (!f.focus) err("film.focus missing");
    let lines = 0;
    arr(f.scenes, "film.scenes", 4, 8).forEach((s, i) => {
      const w = `film.scenes[${i}]`;
      if (!s.id) err(`${w}.id missing`);
      if (!s.setting) err(`${w}.setting missing`);
      bi(s.place, `${w}.place`, 1, 10);
      if (s.date && !dateOk(s.date)) err(`${w}.date bad format`);
      if (!TIMES.has(s.time)) err(`${w}.time: "${s.time}" not allowed`);
      if (!WEATHER.has(s.weather)) err(`${w}.weather: "${s.weather}" not allowed`);
      if (!s.visual || words(s.visual) < 25) warn(`${w}.visual: describe the shot in 3–6 sentences`);
      const cast = new Set((s.cast || []).map((c) => c.id));
      (s.cast || []).forEach((c, j) => { if (!c.id || !c.name || !c.look) err(`${w}.cast[${j}] needs id, name, look`); });
      arr(s.lines, `${w}.lines`, 1, 6).forEach((l, j) => {
        lines++;
        const lw = `${w}.lines[${j}]`;
        if (!l.who) err(`${lw}.who missing`);
        else if (l.who !== "narrator" && l.who !== "caption" && !cast.has(l.who)) err(`${lw}.who "${l.who}" is not in this scene's cast`);
        for (const lang of ["en", "tr"]) {
          if (!l[lang]) err(`${lw}.${lang} missing`);
          else if (words(l[lang]) > 34) warn(`${lw}.${lang}: ${words(l[lang])} words (subtitle target ≤ 30)`);
        }
        if (l.who !== "narrator" && l.who !== "caption") {
          if (!l.source) err(`${lw}: character lines need a source`);
          if (!RELIABILITY.has(l.reliability)) err(`${lw}.reliability: "${l.reliability}" not allowed`);
        }
      });
    });
    if (lines < 8) warn(`film: only ${lines} subtitle lines (target 10–22)`);
  }
  return { errors, warnings };
}

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync(monthsDir).filter((f) => f.endsWith(".json")).sort().map((f) => path.join(monthsDir, f));

let bad = 0;
for (const file of files) {
  const { errors, warnings } = check(file);
  const name = path.basename(file);
  if (!errors.length && !warnings.length) { console.log(`✔ ${name}`); continue; }
  if (errors.length) bad++;
  console.log(`${errors.length ? "✘" : "•"} ${name}: ${errors.length} error(s), ${warnings.length} warning(s)`);
  for (const e of errors) console.log(`   ERROR  ${e}`);
  for (const w of warnings) console.log(`   warn   ${w}`);
}
process.exit(bad ? 1 : 0);
