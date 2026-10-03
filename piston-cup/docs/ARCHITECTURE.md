# Piston Cup – Los Angeles International Speedway · Architecture & module contracts

Browser racing sim (three.js + hand-written physics). Unofficial fan project based on Pixar's *Cars* (2006).
All code is ES modules bundled by esbuild into a classic script (`npm run build` → `dist/game.js`), so `index.html` also opens from `file://`.

```
src/
  main.js                 game bootstrap, loop, input, glue                 (lead)
  data/   dims.js roster.js trackdef.js                                      (lead – shared constants, READ-ONLY for others)
  track/  Track.js        geometry + queries (pure maths, no three.js)      (lead, done)
  physics/                Vehicle, tyres, drivetrain, aero, collisions       (physics agent)
  cars/                   3D car models + liveries                           (cars agent)
  world/                  speedway scenery, sky, lighting                    (world agent)
  render/                 renderer, post-FX, cameras, particles              (lead)
  ai/ race/               drivers, race rules, pit stops                     (lead)
  audio/                  WebAudio synthesis                                 (audio agent)
  ui/                     menus + HUD (DOM/CSS)                              (ui agent)
  dev/*.js                dev/test entry points  → dist/dev-<name>.js       (anyone, for their own module)
dev/*.html                dev/test pages (load ../dist/dev-<name>.js)
tests/*.test.mjs          node tests (`node tests/run.mjs [filter]`)
tools/shot.mjs            headless Chromium screenshot tool
docs/                     this file, MOVIE_ANALYSIS.md, PHYSICS.md, research/
```

## Conventions (everyone)
* Units: metres, kg, seconds, radians, Newtons. Right-handed, **+Y up**, XZ ground plane. three.js default camera looks down -Z.
* **Car local frame**: origin mid-wheelbase on the ground plane (bottom of the tyres at static ride height), **+Z forward, +Y up, +X = LEFT** of the car (so right = -X).
  Wheel order everywhere: `[FL, FR, RL, RR]`. See `src/data/dims.js` (CAR, BODY) – shared dimensions, never hard-code your own.
* **Track frame**: `s` = distance along the centre line (0 at the start/finish line, increasing in the direction of travel), `n` = lateral offset, **+n = left = infield, -n = right = outer wall**.
  Cars run **counter-clockwise** (left turns). Heading `theta`: forward = (sin θ, cos θ) in (x,z); left = (cos θ, -sin θ).
  Banked surface normal tilts toward the infield: `normal = up·cos(bank) + left·sin(bank)`. LAIS: 2.5 mi, 25 m wide, 18° turn banking, front stretch has a slight outward curve, pit road along the front stretch on the infield side.
* Quality presets: `'low' | 'medium' | 'high' | 'ultra'` string, passed where relevant.
* Do not import three.js in `physics/`, `track/`, `ai/`, `race/` logic unless unavoidable (they run in Node tests). `cars/`, `world/`, `render/`, `ui/` may.
* Prefer allocation-free hot paths (reuse temp objects) in per-frame code.
* No external network assets (egress is blocked in the dev sandbox) – everything is procedural (canvas textures, generated geometry). three.js addons are importable as `three/addons/...`.

## `Track` API (src/track/Track.js – already implemented, read the source)
`new Track(LAIS)`; `length`; `hw` (half width); `sample(s,out)`→{x,y,z?,yc,theta,tx,tz,lx,lz,curv,bank,hw}; `project(x,z,hintS,out)`→{s,n,dist};
`groundAt(x,z,hintS,out)`→{y,nx,ny,nz,s,n,surface,grip}; `wallContact(x,z,hintS,out,refN)`→null|{depth,nx,nz,s,n,wall}; `worldFromTrack(s,n,out)`;
`heightAt(s,n)`, `terrainHeight(x,z)`, `pitCenterN(s)`, `pitZone(s,n)`, `pit{…boxes…}`, `deltaS(a,b)`, `wrapS(s)`, arrays `X,Z,TH,K,BANK,YC` sampled every `ds` (2 m).
`SURFACE = {ASPHALT, APRON, PIT, GRASS, SAND}`. Cross-section: racing surface |n|≤hw (banked), inside apron 6 m (flat, 2°), then infield; outer concrete wall at `outerN = -(hw+0.8)` (1.25 m high + catch fence above); invisible infield barrier at `innerN`; pit wall + pit lane + stalls (see `track.pit`).

