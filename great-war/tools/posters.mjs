#!/usr/bin/env node
// Renders poster frames for the films: node tools/posters.mjs [id …]   (default: every film with a chapter)
// Writes assets/posters/<id>.jpg (960×402). Uses the static server on :8765 and headless Chromium.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(root, "data/films")).filter((f) => /^(\d{4}-\d\d|prologue|epilogue)\.json$/.test(f)).map((f) => f.slice(0, -5));
fs.mkdirSync(path.join(root, "assets/posters"), { recursive: true });
// PNG frames go to dist/ (not TMPDIR: Chromium keeps its sockets there and long paths break it)
const tmp = path.join(root, "dist", "posters-tmp");
fs.mkdirSync(tmp, { recursive: true });
for (const id of ids) {
  const film = JSON.parse(fs.readFileSync(path.join(root, "data/films", id + ".json"), "utf8"));
  let t = film.poster;
  if (t == null) { const d = film.shots.map((s) => s.dur || 6); t = d[0] + (d[1] || 6) * 0.5; }
  const png = path.join(tmp, id + ".png");
  try {
    execFileSync("node", [path.join(root, "tools/shot.mjs"), `http://localhost:8765/tools/qa/film.html?id=${id}&t=${t}&clean=1&w=960`, png, "960", "402", "window.done===true", "900000"], { stdio: "inherit" });
    execFileSync("python3", ["-c", `from PIL import Image; Image.open("${png}").convert("RGB").save("${path.join(root, "assets/posters", id + ".jpg")}", quality=84, optimize=True, progressive=True)`]);
    console.log("poster", id, "t=" + t);
  } catch (e) { console.log("FAILED", id, e.message); }
}
