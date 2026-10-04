// Offline rendering harness: runs control-rate code (the audio system's per-frame update) against an
// OfflineAudioContext by suspending the render every 1/fps seconds, exactly like the real frame
// loop drives a live AudioContext. Used by sandbox/audio.* (headless checks, spectrograms) — the
// game never imports it.

/**
 * @param {{seconds:number, sampleRate?:number, channels?:number, fps?:number,
 *          setup:(ac: OfflineAudioContext) => any | Promise<any>,
 *          tick:(user:any, t:number, dt:number) => void}} opts
 *   setup builds the graph (returns any user object), tick runs once per control frame
 *   (t = frame time in s, dt = 1/fps; the first call has dt = 0).
 * @returns {Promise<{buffer: AudioBuffer, renderMs: number, tickMs: number, frames: number, user: any}>}
 *   renderMs = wall time of the whole render (DSP + ticks), tickMs = time spent in tick().
 */
export async function renderOffline({ seconds, sampleRate = 44100, channels = 2, fps = 60, setup, tick }) {
  const length = Math.ceil(seconds * sampleRate);
  const ac = new OfflineAudioContext({ numberOfChannels: channels, length, sampleRate });
  const user = await setup(ac);
  const dt = 1 / fps;
  let tickMs = 0;
  let frames = 0;
  const run = (t, d) => {
    const t0 = performance.now();
    tick(user, t, d);
    tickMs += performance.now() - t0;
    frames++;
  };
  // suspend() rounds to 128-sample render quanta: keep the frame times distinct
  let lastQ = 0;
  const n = Math.floor(seconds * fps);
  for (let k = 1; k < n; k++) {
    const t = k * dt;
    const q = Math.floor((t * sampleRate) / 128);
    if (q <= lastQ || (q + 1) * 128 >= length) continue;
    lastQ = q;
    const tq = (q * 128) / sampleRate;
    ac.suspend(tq).then(() => {
      run(tq, dt);
      ac.resume();
    });
  }
  run(0, 0);
  const t0 = performance.now();
  const buffer = await ac.startRendering();
  return { buffer, renderMs: performance.now() - t0, tickMs, frames, user };
}

/** Mixes an AudioBuffer down to one Float32Array (mean of the channels). */
export function mono(buffer) {
  const n = buffer.length;
  const out = new Float32Array(n);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < n; i++) out[i] += d[i] / buffer.numberOfChannels;
  }
  return out;
}

/** 16-bit PCM WAV bytes of an AudioBuffer (for listening to renders outside the browser). */
export function toWav(buffer) {
  const ch = buffer.numberOfChannels;
  const n = buffer.length;
  const bytes = new ArrayBuffer(44 + n * ch * 2);
  const v = new DataView(bytes);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n * ch * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, ch, true);
  v.setUint32(24, buffer.sampleRate, true);
  v.setUint32(28, buffer.sampleRate * ch * 2, true);
  v.setUint16(32, ch * 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, n * ch * 2, true);
  const data = [];
  for (let c = 0; c < ch; c++) data.push(buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i]));
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Uint8Array(bytes);
}
