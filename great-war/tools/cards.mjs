#!/usr/bin/env node
// Lists the name cards each film shows (shot, time, name, role) and the historical figures who
// appear without one. Usage: node tools/cards.mjs [id …] [--tr]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyCasting, nameCards } from "../js/film/cast.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const L = args.includes("--tr") ? "tr" : "en";
const ids = args.filter((a) => !a.startsWith("--"));
const all = fs.readdirSync(path.join(root, "data/films")).filter((f) => /^(\d{4}-\d\d|prologue|epilogue)\.json$/.test(f)).map((f) => f.slice(0, -5)).sort();
const dir = JSON.parse(fs.readFileSync(path.join(root, "data/films/_casting.json"), "utf8"));
let total = 0;
for (const id of ids.length ? ids : all) {
  const film = applyCasting(JSON.parse(fs.readFileSync(path.join(root, "data/films", id + ".json"), "utf8")), dir);
  const cards = nameCards(film);
  total += cards.length;
  const starts = [];
  let t = 0;
  for (const s of film.shots) { starts.push(t); t += s.dur || 6; }
  console.log(`${id}`);
  for (const c of cards) {
    const who = film.cast[c.id];
    const role = c.role || who.role;
    const name = c.name || who.name;
    console.log(`  shot ${String(c.shot + 1).padStart(2)}  ${(starts[c.shot] + c.t0).toFixed(1).padStart(5)}–${(starts[c.shot] + c.t1).toFixed(1).padEnd(5)}  ${name?.[L] ?? c.id} — ${role?.[L] ?? ""}${who.aka && !c.name ? ` (${who.aka[L]})` : ""}`);
  }
  // figures with a role who act in the film but get no card
  const shown = new Set(cards.map((c) => c.id));
  const acting = new Set(film.shots.flatMap((s) => (s.actors || []).filter((a) => !a.as).map((a) => a.id)));
  const missed = [...acting].filter((a) => film.cast[a]?.role && film.cast[a].card !== false && !shown.has(a));
  if (missed.length) console.log(`  ✘ no card: ${missed.join(", ")}`);
}
console.log(`${total} name cards`);