## Physics contract (src/physics/)  – owner: physics agent
```js
import { buildSpec } from './physics/spec.js';        // buildSpec(racer.perf, racer.archetype) -> spec (all tunables, SI units)
import { Vehicle } from './physics/Vehicle.js';
import { PhysicsWorld } from './physics/PhysicsWorld.js';

const spec = buildSpec(racer.perf, racer.archetype);
const v = new Vehicle(spec, track);                 // one per car
v.placeOnTrack(s, n, speed = 0);                    // spawn on the surface, facing along the track, wheels settled
v.input = { throttle:0..1, brake:0..1, steer:-1..1 (+ = LEFT), handbrake:0..1, shiftUp:false, shiftDown:false };  // plain object, mutate every frame
v.assists = { abs:true, tcs:true, stability:true, steerAssist:true, autoShift:true };          // Forza-style helpers (all can be switched off)
v.step(dt);                                         // advance one (sub)step – normally called by PhysicsWorld
const world = new PhysicsWorld(track); world.add(v); world.step(dt);  // fixed-step accumulator inside; does drafting, car-car + wall collisions, then each v.step
```
Read-only state on `Vehicle` (all plain numbers/objects, no three.js types):
`position{x,y,z}` (centre of gravity), `quaternion{x,y,z,w}` (body→world, body frame = car local frame above), `velocity{x,y,z}`, `angularVelocity{x,y,z}` (world),
`speed` (m/s signed along car forward), `speedKph`, `rpm`, `gear` (-1 R, 0 N, 1..), `s`, `n`, `heading`, `latG`, `longG`,
`wheels[4]`: `{ x,y,z (hub, world), contact{x,y,z}, steer (rad), spin (cumulative rad), compression (m, + = compressed), load (N), slipRatio, slipAngle (rad), skid (0..1 smoke/marks intensity), surface (SURFACE id), tempC, onGround }`,
`fuel` (kg), `tireWear` (0..1, 1 = new → 0 = worn out, per-car mean), `damage{front,rear,left,right}` 0..1, `drafting` (0..1 slipstream strength), `lastImpact{speed,x,y,z,type:'wall'|'car'|null,t}`,
`brakeLights` bool, `getModelTransform(outPos{x,y,z}, outQuat{x,y,z,w})` → transform of the 3D model origin (mid-wheelbase ground plane at static ride height).
Helpers: `steerAngleFor(input, speed)`/`steerInputFor(angle, speed)` (so AI can ask for a wheel angle), `maxLateralAccel(speed)` estimate for AI speed planning, `reset()`.
`spec` fields should include `mass, power, drag/downforce, tyre params, gear ratios, …` and `spec.rating = {topSpeed, acceleration, handling, braking, stability}` (0..100, derived analytically or by a quick simulation) for UI bars.

## Car-model contract (src/cars/)  – owner: cars agent
```js
import { createCarModel } from './cars/CarModel.js';
const model = createCarModel(racer, { quality, envMap });   // racer from data/roster.js
scene.add(model.object3d);                                   // THREE.Group in the car local frame (see Conventions)
model.update(state, dt);   // state = { wheels:[{steer,spin,compression}×4], brake:0..1, throttle:0..1, speed, rpm, damage:{front,rear,left,right}, time }
model.setQuality(q); model.setLOD(distanceMetres);           // cheaper far models
model.setHeadlights?(on); model.dispose();
```
The same `createCarModel` must work for every roster entry (37 cars) with distinct liveries: number, sponsor name/logo, colours from `racer.colors`, windshield **eyes** (iris colour `racer.eye`, blink + squint at speed), a **mouth** on the front fascia (Chick Hicks: moustache grille), Lightyear-style tyre sidewall lettering, brake lights lit on `brake`, spinning/steering wheels.

