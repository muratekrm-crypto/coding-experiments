// Shared exterior lighting: sun or moon, sky dome, fog, grade and rim settings.
import * as THREE from "../vendor/three.module.min.js";
import { skyFor } from "./sets.js";

// ---------------------------------------------------------------- shared lighting rig
export function lightRig(group, s, o = {}) {
  const time = s.time || "day";
  const weather = s.weather || "clear";
  const night = time === "night";
  const low = time === "dusk" || time === "dawn";
  const overcast = ["overcast", "rain", "snow", "fog", "storm"].includes(weather);
  const sunDir = new THREE.Vector3(...(s.sunDir || (night ? [-0.4, 0.55, -0.6] : low ? [time === "dusk" ? 0.8 : -0.8, 0.14, -0.6] : [0.55, 0.7, 0.45]))).normalize();
  const sunColor = night ? 0x8fa8e0 : low ? (time === "dusk" ? 0xffab70 : 0xffc090) : overcast ? 0xd8dce0 : 0xfff0d8;
  const sunPower = night ? (s.moon ?? 1.4) : overcast ? 1.6 : low ? 3.2 : (s.sun ?? 4.6);
  const sun = new THREE.DirectionalLight(sunColor, sunPower);
  const span = o.shadowSpan ?? 60;
  sun.position.copy(sunDir).multiplyScalar(150).add(new THREE.Vector3(...(o.center || [0, 0, 0])));
  sun.target.position.set(...(o.center || [0, 0, 0]));
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 10, far: 400 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  group.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(night ? 0x2a3656 : overcast ? 0x9aa0a8 : low ? 0x8a8480 : 0x9ab0c8, night ? 0x0a0a0c : 0x3a3024, night ? 0.35 : overcast ? 0.9 : 0.55);
  group.add(hemi);
  // moonDisc: false — a moonless night (the moonlight still lights the scene, no disc in the sky)
  const skyMesh = skyFor(time, weather, { sunDir: sunDir.toArray(), ...(s.moonDisc === false ? { moon: 0 } : {}) });
  group.add(skyMesh);
  const fogColor = new THREE.Color(night ? 0x0c1018 : low ? (time === "dusk" ? 0x4a403c : 0x6a6260) : overcast ? 0x8a8e92 : 0xa8aeb4);
  const density = s.fogDensity ?? (weather === "fog" ? 0.03 : overcast ? 0.012 : night ? 0.01 : 0.006);
  return {
    sun, hemi, sky: skyMesh,
    fog: new THREE.FogExp2(fogColor, density),
    grade: s.grade || (night ? "night" : low ? time : weather === "snow" ? "snow" : overcast ? "overcast" : "day"),
    rimDir: [-sunDir.x, 0.35, -sunDir.z],
    rimColor: night ? [0.5, 0.62, 0.95] : low ? [1.0, 0.72, 0.5] : [1.0, 0.95, 0.85],
    fogDensity: density, fogColor: fogColor.toArray(),
    fx: weather === "rain" || weather === "storm" ? [{ type: "rain" }] : weather === "snow" ? [{ type: "snow" }] : [],
  };
}
export function finish(group, rig, extra = {}) {
  return {
    group, fog: rig.fog, grade: rig.grade, rimDir: rig.rimDir, rimColor: rig.rimColor, rimAmt: 0.7,
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fogDensity },
    ...extra,
    // the set's own effects are added to the rig's weather; an effect type the set supplies
    // itself (e.g. its own snow) replaces the rig's default of that type
    fx: [...rig.fx.filter((f) => !(extra.fx || []).some((e) => e.type === f.type)), ...(extra.fx || [])],
  };
}
