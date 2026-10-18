#!/usr/bin/env node
// Builds the site's data bundles from data/months/*.json:
//   data/bundle/index.json   — chapter list with titles, taglines, leads, film titles/durations
//   data/bundle/<group>.json — full chapters grouped by year (prologue, 1914 … 1918, epilogue)
//   data/bundle/sources.json — every cited source, deduplicated, with the chapters citing it
//   data/bundle/figures.json — the historical figures named in the films, with where they appear
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyCasting, nameCards } from "../js/film/cast.js";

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
// The historical figures the films name on screen: one entry per person (a casting-directory
// figure is the same person in every film), with the films they appear in, the moment their
// name card shows and their office at the time.
const casting = JSON.parse(fs.readFileSync(path.join(filmsDir, "_casting.json"), "utf8"));
const figures = new Map();
// a film may rename a directory figure with the name of the day (Enver Bey, Mustafa Kemal Pasha)
// or borrow the look for someone else (Sir John French in Haig's): the same person shares a name
const TITLES = new Set(["sir", "pasha", "paşa", "bey", "general", "field", "marshal", "lord", "admiral", "count", "baron", "emperor", "king", "sultan", "colonel", "lt", "captain", "major", "mareşal", "prince", "the", "of"]);
// (regnal numbers count: Wilhelm I is not Wilhelm II)
const nameWords = (n) => String(n || "").toLowerCase().split(/[\s,.()-]+/).filter((w) => (w.length > 2 || /^[ivx]+$/.test(w)) && !TITLES.has(w) && !/\d/.test(w));
const samePerson = (a, b) => { const A = new Set(nameWords(a)); return nameWords(b).some((w) => A.has(w)); };
// a figure written into one film who is a directory figure at another age (Franz Joseph, 1848)
const sameName = (a, b) => { const A = nameWords(a).sort().join(" "), B = nameWords(b).sort().join(" "); return A && A === B; };
const dirByName = (n) => Object.keys(casting).find((k) => casting[k].roles && sameName(casting[k].name?.en, n));
for (const id of ORDER) {
  const ff = path.join(filmsDir, id + ".json");
  if (!fs.existsSync(ff)) continue;
  const raw = JSON.parse(fs.readFileSync(ff, "utf8"));
  const film = applyCasting(raw, casting);
  let t = 0;
  const starts = film.shots.map((s) => { const v = t; t += s.dur || 6; return v; });
  for (const c of nameCards(film)) {
    if (c.name) continue;   // group cards
    const src = raw.cast[c.id] || {};
    const who = film.cast[c.id];
    const ref = src.ref && casting[src.ref]?.roles && (!src.name || samePerson(src.name.en, casting[src.ref].name.en)) ? src.ref : !src.ref ? dirByName(who.name?.en) : null;
    const dir = ref ? casting[ref] : null;
    const key = dir ? ref : "x:" + (who.name?.en || c.id);
    if (!figures.has(key)) figures.set(key, { key, name: dir ? dir.name : who.name, aka: (dir ? dir.aka : who.aka) || null, major: !!dir, films: [] });
    const fig = figures.get(key);
    if (!fig.films.some((x) => x.id === id)) fig.films.push({ id, t: +(starts[c.shot] + c.t0).toFixed(1), role: c.role || who.role });
  }
}
// the figures the reader most likely looks for first, then by how many films they appear in
const FIRST = ["kemal", "ismet", "churchill", "lenin", "enver", "talat", "cemal", "wilhelm", "trotsky", "lloydgeorge", "clemenceau", "wilson"];
const figList = [...figures.values()].sort((a, b) => {
  const fa = FIRST.indexOf(a.key), fb = FIRST.indexOf(b.key);
  if (fa >= 0 || fb >= 0) return (fa < 0 ? 99 : fa) - (fb < 0 ? 99 : fb);
  return (b.major - a.major) || (b.films.length - a.films.length) || (a.name?.en || "").localeCompare(b.name?.en || "");
});
fs.writeFileSync(path.join(outDir, "figures.json"), JSON.stringify(figList));

const index = {
  built: new Date().toISOString().slice(0, 10),
  hero: fs.existsSync(path.join(root, "assets", "hero.jpg")) ? "assets/hero.jpg" : null,
  chapters,
  groups: Object.keys(groups),
  stats: {
    chapters: chapters.length, events: chapters.reduce((a, c) => a + c.eventCount, 0),
    sources: citedDistinct, bibliography: bib ? bib.works.length : 0, bibExtra, allSources: citedDistinct + bibExtra,
    films: chapters.filter((c) => c.film && !c.film.pending).length,
    figures: figList.length,
  },
};
fs.writeFileSync(path.join(outDir, "index.json"), JSON.stringify(index));
console.log(`chapters ${chapters.length}/${ORDER.length}; events ${index.stats.events}; sources ${citedDistinct}; bibliography ${index.stats.bibliography} (${bibExtra} not cited in chapters; ${index.stats.allSources} distinct works); films ${index.stats.films}; figures ${figList.length}`);
if (missing.length) console.log("missing:", missing.join(" "));
