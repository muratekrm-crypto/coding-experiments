// Heavy, pure-data preparation that runs in the decode worker (or the main thread as a fallback):
// per-grid shading maps (normals + cavity) and the min/max height pyramids the LOD quadtree uses
// for its node bounding boxes.

/**
 * RGBA8 shading map for one grid (same texel layout as the height grid):
 *   R, G = surface normal x, z (n * 0.5 + 0.5; y is reconstructed),
 *   B = fine cavity over ~CAVITY_FINE m (0.5 = flat, < 0.5 hollow/valley, > 0.5 ridge/crest),
 *   A = coarse cavity over ~CAVITY_COARSE m (valleys vs ridges at the landscape scale).
 * Radii are in metres so every grid carries the same signal (at least 1 texel).
 * @param {{spacing:number,width:number,height:number,data:Float32Array}} grid
 */
export function computeShadingMap(grid) {
  const { width: W, height: H, data, spacing: s } = grid;
  const out = new Uint8Array(W * H * 4);
  const fine = boxMean(data, W, H, Math.max(1, Math.round(CAVITY_FINE / s)));
  const coarse = boxMean(data, W, H, Math.max(1, Math.round(CAVITY_COARSE / s)));
  const kf = 1 / (0.05 * Math.max(CAVITY_FINE, s));
  const kc = 1 / (0.05 * Math.max(CAVITY_COARSE, s));
  const inv2s = 1 / (2 * s);
  for (let y = 0; y < H; y++) {
    const ru = (y > 0 ? y - 1 : 0) * W;
    const rd = (y < H - 1 ? y + 1 : H - 1) * W;
    const fz = y > 0 && y < H - 1 ? inv2s : 1 / s;
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const i = row + x;
      const xl = x > 0 ? i - 1 : i;
      const xr = x < W - 1 ? i + 1 : i;
      const fx = x > 0 && x < W - 1 ? inv2s : 1 / s;
      const dx = (data[xr] - data[xl]) * fx;
      const dz = (data[rd + x] - data[ru + x]) * fz;
      const l = 1 / Math.sqrt(dx * dx + 1 + dz * dz);
      const o = i * 4;
      out[o] = (-dx * l * 0.5 + 0.5) * 255 + 0.5;
      out[o + 1] = (-dz * l * 0.5 + 0.5) * 255 + 0.5;
      const cf = (data[i] - fine[i]) * kf;
      const cc = (data[i] - coarse[i]) * kc;
      out[o + 2] = (0.5 + (0.5 * cf) / (1 + Math.abs(cf))) * 255 + 0.5;
      out[o + 3] = (0.5 + (0.5 * cc) / (1 + Math.abs(cc))) * 255 + 0.5;
    }
  }
  return out;
}

/** Metres of the fine / coarse cavity windows (radius). */
export const CAVITY_FINE = 40;
export const CAVITY_COARSE = 250;

/** Separable box mean (radius r texels, edge-clamped) via running sums. */
function boxMean(data, W, H, r) {
  const tmp = new Float32Array(W * H);
  const out = new Float32Array(W * H);
  const norm = 1 / ((2 * r + 1) * (2 * r + 1));
  for (let y = 0; y < H; y++) {
    const row = y * W;
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += data[row + (x < 0 ? 0 : x > W - 1 ? W - 1 : x)];
    for (let x = 0; x < W; x++) {
      tmp[row + x] = acc;
      const xa = x + r + 1;
      const xs = x - r;
      acc += data[row + (xa > W - 1 ? W - 1 : xa)] - data[row + (xs < 0 ? 0 : xs)];
    }
  }
  const col = new Float64Array(W);
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[(y < 0 ? 0 : y > H - 1 ? H - 1 : y) * W + x];
    col[x] = acc;
  }
  for (let y = 0; y < H; y++) {
    const row = y * W;
    const ya = (y + r + 1 > H - 1 ? H - 1 : y + r + 1) * W;
    const ys = (y - r < 0 ? 0 : y - r) * W;
    for (let x = 0; x < W; x++) {
      out[row + x] = col[x] * norm;
      col[x] += tmp[ya + x] - tmp[ys + x];
    }
  }
  return out;
}

