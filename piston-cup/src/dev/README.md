Sandbox entry points (one per module owner) for isolated visual testing:
  node tools/shoot.mjs --entry src/dev/sandbox-<name>.js --out qa/screens/<name>.png
A sandbox must set `window.__game = { ready: true, renderFrames: async (n) => {...} }` when its scene is ready.
Sandboxes are not part of the shipped game bundle.
