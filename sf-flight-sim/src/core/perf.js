// Adaptive resolution: keeps the frame rate up on weaker GPUs by scaling the renderer pixel ratio
// (the sim is fill-rate bound: terrain shading, fog, water). Steps down quickly when frames are
// slow; steps back up cautiously, with exponential back-off, when the GPU keeps up.

const CAP = { low: 1, medium: 1.25, high: 2 };

export function createAdaptiveResolution(ctx, { minRatio = 0.5, targetFps = 50 } = {}) {
  const { renderer, settings, bus } = ctx;
  const maxRatio = () => Math.min(window.devicePixelRatio || 1, CAP[settings.quality] ?? 1.5);
  let ratio = maxRatio();
  let acc = 0;
  let frames = 0;
  let warmup = 3; // seconds ignored after start/resume (shader compilation hitches)
  let upBlockedFor = 0;
  let backoff = 8;
  let goodSeconds = 0;
  let slowAtMin = 0; // seconds spent below ~28 fps while already at the minimum pixel ratio

  const apply = (r) => {
    ratio = Math.max(minRatio, Math.min(maxRatio(), r));
    if (Math.abs(renderer.getPixelRatio() - ratio) > 0.01) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      bus.emit('viewport:resize', { width: window.innerWidth, height: window.innerHeight, pixelRatio: ratio });
    }
  };
  apply(ratio);

  bus.on('settings:changed', ({ key }) => {
    if (key === 'quality') {
      warmup = 3;
      apply(maxRatio());
    }
  });
  bus.on('sim:resume', () => (warmup = 2));

  const api = {
    enabled: true,
    get pixelRatio() {
      return ratio;
    },
    /** rawDt: real (unclamped) seconds since the previous frame. */
    update(rawDt) {
      if (!api.enabled || ctx.paused || document.hidden || rawDt > 0.25) return;
      if (warmup > 0) {
        warmup -= rawDt;
        return;
      }
      upBlockedFor -= rawDt;
      acc += rawDt;
      frames++;
      if (acc < 1) return;
      const fps = frames / acc;
      acc = 0;
      frames = 0;
      // last resort: if even the minimum resolution can't hold ~28 fps, step the quality down once per 8 s
      if (ratio <= minRatio + 0.01 && fps < 28) {
        slowAtMin++;
        if (slowAtMin >= 8 && settings.quality !== 'low') {
          const next = settings.quality === 'high' ? 'medium' : 'low';
          slowAtMin = 0;
          settings.set('quality', next);
          const tr = settings.lang !== 'en';
          ctx.ui?.toast?.(tr ? `Performans için grafik kalitesi düşürüldü (${next === 'medium' ? 'orta' : 'düşük'})` : `Graphics quality lowered to ${next} for performance`);
          return;
        }
      } else {
        slowAtMin = 0;
      }
      if (fps < targetFps && ratio > minRatio) {
        apply(ratio * (fps < targetFps * 0.6 ? 0.75 : 0.87));
        upBlockedFor = backoff;
        backoff = Math.min(backoff * 2, 120);
        goodSeconds = 0;
      } else if (fps >= 58) {
        goodSeconds++;
        if (goodSeconds >= 3 && upBlockedFor <= 0 && ratio < maxRatio()) {
          apply(ratio * 1.12);
          goodSeconds = 0;
        }
      } else {
        goodSeconds = 0;
      }
    },
  };
  return api;
}
