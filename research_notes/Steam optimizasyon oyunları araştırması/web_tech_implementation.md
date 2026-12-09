# Web tech implementation for a browser-based mass-cleanup / millions-of-pieces optimization sim (TypeScript, state as of 2026-12-09)

Reading note (not a finding). Version numbers were read from the npm registry and vendor release feeds on 2026-12-09. Bullets tagged **[First-party]** are my own measurements from this research run, not external claims; they have no URL, so the method is stated instead. They were taken in a GPU-less Linux sandbox (4 vCPU, 15 GB RAM, Node 22.23.5) with Playwright 1.65.2 driving its bundled Chromium 159.0.8154.6 (headless shell and `channel: 'chromium'`), software rendering through SwiftShader, and three.js r187. Their CPU timings are single-thread JavaScript on a cloud VM; their GPU timings describe headless software rendering only and must never be read as real-GPU performance. Code blocks tagged "ran" were executed in that harness (shown here with type annotations and light reformatting); blocks tagged "sketch" were assembled from verified API names but not executed end to end.

## Key Question 1: Stack choice in late 2026 (3D first-person variant and 2D variant)

### Takeaway
For a 3D first-person cleaning/digging sim, three.js r187 on the classic `WebGLRenderer` (WebGL2) is the lowest-risk stack in December 2026: three's own manual still calls `WebGPURenderer` experimental, Chromium does not enable WebGPU by default on Linux for AMD GPUs (Steam Deck class), and the WebGL path gave the smallest 3D bundle I measured (130 KB gzip) and renders in headless Chromium with zero extra flags. For a 2D top-down/side-view variant, PixiJS 8.23 (`ParticleContainer`) or Phaser 4.2.1 (`SpriteGPULayer`, `TilemapGPULayer`) are the current batteries-included choices and a raw Canvas2D/WebGL2 pixel grid is enough for a falling-sand style game; the toolchain is Vite 8.4 + TypeScript 7.0 + Vitest 5.1 + Playwright 1.65.

### Cited Findings

#### Verified current versions (npm registry, read 2026-12-09)

