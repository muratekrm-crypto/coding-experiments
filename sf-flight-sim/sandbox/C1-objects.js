// C1 calibration props: grey/white spheres & boxes, a chrome sphere, emissive "lights" for night.
// Usage from the shot harness:  --eval "const m = await import('/sandbox/C1-objects.js'); m.addProps(engine, THREE, x, z)"
export function addProps(engine, THREE, x = 0, z = 0, y = null) {
  const g = new THREE.Group();
  g.name = 'C1-props';
  const base = y ?? (engine.world?.getTerrainHeight ? Math.max(0, engine.world.getTerrainHeight(x, z)) : 0);
  g.position.set(x, base, z);
  const mk = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.85 });
  const mid = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.18, 0.18, 0.18, THREE.LinearSRGBColorSpace), roughness: 0.9 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 1 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb03020, roughness: 0.6 });
  const pad = new THREE.MeshStandardMaterial({ color: 0x9a9a95, roughness: 0.95 });
  mk(new THREE.BoxGeometry(80, 0.4, 60), pad, 0, 0.2, 0);
  mk(new THREE.SphereGeometry(3, 48, 24), white, -12, 3.4, 0);
  mk(new THREE.SphereGeometry(3, 48, 24), mid, -4, 3.4, 0);
  mk(new THREE.SphereGeometry(3, 48, 24), chrome, 4, 3.4, 0);
  mk(new THREE.BoxGeometry(5, 10, 5), white, 14, 5.4, -4);
  mk(new THREE.BoxGeometry(6, 18, 6), grey, 24, 9.4, 8);
  mk(new THREE.BoxGeometry(3, 3, 3), red, -20, 1.9, 10);
  // tall "tower" for long shadows
  mk(new THREE.BoxGeometry(8, 60, 8), grey, -30, 30.4, -20);
  // emissive lights (street-lamp-like core ~6, runway-like ~15) scaled by night factor in update
  const lamps = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.62, 0.3) });
    const s = mk(new THREE.SphereGeometry(0.35, 12, 8), m, -28 + i * 8, 6, 22);
    s.castShadow = false;
    lamps.push(s);
  }
  engine.scene.add(g);
  engine.addSystem({
    name: 'C1-props', order: 900,
    update() { const n = engine.env.nightFactor; for (const l of lamps) l.material.color.setRGB(1.0, 0.62, 0.3).multiplyScalar(0.05 + 8 * n); },
  });
  return g;
}

/** Put the camera somewhere (free camera if the camera module supports it). */
export function setCam(engine, THREE, pos, look) {
  const p = new THREE.Vector3(...pos), l = new THREE.Vector3(...look);
  if (engine.cameraRig?.setFree) engine.cameraRig.setFree(p, l);
  engine.camera.position.copy(p);
  engine.camera.lookAt(l);
  engine.camera.updateMatrixWorld();
}
