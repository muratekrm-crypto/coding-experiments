import * as Cesium from "cesium";
import { PathFollower, stepDrone, type DroneInput, type DroneState } from "../core/drone";
import { FixedStepClock } from "../core/fixedStep";
import { stepGeodetic, type Geodetic } from "../core/geodesy";
import { trtToUtcMs, utcToTrtParts } from "../core/time";
import { DEG_TO_RAD, FT_TO_M, KT_TO_MPS, RAD_TO_DEG } from "../core/units";
import { loadWorld, type World } from "./world";

interface Poi {
  id: string;
  name: string;
  tier: string;
  category: string;
  lat_deg: number;
  lon_deg: number;
  icao: string | null;
}

declare global {
  interface Window {
    __spike?: { ready: boolean; provider: string; bench?: BenchResult };
  }
}

interface BenchResult {
  provider: string;
  route: string[];
  speedKt: number;
  heightFtEllipsoidal: number;
  durationS: number;
  frames: number;
  fpsAvg: number;
  frameMsP50: number;
  frameMsP95: number;
  frameMsP99: number;
  maxPendingTiles: number;
  framesWithPendingTiles: number;
  viewport: { w: number; h: number; dpr: number };
  userAgent: string;
}

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);

const viewer = new Cesium.Viewer("view", {
  baseLayerPicker: false,
  geocoder: false,
  homeButton: false,
  sceneModePicker: false,
  navigationHelpButton: false,
  animation: false,
  timeline: false,
  fullscreenButton: false,
  infoBox: false,
  selectionIndicator: false,
  // No default ion imagery: providers are chosen explicitly in world.ts.
  baseLayer: false,
  requestRenderMode: false,
});
const scene = viewer.scene;
scene.globe.enableLighting = true;
scene.globe.baseColor = Cesium.Color.fromCssColorString("#0b1620");
scene.screenSpaceCameraController.enableInputs = false; // The sim core owns the camera.
viewer.clock.shouldAnimate = true;

// --- state -------------------------------------------------------------------------
let drone: DroneState = { latRad: 41.02 * DEG_TO_RAD, lonRad: 29.0 * DEG_TO_RAD, hM: 1500, headingRad: 0, pitchRad: -0.5 };
const clock = new FixedStepClock();
const keys = new Set<string>();
let dragYaw = 0;
let dragPitch = 0;
let pendingTiles = 0;
let follower: PathFollower | undefined;
let benchFrames: number[] = [];
let benchPendingMax = 0;
let benchPendingFrames = 0;
let benchRoute: string[] = [];
let world: World = { provider: "osm-raster-ellipsoid" };
let pois: Poi[] = [];

// --- input -------------------------------------------------------------------------
addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).tagName === "INPUT" || (e.target as HTMLElement).tagName === "SELECT") return;
  keys.add(e.code);
  if (e.code.startsWith("Arrow")) e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
viewer.canvas.addEventListener("pointermove", (e) => {
  if (e.buttons & 1) {
    dragYaw += e.movementX * 0.003;
    dragPitch -= e.movementY * 0.003;
  }
});

function readInput(): DroneInput {
  const axis = (pos: string, neg: string) => (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0);
  const boost = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 4 : 1;
  return {
    forward: axis("KeyW", "KeyS"),
    right: axis("KeyD", "KeyA"),
    up: axis("KeyE", "KeyQ"),
    yawRate: axis("ArrowRight", "ArrowLeft") * 0.9,
    pitchRate: axis("ArrowUp", "ArrowDown") * 0.6,
    speedMps: Number($<HTMLSelectElement>("speed").value) * KT_TO_MPS * boost,
  };
}

// --- time (TRT, UTC+3) -------------------------------------------------------------
const dateEl = $<HTMLInputElement>("date");
const timeEl = $<HTMLInputElement>("time");
const liveEl = $<HTMLButtonElement>("live");
let live = true;

