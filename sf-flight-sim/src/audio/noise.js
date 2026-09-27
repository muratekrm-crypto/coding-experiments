// Procedural noise buffers (no sample files — everything is synthesized). Buffers are generated
// once and looped; only gain/filter parameters are animated per frame.
export function createNoiseBuffer(ctx, seconds = 2, color = 'white') {
  const sr = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sr * seconds));
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  if (color === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
  } else if (color === 'brown') {
    let last = 0;
    for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.025 * white) / 1.025; d[i] = last * 3.6; }
  } else {
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  return buf;
}

/** A looping noise source already connected to `dest` and started. Returns the source node. */
export function loopedNoise(ctx, dest, color = 'pink', seconds = 2) {
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx, seconds, color);
  src.loop = true;
  src.connect(dest);
  src.start();
  return src;
}