/**
 * Min/max height pyramids for quadtree node bounds.
 *
 * Coarse pyramid: cells of `coarseCell` m (power of two) over the whole quadtree root, built from
 * the FAR grid (clamped beyond its edge, like getHeight) merged with the fine pyramid.
 * Fine pyramid: cells of `fineCell` m over the BASE grid extent (snapped to coarse cells), built
 * from every grid's samples. Each cell's range includes all samples that bilinear interpolation
 * inside the cell can touch, so node boxes are conservative.
 *
 * @param {{minX:number,minZ:number,spacing:number,width:number,height:number,data:Float32Array}[]} grids finest first
 * @param {{rootX:number, rootZ:number, rootSize:number, fineCell:number, coarseCell:number}} cfg
 */
export function buildBoundsPyramids(grids, cfg) {
  const { rootX, rootZ, rootSize, fineCell, coarseCell } = cfg;
  const far = grids[grids.length - 1];
  const base = grids.length > 1 ? grids[grids.length - 2] : far;

  // ---- fine level 0 over the base extent, snapped to coarse cells
  const fx0 = rootX + Math.floor((base.minX - rootX) / coarseCell) * coarseCell;
  const fz0 = rootZ + Math.floor((base.minZ - rootZ) / coarseCell) * coarseCell;
  const fx1 = rootX + Math.ceil((base.minX + base.width * base.spacing - rootX) / coarseCell) * coarseCell;
  const fz1 = rootZ + Math.ceil((base.minZ + base.height * base.spacing - rootZ) / coarseCell) * coarseCell;
  const fw = Math.round((fx1 - fx0) / fineCell);
  const fh = Math.round((fz1 - fz0) / fineCell);
  const fine0 = new Float32Array(fw * fh * 2);
  for (let i = 0; i < fw * fh; i++) {
    fine0[i * 2] = Infinity;
    fine0[i * 2 + 1] = -Infinity;
  }
  for (const g of grids) blockMinMax(g, fx0, fz0, fineCell, fw, fh, fine0, true);
  const fine = [fine0];
  const fineDims = [[fw, fh]];
  const nFine = Math.round(Math.log2(coarseCell / fineCell)) + 1; // fineCell … coarseCell
  for (let l = 1; l < nFine; l++) {
    const [w, h] = fineDims[l - 1];
    const nw = Math.ceil(w / 2);
    const nh = Math.ceil(h / 2);
    fine.push(downsample(fine[l - 1], w, h, nw, nh));
    fineDims.push([nw, nh]);
  }

  // ---- coarse level 0 over the root
  const cw = Math.round(rootSize / coarseCell);
  const coarse0 = new Float32Array(cw * cw * 2);
  for (let i = 0; i < cw * cw; i++) {
    coarse0[i * 2] = Infinity;
    coarse0[i * 2 + 1] = -Infinity;
  }
  blockMinMax(far, rootX, rootZ, coarseCell, cw, cw, coarse0, false);
  // merge the fine pyramid's coarse-cell level (finer grids live only there)
  const top = fine[fine.length - 1];
  const [tw, th] = fineDims[fineDims.length - 1];
  const ox = Math.round((fx0 - rootX) / coarseCell);
  const oz = Math.round((fz0 - rootZ) / coarseCell);
  for (let j = 0; j < th; j++) {
    for (let i = 0; i < tw; i++) {
      const ci = ox + i;
      const cj = oz + j;
      if (ci < 0 || cj < 0 || ci >= cw || cj >= cw) continue;
      const s = (j * tw + i) * 2;
      const d = (cj * cw + ci) * 2;
      if (top[s] < coarse0[d]) coarse0[d] = top[s];
      if (top[s + 1] > coarse0[d + 1]) coarse0[d + 1] = top[s + 1];
    }
  }
  const coarse = [coarse0];
  const coarseDims = [[cw, cw]];
  while (coarseDims[coarseDims.length - 1][0] > 1) {
    const [w, h] = coarseDims[coarseDims.length - 1];
    const nw = Math.ceil(w / 2);
    const nh = Math.ceil(h / 2);
    coarse.push(downsample(coarse[coarse.length - 1], w, h, nw, nh));
    coarseDims.push([nw, nh]);
  }
  return { fineX: fx0, fineZ: fz0, fineCell, fine, fineDims, coarseCell, coarse, coarseDims, rootX, rootZ, rootSize };
}

function downsample(src, w, h, nw, nh) {
  const out = new Float32Array(nw * nh * 2);
  for (let j = 0; j < nh; j++) {
    for (let i = 0; i < nw; i++) {
      let mn = Infinity;
      let mx = -Infinity;
      for (let dj = 0; dj < 2; dj++) {
        const y = j * 2 + dj;
        if (y >= h) continue;
        for (let di = 0; di < 2; di++) {
          const x = i * 2 + di;
          if (x >= w) continue;
          const k = (y * w + x) * 2;
          if (src[k] < mn) mn = src[k];
          if (src[k + 1] > mx) mx = src[k + 1];
        }
      }
      out[(j * nw + i) * 2] = mn;
      out[(j * nw + i) * 2 + 1] = mx;
    }
  }
  return out;
}