function setSimTime(utcMs: number): void {
  viewer.clock.currentTime = Cesium.JulianDate.fromDate(new Date(utcMs));
}
function simUtcMs(): number {
  return Cesium.JulianDate.toDate(viewer.clock.currentTime).getTime();
}
function applyManualTime(): void {
  live = false;
  liveEl.classList.remove("on");
  setSimTime(trtToUtcMs(dateEl.value, Number(timeEl.value)));
}
dateEl.addEventListener("change", applyManualTime);
timeEl.addEventListener("input", applyManualTime);
liveEl.addEventListener("click", () => {
  live = true;
  liveEl.classList.add("on");
  setSimTime(Date.now());
});
liveEl.classList.add("on");

function syncTimeUi(): void {
  const { date, time } = utcToTrtParts(simUtcMs());
  if (document.activeElement !== dateEl) dateEl.value = date;
  if (document.activeElement !== timeEl) {
    const [h, m] = time.split(":").map(Number) as [number, number];
    timeEl.value = String(h * 60 + m);
  }
  $("timeOut").textContent = `${time} TRT (UTC+3)`;
}

// --- POIs --------------------------------------------------------------------------
function poiGeodetic(p: Poi): Geodetic {
  return { latRad: p.lat_deg * DEG_TO_RAD, lonRad: p.lon_deg * DEG_TO_RAD, hM: 0 };
}

function teleport(p: Poi): void {
  follower = undefined;
  // Stand off 1.5 km south at 800 m (ellipsoidal), looking north and down at the POI.
  const g = stepGeodetic(poiGeodetic(p), 0, -1500, 0, 1);
  drone = { ...g, hM: 800, headingRad: 0, pitchRad: -Math.atan2(800, 1500) };
}

async function loadPois(): Promise<void> {
  const res = await fetch("./data/istanbul_pois.json");
  const json = (await res.json()) as { pois: Poi[] };
  pois = json.pois;
  const sel = $<HTMLSelectElement>("poi");
  sel.append(new Option("— choose —", ""));
  for (const p of pois) {
    sel.append(new Option(`${p.icao ? p.icao + " · " : ""}${p.name}`, p.id));
    viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(p.lon_deg, p.lat_deg, 0),
      point: { pixelSize: 6, color: Cesium.Color.ORANGE, outlineColor: Cesium.Color.BLACK, outlineWidth: 1,
        disableDepthTestDistance: Number.POSITIVE_INFINITY },
      label: { text: p.icao ?? p.name, font: "12px sans-serif", pixelOffset: new Cesium.Cartesian2(0, -14),
        fillColor: Cesium.Color.WHITE, outlineColor: Cesium.Color.BLACK, outlineWidth: 3,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 40000),
        disableDepthTestDistance: Number.POSITIVE_INFINITY },
    });
  }
  sel.addEventListener("change", () => {
    const p = pois.find((x) => x.id === sel.value);
    if (p) teleport(p);
    sel.blur();
  });
}

// --- benchmark: §3.10 scripted flythrough (250 kt, 500 ft, along the Bosphorus) -----
const BENCH_ROUTE = ["maidens_tower", "bridge_15_july", "bridge_fsm", "bridge_yss"];
const BENCH_SPEED_KT = 250;
const BENCH_HEIGHT_FT = 500; // Above the ELLIPSOID until the geoid model lands (P1-GEO-03).

function startBench(): void {
  // ?legs=N shortens the route (smoke tests on slow software renderers).
  const legs = Number(params.get("legs")) || BENCH_ROUTE.length - 1;
  const wps = BENCH_ROUTE.slice(0, legs + 1).map((id) => pois.find((p) => p.id === id)).filter((p): p is Poi => !!p);
  if (wps.length < 2) return;
  benchRoute = wps.map((p) => p.id);
  follower = new PathFollower(wps.map(poiGeodetic), BENCH_SPEED_KT * KT_TO_MPS);
  drone = { ...follower.start(BENCH_HEIGHT_FT * FT_TO_M), pitchRad: -0.12 };
  benchFrames = [];
  benchPendingMax = 0;
  benchPendingFrames = 0;
  $("bench").classList.add("on");
}

