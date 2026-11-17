// Copies Cesium runtime assets and the generated POI file into public/ (git-ignored).
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cesiumBuild = resolve(root, "node_modules/cesium/Build/Cesium");
const out = resolve(root, "public/cesium");

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const dir of ["Workers", "Assets", "ThirdParty", "Widgets"]) {
  cpSync(resolve(cesiumBuild, dir), resolve(out, dir), { recursive: true });
}

mkdirSync(resolve(root, "public/data"), { recursive: true });
cpSync(
  resolve(root, "../../data/poi/istanbul_pois.json"),
  resolve(root, "public/data/istanbul_pois.json"),
);
console.log("synced Cesium assets and POI data into public/");