/**
 * For each cell of a (cw x ch) cell grid at (x0, z0) with size `cell`, merge the min/max of the
 * grid samples that bilinear interpolation inside the cell can touch. With `onlyInside`, cells
 * outside the grid are skipped; otherwise sample indices are clamped (edge extension).
 */
function blockMinMax(g, x0, z0, cell, cw, ch, out, onlyInside) {
  const { minX, minZ, spacing: s, width: W, height: H, data } = g;
  const gx1 = minX + W * s;
  const gz1 = minZ + H * s;
  for (let cj = 0; cj < ch; cj++) {
    const cz0 = z0 + cj * cell;
    const cz1 = cz0 + cell;
    if (onlyInside && (cz1 < minZ || cz0 > gz1)) continue;
    let j0 = Math.floor((cz0 - minZ) / s - 0.5);
    let j1 = Math.ceil((cz1 - minZ) / s - 0.5);
    j0 = j0 < 0 ? 0 : j0 > H - 1 ? H - 1 : j0;
    j1 = j1 < 0 ? 0 : j1 > H - 1 ? H - 1 : j1;
    for (let ci = 0; ci < cw; ci++) {
      const cx0 = x0 + ci * cell;
      const cx1 = cx0 + cell;
      if (onlyInside && (cx1 < minX || cx0 > gx1)) continue;
      let i0 = Math.floor((cx0 - minX) / s - 0.5);
      let i1 = Math.ceil((cx1 - minX) / s - 0.5);
      i0 = i0 < 0 ? 0 : i0 > W - 1 ? W - 1 : i0;
      i1 = i1 < 0 ? 0 : i1 > W - 1 ? W - 1 : i1;
      let mn = Infinity;
      let mx = -Infinity;
      for (let j = j0; j <= j1; j++) {
        const row = j * W;
        for (let i = i0; i <= i1; i++) {
          const v = data[row + i];
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
      }
      const k = (cj * cw + ci) * 2;
      if (mn < out[k]) out[k] = mn;
      if (mx > out[k + 1]) out[k + 1] = mx;
    }
  }
}

/**
 * Bounds lookup for a quadtree node (x0, z0, size): returns [min, max] into `out`.
 * @param {ReturnType<typeof buildBoundsPyramids>} p
 */
export function nodeBounds(p, x0, z0, size, out) {
  // fine pyramid when the node lies inside it and is no bigger than a coarse cell
  if (size <= p.coarseCell) {
    const lvl = Math.max(0, Math.round(Math.log2(size / p.fineCell)));
    if (lvl < p.fine.length) {
      const cell = p.fineCell * 2 ** lvl;
      const [w, h] = p.fineDims[lvl];
      const i = Math.floor((x0 - p.fineX) / cell);
      const j = Math.floor((z0 - p.fineZ) / cell);
      const n = Math.max(1, Math.round(size / cell));
      if (i >= 0 && j >= 0 && i + n <= w && j + n <= h) {
        const a = p.fine[lvl];
        let mn = Infinity;
        let mx = -Infinity;
        for (let jj = j; jj < j + n; jj++) {
          for (let ii = i; ii < i + n; ii++) {
            const k = (jj * w + ii) * 2;
            if (a[k] < mn) mn = a[k];
            if (a[k + 1] > mx) mx = a[k + 1];
          }
        }
        if (mn <= mx) {
          out[0] = mn;
          out[1] = mx;
          return out;
        }
      }
    }
  }
  // coarse pyramid (a node smaller than a coarse cell uses its containing cell)
  const lvl = Math.max(0, Math.min(p.coarse.length - 1, Math.round(Math.log2(Math.max(size, p.coarseCell) / p.coarseCell))));
  const cell = p.coarseCell * 2 ** lvl;
  const [w, h] = p.coarseDims[lvl];
  let i = Math.floor((x0 - p.rootX) / cell);
  let j = Math.floor((z0 - p.rootZ) / cell);
  i = i < 0 ? 0 : i >= w ? w - 1 : i;
  j = j < 0 ? 0 : j >= h ? h - 1 : j;
  const k = (j * w + i) * 2;
  out[0] = p.coarse[lvl][k];
  out[1] = p.coarse[lvl][k + 1];
  return out;
}