function finishBench(): void {
  const sorted = [...benchFrames].sort((a, b) => a - b);
  const pct = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
  const total = benchFrames.reduce((a, b) => a + b, 0);
  const result: BenchResult = {
    provider: world.provider,
    route: benchRoute,
    speedKt: BENCH_SPEED_KT,
    heightFtEllipsoidal: BENCH_HEIGHT_FT,
    durationS: total / 1000,
    frames: benchFrames.length,
    fpsAvg: benchFrames.length / (total / 1000),
    frameMsP50: pct(0.5),
    frameMsP95: pct(0.95),
    frameMsP99: pct(0.99),
    maxPendingTiles: benchPendingMax,
    framesWithPendingTiles: benchPendingFrames,
    viewport: { w: viewer.canvas.width, h: viewer.canvas.height, dpr: devicePixelRatio },
    userAgent: navigator.userAgent,
  };
  window.__spike!.bench = result;
  console.log("BENCH_RESULT " + JSON.stringify(result));
  follower = undefined;
  $("bench").classList.remove("on");
}
$("bench").addEventListener("click", startBench);

// --- frame loop --------------------------------------------------------------------
let lastMs = performance.now();
let fpsEma = 0;
let hudTimer = 0;

scene.preUpdate.addEventListener(() => {
  const now = performance.now();
  const frameMs = now - lastMs;
  lastMs = now;
  fpsEma = fpsEma ? fpsEma * 0.95 + (1000 / frameMs) * 0.05 : 1000 / frameMs;

  if (live) setSimTime(Date.now());

  if (follower) {
    const f = follower;
    clock.advance(frameMs / 1000, (dt) => (drone = f.step(drone, dt)));
    benchFrames.push(frameMs);
    benchPendingMax = Math.max(benchPendingMax, pendingTiles);
    if (pendingTiles > 0) benchPendingFrames++;
    if (f.done) finishBench();
  } else {
    const input = readInput();
    drone = { ...drone, headingRad: drone.headingRad + dragYaw, pitchRad: drone.pitchRad + dragPitch };
    clock.advance(frameMs / 1000, (dt) => (drone = stepDrone(drone, input, dt)));
  }
  dragYaw = dragPitch = 0;

  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromRadians(drone.lonRad, drone.latRad, drone.hM),
    orientation: { heading: drone.headingRad, pitch: drone.pitchRad, roll: 0 },
  });

  hudTimer += frameMs;
  if (hudTimer > 200) {
    hudTimer = 0;
    syncTimeUi();
    $("hud").textContent = [
      `LAT   ${(drone.latRad * RAD_TO_DEG).toFixed(6)}°`,
      `LON   ${(drone.lonRad * RAD_TO_DEG).toFixed(6)}°`,
      `HGT   ${drone.hM.toFixed(0)} m / ${(drone.hM / FT_TO_M).toFixed(0)} ft (WGS84 ellipsoidal)`,
      `HDG   ${String(Math.round(drone.headingRad * RAD_TO_DEG) % 360).padStart(3, "0")}°T`,
      `FPS   ${fpsEma.toFixed(0)}   frame ${frameMs.toFixed(1)} ms`,
      `TILES ${pendingTiles} pending`,
      `SIM   ${clock.steps} steps @ 120 Hz`,
      `WORLD ${world.provider}`,
    ].join("\n");
  }
});

// --- boot --------------------------------------------------------------------------
async function boot(): Promise<void> {
  window.__spike = { ready: false, provider: "" };
  world = await loadWorld(viewer);
  let globePending = 0;
  let tilesetPending = 0;
  scene.globe.tileLoadProgressEvent.addEventListener((n: number) => {
    globePending = n;
    pendingTiles = globePending + tilesetPending;
  });
  world.tileset?.loadProgress.addEventListener((pendingRequests: number, processing: number) => {
    tilesetPending = pendingRequests + processing;
    pendingTiles = globePending + tilesetPending;
  });
  await loadPois();
  window.__spike = { ready: true, provider: world.provider };
  const startId = params.get("poi");
  const startPoi = pois.find((p) => p.id === startId);
  if (startPoi) teleport(startPoi);
  if (params.get("t")) {
    // ?t=2026-06-21T12:00 is interpreted as TRT wall-clock time.
    const [d, hm] = params.get("t")!.split("T");
    const [h, m] = (hm ?? "12:00").split(":").map(Number);
    dateEl.value = d!;
    timeEl.value = String((h ?? 12) * 60 + (m ?? 0));
    applyManualTime();
  }
  if (params.get("bench") === "bosphorus") startBench();
}
void boot();
