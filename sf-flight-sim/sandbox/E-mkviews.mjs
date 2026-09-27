// Agent E: build an --eval snippet for tools/shot.mjs that renders several camera views and
// composites them into one 2x2 (or 1x2) image overlay. Usage:
//   node sandbox/E-mkviews.mjs views.json > /tmp/eval.js ; node tools/shot.mjs --url ... --eval "$(cat /tmp/eval.js)"
// views.json: [{ "p":[x,y,z], "l":[x,y,z], "t":14, "label":"..." , "f":6 }, ...]
import fs from 'node:fs';
const views = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
process.stdout.write(`
engine.setPaused(true);
const frames = (n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const V = ${JSON.stringify(views)};
const imgs = []; const info = [];
for (const v of V) {
  if (v.t !== undefined && engine.sky?.setTimeOfDay) engine.sky.setTimeOfDay(v.t);
  const P = new THREE.Vector3(...v.p), L = new THREE.Vector3(...v.l);
  if (engine.cameraRig?.setFree) engine.cameraRig.setFree(P, L); else { engine.camera.position.copy(P); engine.camera.lookAt(L); }
  if (v.fov) { engine.camera.fov = v.fov; engine.camera.updateProjectionMatrix(); }
  await frames(v.f || 5);
  imgs.push(engine.renderer.domElement.toDataURL('image/jpeg', 0.93));
  info.push(engine.renderer.info.render.calls + '/' + Math.round(engine.renderer.info.render.triangles / 1000) + 'k');
}
const W = innerWidth, H = innerHeight, n = imgs.length, cols = n > 1 ? 2 : 1, rows = Math.ceil(n / cols);
const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d');
for (let i = 0; i < n; i++) {
  const im = new Image(); im.src = imgs[i]; await im.decode();
  const w = W / cols, h = H / rows, x = (i % cols) * w, y = Math.floor(i / cols) * h;
  cx.drawImage(im, x, y, w, h); cx.fillStyle = 'rgba(0,0,0,0.5)'; cx.fillRect(x, y, 200, 16); cx.fillStyle = '#fff'; cx.font = '11px sans-serif'; cx.fillText((V[i].label || i) + ' ' + info[i], x + 4, y + 12);
}
const o = new Image(); o.src = cv.toDataURL(); await o.decode();
Object.assign(o.style, { position: 'fixed', left: '0px', top: '0px', width: W + 'px', height: H + 'px', zIndex: 999999 });
document.body.appendChild(o);
return info.join(' ');
`);