| Package | Latest stable (publish date) | Other dated releases | Source |
|---|---|---|---|
| `three` | 0.187.0 = r187 (2026-10-30) | r186 2026-09-08, r183 2026-02-18, r171 2024-11-29 | [registry](https://registry.npmjs.org/three) |
| `@types/three` | 0.187.0 | | [registry](https://registry.npmjs.org/@types/three) |
| `@babylonjs/core` | 9.39.0 (2026-12-08) | 9.0.0 on 2026-03-26 | [registry](https://registry.npmjs.org/@babylonjs/core) |
| `playcanvas` | 2.24.3 (2026-11-23) | | [registry](https://registry.npmjs.org/playcanvas) |
| `pixi.js` | 8.23.0 (2026-11-11) | 8.0.0 on 2024-03-05 | [registry](https://registry.npmjs.org/pixi.js) |
| `phaser` | 4.2.1 (2026-07-09) | 4.0.0 on 2026-04-10 | [registry](https://registry.npmjs.org/phaser) |
| `kaplay` | 3001.0.19 (2025-06-15) | `next` tag is 4000.0.0-alpha.28 (still alpha) | [registry](https://registry.npmjs.org/kaplay) |
| `vite` | 8.4.2 (2026-12-08) | 8.0.0 on 2026-03-12 | [registry](https://registry.npmjs.org/vite) |
| `typescript` | 7.0.2 (2026-07-08) | 6.0.2 on 2026-03-23; a 7.1.1 release candidate exists | [registry](https://registry.npmjs.org/typescript) |
| `@typescript/typescript6` | 6.0.2 | | [registry](https://registry.npmjs.org/@typescript/typescript6) |
| `vitest` | 5.1.2 (2026-11-25) | 5.0.0 on 2026-09-03 | [registry](https://registry.npmjs.org/vitest) |
| `playwright`, `@playwright/test` | 1.65.2 (2026-12-01) | 1.65.0 on 2026-11-05 | [registry](https://registry.npmjs.org/playwright) |
| `typescript-eslint` | 8.75.0 | | [registry](https://registry.npmjs.org/typescript-eslint) |
| `eslint` | 10.16.0 | | [registry](https://registry.npmjs.org/eslint) |
| `@biomejs/biome` | 2.6.10 | | [registry](https://registry.npmjs.org/@biomejs/biome) |
| `oxlint` | 1.97.0 | | [registry](https://registry.npmjs.org/oxlint) |

#### three.js (r187)

- The manual describes `WebGPURenderer` as a universal renderer that "can automatically fall back to using a WebGL 2 backend". It is imported from `three/webgpu` (TSL helpers from `three/tsl`), initializes asynchronously (use `renderer.setAnimationLoop()` or `await renderer.init()`), and accepts `forceWebGL: true` to force the WebGL 2 backend. — [three.js manual: WebGPURenderer](https://threejs.org/manual/pages/webgpurenderer.html)
- `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile()` and `EffectComposer` are not supported by `WebGPURenderer`; custom shading has to be ported to node materials / TSL. — [three.js manual: WebGPURenderer](https://threejs.org/manual/pages/webgpurenderer.html)
- Maturity statement in the same manual page: "The renderer itself is still in an experimental state although its maturity level has been greatly improved… depending on your application and scene setup, you will encounter missing features or a better performance with `WebGLRenderer`". It also says "`WebGLRenderer` is still maintained and the recommended choice for pure WebGL 2 applications", with "no plans to add larger new features" because the "project's focus is now on `WebGPURenderer`". — [three.js manual: WebGPURenderer](https://threejs.org/manual/pages/webgpurenderer.html)
- The r187 package export map is `.`, `./addons`, `./addons/*`, `./examples/jsm/*`, `./webgpu`, `./tsl`, `./src/*` (so `import * as THREE from 'three'`, `'three/addons/...'`, `'three/webgpu'`, `'three/tsl'` are the valid specifiers). — [three r187 package.json](https://raw.githubusercontent.com/mrdoob/three.js/r187/package.json)
- Upgrade policy: it is "recommended to update the library in increments of 10" and deprecation warnings last for 10 releases. Recent breaking notes: r186 to r187, `setViewport`/`setScissor` no longer scale by pixel ratio when a render target is bound; r185 to r186, `Object3D.dispose()` added, `PCFSoftShadowMap` removed for `WebGPURenderer`, `Source` renamed to `TextureSource`. A "187 → 188" section already exists, so r188 is in development. — [three.js Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- A user benchmark on r183 with an RTX 4090 and 4,000 meshes (about 8M triangles) reported CPU render time and first-frame time of 4.5 ms / 32 ms for `WebGLRenderer`, 9.7 ms / 167 ms for `WebGPURenderer` on the WebGPU backend, and 10.3 ms / 344 ms for `WebGPURenderer` with `forceWebGL`; the thread attributes it to per-object uniform/bind-group overhead (GitHub issue #30560) and a forum regular advises staying on `WebGLRenderer` unless WebGPU-only features are needed. This is a single user's measurement on many-mesh scenes, not an official benchmark. — [three.js forum, 2026-05-29](https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904)

#### WebGPU availability by platform

- Chromium ships WebGPU on Mac/Windows/ChromeOS since 113 and Android since 121. On Linux it is enabled for Intel Gen12+ since 144 and NVIDIA (driver 535.183.01+) on Wayland since 147; all other Linux GPUs are "Behind a flag" (`--enable-unsafe-webgpu --ozone-platform=x11 --use-angle=vulkan --enable-features=Vulkan,VulkanFromANGLE`). Firefox ships it on Windows (141) and macOS (145 for Apple Silicon on macOS 26+, 147 for all), Linux only in Nightly. Safari 26 ships it on macOS/iOS/iPadOS/visionOS. — [gpuweb Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- Chrome's own wording for Linux: it is "carefully rolling out WebGPU for Linux, starting with… Intel Gen12+ GPUs", with a "tentative plan to expand" to AMD and NVIDIA. — [Chrome for Developers: New in WebGPU 144](https://developer.chrome.com/blog/new-in-webgpu-144)

#### Other engines

- Babylon.js 9.0 shipped on 2026-03-26 with clustered lighting, a Node Particle Editor, particle flow maps/attractors, volumetric lighting, Frame Graph v1 and Inspector v2. — [Windows Developer Blog: Announcing Babylon.js 9.0](https://blogs.windows.com/windowsdeveloper/2026/03/26/announcing-babylon-js-9-0/)
- Babylon "thin instances" keep no JavaScript object per instance; either all thin instances of a mesh are drawn or none (no per-instance culling), and add/remove is costlier than for regular instances. API: `mesh.thinInstanceAdd(matrix)`, `mesh.thinInstanceSetBuffer('matrix', float32Array, 16)`. — [Babylon.js docs: Thin Instances](https://doc.babylonjs.com/features/featuresDeepDive/mesh/copies/thinInstances)
- PlayCanvas describes its engine as "built on WebGPU and WebGL2"; an app can request `deviceTypes: [pc.DEVICETYPE_WEBGPU]` with WebGL2 fallback, ships TypeScript declarations and scaffolds with `npm create playcanvas@latest`. — [PlayCanvas engine README](https://github.com/playcanvas/engine)
- PixiJS 8 `ParticleContainer`: on a MacBook Pro M3 the PixiJS team reports "Sprites + Container: 200,000 at 60fps. Particles + ParticleContainer: 1,000,000 at 60fps", more than 3x faster than the v7 particle container (vendor benchmark, one machine). — [PixiJS blog: ParticleContainer v8](https://pixijs.com/blog/particlecontainer-v8)
- PixiJS API shape: `new ParticleContainer({ dynamicProperties: { position: true, vertex: false, rotation: false, color: false } })`, `container.addParticle(new Particle({ texture, x, y, scaleX, scaleY, rotation, tint, alpha }))`; call `container.update()` after changing static properties; the guide calls the Particle API "stable but experimental". — [PixiJS guide: Particle Container](https://pixijs.com/8.x/guides/components/scene-objects/particle-container)
- PixiJS performance guidance: object-type changes break batches, sprites batch up to 16 textures, culling is off by default, `Graphics` are batched only up to 100 points, use `BitmapText` for text that changes often. — [PixiJS guide: Performance Tips](https://pixijs.com/8.x/guides/concepts/performance-tips)
- PixiJS news: a "PixiJS 3D" open beta was announced on 2026-11-12, v8.16 added a Canvas renderer, and a June 2026 update added HTML-in-Canvas textures and official AI-agent skills. — [PixiJS blog index](https://pixijs.com/blog)
- Phaser 4 has a new node-based WebGL renderer with context-loss handling; `phaser.min.js` is 1.29 MB raw / 345 KB gzip. `SpriteGPULayer` "handles a million or more" sprites, "up to 100x faster", by keeping them in a static GPU buffer drawn in one call with GPU-driven animation; `TilemapGPULayer` renders a whole tile layer as a single quad "up to 4096 x 4096 tiles". It scaffolds with `npm create @phaserjs/game@latest`, has Vite templates and TypeScript definitions (vendor claims). — [Phaser README](https://github.com/phaserjs/phaser)
- Kaplay describes itself as a "fun-first, 2D game library" for JavaScript/TypeScript with a component-based API. — [Kaplay README](https://github.com/kaplayjs/kaplay)

#### Tooling

- Vite 8 (2026-03-12) replaced esbuild + Rollup with Rolldown (Rust), claims "10-30x faster than Rollup" builds, uses the Oxc compiler, requires Node 20.19+ or 22.12+, and ships a compatibility layer that converts existing `esbuild`/`rollupOptions` config. — [Announcing Vite 8](https://vite.dev/blog/announcing-vite8)
- TypeScript 7.0 is the native (Go) port, about 10x faster; `npm install -D typescript` now installs the new `tsc`. "TypeScript 7.0… does not ship with an API" (7.1 is expected to), so tools that need the compiler API use `@typescript/typescript6` through an npm alias (`"typescript": "npm:@typescript/typescript6@^6.0.2"`, `"@typescript/native": "npm:typescript@^7.0.2"`). `strict` is on by default; `target: es5`, `moduleResolution: node`/`node10` and `baseUrl` are no longer supported. — [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
- Vitest 5 (2026-09-03) focused on performance, a faster Browser Mode, a built-in Trace View, `vitest doctor`, fake timers that also mock `Temporal`, and strict locators. — [Vitest 5 announcement](https://vitest.dev/blog/vitest-5)

#### First-party measurements

- **[First-party]** Production bundle size of a minimal scene per library, built with Vite 8.4.2 defaults (sum of emitted JS, minified / gzip -9). Method: one small entry file per library importing only what a minimal game scene needs.

| Library and imports | Minified | Gzip |
|---|---|---|
| three 0.187 `WebGLRenderer` scene (InstancedMesh, Lambert material, render target, DataTexture, Raycaster) | 534 KB | 130 KB |
| three 0.187 `three/webgpu` `WebGPURenderer` scene | 814 KB | 216 KB |
| pixi.js 8.23 (Application, Sprite, ParticleContainer, Graphics, Text; 16 chunks incl. lazily loaded renderers) | 583 KB | 167 KB |
| phaser 4.2.1 | 1,367 KB | 351 KB |
| @babylonjs/core 9.39 with deep imports (24 chunks) | 1,543 KB | 353 KB |
| `import * as BABYLON from '@babylonjs/core'` (no tree shaking) | 7,479 KB | 1,629 KB |
| playcanvas 2.24.3 (`import * as pc`) | 2,085 KB | 526 KB |
| kaplay 3001.0.19 | 187 KB | 68 KB |

- **[First-party]** three r187 `WebGLRenderer` renders in Playwright's headless Chromium with no extra launch arguments (Playwright already passes `--enable-unsafe-swiftshader`). With default arguments, r187 `WebGPURenderer` logs "WebGPU is not available, running under WebGL2 backend" and renders correctly through its WebGL2 fallback (screenshot pixel counts identical to the expected scene, instancing included).
- **[First-party]** Making the real WebGPU backend visible in headless Chromium 159 needed a specific flag set and only worked in the headless shell (details and the exact flags are in Key Question 8).
- **[First-party]** Toolchain smoke test on Node 22.23.5 (details in Key Question 8): a fresh project with `vite@8.4.2`, `typescript@7.0.2`, `vitest@5.1.2`, `three@0.187.0` and `@types/three@0.187.0` installed cleanly; `tsc --noEmit` (0.5 s), `vitest run` (0.2 s), `vite build` (524.93 kB, 130.19 kB gzip, 0.2 s) and running a TypeScript file directly with `node` all worked.
- **[First-party]** `create-vite` is at 9.4.0; its help lists the templates `vanilla-ts`, `vanilla`, `vue-ts`, `react-ts`, `preact-ts`, `lit-ts`, `svelte-ts`, `solid-ts`, `qwik-ts` and a `--no-interactive` flag. `npx playwright install` (1.65.2) accepts `--with-deps` and `--only-shell`.

### Inferences

- Recommended 3D stack: `three@0.187.0` with `WebGLRenderer`, GLSL via `ShaderMaterial` or `onBeforeCompile`, `@types/three@0.187.0`. Reasons, combining the findings above: (1) the manual itself recommends `WebGLRenderer` for pure WebGL 2 apps and calls `WebGPURenderer` experimental; (2) "Others: behind a flag" on Linux covers AMD GPUs, and the Steam Deck APU is AMD, so a WebGPU-first game would run on its WebGL2 fallback there anyway; (3) the one public r183 benchmark shows the WebGL2 fallback of `WebGPURenderer` as the slowest of the three paths; (4) headless verification is trivial on WebGL2 and fragile on WebGPU; (5) the WebGL build is 86 KB gzip smaller.
- If WebGPU is wanted later (TSL, compute), isolate rendering behind a thin module boundary now and avoid spreading `ShaderMaterial` strings across gameplay code, because those must be rewritten as node materials for `WebGPURenderer`.
- Do not make core gameplay depend on WebGPU-only features (compute shaders, storage buffers); every "millions of pieces" technique in Key Question 2 is achievable in WebGL2.
- Recommended 2D stack: PixiJS 8.23 when the game is mostly sprites/particles with DOM or Pixi UI on top; Phaser 4.2.1 when scenes, input, tilemaps, cameras and audio from one framework are worth 351 KB gzip; raw Canvas2D (`putImageData`) or a single WebGL2 full-screen quad with a data texture when the whole game is a cell grid. Kaplay is fine for jam-scale 2D but its 4000 line is still alpha and I found nothing in its README aimed at very large object counts.
- Babylon.js and PlayCanvas are technically capable but give no decisive advantage for this genre and cost 2.7x to 4x the three.js gzip size in my builds; Babylon needs deep imports to stay near 350 KB.
- Toolchain: Vite 8.4.2, `typescript@7.0.2` for `tsc --noEmit` type checks, Vitest 5.1.2 for the simulation core, Playwright 1.65.2 for browser checks. Because TypeScript 7.0 has no JS API, either lint with Biome or oxlint (no TypeScript API needed) or add the `@typescript/typescript6` alias for typescript-eslint. Pin exact versions in `package.json`; an AI agent should not chase `latest` mid-build.
- Bootstrap commands consistent with the verified versions (package installs, type-check, test and build were exercised in the smoke test; the `create-vite` scaffold line was checked only against its `--help` output, and the sequence was not run as one script):

```bash
npm create vite@latest game -- --template vanilla-ts --no-interactive
cd game
npm i three@0.187.0 zzfx@1.4.0 fflate@0.8.4
npm i -D typescript@7.0.2 vite@8.4.2 vitest@5.1.2 @playwright/test@1.65.2 @types/three@0.187.0
npx playwright install --with-deps --only-shell chromium
# scripts: "typecheck": "tsc --noEmit", "test": "vitest run", "build": "vite build", "e2e": "playwright test"
```
- Suggested module layout that keeps the game testable: `src/sim/` (pure TypeScript, no DOM, no three.js imports, deterministic), `src/render/` (three.js only), `src/audio/`, `src/input/`, `src/ui/` (DOM/CSS HUD over the canvas), `src/platform/` (storage, later Steam bridge), `src/debug/` (the `window.__game` hook).

### Gaps

- I have no real-GPU measurements of my own (sandbox has no GPU), so engine-versus-engine runtime performance on real hardware rests on vendor claims (PixiJS, Phaser) and one forum benchmark (three.js).
- No Steam Deck measurement of any engine was found or made; the only Deck data point is a 2024 forum anecdote (see Key Question 9).
- PixiJS 3D is an open beta announced 2026-11-12; I did not evaluate it and found no independent assessment.
- The release date of three r188 is not announced in the sources I read.
- Kaplay 4000 has no stable release date in the sources I read.

## Key Question 2: Representing, rendering and simulating hundreds of thousands to millions of small pieces

### Takeaway
Do not create a million objects: keep the bulk as data (typed-array grids, bitsets, height fields, mask textures), draw it through a handful of draw calls (data texture plus shader, chunk-merged geometry, instancing written directly into the instance buffer, or point sprites), and promote only a bounded set of a few hundred to a few thousand "active" pieces to individually simulated objects with cheap fake physics. Collected material becomes a counter or a height-field pile, never persistent rigid bodies.

### Cited Findings

#### Rendering many things in three.js

- The three.js manual's "lots of objects" article shows about 19,000 separate box meshes dropping to "under 20fps" on the author's machine and fixes it by merging all boxes into one geometry (`BufferGeometryUtils.mergeGeometries`) so the scene is one draw call. — [three.js manual: Optimize Lots of Objects](https://threejs.org/manual/pages/optimize-lots-of-objects.html)
- `InstancedMesh(geometry, material, count)` stores one 4x4 matrix per instance in `instanceMatrix` (an `InstancedBufferAttribute`), optional per-instance color in `instanceColor`; both need `.needsUpdate = true` after `setMatrixAt`/`setColorAt`. The bounding box is not computed automatically; the bounding sphere is computed when needed and must be recomputed (`computeBoundingSphere()`) after instance transforms change. `count` can be lowered to draw fewer instances. — [three.js r187 InstancedMesh source](https://github.com/mrdoob/three.js/blob/r187/src/objects/InstancedMesh.js)
- `BatchedMesh(maxInstanceCount, maxVertexCount, maxIndexCount, material)` renders different geometries that share one material through multi-draw; API `addGeometry`, `addInstance`, `setMatrixAt`. — [three.js r187 BatchedMesh source](https://github.com/mrdoob/three.js/blob/r187/src/objects/BatchedMesh.js)
- `WebGLRenderer` in r187 exposes `readRenderTargetPixels(renderTarget, x, y, w, h, buffer, activeCubeFaceIndex, textureIndex)`, an asynchronous `readRenderTargetPixelsAsync(...)` implemented with a `PIXEL_PACK_BUFFER`, `fenceSync` and `getBufferSubData`, `copyTextureToTexture(srcTexture, dstTexture, srcRegion, dstPosition, srcLevel, dstLevel)`, `compileAsync` and `setAnimationLoop`. — [three.js r187 WebGLRenderer source](https://github.com/mrdoob/three.js/blob/r187/src/renderers/WebGLRenderer.js)
- A forum user reported 1M grass blades with `InstancedMesh` and frame drops when scaling to 3M; a reply gives a rule of thumb that the "safe/sweet spot for total number of triangles is ~3million" and that 2-triangle quads can be pushed to "a few million", with overdraw as the next limiter (anecdotal and hardware dependent). — [three.js forum: optimizing 3M instanced grass](https://discourse.threejs.org/t/performance-optimizing-3m-instanced-grass-in-three-js/81286)
- The third-party `InstancedMesh2` library (`@three.ez/instanced-mesh`, 0.3.16) has a demo of 1M instances with LOD driven by a BVH. — [three.js forum: InstancedMesh LOD, 1 million instances](https://discourse.threejs.org/t/instancedmesh-lod-1-million-instances/70748); version from [registry](https://registry.npmjs.org/@three.ez/instanced-mesh)
- WebGL guidance from MDN: batch draw calls (for example 1,000 sprites in one draw), use texture atlases, avoid synchronous stalls (`getError`, `getParameter`, CPU `readPixels`; use a `PIXEL_PACK_BUFFER` plus `fenceSync` for asynchronous readback), allocate with `texStorage` and update with `texSubImage`, handle `webglcontextlost`, budget VRAM conservatively and delete GPU objects eagerly. — [MDN: WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

#### Diggable voxels and meshing

- The three.js voxel article stores a 256³ world in a `Uint8Array` (16,777,216 cells). Creating one cube per voxel ran "about a minute and then crashed with out of memory"; the fix is to emit only faces whose neighbor is empty and to split the world into smaller cells (chunks) that are re-meshed independently. — [three.js manual: Voxel Geometry](https://threejs.org/manual/pages/voxel-geometry.html)
- Voxel meshing options ranked by quad count: "stupid" (6 quads per voxel; a solid 8³ cube gives 3,072 quads), culling (only exposed faces), and greedy meshing (merge coplanar exposed faces into larger quads). — [0fps: Meshing in a Minecraft Game](https://0fps.net/2012/06/30/meshing-in-a-minecraft-game/)

#### Simulation techniques

- Noita's falling-sand world is a cellular automaton updated bottom-up; the world is split into 64×64 chunks that each keep a dirty rectangle so only changed regions are simulated; multithreading uses a checker pattern in 4 passes in which a pixel may move within its own chunk plus 32 pixels in each cardinal direction; rigid bodies are made of pixels and their shape is recomputed when pixels are destroyed. — [80.lv interview: Noita, a game based on falling sand simulation](https://80.lv/articles/noita-a-game-based-on-falling-sand-simulation/); the underlying talk is [GDC Vault: Exploring the Tech and Design of Noita](https://gdcvault.com/play/1025695/Exploring-the-Tech-and-Design)
- Matthias Müller's Ten Minute Physics series provides short browser-ready implementations of spatial hashing ("Finding overlaps among thousands of objects blazing fast", tutorial 11), height-field water (tutorial 20) and position-based dynamics. — [Ten Minute Physics](https://matthias-research.github.io/pages/tenMinutePhysics/index.html)

#### What shipped games in this genre do

- PowerWash Simulator (FuturLab, per lead designer Dan Chequer): the "multilayer dirt system was a breakthrough" (tougher dirt types sit under easier ones and justify washer upgrades); every level is split into named elements that each give "visual and audible acknowledgement" when fully cleaned; contrast between clean and dirty is treated as the most important readability factor; elements are split along edges that match player expectations. — [80.lv: Level design of PowerWash Simulator](https://80.lv/articles/level-design-of-powerwash-simulator)
- PowerWash Simulator uses layers of filth with differing toughness. — [Kotaku interview](https://kotaku.com/powerwash-sim-devs-on-making-cleaning-fun-advanced-cro-1847319502)
- Community reproduction pattern for a PowerWash-style mechanic (developer forum advice, not confirmed to be FuturLab's implementation): keep clean progress in its own mask render target, draw a white brush into the mask at the hit UV, compute remaining dirt as 1 − painted/total; use "one small mask per cleanable object (even 128x128 is fine for a percentage)"; read back a downscaled copy on a timer rather than the full-resolution mask on every stroke, because readback is a synchronous GPU-to-CPU copy that hitches (prefer asynchronous readback). — [Unreal Engine forum](https://forums.unrealengine.com/t/creating-a-core-mechanic-similar-to-powerwash-simulator/253512)
- The same mask idea appears for Godot (UV-position mask shader, decals as an alternative) and Unity (a RenderTexture painted at the raycast hit UV). — [Godot forum](https://forum.godotengine.org/t/attempting-a-cleaning-system-shader/101365); [Unity Discussions](https://discussions.unity.com/t/erase-parts-of-a-texture-with-a-raycast/922412)
- A Game About Digging A Hole was built on existing voxel terrain technology that Cyberwave had made for its game Solarpunk, with randomly spawning ores and upgradeable shovels. — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/designed-in-just-a-few-weeks-this-usd5-indie-game-about-digging-a-hole-has-journeyed-to-the-centre-of-steams-top-sellers-chart/)

#### 2D engines at scale

- PixiJS: 1,000,000 particles at 60 fps in `ParticleContainer` versus 200,000 sprites in a normal container on a MacBook Pro M3 (vendor benchmark). — [PixiJS blog: ParticleContainer v8](https://pixijs.com/blog/particlecontainer-v8)
- Phaser 4: `SpriteGPULayer` for "a million or more" mostly static sprites in one draw call and `TilemapGPULayer` for a tile layer of up to 4096×4096 tiles as one quad (vendor claims). — [Phaser README](https://github.com/phaserjs/phaser)

#### First-party measurements: CPU cost of bulk state (median ms, single thread)

- **[First-party]** Writing instance transforms. Method: loops over typed arrays in Chromium 159, median of 5 to 7 runs after warm-up.

| Operation | 100k | 1M |
|---|---|---|
| Write translation into a `Float32Array` of mat4 (16 floats per instance) | 0.4 ms | 9.6 ms |
| Write a compact vec4 (x, y, z, scale) per instance | n/a | 4.4 ms |
| `Matrix4.makeTranslation` + `InstancedMesh.setMatrixAt` | 1.3 ms | 18.9 ms |
| `Object3D` "dummy" `position.set` + `rotation.set` + `updateMatrix()` + `setMatrixAt` (the common tutorial pattern) | 9.2 ms | 127.5 ms |

- **[First-party]** Memory: `InstancedMesh` matrices cost 64 bytes per instance (1M instances = 61 MB); a merged buffer of 1M quads (positions, normals, indices) was 114 MB.
- **[First-party]** Grid simulations, full-grid scan per step:

| Algorithm | 512² | 1024² | 2048² |
|---|---|---|---|
| Falling-sand step (down, then diagonal), half-full grid in motion | 1.7 ms | 4.2 ms | 21.4 ms |
| Same grid after settling (scan with nothing moving) | 0.4 ms | 3.4 ms | 8.4 ms |
| Height-field talus relaxation pass (4 neighbors, `Float32Array`) | 2.3 ms | 5.7 ms | 29.3 ms |

- **[First-party]** Uniform-grid spatial hash built by counting sort (cell size 8 in a 4096² world): build 3 ms for 100k points and 28.8 ms for 1M; 10,000 radius-8 queries took 2.9 ms (100k points) and 14.9 ms (1M points).
- **[First-party]** Canvas2D `putImageData` of a full RGBA buffer: 0.7 ms at 512², 2.6 ms at 1024², 14.9 ms at 2048² (filling the `Uint32Array` view took 0.3 / 1.1 / 4.6 ms).

#### First-party measurements: draw strategies under headless software rendering

- **[First-party]** Method: three r187 `WebGLRenderer` at 1280×800, each frame timed as `render()` plus a 1-pixel `gl.readPixels` to force completion. These numbers describe SwiftShader (CPU rasterizer) only; they matter because the same game will be screenshot-tested in this kind of environment.

| Strategy | Count | Time per frame (software) |
|---|---|---|
| `InstancedMesh` of boxes | 1k / 10k / 100k | 46 ms / about 215 ms / 2,030 ms |
| `InstancedMesh` of quads | 100k (static / dynamic) | 1,728 ms / 1,810 ms |
| `InstancedMesh` of single triangles | 1M | 12,104 ms |
| One merged indexed geometry of quads (1 draw call) | 10k / 100k / 1M | 16.8 ms / 61.9 ms / 405.9 ms |
| Merged geometry with full position re-upload every frame | 100k | 65.8 ms |
| `THREE.Points` (1 draw call) | 100k / 1M | 40.9 ms / 295.7 ms |
| Separate `Mesh` objects (1 draw call each) | 1,000 / 5,000 / 20,000 | 42 ms / 124 ms / 436 ms (CPU submit part 5 / 12 / 47 ms) |
| R8 `DataTexture` fully re-uploaded each frame + full-screen quad | 1024² / 2048² | 21.3 ms / 19.4 ms |

- **[First-party]** In this software renderer instancing cost is per instance (about 17 to 22 µs each) regardless of triangle count, while merged geometry and points are 10x to 30x cheaper for the same piece count. This is a property of the headless test environment, not of real GPUs.

#### First-party verified recipes (code that ran)

- **[First-party]** CPU-authoritative dirt mask shown through an R8 `DataTexture` (ran, three r187). A raycast returns `hit.uv`; the stamp edits a `Uint8Array` and keeps a running sum so progress is O(1). In the test a 20-texel brush on a 256² mask changed 1,264 texels (πr² = 1,257), progress went from 100% to 98.07% dirty, and screenshot pixels changed from the dirt color to the clean color only inside the brush.

```ts
// ran (three r187, WebGLRenderer). 255 = fully dirty, 0 = clean. The CPU owns the truth.
const N = 256;
const mask = new Uint8Array(N * N).fill(255);
let dirtySum = 255 * N * N;                              // running total: O(1) progress queries
const maskTex = new THREE.DataTexture(mask, N, N, THREE.RedFormat, THREE.UnsignedByteType);
maskTex.magFilter = THREE.LinearFilter; maskTex.minFilter = THREE.LinearFilter; maskTex.needsUpdate = true;

function stamp(u: number, v: number, radiusTexels: number, strength: number): number {
  const cx = u * N, cy = v * N, r = radiusTexels, r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(N - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(N - 1, Math.ceil(cy + r));
  let changed = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    if (dx * dx + dy * dy > r2) continue;
    const i = y * N + x, old = mask[i];
    if (old === 0) continue;
    const nv = old > strength ? old - strength : 0;       // strength < 255 gives multi-pass "tough dirt"
    mask[i] = nv; dirtySum -= old - nv; changed++;
  }
  if (changed) maskTex.needsUpdate = true;                // full re-upload of the R8 texture
  return changed;
}

ray.setFromCamera(ndc, camera);
const hit = ray.intersectObject(wall, false)[0];
if (hit && hit.uv) stamp(hit.uv.x, hit.uv.y, 20, 255);
const dirtPercent = (100 * dirtySum) / (255 * N * N);
```

```glsl
// fragment shader of the ShaderMaterial that displays it (ran)
uniform sampler2D uMask; uniform vec3 uClean; uniform vec3 uDirt; varying vec2 vUv;
void main() {
  float d = texture2D(uMask, vUv).r;
  gl_FragColor = vec4(mix(uClean, uDirt, d), 1.0);
  #include <colorspace_fragment>   // without this line a ShaderMaterial writes linear values to an sRGB canvas
}
```

- **[First-party]** Color-space pitfall confirmed by screenshot: without `#include <colorspace_fragment>` a `ShaderMaterial` showing `Color(0x4a3b22)` produced pixel (17, 11, 4); with the include it produced the intended (74, 59, 34).
- **[First-party]** GPU-side mask variant (ran, three r187): brush quads are rendered into a mipmapped 1024² render target with max blending; coverage is obtained by drawing the mask into a 16×16 target (the GPU samples the matching mip level, so the result is a true average) and reading 1,024 bytes back asynchronously. After one circular stamp of UV radius 0.1 the readback gave 3.131% against an analytic 3.142%; `readRenderTargetPixelsAsync` round trips took 17 to 42 ms in the software renderer.

```ts
// ran (three r187, WebGLRenderer). 0 = dirty, 1 = clean.
const N = 1024;
const maskRT = new THREE.WebGLRenderTarget(N, N, {
  depthBuffer: false, generateMipmaps: true,
  minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
renderer.setRenderTarget(maskRT); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.setRenderTarget(null);

const brushScene = new THREE.Scene();
const brushCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);        // camera space == UV space
const brushMat = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, transparent: true,
  blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  uniforms: { uStrength: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec2 vUv; uniform float uStrength;
    void main(){ if (length(vUv - 0.5) > 0.5) discard; gl_FragColor = vec4(vec3(uStrength), 1.0); }` });
const brush = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), brushMat); brushScene.add(brush);

function stampGPU(u: number, v: number, rUV: number) {
  brush.position.set(u, v, 0); brush.scale.set(rUV * 2, rUV * 2, 1);
  const prev = renderer.autoClear; renderer.autoClear = false;            // keep earlier strokes
  renderer.setRenderTarget(maskRT); renderer.render(brushScene, brushCam);
  renderer.setRenderTarget(null); renderer.autoClear = prev;
}

const S = 16;
const covRT = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false });
const covScene = new THREE.Scene(); const covCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
covScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: maskRT.texture })));
const buf = new Uint8Array(S * S * 4);
async function cleanPercent(): Promise<number> {
  renderer.setRenderTarget(covRT); renderer.render(covScene, covCam); renderer.setRenderTarget(null);
  await renderer.readRenderTargetPixelsAsync(covRT, 0, 0, S, S, buf);
  let s = 0; for (let i = 0; i < buf.length; i += 4) s += buf[i];
  return (100 * s) / (255 * S * S);
}
```

- **[First-party]** Instanced debris with O(1) removal (ran, three r187). Write matrices straight into `instanceMatrix.array`, remove by copying the last instance over the removed one and lowering `count`. The renderer sorts, merges and uploads `updateRanges` and clears them itself after upload (confirmed in r187 `WebGLAttributes.js`). Calling `clearUpdateRanges()` inside the remove function is a bug: with 400 random removals in one frame it produced a different (wrong) image, while range-only updates produced an image byte-identical to full uploads.

```ts
// ran (three r187). 1,000 instances, 400 random removals in one frame, image identical to a full re-upload.
const inst = new THREE.InstancedMesh(geometry, material, MAX);
inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
inst.frustumCulled = false;                       // or keep culling and call inst.computeBoundingSphere() after edits
const A = inst.instanceMatrix.array as Float32Array;

function setTranslation(i: number, x: number, y: number, z: number) {   // identity rotation, unit scale
  const o = i * 16;
  A[o] = 1; A[o + 5] = 1; A[o + 10] = 1; A[o + 15] = 1; A[o + 12] = x; A[o + 13] = y; A[o + 14] = z;
}
function removeInstance(i: number) {
  const last = inst.count - 1;
  if (i !== last) {
    A.copyWithin(i * 16, last * 16, last * 16 + 16);                    // move last into the hole
    inst.instanceMatrix.addUpdateRange(i * 16, 16);                     // do NOT call clearUpdateRanges() here
    inst.instanceMatrix.needsUpdate = true;
  }
  inst.count = last;                                                    // gameplay arrays must swap the same indices
}
```

- **[First-party]** Counting-sort spatial hash (ran; this is the code behind the timings above):

```ts
// ran. xs/ys: Float32Array positions; world W x W, cell size `cell`, gw = W / cell cells per row.
const start = new Uint32Array(cells + 1), sorted = new Uint32Array(n);
function build() {
  start.fill(0);
  for (let i = 0; i < n; i++) start[((ys[i] / cell) | 0) * gw + ((xs[i] / cell) | 0)]++;
  let acc = 0; for (let c = 0; c < cells; c++) { acc += start[c]; start[c] = acc; } start[cells] = acc;
  for (let i = 0; i < n; i++) { const c = ((ys[i] / cell) | 0) * gw + ((xs[i] / cell) | 0); sorted[--start[c]] = i; }
}
// query: for each cell c overlapping the radius, candidates are sorted[start[c] .. start[c + 1] - 1]
```

- **[First-party]** Height-field talus relaxation, the cheap way to make sand/hay/dust piles slump (ran):

```ts
// ran. H: Float32Array(w * h) of pile heights; material moves downhill when the slope exceeds `talus`.
const talus = 1.0, k = 0.25;
for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
  const i = y * w + x, hc = H[i];
  let d = hc - H[i + 1]; if (d > talus) { const m = (d - talus) * k; H[i] -= m; H[i + 1] += m; }
  d = hc - H[i - 1];     if (d > talus) { const m = (d - talus) * k; H[i] -= m; H[i - 1] += m; }
  d = hc - H[i + w];     if (d > talus) { const m = (d - talus) * k; H[i] -= m; H[i + w] += m; }
  d = hc - H[i - w];     if (d > talus) { const m = (d - talus) * k; H[i] -= m; H[i - w] += m; }
}
```

- **[First-party]** Falling-sand step, bottom-up with alternating horizontal scan direction to avoid drift (ran):

```ts
// ran. g: Uint8Array(w * h), 0 = empty, 1 = sand. Call once per fixed step; `dir` flips every step.
dir = -dir;
for (let y = h - 2; y >= 0; y--) {
  const row = y * w, below = row + w;
  for (let xi = 0; xi < w; xi++) {
    const x = dir > 0 ? xi : w - 1 - xi, i = row + x;
    if (g[i] !== 1) continue;
    if (g[below + x] === 0) { g[below + x] = 1; g[i] = 0; continue; }
    const nx = x + dir, mx = x - dir;
    if (nx >= 0 && nx < w && g[below + nx] === 0) { g[below + nx] = 1; g[i] = 0; }
    else if (mx >= 0 && mx < w && g[below + mx] === 0) { g[below + mx] = 1; g[i] = 0; }
  }
}
```

### Inferences

- Use four representation tiers and decide per content type which tier it lives in:
  1. Field tier (dust, grime, paint, thin sand): one byte per cell in a `Uint8Array`, shown through a data texture. 1024² = 1.05M cells in 1 MB; 4096² = 16.8M cells in 16 MB. This is how "millions" becomes cheap, and it mirrors both Noita's cell grid and the dirt-mask pattern used for PowerWash-style games.
  2. Static scatter tier (straws, leaves, debris lying still): no per-piece objects; positions live in typed arrays and are drawn by chunked `InstancedMesh` or chunk-merged geometry, with swap-remove on pickup. Budget 16 to 64 bytes per piece.
  3. Active tier (pieces currently flying, being sucked in, falling): a fixed-capacity pool of a few hundred to a few thousand pieces in SoA typed arrays with ballistic motion, drag and a ground/height-field test; they return to tier 2, become tier 4, or vanish within seconds.
  4. Aggregate tier (bags, piles, stockpiles, sold goods): plain numbers plus an optional height field or a scaled pile mesh for visuals.
- For a "search through millions of pieces" game (needle in a haystack), simulate the haystack as a height field or layered cell volume plus a hidden target position, and render only a surface layer of instanced straws whose density follows the field; the measured 61 MB for 1M mat4 instances and the per-instance write costs argue for a compact per-instance attribute (for example vec4 position+scale plus a packed rotation/variant byte) through `InstancedBufferGeometry` when counts exceed a few hundred thousand.
- Avoid the common `Object3D` dummy pattern for bulk updates: direct writes into the instance array were 13x faster at 1M instances in my measurement (9.6 ms versus 127.5 ms).
- Prefer the CPU-authoritative mask for gameplay truth: it is exact, deterministic, testable in Node without a GPU, trivially serializable (Key Question 4) and needs no readback. Use the GPU render-target variant only for purely visual high-resolution wetness/streak layers, or when brushes are so large and frequent that CPU stamping shows up in profiles. For 3D objects with UV seams, bake a per-texel world-position table once and stamp in world space so a spray sphere cleans all texels within range regardless of UV layout.
- Per-object masks of 128² to 512² are enough for both visuals and percentage, matching the forum advice that even 128² suffices for a percentage; completion should snap to 100% at a threshold (for example 97 to 99%) with a per-object "ding", as PowerWash's element acknowledgement does.
- "Multilayer dirt" maps directly onto the byte mask: strength per stamp below 255 or a second mask per layer gives tough dirt that needs upgrades.
- Full-grid passes are affordable up to about 1024² per frame on the main thread (4 to 6 ms measured); beyond that, adopt Noita-style chunks with dirty rectangles and only step awake chunks, or move the field into a worker.
- For diggable terrain, use chunked voxels (for example 16³ or 32³ per chunk) with face culling first; add greedy meshing only if triangle counts become the bottleneck, and re-mesh only chunks touched by a dig. A height field is simpler when overhangs/tunnels are not needed.
- Because software rendering charges about 20 µs per instance, a game that draws 100k+ instances cannot be screenshot-tested quickly in a GPU-less container; either expose a debug cap on drawn instances in test mode or draw bulk scatter as chunk-merged geometry or points (which stayed 10x to 30x cheaper there).

### Gaps

- No first-party technical write-up of PowerWash Simulator's dirt rendering was found; the mask/render-target description above is a community reconstruction, and only the design-level facts come from FuturLab staff.
- The engine and meshing algorithm of A Game About Digging A Hole are not confirmed by a primary source; only "existing voxel terrain tech from Solarpunk" is reported.
- Real-GPU limits for instance counts are only anecdotal (forum posts) or vendor claims (PixiJS on an M3, Phaser's "million or more"); I could not measure them.
- I did not fetch the GDC Noita talk itself; the chunk size and threading details come from the 80.lv interview. I also saw an unrelated hobbyist post mention 32×32 chunks for a Noita-like, so treat 64×64 as Noita's reported value rather than a universal constant.
- Compact per-instance attributes through `InstancedBufferGeometry` and world-position-baked stamping are standard techniques but were not executed in this run.

## Key Question 3: Performance budgeting (draw calls, GC, timestep, workers, physics, Steam Deck class hardware)

### Takeaway
Budget structurally: a fixed 60 Hz simulation step decoupled from rendering, no allocations inside per-frame loops, a few hundred visible mesh objects at most, no more than one or two full passes over a 1024² field per frame on the main thread, and custom fake physics for the bulk (Rapier's JS build measured 1.65 MB gzip and is only worth it when true rigid-body behavior is a selling point). The hardware floor is the Steam Deck (4-core Zen 2 APU, 1280×800), where Valve's Verified bar is 30 fps, so aim for 60 fps with roughly 2x headroom on a desktop.

### Cited Findings

- Fixed timestep: accumulate real frame time and run the simulation in constant `dt` steps (`accumulator += frameTime; while (accumulator >= dt) { integrate; accumulator -= dt; }`), render with an interpolation factor between the previous and current state, and clamp the frame time so a slow frame cannot trigger a "spiral of death". — [Gaffer On Games: Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/)
- Garbage collection shows up as a saw-tooth memory graph with pauses; the remedy is "static memory": pre-allocate objects and reuse them through pools instead of allocating per frame. — [web.dev: Static Memory JavaScript with Object Pools](https://web.dev/articles/speed-static-mem-pools)
- MDN's WebGL guidance: batch draw calls (for example 1,000 sprites into one draw call), use atlases, and avoid `getError`, `getParameter` and CPU `readPixels` in the frame loop because they force the pipeline to finish and a synchronous round trip. — [MDN: WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)
- About 19,000 individual meshes ran "under 20fps" on the three.js manual author's machine until merged into one geometry. — [three.js manual: Optimize Lots of Objects](https://threejs.org/manual/pages/optimize-lots-of-objects.html)
- On a 4,000-mesh scene (r183, RTX 4090) the CPU side of `render()` alone cost 4.5 ms with `WebGLRenderer` and about 10 ms with `WebGPURenderer` (one user's measurement; the thread attributes the WebGPU figure to per-object uniform/bind-group overhead). — [three.js forum](https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904)
- Rendering can move off the main thread with `canvas.transferControlToOffscreen()` and a module worker, but workers cannot touch the DOM or receive input events, so input must be proxied by message. — [three.js manual: OffscreenCanvas](https://threejs.org/manual/pages/offscreencanvas.html)
- `OffscreenCanvas` is transferable and usable in workers; `transferToImageBitmap()` hands a frame back. — [MDN: OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas)
- `SharedArrayBuffer` requires a secure context and cross-origin isolation, that is, `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` response headers. — [MDN: SharedArrayBuffer](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer)
- Noita keeps a dirty rectangle per 64×64 chunk so settled regions cost nothing, and threads the rest in a 4-pass checker pattern. — [80.lv: Noita interview](https://80.lv/articles/noita-a-game-based-on-falling-sand-simulation/)
- Rapier (Dimforge) spent 2025 on web performance: a new dynamic BVH, persistent islands, SIMD npm packages, a sparse voxel collider ("first general-purpose rigid-body physics engine to support voxels explicitly"), and "the fastest Rapier NPM package… between 2x and 5x faster than" the 2024 one. — [Dimforge: The year 2025 in Dimforge](https://dimforge.com/blog/2026/01/09/the-year-2025-in-dimforge)
- Rapier's Q3 2026 report mentions soft bodies in the Rust crate (v0.36) and a GPU engine named Nexus. — [Dimforge Q3 2026 technical report](https://dimforge.com/blog/2026/10/25/dimforge-Q3-technical-report)
- Rapier JS packaging: `@dimforge/rapier3d` needs a bundler that can load WASM; the `-compat` packages embed the WASM as base64 and need `await RAPIER.init()` before use; the simulation advances with `world.step()`. The current user guide is labeled JavaScript 0.21. — [Rapier JS getting started](https://rapier.rs/docs/user_guides/javascript/getting_started_js)
- All Rapier npm variants (`@dimforge/rapier3d`, `rapier2d`, `rapier3d-compat`, `rapier3d-simd`, `rapier3d-simd-compat`, `rapier3d-deterministic`) are at 0.21.0, published 2026-09-25. Alternatives: `matter-js` 0.20.0 (last release 2024), `planck` 1.5.1. — [registry: rapier3d-compat](https://registry.npmjs.org/@dimforge/rapier3d-compat); [registry: matter-js](https://registry.npmjs.org/matter-js); [registry: planck](https://registry.npmjs.org/planck)
- Steam Deck hardware: AMD APU with Zen 2 4 cores / 8 threads at 2.4 to 3.5 GHz, 8 RDNA 2 compute units (1.6 TFlops), 4 to 15 W, 16 GB LPDDR5, 1280×800 display (OLED model 7.4 inch, up to 90 Hz), SteamOS 3 (Arch based). — [Steam Deck tech specs](https://www.steamdeck.com/en/tech)
- Up to 8 GB of the Deck's memory can be used as GPU memory. — [Steamworks: Steam Deck FAQ](https://partner.steamgames.com/doc/steamdeck/faq)
- Verified performance bar: the default configuration must reach a "playable framerate. On Steam Deck, this is 30fps at 800p, and on Steam Machine… 30fps at 1080p"; the game must support 1280×800 (preferred) or 1280×720; the "smallest on-screen font character should never fall below 9 pixels in height at 1280x800". — [Steamworks: Steam Deck compatibility review](https://partner.steamgames.com/doc/steamdeck/compat)
- The Long Animation Frames API (Chrome 123+) reports frames over 50 ms with script attribution through `PerformanceObserver` type `'long-animation-frame'`, including `blockingDuration`. — [Chrome for Developers: Long Animation Frames API](https://developer.chrome.com/docs/web-platform/long-animation-frames)

#### First-party measurements

- **[First-party]** CPU cost of three.js per-object submission, separate from GPU work (same harness as Key Question 2): `renderer.render()` JS time was 5 ms for 1,000 separate meshes, 12 ms for 5,000 and 47 ms for 20,000 (one material, frustum culling off).
- **[First-party]** Main-thread budgets implied by the Key Question 2 tables: one falling-sand or talus pass over 1024² costs 4 to 6 ms; 2048² costs 21 to 29 ms and therefore cannot run every frame without chunking; rebuilding a spatial hash for 100k points costs 3 ms; rewriting 1M mat4 translations costs about 10 ms; `putImageData` of 1024² costs 2.6 ms.
- **[First-party]** Rapier bundle weight: a Vite 8 production build importing `@dimforge/rapier3d-compat` 0.21.0 emitted 4,333 KB minified / 1,651 KB gzip (WASM embedded as base64).
- **[First-party]** A module worker rendering WebGL2 into a transferred `OffscreenCanvas` worked in headless Chromium 159: the worker has its own `requestAnimationFrame`, ran at 60 callbacks per second, and the page screenshot showed the worker-rendered color.
- **[First-party]** Without COOP/COEP headers `crossOriginIsolated` is false and `SharedArrayBuffer` is undefined; serving the document with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` made `crossOriginIsolated` true, `SharedArrayBuffer` available and `performance.measureUserAgentSpecificMemory` defined. `performance.memory` (Chromium-only) exists either way, and `'long-animation-frame'` is in `PerformanceObserver.supportedEntryTypes`.
- **[First-party]** Fixed-step loop (ran): driven by `requestAnimationFrame`, the loop below executed 61 steps in 1 s of real time and produced state hashes identical to calling `step()` the same number of times directly, i.e. the simulation result depends only on the step count, not on frame pacing.

```ts
// ran (the render(alpha) call is the interpolation step from the Gaffer article; the test hashed sim state only)
const DT = 1 / 60;
let acc = 0, last: number | undefined;
function frame(tMs: number) {
  if (last === undefined) last = tMs;
  let ft = (tMs - last) / 1000; last = tMs;
  if (ft > 0.25) ft = 0.25;                 // clamp after tab switches or long frames
  acc += ft;
  while (acc >= DT) { step(); acc -= DT; }  // step() never reads the clock, only DT and seeded RNG
  render(acc / DT);                         // alpha for interpolating visuals between the last two states
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

### Inferences

- Suggested frame budget for 60 fps (16.7 ms) on a mid desktop, leaving roughly 2x headroom for a Steam Deck class CPU: simulation step at most 3 to 4 ms, renderer JS submit at most 3 to 4 ms, everything else (UI, audio scheduling, uploads) under 2 ms. From the measured 5 ms per 1,000 meshes, keep visible mesh objects in the low hundreds and put everything numerous into instanced, merged or texture-driven draws.
- Hot-loop rules for the builder agent: typed arrays in struct-of-arrays layout for all bulk state; module-level scratch vectors/matrices instead of `new` inside loops; fixed-capacity pools with swap-remove for particles and active pieces; no per-frame closures, array `map`/`filter`, string building or object literals in the step or render path; update DOM HUD text only when the displayed value changes.
- Upload discipline: use update ranges for partial buffer edits, re-upload data textures only when dirty, and keep per-frame upload volume to a few megabytes; never call synchronous `readPixels` during play (keep it for tests).
- Keep the simulation on the main thread unless profiling proves otherwise. A worker adds input proxying, loses DOM access, needs COOP/COEP for shared memory, and (first-party, Key Question 8) is not driven by Playwright's fake clock. If a field larger than 1024² must update every frame, first try Noita-style awake-chunk lists, then a worker that owns the field and posts transferable buffers.
- Physics: implement the bulk as fake physics (ballistic arcs, drag, ground or height-field collision, suction toward a nozzle as a force field, settle-and-convert to static scatter). Add Rapier only for a small number of hero bodies if the design needs tumbling/stacking; its voxel collider is a possible fit for diggable terrain, but it adds 1.65 MB gzip and an async init to the boot path.
- Resolution scaling is the main GPU lever on the Deck: render the 3D canvas at 1280×800 (device pixel ratio 1), cap `setPixelRatio` at 1 to 1.5 elsewhere, and expose a render-scale option; with the Verified floor at 30 fps and the OLED panel at up to 90 Hz, do not tie simulation speed to refresh rate.
- Use `renderer.info.render.calls`/`triangles` and CPU timers as test-time budgets (for example assert draw calls under 300 in a representative scene) rather than fps, because headless fps is not meaningful (Key Question 8).

### Gaps

- No measurement on real Steam Deck hardware (mine or published) for WebGL in Chromium/Electron was found; the 2x headroom figure is my assumption, not a measured ratio.
- I found no published bodies-per-frame numbers for Rapier's JavaScript build; "2x to 5x faster than 2024" is the vendor's relative claim.
- I did not measure GC pause lengths; the guidance rests on the web.dev article and common practice.
- Whether cross-origin isolation (for `SharedArrayBuffer`) is easy to enable inside Electron or on portals such as itch.io was not researched.

## Key Question 4: Saving (compact world state, storage limits, versioning, autosave, export strings, offline progress)

### Takeaway
Split the save into a small versioned JSON "meta" record and binary world blobs encoded as bitsets or bytes and then deflated: a 16.7M-cell binary mask compressed to about 81 to 84 KB in 30 to 45 ms in my measurements. Store them in IndexedDB (binary, asynchronous, large quota), keep localStorage only for tiny settings or a fallback copy (5 MiB limit), autosave about every 30 s and when the page is hidden, migrate through a numbered patch ladder, and offer export/import as a prefixed base64 string.

### Cited Findings

- Web Storage is limited to 10 MiB per origin in total: 5 MiB for `localStorage` and 5 MiB for `sessionStorage`; exceeding it throws `QuotaExceededError`. — [MDN: Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- Quotas for IndexedDB/Cache/OPFS: Chromium lets an origin use up to 60% of total disk; Firefox best-effort mode allows the smaller of 10% of disk or 10 GiB per group, persistent mode up to 50% (capped at 8 TiB); Safari allows about 60% for browser apps and about 15% for apps embedding a WebView. — [MDN: Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- Eviction: best-effort data is evicted least-recently-used and all of an origin's data goes at once; `navigator.storage.persist()` requests persistent storage; Safari additionally deletes script-created data after 7 days of browser use without user interaction with the site (when cross-site tracking prevention is on); `navigator.storage.estimate()` reports usage and quota. — [MDN: Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- "LocalStorage should be avoided because it is synchronous and will block the main thread. It is limited to about 5MB and can contain only strings"; IndexedDB, OPFS and the Cache API are the recommended stores. — [web.dev: Storage for the web](https://web.dev/articles/storage-for-the-web)
- `CompressionStream` (gzip, deflate, deflate-raw) is used through `stream.pipeThrough(new CompressionStream(format))` and is available in workers. — [MDN: CompressionStream](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream)
- Compression libraries and versions: `fflate` 0.8.4 (2026-12-07), `pako` 3.0.3, `lz-string` 1.5.0; IndexedDB helpers `idb` 8.0.4 and `idb-keyval` 6.3.0. — [registry: fflate](https://registry.npmjs.org/fflate); [registry: pako](https://registry.npmjs.org/pako); [registry: lz-string](https://registry.npmjs.org/lz-string); [registry: idb](https://registry.npmjs.org/idb); [registry: idb-keyval](https://registry.npmjs.org/idb-keyval)
- Reference implementation from a long-lived incremental game, Antimatter Dimensions (open source). Its save lives in `localStorage` under the key `dimensionSave`. The serializer pipeline is `JSON.stringify` → `TextEncoder` → `pako.deflate` → `btoa` → character replacement (strip `=`, `0`→`0a`, `+`→`0b`, `/`→`0c`), wrapped with the prefix `AntimatterDimensionsSavefileFormat`, a format version (`AAB`) and an end marker. Files: `src/core/storage/storage.js`, `src/core/storage/serializer.js`. — [Antimatter Dimensions source](https://github.com/IvarK/AntimatterDimensionsSourceCode)
- Its migrations are a numbered table (`patches: { 1: player => …, 2: … }`) applied in order while `player.version` is below each number (current `version: 25`). File: `src/core/storage/migrations.js`. — [Antimatter Dimensions source](https://github.com/IvarK/AntimatterDimensionsSourceCode)
- Its defaults: `autosaveInterval: 30000` ms, `updateRate: 33` ms, `offlineProgress: true`, `offlineTicks: 1e5`, `hibernationCatchup: true`; offline time is simulated in a bounded number of ticks (the tick count is the smaller of the configured default and elapsed time divided by 33 ms, capped at 1e6, with the comment "Ticks should never be shorter than 33ms"), so long absences use larger ticks rather than more ticks. It also keeps automatic backup slots (online every 1 min, 5 min, 20 min, 1 h; offline after 10 min, 1 h, 5 h; plus a reserve slot). Files: `src/core/player.js`, `src/core/storage/storage.js`. — [Antimatter Dimensions source](https://github.com/IvarK/AntimatterDimensionsSourceCode)
- Valve's guidance for Deck titles: use Steam Cloud so saves follow the player between PC and Deck, but keep graphics settings per device. — [Steamworks: Steam Deck recommendations](https://partner.steamgames.com/doc/steamdeck/recommendations)
- A third-party Electron-on-Steam toolkit warns to keep window state out of cloud-synced saves ("a desktop's 2560x1440 bounds arriving on a 1280x800 Steam Deck through Steam Cloud"). — [steam-electron-build README](https://github.com/alexanderthurn/steam-electron-build)

#### First-party measurements

- **[First-party]** Compressing a binary cell grid with 400 random circular cleared regions (Chromium 159; fflate level 6). Method: pack one bit per cell, then compare run-length + varint against deflate.

| Grid | Raw bytes (1 per cell) | Bitset | RLE runs → varint bytes | fflate deflate of bitset | `CompressionStream('deflate-raw')` of bitset |
|---|---|---|---|---|---|
| 1024² (1.05M cells) | 1,048,576 | 131,072 B | 6,646 runs → 9,031 B | 8,936 B in 6.4 ms | 8,274 B in 5.7 ms |
| 2048² (4.2M cells) | 4,194,304 | 524,288 B | → 47,742 B | 47,223 B in 28.8 ms | 45,317 B in 15.5 ms |
| 4096² (16.7M cells) | 16,777,216 | 2,097,152 B (pack 44.4 ms) | 55,195 runs in 25.6 ms → 80,732 B | 84,335 B in 36.1 ms | 80,968 B in 27.3 ms |

- **[First-party]** Deflating the unpacked byte-per-cell array directly was 10x slower (376.6 ms for 4096²), so pack to bits first. Inflating the 4096² bitset took 18.1 ms; base64 of the compressed 4096² result was 112,448 characters produced in 0.4 ms. `Uint8Array.prototype.toBase64` and `Uint8Array.fromBase64` exist natively in Chromium 159.
- **[First-party]** `localStorage`: the largest single value accepted was about 5,242,368 characters (then `QuotaExceededError`); writing 1M characters took 3.5 ms and reading 0.2 ms, synchronously on the main thread.
- **[First-party]** IndexedDB put / get of a `Uint8Array` (round-trips as `Uint8Array`, no base64 needed): 1 MiB 16.9 / 3.9 ms, 16 MiB 48.4 / 43.9 ms, 64 MiB 240.8 / 171.4 ms. `navigator.storage.estimate().quota` was 10 GiB in the headless profile and `navigator.storage.persist()` returned false there.
- **[First-party]** Field codec, export string and migration ladder (ran under Node 22 with fflate 0.8.4): the round trip of a 1024² field was bit-exact at 10,318 bytes; the import function rejected garbage, corrupt base64 and saves from a newer version, and upgraded a version-0 object through three patches.

```ts
// ran (Node 22 + fflate 0.8.4). World field: 12-byte header + deflate(bitset).
import { deflateSync, inflateSync, strToU8, strFromU8 } from 'fflate';

export function encodeBinaryField(cells: Uint8Array, w: number, h: number): Uint8Array {
  const n = w * h, bits = new Uint8Array((n + 7) >> 3);
  for (let i = 0; i < n; i++) if (cells[i]) bits[i >> 3] |= 1 << (i & 7);
  const body = deflateSync(bits, { level: 6 });
  const out = new Uint8Array(12 + body.length), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x44495254, false);   // magic 'DIRT'
  dv.setUint16(4, 1, true);             // codec version
  dv.setUint16(6, 0, true);             // encoding id: 0 = bitset + deflate
  dv.setUint16(8, w, true); dv.setUint16(10, h, true);
  out.set(body, 12);
  return out;
}
export function decodeBinaryField(blob: Uint8Array) {
  const dv = new DataView(blob.buffer, blob.byteOffset, blob.byteLength);
  if (dv.getUint32(0, false) !== 0x44495254) throw new Error('bad magic');
  if (dv.getUint16(4, true) !== 1) throw new Error('unknown codec version');
  const w = dv.getUint16(8, true), h = dv.getUint16(10, true), n = w * h;
  const bits = inflateSync(blob.subarray(12)), cells = new Uint8Array(n);
  for (let i = 0; i < n; i++) cells[i] = (bits[i >> 3] >> (i & 7)) & 1;
  return { w, h, cells };
}
```

```ts
// ran. Meta save: versioned JSON, numbered migrations, prefixed export string.
const SAVE_PREFIX = 'DUSTSAVE1:';
const CURRENT_VERSION = 3;
const migrations: Record<number, (s: any) => void> = {
  1: (s) => { s.upgrades = s.upgrades ?? {}; },
  2: (s) => { s.money = s.cash ?? 0; delete s.cash; },
  3: (s) => { s.stats = { piecesCleared: s.cleared ?? 0 }; delete s.cleared; },
};
export function migrate(s: any) {
  if (typeof s.version !== 'number') throw new Error('not a save');
  if (s.version > CURRENT_VERSION) throw new Error('save is from a newer build');
  while (s.version < CURRENT_VERSION) { const next = s.version + 1; migrations[next](s); s.version = next; }
  return s;
}
const toB64 = (u8: Uint8Array) => { let str = ''; const CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) str += String.fromCharCode.apply(null, u8.subarray(i, i + CH) as any);
  return btoa(str); };
const fromB64 = (b64: string) => { const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; };
export const exportSave = (state: object) => SAVE_PREFIX + toB64(deflateSync(strToU8(JSON.stringify(state)), { level: 9 }));
export function importSave(text: string) {
  const t = text.trim();
  if (!t.startsWith(SAVE_PREFIX)) throw new Error('not a save string');
  return migrate(JSON.parse(strFromU8(inflateSync(fromB64(t.slice(SAVE_PREFIX.length))))));
}
```

```ts
// ran (Chromium 159). Minimal IndexedDB key-value store; Uint8Array values round-trip unchanged.
const db: IDBDatabase = await new Promise((res, rej) => {
  const rq = indexedDB.open('game', 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore('s');
  rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
});
const put = (key: string, val: unknown) => new Promise<void>((res, rej) => {
  const tx = db.transaction('s', 'readwrite'); tx.objectStore('s').put(val, key);
  tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
});
const get = <T>(key: string) => new Promise<T | undefined>((res, rej) => {
  const rq = db.transaction('s', 'readonly').objectStore('s').get(key);
  rq.onsuccess = () => res(rq.result as T); rq.onerror = () => rej(rq.error);
});
```

```ts
// ran. Run-length + varint, the dependency-free alternative to deflate for large uniform regions.
function rleVarint(cells: Uint8Array): Uint8Array {       // first run counts cells equal to cells[0]; runs then alternate
  const runs: number[] = []; let cur = cells[0], run = 0;
  for (let i = 0; i < cells.length; i++) { if (cells[i] === cur) run++; else { runs.push(run); cur = cells[i]; run = 1; } }
  runs.push(run);
  const o = new Uint8Array(runs.length * 5); let p = 0;
  for (let v of runs) { while (v > 127) { o[p++] = (v & 127) | 128; v >>>= 7; } o[p++] = v; }
  return o.subarray(0, p);                                // store cells[0] and the dimensions in a header
}
```

```ts
// ran. Offline progress: cap the absence, then simulate a bounded number of larger ticks.
function offlineTicks(elapsedMs: number, tickMs = 1000, maxTicks = 1000) {
  const capped = Math.min(elapsedMs, 8 * 3600 * 1000);            // design choice: at most 8 h counts
  const ticks = Math.min(maxTicks, Math.floor(capped / tickMs));
  return { ticks, dt: ticks ? capped / ticks / 1000 : 0, cappedMs: capped };
}
// 90 s away -> 90 ticks of 1 s; 3 h -> 1,000 ticks of 10.8 s; 3 days -> 1,000 ticks of 28.8 s (8 h cap)
```

### Inferences

- Save layout: (1) `meta` = JSON with `version`, `savedAt` (epoch ms), currencies, upgrades, unlocks, statistics, per-level summary; (2) `world/<levelId>` = binary blob per level or chunk with a small header (magic, codec version, encoding id, dimensions) and deflated payload; (3) `settings` = separate key, never cloud-synced with machine-specific values. Write meta and changed blobs in one IndexedDB transaction so a crash cannot leave them mismatched.
- Choose the encoding by data shape: binary cleaned/dirty masks as bitset + deflate (about 0.005 bytes per cell in my test); multi-level dirt as one byte per cell quantized to 4 or 16 levels before deflate; sparse piece sets (remaining straws) as sorted cell indices with delta + varint, or simply as a bitset over the spawn list so the save stores "which of the deterministic, seed-generated pieces are gone". Regenerating placement from the level seed and saving only removals is the biggest size win for scatter.
- Deltas: track a dirty flag per level/chunk and re-encode only those on autosave; a full 4096² encode costs 30 to 45 ms plus packing (a visible hitch at 60 fps), so encode at most one dirty chunk per frame, encode during a pause/menu, or move encoding to a worker.
- Autosave cadence: every 30 s (the Antimatter Dimensions default) plus on `visibilitychange` to hidden and `pagehide`, plus after purchases; keep one or two rolling backups (for example previous autosave and last session start) so a bad migration or corrupted write is recoverable. The hide-event choice is from general web practice and was not re-verified against documentation in this run.
- Storage choice: IndexedDB for everything binary or larger than a few kilobytes; a tiny localStorage mirror of the meta JSON is acceptable as a fallback when IndexedDB is unavailable. Call `navigator.storage.persist()` once after the first user gesture and treat `false` as normal. Because Safari may delete script-created storage after 7 days without interaction, and because all of an origin's data is evicted together, the export string is a real safety feature for web builds, not a novelty.
- Export/import: `PREFIX + base64(deflate(JSON))` as above; include the world blobs only if they fit (a fully compressed 16.7M-cell binary mask was about 112k base64 characters, well under the roughly 5.24M-character localStorage ceiling and fine for a text area or a downloaded `.txt`). Validate strictly on import: prefix, decode errors, `version` not newer than the build, then migrate, then clamp/repair values.
- Versioning: bump an integer `version` for every schema change and append exactly one migration function per bump; never edit old migrations; add a unit test that loads a frozen fixture of every historical version.
- Offline progress: prefer a closed-form credit (rate × capped time) for passive income; when automation must be simulated, use the capped-tick pattern above with `dt` scaled up, and show a "while you were away" summary. Use `Date.now()` deltas from `savedAt`, clamp negative values (clock changes) to zero, and cap the maximum credited time.

### Gaps

- Compression figures are for binary masks with circular cleared regions; I did not measure multi-level (grayscale) masks or noisy patterns, which will compress worse.
- Where an Electron build should write saves so that Steam Auto-Cloud picks them up (paths per OS, file naming, conflict handling) was not researched.
- Storage partitioning inside third-party iframes (for example itch.io embeds) and its effect on IndexedDB persistence was not researched.
- I did not test OPFS; it exists in Chromium 159 (`navigator.storage.getDirectory` is defined) but IndexedDB already met the need.

## Key Question 5: Big numbers and number formatting

### Takeaway
Plain IEEE-754 doubles are enough unless the economy is designed to exceed about 1.8e308 (or needs exact integers above 2^53); if it is, break_infinity.js 2.2.0 (4.2 KB gzip) is the standard drop-in. In all cases write your own short-suffix formatter, because `Intl.NumberFormat` compact notation stops at trillions.

### Cited Findings

- break_infinity.js is a replacement for decimal.js aimed at incremental games: it handles numbers "up to as much as 1e9e15" and trades accuracy for speed. Its README benchmarks against decimal.js show 2.5x to 2.9x faster construct/add/multiply, 121x faster `log10`, 401x faster `exp`, 442x faster `pow`, and a 4.5x improvement in Antimatter Dimensions script time. — [break_infinity.js README](https://github.com/Patashu/break_infinity.js)
- break_eternity.js extends the range to 10^^1e308 using a sign/layer/magnitude representation with execution time "comparable (within 2x/0.5x…)" to break_infinity; its log functions return `Decimal`. Its README states break_infinity "maxes out at 1e1e308". — [break_eternity.js README](https://github.com/Patashu/break_eternity.js); contradicted on the break_infinity limit by [break_infinity.js README](https://github.com/Patashu/break_infinity.js), which says "1e9e15"
- decimal.js is an arbitrary-precision decimal type (exactness over speed). — [decimal.js README](https://github.com/MikeMcl/decimal.js)
- Versions: `break_infinity.js` 2.2.0 (published 2023-02-26), `break_eternity.js` 2.2.2 (2026-11-13), `decimal.js` 10.6.0. — [registry: break_infinity.js](https://registry.npmjs.org/break_infinity.js); [registry: break_eternity.js](https://registry.npmjs.org/break_eternity.js); [registry: decimal.js](https://registry.npmjs.org/decimal.js)
- break_infinity.js 2.2.0 ships closed-form purchase helpers in its type definitions: `Decimal.affordGeometricSeries(resourcesAvailable, priceStart, priceRatio, currentOwned)`, `Decimal.sumGeometricSeries(numItems, priceStart, priceRatio, currentOwned)`, and arithmetic-series equivalents; a value is `mantissa * 10^exponent` (`Decimal.fromMantissaExponent`). — [break_infinity.js 2.2.0 type definitions (package file `dist/index.d.ts`)](https://unpkg.com/break_infinity.js@2.2.0/dist/index.d.ts)
- `Intl.NumberFormat` supports `notation: "standard" | "scientific" | "engineering" | "compact"` and `compactDisplay: "short" | "long"`. — [MDN: Intl.NumberFormat() constructor](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat)
- Ready-made incremental-game notation packages exist but are old: `@antimatter-dimensions/notations` 3.2.0 (2022), `swarm-numberformat` 0.4.0 (2017); the general formatter `numbro` is at 2.5.0. — [registry: @antimatter-dimensions/notations](https://registry.npmjs.org/@antimatter-dimensions/notations); [registry: swarm-numberformat](https://registry.npmjs.org/swarm-numberformat); [registry: numbro](https://registry.npmjs.org/numbro)

#### First-party measurements

- **[First-party]** `new Intl.NumberFormat('en-US', { notation: 'compact' })` in Chromium 159 printed 1234 → "1.23K", 1.5e6 → "1.5M", 2.5e9 → "2.5B", 3.2e12 → "3.2T", 4.1e15 → "4100T", 5e18 → "5,000,000T"; scientific notation printed "4.1E15". `Number.MAX_VALUE` is 1.797e308 and `Number.MAX_SAFE_INTEGER` is 9007199254740991.
- **[First-party]** Bundle cost (Vite 8 production build, minified / gzip): break_infinity.js 16.8 KB / 4.2 KB; break_eternity.js 46.8 KB / 12.6 KB.
- **[First-party]** Formatter and buy-max math (ran under Node 22). The formatter below printed 999 → "999", 999.99 → "999", 1000 → "1.00K", 15999 → "15.9K", 999999 → "999K", 1e6 → "1.00M", 4.1e15 → "4.10Qa", 9.99e35 → "999Dc", 1e36 → "1.00e36", 1.7e308 → "1.70e308", and a scan of 216 tier-boundary values produced no "1000K"-style output. The closed-form max-affordable formula matched a brute-force purchase loop in 20,000 of 20,000 random cases (ratio 1.05 to 1.55, up to 60 owned, money up to 1e12).

```ts
// ran (Node 22)
const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
export function fmt(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  const sign = n < 0 ? '-' : '', a = Math.abs(n);
  if (a < 1000 && Number.isInteger(a)) return sign + a;
  let tier = a < 1000 ? 0 : Math.floor(Math.log10(a) / 3);
  let scaled = a / 10 ** (tier * 3);
  if (scaled >= 1000) { tier++; scaled /= 1000; } else if (tier > 0 && scaled < 1) { tier--; scaled *= 1000; }
  if (tier >= SUFFIXES.length) return sign + a.toExponential(2).replace('e+', 'e');
  const d = scaled < 10 ? 2 : scaled < 100 ? 1 : 0, p = 10 ** d;
  return sign + (Math.floor(scaled * p + 1e-9) / p).toFixed(d) + SUFFIXES[tier];   // floor: never show more than the player has
}

// Geometric upgrade costs: price of the next unit = base * r^owned.
export const costOf = (base: number, r: number, owned: number) => base * r ** owned;
export const sumCost = (base: number, r: number, owned: number, n: number) => base * r ** owned * (r ** n - 1) / (r - 1);
export const maxAffordable = (money: number, base: number, r: number, owned: number) =>
  Math.max(0, Math.floor(Math.log(1 + money * (r - 1) / (base * r ** owned)) / Math.log(r) + 1e-9));
```

### Inferences

- A short "sell and upgrade" optimization sim with a finite ending almost never needs more than doubles: keep currencies as `number`, design the cost curve so the last upgrade costs well below 1e15 if exact integer display matters (above 2^53 ≈ 9.007e15 integers are no longer exact), and store counts of pieces as integers in typed arrays.
- If the design wants runaway late-game numbers, adopt break_infinity.js from the start (retrofitting a Decimal type across an economy is error prone) and serialize values as strings; break_eternity.js is only for tetration-scale games and costs three times the bytes.
- Floor, never round up, when displaying affordability-relevant values (the formatter above floors), keep 3 significant digits, switch to scientific notation after the last named suffix, and offer a settings toggle between suffix and scientific notation.
- Use fixed-width or tabular-number styling (`font-variant-numeric: tabular-nums`) for HUD counters so digits do not jitter; this is a CSS practice I did not verify against documentation in this run.
- Put all economy math (costs, yields, buy-max) in pure functions in the simulation core so Vitest can assert properties such as "max affordable equals brute force" and "every upgrade is affordable within N minutes of optimal play".

### Gaps

- The break_infinity upper limit is stated differently by its own README ("1e9e15") and by break_eternity's README ("1e1e308"); I did not test it.
- I did not benchmark Decimal libraries against doubles in this run; the speed figures are the libraries' own README numbers.
- Localized suffix conventions (long scale, non-English abbreviations) were not researched.

## Key Question 6: Game-feel audio without assets

### Takeaway
ZzFX 1.4.0 (about 1 KB gzip) is enough for all sound effects: define each sound as a parameter array, pre-build its samples once at load (`ZZFXSound`), and play it with randomized pitch, a per-sound minimum gap and a global voice cap. Create or resume the `AudioContext` only after the first user gesture; add ZzFXM or a small Web Audio sequencer if music is wanted, and skip Howler/Tone unless audio files or complex scheduling appear.

### Cited Findings

- ZzFX is a procedural sound-effect generator that is "Less than 1 kilobyte when compressed", MIT licensed, driven by 20 parameters; usage is `zzfx(...[,,925,.04,.3,.6,1,.3,,6.27,-184,.09,.17])`. — [ZzFX README](https://github.com/KilledByAPixel/ZzFX)
- ZzFX 1.4.0 module API (package file `ZzFX.js`): `ZZFX.volume = .3`, `ZZFX.sampleRate = 44100`, `ZZFX.audioContext = new AudioContext` created when the module is imported, `ZZFX.play(...params)`, `ZZFX.playSamples(sampleChannels, volumeScale = 1, rate = 1, pan = 0, loop = false)` returning the `AudioBufferSourceNode`, `ZZFX.buildSamples(volume, randomness, frequency, attack, sustain, release, shape, shapeCurve, slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime, noise, modulation, bitCrush, delay, sustainVolume, decay, tremolo, filter)`, `ZZFX.getNote(semitoneOffset = 0, rootNoteFrequency = 440)`, and `class ZZFXSound` whose constructor caches samples and whose `play(volume = 1, pitch = 1, randomnessScale = 1, pan = 0, loop = false)` applies random pitch through `playbackRate`. — [zzfx 1.4.0 package source](https://unpkg.com/zzfx@1.4.0/ZzFX.js); repository [ZzFX](https://github.com/KilledByAPixel/ZzFX)
- ZzFXM is a tiny music renderer on top of ZzFX: `zzfxM(...song)` builds sample data that `zzfxP(...songData)` plays; songs use a MOD-like structure (instruments, patterns, sequence, BPM) and there is a tracker tool. — [ZzFXM README](https://github.com/keithclark/ZzFXM)
- jsfxr is a JavaScript port of sfxr: `import { sfxr } from "jsfxr"; sfxr.play(sfxr.generate("pickupCoin"))`; presets are pickupCoin, laserShoot, explosion, powerUp, hitHurt, jump, blipSelect, synth, tone, click, random; sounds can be stored as JSON definitions from sfxr.me. — [jsfxr README](https://github.com/chr15m/jsfxr)
- Howler.js defaults to Web Audio with an HTML5 Audio fallback, is "7kb gzipped", supports audio sprites and `rate()`, and has a default `pool` of 5 per sound. — [howler.js README](https://github.com/goldfire/howler.js)
- Tone.js is a Web Audio framework with a transport, synths and effects for interactive music. — [Tone.js README](https://github.com/Tonejs/Tone.js)
- Versions: `zzfx` 1.4.0 (2026-10-01), `jsfxr` 1.4.1 (2026-05-05), `howler` 2.2.4 (2023-09-19), `tone` 15.1.22. — [registry: zzfx](https://registry.npmjs.org/zzfx); [registry: jsfxr](https://registry.npmjs.org/jsfxr); [registry: howler](https://registry.npmjs.org/howler); [registry: tone](https://registry.npmjs.org/tone)
- Chrome's autoplay policy covers Web Audio since Chrome 71: an `AudioContext` created before a user gesture starts in the `suspended` state and must be resumed with `resume()` after a gesture. — [Chrome for Developers: Autoplay policy](https://developer.chrome.com/blog/autoplay)
- MDN's advice: "Create or resume context from inside a user gesture". — [MDN: Web Audio API best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)
- `navigator.getAutoplayPolicy("audiocontext")` reports whether an `AudioContext` would be allowed to start. — [MDN: Autoplay guide for media and Web Audio APIs](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)

#### First-party measurements

- **[First-party]** In headless Chromium 159 the `AudioContext` that ZzFX creates at import is `suspended`; it stayed suspended after a real click and became `running` only after `ZZFX.audioContext.resume()` was called. Contexts created inside Playwright's `page.evaluate` were `running` immediately, so autoplay gating must be tested through the page's own input handlers, not through `evaluate`.
- **[First-party]** `ZZFX.buildSamples` for a 0.94 s sound (41,454 samples) took 17 to 22 ms cold; constructing two `ZZFXSound` objects at load took 36 ms. Building on first play would therefore drop frames.
- **[First-party]** `OfflineAudioContext` rendered 1 s of audio in 3 to 5 ms in headless Chromium, so audio graphs can be asserted (non-silent, expected envelope) in automated tests without speakers.
- **[First-party]** Importing `zzfx` under Node fails with "ReferenceError: AudioContext is not defined" because the context is created at import time; the audio module must not be imported by code that runs in Node unit tests.
- **[First-party]** Bundle cost (Vite 8 production build, minified / gzip): zzfx 1.7 KB / 1.0 KB; howler 36 KB / 9.5 KB.
- **[First-party]** The manager below ran in headless Chromium: `playSfx` returned false while the context was suspended; after a click the state was `running`; a combo pitch of 7 semitones produced `playbackRate` 1.455 (center 1.498, randomized by the sound's 5% randomness); 10 immediate repeats of the same sound were all rejected by the 40 ms gap; of 40 gap-free "tick" requests 15 were accepted before the 16-voice cap; 1.5 s later the active-voice counter was back to 0.

```ts
// ran (headless Chromium 159, zzfx 1.4.0)
import { ZZFX, ZZFXSound } from 'zzfx';

type Entry = { sound: ZZFXSound; lastAt: number; minGapMs: number };
const sounds = new Map<string, Entry>();
let active = 0;
const MAX_VOICES = 16;

export function defineSfx(name: string, params: (number | undefined)[], minGapMs = 40) {
  sounds.set(name, { sound: new ZZFXSound(params), lastAt: -1e9, minGapMs });   // builds and caches samples now
}
export function unlockAudio() {                       // call from the first pointerdown / keydown
  if (ZZFX.audioContext.state !== 'running') return ZZFX.audioContext.resume();
}
export function playSfx(name: string, volume = 1, pitch = 1, pan = 0): boolean {
  const v = sounds.get(name);
  if (!v || ZZFX.audioContext.state !== 'running') return false;
  const now = performance.now();
  if (now - v.lastAt < v.minGapMs || active >= MAX_VOICES) return false;        // no machine-gun stacking
  v.lastAt = now;
  const src = v.sound.play(volume, pitch, 1, pan);                             // AudioBufferSourceNode
  if (!src) return false;
  active++; src.addEventListener('ended', () => { active--; });
  return true;
}
export const comboPitch = (combo: number) => 2 ** (Math.min(combo, 12) / 12);   // +1 semitone per combo step, capped at an octave

defineSfx('pickup', [, , 925, .04, .3, .6, 1, .3, , 6.27, -184, .09, .17]);
window.addEventListener('pointerdown', () => { void unlockAudio(); });
```

- **[First-party]** Continuous tool bed (vacuum, washer hiss) from looped noise through a low-pass filter with a smoothed gain; rendered in `OfflineAudioContext`, RMS rose from 0.0034 in the first 10 ms to 0.0429 in the last 500 ms, confirming the fade-in works:

```ts
// ran (graph verified offline; in the game use the live AudioContext and call setTargetAtTime to fade in/out with the tool)
const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);          // 1 s of white noise
const d = nb.getChannelData(0); let s = 1;
for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; }
const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 800;   // raise with tool power
const g = ctx.createGain(); g.gain.value = 0;
src.connect(lp).connect(g).connect(ctx.destination); src.start();
g.gain.setTargetAtTime(0.3, ctx.currentTime, 0.05);                       // tool on; use 0 for tool off
```

### Inferences

- Sound set for this genre, all procedural: a soft per-piece tick with pitch randomization (rate limited to roughly 20 to 30 per second however many pieces are collected in that time), a rising-pitch combo/streak tone (`comboPitch`), a continuous tool bed whose filter cutoff and gain follow tool power and suction load, a bright "element complete" chime, purchase/upgrade confirmations, a low error blip for unaffordable purchases, and UI hover/click ticks.
- Aggregate, do not multiply: when hundreds of pieces are collected in one frame, play one sound whose volume and pitch scale with the count instead of one sound per piece; the per-sound minimum gap plus the voice cap enforce this even if gameplay code forgets.
- Keep audio behind a tiny interface (`AudioPort { play(name, opts) }`) so the simulation core and Node tests never import `zzfx`; the browser entry point injects the real implementation and tests inject a recorder that asserts which cues fired.
- Design sounds with the ZzFX parameter arrays checked into source as data; expose master, SFX and music volume plus a mute toggle and persist them in settings; pause or duck audio on `visibilitychange`.
- ZzFXM is the lowest-cost music option; a simpler alternative that needs no library is a few scheduled oscillators playing a slow generative ambient pad. Howler becomes worthwhile only if recorded audio files are added later; Tone.js only for adaptive music systems.
- Under Electron the autoplay gesture requirement can be lifted with a Chromium switch, but keeping the "resume on first input" path costs nothing and keeps the web build correct; I did not verify the switch name in this run.

### Gaps

- I did not listen to any output (no audio device in the sandbox); verification is limited to node creation, state transitions, rate/voice limiting and offline-rendered RMS levels.
- ZzFXM and jsfxr were not executed in this run; their APIs are quoted from their READMEs.
- Whether Safari/iOS needs anything beyond `resume()` on gesture for ZzFX was not tested.

## Key Question 7: Input (mouse and keyboard, Pointer Lock, gamepad and Steam Deck, touch) and UI scaling

### Takeaway
Support mouse + keyboard and a standard-mapping gamepad simultaneously from day one: Pointer Lock with `unadjustedMovement` and a plain fallback for first-person look, per-frame `navigator.getGamepads()` polling with a radial deadzone, and accumulated (not switched) camera input, because Steam Input presents the Deck's controls as an Xbox controller and Valve recommends accepting mixed input. Lay the HUD out against a 1280×800 reference and scale it with the viewport, keeping the smallest glyphs at 9 px or more at 1280×800 (10 px at the reference if 1280×720 must also pass).

### Cited Findings

- Pointer Lock: `element.requestPointerLock({ unadjustedMovement: true })` returns a Promise in supporting browsers and disables OS mouse acceleration; the call needs transient user activation; calling it immediately after the user left the lock with the default unlock gesture (Esc) fails; state changes arrive as `pointerlockchange` / `pointerlockerror` on `document`; relative motion is read from `movementX` / `movementY`; sandboxed iframes need `allow-pointer-lock`. — [MDN: Pointer Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API); [MDN: Element.requestPointerLock()](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestPointerLock)
- When combining with fullscreen, request pointer lock before `requestFullscreen()` because fullscreen consumes the user activation. — [MDN: Element.requestPointerLock()](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestPointerLock)
- `unadjustedMovement` has been available since Chrome 88. — [web.dev: Disable mouse acceleration](https://web.dev/articles/disable-mouse-acceleration)
- Gamepad API: `gamepadconnected` fires when the user first presses a button or moves an axis on an already-connected pad; games poll `navigator.getGamepads()` every frame inside `requestAnimationFrame`; `mapping === "standard"` identifies the standard layout; buttons expose `pressed` and an analog `value` from 0 to 1, axes range from −1 to 1; Firefox exposes pads only after the user interacts with one. — [MDN: Using the Gamepad API](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API)
- Rumble: `gamepad.vibrationActuator.playEffect("dual-rumble", { startDelay, duration, weakMagnitude, strongMagnitude })` resolves with "complete" or "preempted". — [MDN: GamepadHapticActuator.playEffect()](https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator/playEffect)
- Steam Input gamepad emulation: with it, the player's controller "will show up in your game as an Xbox controller"; on Windows this works by hooking XInput/DirectInput/RawInput/Windows.Gaming.Input, and "On macOS and Linux emulated controller input is provided by a driver"; mapping gyro or trackpads to mouse only works if the game accepts mouse and gamepad input at the same time. — [Steamworks: Steam Input gamepad emulation best practices](https://partner.steamgames.com/doc/features/steam_controller/steam_input_gamepad_emulation_bestpractices)
- Deck Verified input and display rules: the default controller configuration must reach all content without the player changing settings; on-screen glyphs must match the Deck/controller (no mouse or keyboard glyphs); text entry must bring up the on-screen keyboard; the game must support 1280×800 (preferred) or 1280×720; the "smallest on-screen font character should never fall below 9 pixels in height at 1280x800"; any launcher must be controller navigable. The same review now also covers the Steam Machine ("Any game that is Verified on Steam Deck is guaranteed to be Verified on Steam Machine"). — [Steamworks: Steam Deck compatibility review](https://partner.steamgames.com/doc/steamdeck/compat)
- Valve's recommendations: accept mixed input (accumulate mouse and joystick camera input instead of switching modes), support different aspect ratios, avoid launchers. — [Steamworks: Steam Deck recommendations](https://partner.steamgames.com/doc/steamdeck/recommendations)
- A third-party Electron-on-Steam toolkit scales the UI by page zoom relative to a 1280×800 reference (3840×2160 → 2.7x, 1920×1080 → 1.35x, Deck → 1x), prefers Chromium zoom over a CSS `transform` (which desynchronizes element rectangles from canvas pixels) and treats render scale as a fraction of native resolution rather than a device-pixel-ratio cap. — [steam-electron-build README](https://github.com/alexanderthurn/steam-electron-build)
- Anecdote from January 2024: a developer testing in Chrome on the Steam Deck's desktop mode found performance "significantly worse than my M1 Mac Mini" and reported that browsers there saw no gamepads. — [Babylon.js forum](https://forum.babylonjs.com/t/steam-deck-linux-and-chrome-performance/47555)

#### First-party measurements

- **[First-party]** On headless Linux Chromium 159, `requestPointerLock({ unadjustedMovement: true })` rejected with "NotSupportedError: The options asked for in this request are not supported on this platform.", and the fallback `requestPointerLock()` then succeeded (`document.pointerLockElement` set). The fallback path is therefore required, not optional.
- **[First-party]** With pointer lock active, Playwright's `page.mouse.move` produced real `movementX/Y` deltas (for example [20, 13]) in new headless mode (`channel: 'chromium'`) but [0, 0] in the default headless shell.
- **[First-party]** `navigator.getGamepads()` returns only nulls in headless Chromium; replacing it from `page.addInitScript` with a function returning a stub pad object worked and drove the game code.
- **[First-party]** Pointer lock with fallback (ran):

```ts
// ran (headless Chromium 159: the first call rejects with NotSupportedError, the fallback locks)
canvas.addEventListener('click', async () => {
  try {
    const p = canvas.requestPointerLock({ unadjustedMovement: true }) as unknown as Promise<void> | undefined;
    if (p) await p;                                   // older engines return undefined
  } catch {
    try { await canvas.requestPointerLock(); } catch { /* user must click again, e.g. right after Esc */ }
  }
});
document.addEventListener('pointerlockchange', () => { const locked = document.pointerLockElement === canvas; /* pause when not locked */ });
document.addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) { lookDX += e.movementX; lookDY += e.movementY; } });
```

- **[First-party]** Gamepad polling with a radial deadzone and edge detection (ran against a stub pad): axes (0.05, −0.8) became (0.048, −0.765), right stick 0.5 became 0.412, button 0 reported "just pressed" on the first poll only, and the right trigger read 0.6 from `buttons[7].value`.

```ts
// ran (stubbed pad). Call once per frame; accumulate into the same look/move inputs as mouse and keyboard.
const prevButtons = new Uint8Array(17);
function pollPad(out: { connected: boolean; moveX: number; moveY: number; lookX: number; lookY: number; justPressed: number; trigger: number }) {
  const pad = navigator.getGamepads()[0];
  out.connected = !!pad; if (!pad) return out;
  const dz = (x: number, y: number): [number, number] => {
    const m = Math.hypot(x, y); if (m < 0.15) return [0, 0];
    const k = Math.min(1, (m - 0.15) / 0.85) / m; return [x * k, y * k];
  };
  [out.moveX, out.moveY] = dz(pad.axes[0], pad.axes[1]);
  [out.lookX, out.lookY] = dz(pad.axes[2], pad.axes[3]);
  out.justPressed = 0;
  for (let i = 0; i < pad.buttons.length && i < 17; i++) {
    const p = pad.buttons[i].pressed ? 1 : 0;
    if (p && !prevButtons[i]) out.justPressed |= 1 << i;
    prevButtons[i] = p;
  }
  out.trigger = pad.buttons[7] ? pad.buttons[7].value : 0;
  return out;
}
```

- **[First-party]** UI scale against a 1280×800 reference by scaling the root font size and sizing the HUD in `rem` (ran at six viewports). A 0.75rem label measured 12 px at 1280×800, 10.8 px at 1280×720, 16.2 px at 1920×1080, 21.6 px at 2560×1440 and 32.4 px at 3840×2160; a 0.5625rem (9 px) label fell to 8.1 px at 1280×720 and 7.2 px at 1024×768.

```ts
// ran
function applyUiScale() {
  const s = Math.min(innerWidth / 1280, innerHeight / 800);
  document.documentElement.style.fontSize = 16 * s + 'px';   // all HUD sizes in rem
  return s;
}
addEventListener('resize', applyUiScale); applyUiScale();
```

### Inferences

- Input architecture: one `InputState` struct written by three sources every frame (keyboard/mouse events, gamepad poll, touch) and read by the simulation as abstract actions (move vector, look delta, primary/secondary tool, interact, pause, menu navigation). Never branch gameplay on device type; only prompts/glyphs depend on the last-used device.
- First-person look: sum mouse `movementX/Y` (scaled by sensitivity) and right-stick deflection (scaled by sensitivity × frame time) into the same yaw/pitch each frame; this satisfies Valve's mixed-input recommendation and makes Deck trackpad/gyro-as-mouse work.
- Pause automatically and show a "click to resume" overlay on `pointerlockchange` to unlocked; because a re-lock right after Esc fails, resume only from a fresh click.
- Standard-mapping indices as I remember them from the W3C Gamepad specification (not re-verified in this run): buttons 0 to 3 = A, B, X, Y (bottom, right, left, top); 4/5 = bumpers; 6/7 = triggers (analog `value`); 8/9 = back/start; 10/11 = stick clicks; 12 to 15 = D-pad up, down, left, right; 16 = home; axes 0/1 = left stick, 2/3 = right stick, with positive Y pointing down.
- Default pad bindings that fit a cleaning/digging sim: left stick move, right stick look, right trigger primary tool, left trigger secondary/precision, A interact/confirm, B back, Y upgrade/shop, Start pause, D-pad tool switch; every menu must be reachable with D-pad/stick + A/B and show focus rings.
- Show controller glyphs when the last input came from a pad and keyboard/mouse glyphs otherwise; Verified requires that pad users never see keyboard glyphs. Avoid free-text entry entirely (no save-name typing) so the on-screen-keyboard rule never applies.
- Use `KeyboardEvent.code` (physical keys) for movement bindings so non-QWERTY layouts work, and Pointer Events with `touch-action: none` and pointer capture for drag/tap on touch screens; both are general web practice that I did not re-verify in this run.
- UI scaling rule that follows from the measurements: with a 1280×800 reference, author the smallest text at 0.625rem (10 px) or larger so it is still 9 px at 1280×720, and clamp the scale factor to a minimum (for example 0.9) below that size rather than letting text shrink further. Lay out with CSS grid/flex anchored to the corners so 16:9, 16:10 and ultrawide all work; keep the 3D canvas at full window size and let only the HUD use the scale factor.
- Put the HUD in DOM/CSS over the canvas (crisp text, free layout, accessible to Playwright locators) rather than drawing text in WebGL; update text nodes only when values change.

### Gaps

- Whether the Chromium Gamepad API inside an Electron app in Steam Deck Game Mode reliably sees the Steam Input virtual Xbox pad is inferred from Valve's documentation ("provided by a driver" on Linux) and not verified on a device; the only field report I found is a 2024 desktop-mode browser anecdote saying no pads were seen.
- Rumble through `vibrationActuator` on the Deck/Steam Input path was not verified.
- Touch input on the Deck's screen in an Electron window was not researched.
- I did not test `unadjustedMovement` on Windows or macOS; the rejection I observed is for headless Linux.

## Key Question 8: Testing and verification by an AI agent (headless WebGL/WebGPU, screenshots, debug hooks, determinism, time acceleration, balance simulation, performance)

### Takeaway
An AI agent can verify a WebGL2 game end to end in a GPU-less container: Playwright 1.65.2's headless Chromium renders WebGL2 through SwiftShader with its default arguments, `page.screenshot()` captures the canvas reliably, `page.clock` gives exact control of main-thread time (10 simulated seconds of a fixed-step loop in 47 ms), and a `window.__game` hook over a seeded fixed-step simulation makes state assertions deterministic. Judge performance with CPU timers, draw-call counts and Node-side simulation runs, never with headless fps: software rendering distorts GPU cost (instancing costs about 20 µs per instance there) and `requestAnimationFrame` cadence hides it.

### Cited Findings

- Playwright downloads a regular Chromium build for headed runs and a separate "chromium headless shell" for headless runs; `npx playwright install --with-deps --only-shell` installs only the shell; setting `channel: 'chromium'` opts into the new headless mode of the full browser, and the `chrome`/`msedge` channels also use new headless. — [Playwright docs: Browsers](https://playwright.dev/docs/browsers)
- Since Chrome 132 the old headless implementation exists only as the separate `chrome-headless-shell` binary. — [Chrome for Developers: Chrome Headless mode](https://developer.chrome.com/docs/chromium/headless)
- `page.clock` replaces `Date`, `Temporal.Now`, `setTimeout`/`setInterval`, `requestAnimationFrame`/`cancelAnimationFrame`, `requestIdleCallback`, `performance` and `Event.timeStamp`; `install()` must be called before any other clock method; the methods are `install`, `pauseAt`, `runFor`, `fastForward`, `resume`, `setFixedTime`, `setSystemTime`. — [Playwright docs: Clock](https://playwright.dev/docs/clock)
- `expect(page).toHaveScreenshot()` compares with pixelmatch; options include `maxDiffPixels` and `threshold` (default 0.2); baselines are regenerated with `--update-snapshots`. — [Playwright docs: Visual comparisons](https://playwright.dev/docs/test-snapshots)
- Playwright 1.65 runs under Bun and no longer tests against Node 20 (use Node 22, 24 or 26); its release notes list Chromium 158.0.8127.18. — [Playwright release notes](https://playwright.dev/docs/release-notes)
- Chromium's SwiftShader policy: "Automatic SwiftShader WebGL fallback is deprecated" and WebGL context creation "will soon fail instead"; opt in with `--enable-unsafe-swiftshader`. Related switches: `--use-gl=angle --use-angle=swiftshader` (SwiftShader as the GL driver), `--use-gl=angle --use-angle=swiftshader-webgl --enable-unsafe-swiftshader` (the unsafe WebGL fallback), `--use-vulkan=swiftshader`. — [Chromium docs: SwiftShader](https://chromium.googlesource.com/chromium/src/+/main/docs/gpu/swiftshader.md)
- Headless Chrome disables the GPU by default; Google's recipe for a real GPU on Linux is `--no-sandbox --headless=new --use-angle=vulkan --enable-features=Vulkan --disable-vulkan-surface --enable-unsafe-webgpu`, verified through `chrome://gpu`. — [Chrome for Developers: Supercharge Web AI model testing](https://developer.chrome.com/blog/supercharge-web-ai-testing)
- `canvas.toBlob`/`toDataURL` on a WebGL canvas can return a black image because the browser clears the drawing buffer after presenting; render immediately before capturing or create the context with `preserveDrawingBuffer: true`. — [three.js manual: Tips](https://threejs.org/manual/pages/tips.html)
- CPU `readPixels` forces the pipeline to finish and is a synchronous round trip; use it in tests, not in the frame loop. — [MDN: WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)
- Seeded PRNGs for JavaScript: "the best JS PRNGs seem to be: sfc32, and mulberry32"; mulberry32 has 32-bit state and is very fast, sfc32 has 128-bit state and passes PractRand; both need a well-mixed seed (hash functions are given in the same document). — [bryc/code: PRNGs](https://github.com/bryc/code/blob/master/jshash/PRNGs.md)
- Vitest 5 brought a faster Browser Mode, a built-in Trace View, `vitest doctor` and fake timers that also mock `Temporal`; the Browser Mode packages `@vitest/browser` / `@vitest/browser-playwright` are at 5.1.2. — [Vitest 5 announcement](https://vitest.dev/blog/vitest-5); [registry: @vitest/browser-playwright](https://registry.npmjs.org/@vitest/browser-playwright)
- Stepping the simulation with a fixed delta time decouples its behavior from the display frame rate. — [Gaffer On Games: Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/)
- The Long Animation Frames API can be observed from page code to count janky frames during automated runs. — [Chrome for Developers: Long Animation Frames API](https://developer.chrome.com/docs/web-platform/long-animation-frames)
- Supporting package versions: `pixelmatch` 8.0.0, `stats-gl` 4.2.3, `tinybench` 6.2.5, `happy-dom` 21.0.4, `jsdom` 31.0.1, `puppeteer` 26.0.0, `seedrandom` 3.0.5 (last published 2019). — [registry: pixelmatch](https://registry.npmjs.org/pixelmatch); [registry: stats-gl](https://registry.npmjs.org/stats-gl); [registry: tinybench](https://registry.npmjs.org/tinybench); [registry: happy-dom](https://registry.npmjs.org/happy-dom); [registry: jsdom](https://registry.npmjs.org/jsdom); [registry: puppeteer](https://registry.npmjs.org/puppeteer); [registry: seedrandom](https://registry.npmjs.org/seedrandom)

#### First-party measurements: what headless Chromium can render

- **[First-party]** Playwright 1.65.2 launched Chromium 159.0.8154.6 (headless shell and `channel: 'chromium'`), not the 158 build named in the 1.65 release notes. Its default launch arguments already include `--enable-unsafe-swiftshader` (also `--force-color-profile=srgb`, `--mute-audio`, `--hide-scrollbars`, `--disable-background-timer-throttling`, `--disable-renderer-backgrounding`, `--disable-backgrounding-occluded-windows`).
- **[First-party]** With those defaults WebGL1 and WebGL2 work without extra flags. Reported renderer: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`; `MAX_TEXTURE_SIZE` 8192; extensions include `EXT_color_buffer_float`, `EXT_float_blend`, `WEBGL_multi_draw`; `EXT_disjoint_timer_query_webgl2` appeared only when `--use-angle=swiftshader` was passed explicitly. Device pixel ratio 1, `hardwareConcurrency` 4, `requestAnimationFrame` at 60.0 callbacks per second.
- **[First-party]** Removing the flag (`ignoreDefaultArgs: ['--enable-unsafe-swiftshader']`) made `getContext('webgl')` and `getContext('webgl2')` return null on Chromium 159; Chrome for Testing 158 still fell back and logged "Automatic fallback to software WebGL has been deprecated. Please use the --enable-unsafe-swiftshader flag…". A game's boot code must therefore handle a null context with a readable error instead of a blank page.
- **[First-party]** WebGPU with default arguments: `navigator.gpu` exists but `requestAdapter()` resolves to null ("No available adapters."). With `--enable-unsafe-webgpu` alone an adapter appears (vendor "google", architecture "swiftshader", `isFallbackAdapter: true`, `maxTextureDimension2D` 8192), `requestDevice()` succeeds and an offscreen render plus `copyTextureToBuffer`/`mapAsync` readback returned the correct pixel in about 20 ms, but as soon as a canvas was presented the device was lost ("Device was destroyed.") and both screenshots and in-page `drawImage` of the canvas were empty. In the headless shell, six further combinations, each added to `--enable-unsafe-webgpu`, gave the same result (`--use-angle=vulkan --enable-features=Vulkan --disable-vulkan-surface`; `--disable-gpu-compositing`; `--in-process-gpu`; `--ignore-gpu-blocklist --enable-gpu-rasterization`; `--enable-features=SkiaGraphite`; `--enable-features=Vulkan --use-vulkan=swiftshader --use-webgpu-adapter=swiftshader`). With three r187 `WebGPURenderer` the same failure showed up as a blank canvas plus the page error "OperationError: Instance dropped in popErrorScope" while the render loop kept running, so a WebGPU game can look healthy to a script and still draw nothing.
- **[First-party]** The one combination that presented WebGPU canvases, in the headless shell only: `--enable-unsafe-webgpu --use-gl=angle --use-angle=swiftshader --enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan --use-vulkan=swiftshader`. With it a raw WebGPU canvas and three r187's `WebGPURenderer` (WebGPU backend, 1,000 instances) produced screenshots identical in pixel counts to the WebGL2 path, and WebGL2 kept working. The same flags under `channel: 'chromium'` (new headless) produced no adapter at all.
- **[First-party]** `--disable-gpu` and `--enable-gpu --ignore-gpu-blocklist` changed nothing for WebGL in this GPU-less sandbox.

#### First-party measurements: screenshots and pixel readback

- **[First-party]** `page.screenshot()` and `locator.screenshot()` captured a WebGL2 canvas with exact colors (RGBA 51, 153, 230, 255) with `preserveDrawingBuffer` both false and true, in both headless modes; two consecutive screenshots of a static scene were byte-identical.
- **[First-party]** `gl.readPixels` called inside the `requestAnimationFrame` callback right after drawing returned correct values. Called from outside the frame (for example from `page.evaluate`), `gl.readPixels` and `canvas.toDataURL()` returned zeros with `preserveDrawingBuffer: false` and correct values with `true`.
- **[First-party]** A WebGL2 canvas rendered from a module worker through `OffscreenCanvas` was captured correctly by `page.screenshot()`.
- **[First-party]** A `ShaderMaterial` without `#include <colorspace_fragment>` rendered visibly darker than intended (linear values on an sRGB canvas); pixel assertions caught it immediately, which makes "sample a known-color pixel" a cheap regression test.

#### First-party measurements: time control and determinism

- **[First-party]** After `page.clock.install()` and `pauseAt()`, page `requestAnimationFrame` stopped (0 frames in 500 ms of real time), and the paused state persisted across a `page.goto()` issued afterwards (0 frames and 0 steps 300 ms after load).
- **[First-party]** `page.clock.runFor(1000)` fired 62 frame callbacks with 16 ms timestamp deltas in 7 ms of real time; `runFor(600000)` fired 37,500 frames in about 0.49 s (trivial frame body); `fastForward(3600000)` fired only one frame while `performance.now()` and `Date.now()` jumped by 3,600,000 ms, which is the right tool for "player returns after an hour" and large-`dt` tests. Screenshots taken while paused were still correct.
- **[First-party]** Determinism check: a seeded (mulberry32) 2,000-particle fixed-step simulation driven by `runFor(10000)` ran 625 frames and 599 steps in 47 ms of real time and produced the same state hash in two separate pages; calling the debug hook's `step(599)` directly (no clock, no frames, 28 ms) produced the same hash again; a different seed produced a different hash; a real-time run of 1 s (61 steps) matched `step(61)`.
- **[First-party]** While the page clock is paused Playwright's own waiting still runs in real time: `page.waitForFunction` resolved 682 ms after a 700 ms slow fetch completed, resolved when the condition became true during a concurrent `runFor`, and `waitForTimeout(300)` took 302 ms.
- **[First-party]** The fake clock does not reach workers: with the page clock paused, a worker's own `requestAnimationFrame` loop kept running (45 frames in 700 ms).
- **[First-party]** `page.evaluate` runs with user activation: an `AudioContext` created inside it starts `running`. Gesture-gated features (audio unlock, pointer lock, fullscreen) must be triggered through real `page.mouse`/`page.keyboard` input to be tested honestly.
- **[First-party]** Pointer-lock mouse deltas are delivered to the page only in new headless (`channel: 'chromium'`); gamepads must be stubbed (Key Question 7).

#### First-party measurements: performance measurement pitfalls

- **[First-party]** `requestAnimationFrame` timestamp deltas stayed at 16.7 ms while the real GPU work took seconds per frame (the software GPU process simply fell behind). Frame cadence is therefore not a valid cost metric in headless software rendering; time `render()` plus a 1-pixel `readPixels` (or `gl.finish`) instead, and prefer CPU-side timers and `renderer.info`.
- **[First-party]** Software rendering cost by strategy is in the Key Question 2 table; the practical consequence is that a 100k-instance scene takes about 2 s per frame here, so end-to-end tests need small scenes or an instance cap.

#### First-party measurements: toolchain smoke test

- **[First-party]** A fresh project with `vite@8.4.2`, `typescript@7.0.2`, `vitest@5.1.2`, `three@0.187.0`, `@types/three@0.187.0` on Node 22.23.5 installed and worked: `tsc --noEmit` passed in 0.5 s with the tsconfig below, `vitest run` executed three simulation tests in about 0.2 s with no Vitest config file, `vite build` emitted a 524.93 kB (130.19 kB gzip) bundle for a three.js entry in about 0.2 s, and `node tools/balance.ts` executed a TypeScript balance script directly (Node's built-in type stripping). The `Sim` class used by the test and balance snippets below was a 20-line toy: cells in a `Uint8Array`, a seeded generator, and one upgrade with a geometric cost.
- **[First-party]** Constraints discovered while doing so: importing with `.ts` extensions requires `allowImportingTsExtensions` (TS5097); `erasableSyntaxOnly` rejects constructor parameter properties and `enum` (TS1294), and Node's type stripping rejects the same syntax at run time (`ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`); TypeScript 7.0.2 reports `target=ES5` and `moduleResolution=node10` as removed (TS5108) and `baseUrl` as removed (TS5102).

```jsonc
// tsconfig.json (ran: tsc 7.0.2 --noEmit passes; same sources run under Vite 8, Vitest 5 and plain `node file.ts`)
{
  "compilerOptions": {
    "target": "ES2022", "module": "ESNext", "moduleResolution": "bundler",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "strict": true, "noEmit": true, "skipLibCheck": true, "isolatedModules": true,
    "verbatimModuleSyntax": true, "erasableSyntaxOnly": true, "allowImportingTsExtensions": true,
    "types": ["vite/client"]
  },
  "include": ["src", "tests", "tools"]
}
```

```ts
// src/sim/rng.ts (ran: Vitest, Node and browser)
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

```ts
// tests/sim.test.ts (ran with vitest 5.1.2, zero config)
import { describe, it, expect } from 'vitest';
import { Sim } from '../src/sim/sim.ts';
const run = (seed: number, steps: number) => { const s = new Sim(seed); for (let i = 0; i < steps; i++) { s.step(); s.buy('nozzle'); } return s; };
describe('sim', () => {
  it('is deterministic for a seed', () => { expect(run(7, 500).hash()).toBe(run(7, 500).hash()); });
  it('differs across seeds', () => { expect(run(7, 50).hash()).not.toBe(run(8, 50).hash()); });
  it('a greedy bot finishes the level within 5 simulated minutes', () => {
    const s = new Sim(1); let t = 0;
    while (s.remaining > 0 && t < 5 * 60 * 60) { s.step(); s.buy('nozzle'); t++; }
    expect(s.remaining).toBe(0);
  });
});
```

```ts
// tools/balance.ts (ran: `node tools/balance.ts`). An autoplayer policy over the pure sim prints a pacing curve per seed.
import { Sim } from '../src/sim/sim.ts';
for (const seed of [1, 2, 3]) {
  const s = new Sim(seed, 256, 256); let t = 0; const marks: string[] = []; let nextMark = 0.25;
  while (s.remaining > 0 && t < 60 * 60 * 30) {
    s.step(); s.buy('nozzle');                                   // greedy policy; swap in other policies to compare
    t++;
    const done = 1 - s.remaining / s.cells.length;
    if (done >= nextMark) { marks.push(`${Math.round(nextMark * 100)}%@${(t / 60).toFixed(1)}s`); nextMark += 0.25; }
  }
  console.log(`seed ${seed}: finished=${s.remaining === 0} time=${(t / 60).toFixed(1)}s ${marks.join(' ')}`);
}
// printed e.g.: seed 1: finished=true time=70.4s 25%@22.0s 50%@39.1s 75%@55.2s 100%@70.4s
```

```ts
// playwright.config.ts (sketch: every option name checked against the @playwright/test 1.65.2 type definitions;
// the launch behavior itself was exercised through chromium.launch() in this run)
import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  workers: 1,                               // software GL is CPU-bound; parallel workers distort timings
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1280, height: 800 }, // Steam Deck reference resolution
    deviceScaleFactor: 1,
    launchOptions: { args: [] },            // WebGL2 needs no extra arguments
    // channel: 'chromium',                 // only for tests that need pointer-lock mouse deltas
  },
  expect: { toHaveScreenshot: { maxDiffPixels: 300 } },
  webServer: {
    command: 'npm run build && npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173', reuseExistingServer: true,
  },
});
```

```ts
// e2e/smoke.spec.ts (sketch assembled from calls that were each exercised individually in this run)
import { test, expect } from '@playwright/test';
test('spraying raises clean percent, changes pixels, stays within budget', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'));        // stays paused across the navigation
  await page.goto('/?seed=7&test=1');
  await page.waitForFunction(() => (window as any).__game?.ready === true);  // real-time polling still works

  const before = await page.evaluate(() => (window as any).__game.snapshot());
  await page.evaluate(() => (window as any).__game.act({ type: 'spray', screenX: 640, screenY: 400, on: true }));
  await page.clock.runFor(2000);                                       // 2 s of game time in milliseconds of real time
  const after = await page.evaluate(() => (window as any).__game.snapshot());

  expect(after.cleanPercent).toBeGreaterThan(before.cleanPercent);
  expect(after.stateHash).not.toBe(before.stateHash);
  expect(after.drawCalls).toBeLessThan(300);
  await expect(page).toHaveScreenshot('after-spray.png');              // clock is paused, so the frame is stable
  expect(errors).toEqual([]);
});
```

```ts
// src/debug/hook.ts (sketch of the debug surface the tests above assume)
export function installDebugHook(game: Game) {
  (window as any).__game = {
    ready: true,
    step: (n = 1) => { for (let i = 0; i < n; i++) game.sim.step(); return game.sim.tick; },   // synchronous, no rendering
    act: (a: Action) => game.sim.enqueue(a),            // the same action objects the input layer produces
    snapshot: () => ({ tick: game.sim.tick, money: game.sim.money, cleanPercent: game.sim.cleanPercent(),
      activePieces: game.sim.activeCount, stateHash: game.sim.hash(),
      drawCalls: game.renderer.info.render.calls, triangles: game.renderer.info.render.triangles }),
    grant: (money: number) => { game.sim.money += money; },
    exportSave: () => game.exportSave(), importSave: (s: string) => game.importSave(s),
    renderOnce: () => game.render(1),
  };
}
```

```ts
// Stubbing a gamepad for e2e tests (ran)
await page.addInitScript(() => {
  const pad = { id: 'Stub (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  (window as any).__pad = pad;
  navigator.getGamepads = () => [pad, null, null, null] as any;
});
// later: await page.evaluate(() => { (window as any).__pad.axes[0] = 1; });
```

### Inferences

- Verification pyramid for the builder agent, cheapest first: (1) `tsc --noEmit`; (2) Vitest on the pure simulation (economy formulas, save round trips and migrations, determinism by seed, "a scripted bot can finish"); (3) a Node balance script that runs autoplayer policies over the simulation and prints time-to-milestone curves, which is how pacing gets tuned without a browser; (4) Playwright smoke tests (boots, no console or page errors, WebGL context present, canvas not blank, state changes after scripted input, save/reload round trip through the UI); (5) a handful of screenshot baselines of deterministic states; (6) budget assertions on draw calls, triangle counts, active-piece counts and step time measured with `performance.now()` around `sim.step()`.
- Determinism rules that make all of this work: the simulation never calls `Math.random()`, `Date.now()` or `performance.now()`; randomness comes from a seeded generator stored in the save; the seed and a test flag come from the URL; rendering reads simulation state but never writes it; visual-only effects (particles, shake) use a separate generator so they cannot desynchronize gameplay.
- Two ways to advance time in tests, both verified: call `__game.step(n)` for pure state progression (fastest, no rendering), or `page.clock.runFor(ms)` when timers, autosave, tweens and rendering must also advance. Use `fastForward` plus a reload to test offline progress.
- Keep the simulation on the main thread (or give a worker an explicit "step n" message) because the fake clock does not control workers.
- Screenshot discipline: pause the clock or the game before comparing; hide fps counters and anything time-of-day dependent; generate baselines in the same environment that checks them (software-rendered images differ from real-GPU images); keep a small tolerance (`maxDiffPixels`). For a cheap "not blank" check, decode the PNG and assert that expected colors or a minimum number of distinct colors are present; that is how the dirt-mask and color-space checks in this run were done.
- Do not enable `preserveDrawingBuffer` in production just for tests; use `page.screenshot()`, or render and read pixels inside the same callback (`__game.renderOnce()` followed by `readPixels`).
- Because the test environment charges about 20 µs per instance, make instance density a parameter and run end-to-end tests at low density; assert the high-density path through counts (`renderer.info`, simulation counters) rather than by rendering it at full size.
- Stay on WebGL2 for testability. If WebGPU is ever used, test on the WebGL2 fallback by default and treat the SwiftShader WebGPU flag recipe above as fragile (it worked only in the headless shell of Chromium 159).
- Real performance must still be confirmed by a human on real hardware: have the agent ship a built-in benchmark scene and a debug overlay (frame time percentiles, step time, draw calls, triangles, active pieces, long-frame count) whose numbers a tester can read off a Steam Deck.
- Code style constraint that keeps one source tree runnable everywhere (Vite, Vitest, Node scripts): `erasableSyntaxOnly` TypeScript with explicit `.ts` import extensions, i.e. no `enum`, no parameter properties, no namespaces; use `as const` objects and explicit field declarations instead.

### Gaps

- No real-GPU or Steam Deck test run was possible; nothing here measures real rendering performance.
- The 1.65 release notes name Chromium 158.0.8127.18 while 1.65.2 launched 159.0.8154.6; I did not find the changelog entry that explains the bump.
- I did not test Firefox or WebKit under Playwright, Vitest Browser Mode, or `toHaveScreenshot` end to end (its option names were checked against the type definitions only).
- The WebGPU presentation failure ("Device was destroyed") was observed only in this sandbox with Chromium 159; I did not find documentation explaining it and cannot say whether other containers or versions behave the same.
- How stable software-rendered screenshots are across Chromium/SwiftShader versions was not measured; baselines may need regeneration after browser updates.

## Key Question 9: Packaging a browser-first game for a later Steam and Steam Deck release

### Takeaway
Electron 45 (Chromium 156, Node 24) is the pragmatic wrapper for a WebGL2 game: it pins one known Chromium on every platform, whereas Tauri uses WebKitGTK on Linux, where its own documentation warns that WebGL can silently fall onto a slow path, and NW.js 0.121 (Chromium 158) is the only comparable alternative. Budget time for three known pain points: Steamworks bindings (steamworks.js 0.4.0 has had no release since August 2024; steamworks-ffi-node 0.12.0 is actively updated), the Steam overlay (Valve states it does not support browser-style rendering), and Linux/Steam Deck launch switches inside the Steam Linux Runtime.

### Cited Findings

- Electron stable is 45.6.2 (2026-12-08) with Chromium 156.0.8078.129 and Node 24.23.0; 44.x ships Chromium 152 and 43.x Chromium 150. — [Electron releases feed](https://releases.electronjs.org/releases.json); [registry: electron](https://registry.npmjs.org/electron)
- Electron 45.0.0 was released on 2026-10-21 with Chromium 156.0.8078.48, V8 15.6 and Node 24.22.0. — [Electron blog: Electron 45.0](https://www.electronjs.org/blog/electron-45-0)
- Electron supports the latest three stable major versions. — [Electron docs: Electron Releases timelines](https://www.electronjs.org/docs/latest/tutorial/electron-timelines)
- NW.js v0.121.0 (dated 2026-11-28 in the NW.js feed; the `nw` npm package followed on 2026-11-29) ships Chromium 158.0.8127.90 and Node 26.12.1. — [NW.js versions feed](https://nwjs.io/versions.json); [registry: nw](https://registry.npmjs.org/nw)
- Tauri 2 uses the system webview: WebView2 (Chromium) on Windows, WKWebView on macOS and webkit2gtk on Linux. — [Tauri docs: Webview versions](https://v2.tauri.app/reference/webview-versions/)
- Tauri's Linux graphics guide warns that "WebGL and canvas content can silently land on a slow path", that WebGL2 context creation succeeds even when software-backed, that WebKitGTK masks the renderer string (it "reports Apple GPU on every Linux machine"), that NVIDIA setups hit DMABUF renderer problems (workaround `WEBKIT_DISABLE_DMABUF_RENDERER=1`), and advises providing a non-WebGL fallback on Linux. — [Tauri docs: Linux graphics debugging](https://v2.tauri.app/develop/debug/linux-graphics/)
- Tauri on Linux requires `libwebkit2gtk-4.1-dev` to build. — [Tauri docs: Prerequisites](https://v2.tauri.app/start/prerequisites/)
- Tauri CLI is 2.13.0 (2026-11-28) with a 3.0.0-alpha.6 prerelease. — [registry: @tauri-apps/cli](https://registry.npmjs.org/@tauri-apps/cli)
- Steam overlay: it supports DirectX 7 to 12, OpenGL, Metal and Vulkan. Valve's FAQ answers "My game runs in a browser. Can the Overlay work in that?" with: "The Steam Overlay requires a game consistently render frames, not pausing rendering or rendering only part of the screen based on dirty rects. Unfortunately, web browsers do not support this model." The suggested workaround is to "host an embedded Chromium inside a native application" (partners often use CEF), described as "not an easy task". — [Steamworks: Steam Overlay](https://partner.steamgames.com/doc/features/overlay)
- steamworks.js: `const client = steamworks.init(480)`, `client.achievement.activate('ACHIEVEMENT')`; when used from an Electron renderer it needs `contextIsolation: false, nodeIntegration: true`; `require('steamworks.js').electronEnableSteamOverlay()` is called at the end of `main.js`; prebuilt binaries cover win32-x64, linux-x64 and darwin x64/arm64. Its source shows `electronEnableSteamOverlay` appends the Chromium switches `in-process-gpu` and `disable-direct-composition` and periodically calls `webContents.invalidate()` to force repaints, with Steam callbacks pumped at 30 Hz. — [steamworks.js repository](https://github.com/ceifa/steamworks.js)
- steamworks.js 0.4.0 is the latest release, published 2024-08-06; the older `greenworks` is at 0.1.0 from 2016. — [registry: steamworks.js](https://registry.npmjs.org/steamworks.js); [registry: greenworks](https://registry.npmjs.org/greenworks)
- steamworks-ffi-node 0.12.0 (2026-12-02) binds the Steamworks SDK (v1.64) through Koffi FFI with no C++ compilation, exposes 16 API managers including Cloud, Input and Overlay, and documents an experimental native overlay for Electron that uses a separate native window (Metal/OpenGL; on Linux OpenGL 3.3 + X11, tested in Steam Deck Desktop Mode). — [steamworks-ffi-node repository](https://github.com/ArtyProf/steamworks-ffi-node); [overlay integration notes](https://github.com/ArtyProf/steamworks-ffi-node/blob/main/docs/STEAM_OVERLAY_INTEGRATION.md); [registry: steamworks-ffi-node](https://registry.npmjs.org/steamworks-ffi-node)
- A third-party build toolkit for Electron on Steam documents field-tested settings (single author, not Valve): its "Linux build runs inside the Steam Linux Runtime", applies the Electron switches `no-sandbox`, `no-zygote`, `in-process-gpu`, `disable-dev-shm-usage` and prepends the bundled `libsteam_api.so` to `LD_LIBRARY_PATH`, stating that "each one fixes a real Steam Deck failure"; it insists on a clean process exit so Steam notices the game closed; it opens the overlay programmatically (`activateOverlay()` on Shift+Tab) because "Chromium cannot host Steam's injector"; it disables VSync with `disable-frame-rate-limit` + `disable-gpu-vsync` (noting a crash on macOS); and it keeps window bounds out of cloud saves. — [steam-electron-build README](https://github.com/alexanderthurn/steam-electron-build)
- Steam Deck review process: if a native Linux build exists it is tested first, otherwise (or additionally) the Windows build runs through Proton and the most favorable result is used; "Valve has no strong preference" between Proton and native Linux. — [Steamworks: Steam Deck compatibility review](https://partner.steamgames.com/doc/steamdeck/compat); [Steamworks: Steam Deck FAQ](https://partner.steamgames.com/doc/steamdeck/faq)
- Native Linux builds run in the Steam Linux Runtime container; Valve prefers Vulkan for rendering. — [Steamworks: Linux requirements](https://partner.steamgames.com/doc/store/application/platforms/linux)
- Verified checklist items that affect a wrapped web game: full controller support with the default configuration, controller glyphs, no launcher friction, 1280×800 or 1280×720 support, 9 px minimum glyph height at 1280×800, 30 fps at 800p. — [Steamworks: Steam Deck compatibility review](https://partner.steamgames.com/doc/steamdeck/compat)
- Steam Input presents the Deck's controls to the game as an Xbox controller (through a driver on Linux). — [Steamworks: Steam Input gamepad emulation best practices](https://partner.steamgames.com/doc/features/steam_controller/steam_input_gamepad_emulation_bestpractices)
- WebGPU in Chromium on Linux is default-on only for Intel Gen12+ (since 144) and NVIDIA on Wayland (since 147); other GPUs are behind flags. — [gpuweb Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- Packaging tool versions: `electron-builder` 26.18.0, `@electron-forge/cli` 8.0.1, `@electron/packager` 20.3.1, `koffi` 3.4.1. — [registry: electron-builder](https://registry.npmjs.org/electron-builder); [registry: @electron-forge/cli](https://registry.npmjs.org/@electron-forge/cli); [registry: @electron/packager](https://registry.npmjs.org/@electron/packager); [registry: koffi](https://registry.npmjs.org/koffi)

### Inferences

- Build browser-first and keep the wrapper thin: the game is a static Vite build that runs from any web server; the Electron shell only creates a window, loads `dist/index.html`, and exposes a small `platform` bridge (achievements, cloud-save file IO, quit, fullscreen). All Steam calls sit behind an interface with a no-op web implementation, so the web build and the tests never depend on Steam.
- Prefer Electron over Tauri for this genre: the game's performance and correctness depend on the WebGL implementation, Electron ships the same Chromium/ANGLE everywhere, and Tauri's Linux webview is exactly the Steam Deck path its own documentation flags as risky for WebGL. Tauri's size advantage does not outweigh that for a GPU-heavy game.
- Electron 45's Chromium 156 is newer than the Chromium versions that enabled WebGPU on Linux for Intel and NVIDIA, but the Deck's AMD GPU falls under "behind a flag", which is one more reason the game should target WebGL2.
- Steamworks binding choice: steamworks.js has the simpler API and wide use but no release in over two years (risk against new Electron/Node ABI versions); steamworks-ffi-node is current, needs no native compilation and covers Cloud/Input/Overlay. Whichever is used, isolate it in the main process behind IPC so it can be swapped.
- Treat the overlay as best-effort: follow the binding's Electron overlay recipe, keep the renderer drawing every frame (a continuously rendering game loop already does), verify Shift+Tab and achievement pop-ups on Windows and on the Deck, and make sure nothing essential (purchases, text input) depends on the overlay.
- Ship both a Windows build and a native Linux build only if the Linux build is actually tested inside the Steam Linux Runtime on a Deck; otherwise ship Windows only and let the Deck run it through Proton, since Valve takes the more favorable of the two results. Which path performs better for Electron is unverified.
- Deck-readiness work that belongs in the web build from day one (cheap now, expensive later): 1280×800 layout and 16:10/16:9 support, text at least 9 px, full gamepad navigation and glyph switching, no free-text entry, no launcher window, instant fullscreen, pause on focus loss, quit from the menu that exits the process cleanly, saves as explicit files/blobs with settings separated from progress, and a render-scale/quality option that defaults low on integrated GPUs.
- Electron specifics to plan for (general Electron practice, not verified in this run): build with relative asset URLs (Vite `base: './'`) so `file://` loading works, or serve `dist` from a custom protocol; write saves under the app's user-data directory so Steam Auto-Cloud can sync a fixed path; disable the default menu and devtools shortcuts in release builds; detect a software renderer at boot through `WEBGL_debug_renderer_info` and warn the player.

### Gaps

- I found no primary source with measured WebGL performance of an Electron game on real Steam Deck hardware; the only data point is a 2024 forum anecdote about Chrome in desktop mode being slow (Key Question 7).
- Search results pointed to open issues that I could not open and therefore did not verify: steamworks.js issue #195 ("Overlay Woes on Linux build (Electron.js)") and ValveSoftware/steam-runtime issue #579 ("Electron apps can't run in the Steam Linux Runtime (libcups)"). Treat both as leads, not facts.
- Whether the Steam overlay and achievement toasts render over Electron 45 on Windows, on native Linux and under Proton was not tested by me and is not confirmed by a first-party source.
- Whether steamworks.js 0.4.0's prebuilt binaries load in Electron 45 (Node 24) was not tested.
- Electron under Proton (Windows build on the Deck) versus a native Linux build was not compared by any source I found.
- I did not run Electron, NW.js or Tauri in this sandbox, and did not research code signing, Steam depot configuration, macOS notarization or installer size.
- Steam Cloud configuration details (Auto-Cloud root paths per OS, quota) were not researched.
