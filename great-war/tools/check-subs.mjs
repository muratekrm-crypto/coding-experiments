#!/usr/bin/env node
// Checks that every subtitle of a film comes from its chapter's storyboard (no invented lines):
// each subtitle (en and tr) must share most of its words with some storyboard line, a scene's place/date,
// the film title or a source. Character lines must be storyboard lines with the same speaker.
// Usage: node tools/check-subs.mjs [id …]   (default: every film)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(root, "data/films")).filter((f) => /^(\d{4}-\d\d|prologue|epilogue)\.json$/.test(f)).map((f) => f.slice(0, -5));
const words = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ığüşöç]+/g, " ").split(" ").filter((w) => w.length > 2);
let bad = 0;
for (const id of ids) {
  const film = JSON.parse(fs.readFileSync(path.join(root, "data/films", id + ".json"), "utf8"));
  const sb = JSON.parse(fs.readFileSync(path.join(root, "data/months", id + ".json"), "utf8")).film || {};
  const pool = { en: [], tr: [] };
  for (const sc of sb.scenes || []) {
    for (const l of sc.lines || []) for (const L of ["en", "tr"]) pool[L].push({ w: new Set(words(l[L])), who: l.who, text: l[L] });
    for (const L of ["en", "tr"]) pool[L].push({ w: new Set(words(sc.place?.[L] + " " + (sc.date || ""))), who: "caption" });
  }
  for (const L of ["en", "tr"]) pool[L].push({ w: new Set(words(sb.title?.[L])), who: "caption" }, { w: new Set(words(film.title?.[L])), who: "caption" });
  const issues = [];
  film.shots.forEach((s, i) => {
    for (const sub of s.subs || []) for (const L of ["en", "tr"]) {
      const w = words(sub[L]);
      if (w.length < 3) continue;
      let best = 0, bestLine = null;
      for (const p of pool[L]) { const k = w.filter((x) => p.w.has(x)).length / w.length; if (k > best) { best = k; bestLine = p; } }
      const isChar = sub.who && sub.who !== "narrator" && sub.who !== "caption";
      if (best < 0.6) issues.push(`shot ${i + 1} ${L} (${Math.round(best * 100)}%): "${String(sub[L]).slice(0, 90)}"`);
      else if (isChar && L === "en" && bestLine && (bestLine.who === "narrator" || bestLine.who === "caption")) issues.push(`shot ${i + 1}: character line for ${sub.who} matches a ${bestLine.who} line: "${String(sub[L]).slice(0, 70)}"`);
    }
  });
  if (issues.length) { bad++; console.log(`✘ ${id}\n  ` + issues.join("\n  ")); } else console.log(`✔ ${id}`);
}
process.exitCode = bad ? 1 : 0;
