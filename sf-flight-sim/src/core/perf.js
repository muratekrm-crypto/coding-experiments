// Adaptive resolution: keeps the frame rate up on weaker GPUs by scaling the renderer's
// pixel ratio (the sim is fill-rate bound: terrain shading, Karl the Fog ray-march, water).
//
// Steps down quickly when frames are slow, steps back up cautiously (with exponential
// back-off) when the GPU keeps up with the display refresh.

const CAP = { low: 1, medium: 1.25, high: 2 };

export function createAdaptiveResolution(ctx, { minRatio = 0.5, targetFps = 50 } = {}) {
  const { renderer, settings, bus } = ctx;
  const maxRatio = () => Math.min(window.devicePixelRatio || 1, CAP[settings.quality] ?? 1.5);
  let ratio = maxRatio();
  let acc = 0;
  let frames = 0;
  let warmup = 3; // seconds to ignore after start/resume (shader compilation hitches)
  let upBlockedFor = 0;
  let backoff = 8;
  let goodSeconds = 0;

  const apply = (r) => {
    ratio = Math.max(minRatio, Math.min(maxRatio(), r));
    if (Math.abs(renderer.getPixelRatio() - ratio) > 0.01) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      bus.emit('viewport:resize', { width: window.innerWidth, height: window.innerHeight });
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
      if (!api.enabled || ctx.paused || document.hidden) return;
      if (rawDt > 0.25) return; // hitch / tab switch, not representative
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
