/* Noir Film engine — stage: camera, parallax layers, rim lighting, atmospheric depth. */
(function () {
  'use strict';
  const NF = window.NF;
  const W = NF.W, H = NF.H;

  class Stage {
    constructor(width) {
      this.resize(width);
      this.pool = [];
      this.cache = new Map();
    }
    resize(width) {
      width = Math.max(320, Math.round(width));
      const height = Math.round((width * H) / W);
      if (this.main && this.main.width === width) return;
      this.main = NF.canvas(width, height);
      this.ctx = this.main.getContext('2d');
      this.k = width / W;
      this.pw = width;
      this.ph = height;
      this.pool = [];
      this.tmp = NF.canvas(width, height);
      this.tctx = this.tmp.getContext('2d');
      this.small = NF.canvas(Math.ceil(width / 4), Math.ceil(height / 4));
      this.small2 = NF.canvas(Math.ceil(width / 2), Math.ceil(height / 2));
      if (this.cache) this.cache.clear();
    }
    clearCache() {
      this.cache.clear();
    }
    _layerCanvas(i) {
      while (this.pool.length <= i) this.pool.push(NF.canvas(this.pw, this.ph));
      return this.pool[i];
    }

    // --- per-frame state ---
    begin(t, dur, cam, seed) {
      this.t = t;
      this.dur = dur;
      this.p = dur > 0 ? NF.clamp(t / dur) : 0;
      this.cam = Object.assign({ x: W / 2, y: H / 2, z: 1, rot: 0, sx: 0, sy: 0 }, cam || {});
      this.seed = seed || 1;
      this.layerIndex = 0;
      const c = this.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fillRect(0, 0, this.pw, this.ph);
    }

    // transform for parallax depth d (0 = fixed at infinity, 1 = focal plane, >1 = foreground)
    xf(ctx, d = 1) {
      const cam = this.cam, k = this.k;
      const z = 1 + (cam.z - 1) * d;
      const ox = W / 2 + (cam.x - W / 2) * d + cam.sx * d;
      const oy = H / 2 + (cam.y - H / 2) * d + cam.sy * d;
      const s = k * z;
      if (cam.rot) {
        const cs = Math.cos(cam.rot), sn = Math.sin(cam.rot);
        // rotate around screen centre
        ctx.setTransform(s * cs, s * sn, -s * sn, s * cs, 0, 0);
        const cx = (k * W) / 2, cy = (k * H) / 2;
        // compute translation so that (ox,oy) maps to screen centre
        const tx = cx - (s * cs * ox - s * sn * oy);
        const ty = cy - (s * sn * ox + s * cs * oy);
        ctx.setTransform(s * cs, s * sn, -s * sn, s * cs, tx, ty);
      } else {
        ctx.setTransform(s, 0, 0, s, (k * W) / 2 - s * ox, (k * H) / 2 - s * oy);
      }
      return z;
    }
    screenXf(ctx) {
      ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
    }

    // draw directly on the main canvas at depth d
    world(d, fn) {
      const c = this.ctx;
      c.save();
      this.xf(c, d);
      fn(c, this);
      c.restore();
    }
    screen(fn) {
      const c = this.ctx;
      c.save();
      this.screenXf(c);
      fn(c, this);
      c.restore();
    }

    /* Offscreen layer with rim light(s), atmospheric fog tint and depth-of-field blur.
       opts: { d, rim:[{dir:[x,y] (towards light), color, w (design units), alpha, soft}],
               fog:{color, amt, grad:[top,bottom]} , blur (0..1), alpha, blend } */
    layer(opts, fn) {
      opts = opts || {};
      const d = opts.d == null ? 1 : opts.d;
      const L = this._layerCanvas(this.layerIndex++);
      const g = L.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, L.width, L.height);
      g.save();
      const z = this.xf(g, d);
      fn(g, this);
      g.restore();
      this._finishLayer(L, g, opts, z);
      const c = this.ctx;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
      if (opts.blend) c.globalCompositeOperation = opts.blend;
      c.drawImage(L, 0, 0);
      c.restore();
      this.layerIndex--;
    }

    _finishLayer(L, g, opts, z) {
      const px = this.k * z;
      if (opts.rim) {
        for (const r of opts.rim) this._rim(L, g, r, px);
      }
      if (opts.fog) {
        const f = opts.fog;
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-atop';
        if (f.grad) {
          const gr = g.createLinearGradient(0, 0, 0, L.height);
          gr.addColorStop(0, NF.rgba(f.color, f.grad[0]));
          gr.addColorStop(1, NF.rgba(f.color, f.grad[1]));
          g.fillStyle = gr;
          g.globalAlpha = 1;
        } else {
          g.fillStyle = NF.rgba(f.color, 1);
          g.globalAlpha = f.amt;
        }
        g.fillRect(0, 0, L.width, L.height);
        g.restore();
      }
      if (opts.blur) this._blur(L, g, opts.blur);
    }

    _rim(L, g, r, px) {
      const T = this.tmp, tg = this.tctx;
      const dir = r.dir || [0, -1];
      const len = Math.hypot(dir[0], dir[1]) || 1;
      const dx = dir[0] / len, dy = dir[1] / len;
      if (r.mode === 'wrap') {
        // soft light wrapping into the form: shifted-difference band, blurred, masked to the shape
        const w = (r.w || 12) * px;
        tg.setTransform(1, 0, 0, 1, 0, 0);
        tg.globalAlpha = 1;
        tg.globalCompositeOperation = 'copy';
        tg.drawImage(L, 0, 0);
        tg.globalCompositeOperation = 'destination-out';
        tg.drawImage(L, -dx * w, -dy * w);
        this._blurCanvas(T, tg, r.blur == null ? 0.6 : r.blur);
        tg.globalCompositeOperation = 'destination-in';
        tg.drawImage(L, 0, 0);
        tg.globalCompositeOperation = 'source-in';
        tg.fillStyle = NF.rgba(r.color || '#9fb8d6', 1);
        tg.fillRect(0, 0, T.width, T.height);
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-atop';
        g.globalAlpha = r.alpha == null ? 0.6 : r.alpha;
        g.drawImage(T, 0, 0);
        g.restore();
        return;
      }
      const passes = r.soft === false ? [[1, 1]] : [[0.45, 1], [1.4, 0.45]];
      for (const [mul, am] of passes) {
        const w = (r.w || 3) * px * mul;
        tg.setTransform(1, 0, 0, 1, 0, 0);
        tg.globalAlpha = 1;
        tg.globalCompositeOperation = 'copy';
        tg.drawImage(L, 0, 0);
        tg.globalCompositeOperation = 'destination-out';
        tg.drawImage(L, -dx * w, -dy * w);
        tg.globalCompositeOperation = 'source-in';
        tg.fillStyle = NF.rgba(r.color || '#9fb8d6', 1);
        tg.fillRect(0, 0, T.width, T.height);
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-atop';
        g.globalAlpha = (r.alpha == null ? 1 : r.alpha) * am;
        g.drawImage(T, 0, 0);
        g.restore();
      }
    }

    _blurCanvas(C, cg, amount) {
      const s2 = this.small2, s4 = this.small;
      const c2 = s2.getContext('2d'), c4 = s4.getContext('2d');
      c2.setTransform(1, 0, 0, 1, 0, 0);
      c2.globalCompositeOperation = 'copy';
      c2.imageSmoothingQuality = 'high';
      c2.drawImage(C, 0, 0, s2.width, s2.height);
      let src = s2;
      if (amount > 0.45) {
        c4.setTransform(1, 0, 0, 1, 0, 0);
        c4.globalCompositeOperation = 'copy';
        c4.imageSmoothingQuality = 'high';
        c4.drawImage(s2, 0, 0, s4.width, s4.height);
        c2.drawImage(s4, 0, 0, s2.width, s2.height);
        src = s2;
      }
      cg.save();
      cg.setTransform(1, 0, 0, 1, 0, 0);
      cg.globalCompositeOperation = 'copy';
      cg.imageSmoothingQuality = 'high';
      cg.drawImage(src, 0, 0, C.width, C.height);
      cg.restore();
      c2.globalCompositeOperation = 'source-over';
      c4.globalCompositeOperation = 'source-over';
    }

    _blur(L, g, amount) {
      // cheap separable-ish blur through downsampling (amount 0..1)
      const s2 = this.small2, s4 = this.small;
      const c2 = s2.getContext('2d'), c4 = s4.getContext('2d');
      c2.setTransform(1, 0, 0, 1, 0, 0);
      c2.clearRect(0, 0, s2.width, s2.height);
      c2.imageSmoothingQuality = 'high';
      c2.drawImage(L, 0, 0, s2.width, s2.height);
      let src = s2;
      if (amount > 0.45) {
        c4.setTransform(1, 0, 0, 1, 0, 0);
        c4.clearRect(0, 0, s4.width, s4.height);
        c4.imageSmoothingQuality = 'high';
        c4.drawImage(s2, 0, 0, s4.width, s4.height);
        src = s4;
      }
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'copy';
      g.imageSmoothingQuality = 'high';
      if (src === s4) {
        // upsample in two steps for smoother result
        c2.globalCompositeOperation = 'copy';
        c2.drawImage(s4, 0, 0, s2.width, s2.height);
        c2.globalCompositeOperation = 'source-over';
      }
      g.drawImage(s2, 0, 0, L.width, L.height);
      g.restore();
    }

    /* Cached static layer: rendered once (in design space, no camera) and then drawn each frame
       with the parallax transform. pad = extra design-space margin around the frame. */
    cached(key, opts, fn) {
      opts = opts || {};
      const d = opts.d == null ? 1 : opts.d;
      const pad = opts.pad == null ? 260 : opts.pad;
      const res = opts.res || 1;
      let ent = this.cache.get(key);
      if (!ent) {
        const cw = Math.ceil((W + pad * 2) * this.k * res), ch = Math.ceil((H + pad * 2) * this.k * res);
        const C = NF.canvas(cw, ch);
        const g = C.getContext('2d');
        g.setTransform(this.k * res, 0, 0, this.k * res, pad * this.k * res, pad * this.k * res);
        fn(g, this);
        this._finishLayer(C, g, opts, res);
        ent = { C, pad, res };
        this.cache.set(key, ent);
      }
      const c = this.ctx;
      c.save();
      this.xf(c, d);
      c.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
      if (opts.blend) c.globalCompositeOperation = opts.blend;
      c.drawImage(ent.C, -ent.pad, -ent.pad, ent.C.width / (this.k * ent.res), ent.C.height / (this.k * ent.res));
      c.restore();
    }

    // full-frame colour wash in screen space
    wash(color, alpha, blend = 'source-over') {
      if (alpha <= 0) return;
      const c = this.ctx;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = NF.clamp(alpha);
      c.globalCompositeOperation = blend;
      c.fillStyle = color;
      c.fillRect(0, 0, this.pw, this.ph);
      c.restore();
    }
  }
  // standard noir light rig for a layer: soft wrap + crisp rim (+ optional cold back rim)
  NF.rig = function (dir, color, scale = 1, back = null) {
    const r = [
      { mode: 'wrap', dir, color, w: 7 * scale, alpha: 0.34, blur: 0.5 },
      { dir, color, w: 2 * scale, alpha: 0.9, soft: false },
    ];
    if (back) r.push({ mode: 'wrap', dir: [-dir[0], dir[1]], color: back, w: 3 * scale, alpha: 0.45, blur: 0.25 });
    return r;
  };
  NF.Stage = Stage;
})();
