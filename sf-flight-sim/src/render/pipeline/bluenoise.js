// 64x64 blue-noise texture generated at startup with void-and-cluster (Ulichney 1993).
// Used to dither the 8-bit output (kills banding in smooth sky gradients).
import * as THREE from 'three';

export function generateBlueNoise(N = 64, sigma = 1.5, seed = 7) {
  const size = N * N;
  const R = Math.ceil(sigma * 3.5);
  const K = 2 * R + 1;
  const kernel = new Float32Array(K * K);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) kernel[(y + R) * K + x + R] = Math.exp(-(x * x + y * y) / (2 * sigma * sigma));
  const energy = new Float32Array(size);
  const on = new Uint8Array(size);
  const rank = new Float32Array(size);
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const splat = (idx, sign) => {
    const px = idx % N, py = (idx / N) | 0;
    for (let y = -R; y <= R; y++) {
      const row = ((py + y + N) % N) * N;
      const krow = (y + R) * K + R;
      for (let x = -R; x <= R; x++) energy[row + ((px + x + N) % N)] += sign * kernel[krow + x];
    }
  };
  const tightest = () => { let b = -1, bi = 0; for (let i = 0; i < size; i++) if (on[i] && energy[i] > b) { b = energy[i]; bi = i; } return bi; };
  const largestVoid = () => { let b = Infinity, bi = 0; for (let i = 0; i < size; i++) if (!on[i] && energy[i] < b) { b = energy[i]; bi = i; } return bi; };
  // initial pattern: 10% random points, relaxed
  const initial = Math.floor(size * 0.1);
  let placed = 0;
  while (placed < initial) { const i = (rnd() * size) | 0; if (!on[i]) { on[i] = 1; splat(i, 1); placed++; } }
  for (let it = 0; it < size; it++) {
    const t = tightest(); on[t] = 0; splat(t, -1);
    const v = largestVoid();
    on[v] = 1; splat(v, 1);
    if (v === t) break;
  }
  // phase 1: rank the initial points by removing tightest clusters
  const onCopy = on.slice(), eCopy = energy.slice();
  for (let r = initial - 1; r >= 0; r--) { const t = tightest(); on[t] = 0; splat(t, -1); rank[t] = r; }
  on.set(onCopy); energy.set(eCopy);
  // phase 2+3: fill the largest voids
  for (let r = initial; r < size; r++) { const v = largestVoid(); on[v] = 1; splat(v, 1); rank[v] = r; }
  const data = new Uint8Array(size * 4);
  for (let i = 0; i < size; i++) {
    const v = Math.floor(((rank[i] + 0.5) / size) * 256);
    const j = (i + (N >> 1) * N + (N >> 1) + 17) % size; // decorrelated second channel (offset copy)
    data[i * 4] = v;
    data[j * 4 + 1] = v;
    data[i * 4 + 3] = 255;
  }
  for (let i = 0; i < size; i++) data[i * 4 + 2] = data[((i * 37 + 11) % size) * 4];
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
