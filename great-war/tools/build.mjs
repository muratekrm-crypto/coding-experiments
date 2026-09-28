#!/usr/bin/env node
// Builds the site's data bundles from data/months/*.json:
//   data/bundle/index.json   — chapter list with titles, taglines, leads, film titles/durations
//   data/bundle/<group>.json — full chapters grouped by year (prologue, 1914 … 1918, epilogue)
//   data/bundle/sources.json — every cited source, deduplicated, with the chapters citing it
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const monthsDir = path.join(root, "data", "months");
const filmsDir = path.join(root, "data", "films");
const outDir = path.join(root, "data", "bundle");
fs.mkdirSync(outDir, { recursive: true });

const ORDER = ["prologue"];
for (let y = 1914; y <= 1918; y++) for (let m = 1; m <= 12; m++) {
  const id = `${y}-${String(m).padStart(2, "0")}`;
  if (y === 1914 && m < 6) continue;
  if (y === 1918 && m > 11) continue;
  ORDER.push(id);
}
ORDER.push("epilogue");

// The war's turning points, marked on the calendar.
const KEY = new Set(["1914-06", "1914-07", "1914-08", "1914-09", "1914-11", "1915-03", "1915-04", "1916-02", "1916-07", "1917-03", "1917-04", "1917-11", "1918-03", "1918-08", "1918-10", "1918-11"]);
const groupOf = (id) => (id === "prologue" || id === "epilogue" ? id : id.slice(0, 4));
const chapters = [];
const groups = {};
const sourceMap = new Map();
const missing = [];

for (const id of ORDER) {
  const file = path.join(monthsDir, id + ".json");
  if (!fs.existsSync(file)) { missing.push(id); continue; }
  let d;
  try { d = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { console.error("invalid", id, e.message); missing.push(id); continue; }
  const filmFile = path.join(filmsDir, id + ".json");
  let filmMeta = null;
  if (fs.existsSync(filmFile)) {
    const f = JSON.parse(fs.readFileSync(filmFile, "utf8"));
    const dur = (f.shots || []).reduce((a, s) => a + (s.dur || 6), 0);
    filmMeta = { title: f.title || d.film?.title, duration: Math.round(dur), poster: fs.existsSync(path.join(root, "assets", "posters", id + ".jpg")) ? `assets/posters/${id}.jpg` : null };
  }
  const entry = {
    id, group: groupOf(id), title: d.title, tagline: d.tagline, lead: d.lead,
    eventCount: (d.events || []).length, turning: (d.events || []).filter((e) => e.importance === 3).length, key: KEY.has(id),
    film: filmMeta || (d.film ? { title: d.film.title, duration: null, poster: null, pending: true } : null),
  };
  chapters.push(entry);
  (groups[entry.group] ||= []).push({ ...d, filmMeta: entry.film });
  for (const s of d.sources || []) {
    const key = [(s.author || s.site || "").trim().toLowerCase(), (s.title || "").trim().toLowerCase(), (s.url || "").trim()].join("|");
    if (!sourceMap.has(key)) sourceMap.set(key, { ...s, chapters: [] });
    const rec = sourceMap.get(key);
    if (!rec.chapters.includes(id)) rec.chapters.push(id);
  }
}

for (const [g, list] of Object.entries(groups)) fs.writeFileSync(path.join(outDir, g + ".json"), JSON.stringify(list));
const sources = [...sourceMap.values()].sort((a, b) => (a.author || a.site || a.title || "").localeCompare(b.author || b.site || b.title || ""));
fs.writeFileSync(path.join(outDir, "sources.json"), JSON.stringify(sources));
let bib = null;
const bibFile = path.join(root, "data", "research", "bibliography.json");
if (fs.existsSync(bibFile)) { try { bib = JSON.parse(fs.readFileSync(bibFile, "utf8")); } catch { bib = null; } }
if (bib) fs.writeFileSync(path.join(outDir, "bibliography.json"), JSON.stringify(bib));
// distinct works overall: the cited sources plus bibliography works not cited in any chapter
const norm = (x) => String(x || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
const seen = new Set(sources.map((s) => norm(s.author || s.site) + "|" + norm(s.title)));
const citedDistinct = seen.size;   // the same work cited with slightly different spelling counts once
const bibExtra = bib ? bib.works.filter((w) => !seen.has(norm(w.author) + "|" + norm(w.title))).length : 0;
const index = {
  built: new Date().toISOString().slice(0, 10),
  hero: fs.existsSync(path.join(root, "assets", "hero.jpg")) ? "assets/hero.jpg" : null,
  chapters,
  groups: Object.keys(groups),
  stats: {
    chapters: chapters.length, events: chapters.reduce((a, c) => a + c.eventCount, 0),
    sources: citedDistinct, bibliography: bib ? bib.works.length : 0, bibExtra, allSources: citedDistinct + bibExtra,
    films: chapters.filter((c) => c.film && !c.film.pending).length,
  },
};
fs.writeFileSync(path.join(outDir, "index.json"), JSON.stringify(index));
console.log(`chapters ${chapters.length}/${ORDER.length}; events ${index.stats.events}; sources ${citedDistinct}; bibliography ${index.stats.bibliography} (${bibExtra} not cited in chapters; ${index.stats.allSources} distinct works); films ${index.stats.films}`);
if (missing.length) console.log("missing:", missing.join(" "));
