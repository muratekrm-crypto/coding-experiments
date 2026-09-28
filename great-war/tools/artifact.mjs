#!/usr/bin/env node
// Prepares the site for publishing as a claude.ai Artifact:
//   dist/artifact.html  – the page content (the host adds doctype/html/head/body)
//   dist/files.json     – the supporting files to publish, as paths relative to great-war/
// Usage: node tools/artifact.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const pick = (re) => (html.match(re) || [])[0] || "";
const title = pick(/<title>[\s\S]*?<\/title>/);
const desc = pick(/<meta name="description"[^>]*>/);
const links = html.match(/<link rel="stylesheet"[^>]*>/g) || [];
const body = (html.match(/<body>([\s\S]*)<\/body>/) || [])[1] || "";
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist/artifact.html"), [title, desc, ...links, body.trim(), ""].join("\n"));

const list = [];
const walk = (dir, filter) => {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) return;
  for (const f of fs.readdirSync(abs)) {
    const rel = path.join(dir, f);
    const st = fs.statSync(path.join(root, rel));
    if (st.isDirectory()) walk(rel, filter);
    else if (!filter || filter(rel)) list.push(rel);
  }
};
walk("css");
walk("assets/fonts");
walk("assets/posters", (f) => f.endsWith(".jpg"));
if (fs.existsSync(path.join(root, "assets/hero.jpg"))) list.push("assets/hero.jpg");
walk("js", (f) => f.endsWith(".js"));
walk("data/bundle", (f) => f.endsWith(".json"));
walk("data/geo", (f) => f.endsWith(".json"));
walk("data/films", (f) => /\/(\d{4}-\d\d|prologue|epilogue|_casting)\.json$/.test(f));
list.push("data/research/turkish-scholars.json");
const size = list.reduce((a, f) => a + fs.statSync(path.join(root, f)).size, 0);
fs.writeFileSync(path.join(root, "dist/files.json"), JSON.stringify(list, null, 1));
console.log(`page: dist/artifact.html (${fs.statSync(path.join(root, "dist/artifact.html")).size} bytes)`);
console.log(`files: ${list.length}, ${(size / 1e6).toFixed(1)} MB → dist/files.json`);