## World contract (src/world/)  – owner: world agent
```js
import { createWorld } from './world/World.js';
const world = createWorld({ renderer, track, quality });    // async-free; may build textures lazily
world.scene          // THREE.Scene with sky, terrain, track, stands, infield, pits, scenery, lights (cars get added by the game)
world.sun            // THREE.DirectionalLight (shadow caster); world.envMap (PMREM texture, also set as scene.environment)
world.update(dt, camera, focusPosition)   // moves shadow frustum with `focusPosition`, animates blimps/flags/crowd/sky
world.setQuality(q); world.dispose();
world.skidTexture?  (optional)  world.info = { sunDirection:Vector3, exposureHint:number }
```
Camera `far` ≥ 6000 m. The renderer is owned by the lead (ACES/AgX tone mapping, post-FX, `renderer.shadowMap` enabled, `outputColorSpace=SRGB`). The world must look photographic: physically-plausible sun/sky, procedural PBR textures (asphalt with rubbered groove, concrete, grass, sand), real-world scale.

## Audio contract (src/audio/)  – owner: audio agent
```js
import { GameAudio } from './audio/GameAudio.js';
const audio = new GameAudio();           // does nothing until start() (needs a user gesture)
await audio.start();
audio.setMuted(bool); audio.setVolumes({master, engine, ambience, sfx});
audio.updateCar(id, {rpm, throttle(0..1), load(0..1), speed, pos:{x,y,z}, vel:{x,y,z}, isPlayer:bool, skid:0..1, surface:SURFACE id, spec?:{cylinders:8,idleRpm,maxRpm}});  // every frame for every car (it picks the nearest N to voice)
audio.removeCar(id);
audio.update(dt, {pos:{x,y,z}, vel:{x,y,z}, forward:{x,y,z}, up:{x,y,z}});   // listener (camera) each frame
audio.playSfx(name, {intensity:0..1, pos?, pitch?});   // 'impact-wall','impact-car','scrape','gear','pit-gun','horn','ui-click','ui-confirm','countdown-beep','countdown-go','flag','crowd-cheer','crowd-gasp'
audio.setCameraMode('chase'|'hood'|'bumper'|'tv')  // changes engine/cabin filtering
```
All synthesised with WebAudio (no files): V8 stock-car engine (firing-order harmonics, intake/exhaust resonance, rev-limiter), tyre squeal, wind, crowd bed, Doppler for passing cars.

## UI contract (src/ui/)  – owner: ui agent
DOM/CSS overlay mounted on a root element; **no canvas**. Style: Piston Cup TV-broadcast look (see UI agent brief).
```js
import { UI } from './ui/UI.js';
const ui = new UI(rootEl, { roster: ROSTER, track });
ui.onAction = (type, payload) => {...}    // 'start-race', 'resume','restart','quit-to-menu','select-car', 'settings-changed', 'pit-request', ...
ui.showMainMenu(); ui.showCarSelect({selectedId}); ui.showRaceSetup(defaults); ui.showLoading(progress, text); ui.hideAll();
ui.showHud(true); ui.hud.update(state);   // see UI agent brief for `state` fields (player telemetry + standings + lap info)
ui.showPause(); ui.showResults(results); ui.toast(text, kind); ui.setCountdown(n|'GO'|null); ui.showFlag('green'|'yellow'|'white'|'checkered'|null)
ui.carPreviewRect  // DOMRect of the transparent div where the game renders the 3D car preview
```

## Dev workflow
* `node build.mjs src/dev/<name>.js` builds one entry to `dist/dev-<name>.js` (+ sourcemap); a broken file elsewhere cannot block you. `node build.mjs --nomin` builds the game.
* Screenshot a page: `node tools/shot.mjs dev/<name>.html out.png --w 1280 --h 720 --waitfor "window.__ready===true" [--eval "js"]` (headless Chromium + SwiftShader software GL – expect seconds per frame, so render still frames, not animations).
* `node tests/run.mjs [filter]` runs node tests.
* **Do not run `git commit`/`git push`/`git add`** – the lead commits. Only edit your own directories (+ your dev pages/tests/docs). Do not edit `src/data/*`, `src/track/*` or `build.mjs`; if you need a change there, say so in your final report.
* The sandbox has 4 CPU cores shared by several agents – keep renders small (≤1280×720, one at a time) and avoid long-running background processes.
